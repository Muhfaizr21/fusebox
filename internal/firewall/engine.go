package firewall

import (
	"fmt"
	"math"
	"sync/atomic"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/pricing"
	"github.com/muhfaiizr/fusebox/internal/store"
)

const (
	ReasonKillSwitch     = "kill_switch_active"
	ReasonPayloadGuard   = "payload_too_large"
	ReasonLoopDetected   = "loop_detected"
	ReasonBudgetExceeded = "budget_exceeded"
	ReasonStorageFailure = "storage_unavailable"
)

type AlertSignal struct {
	Level     string
	EventType string
	DedupKey  string
	Message   string
}

type EvalInput struct {
	Provider        string
	Model           string
	Project         string
	UserID          string
	Endpoint        string
	PromptHash      string
	CanonicalText   string
	RawBodyBytes    int
	TrackLoopAndCap bool // true for billable generation/embedding endpoints (POST)
}

type Decision struct {
	Allowed          bool
	Reason           string
	Message          string
	RetryAfterSecond int
	EstInputTokens   int
	Reservation      Reservation
	Alerts           []AlertSignal
}

type EngineStatus struct {
	KillSwitchActive bool                       `json:"kill_switch_active"`
	CircuitState     string                     `json:"circuit_state"` // ARMED | TRIPPED_KILL_SWITCH | TRIPPED_BUDGET | TRIPPED_COOLDOWN
	Budget           BudgetStatus               `json:"budget"`
	ActiveCooldowns  []CooldownInfo             `json:"active_cooldowns"`
	MaxInputTokens   int                        `json:"max_input_tokens"`
	LoopConfig       config.LoopDetectionConfig `json:"loop_config"`
	FailMode         string                     `json:"fail_mode"`
}

type Engine struct {
	cfg        config.Config
	catalog    *pricing.Catalog
	killSwitch atomic.Bool
	loop       *LoopDetector
	budget     *BudgetTracker
}

func NewEngine(cfg config.Config, catalog *pricing.Catalog, now time.Time) *Engine {
	return &Engine{
		cfg:     cfg,
		catalog: catalog,
		loop:    NewLoopDetector(cfg.Firewall.LoopDetection),
		budget:  NewBudgetTracker(cfg.Budget, now),
	}
}

func (e *Engine) Hydrate(totals store.DayTotals, killActive bool) {
	e.killSwitch.Store(killActive)
	e.budget.Hydrate(totals)
}

func (e *Engine) SetKillSwitch(active bool) {
	e.killSwitch.Store(active)
}

func (e *Engine) IsKillSwitchActive() bool {
	return e.killSwitch.Load()
}

func (e *Engine) ClearCooldowns() int {
	return e.loop.ClearCooldowns()
}

func (e *Engine) ResetToday(now time.Time) {
	e.budget.ResetToday(now)
	e.loop.ClearCooldowns()
}

func (e *Engine) Evaluate(now time.Time, in EvalInput) Decision {
	// 1. Manual Kill Switch blocks ALL outbound traffic immediately
	if e.killSwitch.Load() {
		return Decision{
			Allowed:          false,
			Reason:           ReasonKillSwitch,
			Message:          "fusebox: manual kill switch is active — all outbound LLM requests are suspended",
			RetryAfterSecond: 60,
		}
	}

	if !in.TrackLoopAndCap {
		return Decision{Allowed: true}
	}

	// 2. Payload Guard (estimated input tokens)
	estTokens := EstimateTokens(in.CanonicalText)
	if estTokens == 0 && in.RawBodyBytes > 0 {
		estTokens = (in.RawBodyBytes + 3) / 4
	}
	if e.cfg.Firewall.MaxInputTokens > 0 && estTokens > e.cfg.Firewall.MaxInputTokens {
		msg := fmt.Sprintf("fusebox: estimated input (%d tokens) exceeds max_input_tokens (%d)", estTokens, e.cfg.Firewall.MaxInputTokens)
		return Decision{
			Allowed:          false,
			Reason:           ReasonPayloadGuard,
			Message:          msg,
			RetryAfterSecond: 0,
			EstInputTokens:   estTokens,
			Alerts: []AlertSignal{{
				Level:     "warning",
				EventType: "payload_guard",
				DedupKey:  fmt.Sprintf("payload_guard:%s:%s", in.Project, in.Model),
				Message:   msg,
			}},
		}
	}

	// 3. Runaway Loop Detector
	if in.PromptHash != "" {
		scopeKey := fmt.Sprintf("%s|%s|%s|%s|%s", in.Provider, in.Project, in.UserID, in.Model, in.PromptHash)
		lr := e.loop.Check(now, scopeKey, loopMeta{
			Provider:   in.Provider,
			Model:      in.Model,
			Project:    in.Project,
			UserID:     in.UserID,
			PromptHash: in.PromptHash,
		})
		if !lr.Allowed {
			msg := fmt.Sprintf(
				"fusebox: runaway loop detected (%d identical requests to %s within %ds) — cooldown %ds remaining",
				lr.RecentCount, nonEmpty(in.Model, in.Provider), e.cfg.Firewall.LoopDetection.WindowSeconds, lr.RetryAfterSecond,
			)
			var alerts []AlertSignal
			if lr.TrippedNow {
				alerts = append(alerts, AlertSignal{
					Level:     "critical",
					EventType: "loop_detected",
					DedupKey:  "loop:" + scopeKey,
					Message:   msg,
				})
			}
			return Decision{
				Allowed:          false,
				Reason:           ReasonLoopDetected,
				Message:          msg,
				RetryAfterSecond: lr.RetryAfterSecond,
				EstInputTokens:   estTokens,
				Alerts:           alerts,
			}
		}
	}

	// 4. Hard Budget Check + Pre-Flight Cost Reservation
	estCost := e.catalog.EstimateInputCost(in.Model, estTokens)
	bc := e.budget.CheckAndReserve(now, in.Project, in.UserID, in.Model, estCost)
	if !bc.Allowed {
		return Decision{
			Allowed:          false,
			Reason:           bc.Reason,
			Message:          bc.Message,
			RetryAfterSecond: secondsUntilLocalMidnight(now),
			EstInputTokens:   estTokens,
			Alerts:           bc.Alerts,
		}
	}

	return Decision{
		Allowed:        true,
		EstInputTokens: estTokens,
		Reservation:    bc.Reservation,
		Alerts:         bc.Alerts,
	}
}

func (e *Engine) Commit(now time.Time, res Reservation, actualCostUSD float64) []AlertSignal {
	return e.budget.Commit(now, res, actualCostUSD)
}

func (e *Engine) Status(now time.Time) EngineStatus {
	kill := e.killSwitch.Load()
	bStatus := e.budget.Status(now)
	cooldowns := e.loop.ActiveCooldowns(now)

	state := "ARMED"
	switch {
	case kill:
		state = "TRIPPED_KILL_SWITCH"
	case bStatus.BudgetTripped:
		state = "TRIPPED_BUDGET"
	case len(cooldowns) > 0:
		state = "TRIPPED_COOLDOWN"
	}

	return EngineStatus{
		KillSwitchActive: kill,
		CircuitState:     state,
		Budget:           bStatus,
		ActiveCooldowns:  cooldowns,
		MaxInputTokens:   e.cfg.Firewall.MaxInputTokens,
		LoopConfig:       e.cfg.Firewall.LoopDetection,
		FailMode:         e.cfg.Server.FailMode,
	}
}

func secondsUntilLocalMidnight(now time.Time) int {
	loc := now.Local()
	nextMidnight := time.Date(loc.Year(), loc.Month(), loc.Day()+1, 0, 0, 0, 0, loc.Location())
	secs := int(math.Ceil(nextMidnight.Sub(loc).Seconds()))
	if secs < 1 {
		return 1
	}
	return secs
}

func nonEmpty(a, b string) string {
	if a != "" {
		return a
	}
	return b
}
