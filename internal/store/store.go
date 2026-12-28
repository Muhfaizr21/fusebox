package store

import (
	"context"
	"regexp"
	"strings"
	"time"
)

const (
	UsageExact     = "exact"
	UsageEstimated = "estimated"
	UsageNone      = "none"
)

type RequestRecord struct {
	ID            int64   `json:"id"`
	CreatedAt     int64   `json:"created_at"`
	DayBucket     string  `json:"day_bucket"`
	Provider      string  `json:"provider"`
	Model         string  `json:"model"`
	Project       string  `json:"project"`
	UserID        string  `json:"user_id"`
	Endpoint      string  `json:"endpoint"`
	PromptHash    string  `json:"prompt_hash"`
	PromptPreview string  `json:"prompt_preview,omitempty"`
	Stream        bool    `json:"stream"`
	Blocked       bool    `json:"blocked"`
	BlockReason   string  `json:"block_reason"`
	StatusCode    int     `json:"status_code"`
	InputTokens   int     `json:"input_tokens"`
	OutputTokens  int     `json:"output_tokens"`
	CachedTokens  int     `json:"cached_tokens"`
	UsageSource   string  `json:"usage_source"`
	PricingKnown  bool    `json:"pricing_known"`
	CostUSD       float64 `json:"cost_usd"`
	LatencyMs     int64   `json:"latency_ms"`
}

type AlertRecord struct {
	ID        int64  `json:"id"`
	CreatedAt int64  `json:"created_at"`
	Level     string `json:"level"`
	EventType string `json:"event_type"`
	Message   string `json:"message"`
	Delivered bool   `json:"delivered"`
}

type BreakdownRow struct {
	Key           string  `json:"key"`
	Requests      int64   `json:"requests"`
	Blocked       int64   `json:"blocked"`
	InputTokens   int64   `json:"input_tokens"`
	OutputTokens  int64   `json:"output_tokens"`
	CostUSD       float64 `json:"cost_usd"`
	UnpricedCount int64   `json:"unpriced_count"`
}

type HourlyBucket struct {
	Hour         string  `json:"hour"` // "15:00"
	TimestampMs  int64   `json:"timestamp_ms"`
	Requests     int64   `json:"requests"`
	Blocked      int64   `json:"blocked"`
	CostUSD      float64 `json:"cost_usd"`
	InputTokens  int64   `json:"input_tokens"`
	OutputTokens int64   `json:"output_tokens"`
}

type DayTotals struct {
	DayBucket     string             `json:"day_bucket"`
	TotalCostUSD  float64            `json:"total_cost_usd"`
	TotalRequests int64              `json:"total_requests"`
	BlockedCount  int64              `json:"blocked_count"`
	ErrorCount    int64              `json:"error_count"`
	UnpricedCount int64              `json:"unpriced_count"`
	InputTokens   int64              `json:"input_tokens"`
	OutputTokens  int64              `json:"output_tokens"`
	ByProject     map[string]float64 `json:"by_project"`
	ByUser        map[string]float64 `json:"by_user"`
	ByModel       map[string]float64 `json:"by_model"`
}

type DashboardSnapshot struct {
	Totals     DayTotals      `json:"totals"`
	ByModel    []BreakdownRow `json:"by_model"`
	ByProject  []BreakdownRow `json:"by_project"`
	Hourly24h  []HourlyBucket `json:"hourly_24h"`
	QueueDrops int64          `json:"queue_drops"`
}

type RequestFilter struct {
	Limit    int
	Filter   string // all | blocked | allowed | errors
	Provider string
	Project  string
}

type Store interface {
	GetKillSwitch(ctx context.Context) (bool, error)
	SetKillSwitch(ctx context.Context, active bool) error
	EnqueueRequest(rec RequestRecord) error
	RecordAlert(ctx context.Context, rec AlertRecord) error
	LoadDayTotals(ctx context.Context, dayBucket string) (DayTotals, error)
	GetDashboardSnapshot(ctx context.Context, now time.Time) (DashboardSnapshot, error)
	ListRequests(ctx context.Context, f RequestFilter) ([]RequestRecord, error)
	ListAlerts(ctx context.Context, limit int) ([]AlertRecord, error)
	ResetDay(ctx context.Context, dayBucket string) error
	PruneOlderThan(ctx context.Context, cutoffMs int64) (int64, error)
	QueueDrops() int64
	Flush(ctx context.Context) error
	Close() error
}

func DayBucketFor(t time.Time) string {
	return t.Local().Format("2006-01-02")
}

var secretPatterns = []*regexp.Regexp{
	regexp.MustCompile(`(?i)\b(bearer\s+)[a-z0-9._\-]{10,}`),
	regexp.MustCompile(`\bsk-[a-zA-Z0-9_\-]{12,}`),
	regexp.MustCompile(`\bAIza[0-9A-Za-z_\-]{20,}`),
	regexp.MustCompile(`(?i)(api[_-]?key|token|secret|password)\s*[:=]\s*["']?[^\s"',;]{8,}`),
}

// SanitizePreview enforces secret scrubbing even if a user disables redact_prompts.
func SanitizePreview(raw string, redactAll bool) string {
	if redactAll || strings.TrimSpace(raw) == "" {
		return ""
	}
	clean := strings.TrimSpace(raw)
	if len(clean) > 240 {
		clean = clean[:240] + "..."
	}
	for _, re := range secretPatterns {
		clean = re.ReplaceAllString(clean, "[REDACTED]")
	}
	return clean
}
