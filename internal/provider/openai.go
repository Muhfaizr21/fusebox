package provider

import (
	"encoding/json"
	"net/http"
	"strings"
)

type OpenAIAdapter struct {
	providerName string
	upstreamBase string
}

func NewOpenAIAdapter(upstreamBase string) *OpenAIAdapter {
	return &OpenAIAdapter{
		providerName: OpenAI,
		upstreamBase: strings.TrimRight(upstreamBase, "/"),
	}
}

func NewOpenRouterAdapter(upstreamBase string) *OpenAIAdapter {
	return &OpenAIAdapter{
		providerName: OpenRouter,
		upstreamBase: strings.TrimRight(upstreamBase, "/"),
	}
}

func (a *OpenAIAdapter) Name() string         { return a.providerName }
func (a *OpenAIAdapter) UpstreamBase() string { return a.upstreamBase }

func (a *OpenAIAdapter) InspectRequest(method, incomingPath, rawQuery string, body []byte, opts InspectOptions) (InspectedRequest, error) {
	prefix := "/v1/" + a.providerName
	rest := strings.TrimPrefix(incomingPath, prefix)
	if !strings.HasPrefix(rest, "/") {
		rest = "/" + rest
	}
	// Normalize both "/chat/completions" and "/v1/chat/completions" -> "/v1/chat/completions"
	forwardPath := rest
	if !strings.HasPrefix(forwardPath, "/v1/") && forwardPath != "/v1" {
		forwardPath = "/v1" + forwardPath
	}

	out := InspectedRequest{
		Provider:          a.providerName,
		TrackLoopAndCap:   method == http.MethodPost,
		SanitizedEndpoint: SanitizeEndpoint(forwardPath, rawQuery),
		ForwardPath:       forwardPath,
		ForwardRawQuery:   rawQuery,
		ForwardBody:       body,
	}

	if len(body) == 0 || method != http.MethodPost {
		return out, nil
	}

	var rawMap map[string]json.RawMessage
	if err := json.Unmarshal(body, &rawMap); err != nil {
		// Forward non-JSON or malformed payloads untouched; estimate via raw bytes
		out.CanonicalText = string(body)
		out.PromptHash = HashPrompt(a.providerName, "", out.CanonicalText)
		return out, nil
	}

	if mRaw, ok := rawMap["model"]; ok {
		_ = json.Unmarshal(mRaw, &out.Model)
	}
	if sRaw, ok := rawMap["stream"]; ok {
		_ = json.Unmarshal(sRaw, &out.Stream)
	}

	canonical, preview := extractOpenAIText(rawMap)
	out.CanonicalText = canonical
	out.PreviewText = preview
	out.PromptHash = HashPrompt(a.providerName, out.Model, canonical)

	// Inject stream_options.include_usage=true on chat completions when absent
	if out.Stream && opts.InjectStreamUsage && strings.HasSuffix(forwardPath, "/chat/completions") {
		if _, hasOpts := rawMap["stream_options"]; !hasOpts {
			rawMap["stream_options"] = json.RawMessage(`{"include_usage":true}`)
			if mutated, err := json.Marshal(rawMap); err == nil {
				out.ForwardBody = mutated
			}
		}
	}

	return out, nil
}

func extractOpenAIText(rawMap map[string]json.RawMessage) (canonical string, preview string) {
	var sb strings.Builder
	var lastUserMsg string

	if msgsRaw, ok := rawMap["messages"]; ok {
		var msgs []struct {
			Role       string          `json:"role"`
			Content    json.RawMessage `json:"content"`
			ToolCallID string          `json:"tool_call_id"`
			ToolCalls  json.RawMessage `json:"tool_calls"`
		}
		if err := json.Unmarshal(msgsRaw, &msgs); err == nil {
			for _, m := range msgs {
				sb.WriteString(m.Role)
				sb.WriteByte(':')
				txt := extractContentValue(m.Content)
				sb.WriteString(txt)
				if m.ToolCallID != "" {
					sb.WriteString("|tcid:")
					sb.WriteString(m.ToolCallID)
				}
				if len(m.ToolCalls) > 0 {
					sb.WriteString("|tc:")
					sb.Write(m.ToolCalls)
				}
				sb.WriteByte('\n')
				if m.Role == "user" && txt != "" {
					lastUserMsg = txt
				}
			}
		} else {
			sb.Write(msgsRaw)
		}
	}

	for _, field := range []string{"input", "prompt", "instructions"} {
		if fRaw, ok := rawMap[field]; ok {
			txt := extractContentValue(fRaw)
			sb.WriteString(txt)
			sb.WriteByte('\n')
			if lastUserMsg == "" && txt != "" {
				lastUserMsg = txt
			}
		}
	}

	if toolsRaw, ok := rawMap["tools"]; ok {
		sb.WriteString("tools:")
		sb.Write(toolsRaw)
	}

	return strings.TrimSpace(sb.String()), lastUserMsg
}

func extractContentValue(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var s string
	if err := json.Unmarshal(raw, &s); err == nil {
		return s
	}
	var parts []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	}
	if err := json.Unmarshal(raw, &parts); err == nil {
		var sb strings.Builder
		for _, p := range parts {
			if p.Text != "" {
				sb.WriteString(p.Text)
				sb.WriteByte(' ')
			} else if p.Type != "" {
				sb.WriteString("[")
				sb.WriteString(p.Type)
				sb.WriteString("]")
			}
		}
		return strings.TrimSpace(sb.String())
	}
	return string(raw)
}

type openAIUsagePayload struct {
	Model string `json:"model"`
	Usage *struct {
		PromptTokens        int `json:"prompt_tokens"`
		CompletionTokens    int `json:"completion_tokens"`
		InputTokens         int `json:"input_tokens"`
		OutputTokens        int `json:"output_tokens"`
		PromptTokensDetails *struct {
			CachedTokens int `json:"cached_tokens"`
		} `json:"prompt_tokens_details"`
		InputTokensDetails *struct {
			CachedTokens int `json:"cached_tokens"`
		} `json:"input_tokens_details"`
	} `json:"usage"`
	Choices []struct {
		Delta struct {
			Content          string `json:"content"`
			ReasoningContent string `json:"reasoning_content"`
		} `json:"delta"`
	} `json:"choices"`
	// OpenAI Responses API SSE delta
	Type     string `json:"type"`
	Delta    string `json:"delta"`
	Response *struct {
		Model string `json:"model"`
		Usage *struct {
			InputTokens        int `json:"input_tokens"`
			OutputTokens       int `json:"output_tokens"`
			InputTokensDetails *struct {
				CachedTokens int `json:"cached_tokens"`
			} `json:"input_tokens_details"`
		} `json:"usage"`
	} `json:"response"`
}

func (a *OpenAIAdapter) ParseJSONUsage(fallbackModel string, respBody []byte) UsageMetrics {
	out := UsageMetrics{Model: fallbackModel}
	var p openAIUsagePayload
	if err := json.Unmarshal(respBody, &p); err != nil {
		return out
	}
	if p.Model != "" {
		out.Model = p.Model
	}
	if p.Usage != nil {
		inTok := p.Usage.PromptTokens
		if inTok == 0 {
			inTok = p.Usage.InputTokens
		}
		outTok := p.Usage.CompletionTokens
		if outTok == 0 {
			outTok = p.Usage.OutputTokens
		}
		cached := 0
		if p.Usage.PromptTokensDetails != nil {
			cached = p.Usage.PromptTokensDetails.CachedTokens
		} else if p.Usage.InputTokensDetails != nil {
			cached = p.Usage.InputTokensDetails.CachedTokens
		}
		if inTok > 0 || outTok > 0 {
			out.InputTokens = inTok
			out.OutputTokens = outTok
			out.CachedTokens = cached
			out.Exact = true
		}
	}
	return out
}

type openAIStreamObserver struct {
	metrics UsageMetrics
}

func (a *OpenAIAdapter) NewStreamObserver(fallbackModel string) StreamObserver {
	return &openAIStreamObserver{metrics: UsageMetrics{Model: fallbackModel}}
}

func (o *openAIStreamObserver) OnSSEData(_ string, data []byte) {
	trimmed := strings.TrimSpace(string(data))
	if trimmed == "" || trimmed == "[DONE]" {
		return
	}
	var p openAIUsagePayload
	if err := json.Unmarshal(data, &p); err != nil {
		return
	}
	if p.Model != "" {
		o.metrics.Model = p.Model
	}
	for _, c := range p.Choices {
		o.metrics.StreamedTextBytes += len(c.Delta.Content) + len(c.Delta.ReasoningContent)
	}
	if p.Delta != "" {
		o.metrics.StreamedTextBytes += len(p.Delta)
	}
	if p.Usage != nil {
		inTok := p.Usage.PromptTokens
		if inTok == 0 {
			inTok = p.Usage.InputTokens
		}
		outTok := p.Usage.CompletionTokens
		if outTok == 0 {
			outTok = p.Usage.OutputTokens
		}
		cached := 0
		if p.Usage.PromptTokensDetails != nil {
			cached = p.Usage.PromptTokensDetails.CachedTokens
		} else if p.Usage.InputTokensDetails != nil {
			cached = p.Usage.InputTokensDetails.CachedTokens
		}
		if inTok > 0 || outTok > 0 {
			o.metrics.InputTokens = inTok
			o.metrics.OutputTokens = outTok
			o.metrics.CachedTokens = cached
			o.metrics.Exact = true
		}
	}
	if p.Response != nil {
		if p.Response.Model != "" {
			o.metrics.Model = p.Response.Model
		}
		if p.Response.Usage != nil {
			o.metrics.InputTokens = p.Response.Usage.InputTokens
			o.metrics.OutputTokens = p.Response.Usage.OutputTokens
			if p.Response.Usage.InputTokensDetails != nil {
				o.metrics.CachedTokens = p.Response.Usage.InputTokensDetails.CachedTokens
			}
			o.metrics.Exact = true
		}
	}
}

func (o *openAIStreamObserver) Result() UsageMetrics {
	return o.metrics
}

func (a *OpenAIAdapter) FormatBlockError(reason, message string) (string, []byte) {
	return FormatOpenAIError(reason, message)
}
