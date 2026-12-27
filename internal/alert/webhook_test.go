package alert

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/firewall"
	"github.com/muhfaiizr/fusebox/internal/store"
)

func TestWebhookDeduplicationAndSSRFGuard(t *testing.T) {
	var hits atomic.Int32
	var receivedText atomic.Value

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err == nil {
			if txt, ok := body["text"].(string); ok {
				receivedText.Store(txt)
			}
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	st, err := store.NewSQLiteStore(filepath.Join(t.TempDir(), "alerts.db"), 64)
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()

	// 1. Default SSRF policy blocks loopback webhook URLs
	blockedDisp := NewDispatcher(config.AlertsConfig{
		WebhookURL:           srv.URL,
		CooldownSeconds:      60,
		AllowPrivateWebhooks: false,
	}, st)
	blockedDisp.Notify(time.Now(), firewall.AlertSignal{
		Level:     "critical",
		EventType: "loop_detected",
		DedupKey:  "ssrf-test",
		Message:   "blocked loopback target",
	})
	blockedDisp.Close()
	if hits.Load() != 0 {
		t.Fatalf("expected SSRF policy to block loopback webhook, got %d hits", hits.Load())
	}

	// 2. Opt-in private webhook delivers once and deduplicates bursts within cooldown window
	disp := NewDispatcher(config.AlertsConfig{
		WebhookURL:           srv.URL,
		CooldownSeconds:      60,
		AllowPrivateWebhooks: true,
	}, st)
	now := time.Now()
	for i := 0; i < 15; i++ {
		disp.Notify(now.Add(time.Duration(i)*time.Second), firewall.AlertSignal{
			Level:     "critical",
			EventType: "loop_detected",
			DedupKey:  "loop:projectA:hash1",
			Message:   "runaway loop intercepted",
		})
	}
	disp.Close()

	if hits.Load() != 1 {
		t.Fatalf("expected deduplicated webhook to fire once, got %d hits", hits.Load())
	}
	if got, _ := receivedText.Load().(string); got == "" {
		t.Fatalf("expected formatted webhook text payload")
	}

	records, err := st.ListAlerts(context.Background(), 10)
	if err != nil || len(records) != 2 {
		t.Fatalf("expected 2 alert records (1 undelivered SSRF, 1 delivered), got %+v (err=%v)", records, err)
	}
}
