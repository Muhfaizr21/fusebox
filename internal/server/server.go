package server

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/muhfaiizr/fusebox/internal/alert"
	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/firewall"
	"github.com/muhfaiizr/fusebox/internal/pricing"
	"github.com/muhfaiizr/fusebox/internal/provider"
	"github.com/muhfaiizr/fusebox/internal/proxy"
	"github.com/muhfaiizr/fusebox/internal/store"
	"github.com/muhfaiizr/fusebox/web"
)

const AdminTokenFilename = "admin.token"

type App struct {
	cfg            config.Config
	store          store.Store
	engine         *firewall.Engine
	catalog        *pricing.Catalog
	alerter        *alert.Dispatcher
	proxyHandler   *proxy.Handler
	adminToken     string
	uiSessionToken string
	authLimiter    *authFailureLimiter
	stopPruneCh    chan struct{}
	pruneWG        sync.WaitGroup
	closeOnce      sync.Once
	startedAt      time.Time
	mux            *http.ServeMux
}

func NewApp(cfg config.Config, st store.Store) (*App, error) {
	cat, err := pricing.NewCatalog(cfg.Pricing)
	if err != nil {
		return nil, fmt.Errorf("load pricing catalog: %w", err)
	}

	now := time.Now()
	eng := firewall.NewEngine(cfg, cat, now)

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	killActive, err := st.GetKillSwitch(ctx)
	if err != nil && cfg.Server.FailMode == config.FailClosed {
		return nil, fmt.Errorf("load kill switch state: %w", err)
	}
	totals, err := st.LoadDayTotals(ctx, store.DayBucketFor(now))
	if err != nil && cfg.Server.FailMode == config.FailClosed {
		return nil, fmt.Errorf("load daily totals: %w", err)
	}
	eng.Hydrate(totals, killActive)

	adminToken, err := loadOrCreateAdminToken(cfg)
	if err != nil {
		return nil, err
	}
	uiToken, err := randomHexToken(24)
	if err != nil {
		return nil, err
	}

	alerter := alert.NewDispatcher(cfg.Alerts, st)
	proxyHandler := proxy.NewHandler(cfg, st, eng, cat, alerter)

	app := &App{
		cfg:            cfg,
		store:          st,
		engine:         eng,
		catalog:        cat,
		alerter:        alerter,
		proxyHandler:   proxyHandler,
		adminToken:     adminToken,
		uiSessionToken: uiToken,
		authLimiter:    newAuthFailureLimiter(10, time.Minute),
		stopPruneCh:    make(chan struct{}),
		startedAt:      now,
		mux:            http.NewServeMux(),
	}
	app.registerRoutes()
	if cfg.Server.RetentionDays > 0 {
		app.pruneWG.Add(1)
		go app.runRetentionLoop(cfg.Server.RetentionDays)
	}
	return app, nil
}

func (a *App) runRetentionLoop(retentionDays int) {
	defer a.pruneWG.Done()
	pruneOnce := func() {
		cutoff := time.Now().Add(-time.Duration(retentionDays) * 24 * time.Hour).UnixMilli()
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		deleted, err := a.store.PruneOlderThan(ctx, cutoff)
		cancel()
		if err != nil {
			slog.Warn("sqlite retention prune failed", "error", err)
		} else if deleted > 0 {
			slog.Info("sqlite retention prune completed", "deleted_rows", deleted, "retention_days", retentionDays)
		}
	}

	pruneOnce()
	ticker := time.NewTicker(time.Hour)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			pruneOnce()
		case <-a.stopPruneCh:
			return
		}
	}
}

func (a *App) Handler() http.Handler {
	return a.mux
}

func (a *App) AdminToken() string {
	return a.adminToken
}

func (a *App) Close() error {
	var closeErr error
	a.closeOnce.Do(func() {
		close(a.stopPruneCh)
		a.pruneWG.Wait()
		a.alerter.Close()
		closeErr = a.store.Close()
	})
	return closeErr
}

func (a *App) registerRoutes() {
	// LLM Reverse Proxy Routes
	for _, pName := range []string{provider.OpenAI, provider.Anthropic, provider.Gemini, provider.OpenRouter} {
		prefix := "/v1/" + pName
		handler := a.proxyHandler.ServeProvider(pName)
		a.mux.Handle(prefix, handler)
		a.mux.Handle(prefix+"/", handler)
	}

	// Liveness check
	a.mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"status":             "ok",
			"kill_switch_active": a.engine.IsKillSwitchActive(),
			"uptime_seconds":     int64(time.Since(a.startedAt).Seconds()),
		})
	})

	// Secured Admin API
	a.mux.HandleFunc("/api/admin/overview", a.guardAdmin(http.MethodGet, a.handleOverview))
	a.mux.HandleFunc("/api/admin/requests", a.guardAdmin(http.MethodGet, a.handleRequests))
	a.mux.HandleFunc("/api/admin/alerts", a.guardAdmin(http.MethodGet, a.handleAlerts))
	a.mux.HandleFunc("/api/admin/kill", a.guardAdmin(http.MethodPost, a.handleKill))
	a.mux.HandleFunc("/api/admin/resume", a.guardAdmin(http.MethodPost, a.handleResume))
	a.mux.HandleFunc("/api/admin/cooldowns/clear", a.guardAdmin(http.MethodPost, a.handleClearCooldowns))
	a.mux.HandleFunc("/api/admin/reset-today", a.guardAdmin(http.MethodPost, a.handleResetToday))

	// Prometheus metrics endpoint (protected by same token / origin / host guard)
	if a.cfg.Server.MetricsEnabled {
		a.mux.HandleFunc("/metrics", a.guardAdmin(http.MethodGet, a.handleMetrics))
	}

	// Embedded Dashboard UI
	if a.cfg.Server.DashboardEnabled {
		uiHandler := a.buildUIHandler()
		a.mux.Handle("/ui", http.RedirectHandler("/ui/", http.StatusMovedPermanently))
		a.mux.Handle("/ui/", uiHandler)
		a.mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/" {
				http.Redirect(w, r, "/ui/", http.StatusFound)
				return
			}
			http.NotFound(w, r)
		})
	}
}

func (a *App) guardAdmin(method string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		setSecurityHeaders(w)
		if r.Method != method {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
			return
		}
		if !a.validateHost(r.Host) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "invalid host header"})
			return
		}
		if !validateSameOrigin(r) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "cross-origin admin access denied"})
			return
		}
		now := time.Now()
		ip := clientIP(r)
		if allowed, retryAfter := a.authLimiter.Allow(now, ip); !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(retryAfter))
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "too many failed authentication attempts"})
			return
		}
		if !a.authorizeToken(r) {
			a.authLimiter.RecordFailure(now, ip)
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized: valid X-Fusebox-Token required"})
			return
		}
		a.authLimiter.Reset(ip)
		next(w, r)
	}
}

func (a *App) handleOverview(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	_ = a.store.Flush(r.Context())

	snap, err := a.store.GetDashboardSnapshot(r.Context(), now)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load metrics snapshot"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"server": map[string]any{
			"listen_addr":        a.cfg.ListenAddr(),
			"uptime_seconds":     int64(now.Sub(a.startedAt).Seconds()),
			"redact_prompts":     a.cfg.Privacy.RedactPrompts,
			"webhook_configured": a.cfg.Alerts.WebhookConfigured,
			"inject_stream":      a.cfg.Firewall.InjectStreamUsage,
		},
		"firewall": a.engine.Status(now),
		"metrics":  snap,
	})
}

func (a *App) handleRequests(w http.ResponseWriter, r *http.Request) {
	_ = a.store.Flush(r.Context())
	q := r.URL.Query()
	limit, _ := strconv.Atoi(q.Get("limit"))
	recs, err := a.store.ListRequests(r.Context(), store.RequestFilter{
		Limit:    limit,
		Filter:   q.Get("filter"),
		Provider: q.Get("provider"),
		Project:  q.Get("project"),
	})
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list requests"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"requests": recs})
}

func (a *App) handleAlerts(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	alerts, err := a.store.ListAlerts(r.Context(), limit)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list alerts"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"alerts": alerts})
}

func (a *App) handleKill(w http.ResponseWriter, r *http.Request) {
	a.engine.SetKillSwitch(true)
	if err := a.store.SetKillSwitch(r.Context(), true); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to persist kill switch"})
		return
	}
	a.alerter.Notify(time.Now(), firewall.AlertSignal{
		Level:     "critical",
		EventType: "kill_switch",
		DedupKey:  "",
		Message:   "fusebox: manual kill switch ENGAGED — all outbound LLM requests blocked",
	})
	writeJSON(w, http.StatusOK, map[string]any{"kill_switch_active": true})
}

func (a *App) handleResume(w http.ResponseWriter, r *http.Request) {
	a.engine.SetKillSwitch(false)
	if err := a.store.SetKillSwitch(r.Context(), false); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to persist kill switch"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"kill_switch_active": false})
}

func (a *App) handleClearCooldowns(w http.ResponseWriter, r *http.Request) {
	cleared := a.engine.ClearCooldowns()
	writeJSON(w, http.StatusOK, map[string]any{"cleared": cleared})
}

func (a *App) handleResetToday(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	if err := a.store.ResetDay(r.Context(), store.DayBucketFor(now)); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to reset daily ledger"})
		return
	}
	a.engine.ResetToday(now)
	writeJSON(w, http.StatusOK, map[string]any{"reset": true, "day_bucket": store.DayBucketFor(now)})
}

func (a *App) buildUIHandler() http.Handler {
	subFS, err := web.DistFS()
	if err != nil {
		return http.NotFoundHandler()
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		setSecurityHeaders(w)
		if !a.validateHost(r.Host) {
			http.Error(w, "invalid host header", http.StatusForbidden)
			return
		}

		rel := strings.TrimPrefix(r.URL.Path, "/ui/")
		cleanPath := strings.TrimPrefix(path.Clean("/"+rel), "/")
		if cleanPath == "" || cleanPath == "." {
			cleanPath = "index.html"
		}

		// Fallback to index.html for SPA routes
		if _, statErr := fs.Stat(subFS, cleanPath); statErr != nil {
			cleanPath = "index.html"
		}

		if cleanPath == "index.html" {
			f, openErr := subFS.Open("index.html")
			if openErr != nil {
				http.Error(w, "dashboard assets missing", http.StatusNotFound)
				return
			}
			defer f.Close()
			rawHTML, readErr := io.ReadAll(f)
			if readErr != nil {
				http.Error(w, "failed to read dashboard", http.StatusInternalServerError)
				return
			}

			// Only inject ephemeral boot token when bound strictly to loopback.
			// Remote/non-loopback deployments require explicit admin token input in UI.
			injectedToken := ""
			if a.cfg.IsLoopbackBind() {
				injectedToken = a.uiSessionToken
			}
			htmlStr := strings.Replace(string(rawHTML), "__FUSEBOX_UI_TOKEN__", injectedToken, 1)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(htmlStr))
			return
		}

		http.StripPrefix("/ui/", http.FileServer(http.FS(subFS))).ServeHTTP(w, r)
	})
}

func (a *App) validateHost(hostHeader string) bool {
	if !a.cfg.IsLoopbackBind() {
		return true
	}
	host := hostHeader
	if h, _, err := net.SplitHostPort(hostHeader); err == nil {
		host = h
	}
	host = strings.Trim(host, "[]")
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func validateSameOrigin(r *http.Request) bool {
	if sfs := strings.ToLower(strings.TrimSpace(r.Header.Get("Sec-Fetch-Site"))); sfs == "cross-site" {
		return false
	}
	origin := strings.TrimSpace(r.Header.Get("Origin"))
	if origin == "" {
		return true
	}
	u, err := url.Parse(origin)
	if err != nil {
		return false
	}
	return strings.EqualFold(u.Host, r.Host)
}

func (a *App) authorizeToken(r *http.Request) bool {
	provided := strings.TrimSpace(r.Header.Get("X-Fusebox-Token"))
	if provided == "" {
		auth := strings.TrimSpace(r.Header.Get("Authorization"))
		if strings.HasPrefix(strings.ToLower(auth), "bearer ") {
			provided = strings.TrimSpace(auth[7:])
		}
	}
	if provided == "" {
		return false
	}
	if constantTimeEquals(provided, a.adminToken) {
		return true
	}
	if a.cfg.IsLoopbackBind() && constantTimeEquals(provided, a.uiSessionToken) {
		return true
	}
	return false
}

func constantTimeEquals(a, b string) bool {
	if len(a) == 0 || len(a) != len(b) {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func setSecurityHeaders(w http.ResponseWriter) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func loadOrCreateAdminToken(cfg config.Config) (string, error) {
	if tok := strings.TrimSpace(cfg.Server.AdminToken); tok != "" {
		return tok, nil
	}
	if err := os.MkdirAll(cfg.Server.DataDir, 0o700); err != nil {
		return "", fmt.Errorf("create data_dir: %w", err)
	}
	tokPath := filepath.Join(cfg.Server.DataDir, AdminTokenFilename)
	if raw, err := os.ReadFile(tokPath); err == nil {
		if tok := strings.TrimSpace(string(raw)); len(tok) >= 24 {
			return tok, nil
		}
	}
	tok, err := randomHexToken(24)
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(tokPath, []byte(tok+"\n"), 0o600); err != nil {
		return "", fmt.Errorf("write admin token: %w", err)
	}
	return tok, nil
}

func ReadLocalAdminToken(cfg config.Config) (string, error) {
	if tok := strings.TrimSpace(cfg.Server.AdminToken); tok != "" {
		return tok, nil
	}
	tokPath := filepath.Join(cfg.Server.DataDir, AdminTokenFilename)
	raw, err := os.ReadFile(tokPath)
	if err != nil {
		return "", fmt.Errorf("read %s (is fusebox running?): %w", tokPath, err)
	}
	return strings.TrimSpace(string(raw)), nil
}

func randomHexToken(numBytes int) (string, error) {
	buf := make([]byte, numBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}
