package firewall

import (
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/pricing"
)

func newTestEngine(t testing.TB, mutate func(*config.Config)) *Engine {
	t.Helper()
	cfg := config.Default()
	if mutate != nil {
		mutate(&cfg)
	}
	cat, err := pricing.NewCatalog(cfg.Pricing)
	if err != nil {
		t.Fatalf("NewCatalog: %v", err)
	}
	return NewEngine(cfg, cat, time.Now())
}

func TestKillSwitchAndPayloadGuard(t *testing.T) {
	eng := newTestEngine(t, func(c *config.Config) {
		c.Firewall.MaxInputTokens = 50
	})

	now := time.Now()
	eng.SetKillSwitch(true)
	dec := eng.Evaluate(now, EvalInput{
		Provider:        "openai",
		Model:           "gpt-4o-mini",
		Project:         "default",
		CanonicalText:   "short prompt",
		TrackLoopAndCap: true,
	})
	if dec.Allowed || dec.Reason != ReasonKillSwitch {
		t.Fatalf("expected kill_switch_active block, got %+v", dec)
	}

	eng.SetKillSwitch(false)
	oversized := strings.Repeat("token payload word ", 40) // >50 tokens
	dec = eng.Evaluate(now, EvalInput{
		Provider:        "openai",
		Model:           "gpt-4o-mini",
		Project:         "default",
		CanonicalText:   oversized,
		TrackLoopAndCap: true,
	})
	if dec.Allowed || dec.Reason != ReasonPayloadGuard {
		t.Fatalf("expected payload_too_large block, got %+v", dec)
	}
}

func TestLoopDetectorSlidingWindowAndCooldown(t *testing.T) {
	eng := newTestEngine(t, func(c *config.Config) {
		c.Firewall.LoopDetection.MaxIdenticalRequests = 3
		c.Firewall.LoopDetection.WindowSeconds = 10
		c.Firewall.LoopDetection.CooldownSeconds = 30
	})

	t0 := time.Now()
	in := EvalInput{
		Provider:        "openai",
		Model:           "gpt-4o-mini",
		Project:         "agent-worker",
		UserID:          "u-42",
		PromptHash:      "deadbeef12345678",
		CanonicalText:   "repeat the exact same tool call",
		TrackLoopAndCap: true,
	}

	// First 3 identical requests within 10s are allowed
	for i := 1; i <= 3; i++ {
		dec := eng.Evaluate(t0.Add(time.Duration(i)*time.Second), in)
		if !dec.Allowed {
			t.Fatalf("request #%d should be allowed, got blocked: %+v", i, dec)
		}
		eng.Commit(t0.Add(time.Duration(i)*time.Second), dec.Reservation, 0.0001)
	}

	// 4th identical request trips the loop breaker and emits exactly 1 critical alert
	dec4 := eng.Evaluate(t0.Add(4*time.Second), in)
	if dec4.Allowed || dec4.Reason != ReasonLoopDetected || dec4.RetryAfterSecond != 30 {
		t.Fatalf("request #4 should trip loop cooldown, got: %+v", dec4)
	}
	if len(dec4.Alerts) != 1 {
		t.Fatalf("expected 1 alert on initial loop trip, got %d", len(dec4.Alerts))
	}

	// 5th identical request during cooldown remains blocked without spamming duplicate alerts
	dec5 := eng.Evaluate(t0.Add(15*time.Second), in)
	if dec5.Allowed || dec5.Reason != ReasonLoopDetected {
		t.Fatalf("request #5 during cooldown should stay blocked, got: %+v", dec5)
	}
	if len(dec5.Alerts) != 0 {
		t.Fatalf("expected 0 alerts while already in cooldown, got %d", len(dec5.Alerts))
	}

	// Different prompt hash on same project is NOT blocked
	other := in
	other.PromptHash = "different99999999"
	if decOther := eng.Evaluate(t0.Add(16*time.Second), other); !decOther.Allowed {
		t.Fatalf("distinct prompt should not be blocked by loop cooldown")
	}

	// After 35s (past 30s cooldown), prompt is allowed again
	decAfter := eng.Evaluate(t0.Add(35*time.Second), in)
	if !decAfter.Allowed {
		t.Fatalf("request after cooldown expiry should be allowed, got: %+v", decAfter)
	}
}

func TestConcurrentInFlightBudgetReservationPreventsOvershoot(t *testing.T) {
	// Configure o1 ($15 / 1M input tokens) with a tight $0.05 daily cap.
	// Each ~1,000-token prompt reserves ~$0.015 pre-flight, so at most 3 concurrent
	// requests ($0.045 <= $0.05) can pass pre-flight simultaneously!
	eng := newTestEngine(t, func(c *config.Config) {
		c.Budget.DailyLimitUSD = 0.05
		c.Budget.Mode = config.ModeHardBlock
		c.Firewall.LoopDetection.Enabled = false
	})

	prompt := strings.Repeat("abcd", 950) // ~1014 estimated tokens -> ~$0.01521 reserved on o1
	now := time.Now()

	const workers = 30
	var wg sync.WaitGroup
	var allowedCount atomic.Int32
	var blockedCount atomic.Int32

	startGate := make(chan struct{})
	reservations := make(chan Reservation, workers)

	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			<-startGate
			dec := eng.Evaluate(now, EvalInput{
				Provider:        "openai",
				Model:           "o1",
				Project:         "burst-test",
				CanonicalText:   prompt,
				TrackLoopAndCap: true,
			})
			if dec.Allowed {
				allowedCount.Add(1)
				reservations <- dec.Reservation
			} else if dec.Reason == ReasonBudgetExceeded {
				blockedCount.Add(1)
			}
		}(i)
	}

	close(startGate)
	wg.Wait()
	close(reservations)

	gotAllowed := allowedCount.Load()
	if gotAllowed < 1 || gotAllowed > 3 {
		t.Fatalf("expected pre-flight reservation to cap concurrent burst to <=3 allowed requests, got %d allowed / %d blocked", gotAllowed, blockedCount.Load())
	}

	for res := range reservations {
		eng.Commit(now, res, 0.016)
	}

	st := eng.Status(now)
	if st.Budget.InFlightReserveUSD != 0 {
		t.Fatalf("expected all in-flight reservations released, got %f", st.Budget.InFlightReserveUSD)
	}
}

func BenchmarkEngineEvaluate(b *testing.B) {
	eng := newTestEngine(b, func(c *config.Config) {
		c.Budget.DailyLimitUSD = 1000.0
		c.Firewall.LoopDetection.MaxIdenticalRequests = 1_000_000
	})
	now := time.Now()
	in := EvalInput{
		Provider:        "openai",
		Model:           "gpt-4o-mini",
		Project:         "bench",
		UserID:          "u-1",
		PromptHash:      "1122334455667788",
		CanonicalText:   "Summarize this production incident trace in three bullet points.",
		TrackLoopAndCap: true,
	}

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		dec := eng.Evaluate(now, in)
		if dec.Allowed {
			eng.Commit(now, dec.Reservation, 0.00001)
		}
	}
}
