import type {
  CliCommandSpec,
  EcosystemModule,
  EngineerWorkflowCard,
  FirewallScenario,
  FooterColumn,
  SdkGuideTab,
  SimulationPreset,
} from '../types';

export const INSTALL_CLONE_CMD =
  'git clone https://github.com/Muhfaizr21/fusebox.git && cd fusebox && make build';

export const QUICK_RUN_CMD = './fusebox init && ./fusebox start';

export const HERO_SIMULATIONS: SimulationPreset[] = [
  {
    id: 'sse-normal',
    command: 'Forward OpenAI SSE Stream (auto include_usage)',
    shortcut: '⌘ 1',
    provider: 'openai',
    model: 'gpt-4o-mini',
    project: 'support-agent',
    verdict: 'ALLOWED',
    httpStatus: 200,
    reasonCode: 'within_budget',
    evalLatencyMs: '0.12 ms',
    tokensIn: 1040,
    tokensOut: 512,
    costUSD: '$0.00046',
    summary:
      'Injects stream_options.include_usage=true in memory, flushes SSE chunks without buffering, and commits exact usage to WAL.',
    responsePreview: `HTTP/1.1 200 OK
Content-Type: text/event-stream
X-Fusebox-Blocked: false

data: {"model":"gpt-4o-mini","choices":[{"delta":{"content":"Ticket triaged."}}]}
data: {"choices":[],"usage":{"prompt_tokens":1040,"completion_tokens":512}}
data: [DONE]`,
  },
  {
    id: 'runaway-loop',
    command: 'Intercept Recursive Agent Tool-Call Loop (6th hit / 10s)',
    shortcut: '⌘ 2',
    provider: 'anthropic',
    model: 'claude-sonnet-4',
    project: 'research-worker',
    verdict: 'BLOCKED',
    httpStatus: 429,
    reasonCode: 'loop_detected',
    evalLatencyMs: '0.09 ms',
    tokensIn: 4820,
    tokensOut: 0,
    costUSD: '$0.00000',
    summary:
      'Canonical SHA-256 prompt fingerprint hit 6 times inside 10s sliding window. Upstream request halted; 60s cooldown armed.',
    responsePreview: `HTTP/1.1 429 Too Many Requests
X-Fusebox-Blocked: true
X-Fusebox-Reason: loop_detected
Retry-After: 60

{
  "type": "error",
  "error": {
    "type": "rate_limit_error",
    "code": "loop_detected",
    "message": "fusebox: runaway loop detected (6 identical requests to claude-sonnet-4 within 10s) — cooldown 60s remaining"
  }
}`,
  },
  {
    id: 'budget-cap',
    command: 'Enforce Daily Hard Budget Cap ($5.00 / pre-flight reserve)',
    shortcut: '⌘ 3',
    provider: 'openai',
    model: 'o1',
    project: 'nightly-eval',
    verdict: 'BLOCKED',
    httpStatus: 429,
    reasonCode: 'budget_exceeded',
    evalLatencyMs: '0.13 ms',
    tokensIn: 6200,
    tokensOut: 0,
    costUSD: '$0.00000',
    summary:
      'Pre-flight input reservation ($0.0930) pushes daily spend + in-flight hold past $5.00 cap. Concurrent burst stopped cleanly.',
    responsePreview: `HTTP/1.1 429 Too Many Requests
X-Fusebox-Blocked: true
X-Fusebox-Reason: budget_exceeded
Retry-After: 3942

{
  "error": {
    "message": "fusebox: daily budget limit ($5.00) reached (spent $4.9410, in-flight $0.0450)",
    "type": "fusebox_firewall_error",
    "param": null,
    "code": "budget_exceeded"
  }
}`,
  },
  {
    id: 'payload-guard',
    command: 'Block Oversized 48,500-Token Context Dump',
    shortcut: '⌘ 4',
    provider: 'gemini',
    model: 'gemini-2.5-pro',
    project: 'log-summarizer',
    verdict: 'BLOCKED',
    httpStatus: 429,
    reasonCode: 'payload_too_large',
    evalLatencyMs: '0.15 ms',
    tokensIn: 48500,
    tokensOut: 0,
    costUSD: '$0.00000',
    summary:
      'Accidental full-file dump exceeds max_input_tokens (32,000). Rejected with Gemini-native RESOURCE_EXHAUSTED schema.',
    responsePreview: `HTTP/1.1 429 Too Many Requests
X-Fusebox-Blocked: true
X-Fusebox-Reason: payload_too_large

{
  "error": {
    "code": 429,
    "message": "fusebox: estimated input (48500 tokens) exceeds max_input_tokens (32000)",
    "status": "RESOURCE_EXHAUSTED"
  }
}`,
  },
  {
    id: 'kill-switch',
    command: 'Engage Manual Emergency Kill Switch',
    shortcut: '⌘ K',
    provider: 'openrouter',
    model: 'deepseek/deepseek-r1',
    project: 'staging-cluster',
    verdict: 'BLOCKED',
    httpStatus: 429,
    reasonCode: 'kill_switch_active',
    evalLatencyMs: '0.02 ms',
    tokensIn: 0,
    tokensOut: 0,
    costUSD: '$0.00000',
    summary:
      'Atomic kill flag persisted in SQLite system_state cuts all outbound traffic in one click or via `fusebox kill`.',
    responsePreview: `HTTP/1.1 429 Too Many Requests
X-Fusebox-Blocked: true
X-Fusebox-Reason: kill_switch_active
Retry-After: 60

{
  "error": {
    "message": "fusebox: manual kill switch is active — all outbound LLM requests are suspended",
    "type": "fusebox_firewall_error",
    "code": "kill_switch_active"
  }
}`,
  },
];

export const ECOSYSTEM_MODULES: EcosystemModule[] = [
  {
    id: 'openai-adapter',
    category: 'providers',
    title: 'OpenAI Adapter',
    badge: '/v1/openai',
    description:
      'Transparent proxy for Chat Completions, Responses API, and Embeddings. Auto-injects stream_options.include_usage on SSE streams.',
    detailMono: 'OPENAI_BASE_URL=http://127.0.0.1:8080/v1/openai',
  },
  {
    id: 'anthropic-adapter',
    category: 'providers',
    title: 'Anthropic Adapter',
    badge: '/v1/anthropic',
    description:
      'Normalizes /v1/messages paths for official SDKs and parses message_start + message_delta cache creation and cache read tokens.',
    detailMono: 'ANTHROPIC_BASE_URL=http://127.0.0.1:8080/v1/anthropic',
  },
  {
    id: 'gemini-adapter',
    category: 'providers',
    title: 'Google Gemini Adapter',
    badge: '/v1/gemini',
    description:
      'Supports generateContent & streamGenerateContent?alt=sse, bills thoughtsTokenCount accurately, and scrubs ?key= from SQLite logs.',
    detailMono: 'GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:8080/v1/gemini',
  },
  {
    id: 'openrouter-adapter',
    category: 'providers',
    title: 'OpenRouter Adapter',
    badge: '/v1/openrouter',
    description:
      'Routes vendor-prefixed models (openai/*, anthropic/*, deepseek/*), recognizes :free tiers at $0.00, and flags custom unpriced models.',
    detailMono: 'OPENAI_BASE_URL=http://127.0.0.1:8080/v1/openrouter',
  },
  {
    id: 'loop-detector',
    category: 'guards',
    title: 'Sliding-Window Loop Breaker',
    badge: 'P0 Guard',
    description:
      'Hashes canonical (provider, model, prompt, tools) scoped by project and user. Trips a configurable cooldown on identical bursts.',
    detailMono: 'max_identical_requests: 5 / 10s -> 60s cooldown',
  },
  {
    id: 'preflight-reserve',
    category: 'guards',
    title: 'In-Flight Cost Reservation',
    badge: 'Anti-Race',
    description:
      'Holds estimated input USD before forwarding upstream so 40 parallel worker goroutines cannot slip past a nearly exhausted cap.',
    detailMono: 'spent + in_flight_reserved + est_cost <= limit',
  },
  {
    id: 'payload-guard',
    category: 'guards',
    title: 'Payload & Context Guard',
    badge: 'Token Cap',
    description:
      'Enforces MaxBytesReader (10 MiB default) and sub-millisecond UTF-8/CJK-aware token estimation against accidental huge prompts.',
    detailMono: 'max_input_tokens: 32000',
  },
  {
    id: 'kill-switch',
    category: 'guards',
    title: 'Persistent Kill Switch',
    badge: 'Emergency',
    description:
      'Atomic in-memory circuit breaker backed by SQLite system_state so an engaged emergency stop survives process restarts.',
    detailMono: 'fusebox kill  |  POST /api/admin/kill',
  },
  {
    id: 'pricing-catalog',
    category: 'accounting',
    title: 'Embedded Pricing Catalog',
    badge: '33+ Models',
    description:
      'Built-in rates for GPT-4o/4.1/o1/o3/o4, Claude 3.5/3.7/4, Gemini 2.0/2.5, DeepSeek, Llama, and Mistral plus YAML custom overrides.',
    detailMono: 'input + cached_input + output USD/1M',
  },
  {
    id: 'zero-leak-privacy',
    category: 'accounting',
    title: 'Zero-Leak Credential Policy',
    badge: 'RAM Only',
    description:
      'Authorization, x-api-key, and URL query keys never touch SQLite or stdout. store_api_keys: true is rejected at config validation.',
    detailMono: 'redact_prompts: true (SHA-256 fingerprint)',
  },
  {
    id: 'webhook-ssrf',
    category: 'operations',
    title: 'Deduplicated Webhook Alerts',
    badge: 'SSRF-Safe',
    description:
      'Dispatches Slack, Discord, and Telegram notifications at 80% soft warning or hard block with cooldown dedup and RFC1918 IP blocking.',
    detailMono: 'cooldown_seconds: 60',
  },
  {
    id: 'localhost-shield',
    category: 'operations',
    title: 'Localhost CSRF & Rebind Shield',
    badge: '127.0.0.1',
    description:
      'Validates Host, Origin, Sec-Fetch-Site, and X-Fusebox-Token (.fusebox/admin.token 0600) so malicious tabs cannot disarm your proxy.',
    detailMono: 'Host + Origin + ConstantTimeCompare',
  },
];

export const FIREWALL_SCENARIOS: FirewallScenario[] = [
  {
    id: 'loop-trip',
    label: 'Recursive agent tool-call loop',
    providerTag: 'Anthropic SSE',
    verdictLabel: 'BLOCKED · HTTP 429',
    verdictType: 'blocked',
    steps: [
      {
        stage: '1. Request Ingress',
        timing: '0.01 ms',
        detail: 'POST /v1/anthropic/v1/messages · X-Fusebox-Project: code-reviewer',
        state: 'ok',
      },
      {
        stage: '2. Canonical Hash',
        timing: '0.04 ms',
        detail: 'SHA-256(anthropic | claude-sonnet-4 | system+messages+tools) -> #9c41f08b2a1e44d1',
        state: 'ok',
      },
      {
        stage: '3. Sliding Window Check',
        timing: '0.08 ms',
        detail: '6th identical fingerprint inside 10s window (limit: 5). Cooldown armed for 60s.',
        state: 'block',
      },
      {
        stage: '4. Upstream Short-Circuit',
        timing: '0.09 ms',
        detail: 'Returned Anthropic rate_limit_error JSON + Retry-After: 60. Upstream cost: $0.00.',
        state: 'block',
      },
    ],
    payloadTitle: 'Downstream SDK Error Envelope',
    payloadJSON: `{
  "type": "error",
  "error": {
    "type": "rate_limit_error",
    "code": "loop_detected",
    "message": "fusebox: runaway loop detected (6 identical requests to claude-sonnet-4 within 10s) — cooldown 60s remaining"
  }
}`,
  },
  {
    id: 'concurrent-burst',
    label: 'Concurrent 30-worker burst near $5 cap',
    providerTag: 'OpenAI Parallel',
    verdictLabel: 'RESERVED · NO OVERSHOOT',
    verdictType: 'blocked',
    steps: [
      {
        stage: '1. Ledger State',
        timing: '0.01 ms',
        detail: 'Daily cap: $5.00 · Committed spend: $4.9550 · Remaining budget: $0.0450',
        state: 'warn',
      },
      {
        stage: '2. Pre-Flight Reserve',
        timing: '0.05 ms',
        detail: 'Workers #1-#3 reserve $0.0150 each ($0.0450 in_flight_reserve_usd held in RAM).',
        state: 'ok',
      },
      {
        stage: '3. Workers #4-#30 Halted',
        timing: '0.07 ms',
        detail: 'Projected spend ($4.955 + $0.045 + $0.015 = $5.015) > $5.00 -> instant HTTP 429.',
        state: 'block',
      },
      {
        stage: '4. Post-Response Commit',
        timing: 'async',
        detail: 'Reservation released atomically on stream completion; exact usage queued to SQLite WAL.',
        state: 'ok',
      },
    ],
    payloadTitle: 'Budget Status Telemetry (/api/admin/overview)',
    payloadJSON: `{
  "day_bucket": "2026-12-27",
  "daily_limit_usd": 5.00,
  "spent_usd": 4.9550,
  "in_flight_reserve_usd": 0.0450,
  "remaining_usd": 0.0000,
  "mode": "hard_block",
  "budget_tripped": false
}`,
  },
  {
    id: 'openai-stream-inject',
    label: 'OpenAI stream without include_usage',
    providerTag: 'OpenAI SSE',
    verdictLabel: 'ALLOWED · EXACT USAGE',
    verdictType: 'allowed',
    steps: [
      {
        stage: '1. Body Inspection',
        timing: '0.04 ms',
        detail: 'Detected "stream": true on /chat/completions with missing stream_options.',
        state: 'ok',
      },
      {
        stage: '2. In-Memory Mutation',
        timing: '0.06 ms',
        detail: 'Injected "stream_options":{"include_usage":true} before forwarding to api.openai.com.',
        state: 'ok',
      },
      {
        stage: '3. Zero-Lag SSE Flush',
        timing: '0.39 ms',
        detail: 'Chunks piped directly to http.Flusher while 256 KiB bounded line tap watches final frame.',
        state: 'ok',
      },
      {
        stage: '4. Exact Accounting',
        timing: 'async',
        detail: 'Extracted prompt_tokens, cached_tokens, completion_tokens -> usage_source: "exact".',
        state: 'ok',
      },
    ],
    payloadTitle: 'Recorded SQLite WAL Ledger Entry',
    payloadJSON: `{
  "provider": "openai",
  "model": "gpt-4o-mini",
  "project": "docs-assistant",
  "stream": true,
  "status_code": 200,
  "input_tokens": 1420,
  "cached_tokens": 512,
  "output_tokens": 388,
  "usage_source": "exact",
  "cost_usd": 0.000407
}`,
  },
  {
    id: 'gemini-key-scrub',
    label: 'Gemini ?key= secret query scrubbing',
    providerTag: 'Gemini REST/SSE',
    verdictLabel: 'ALLOWED · KEY SCRUBBED',
    verdictType: 'allowed',
    steps: [
      {
        stage: '1. Incoming URL',
        timing: '0.01 ms',
        detail: '/v1/gemini/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=AIzaSy...',
        state: 'warn',
      },
      {
        stage: '2. Endpoint Sanitizer',
        timing: '0.03 ms',
        detail: 'Stripped sensitive query param "key" from telemetry path; retained "?alt=sse".',
        state: 'ok',
      },
      {
        stage: '3. Memory-Only Forward',
        timing: '0.35 ms',
        detail: 'Upstream Google endpoint receives original key in transient memory; zero bytes written to disk.',
        state: 'ok',
      },
      {
        stage: '4. Thinking Token Billing',
        timing: 'async',
        detail: 'Added thoughtsTokenCount + candidatesTokenCount for accurate Gemini 2.5 output billing.',
        state: 'ok',
      },
    ],
    payloadTitle: 'Sanitized Database Record (Zero Secret Leak)',
    payloadJSON: `{
  "provider": "gemini",
  "model": "gemini-2.5-flash",
  "endpoint": "/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse",
  "prompt_hash": "7a19d402c88e1104",
  "prompt_preview": "",
  "input_tokens": 1200,
  "output_tokens": 400,
  "usage_source": "exact"
}`,
  },
  {
    id: 'soft-warning-webhook',
    label: '80% soft-cap Slack / Discord webhook',
    providerTag: 'FinOps Alert',
    verdictLabel: 'WARNING · DEDUPLICATED',
    verdictType: 'warning',
    steps: [
      {
        stage: '1. Threshold Crossing',
        timing: '0.02 ms',
        detail: 'Daily spend crossed $4.0000 (80% of $5.00 daily_limit_usd).',
        state: 'warn',
      },
      {
        stage: '2. Cooldown Dedup',
        timing: '0.03 ms',
        detail: 'Marked soft_budget:2026-12-27:global as notified so subsequent calls do not spam chat.',
        state: 'ok',
      },
      {
        stage: '3. SSRF Dial Check',
        timing: '1.40 ms',
        detail: 'Resolved webhook DNS and verified target IP is outside loopback, link-local, and RFC1918 ranges.',
        state: 'ok',
      },
      {
        stage: '4. Async Webhook POST',
        timing: 'non-blocking',
        detail: 'Delivered unified JSON payload (compatible with Slack text, Discord content, Telegram chat_id).',
        state: 'ok',
      },
    ],
    payloadTitle: 'Outbound Webhook JSON Payload',
    payloadJSON: `{
  "source": "fusebox",
  "level": "warning",
  "event_type": "soft_budget",
  "text": "[WARNING] fusebox: daily spend reached 80.4% ($4.0210 / $5.00)",
  "content": "[WARNING] fusebox: daily spend reached 80.4% ($4.0210 / $5.00)"
}`,
  },
];

export const ENGINEER_WORKFLOWS: EngineerWorkflowCard[] = [
  {
    handle: '@agent-sandbox',
    role: 'Autonomous Multi-Step Agent Dev',
    projectHeader: 'X-Fusebox-Project: coding-agent-dev',
    capConfig: 'daily_limit_usd: 2.00 · loop: 4 req/10s',
    summary:
      'Catches stuck tool-call retries during local LangGraph/CrewAI debugging before an infinite loop burns $80 on Claude Sonnet.',
  },
  {
    handle: '@agency-finops',
    role: 'Multi-Client AI Consultancy',
    projectHeader: 'X-Fusebox-Project: client-acme-rag',
    capConfig: 'projects.client-acme-rag: 10.00',
    summary:
      'Segments spend across client workloads on a single shared provider key with independent hard caps per project header.',
  },
  {
    handle: '@indie-saas',
    role: 'Solo Founder · Freemium Guard',
    projectHeader: 'X-Fusebox-User: usr_free_8821',
    capConfig: 'users.default_tier · max_input: 16000',
    summary:
      'Prevents single abusive free-tier accounts or prompt-stuffing payloads from exhausting the monthly OpenAI production balance.',
  },
  {
    handle: '@ci-eval-suite',
    role: 'GitHub Actions / Nightly LLM Judge',
    projectHeader: 'X-Fusebox-Project: pr-eval-matrix',
    capConfig: 'daily_limit_usd: 3.50 · fail_closed',
    summary:
      'Wraps automated evaluation suites so an accidental matrix explosion fails fast with HTTP 429 instead of running 5,000 o1 calls.',
  },
  {
    handle: '@secops-local',
    role: 'Privacy-First Local Engineering',
    projectHeader: 'redact_prompts: true · store_api_keys: false',
    capConfig: '127.0.0.1 bind · 0600 admin.token',
    summary:
      'Audits exact token and model costs locally in SQLite WAL without shipping source code prompts or API keys to a third-party SaaS proxy.',
  },
  {
    handle: '@openrouter-lab',
    role: 'Multi-Vendor Model Benchmarking',
    projectHeader: 'X-Fusebox-Project: model-shootout',
    capConfig: '/v1/openrouter · custom pricing map',
    summary:
      'Compares GPT-4.1, Claude 4, Gemini 2.5, and DeepSeek R1 side by side in one local attribution table with unpriced-model detection.',
  },
];

export const SDK_GUIDES: SdkGuideTab[] = [
  {
    id: 'openai',
    label: 'OpenAI SDK',
    baseUrl: 'http://127.0.0.1:8080/v1/openai',
    envSnippet: 'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openai"',
    codeLang: 'TypeScript (openai)',
    codeSnippet: `import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY, // stays in memory only
  baseURL: 'http://127.0.0.1:8080/v1/openai',
  defaultHeaders: {
    'X-Fusebox-Project': 'customer-support-bot',
    'X-Fusebox-User': 'user-123',
  },
});

const stream = await client.chat.completions.create({
  model: 'gpt-4o-mini',
  stream: true, // fusebox auto-injects include_usage: true
  messages: [{ role: 'user', content: 'Summarize order #4821' }],
});`,
    notes:
      'Works transparently with Node, Python, Go, and curl. Collapses duplicate /v1/v1 prefixes automatically.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic SDK',
    baseUrl: 'http://127.0.0.1:8080/v1/anthropic',
    envSnippet: 'export ANTHROPIC_BASE_URL="http://127.0.0.1:8080/v1/anthropic"',
    codeLang: 'TypeScript (@anthropic-ai/sdk)',
    codeSnippet: `import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: 'http://127.0.0.1:8080/v1/anthropic',
  defaultHeaders: {
    'X-Fusebox-Project': 'code-review-agent',
  },
});

const msg = await anthropic.messages.create({
  model: 'claude-sonnet-4-20250514',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'Audit this SQL migration.' }],
});`,
    notes:
      'Official Anthropic SDK appends /v1/messages automatically; fusebox routes both /v1/anthropic/v1/messages and /v1/anthropic/messages.',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    baseUrl: 'http://127.0.0.1:8080/v1/gemini',
    envSnippet: 'export GOOGLE_GEMINI_BASE_URL="http://127.0.0.1:8080/v1/gemini"',
    codeLang: 'Shell / REST & SSE',
    codeSnippet: `curl -N "http://127.0.0.1:8080/v1/gemini/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=$GEMINI_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "X-Fusebox-Project: doc-extractor" \\
  -d '{
    "contents": [{
      "role": "user",
      "parts": [{"text": "Extract invoice line items as JSON."}]
    }]
  }'`,
    notes:
      'Supports both x-goog-api-key header and ?key= query parameter (automatically scrubbed before writing endpoint paths to SQLite).',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'http://127.0.0.1:8080/v1/openrouter',
    envSnippet: 'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openrouter"',
    codeLang: 'Python (openai SDK -> OpenRouter)',
    codeSnippet: `from openai import OpenAI
import os

client = OpenAI(
    api_key=os.environ["OPENROUTER_API_KEY"],
    base_url="http://127.0.0.1:8080/v1/openrouter",
    default_headers={"X-Fusebox-Project": "multi-model-router"},
)

res = client.chat.completions.create(
    model="deepseek/deepseek-r1",
    messages=[{"role": "user", "content": "Verify invariant #3"}],
)`,
    notes:
      'Handles vendor/model slugs, :free suffixes ($0.00 known cost), and custom pricing overrides in fusebox.yaml.',
  },
];

export const FULL_YAML_CONFIG = `# fusebox.yaml — generated via ./fusebox init
server:
  host: "127.0.0.1"              # non-loopback requires FUSEBOX_ADMIN_TOKEN
  port: 8080
  data_dir: ".fusebox"           # stores fusebox.db (WAL) + admin.token (0600)
  dashboard_enabled: true        # embedded console at http://127.0.0.1:8080/ui/
  fail_mode: "fail_open"         # fail_open | fail_closed
  max_body_bytes: 10485760       # 10 MiB HTTP body guard
  upstream_timeout_seconds: 300

budget:
  daily_limit_usd: 5.00
  soft_warning_percent: 80       # triggers deduplicated webhook alert
  mode: "hard_block"             # hard_block | alert_only
  projects:
    customer-support-bot: 2.50
    code-review-agent: 1.50
  users: {}
  models:
    o1: 2.00

firewall:
  loop_detection:
    enabled: true
    max_identical_requests: 5    # allow 1..5, trip HTTP 429 on #6
    window_seconds: 10
    cooldown_seconds: 60
  max_input_tokens: 32000
  inject_stream_usage: true

alerts:
  webhook_url: ""                # Slack, Discord, Telegram, or generic HTTP
  cooldown_seconds: 60

privacy:
  redact_prompts: true           # stores 16-char SHA-256 fingerprint only
  store_api_keys: false          # enforced false by security validator

pricing:
  my-finetuned-model:
    input_per_1m: 2.00
    cached_input_per_1m: 0.50
    output_per_1m: 8.00`;

export const CLI_COMMANDS: CliCommandSpec[] = [
  {
    command: './fusebox init',
    summary: 'Generate a clean starter fusebox.yaml with safe defaults in your current directory.',
    sampleOutput: `created fusebox.yaml`,
  },
  {
    command: './fusebox start',
    summary: 'Start the reverse proxy, hydrate today’s spend from SQLite WAL, and serve /ui/.',
    sampleOutput: `fusebox v0.1.0 — LLM Cost & Runaway Loop Firewall
  Proxy Base   : http://127.0.0.1:8080/v1/{openai|anthropic|gemini|openrouter}
  Dashboard UI : http://127.0.0.1:8080/ui/
  Daily Cap    : $5.00 (hard_block) | Max Input: 32000 tokens | Loop Guard: true (5 req / 10s)`,
  },
  {
    command: './fusebox status',
    summary: 'Inspect live circuit state, daily USD consumption, token totals, and active loop cooldowns.',
    sampleOutput: `Circuit State : ARMED
Day (2026-12-27) : $0.4821 / $5.00 (9.6%) [hard_block]
Requests      : 42 total | 3 blocked (429) | 58410 in / 19204 out tokens
Cooldowns     : 0 active`,
  },
  {
    command: './fusebox kill',
    summary: 'Trip the emergency manual kill switch immediately via authenticated local admin API.',
    sampleOutput: `KILL SWITCH ENGAGED — all outbound LLM requests are now blocked.`,
  },
  {
    command: './fusebox resume',
    summary: 'Release the manual kill switch and re-arm normal firewall evaluation.',
    sampleOutput: `CIRCUIT RE-ARMED — outbound LLM traffic resumed.`,
  },
  {
    command: './fusebox reset',
    summary: 'Clear today’s SQLite request ledger, in-memory spend counters, and active loop cooldowns.',
    sampleOutput: `DAILY LEDGER & COOLDOWNS RESET for today.`,
  },
];

export const CAPABILITY_TICKER: string[] = [
  'Pre-flight cost reservation.',
  'SSE stream_options injection.',
  'SHA-256 prompt hashing.',
  'Gemini ?key= URL scrubbing.',
  'Per-project & per-user hard caps.',
  'Localhost CSRF & DNS-rebinding defense.',
  'Deduplicated Slack, Discord & Telegram alerts.',
  'Zero-CGO single 12 MB binary.',
];

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: 'Product',
    links: [
      { label: 'Live Simulator', href: '#hero' },
      { label: 'Performance Benchmarks', href: '#philosophy' },
      { label: 'Firewall Inspector', href: '#firewall' },
      { label: 'Local Console (:8080)', href: 'http://127.0.0.1:8080/ui/', external: true },
    ],
  },
  {
    heading: 'Providers',
    links: [
      { label: 'OpenAI (/v1/openai)', href: '#guide' },
      { label: 'Anthropic (/v1/anthropic)', href: '#guide' },
      { label: 'Google Gemini (/v1/gemini)', href: '#guide' },
      { label: 'OpenRouter (/v1/openrouter)', href: '#guide' },
    ],
  },
  {
    heading: 'Developer Guide',
    links: [
      { label: '1. Quick Start & Build', href: '#guide' },
      { label: '2. SDK Drop-In Setup', href: '#guide' },
      { label: '3. fusebox.yaml Reference', href: '#yaml-config' },
      { label: '4. CLI & Emergency Controls', href: '#cli-reference' },
    ],
  },
  {
    heading: 'Architecture & Security',
    links: [
      { label: 'Pre-Flight Cost Holds', href: '#firewall' },
      { label: 'Zero-Leak Key Policy', href: '#modules' },
      { label: 'CSRF & Rebinding Guard', href: '#architecture' },
      { label: 'SQLite WAL Storage', href: '#architecture' },
    ],
  },
  {
    heading: 'Open Source',
    links: [
      { label: 'GitHub Repository', href: 'https://github.com/Muhfaizr21/fusebox', external: true },
      { label: 'Technical Spec (SPEC.md)', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/SPEC.md', external: true },
      { label: 'PRD Document', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/prd.md', external: true },
      { label: 'MIT License', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/LICENSE', external: true },
    ],
  },
];
