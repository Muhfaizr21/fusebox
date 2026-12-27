package provider

import (
	"encoding/json"
	"net/http"
	"strings"
)

type AnthropicAdapter struct {
	upstreamBase string
}

func NewAnthropicAdapter(upstreamBase string) *AnthropicAdapter {
	return &AnthropicAdapter{
		upstreamBase: strings.TrimRight(upstreamBase, "/"),
	}
}

func (a *AnthropicAdapter) Name() string         { return Anthropic }
func (a *AnthropicAdapter) UpstreamBase() string { return a.upstreamBase }

func (a *AnthropicAdapter) InspectRequest(method, incomingPath, rawQuery string, body []byte, _ InspectOptions) (InspectedRequest, error) {
	rest := strings.TrimPrefix(incomingPath, "/v1/anthropic")
	if !strings.HasPrefix(rest, "/") {
		rest = "/" + rest
	}
	// Official Anthropic SDK appends "/v1/messages"; curl users may write "/messages"
	forwardPath := rest
	if !strings.HasPrefix(forwardPath, "/v1/") && forwardPath != "/v1" {
		forwardPath = "/v1" + forwardPath
	}

	out := InspectedRequest{
		Provider:          Anthropic,
		TrackLoopAndCap:   method == http.MethodPost,
		SanitizedEndpoint: SanitizeEndpoint(forwardPath, rawQuery),
		ForwardPath:       forwardPath,
		ForwardRawQuery:   rawQuery,
		ForwardBody:       body,
	}

	if len(body) == 0 || method != http.MethodPost {
		return out, nil
	}

	var req struct {
		Model    string          `json:"model"`
		Stream   bool            `json:"stream"`
		System   json.RawMessage `json:"system"`
		Messages []struct {
			Role    string          `json:"role"`
			Content json.RawMessage `json:"content"`
		} `json:"messages"`
		Tools json.RawMessage `json:"tools"`
	}
	if err := json.Unmarshal(body, &req); err != nil {
		out.CanonicalText = string(body)
		out.PromptHash = HashPrompt(Anthropic, "", out.CanonicalText)
		return out, nil
	}

	out.Model = req.Model
	out.Stream = req.Stream

	var sb strings.Builder
	if len(req.System) > 0 {
		sb.WriteString("system:")
		sb.WriteString(extractContentValue(req.System))
		sb.WriteByte('\n')
	}
	var lastUser string
	for _, m := range req.Messages {
		sb.WriteString(m.Role)
		sb.WriteByte(':')
		txt := extractContentValue(m.Content)
		sb.WriteString(txt)
		sb.WriteByte('\n')
		if m.Role == "user" && txt != "" {
			lastUser = txt
		}
	}
	if len(req.Tools) > 0 {
		sb.WriteString("tools:")
		sb.Write(req.Tools)
	}

	out.CanonicalText = strings.TrimSpace(sb.String())
	out.PreviewText = lastUser
	out.PromptHash = HashPrompt(Anthropic, out.Model, out.CanonicalText)
	return out, nil
}

type anthropicUsage struct {
	InputTokens              int `json:"input_tokens"`
	OutputTokens             int `json:"output_tokens"`
	CacheCreationInputTokens int `json:"cache_creation_input_tokens"`
	CacheReadInputTokens     int `json:"cache_read_input_tokens"`
}

func (a *AnthropicAdapter) ParseJSONUsage(fallbackModel string, respBody []byte) UsageMetrics {
	out := UsageMetrics{Model: fallbackModel}
	var resp struct {
		Model string          `json:"model"`
		Usage *anthropicUsage `json:"usage"`
	}
	if err := json.Unmarshal(respBody, &resp); err != nil {
		return out
	}
	if resp.Model != "" {
		out.Model = resp.Model
	}
	if resp.Usage != nil {
		totalIn := resp.Usage.InputTokens + resp.Usage.CacheCreationInputTokens + resp.Usage.CacheReadInputTokens
		out.InputTokens = totalIn
		out.OutputTokens = resp.Usage.OutputTokens
		out.CachedTokens = resp.Usage.CacheReadInputTokens
		if totalIn > 0 || out.OutputTokens > 0 {
			out.Exact = true
		}
	}
	return out
}

type anthropicStreamObserver struct {
	metrics UsageMetrics
}

func (a *AnthropicAdapter) NewStreamObserver(fallbackModel string) StreamObserver {
	return &anthropicStreamObserver{metrics: UsageMetrics{Model: fallbackModel}}
}

func (o *anthropicStreamObserver) OnSSEData(_ string, data []byte) {
	var ev struct {
		Type    string `json:"type"`
		Message *struct {
			Model string          `json:"model"`
			Usage *anthropicUsage `json:"usage"`
		} `json:"message"`
		Usage *anthropicUsage `json:"usage"`
		Delta *struct {
			Text     string `json:"text"`
			Thinking string `json:"thinking"`
		} `json:"delta"`
	}
	if err := json.Unmarshal(data, &ev); err != nil {
		return
	}

	switch ev.Type {
	case "message_start":
		if ev.Message != nil {
			if ev.Message.Model != "" {
				o.metrics.Model = ev.Message.Model
			}
			if ev.Message.Usage != nil {
				u := ev.Message.Usage
				o.metrics.InputTokens = u.InputTokens + u.CacheCreationInputTokens + u.CacheReadInputTokens
				o.metrics.CachedTokens = u.CacheReadInputTokens
				if u.OutputTokens > 0 {
					o.metrics.OutputTokens = u.OutputTokens
				}
				o.metrics.Exact = true
			}
		}
	case "content_block_delta":
		if ev.Delta != nil {
			o.metrics.StreamedTextBytes += len(ev.Delta.Text) + len(ev.Delta.Thinking)
		}
	case "message_delta":
		if ev.Usage != nil {
			if ev.Usage.OutputTokens > 0 {
				o.metrics.OutputTokens = ev.Usage.OutputTokens
			}
			o.metrics.Exact = true
		}
	}
}

func (o *anthropicStreamObserver) Result() UsageMetrics {
	return o.metrics
}

func (a *AnthropicAdapter) FormatBlockError(reason, message string) (string, []byte) {
	return FormatAnthropicError(reason, message)
}
