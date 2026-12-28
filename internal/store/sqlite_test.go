package store

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestSQLiteStoreLifecycleAndRedaction(t *testing.T) {
	ctx := context.Background()
	dbPath := filepath.Join(t.TempDir(), "test.db")

	st, err := NewSQLiteStore(dbPath, 128)
	if err != nil {
		t.Fatalf("NewSQLiteStore: %v", err)
	}
	defer st.Close()

	// Kill switch state persistence
	active, err := st.GetKillSwitch(ctx)
	if err != nil || active {
		t.Fatalf("expected initial kill switch false, got %v (err=%v)", active, err)
	}
	if err := st.SetKillSwitch(ctx, true); err != nil {
		t.Fatalf("SetKillSwitch: %v", err)
	}
	active, err = st.GetKillSwitch(ctx)
	if err != nil || !active {
		t.Fatalf("expected kill switch true, got %v (err=%v)", active, err)
	}

	now := time.Now()
	day := DayBucketFor(now)

	if err := st.EnqueueRequest(RequestRecord{
		CreatedAt:     now.UnixMilli(),
		DayBucket:     day,
		Provider:      "openai",
		Model:         "gpt-4o-mini",
		Project:       "bot-alpha",
		UserID:        "u-1",
		Endpoint:      "/v1/chat/completions",
		PromptHash:    "abcd1234ef567890",
		PromptPreview: SanitizePreview("hello with sk-proj-1234567890abcdefSECRET", true),
		Stream:        true,
		Blocked:       false,
		StatusCode:    200,
		InputTokens:   1000,
		OutputTokens:  500,
		UsageSource:   UsageExact,
		PricingKnown:  true,
		CostUSD:       0.00045,
		LatencyMs:     120,
	}); err != nil {
		t.Fatalf("EnqueueRequest 1: %v", err)
	}

	if err := st.EnqueueRequest(RequestRecord{
		CreatedAt:    now.Add(10 * time.Millisecond).UnixMilli(),
		DayBucket:    day,
		Provider:     "anthropic",
		Model:        "claude-sonnet-4",
		Project:      "bot-alpha",
		UserID:       "u-1",
		Endpoint:     "/v1/messages",
		PromptHash:   "ffff000011112222",
		Blocked:      true,
		BlockReason:  "loop_detected",
		StatusCode:   429,
		InputTokens:  800,
		UsageSource:  UsageEstimated,
		PricingKnown: true,
		CostUSD:      0,
		LatencyMs:    1,
	}); err != nil {
		t.Fatalf("EnqueueRequest 2: %v", err)
	}

	if err := st.Flush(ctx); err != nil {
		t.Fatalf("Flush: %v", err)
	}

	snap, err := st.GetDashboardSnapshot(ctx, now)
	if err != nil {
		t.Fatalf("GetDashboardSnapshot: %v", err)
	}
	if snap.Totals.TotalRequests != 2 || snap.Totals.BlockedCount != 1 {
		t.Fatalf("unexpected totals: %+v", snap.Totals)
	}

	blockedOnly, err := st.ListRequests(ctx, RequestFilter{Filter: "blocked"})
	if err != nil || len(blockedOnly) != 1 || blockedOnly[0].BlockReason != "loop_detected" {
		t.Fatalf("expected 1 blocked request, got %+v (err=%v)", blockedOnly, err)
	}

	// Verify secret scrubbing even when redactAll=false
	preview := SanitizePreview("Use Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 and key sk-ant-api03-abcdef123456789 and AIzaSyD12345678901234567890123", false)
	if strings.Contains(preview, "sk-ant-") || strings.Contains(preview, "AIzaSy") || strings.Contains(preview, "eyJhbG") {
		t.Fatalf("SanitizePreview leaked credentials: %q", preview)
	}

	// Retention pruning deletes records older than cutoff while preserving fresh records
	oldTs := now.Add(-40 * 24 * time.Hour).UnixMilli()
	if err := st.EnqueueRequest(RequestRecord{
		CreatedAt:    oldTs,
		DayBucket:    DayBucketFor(now.Add(-40 * 24 * time.Hour)),
		Provider:     "openai",
		Model:        "gpt-4o-mini",
		Project:      "old",
		Endpoint:     "/v1/chat/completions",
		StatusCode:   200,
		UsageSource:  UsageExact,
		PricingKnown: true,
	}); err != nil {
		t.Fatal(err)
	}
	if err := st.RecordAlert(ctx, AlertRecord{
		CreatedAt: oldTs,
		Level:     "warning",
		EventType: "soft_budget",
		Message:   "old alert",
	}); err != nil {
		t.Fatal(err)
	}
	deleted, err := st.PruneOlderThan(ctx, now.Add(-30*24*time.Hour).UnixMilli())
	if err != nil || deleted != 2 {
		t.Fatalf("expected 2 pruned rows (1 req + 1 alert), got %d (err=%v)", deleted, err)
	}
	remaining, err := st.ListRequests(ctx, RequestFilter{Limit: 10})
	if err != nil || len(remaining) != 2 {
		t.Fatalf("expected 2 fresh requests preserved, got %d (err=%v)", len(remaining), err)
	}
}
