# Technical Specification — `fusebox` v0.1

## 1. Design Goals & Boundaries
1. **Single CGO-Free Binary:** Go proxy + pure-Go SQLite (`modernc.org/sqlite`) + embedded React dashboard (`go:embed`). Zero runtime dependencies.
2. **Sub-10ms Proxy Overhead:** All pre-flight firewall checks run strictly in-memory (`O(1)` atomic/map lookups); SQLite writes run asynchronously via a bounded flush queue with graceful shutdown drain.
3. **Zero Credential Persistence:** `Authorization`, `x-api-key`, `x-goog-api-key`, `Cookie`, and query params `key` / `api_key` exist exclusively in transient request memory. `privacy.store_api_keys` is enforced `false` by invariant.

---

## 2. Routing & SDK Compatibility Contract

| Provider | Proxy Base URL (`BASE_URL`) | Accepted Incoming Paths | Upstream Rewrite |
|---|---|---|---|
| **OpenAI** | `http://127.0.0.1:8080/v1/openai` | `/v1/openai/*` (auto-collapses `/v1/openai/v1/*`) | `https://api.openai.com/v1/*` |
| **Anthropic** | `http://127.0.0.1:8080/v1/anthropic` | `/v1/anthropic/v1/*` or `/v1/anthropic/*` | `https://api.anthropic.com/v1/*` |
| **Gemini** | `http://127.0.0.1:8080/v1/gemini` | `/v1/gemini/v1beta/*`, `/v1/gemini/v1/*`, or `/v1/gemini/models/*` | `https://generativelanguage.googleapis.com/v1beta/*` (or `/v1/*`) |
| **OpenRouter** | `http://127.0.0.1:8080/v1/openrouter` | `/v1/openrouter/*` (auto-collapses `/v1/openrouter/v1/*`) | `https://openrouter.ai/api/v1/*` |

Optional attribution headers consumed (and stripped before upstream forwarding):
- `X-Fusebox-Project`: logical project/feature identifier (default `"default"`, max 64 chars `[a-zA-Z0-9._-]`).
- `X-Fusebox-User`: logical end-user/agent identifier (default `""`, max 128 chars).

### Provider-Native `429` Error Envelopes
Every firewall block returns `HTTP 429 Too Many Requests` with headers:
- `X-Fusebox-Blocked: true`
- `X-Fusebox-Reason: kill_switch_active | payload_too_large | loop_detected | budget_exceeded`
- `Retry-After: <seconds>`

Payloads match official SDK error parsers:
- **OpenAI / OpenRouter:** `{"error":{"message":"...","type":"fusebox_firewall_error","code":"<reason>"}}`
- **Anthropic:** `{"type":"error","error":{"type":"rate_limit_error","message":"..."}}`
- **Gemini:** `{"error":{"code":429,"message":"...","status":"RESOURCE_EXHAUSTED"}}`

---

## 3. Firewall Evaluation Order (Pre-Flight)

1. **Manual Kill Switch:** Atomic flag persisted in SQLite `system_state`. Immediate `429` (`kill_switch_active`).
2. **Payload Guard:** HTTP body capped via `http.MaxBytesReader` (`max_body_bytes`, default 10 MiB). Input tokens estimated from message payload; rejects if `est_tokens > max_input_tokens` (`payload_too_large`).
3. **Runaway Loop Detector:**
   - Canonical SHA-256 fingerprint of `(provider, model, canonical_prompt_payload)` scoped by `(project, user)`.
   - Sliding window (`window_seconds`, default 10s). Allowing up to `max_identical_requests` (default 5); request `N+1` trips a cooldown for `cooldown_seconds` (default 60s) and rejects with `loop_detected`.
   - Background sweep evicts idle window/cooldown entries to bound memory.
4. **Hard Budget & In-Flight Reserve:**
   - Evaluates global daily cap plus optional per-project, per-user, and per-model daily caps.
   - Pre-reserves `estimated_input_cost` while request is in flight so concurrent bursts cannot slip past a nearly exhausted cap.
   - `mode: "hard_block"` rejects with `budget_exceeded`; `mode: "alert_only"` logs, triggers webhook warning, and forwards.
   - Crossings of `soft_warning_percent` (default `80%`) emit a deduplicated webhook alert.

---

## 4. Streaming SSE & Accounting Layer

- **Zero Full-Response Buffering:** Proxy streams upstream chunks straight to `http.Flusher` while feeding a lightweight line tapper (`max 256 KiB` line buffer) to extract usage frames.
- **OpenAI / OpenRouter SSE:** When `"stream": true` on chat completions and `inject_stream_usage: true`, injects `"stream_options":{"include_usage":true}` if absent. Reads `usage` from final SSE chunk.
- **Anthropic SSE:** Combines `message_start` (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`) and `message_delta` (`output_tokens`).
- **Gemini JSON & SSE:** Extracts `usageMetadata` (`promptTokenCount`, `candidatesTokenCount`, `thoughtsTokenCount`, `cachedContentTokenCount`).
- **Fallback & Disconnect Accounting:** If upstream omits usage or client disconnects mid-stream (`status = 499`), estimates output tokens from streamed text deltas and marks `usage_source = "estimated"` (otherwise `"exact"`). Unknown models set `pricing_known = false` (`cost_usd = 0`) so UI explicitly flags unpriced models.

---

## 5. SQLite Schema (`WAL` Mode)

```sql
CREATE TABLE IF NOT EXISTS system_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at INTEGER NOT NULL,       -- Unix epoch ms
    day_bucket TEXT NOT NULL,          -- YYYY-MM-DD (local timezone)
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    project TEXT NOT NULL,
    user_id TEXT NOT NULL,
    endpoint TEXT NOT NULL,            -- Sanitized path (no query secrets)
    prompt_hash TEXT NOT NULL,
    prompt_preview TEXT NOT NULL,      -- Empty string when redact_prompts=true
    stream INTEGER NOT NULL,
    blocked INTEGER NOT NULL,
    block_reason TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cached_tokens INTEGER NOT NULL,
    usage_source TEXT NOT NULL,        -- exact | estimated | none
    pricing_known INTEGER NOT NULL,
    cost_usd REAL NOT NULL,
    latency_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requests_day ON requests(day_bucket);
CREATE INDEX IF NOT EXISTS idx_requests_created ON requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_project_day ON requests(day_bucket, project);

CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at INTEGER NOT NULL,
    level TEXT NOT NULL,               -- warning | critical
    event_type TEXT NOT NULL,          -- soft_budget | budget_exceeded | loop_detected | kill_switch | payload_guard
    message TEXT NOT NULL,
    delivered INTEGER NOT NULL
);
```

---

## 6. Local Security & Admin API (`/api/admin/*`)

- **DNS Rebinding Guard:** When bound to loopback (`127.0.0.1` / `localhost` / `::1`), requests to `/api/admin/*` and `/ui/*` validate that the `Host` header resolves strictly to loopback.
- **Cross-Origin CSRF Guard:** All `/api/admin/*` endpoints reject requests carrying a cross-origin `Origin` header or `Sec-Fetch-Site: cross-site`. Mutating endpoints (`POST`) additionally require a valid `X-Fusebox-Token` matching either:
  1. Persistent CLI admin token stored at `<data_dir>/admin.token` (`0600` file mode) or `FUSEBOX_ADMIN_TOKEN`, OR
  2. Ephemeral boot-scoped UI token injected into `/ui/` `index.html` meta tag (only served when bound to loopback; non-loopback binds require explicit `FUSEBOX_ADMIN_TOKEN`).

### Admin Endpoints
- `GET /healthz` — lightweight liveness probe.
- `GET /api/admin/overview` — breaker state, daily spend, limits, in-flight reserve, active cooldowns, 24h hourly buckets, breakdowns by model & project.
- `GET /api/admin/requests?limit=50&filter=all|blocked|allowed|errors&provider=` — paginated sanitized request ledger.
- `GET /api/admin/alerts?limit=20` — recent firewall alerts.
- `POST /api/admin/kill` — engage manual kill switch.
- `POST /api/admin/resume` — release manual kill switch.
- `POST /api/admin/cooldowns/clear` — clear active loop cooldowns.
- `POST /api/admin/reset-today` — reset today's in-memory & DB ledger counters (explicit dev reset).
