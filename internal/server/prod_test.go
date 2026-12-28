package server

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/store"
)

func TestMidStreamDisconnectAbortsUpstreamAndRecords499(t *testing.T) {
	upstreamCanceled := make(chan struct{}, 1)
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)
		flusher, _ := w.(http.Flusher)
		fmt.Fprint(w, "data: {\"model\":\"gpt-4o-mini\",\"choices\":[{\"delta\":{\"content\":\"start\"}}]}\n\n")
		if flusher != nil {
			flusher.Flush()
		}
		select {
		case <-r.Context().Done():
			upstreamCanceled <- struct{}{}
		case <-time.After(4 * time.Second):
		}
	}))
	defer upstream.Close()

	dataDir := t.TempDir()
	st, err := store.NewSQLiteStore(filepath.Join(dataDir, "disc.db"), 64)
	if err != nil {
		t.Fatal(err)
	}
	cfg := config.Default()
	cfg.Server.DataDir = dataDir
	cfg.Upstreams.OpenAI = upstream.URL
	cfg.Budget.DailyLimitUSD = 10.0

	app, err := NewApp(cfg, st)
	if err != nil {
		t.Fatal(err)
	}
	defer app.Close()

	proxySrv := httptest.NewServer(app.Handler())
	defer proxySrv.Close()

	reqCtx, cancel := context.WithCancel(context.Background())
	req, _ := http.NewRequestWithContext(reqCtx, http.MethodPost, proxySrv.URL+"/v1/openai/chat/completions", strings.NewReader(`{"model":"gpt-4o-mini","stream":true,"messages":[{"role":"user","content":"long"}]}`))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	buf := make([]byte, 32)
	_, _ = resp.Body.Read(buf)
	cancel()
	resp.Body.Close()

	select {
	case <-upstreamCanceled:
	case <-time.After(2 * time.Second):
		t.Fatalf("expected upstream stream context to cancel after client disconnect")
	}

	time.Sleep(100 * time.Millisecond)
	_ = st.Flush(context.Background())

	recs, err := st.ListRequests(context.Background(), store.RequestFilter{Limit: 10})
	if err != nil || len(recs) != 1 {
		t.Fatalf("expected 1 ledger record, got %+v (err=%v)", recs, err)
	}
	if recs[0].StatusCode != 499 {
		t.Fatalf("expected status 499 on client disconnect, got %d", recs[0].StatusCode)
	}
	if app.engine.Status(time.Now()).Budget.InFlightReserveUSD != 0 {
		t.Fatalf("expected in-flight reserve released after disconnect")
	}
}

func TestAdminBruteForceRateLimitAndPrometheusMetrics(t *testing.T) {
	dataDir := t.TempDir()
	st, err := store.NewSQLiteStore(filepath.Join(dataDir, "rl.db"), 64)
	if err != nil {
		t.Fatal(err)
	}
	cfg := config.Default()
	cfg.Server.DataDir = dataDir
	cfg.Server.MetricsEnabled = true

	app, err := NewApp(cfg, st)
	if err != nil {
		t.Fatal(err)
	}
	defer app.Close()

	srv := httptest.NewServer(app.Handler())
	defer srv.Close()

	// Unauthenticated /metrics -> 401
	unauthM, err := http.Get(srv.URL + "/metrics")
	if err != nil {
		t.Fatal(err)
	}
	unauthM.Body.Close()
	if unauthM.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated /metrics, got %d", unauthM.StatusCode)
	}

	// 9 more bad tokens (total 10 failures) -> 401, then 11th -> 429 Too Many Requests
	for i := 0; i < 9; i++ {
		rq, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/admin/overview", nil)
		rq.Header.Set("X-Fusebox-Token", "bad-token")
		rs, err := http.DefaultClient.Do(rq)
		if err != nil {
			t.Fatal(err)
		}
		rs.Body.Close()
		if rs.StatusCode != http.StatusUnauthorized {
			t.Fatalf("attempt %d expected 401, got %d", i+2, rs.StatusCode)
		}
	}

	blockedReq, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/admin/overview", nil)
	blockedReq.Header.Set("X-Fusebox-Token", app.AdminToken())
	blockedRes, err := http.DefaultClient.Do(blockedReq)
	if err != nil {
		t.Fatal(err)
	}
	blockedRes.Body.Close()
	if blockedRes.StatusCode != http.StatusTooManyRequests || blockedRes.Header.Get("Retry-After") == "" {
		t.Fatalf("expected 429 with Retry-After after 10 bad auth attempts, got %d", blockedRes.StatusCode)
	}

	// Fresh limiter check: authorized /metrics returns valid Prometheus text exposition
	app.authLimiter.Reset("127.0.0.1")
	mReq, _ := http.NewRequest(http.MethodGet, srv.URL+"/metrics", nil)
	mReq.Header.Set("Authorization", "Bearer "+app.AdminToken())
	mRes, err := http.DefaultClient.Do(mReq)
	if err != nil {
		t.Fatal(err)
	}
	mBody, _ := io.ReadAll(mRes.Body)
	mRes.Body.Close()
	if mRes.StatusCode != http.StatusOK || !strings.Contains(string(mBody), "fusebox_daily_spend_usd") {
		t.Fatalf("expected 200 Prometheus metrics payload, got %d: %s", mRes.StatusCode, string(mBody))
	}
}
