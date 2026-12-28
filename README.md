# fusebox

**Local-first LLM cost & runaway loop firewall.**

`fusebox` sits between your application/AI agent and upstream LLM providers (OpenAI, Anthropic, Gemini, OpenRouter). Instead of reporting runaway bills after the damage is done, `fusebox` acts as an electrical circuit breaker: tracking token burn in real time and returning `HTTP 429` before runaway loops, oversized prompts, or exceeded daily caps ever reach upstream APIs.

- **Single CGO-free binary:** Go reverse proxy + pure-Go SQLite (`WAL` mode) + embedded dark-mode dashboard (`go:embed`). No Docker, Redis, or external DB required.
- **Zero credential persistence:** `Authorization`, `x-api-key`, `x-goog-api-key`, and `?key=` pass strictly in request memory. Prompts are SHA-256 hashed (`redact_prompts: true` by default).
- **Sub-millisecond firewall evaluation:** In-memory sliding-window loop detection, payload token guard, pre-flight cost reservation (anti-race condition), and manual kill switch.
- **Full SSE streaming support:** Streams chunks directly via `http.Flusher` without full-response buffering while extracting exact token usage frames.

---

## Quick Start (< 2 Minutes)

### 1. Build & Start

```bash
make build
./fusebox init    # optional: generates starter fusebox.yaml
./fusebox start
```

- **Proxy routes:** `http://127.0.0.1:8080/v1/{openai|anthropic|gemini|openrouter}`
- **Local dashboard:** `http://127.0.0.1:8080/ui/`

### 2. Point Your SDK `BASE_URL` (1 Line)

```bash
# OpenAI SDK
export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openai"

# Anthropic SDK
export ANTHROPIC_BASE_URL="http://127.0.0.1:8080/v1/anthropic"

# Google Gemini SDK / REST
export GOOGLE_GEMINI_BASE_URL="http://127.0.0.1:8080/v1/gemini"

# OpenRouter (OpenAI-compatible SDK)
export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openrouter"
```

Optional cost-attribution headers (stripped before forwarding upstream):

```http
X-Fusebox-Project: customer-support-bot
X-Fusebox-User: user-123
```

---

## CLI Commands

```bash
fusebox start  [-config fusebox.yaml] [-port 8080]   # Run proxy + dashboard
fusebox init   [-config fusebox.yaml] [-force]       # Write default fusebox.yaml
fusebox status [-config fusebox.yaml]                # Inspect circuit state & daily spend
fusebox kill   [-config fusebox.yaml]                # Engage emergency kill switch (block all)
fusebox resume [-config fusebox.yaml]                # Re-arm circuit & resume traffic
fusebox reset  [-config fusebox.yaml]                # Reset today's spend & loop cooldowns
```

---

## Configuration (`fusebox.yaml`)

```yaml
server:
  host: "127.0.0.1"
  port: 8080
  data_dir: ".fusebox"
  dashboard_enabled: true
  fail_mode: "fail_open" # fail_open | fail_closed
  max_body_bytes: 10485760

budget:
  daily_limit_usd: 5.00
  soft_warning_percent: 80
  mode: "hard_block" # hard_block | alert_only
  projects:
    customer-support-bot: 2.50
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
  webhook_url: "" # Discord / Slack / Telegram / Generic JSON webhook
  cooldown_seconds: 60

privacy:
  redact_prompts: true
  store_api_keys: false
```

---

## Security Architecture

- **Loopback-only by default:** Binds to `127.0.0.1:8080`. Exposing a non-loopback host (`0.0.0.0`) refuses to boot unless `FUSEBOX_ADMIN_TOKEN` (or `server.admin_token`) is explicitly configured.
- **DNS Rebinding & Localhost CSRF Defense:** `/ui/*` and `/api/admin/*` validate `Host`, `Origin`, `Sec-Fetch-Site`, and require `X-Fusebox-Token` (stored locally in `.fusebox/admin.token` with `0600` permissions for CLI, or injected as an ephemeral per-boot loopback UI token).
- **Webhook SSRF Guard:** Outbound alert webhooks block loopback, link-local, and private RFC1918 targets by default (`allow_private_webhooks: false`) and deduplicate bursts across `cooldown_seconds`.

---

## Production Deployment (Single-Node)

- **Requirements to build from source:** Go `1.26+`, Node `22+` (`make build`).
- **Docker:** Multi-stage non-root image with built-in `/healthz` check:
  ```bash
  docker build -t fusebox:0.1.0 .
  docker run -p 127.0.0.1:8080:8080 \
    -v "$PWD/fusebox.yaml:/etc/fusebox/fusebox.yaml:ro" \
    -v fusebox-data:/data \
    -e FUSEBOX_ADMIN_TOKEN="$(openssl rand -hex 24)" \
    fusebox:0.1.0
  ```
- **TLS & Public Exposure:** Terminate HTTPS in front of `fusebox` (Caddy / Nginx / Cloudflare Tunnel). Non-loopback binds refuse to boot unless `FUSEBOX_ADMIN_TOKEN` is at least 16 characters.
- **Observability & Retention:**
  - `server.log_format: "json"` and `server.log_level: "info"` emit structured logs via `log/slog`.
  - `server.retention_days: 30` automatically prunes old SQLite `requests` and `alerts` rows hourly.
  - `GET /metrics` exposes Prometheus-format gauges (requires `X-Fusebox-Token` or `Authorization: Bearer <token>`).
- **Scale Boundary:** v0.1 uses SQLite WAL + in-memory counters for a single instance. Multi-replica horizontal scaling requires a shared backend (PostgreSQL/Redis) planned for v0.2.

---

## Verification & Benchmarks

```bash
make test    # TypeScript strict check + Go unit, race (-race), and E2E tests
make bench   # Pre-flight firewall & HTTP proxy overhead benchmarks
```

## License

MIT — see [LICENSE](LICENSE).
