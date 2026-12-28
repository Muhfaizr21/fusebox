package provider

import (
	"bytes"
	"net/http"
	"strings"
	"testing"
)

func TestOpenAIAndOpenRouterAdapter(t *testing.T) {
	oai := NewOpenAIAdapter("https://api.openai.com/")
	body := []byte(`{"model":"gpt-4o-mini","stream":true,"messages":[{"role":"user","content":"hello world"}]}`)
	req, err := oai.InspectRequest(http.MethodPost, "/v1/openai/chat/completions", "", body, InspectOptions{InjectStreamUsage: true})
	if err != nil {
		t.Fatal(err)
	}
	if req.ForwardPath != "/v1/chat/completions" || !req.Stream || req.PromptHash == "" {
		t.Fatalf("unexpected inspected OpenAI req: %+v", req)
	}
	if !bytes.Contains(req.ForwardBody, []byte(`"include_usage":true`)) {
		t.Fatalf("expected include_usage injected, got %s", string(req.ForwardBody))
	}

	// Duplicate /v1 collapse for SDKs sending /v1/openai/v1/chat/completions
	dup, _ := oai.InspectRequest(http.MethodPost, "/v1/openai/v1/chat/completions", "", body, InspectOptions{})
	if dup.ForwardPath != "/v1/chat/completions" {
		t.Fatalf("expected /v1 collapse, got %s", dup.ForwardPath)
	}

	obs := oai.NewStreamObserver("gpt-4o-mini")
	obs.OnSSEData("", []byte(`{"model":"gpt-4o-mini-2024-07-18","choices":[{"delta":{"content":"Hi!"}}]}`))
	obs.OnSSEData("", []byte(`{"choices":[],"usage":{"prompt_tokens":120,"completion_tokens":40,"prompt_tokens_details":{"cached_tokens":20}}}`))
	obs.OnSSEData("", []byte(`[DONE]`))
	m := obs.Result()
	if !m.Exact || m.InputTokens != 120 || m.OutputTokens != 40 || m.CachedTokens != 20 {
		t.Fatalf("unexpected OpenAI stream metrics: %+v", m)
	}

	or := NewOpenRouterAdapter("https://openrouter.ai/api")
	if or.Name() != OpenRouter || or.UpstreamBase() != "https://openrouter.ai/api" {
		t.Fatalf("unexpected OpenRouter adapter metadata")
	}
	_, errBody := oai.FormatBlockError("loop_detected", "blocked")
	if !bytes.Contains(errBody, []byte(`"loop_detected"`)) {
		t.Fatalf("unexpected OpenAI error envelope: %s", string(errBody))
	}
}

func TestAnthropicAdapter(t *testing.T) {
	ant := NewAnthropicAdapter("https://api.anthropic.com")
	body := []byte(`{"model":"claude-sonnet-4","stream":true,"system":"You are brief.","messages":[{"role":"user","content":"Audit"}]}`)
	req, err := ant.InspectRequest(http.MethodPost, "/v1/anthropic/messages", "", body, InspectOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if req.ForwardPath != "/v1/messages" || !req.Stream || req.PromptHash == "" {
		t.Fatalf("unexpected Anthropic req: %+v", req)
	}

	obs := ant.NewStreamObserver("claude-sonnet-4")
	obs.OnSSEData("message_start", []byte(`{"type":"message_start","message":{"model":"claude-sonnet-4-20250514","usage":{"input_tokens":500,"cache_creation_input_tokens":100,"cache_read_input_tokens":200,"output_tokens":1}}}`))
	obs.OnSSEData("content_block_delta", []byte(`{"type":"content_block_delta","delta":{"text":"ok"}}`))
	obs.OnSSEData("message_delta", []byte(`{"type":"message_delta","usage":{"output_tokens":88}}`))
	m := obs.Result()
	if !m.Exact || m.InputTokens != 800 || m.CachedTokens != 200 || m.OutputTokens != 88 {
		t.Fatalf("unexpected Anthropic stream metrics: %+v", m)
	}

	jsonMetrics := ant.ParseJSONUsage("claude-sonnet-4", []byte(`{"model":"claude-sonnet-4","usage":{"input_tokens":100,"output_tokens":50}}`))
	if !jsonMetrics.Exact || jsonMetrics.InputTokens != 100 || jsonMetrics.OutputTokens != 50 {
		t.Fatalf("unexpected Anthropic JSON metrics: %+v", jsonMetrics)
	}
	_, errBody := ant.FormatBlockError("budget_exceeded", "limit")
	if !bytes.Contains(errBody, []byte(`"rate_limit_error"`)) {
		t.Fatalf("unexpected Anthropic error envelope: %s", string(errBody))
	}
}

func TestGeminiAdapterAndEndpointSanitizer(t *testing.T) {
	gem := NewGeminiAdapter("https://generativelanguage.googleapis.com")
	body := []byte(`{"contents":[{"role":"user","parts":[{"text":"Summarize"}]}]}`)
	req, err := gem.InspectRequest(http.MethodPost, "/v1/gemini/models/gemini-2.5-flash:streamGenerateContent", "alt=sse&key=AIzaSecret123", body, InspectOptions{})
	if err != nil {
		t.Fatal(err)
	}
	if req.Model != "gemini-2.5-flash" || !req.Stream {
		t.Fatalf("unexpected Gemini model/stream: %+v", req)
	}
	if strings.Contains(req.SanitizedEndpoint, "AIzaSecret123") || !strings.Contains(req.SanitizedEndpoint, "alt=sse") {
		t.Fatalf("expected ?key= stripped and alt=sse preserved, got %q", req.SanitizedEndpoint)
	}

	arrResp := []byte(`[{"candidates":[{"content":{"parts":[{"text":"a"}]}}]},{"usageMetadata":{"promptTokenCount":300,"candidatesTokenCount":50,"thoughtsTokenCount":120,"cachedContentTokenCount":80}}]`)
	m := gem.ParseJSONUsage("gemini-2.5-flash", arrResp)
	if !m.Exact || m.InputTokens != 300 || m.OutputTokens != 170 || m.CachedTokens != 80 {
		t.Fatalf("unexpected Gemini array metrics: %+v", m)
	}

	_, errBody := gem.FormatBlockError("kill_switch_active", "stopped")
	if !bytes.Contains(errBody, []byte(`"RESOURCE_EXHAUSTED"`)) {
		t.Fatalf("unexpected Gemini error envelope: %s", string(errBody))
	}
}
