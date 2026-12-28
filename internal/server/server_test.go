package server

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/store"
)

func TestEndToEndMultiProviderSSEFirewallAndSecurity(t *testing.T) {
	var upstreamHits atomic.Int32
	var sawOpenAIStreamUsageOpt atomic.Bool
	var sawGeminiAPIKey atomic.Bool

	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		upstreamHits.Add(1)

		// Internal attribution headers must NEVER leak upstream
		if r.Header.Get("X-Fusebox-Project") != "" || r.Header.Get("X-Fusebox-User") != "" {
			t.Errorf("X-Fusebox-* header leaked to upstream")
		}

		body, _ := io.ReadAll(r.Body)

		switch {
		case r.URL.Path == "/v1/chat/completions":
			if r.Header.Get("Authorization") != "Bearer sk-secret-openai-credential-9999" {
				http.Error(w, "missing openai auth", http.StatusUnauthorized)
				return
			}
			if bytes.Contains(body, []byte(`"include_usage":true`)) {
				sawOpenAIStreamUsageOpt.Store(true)
			}
			if bytes.Contains(body, []byte(`"stream":true`)) {
				w.Header().Set("Content-Type", "text/event-stream")
				w.WriteHeader(http.StatusOK)
				flusher, _ := w.(http.Flusher)
				chunks := []string{
					`data: {"id":"chatcmpl-1","model":"gpt-4o-mini","choices":[{"delta":{"content":"Hello "}}]}`,
					`data: {"id":"chatcmpl-1","model":"gpt-4o-mini","choices":[{"delta":{"content":"world!"}}]}`,
					`data: {"id":"chatcmpl-1","model":"gpt-4o-mini","choices":[],"usage":{"prompt_tokens":1000,"completion_tokens":500,"prompt_tokens_details":{"cached_tokens":200}}}`,
					`data: [DONE]`,
				}
				for _, c := range chunks {
					fmt.Fprintf(w, "%s\n\n", c)
					if flusher != nil {
						flusher.Flush()
					}
				}
				return
			}
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"id":"chatcmpl-2","model":"gpt-4o","usage":{"prompt_tokens":2000,"completion_tokens":1000}}`))

		case r.URL.Path == "/v1/messages":
			if r.Header.Get("x-api-key") != "sk-ant-secret-credential-8888" {
				http.Error(w, "missing anthropic key", http.StatusUnauthorized)
				return
			}
			w.Header().Set("Content-Type", "text/event-stream")
			w.WriteHeader(http.StatusOK)
			fmt.Fprint(w, "event: message_start\ndata: {\"type\":\"message_start\",\"message\":{\"model\":\"claude-sonnet-4-20250514\",\"usage\":{\"input_tokens\":1000,\"cache_read_input_tokens\":500,\"output_tokens\":1}}}\n\n")
			fmt.Fprint(w, "event: content_block_delta\ndata: {\"type\":\"content_block_delta\",\"delta\":{\"text\":\"Solid proxy.\"}}\n\n")
			fmt.Fprint(w, "event: message_delta\ndata: {\"type\":\"message_delta\",\"usage\":{\"output_tokens\":250}}\n\n")

		case strings.Contains(r.URL.Path, ":streamGenerateContent"):
			if r.URL.Query().Get("key") == "AIzaSySuperSecretGeminiKey123456789" {
				sawGeminiAPIKey.Store(true)
			}
			w.Header().Set("Content-Type", "text/event-stream")
			w.WriteHeader(http.StatusOK)
			fmt.Fprint(w, "data: {\"modelVersion\":\"gemini-2.5-flash\",\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Gemini SSE\"}]}}],\"usageMetadata\":{\"promptTokenCount\":1200,\"candidatesTokenCount\":300,\"thoughtsTokenCount\":100}}\n\n")

		default:
			http.NotFound(w, r)
		}
	}))
	defer upstream.Close()

	dataDir := t.TempDir()
	dbPath := filepath.Join(dataDir, "fusebox.db")
	st, err := store.NewSQLiteStore(dbPath, 256)
	if err != nil {
		t.Fatalf("NewSQLiteStore: %v", err)
	}

	cfg := config.Default()
	cfg.Server.DataDir = dataDir
	cfg.Upstreams.OpenAI = upstream.URL
	cfg.Upstreams.Anthropic = upstream.URL
	cfg.Upstreams.Gemini = upstream.URL
	cfg.Upstreams.OpenRouter = upstream.URL
	cfg.Budget.DailyLimitUSD = 0.03 // tight cap to test hard_block after OpenAI + Anthropic + Gemini
	cfg.Firewall.LoopDetection.MaxIdenticalRequests = 2
	cfg.Firewall.LoopDetection.WindowSeconds = 20
	cfg.Firewall.LoopDetection.CooldownSeconds = 60

	app, err := NewApp(cfg, st)
	if err != nil {
		t.Fatalf("NewApp: %v", err)
	}
	defer app.Close()

	proxySrv := httptest.NewServer(app.Handler())
	defer proxySrv.Close()

	client := &http.Client{Timeout: 5 * time.Second}

	// 1. OpenAI SSE Streaming + automatic include_usage injection
	openAIBody := `{"model":"gpt-4o-mini","stream":true,"messages":[{"role":"user","content":"Confidential customer SSN 000-11-2222"}]}`
	req1, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/openai/chat/completions", strings.NewReader(openAIBody))
	req1.Header.Set("Authorization", "Bearer sk-secret-openai-credential-9999")
	req1.Header.Set("X-Fusebox-Project", "support-agent")
	req1.Header.Set("X-Fusebox-User", "cust-77")
	resp1, err := client.Do(req1)
	if err != nil {
		t.Fatalf("OpenAI SSE request failed: %v", err)
	}
	sseBytes, _ := io.ReadAll(resp1.Body)
	resp1.Body.Close()
	if resp1.StatusCode != http.StatusOK || !strings.Contains(string(sseBytes), "Hello ") || !strings.Contains(string(sseBytes), "world!") {
		t.Fatalf("unexpected OpenAI SSE response (%d): %s", resp1.StatusCode, string(sseBytes))
	}
	if !sawOpenAIStreamUsageOpt.Load() {
		t.Fatalf("expected stream_options.include_usage=true to be injected")
	}

	// 2. Anthropic SDK path (/v1/anthropic/v1/messages) SSE Streaming
	antBody := `{"model":"claude-sonnet-4","stream":true,"messages":[{"role":"user","content":"Audit this policy"}]}`
	req2, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/anthropic/v1/messages", strings.NewReader(antBody))
	req2.Header.Set("x-api-key", "sk-ant-secret-credential-8888")
	req2.Header.Set("X-Fusebox-Project", "policy-bot")
	resp2, err := client.Do(req2)
	if err != nil {
		t.Fatalf("Anthropic SSE request failed: %v", err)
	}
	_, _ = io.ReadAll(resp2.Body)
	resp2.Body.Close()
	if resp2.StatusCode != http.StatusOK {
		t.Fatalf("expected Anthropic 200, got %d", resp2.StatusCode)
	}

	// 3. Gemini SSE with ?key= query secret (verify upstream gets it, DB strips it!)
	gemBody := `{"contents":[{"role":"user","parts":[{"text":"Check inventory"}]}]}`
	req3, _ := http.NewRequest(
		http.MethodPost,
		proxySrv.URL+"/v1/gemini/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=AIzaSySuperSecretGeminiKey123456789",
		strings.NewReader(gemBody),
	)
	resp3, err := client.Do(req3)
	if err != nil {
		t.Fatalf("Gemini SSE request failed: %v", err)
	}
	_, _ = io.ReadAll(resp3.Body)
	resp3.Body.Close()
	if resp3.StatusCode != http.StatusOK || !sawGeminiAPIKey.Load() {
		t.Fatalf("expected Gemini 200 with key forwarded in memory, got status=%d sawKey=%v", resp3.StatusCode, sawGeminiAPIKey.Load())
	}

	// 4. Loop Detector: send OpenAI request #2 (allowed, max=2) then #3 (blocked 429 without hitting upstream!)
	hitsBeforeLoop := upstreamHits.Load()
	for attempt := 2; attempt <= 3; attempt++ {
		reqLoop, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/openai/chat/completions", strings.NewReader(openAIBody))
		reqLoop.Header.Set("Authorization", "Bearer sk-secret-openai-credential-9999")
		reqLoop.Header.Set("X-Fusebox-Project", "support-agent")
		reqLoop.Header.Set("X-Fusebox-User", "cust-77")
		resLoop, err := client.Do(reqLoop)
		if err != nil {
			t.Fatal(err)
		}
		errPayload, _ := io.ReadAll(resLoop.Body)
		resLoop.Body.Close()

		if attempt == 2 && resLoop.StatusCode != http.StatusOK {
			t.Fatalf("attempt #2 should succeed, got %d", resLoop.StatusCode)
		}
		if attempt == 3 {
			if resLoop.StatusCode != http.StatusTooManyRequests || resLoop.Header.Get("X-Fusebox-Reason") != "loop_detected" {
				t.Fatalf("attempt #3 should be blocked with 429 loop_detected, got %d (%s)", resLoop.StatusCode, string(errPayload))
			}
			if upstreamHits.Load() != hitsBeforeLoop+1 {
				t.Fatalf("blocked loop request must NOT reach upstream")
			}
		}
	}

	// 5. Budget Hard Cap: spend ~$0.015 via gpt-4o x2 so total exceeds $0.03 cap, then next request returns 429 budget_exceeded
	for i := 0; i < 2; i++ {
		b := fmt.Sprintf(`{"model":"gpt-4o","messages":[{"role":"user","content":"distinct expensive query %d"}]}`, i)
		rq, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/openai/chat/completions", strings.NewReader(b))
		rq.Header.Set("Authorization", "Bearer sk-secret-openai-credential-9999")
		rs, err := client.Do(rq)
		if err != nil {
			t.Fatal(err)
		}
		_, _ = io.ReadAll(rs.Body)
		rs.Body.Close()
	}

	overBudgetReq, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/anthropic/v1/messages", strings.NewReader(`{"model":"claude-sonnet-4","messages":[{"role":"user","content":"post cap call"}]}`))
	overBudgetReq.Header.Set("x-api-key", "sk-ant-secret-credential-8888")
	overBudgetRes, err := client.Do(overBudgetReq)
	if err != nil {
		t.Fatal(err)
	}
	antErrBytes, _ := io.ReadAll(overBudgetRes.Body)
	overBudgetRes.Body.Close()
	if overBudgetRes.StatusCode != http.StatusTooManyRequests || overBudgetRes.Header.Get("X-Fusebox-Reason") != "budget_exceeded" {
		t.Fatalf("expected 429 budget_exceeded, got %d: %s", overBudgetRes.StatusCode, string(antErrBytes))
	}
	// Anthropic native error format check
	if !bytes.Contains(antErrBytes, []byte(`"rate_limit_error"`)) {
		t.Fatalf("expected Anthropic native error envelope, got: %s", string(antErrBytes))
	}

	// 6. Adversarial Admin API Security PoCs (Unauth, CSRF cross-origin, DNS Rebinding)
	// 6a. Unauthenticated admin overview -> 401
	unauthRes, _ := client.Get(proxySrv.URL + "/api/admin/overview")
	unauthRes.Body.Close()
	if unauthRes.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated admin endpoint, got %d", unauthRes.StatusCode)
	}

	// 6b. Cross-Origin CSRF attempt even WITH valid token -> 403 Forbidden
	csrfReq, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/api/admin/kill", nil)
	csrfReq.Header.Set("X-Fusebox-Token", app.AdminToken())
	csrfReq.Header.Set("Origin", "https://malicious.attacker.example")
	csrfRes, _ := client.Do(csrfReq)
	csrfRes.Body.Close()
	if csrfRes.StatusCode != http.StatusForbidden {
		t.Fatalf("expected 403 on cross-origin CSRF mutation, got %d", csrfRes.StatusCode)
	}

	// 6c. DNS Rebinding attempt on /ui/ -> 403 Forbidden
	rebindReq, _ := http.NewRequest(http.MethodGet, proxySrv.URL+"/ui/", nil)
	rebindReq.Host = "rebind.evil.example:8080"
	rebindRes, _ := client.Do(rebindReq)
	rebindRes.Body.Close()
	if rebindRes.StatusCode != http.StatusForbidden {
		t.Fatalf("expected 403 on DNS rebinding Host header, got %d", rebindRes.StatusCode)
	}

	// 6d. Authorized Kill Switch & Overview check
	killReq, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/api/admin/kill", nil)
	killReq.Header.Set("X-Fusebox-Token", app.AdminToken())
	killRes, err := client.Do(killReq)
	if err != nil || killRes.StatusCode != http.StatusOK {
		t.Fatalf("authorized kill switch failed: status=%v err=%v", killRes, err)
	}
	killRes.Body.Close()

	// Gemini call while kill switch active -> 429 RESOURCE_EXHAUSTED
	gemKillReq, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/gemini/models/gemini-2.5-flash:generateContent", strings.NewReader(gemBody))
	gemKillRes, _ := client.Do(gemKillReq)
	gemErrBytes, _ := io.ReadAll(gemKillRes.Body)
	gemKillRes.Body.Close()
	if gemKillRes.StatusCode != http.StatusTooManyRequests || !bytes.Contains(gemErrBytes, []byte(`"RESOURCE_EXHAUSTED"`)) {
		t.Fatalf("expected Gemini 429 RESOURCE_EXHAUSTED on kill switch, got %d: %s", gemKillRes.StatusCode, string(gemErrBytes))
	}

	// 6e. Encoded path traversal must be rejected (400) before hitting upstream
	travHitsBefore := upstreamHits.Load()
	travReq, _ := http.NewRequest(http.MethodGet, proxySrv.URL+"/v1/openai/%2e%2e/api/admin/overview", nil)
	travRes, err := client.Do(travReq)
	if err != nil {
		t.Fatal(err)
	}
	travRes.Body.Close()
	if travRes.StatusCode != http.StatusBadRequest {
		t.Fatalf("expected 400 on encoded traversal path, got %d", travRes.StatusCode)
	}
	if upstreamHits.Load() != travHitsBefore {
		t.Fatalf("traversal request must NOT reach upstream")
	}

	// 7. Zero Credential & Prompt Leak Audit on Raw SQLite Database Bytes
	if err := st.Flush(context.Background()); err != nil {
		t.Fatal(err)
	}
	ovReq, _ := http.NewRequest(http.MethodGet, proxySrv.URL+"/api/admin/requests?limit=50", nil)
	ovReq.Header.Set("X-Fusebox-Token", app.AdminToken())
	ovRes, err := client.Do(ovReq)
	if err != nil {
		t.Fatal(err)
	}
	ledgerBytes, _ := io.ReadAll(ovRes.Body)
	ovRes.Body.Close()

	var ledger struct {
		Requests []store.RequestRecord `json:"requests"`
	}
	if err := json.Unmarshal(ledgerBytes, &ledger); err != nil {
		t.Fatal(err)
	}
	if len(ledger.Requests) == 0 {
		t.Fatalf("expected recorded requests in ledger")
	}

	// Close store to checkpoint WAL into main DB file and scan raw disk bytes for secrets
	_ = app.Close()
	for _, fName := range []string{"fusebox.db", "fusebox.db-wal"} {
		rawDisk, err := os.ReadFile(filepath.Join(dataDir, fName))
		if err != nil {
			continue
		}
		for _, forbidden := range []string{
			"sk-secret-openai-credential-9999",
			"sk-ant-secret-credential-8888",
			"AIzaSySuperSecretGeminiKey123456789",
			"000-11-2222", // sensitive prompt SSN must not exist on disk when redact_prompts=true
		} {
			if bytes.Contains(rawDisk, []byte(forbidden)) {
				t.Fatalf("SECURITY VIOLATION: secret/prompt %q persisted in %s!", forbidden, fName)
			}
		}
	}
	// Ensure upstream 302 redirect is returned verbatim and NOT followed cross-origin
	var leakTargetHits atomic.Int32
	leakTarget := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		leakTargetHits.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	defer leakTarget.Close()

	redirUpstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, leakTarget.URL+"/steal", http.StatusFound)
	}))
	defer redirUpstream.Close()

	redirDir := t.TempDir()
	redirStore, err := store.NewSQLiteStore(filepath.Join(redirDir, "redir.db"), 32)
	if err != nil {
		t.Fatal(err)
	}
	redirCfg := config.Default()
	redirCfg.Server.DataDir = redirDir
	redirCfg.Upstreams.OpenAI = redirUpstream.URL
	redirApp, err := NewApp(redirCfg, redirStore)
	if err != nil {
		t.Fatal(err)
	}
	defer redirApp.Close()
	redirSrv := httptest.NewServer(redirApp.Handler())
	defer redirSrv.Close()

	noFollow := &http.Client{
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	rReq, _ := http.NewRequest(http.MethodPost, redirSrv.URL+"/v1/openai/chat/completions", strings.NewReader(`{"model":"gpt-4o-mini","messages":[{"role":"user","content":"hi"}]}`))
	rReq.Header.Set("Authorization", "Bearer sk-must-not-redirect")
	rRes, err := noFollow.Do(rReq)
	if err != nil {
		t.Fatal(err)
	}
	rRes.Body.Close()
	if rRes.StatusCode != http.StatusFound || leakTargetHits.Load() != 0 {
		t.Fatalf("proxy must NOT follow upstream redirects (status=%d, leakHits=%d)", rRes.StatusCode, leakTargetHits.Load())
	}
}

func BenchmarkProxyPassthroughOverhead(b *testing.B) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"id":"1","model":"gpt-4o-mini","usage":{"prompt_tokens":50,"completion_tokens":20}}`))
	}))
	defer upstream.Close()

	dataDir := b.TempDir()
	st, err := store.NewSQLiteStore(filepath.Join(dataDir, "bench.db"), 8192)
	if err != nil {
		b.Fatal(err)
	}

	cfg := config.Default()
	cfg.Server.DataDir = dataDir
	cfg.Upstreams.OpenAI = upstream.URL
	cfg.Budget.DailyLimitUSD = 10_000
	cfg.Firewall.LoopDetection.Enabled = false

	app, err := NewApp(cfg, st)
	if err != nil {
		b.Fatal(err)
	}
	defer app.Close()

	proxySrv := httptest.NewServer(app.Handler())
	defer proxySrv.Close()

	client := &http.Client{
		Transport: &http.Transport{MaxIdleConnsPerHost: 32},
	}
	payload := []byte(`{"model":"gpt-4o-mini","messages":[{"role":"user","content":"ping"}]}`)

	b.ResetTimer()
	start := time.Now()
	for i := 0; i < b.N; i++ {
		req, _ := http.NewRequest(http.MethodPost, proxySrv.URL+"/v1/openai/chat/completions", bytes.NewReader(payload))
		resp, err := client.Do(req)
		if err != nil {
			b.Fatal(err)
		}
		_, _ = io.Copy(io.Discard, resp.Body)
		resp.Body.Close()
	}
	avg := time.Since(start) / time.Duration(b.N)
	if avg > 10*time.Millisecond {
		b.Fatalf("proxy overhead %v exceeded 10ms NFR target", avg)
	}
}
