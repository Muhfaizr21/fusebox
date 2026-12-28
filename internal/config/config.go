package config

import (
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"strings"

	"gopkg.in/yaml.v3"
)

const (
	ModeHardBlock = "hard_block"
	ModeAlertOnly = "alert_only"

	FailOpen   = "fail_open"
	FailClosed = "fail_closed"
)

type Config struct {
	Server    ServerConfig         `yaml:"server" json:"server"`
	Upstreams UpstreamsConfig      `yaml:"upstreams" json:"upstreams"`
	Budget    BudgetConfig         `yaml:"budget" json:"budget"`
	Firewall  FirewallConfig       `yaml:"firewall" json:"firewall"`
	Alerts    AlertsConfig         `yaml:"alerts" json:"alerts"`
	Privacy   PrivacyConfig        `yaml:"privacy" json:"privacy"`
	Pricing   map[string]ModelRate `yaml:"pricing" json:"pricing"`
}

type ServerConfig struct {
	Host                   string `yaml:"host" json:"host"`
	Port                   int    `yaml:"port" json:"port"`
	DataDir                string `yaml:"data_dir" json:"data_dir"`
	DashboardEnabled       bool   `yaml:"dashboard_enabled" json:"dashboard_enabled"`
	MetricsEnabled         bool   `yaml:"metrics_enabled" json:"metrics_enabled"`
	FailMode               string `yaml:"fail_mode" json:"fail_mode"`
	MaxBodyBytes           int64  `yaml:"max_body_bytes" json:"max_body_bytes"`
	UpstreamTimeoutSeconds int    `yaml:"upstream_timeout_seconds" json:"upstream_timeout_seconds"`
	RetentionDays          int    `yaml:"retention_days" json:"retention_days"`
	LogLevel               string `yaml:"log_level" json:"log_level"`
	LogFormat              string `yaml:"log_format" json:"log_format"`
	AdminToken             string `yaml:"admin_token,omitempty" json:"-"`
}

type UpstreamsConfig struct {
	OpenAI     string `yaml:"openai" json:"openai"`
	Anthropic  string `yaml:"anthropic" json:"anthropic"`
	Gemini     string `yaml:"gemini" json:"gemini"`
	OpenRouter string `yaml:"openrouter" json:"openrouter"`
}

type BudgetConfig struct {
	DailyLimitUSD      float64            `yaml:"daily_limit_usd" json:"daily_limit_usd"`
	SoftWarningPercent int                `yaml:"soft_warning_percent" json:"soft_warning_percent"`
	Mode               string             `yaml:"mode" json:"mode"`
	Projects           map[string]float64 `yaml:"projects" json:"projects"`
	Users              map[string]float64 `yaml:"users" json:"users"`
	Models             map[string]float64 `yaml:"models" json:"models"`
}

type FirewallConfig struct {
	LoopDetection     LoopDetectionConfig `yaml:"loop_detection" json:"loop_detection"`
	MaxInputTokens    int                 `yaml:"max_input_tokens" json:"max_input_tokens"`
	InjectStreamUsage bool                `yaml:"inject_stream_usage" json:"inject_stream_usage"`
}

type LoopDetectionConfig struct {
	Enabled              bool `yaml:"enabled" json:"enabled"`
	MaxIdenticalRequests int  `yaml:"max_identical_requests" json:"max_identical_requests"`
	WindowSeconds        int  `yaml:"window_seconds" json:"window_seconds"`
	CooldownSeconds      int  `yaml:"cooldown_seconds" json:"cooldown_seconds"`
}

type AlertsConfig struct {
	WebhookURL           string `yaml:"webhook_url" json:"-"`
	WebhookConfigured    bool   `yaml:"-" json:"webhook_configured"`
	CooldownSeconds      int    `yaml:"cooldown_seconds" json:"cooldown_seconds"`
	AllowPrivateWebhooks bool   `yaml:"allow_private_webhooks,omitempty" json:"allow_private_webhooks"`
}

type PrivacyConfig struct {
	RedactPrompts bool `yaml:"redact_prompts" json:"redact_prompts"`
	StoreAPIKeys  bool `yaml:"store_api_keys" json:"store_api_keys"`
}

type ModelRate struct {
	InputPer1M       float64 `yaml:"input_per_1m" json:"input_per_1m"`
	OutputPer1M      float64 `yaml:"output_per_1m" json:"output_per_1m"`
	CachedInputPer1M float64 `yaml:"cached_input_per_1m" json:"cached_input_per_1m"`
}

func Default() Config {
	return Config{
		Server: ServerConfig{
			Host:                   "127.0.0.1",
			Port:                   8080,
			DataDir:                ".fusebox",
			DashboardEnabled:       true,
			MetricsEnabled:         true,
			FailMode:               FailOpen,
			MaxBodyBytes:           10 * 1024 * 1024,
			UpstreamTimeoutSeconds: 300,
			RetentionDays:          30,
			LogLevel:               "info",
			LogFormat:              "text",
		},
		Upstreams: UpstreamsConfig{
			OpenAI:     "https://api.openai.com",
			Anthropic:  "https://api.anthropic.com",
			Gemini:     "https://generativelanguage.googleapis.com",
			OpenRouter: "https://openrouter.ai/api",
		},
		Budget: BudgetConfig{
			DailyLimitUSD:      5.00,
			SoftWarningPercent: 80,
			Mode:               ModeHardBlock,
			Projects:           map[string]float64{},
			Users:              map[string]float64{},
			Models:             map[string]float64{},
		},
		Firewall: FirewallConfig{
			LoopDetection: LoopDetectionConfig{
				Enabled:              true,
				MaxIdenticalRequests: 5,
				WindowSeconds:        10,
				CooldownSeconds:      60,
			},
			MaxInputTokens:    32000,
			InjectStreamUsage: true,
		},
		Alerts: AlertsConfig{
			WebhookURL:      "",
			CooldownSeconds: 60,
		},
		Privacy: PrivacyConfig{
			RedactPrompts: true,
			StoreAPIKeys:  false,
		},
		Pricing: map[string]ModelRate{},
	}
}

// Load reads YAML from path if it exists. If missing and optional is true, returns Default().
func Load(path string, optional bool) (Config, error) {
	cfg := Default()

	if path != "" {
		data, err := os.ReadFile(path)
		if err != nil {
			if !(optional && errors.Is(err, os.ErrNotExist)) {
				return Config{}, fmt.Errorf("read config %q: %w", path, err)
			}
		} else {
			dec := yaml.NewDecoder(strings.NewReader(string(data)))
			dec.KnownFields(true)
			if err := dec.Decode(&cfg); err != nil {
				return Config{}, fmt.Errorf("parse config %q: %w", path, err)
			}
		}
	}

	if envToken := strings.TrimSpace(os.Getenv("FUSEBOX_ADMIN_TOKEN")); envToken != "" {
		cfg.Server.AdminToken = envToken
	}
	if envWebhook := strings.TrimSpace(os.Getenv("FUSEBOX_WEBHOOK_URL")); envWebhook != "" {
		cfg.Alerts.WebhookURL = envWebhook
	}

	cfg.Alerts.WebhookConfigured = strings.TrimSpace(cfg.Alerts.WebhookURL) != ""
	if cfg.Budget.Projects == nil {
		cfg.Budget.Projects = map[string]float64{}
	}
	if cfg.Budget.Users == nil {
		cfg.Budget.Users = map[string]float64{}
	}
	if cfg.Budget.Models == nil {
		cfg.Budget.Models = map[string]float64{}
	}
	if cfg.Pricing == nil {
		cfg.Pricing = map[string]ModelRate{}
	}

	if err := cfg.Validate(); err != nil {
		return Config{}, err
	}
	return cfg, nil
}

func (c Config) IsLoopbackBind() bool {
	h := strings.TrimSpace(c.Server.Host)
	if strings.EqualFold(h, "localhost") {
		return true
	}
	ip := net.ParseIP(h)
	return ip != nil && ip.IsLoopback()
}

func (c Config) ListenAddr() string {
	return fmt.Sprintf("%s:%d", c.Server.Host, c.Server.Port)
}

func (c Config) Validate() error {
	if strings.TrimSpace(c.Server.Host) == "" {
		return errors.New("server.host must not be empty")
	}
	if c.Server.Port < 1 || c.Server.Port > 65535 {
		return fmt.Errorf("server.port %d out of range [1..65535]", c.Server.Port)
	}
	if strings.TrimSpace(c.Server.DataDir) == "" {
		return errors.New("server.data_dir must not be empty")
	}
	if c.Server.FailMode != FailOpen && c.Server.FailMode != FailClosed {
		return fmt.Errorf("server.fail_mode must be %q or %q", FailOpen, FailClosed)
	}
	if c.Server.MaxBodyBytes < 1024 || c.Server.MaxBodyBytes > 100*1024*1024 {
		return errors.New("server.max_body_bytes must be between 1 KiB and 100 MiB")
	}
	if c.Server.UpstreamTimeoutSeconds < 1 || c.Server.UpstreamTimeoutSeconds > 3600 {
		return errors.New("server.upstream_timeout_seconds must be between 1 and 3600")
	}
	if c.Server.RetentionDays < 0 || c.Server.RetentionDays > 3650 {
		return errors.New("server.retention_days must be between 0 (disabled) and 3650")
	}
	switch c.Server.LogLevel {
	case "", "debug", "info", "warn", "error":
	default:
		return fmt.Errorf("server.log_level must be debug, info, warn, or error, got %q", c.Server.LogLevel)
	}
	switch c.Server.LogFormat {
	case "", "text", "json":
	default:
		return fmt.Errorf("server.log_format must be text or json, got %q", c.Server.LogFormat)
	}
	if !c.IsLoopbackBind() && len(strings.TrimSpace(c.Server.AdminToken)) < 16 {
		return errors.New("non-loopback server.host requires server.admin_token or FUSEBOX_ADMIN_TOKEN (>= 16 characters)")
	}

	for name, raw := range map[string]string{
		"openai":     c.Upstreams.OpenAI,
		"anthropic":  c.Upstreams.Anthropic,
		"gemini":     c.Upstreams.Gemini,
		"openrouter": c.Upstreams.OpenRouter,
	} {
		if err := validateHTTPURL(raw); err != nil {
			return fmt.Errorf("upstreams.%s invalid: %w", name, err)
		}
	}

	if c.Budget.DailyLimitUSD < 0 {
		return errors.New("budget.daily_limit_usd cannot be negative")
	}
	if c.Budget.SoftWarningPercent < 1 || c.Budget.SoftWarningPercent > 100 {
		return errors.New("budget.soft_warning_percent must be between 1 and 100")
	}
	if c.Budget.Mode != ModeHardBlock && c.Budget.Mode != ModeAlertOnly {
		return fmt.Errorf("budget.mode must be %q or %q", ModeHardBlock, ModeAlertOnly)
	}
	for k, v := range c.Budget.Projects {
		if v < 0 {
			return fmt.Errorf("budget.projects[%q] cannot be negative", k)
		}
	}
	for k, v := range c.Budget.Users {
		if v < 0 {
			return fmt.Errorf("budget.users[%q] cannot be negative", k)
		}
	}
	for k, v := range c.Budget.Models {
		if v < 0 {
			return fmt.Errorf("budget.models[%q] cannot be negative", k)
		}
	}

	if c.Firewall.LoopDetection.Enabled {
		if c.Firewall.LoopDetection.MaxIdenticalRequests < 1 {
			return errors.New("firewall.loop_detection.max_identical_requests must be >= 1")
		}
		if c.Firewall.LoopDetection.WindowSeconds < 1 || c.Firewall.LoopDetection.WindowSeconds > 3600 {
			return errors.New("firewall.loop_detection.window_seconds must be between 1 and 3600")
		}
		if c.Firewall.LoopDetection.CooldownSeconds < 1 || c.Firewall.LoopDetection.CooldownSeconds > 86400 {
			return errors.New("firewall.loop_detection.cooldown_seconds must be between 1 and 86400")
		}
	}
	if c.Firewall.MaxInputTokens < 0 {
		return errors.New("firewall.max_input_tokens cannot be negative")
	}

	if strings.TrimSpace(c.Alerts.WebhookURL) != "" {
		if err := validateHTTPURL(c.Alerts.WebhookURL); err != nil {
			return fmt.Errorf("alerts.webhook_url invalid: %w", err)
		}
	}
	if c.Alerts.CooldownSeconds < 0 {
		return errors.New("alerts.cooldown_seconds cannot be negative")
	}

	if c.Privacy.StoreAPIKeys {
		return errors.New("privacy.store_api_keys=true is forbidden by security invariant")
	}
	return nil
}

func validateHTTPURL(raw string) error {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return err
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return fmt.Errorf("scheme must be http or https, got %q", u.Scheme)
	}
	if u.Host == "" {
		return errors.New("host must not be empty")
	}
	return nil
}

func DefaultYAML() string {
	return `server:
  host: "127.0.0.1"
  port: 8080
  data_dir: ".fusebox"
  dashboard_enabled: true
  metrics_enabled: true
  fail_mode: "fail_open" # fail_open | fail_closed
  max_body_bytes: 10485760
  retention_days: 30     # 0 disables automatic pruning
  log_level: "info"      # debug | info | warn | error
  log_format: "text"     # text | json

budget:
  daily_limit_usd: 5.00
  soft_warning_percent: 80
  mode: "hard_block" # hard_block | alert_only
  projects: {}
  users: {}
  models: {}

firewall:
  loop_detection:
    enabled: true
    max_identical_requests: 5
    window_seconds: 10
    cooldown_seconds: 60
  max_input_tokens: 32000
  inject_stream_usage: true

alerts:
  webhook_url: "" # Discord / Slack / Telegram webhook endpoint
  cooldown_seconds: 60

privacy:
  redact_prompts: true
  store_api_keys: false
`
}
