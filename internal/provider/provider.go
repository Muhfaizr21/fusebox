package provider

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/url"
	"strings"
)

const (
	OpenAI     = "openai"
	Anthropic  = "anthropic"
	Gemini     = "gemini"
	OpenRouter = "openrouter"
)

type InspectOptions struct {
	InjectStreamUsage bool
}

type InspectedRequest struct {
	Provider          string
	Model             string
	Stream            bool
	TrackLoopAndCap   bool
	PromptHash        string
	CanonicalText     string
	PreviewText       string
	SanitizedEndpoint string
	ForwardPath       string
	ForwardRawQuery   string
	ForwardBody       []byte
}

type UsageMetrics struct {
	Model             string
	InputTokens       int
	OutputTokens      int
	CachedTokens      int
	Exact             bool
	StreamedTextBytes int
}

type StreamObserver interface {
	OnSSEData(eventType string, data []byte)
	Result() UsageMetrics
}

type Adapter interface {
	Name() string
	UpstreamBase() string
	InspectRequest(method, incomingPath, rawQuery string, body []byte, opts InspectOptions) (InspectedRequest, error)
	ParseJSONUsage(fallbackModel string, respBody []byte) UsageMetrics
	NewStreamObserver(fallbackModel string) StreamObserver
	FormatBlockError(reason, message string) (contentType string, body []byte)
}

func HashPrompt(provider, model, canonical string) string {
	if strings.TrimSpace(canonical) == "" {
		return ""
	}
	h := sha256.New()
	h.Write([]byte(provider))
	h.Write([]byte{0})
	h.Write([]byte(strings.ToLower(strings.TrimSpace(model))))
	h.Write([]byte{0})
	h.Write([]byte(canonical))
	sum := h.Sum(nil)
	return hex.EncodeToString(sum[:8]) // 16-char collision-resistant hex fingerprint
}

var sensitiveQueryParams = map[string]bool{
	"key":          true,
	"api_key":      true,
	"apikey":       true,
	"access_token": true,
	"token":        true,
	"secret":       true,
}

func SanitizeEndpoint(path, rawQuery string) string {
	if rawQuery == "" {
		return path
	}
	vals, err := url.ParseQuery(rawQuery)
	if err != nil {
		return path
	}
	for k := range vals {
		if sensitiveQueryParams[strings.ToLower(k)] {
			vals.Del(k)
		}
	}
	enc := vals.Encode()
	if enc == "" {
		return path
	}
	return path + "?" + enc
}

func FormatOpenAIError(reason, message string) (string, []byte) {
	payload := map[string]any{
		"error": map[string]any{
			"message": message,
			"type":    "fusebox_firewall_error",
			"param":   nil,
			"code":    reason,
		},
	}
	b, _ := json.Marshal(payload)
	return "application/json", b
}

func FormatAnthropicError(reason, message string) (string, []byte) {
	payload := map[string]any{
		"type": "error",
		"error": map[string]any{
			"type":    "rate_limit_error",
			"code":    reason,
			"message": message,
		},
	}
	b, _ := json.Marshal(payload)
	return "application/json", b
}

func FormatGeminiError(reason, message string) (string, []byte) {
	payload := map[string]any{
		"error": map[string]any{
			"code":    429,
			"message": message,
			"status":  "RESOURCE_EXHAUSTED",
			"details": []map[string]any{
				{"reason": reason, "domain": "fusebox.local"},
			},
		},
	}
	b, _ := json.Marshal(payload)
	return "application/json", b
}
