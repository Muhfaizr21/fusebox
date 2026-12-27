package provider

import (
	"encoding/json"
	"net/http"
	"strings"
)

type GeminiAdapter struct {
	upstreamBase string
}

func NewGeminiAdapter(upstreamBase string) *GeminiAdapter {
	return &GeminiAdapter{
		upstreamBase: strings.TrimRight(upstreamBase, "/"),
	}
}

func (a *GeminiAdapter) Name() string         { return Gemini }
func (a *GeminiAdapter) UpstreamBase() string { return a.upstreamBase }

func (a *GeminiAdapter) InspectRequest(method, incomingPath, rawQuery string, body []byte, _ InspectOptions) (InspectedRequest, error) {
	rest := strings.TrimPrefix(incomingPath, "/v1/gemini")
	if !strings.HasPrefix(rest, "/") {
		rest = "/" + rest
	}

	forwardPath := rest
	if !strings.HasPrefix(forwardPath, "/v1beta/") && !strings.HasPrefix(forwardPath, "/v1/") {
		forwardPath = "/v1beta" + forwardPath
	}

	model := extractGeminiModelFromPath(forwardPath)
	isStream := strings.Contains(forwardPath, ":streamGenerateContent")

	out := InspectedRequest{
		Provider:          Gemini,
		Model:             model,
		Stream:            isStream,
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
		SystemInstruction *struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"systemInstruction"`
		Contents []struct {
			Role  string `json:"role"`
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"contents"`
		Tools json.RawMessage `json:"tools"`
	}
	if err := json.Unmarshal(body, &req); err != nil {
		out.CanonicalText = string(body)
		out.PromptHash = HashPrompt(Gemini, out.Model, out.CanonicalText)
		return out, nil
	}

	var sb strings.Builder
	if req.SystemInstruction != nil {
		sb.WriteString("system:")
		for _, p := range req.SystemInstruction.Parts {
			sb.WriteString(p.Text)
		}
		sb.WriteByte('\n')
	}
	var lastUser string
	for _, c := range req.Contents {
		role := c.Role
		if role == "" {
			role = "user"
		}
		sb.WriteString(role)
		sb.WriteByte(':')
		var msgText strings.Builder
		for _, p := range c.Parts {
			sb.WriteString(p.Text)
			msgText.WriteString(p.Text)
		}
		sb.WriteByte('\n')
		if role == "user" && msgText.Len() > 0 {
			lastUser = msgText.String()
		}
	}
	if len(req.Tools) > 0 {
		sb.WriteString("tools:")
		sb.Write(req.Tools)
	}

	out.CanonicalText = strings.TrimSpace(sb.String())
	out.PreviewText = lastUser
	out.PromptHash = HashPrompt(Gemini, out.Model, out.CanonicalText)
	return out, nil
}

func extractGeminiModelFromPath(forwardPath string) string {
	idx := strings.Index(forwardPath, "/models/")
	if idx < 0 {
		return ""
	}
	sub := forwardPath[idx+len("/models/"):]
	if colon := strings.IndexByte(sub, ':'); colon > 0 {
		return sub[:colon]
	}
	if slash := strings.IndexByte(sub, '/'); slash > 0 {
		return sub[:slash]
	}
	return sub
}

type geminiChunk struct {
	ModelVersion  string `json:"modelVersion"`
	UsageMetadata *struct {
		PromptTokenCount        int `json:"promptTokenCount"`
		CandidatesTokenCount    int `json:"candidatesTokenCount"`
		ThoughtsTokenCount      int `json:"thoughtsTokenCount"`
		CachedContentTokenCount int `json:"cachedContentTokenCount"`
	} `json:"usageMetadata"`
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
}

func applyGeminiChunk(dst *UsageMetrics, c geminiChunk) {
	if c.ModelVersion != "" {
		dst.Model = c.ModelVersion
	}
	for _, cand := range c.Candidates {
		for _, p := range cand.Content.Parts {
			dst.StreamedTextBytes += len(p.Text)
		}
	}
	if c.UsageMetadata != nil {
		u := c.UsageMetadata
		inTok := u.PromptTokenCount
		outTok := u.CandidatesTokenCount + u.ThoughtsTokenCount
		if inTok > 0 || outTok > 0 {
			dst.InputTokens = inTok
			dst.OutputTokens = outTok
			dst.CachedTokens = u.CachedContentTokenCount
			dst.Exact = true
		}
	}
}

func (a *GeminiAdapter) ParseJSONUsage(fallbackModel string, respBody []byte) UsageMetrics {
	out := UsageMetrics{Model: fallbackModel}
	trimmed := strings.TrimSpace(string(respBody))
	if strings.HasPrefix(trimmed, "[") {
		// Gemini non-SSE streamGenerateContent returns a JSON array of chunks
		var arr []geminiChunk
		if err := json.Unmarshal(respBody, &arr); err == nil {
			for _, c := range arr {
				applyGeminiChunk(&out, c)
			}
			return out
		}
	}

	var single geminiChunk
	if err := json.Unmarshal(respBody, &single); err == nil {
		applyGeminiChunk(&out, single)
	}
	return out
}

type geminiStreamObserver struct {
	metrics UsageMetrics
}

func (a *GeminiAdapter) NewStreamObserver(fallbackModel string) StreamObserver {
	return &geminiStreamObserver{metrics: UsageMetrics{Model: fallbackModel}}
}

func (o *geminiStreamObserver) OnSSEData(_ string, data []byte) {
	var c geminiChunk
	if err := json.Unmarshal(data, &c); err != nil {
		return
	}
	applyGeminiChunk(&o.metrics, c)
}

func (o *geminiStreamObserver) Result() UsageMetrics {
	return o.metrics
}

func (a *GeminiAdapter) FormatBlockError(reason, message string) (string, []byte) {
	return FormatGeminiError(reason, message)
}
