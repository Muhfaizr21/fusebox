package server

import (
	"fmt"
	"net/http"
	"strings"
	"time"
)

func (a *App) handleMetrics(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	_ = a.store.Flush(r.Context())

	snap, err := a.store.GetDashboardSnapshot(r.Context(), now)
	if err != nil {
		http.Error(w, "failed to load metrics", http.StatusInternalServerError)
		return
	}
	st := a.engine.Status(now)

	killVal := 0
	if st.KillSwitchActive {
		killVal = 1
	}

	var b strings.Builder
	writeGauge := func(name, help string, val float64) {
		fmt.Fprintf(&b, "# HELP %s %s\n# TYPE %s gauge\n%s %g\n", name, help, name, name, val)
	}

	writeGauge("fusebox_uptime_seconds", "Seconds since fusebox server started.", now.Sub(a.startedAt).Seconds())
	writeGauge("fusebox_kill_switch_active", "1 if the manual emergency kill switch is engaged.", float64(killVal))
	writeGauge("fusebox_daily_limit_usd", "Configured global daily budget limit in USD.", st.Budget.DailyLimitUSD)
	writeGauge("fusebox_daily_spend_usd", "Recorded LLM spend for today in USD.", st.Budget.SpentUSD)
	writeGauge("fusebox_in_flight_reserve_usd", "Pre-flight USD budget currently reserved in memory.", st.Budget.InFlightReserveUSD)
	writeGauge("fusebox_active_cooldowns", "Number of active loop-detection cooldown scopes.", float64(len(st.ActiveCooldowns)))
	writeGauge("fusebox_daily_requests_total", "Total intercepted requests for the current day bucket.", float64(snap.Totals.TotalRequests))
	writeGauge("fusebox_daily_requests_blocked_total", "Total requests blocked with HTTP 429 today.", float64(snap.Totals.BlockedCount))
	writeGauge("fusebox_daily_requests_errors_total", "Total non-blocked HTTP >=400 responses today.", float64(snap.Totals.ErrorCount))
	writeGauge("fusebox_daily_unpriced_requests_total", "Total allowed requests with unknown model pricing today.", float64(snap.Totals.UnpricedCount))
	writeGauge("fusebox_daily_tokens_input_total", "Total input tokens recorded today.", float64(snap.Totals.InputTokens))
	writeGauge("fusebox_daily_tokens_output_total", "Total output tokens recorded today.", float64(snap.Totals.OutputTokens))
	writeGauge("fusebox_store_queue_drops_total", "Total ledger records dropped because the async SQLite queue was full.", float64(a.store.QueueDrops()))

	w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(b.String()))
}
