package firewall

import (
	"fmt"
	"sync"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/store"
)

type Reservation struct {
	Active    bool
	DayBucket string
	AmountUSD float64
	Project   string
	UserID    string
	Model     string
}

type BudgetStatus struct {
	DayBucket          string  `json:"day_bucket"`
	DailyLimitUSD      float64 `json:"daily_limit_usd"`
	SpentUSD           float64 `json:"spent_usd"`
	InFlightReserveUSD float64 `json:"in_flight_reserve_usd"`
	RemainingUSD       float64 `json:"remaining_usd"`
	UsagePercent       float64 `json:"usage_percent"`
	SoftWarningPercent int     `json:"soft_warning_percent"`
	Mode               string  `json:"mode"`
	BudgetTripped      bool    `json:"budget_tripped"`
}

type BudgetCheckOutcome struct {
	Allowed     bool
	Reason      string
	Message     string
	Reservation Reservation
	Alerts      []AlertSignal
}

type BudgetTracker struct {
	mu                sync.Mutex
	cfg               config.BudgetConfig
	dayBucket         string
	spentTotal        float64
	reservedTotal     float64
	spentByProject    map[string]float64
	spentByUser       map[string]float64
	spentByModel      map[string]float64
	reservedByProject map[string]float64
	reservedByUser    map[string]float64
	reservedByModel   map[string]float64
	softWarnedKeys    map[string]bool
}

func NewBudgetTracker(cfg config.BudgetConfig, now time.Time) *BudgetTracker {
	b := &BudgetTracker{cfg: cfg}
	b.resetLocked(store.DayBucketFor(now))
	return b
}

func (b *BudgetTracker) Hydrate(totals store.DayTotals) {
	b.mu.Lock()
	defer b.mu.Unlock()

	b.resetLocked(totals.DayBucket)
	b.spentTotal = totals.TotalCostUSD
	for k, v := range totals.ByProject {
		b.spentByProject[k] = v
	}
	for k, v := range totals.ByUser {
		b.spentByUser[k] = v
	}
	for k, v := range totals.ByModel {
		b.spentByModel[k] = v
	}
	if b.cfg.DailyLimitUSD > 0 {
		softThreshold := b.cfg.DailyLimitUSD * float64(b.cfg.SoftWarningPercent) / 100.0
		if b.spentTotal >= softThreshold {
			b.softWarnedKeys["global"] = true
		}
	}
}

func (b *BudgetTracker) ResetToday(now time.Time) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.resetLocked(store.DayBucketFor(now))
}

func (b *BudgetTracker) CheckAndReserve(now time.Time, project, userID, model string, estCostUSD float64) BudgetCheckOutcome {
	b.mu.Lock()
	defer b.mu.Unlock()

	day := store.DayBucketFor(now)
	b.ensureDayLocked(day)

	if estCostUSD < 0 {
		estCostUSD = 0
	}

	type scopeCheck struct {
		name      string
		limit     float64
		spent     float64
		reserved  float64
		warnKey   string
		scopeDesc string
	}

	var checks []scopeCheck
	if b.cfg.DailyLimitUSD > 0 {
		checks = append(checks, scopeCheck{
			name:      "global",
			limit:     b.cfg.DailyLimitUSD,
			spent:     b.spentTotal,
			reserved:  b.reservedTotal,
			warnKey:   "global",
			scopeDesc: fmt.Sprintf("daily budget limit ($%.2f)", b.cfg.DailyLimitUSD),
		})
	}
	if project != "" {
		if lim, ok := b.cfg.Projects[project]; ok && lim > 0 {
			checks = append(checks, scopeCheck{
				name:      "project:" + project,
				limit:     lim,
				spent:     b.spentByProject[project],
				reserved:  b.reservedByProject[project],
				warnKey:   "project:" + project,
				scopeDesc: fmt.Sprintf("project %q daily limit ($%.2f)", project, lim),
			})
		}
	}
	if userID != "" {
		if lim, ok := b.cfg.Users[userID]; ok && lim > 0 {
			checks = append(checks, scopeCheck{
				name:      "user:" + userID,
				limit:     lim,
				spent:     b.spentByUser[userID],
				reserved:  b.reservedByUser[userID],
				warnKey:   "user:" + userID,
				scopeDesc: fmt.Sprintf("user %q daily limit ($%.2f)", userID, lim),
			})
		}
	}
	if model != "" {
		if lim, ok := b.cfg.Models[model]; ok && lim > 0 {
			checks = append(checks, scopeCheck{
				name:      "model:" + model,
				limit:     lim,
				spent:     b.spentByModel[model],
				reserved:  b.reservedByModel[model],
				warnKey:   "model:" + model,
				scopeDesc: fmt.Sprintf("model %q daily limit ($%.2f)", model, lim),
			})
		}
	}

	var alerts []AlertSignal
	for _, chk := range checks {
		projected := chk.spent + chk.reserved + estCostUSD
		// Trigger if already at/over limit, OR projected cost exceeds limit
		if chk.spent >= chk.limit || (projected > chk.limit && projected > 0) {
			msg := fmt.Sprintf("fusebox: %s reached (spent $%.4f, in-flight $%.4f)", chk.scopeDesc, chk.spent, chk.reserved)
			if b.cfg.Mode == config.ModeHardBlock {
				alerts = append(alerts, AlertSignal{
					Level:     "critical",
					EventType: "budget_exceeded",
					DedupKey:  "budget_exceeded:" + day + ":" + chk.warnKey,
					Message:   msg + " — request blocked",
				})
				return BudgetCheckOutcome{
					Allowed: false,
					Reason:  ReasonBudgetExceeded,
					Message: msg,
					Alerts:  alerts,
				}
			}
			// alert_only mode: emit alert and continue
			alerts = append(alerts, AlertSignal{
				Level:     "warning",
				EventType: "budget_exceeded",
				DedupKey:  "budget_alert_only:" + day + ":" + chk.warnKey,
				Message:   msg + " (alert_only mode — forwarded)",
			})
		}
	}

	// Reserve pre-flight cost
	b.reservedTotal += estCostUSD
	if project != "" {
		b.reservedByProject[project] += estCostUSD
	}
	if userID != "" {
		b.reservedByUser[userID] += estCostUSD
	}
	if model != "" {
		b.reservedByModel[model] += estCostUSD
	}

	return BudgetCheckOutcome{
		Allowed: true,
		Reservation: Reservation{
			Active:    true,
			DayBucket: day,
			AmountUSD: estCostUSD,
			Project:   project,
			UserID:    userID,
			Model:     model,
		},
		Alerts: alerts,
	}
}

func (b *BudgetTracker) Commit(now time.Time, res Reservation, actualCostUSD float64) []AlertSignal {
	b.mu.Lock()
	defer b.mu.Unlock()

	day := store.DayBucketFor(now)
	b.ensureDayLocked(day)

	if res.Active && res.DayBucket == b.dayBucket {
		b.reservedTotal = clampZero(b.reservedTotal - res.AmountUSD)
		if res.Project != "" {
			b.reservedByProject[res.Project] = clampZero(b.reservedByProject[res.Project] - res.AmountUSD)
		}
		if res.UserID != "" {
			b.reservedByUser[res.UserID] = clampZero(b.reservedByUser[res.UserID] - res.AmountUSD)
		}
		if res.Model != "" {
			b.reservedByModel[res.Model] = clampZero(b.reservedByModel[res.Model] - res.AmountUSD)
		}
	}

	if actualCostUSD <= 0 {
		return nil
	}

	b.spentTotal += actualCostUSD
	if res.Project != "" {
		b.spentByProject[res.Project] += actualCostUSD
	}
	if res.UserID != "" {
		b.spentByUser[res.UserID] += actualCostUSD
	}
	if res.Model != "" {
		b.spentByModel[res.Model] += actualCostUSD
	}

	var alerts []AlertSignal
	if b.cfg.DailyLimitUSD > 0 && !b.softWarnedKeys["global"] {
		softThreshold := b.cfg.DailyLimitUSD * float64(b.cfg.SoftWarningPercent) / 100.0
		if b.spentTotal >= softThreshold {
			b.softWarnedKeys["global"] = true
			pct := (b.spentTotal / b.cfg.DailyLimitUSD) * 100.0
			alerts = append(alerts, AlertSignal{
				Level:     "warning",
				EventType: "soft_budget",
				DedupKey:  "soft_budget:" + b.dayBucket + ":global",
				Message:   fmt.Sprintf("fusebox: daily spend reached %.1f%% ($%.4f / $%.2f)", pct, b.spentTotal, b.cfg.DailyLimitUSD),
			})
		}
	}
	return alerts
}

func (b *BudgetTracker) Status(now time.Time) BudgetStatus {
	b.mu.Lock()
	defer b.mu.Unlock()

	day := store.DayBucketFor(now)
	b.ensureDayLocked(day)

	rem := 0.0
	pct := 0.0
	tripped := false
	if b.cfg.DailyLimitUSD > 0 {
		rem = clampZero(b.cfg.DailyLimitUSD - b.spentTotal)
		pct = (b.spentTotal / b.cfg.DailyLimitUSD) * 100.0
		tripped = b.cfg.Mode == config.ModeHardBlock && b.spentTotal >= b.cfg.DailyLimitUSD
	}

	return BudgetStatus{
		DayBucket:          b.dayBucket,
		DailyLimitUSD:      b.cfg.DailyLimitUSD,
		SpentUSD:           b.spentTotal,
		InFlightReserveUSD: b.reservedTotal,
		RemainingUSD:       rem,
		UsagePercent:       pct,
		SoftWarningPercent: b.cfg.SoftWarningPercent,
		Mode:               b.cfg.Mode,
		BudgetTripped:      tripped,
	}
}

func (b *BudgetTracker) ensureDayLocked(day string) {
	if b.dayBucket != day {
		b.resetLocked(day)
	}
}

func (b *BudgetTracker) resetLocked(day string) {
	b.dayBucket = day
	b.spentTotal = 0
	b.reservedTotal = 0
	b.spentByProject = make(map[string]float64)
	b.spentByUser = make(map[string]float64)
	b.spentByModel = make(map[string]float64)
	b.reservedByProject = make(map[string]float64)
	b.reservedByUser = make(map[string]float64)
	b.reservedByModel = make(map[string]float64)
	b.softWarnedKeys = make(map[string]bool)
}

func clampZero(v float64) float64 {
	if v < 1e-12 {
		return 0
	}
	return v
}
