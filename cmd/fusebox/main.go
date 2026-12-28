package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/server"
	"github.com/muhfaiizr/fusebox/internal/store"
)

const Version = "0.1.0"

func main() {
	cmd := "start"
	args := os.Args[1:]
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		cmd = args[0]
		args = args[1:]
	}

	var err error
	switch cmd {
	case "start", "serve":
		err = runStart(args)
	case "init":
		err = runInit(args)
	case "status":
		err = runStatus(args)
	case "kill":
		err = runAdminAction(args, "/api/admin/kill", "KILL SWITCH ENGAGED — all outbound LLM requests are now blocked.")
	case "resume":
		err = runAdminAction(args, "/api/admin/resume", "CIRCUIT RE-ARMED — outbound LLM traffic resumed.")
	case "reset":
		err = runAdminAction(args, "/api/admin/reset-today", "DAILY LEDGER & COOLDOWNS RESET for today.")
	case "version", "-v", "--version":
		fmt.Printf("fusebox v%s\n", Version)
	case "help", "-h", "--help":
		printUsage()
	default:
		fmt.Fprintf(os.Stderr, "unknown command %q\n\n", cmd)
		printUsage()
		os.Exit(2)
	}

	if err != nil {
		fmt.Fprintf(os.Stderr, "error: %v\n", err)
		os.Exit(1)
	}
}

func runStart(args []string) error {
	fs := flag.NewFlagSet("start", flag.ContinueOnError)
	cfgPath := fs.String("config", "fusebox.yaml", "path to fusebox.yaml configuration file")
	portOverride := fs.Int("port", 0, "override server port")
	if err := fs.Parse(args); err != nil {
		return err
	}

	explicitCfg := false
	fs.Visit(func(f *flag.Flag) {
		if f.Name == "config" {
			explicitCfg = true
		}
	})

	cfg, err := config.Load(*cfgPath, !explicitCfg)
	if err != nil {
		return err
	}
	if *portOverride > 0 {
		cfg.Server.Port = *portOverride
		if err := cfg.Validate(); err != nil {
			return err
		}
	}

	configureLogger(cfg.Server.LogLevel, cfg.Server.LogFormat)

	dbPath := filepath.Join(cfg.Server.DataDir, "fusebox.db")
	st, err := store.NewSQLiteStore(dbPath, 4096)
	if err != nil {
		return err
	}

	app, err := server.NewApp(cfg, st)
	if err != nil {
		_ = st.Close()
		return err
	}

	httpSrv := &http.Server{
		Addr:              cfg.ListenAddr(),
		Handler:           app.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
	}

	baseURL := fmt.Sprintf("http://%s", displayHostPort(cfg.Server.Host, cfg.Server.Port))
	slog.Info("fusebox started",
		"version", Version,
		"proxy_base", baseURL+"/v1/{openai|anthropic|gemini|openrouter}",
		"dashboard_enabled", cfg.Server.DashboardEnabled,
		"metrics_enabled", cfg.Server.MetricsEnabled,
		"daily_limit_usd", cfg.Budget.DailyLimitUSD,
		"budget_mode", cfg.Budget.Mode,
		"max_input_tokens", cfg.Firewall.MaxInputTokens,
		"loop_detection", cfg.Firewall.LoopDetection.Enabled,
		"retention_days", cfg.Server.RetentionDays,
	)

	errCh := make(chan error, 1)
	go func() {
		if serveErr := httpSrv.ListenAndServe(); serveErr != nil && !errors.Is(serveErr, http.ErrServerClosed) {
			errCh <- serveErr
		}
		close(errCh)
	}()

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

	select {
	case serveErr := <-errCh:
		_ = app.Close()
		return serveErr
	case sig := <-sigCh:
		slog.Info("shutting down gracefully", "signal", sig.String())
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	shutdownErr := httpSrv.Shutdown(shutdownCtx)
	_ = st.Flush(shutdownCtx)
	closeErr := app.Close()
	return errors.Join(shutdownErr, closeErr)
}

func runInit(args []string) error {
	fs := flag.NewFlagSet("init", flag.ContinueOnError)
	cfgPath := fs.String("config", "fusebox.yaml", "output path for starter configuration")
	force := fs.Bool("force", false, "overwrite existing config file")
	if err := fs.Parse(args); err != nil {
		return err
	}

	if !*force {
		if _, err := os.Stat(*cfgPath); err == nil {
			return fmt.Errorf("%s already exists (use -force to overwrite)", *cfgPath)
		}
	}
	if err := os.WriteFile(*cfgPath, []byte(config.DefaultYAML()), 0o600); err != nil {
		return err
	}
	fmt.Printf("created %s\n", *cfgPath)
	return nil
}

func runStatus(args []string) error {
	cfg, token, baseURL, err := loadCLIAdminContext("status", args)
	if err != nil {
		return err
	}
	_ = cfg

	req, err := http.NewRequest(http.MethodGet, baseURL+"/api/admin/overview", nil)
	if err != nil {
		return err
	}
	req.Header.Set("X-Fusebox-Token", token)

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("connect to fusebox at %s: %w", baseURL, err)
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("admin API returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}

	var overview struct {
		Firewall struct {
			CircuitState     string `json:"circuit_state"`
			KillSwitchActive bool   `json:"kill_switch_active"`
			Budget           struct {
				DayBucket          string  `json:"day_bucket"`
				DailyLimitUSD      float64 `json:"daily_limit_usd"`
				SpentUSD           float64 `json:"spent_usd"`
				InFlightReserveUSD float64 `json:"in_flight_reserve_usd"`
				UsagePercent       float64 `json:"usage_percent"`
				Mode               string  `json:"mode"`
			} `json:"budget"`
			ActiveCooldowns []struct {
				Provider         string `json:"provider"`
				Model            string `json:"model"`
				Project          string `json:"project"`
				RemainingSeconds int    `json:"remaining_seconds"`
			} `json:"active_cooldowns"`
		} `json:"firewall"`
		Metrics struct {
			Totals struct {
				TotalRequests int64 `json:"total_requests"`
				BlockedCount  int64 `json:"blocked_count"`
				InputTokens   int64 `json:"input_tokens"`
				OutputTokens  int64 `json:"output_tokens"`
			} `json:"totals"`
		} `json:"metrics"`
	}
	if err := json.Unmarshal(body, &overview); err != nil {
		return err
	}

	b := overview.Firewall.Budget
	t := overview.Metrics.Totals
	fmt.Printf("Circuit State : %s\n", overview.Firewall.CircuitState)
	fmt.Printf("Day (%s) : $%.4f / %s (%.1f%%) [%s]\n", b.DayBucket, b.SpentUSD, formatUSD(b.DailyLimitUSD), b.UsagePercent, b.Mode)
	fmt.Printf("Requests      : %d total | %d blocked (429) | %d in / %d out tokens\n", t.TotalRequests, t.BlockedCount, t.InputTokens, t.OutputTokens)
	fmt.Printf("Cooldowns     : %d active\n", len(overview.Firewall.ActiveCooldowns))
	for _, c := range overview.Firewall.ActiveCooldowns {
		fmt.Printf("  - %s/%s (project=%s): %ds remaining\n", c.Provider, c.Model, c.Project, c.RemainingSeconds)
	}
	return nil
}

func configureLogger(levelStr, format string) {
	var level slog.Level
	switch strings.ToLower(strings.TrimSpace(levelStr)) {
	case "debug":
		level = slog.LevelDebug
	case "warn":
		level = slog.LevelWarn
	case "error":
		level = slog.LevelError
	default:
		level = slog.LevelInfo
	}
	opts := &slog.HandlerOptions{Level: level}
	var handler slog.Handler
	if strings.EqualFold(strings.TrimSpace(format), "json") {
		handler = slog.NewJSONHandler(os.Stdout, opts)
	} else {
		handler = slog.NewTextHandler(os.Stdout, opts)
	}
	slog.SetDefault(slog.New(handler))
}

func formatUSD(v float64) string {
	if v > 0 && v < 0.01 {
		return fmt.Sprintf("$%.4f", v)
	}
	return fmt.Sprintf("$%.2f", v)
}

func runAdminAction(args []string, endpoint, successMsg string) error {
	_, token, baseURL, err := loadCLIAdminContext(endpoint, args)
	if err != nil {
		return err
	}

	req, err := http.NewRequest(http.MethodPost, baseURL+endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("X-Fusebox-Token", token)

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("connect to fusebox at %s: %w", baseURL, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("admin API returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	fmt.Println(successMsg)
	return nil
}

func loadCLIAdminContext(name string, args []string) (config.Config, string, string, error) {
	fs := flag.NewFlagSet(name, flag.ContinueOnError)
	cfgPath := fs.String("config", "fusebox.yaml", "path to fusebox.yaml")
	portOverride := fs.Int("port", 0, "override server port")
	if err := fs.Parse(args); err != nil {
		return config.Config{}, "", "", err
	}
	cfg, err := config.Load(*cfgPath, true)
	if err != nil {
		return config.Config{}, "", "", err
	}
	if *portOverride > 0 {
		cfg.Server.Port = *portOverride
	}
	token, err := server.ReadLocalAdminToken(cfg)
	if err != nil {
		return config.Config{}, "", "", err
	}
	host := cfg.Server.Host
	if host == "0.0.0.0" || host == "::" {
		host = "127.0.0.1"
	}
	baseURL := fmt.Sprintf("http://%s", displayHostPort(host, cfg.Server.Port))
	return cfg, token, baseURL, nil
}

func displayHostPort(host string, port int) string {
	if strings.Contains(host, ":") && !strings.HasPrefix(host, "[") {
		return fmt.Sprintf("[%s]:%d", host, port)
	}
	return fmt.Sprintf("%s:%d", host, port)
}

func printUsage() {
	fmt.Printf(`fusebox v%s — Local-First LLM Cost & Runaway Loop Firewall

Usage:
  fusebox [start] [-config fusebox.yaml] [-port 8080]   Start proxy & local dashboard
  fusebox init    [-config fusebox.yaml] [-force]       Create default fusebox.yaml
  fusebox status  [-config fusebox.yaml]                Show live circuit & spend status
  fusebox kill    [-config fusebox.yaml]                Engage emergency kill switch
  fusebox resume  [-config fusebox.yaml]                Release kill switch & resume traffic
  fusebox reset   [-config fusebox.yaml]                Reset today's spend & loop cooldowns
  fusebox version                                       Print version
`, Version)
}
