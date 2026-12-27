export type Lang = 'en' | 'id';

export interface NavLinkItem {
  label: string;
  href: string;
  isNew?: boolean;
}

export interface TranslationBundle {
  metaTitle: string;
  nav: {
    links: NavLinkItem[];
    newTag: string;
    console: string;
    openConsole: string;
    install: string;
    langAria: string;
  };
  hero: {
    titleLine1: string;
    titleLine2: string;
    subtitle: string;
    primaryCta: string;
    secondaryTrigger: string;
    secondaryCopied: string;
    announcementTitle: string;
    announcementSub: string;
  };
  keyboard: {
    heading: string;
    subheading: string;
    cta: string;
    keys: {
      fastTitle: string;
      fastSub: string;
      dropInTitle: string;
      dropInSub: string;
      privateTitle: string;
      privateSub: string;
      solidTitle: string;
      solidSub: string;
    };
  };
  reel: {
    heading: string;
    subheading: string;
    tabs: {
      all: string;
      providers: string;
      firewall: string;
      sdk: string;
      ops: string;
    };
    copySnippetTitle: string;
    exploreLink: string;
    cards: Record<string, { title: string; description: string }>;
  };
  firewallBento: {
    heading: string;
    subheading: string;
    sidebarIngress: string;
    sidebarLedger: string;
    sidebarScenarios: string;
    bubblePrefix: string;
    bubbleMid: string;
    bubbleSuffix: string;
    composerRight: string;
    card1Title: string;
    card1Desc: string;
    card2Hint: string;
    card2Title: string;
    card2Desc: string;
    card3ProxyTag: string;
    card3Title: string;
    card3Desc: string;
    learnMoreLink: string;
    scenarios: Record<
      string,
      {
        label: string;
        verdictLabel: string;
        payloadTitle: string;
        steps: Array<{ stage: string; detail: string }>;
      }
    >;
  };
  engineers: {
    heading: string;
    subheading: string;
    primaryGuardLabel: string;
    activePolicyLabel: string;
    profiles: Array<{
      id: string;
      name: string;
      handle: string;
      role: string;
      primaryGuard: string;
      primaryGuardNote: string;
      codeTag: string;
      activePolicy: string;
      activePolicyNote: string;
      quoteLead: string;
      quoteHighlight: string;
      quoteTail: string;
    }>;
  };
  automation: {
    heading: string;
    subheading: string;
    policyTitle: string;
    policyDescLead: string;
    policyDescTail: string;
    copyYaml: string;
    copiedYaml: string;
    cliHeader: string;
    copiedTag: string;
    copyAction: string;
    consoleAction: string;
    cliTitle: string;
    cliDesc: string;
    cliSubcommands: Array<{ cmd: string; sub: string; tag: string }>;
    killTitle: string;
    killDescLead: string;
    killDescTail: string;
  };
  guide: {
    wallHeading: string;
    nextStep: string;
    copy: string;
    copied: string;
    chapters: Array<{
      id: string;
      wallPhrase: string;
      badgeTitle: string;
      subtitle: string;
      windowTitle: string;
      heading: string;
      intro: string;
      sectionLabel: string;
      tasks: string[];
      footerMeta: string;
    }>;
  };
  community: {
    heading: string;
    subheading: string;
    githubDesc: string;
    githubCta: string;
    consoleTitle: string;
    consoleDesc: string;
    consoleCta: string;
    playbooksSub: string;
    specCta: string;
    playbooks: Array<{ step: string; title: string }>;
  };
  blueprint: {
    title: string;
    desc: string;
    readSpec: string;
    cardCgoTitle: string;
    cardCgoDesc: string;
    cardUiTitle: string;
    cardUiDesc: string;
    cardWalTitle: string;
    cardWalDesc: string;
    cardExtTitle: string;
    cardExtDesc: string;
    getStarted: string;
  };
  footer: {
    ctaHeading: string;
    ctaSub: string;
    ctaButton: string;
    ctaMeta: string;
    copyInstall: string;
    copiedInstall: string;
    openConsole: string;
    quickEnvTitle: string;
    quickEnvDesc: string;
    copy: string;
    copied: string;
    groups: Array<{
      head: string;
      links: Array<{ label: string; href: string; external?: boolean }>;
    }>;
  };
}

const en: TranslationBundle = {
  metaTitle: 'fusebox — Your circuit breaker for every LLM',
  nav: {
    links: [
      { label: 'Guardrails', href: '#guardrails' },
      { label: 'Benchmarks', href: '#benchmarks' },
      { label: 'Firewall', href: '#firewall', isNew: true },
      { label: 'SDKs', href: '#guide-handbook' },
      { label: 'Teams', href: '#engineers' },
      { label: 'YAML Policy', href: '#automation' },
      { label: 'Guide', href: '#guide-handbook' },
      { label: 'Architecture', href: '#blueprint' },
    ],
    newTag: 'New',
    console: 'Console',
    openConsole: 'Open Console (:8080)',
    install: 'Install',
    langAria: 'Switch language',
  },
  hero: {
    titleLine1: 'Your circuit breaker',
    titleLine2: 'for every LLM.',
    subtitle:
      'A collection of real-time cost & loop guardrails all within a local reverse proxy. Fast, zero-leak and drop-in.',
    primaryCta: 'Install for Mac & Linux',
    secondaryTrigger: 'Install via make build',
    secondaryCopied: 'Copied: git clone && make build',
    announcementTitle: 'Announcing fusebox Firewall',
    announcementSub: 'Put your LLM guardrails to work.',
  },
  keyboard: {
    heading: 'It’s not about reading billing alerts.',
    subheading: 'It’s about knowing a bug can never drain your card.',
    cta: 'Quick Start',
    keys: {
      fastTitle: 'Fast.',
      fastSub: '0.13ms firewall eval.',
      dropInTitle: 'Drop-in.',
      dropInSub: 'One BASE_URL line.',
      privateTitle: 'Private.',
      privateSub: 'Zero keys on disk.',
      solidTitle: 'Solid.',
      solidSub: '12MB single binary.',
    },
  },
  reel: {
    heading: 'There’s a guardrail for that.',
    subheading: 'Protect your favorite LLM SDKs without rewriting application logic.',
    tabs: {
      all: 'All Modules',
      providers: 'Providers',
      firewall: 'Firewall',
      sdk: 'SDK & Storage',
      ops: 'CLI & Security',
    },
    copySnippetTitle: 'Copy configuration snippet',
    exploreLink: 'Explore full SDK & YAML handbook',
    cards: {
      'openai-proxy': {
        title: 'OpenAI Proxy',
        description:
          'Transparent SSE & JSON forwarding for Chat Completions, Responses, and Embeddings with automatic include_usage injection.',
      },
      'anthropic-proxy': {
        title: 'Anthropic Proxy',
        description:
          'Normalizes /v1/messages SDK paths and reconciles message_start cache reads with message_delta output tokens.',
      },
      'gemini-proxy': {
        title: 'Google Gemini',
        description:
          'Streams streamGenerateContent?alt=sse, accounts thoughtsTokenCount accurately, and scrubs ?key= secrets from logs.',
      },
      'openrouter-proxy': {
        title: 'OpenRouter',
        description:
          'Routes multi-vendor model slugs (deepseek/*, meta-llama/*), prices :free tiers at $0.00, and flags unpriced custom models.',
      },
      'loop-breaker': {
        title: 'Loop Breaker',
        description:
          'Detects identical canonical SHA-256 prompt bursts inside a sliding window and short-circuits with HTTP 429 + cooldown.',
      },
      'budget-reserve': {
        title: 'Pre-Flight Reserve',
        description:
          'Holds estimated input USD in RAM while concurrent worker goroutines execute so bursts never overshoot daily caps.',
      },
      'payload-guard': {
        title: 'Payload Token Guard',
        description:
          'Caps raw HTTP body bytes (10 MiB) and estimates UTF-8 & CJK tokens in <1ms to block accidental context dumps.',
      },
      'sdk-attribution': {
        title: 'Project Attribution',
        description:
          'Segment spend by feature, client, or end-user with two optional headers that fusebox strips before forwarding upstream.',
      },
      'zero-leak-db': {
        title: 'Zero-Leak SQLite WAL',
        description:
          'Pure-Go SQLite ledger stores SHA-256 prompt fingerprints and token costs while keeping credentials strictly in RAM.',
      },
      'kill-switch-cli': {
        title: 'Emergency Kill Switch',
        description:
          'Suspend all outbound LLM calls in one click from /ui/ or via `fusebox kill` backed by persistent SQLite state.',
      },
      'webhook-alerts': {
        title: 'Slack & Discord Alerts',
        description:
          'Deduplicated webhook notifications on 80% soft budget warnings or hard blocks, hardened against private-IP SSRF.',
      },
      'localhost-csrf': {
        title: 'Localhost CSRF Shield',
        description:
          'Validates Host, Origin, Sec-Fetch-Site, and constant-time X-Fusebox-Token so browser tabs cannot disarm your firewall.',
      },
    },
  },
  firewallBento: {
    heading: 'Meet your real-time cost firewall',
    subheading:
      'fusebox sits inline with the SDKs you already rely on to stop runaway loops and enforce hard caps.',
    sidebarIngress: 'Proxy Ingress',
    sidebarLedger: 'Daily Ledger ($5.00)',
    sidebarScenarios: 'Live Wire Scenarios',
    bubblePrefix: 'Intercept',
    bubbleMid: 'traffic through',
    bubbleSuffix: 'and enforce firewall policy.',
    composerRight: 'sub-1ms RAM check',
    card1Title: 'Inline Firewall Engine',
    card1Desc:
      'Evaluates kill switch, payload tokens, sliding-window prompt hashes, and pre-flight USD holds before forwarding upstream.',
    card2Hint: 'Proxy',
    card2Title: 'One-Line SDK Routing',
    card2Desc:
      'Drop-in BASE_URL replacement for official OpenAI, Anthropic, Gemini, and OpenRouter SDKs with zero wrapper code.',
    card3ProxyTag: 'fusebox :8080 · 0.13 ms check',
    card3Title: 'Unified Cost Ledger',
    card3Desc:
      'Connect every provider into one local SQLite WAL ledger with built-in rates for 33+ models and custom YAML overrides.',
    learnMoreLink: 'Read the complete fusebox setup guide',
    scenarios: {
      'loop-trip': {
        label: 'Recursive agent tool-call loop',
        verdictLabel: 'BLOCKED · HTTP 429',
        payloadTitle: 'Downstream SDK Error Envelope',
        steps: [
          { stage: '1. Request Ingress', detail: 'POST /v1/anthropic/v1/messages · X-Fusebox-Project: code-reviewer' },
          { stage: '2. Canonical Hash', detail: 'SHA-256(anthropic | claude-sonnet-4 | system+messages+tools) -> #9c41f08b2a1e44d1' },
          { stage: '3. Sliding Window Check', detail: '6th identical fingerprint inside 10s window (limit: 5). Cooldown armed for 60s.' },
          { stage: '4. Upstream Short-Circuit', detail: 'Returned Anthropic rate_limit_error JSON + Retry-After: 60. Upstream cost: $0.00.' },
        ],
      },
      'concurrent-burst': {
        label: 'Concurrent 30-worker burst near $5 cap',
        verdictLabel: 'RESERVED · NO OVERSHOOT',
        payloadTitle: 'Budget Status Telemetry (/api/admin/overview)',
        steps: [
          { stage: '1. Ledger State', detail: 'Daily cap: $5.00 · Committed spend: $4.9550 · Remaining budget: $0.0450' },
          { stage: '2. Pre-Flight Reserve', detail: 'Workers #1-#3 reserve $0.0150 each ($0.0450 in_flight_reserve_usd held in RAM).' },
          { stage: '3. Workers #4-#30 Halted', detail: 'Projected spend ($4.955 + $0.045 + $0.015 = $5.015) > $5.00 -> instant HTTP 429.' },
          { stage: '4. Post-Response Commit', detail: 'Reservation released atomically on stream completion; exact usage queued to SQLite WAL.' },
        ],
      },
      'openai-stream-inject': {
        label: 'OpenAI stream without include_usage',
        verdictLabel: 'ALLOWED · EXACT USAGE',
        payloadTitle: 'Recorded SQLite WAL Ledger Entry',
        steps: [
          { stage: '1. Body Inspection', detail: 'Detected "stream": true on /chat/completions with missing stream_options.' },
          { stage: '2. In-Memory Mutation', detail: 'Injected "stream_options":{"include_usage":true} before forwarding to api.openai.com.' },
          { stage: '3. Zero-Lag SSE Flush', detail: 'Chunks piped directly to http.Flusher while 256 KiB bounded line tap watches final frame.' },
          { stage: '4. Exact Accounting', detail: 'Extracted prompt_tokens, cached_tokens, completion_tokens -> usage_source: "exact".' },
        ],
      },
      'gemini-key-scrub': {
        label: 'Gemini ?key= secret query scrubbing',
        verdictLabel: 'ALLOWED · KEY SCRUBBED',
        payloadTitle: 'Sanitized Database Record (Zero Secret Leak)',
        steps: [
          { stage: '1. Incoming URL', detail: '/v1/gemini/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=AIzaSy...' },
          { stage: '2. Endpoint Sanitizer', detail: 'Stripped sensitive query param "key" from telemetry path; retained "?alt=sse".' },
          { stage: '3. Memory-Only Forward', detail: 'Upstream Google endpoint receives original key in transient memory; zero bytes written to disk.' },
          { stage: '4. Thinking Token Billing', detail: 'Added thoughtsTokenCount + candidatesTokenCount for accurate Gemini 2.5 output billing.' },
        ],
      },
      'soft-warning-webhook': {
        label: '80% soft-cap Slack / Discord webhook',
        verdictLabel: 'WARNING · DEDUPLICATED',
        payloadTitle: 'Outbound Webhook JSON Payload',
        steps: [
          { stage: '1. Threshold Crossing', detail: 'Daily spend crossed $4.0000 (80% of $5.00 daily_limit_usd).' },
          { stage: '2. Cooldown Dedup', detail: 'Marked soft_budget:2026-12-27:global as notified so subsequent calls do not spam chat.' },
          { stage: '3. SSRF Dial Check', detail: 'Resolved webhook DNS and verified target IP is outside loopback, link-local, and RFC1918 ranges.' },
          { stage: '4. Async Webhook POST', detail: 'Delivered unified JSON payload (compatible with Slack text, Discord content, Telegram chat_id).' },
        ],
      },
    },
  },
  engineers: {
    heading: 'Built for engineers like you.',
    subheading: 'Used across local agent sandboxes, agencies, and CI workloads.',
    primaryGuardLabel: 'Primary Guard:',
    activePolicyLabel: 'Active Policy:',
    profiles: [
      {
        id: 'agent-lab',
        name: 'Agent Sandbox',
        handle: '@agent-dev',
        role: 'Multi-Step Tool-Call Agents',
        primaryGuard: 'Loop Breaker',
        primaryGuardNote: 'Halts stuck tool retries on the 6th identical hash inside',
        codeTag: '10s',
        activePolicy: 'Daily Cap $2.00',
        activePolicyNote: 'Isolates experimental LangGraph & CrewAI loops from production keys.',
        quoteLead: 'One bad recursive tool prompt used to burn $60 before we noticed — now fusebox ',
        quoteHighlight: 'trips HTTP 429 on request #6 in 0.09 milliseconds',
        quoteTail: ' without touching upstream.',
      },
      {
        id: 'agency-finops',
        name: 'Agency FinOps',
        handle: '@client-ops',
        role: 'Multi-Client AI Studio',
        primaryGuard: 'Project Caps',
        primaryGuardNote: 'Segments client budgets on one shared API key via',
        codeTag: 'X-Fusebox-Project',
        activePolicy: 'Per-Project YAML',
        activePolicyNote: 'Assigns independent $2.50, $5.00, or $10.00 daily caps per workload.',
        quoteLead: 'Routing client staging environments through fusebox gives us ',
        quoteHighlight: 'hard per-project circuit breakers and exact model attribution',
        quoteTail: ' with zero SaaS proxy fees.',
      },
      {
        id: 'indie-saas',
        name: 'Indie SaaS',
        handle: '@solo-founder',
        role: 'Freemium Product Guard',
        primaryGuard: 'Payload & User Cap',
        primaryGuardNote: 'Blocks oversized prompts exceeding',
        codeTag: '32000 tok',
        activePolicy: 'X-Fusebox-User',
        activePolicyNote: 'Prevents a single free-tier user from draining monthly OpenAI credits.',
        quoteLead: 'Pointing OPENAI_BASE_URL at localhost:8080 turned our backend into ',
        quoteHighlight: 'a predictable cost-capped service with Slack alerts at 80%',
        quoteTail: ' in under three minutes.',
      },
      {
        id: 'ci-eval',
        name: 'CI Eval Runner',
        handle: '@ci-matrix',
        role: 'Automated Nightly Evals',
        primaryGuard: 'Pre-Flight Reserve',
        primaryGuardNote: 'Holds estimated input USD across 30 parallel workers in',
        codeTag: 'hard_block',
        activePolicy: 'fail_closed Mode',
        activePolicyNote: 'Stops runaway test matrix explosions immediately if ledger caps trip.',
        quoteLead: 'Pre-flight reservation ensures 40 concurrent CI workers ',
        quoteHighlight: 'never race past a $3.50 evaluation budget',
        quoteTail: ' during pull-request benchmarks.',
      },
      {
        id: 'secops-local',
        name: 'Zero-Trust Dev',
        handle: '@secops-local',
        role: 'Privacy-Sensitive Codebases',
        primaryGuard: 'Zero Key Storage',
        primaryGuardNote: 'Scrubs Authorization headers, ?key= params, and enforces',
        codeTag: 'redact_prompts',
        activePolicy: '127.0.0.1 Shield',
        activePolicyNote: 'Blocks cross-origin CSRF and DNS-rebinding attacks against local admin.',
        quoteLead: 'Every API key stays strictly in transient RAM while SQLite WAL records ',
        quoteHighlight: 'only 16-char SHA-256 prompt fingerprints and exact token burn',
        quoteTail: ' on our own disk.',
      },
      {
        id: 'router-bench',
        name: 'Model Shootout',
        handle: '@openrouter-lab',
        role: 'Multi-Vendor Benchmarking',
        primaryGuard: '33+ Priced Models',
        primaryGuardNote: 'Tracks cached input, Gemini thinking tokens, and OpenRouter',
        codeTag: ':free',
        activePolicy: 'Custom YAML Rates',
        activePolicyNote: 'Flags unknown fine-tunes explicitly as UNPRICED instead of silent $0.',
        quoteLead: 'Comparing GPT-4.1, Claude Sonnet 4, Gemini 2.5, and DeepSeek R1 ',
        quoteHighlight: 'inside one local dark-mode ledger',
        quoteTail: ' makes model cost trade-offs obvious.',
      },
    ],
  },
  automation: {
    heading: 'Zero boilerplate setup.',
    subheading: 'Configure your guardrails once in YAML and control them from CLI or browser.',
    policyTitle: 'Declarative Policy',
    policyDescLead:
      'Tired of scattered rate-limit middleware? Define global, per-project, per-user, and per-model USD caps in a single',
    policyDescTail: 'file validated with strict known-field checking.',
    copyYaml: 'Copy Full YAML',
    copiedYaml: 'Copied Full YAML',
    cliHeader: 'Subcommands',
    copiedTag: 'Copied',
    copyAction: 'Copy',
    consoleAction: 'Console',
    cliTitle: 'CLI Subcommands',
    cliDesc:
      'Check live spend, reset daily counters, or trip the circuit breaker straight from your terminal over authenticated loopback.',
    cliSubcommands: [
      { cmd: './fusebox start', sub: '127.0.0.1:8080 · WAL + /ui/', tag: 'Daemon' },
      { cmd: './fusebox status', sub: 'Inspect circuit & daily USD', tag: 'Telemetry' },
      { cmd: './fusebox kill', sub: 'Block all outbound LLM calls', tag: 'Emergency' },
      { cmd: './fusebox reset', sub: 'Clear today ledger & cooldowns', tag: 'Reset' },
    ],
    killTitle: 'Emergency Kill Switch',
    killDescLead:
      'Cut all outbound LLM requests across every provider instantaneously. State persists in SQLite across daemon restarts until you run',
    killDescTail: '.',
  },
  guide: {
    wallHeading: 'End-to-end fusebox handbook: ',
    nextStep: 'Next step',
    copy: 'Copy',
    copied: 'Copied',
    chapters: [
      {
        id: 'build-boot',
        wallPhrase: 'Compile one single binary',
        badgeTitle: 'Step 01 · Build & Boot',
        subtitle:
          'Compile embedded React console + pure-Go SQLite proxy into a single 12 MB executable.',
        windowTitle: '01 — Quick Start',
        heading: 'Build & Boot Daemon',
        intro: 'Zero Docker, Redis, or CGO setup required. Run three commands to launch proxy + UI:',
        sectionLabel: 'Setup Checklist',
        tasks: [
          'Clone Muhfaizr21/fusebox & run make build',
          'Generate starter fusebox.yaml with ./fusebox init',
          'Start proxy on 127.0.0.1:8080 via ./fusebox start',
          'Open http://127.0.0.1:8080/ui/ in browser',
        ],
        footerMeta: 'Step 1 of 7 · < 2 min setup',
      },
      {
        id: 'openai-route',
        wallPhrase: 'Route OpenAI & SSE streams',
        badgeTitle: 'Step 02 · OpenAI SDK',
        subtitle: 'Drop-in OPENAI_BASE_URL with automatic stream_options.include_usage injection.',
        windowTitle: '02 — OpenAI Integration',
        heading: 'OpenAI Drop-In Proxy',
        intro: 'Point OPENAI_BASE_URL to /v1/openai. Your OPENAI_API_KEY stays strictly in memory:',
        sectionLabel: 'Capabilities Verified',
        tasks: [
          'Chat Completions, Responses API & Embeddings',
          'Auto-injects include_usage: true on SSE streams',
          'Optional X-Fusebox-Project & X-Fusebox-User headers',
        ],
        footerMeta: 'Step 2 of 7 · /v1/openai',
      },
      {
        id: 'anthropic-route',
        wallPhrase: 'Route Anthropic Claude SDKs',
        badgeTitle: 'Step 03 · Anthropic SDK',
        subtitle:
          'Normalizes /v1/messages paths and tracks prompt cache creation & cache read tokens.',
        windowTitle: '03 — Anthropic Integration',
        heading: 'Anthropic Claude Proxy',
        intro: 'Official Anthropic SDKs append /v1/messages automatically — fusebox handles both forms:',
        sectionLabel: 'Token Accounting',
        tasks: [
          'Parses message_start + message_delta SSE frames',
          'Discounts cache_read_input_tokens accurately',
          'Returns native Anthropic rate_limit_error on 429',
        ],
        footerMeta: 'Step 3 of 7 · /v1/anthropic',
      },
      {
        id: 'gemini-openrouter',
        wallPhrase: 'Scrub Gemini keys & OpenRouter',
        badgeTitle: 'Step 04 · Gemini & OpenRouter',
        subtitle:
          'Strips ?key= secrets from stored URLs and supports OpenRouter :free & multi-vendor slugs.',
        windowTitle: '04 — Gemini & OpenRouter',
        heading: 'Gemini & OpenRouter',
        intro: 'Forward Gemini REST/SSE and OpenRouter calls with full secret query parameter scrubbing:',
        sectionLabel: 'Security & Billing',
        tasks: [
          'Scrubs ?key=AIza... before writing SQLite endpoint',
          'Counts Gemini thoughtsTokenCount in output cost',
          'Recognizes OpenRouter *:free models at $0.00',
        ],
        footerMeta: 'Step 4 of 7 · /v1/gemini & /v1/openrouter',
      },
      {
        id: 'yaml-policy',
        wallPhrase: 'Enforce per-project YAML caps',
        badgeTitle: 'Step 05 · fusebox.yaml Policy',
        subtitle:
          'Set daily USD caps globally or per project/user/model alongside loop cooldown thresholds.',
        windowTitle: '05 — Firewall Policy',
        heading: 'Granular Budget & Loop Rules',
        intro: 'Customize daily caps, soft warning thresholds, and custom model rates in fusebox.yaml:',
        sectionLabel: 'Guardrail Rules',
        tasks: [
          'mode: "hard_block" or "alert_only"',
          'max_identical_requests: 5 within 10s -> 60s cooldown',
          'Custom pricing overrides for fine-tuned models',
        ],
        footerMeta: 'Step 5 of 7 · fusebox.yaml',
      },
      {
        id: 'cli-webhooks',
        wallPhrase: 'Operate CLI & Slack webhooks',
        badgeTitle: 'Step 06 · CLI & Webhook Alerts',
        subtitle:
          'Control the circuit from terminal and send deduplicated alerts to Slack, Discord, or Telegram.',
        windowTitle: '06 — Operations & Alerts',
        heading: 'CLI & Outbound Alerts',
        intro: 'Manage live incidents from terminal and receive deduplicated chat alerts on 80% burn or 429:',
        sectionLabel: 'Incident Commands',
        tasks: [
          './fusebox status — view spend & active cooldowns',
          './fusebox kill / resume — toggle emergency stop',
          'SSRF-safe webhook_url for Slack, Discord & Telegram',
        ],
        footerMeta: 'Step 6 of 7 · CLI & Webhooks',
      },
      {
        id: 'prod-hardening',
        wallPhrase: 'Harden remote & CI deployments',
        badgeTitle: 'Step 07 · Security Hardening',
        subtitle:
          'Enforce FUSEBOX_ADMIN_TOKEN on non-loopback hosts and choose fail_open vs fail_closed.',
        windowTitle: '07 — Security & Production',
        heading: 'Production Hardening',
        intro: 'Non-loopback binds refuse to boot without an explicit admin token by security invariant:',
        sectionLabel: 'Hardening Invariants',
        tasks: [
          'Set FUSEBOX_ADMIN_TOKEN when binding 0.0.0.0',
          'Choose fail_closed for strict CI budget enforcement',
          'store_api_keys: true is permanently forbidden',
        ],
        footerMeta: 'Step 7 of 7 · Security Spec',
      },
    ],
  },
  community: {
    heading: 'Stay in the loop.',
    subheading: 'Inspect live proxy telemetry locally or contribute to the open-source firewall.',
    githubDesc:
      'Audit the Go reverse proxy, pure-Go SQLite WAL writer, race-detector test suite, and SPEC.md protocol documentation.',
    githubCta: 'Explore repository',
    consoleTitle: 'Local Console',
    consoleDesc:
      'Monitor 24-hour spend histograms, model & project attribution, active loop cooldowns, and engage the emergency kill switch.',
    consoleCta: 'Launch /ui/',
    playbooksSub: 'Read the complete technical specification for schema details and security proofs.',
    specCta: 'Open SPEC.md on GitHub',
    playbooks: [
      { step: 'PLAYBOOK 01', title: 'Compile CGO-Free Single Binary in 15 Seconds' },
      { step: 'PLAYBOOK 02', title: 'Auto-Inject include_usage on OpenAI SSE Streams' },
      { step: 'PLAYBOOK 03', title: 'Anthropic Cache Creation & Cache Read Accounting' },
      { step: 'PLAYBOOK 04', title: 'Scrubbing Gemini ?key= Secrets from Disk Logs' },
      { step: 'PLAYBOOK 05', title: 'Stopping Stuck Recursive Agent Tool Calls (HTTP 429)' },
      { step: 'PLAYBOOK 06', title: 'Eliminating Parallel Burst Races with Pre-Flight Holds' },
    ],
  },
  blueprint: {
    title: 'Build on clean architecture.',
    desc: 'fusebox separates YAML config validation, provider SSE adapters, atomic firewall state, and SQLite WAL persistence into testable Go packages.',
    readSpec: 'Read SPEC.md',
    cardCgoTitle: 'CGO-free binary',
    cardCgoDesc:
      'Compile once into a standalone 12 MB executable that runs cleanly across macOS, Linux, and Windows with zero system dependencies.',
    cardUiTitle: 'Embedded UI',
    cardUiDesc:
      'The dark-mode circuit-breaker console ships inside the Go binary via go:embed with automatic loopback CSRF token injection.',
    cardWalTitle: 'SQLite WAL queue',
    cardWalDesc:
      'Async batched writer transactions paired with a concurrent reader pool guarantee sub-millisecond proxy latency and graceful SIGTERM drain.',
    cardExtTitle: 'Extensible adapters',
    cardExtDesc:
      'Clean Go interfaces for provider SSE inspection and ledger storage make adding new LLM vendors or PostgreSQL effortless.',
    getStarted: 'Get started',
  },
  footer: {
    ctaHeading: 'Take the safe way.',
    ctaSub: 'Compile and run fusebox locally for free.',
    ctaButton: 'Clone & Build Binary',
    ctaMeta: 'Go 1.24+ · CGO_ENABLED=0 · macOS, Linux & Windows',
    copyInstall: 'Install via make build',
    copiedInstall: 'Copied make build',
    openConsole: 'Open Console (:8080)',
    quickEnvTitle: 'Drop-in proxy quick env.',
    quickEnvDesc:
      'Route your first SDK call through fusebox in one line. Zero telemetry leaves your machine.',
    copy: 'Copy',
    copied: 'Copied',
    groups: [
      {
        head: 'Product',
        links: [
          { label: 'Guardrail Reel', href: '#guardrails' },
          { label: 'Benchmarks', href: '#benchmarks' },
          { label: 'Firewall Engine', href: '#firewall' },
          { label: 'Engineering Profiles', href: '#engineers' },
          { label: 'Local Console (:8080)', href: 'http://127.0.0.1:8080/ui/', external: true },
          { label: 'Health Probe', href: 'http://127.0.0.1:8080/healthz', external: true },
        ],
      },
      {
        head: 'Core Guardrails',
        links: [
          { label: 'Loop Breaker', href: '#guardrails' },
          { label: 'Pre-Flight Cost Hold', href: '#guardrails' },
          { label: 'Payload Token Cap', href: '#guardrails' },
          { label: 'Manual Kill Switch', href: '#automation' },
          { label: 'Prompt SHA-256 Redaction', href: '#guardrails' },
          { label: 'Query Key Scrubber', href: '#guide-handbook' },
          { label: 'Webhook Deduplicator', href: '#guardrails' },
        ],
      },
      {
        head: 'Supported SDKs',
        links: [
          { label: 'OpenAI (/v1/openai)', href: '#guide-handbook' },
          { label: 'Anthropic (/v1/anthropic)', href: '#guide-handbook' },
          { label: 'Google Gemini (/v1/gemini)', href: '#guide-handbook' },
          { label: 'OpenRouter (/v1/openrouter)', href: '#guide-handbook' },
          { label: 'SSE Stream Tapper', href: '#firewall' },
          { label: '33+ Priced Models', href: '#firewall' },
        ],
      },
      {
        head: 'Developer Guide',
        links: [
          { label: '01 · Build Single Binary', href: '#guide-handbook' },
          { label: '02 · OpenAI Drop-In', href: '#guide-handbook' },
          { label: '03 · Anthropic Claude', href: '#guide-handbook' },
          { label: '04 · Gemini & OpenRouter', href: '#guide-handbook' },
          { label: '05 · fusebox.yaml Policy', href: '#automation' },
          { label: '06 · CLI Subcommands', href: '#automation' },
          { label: '07 · Security Hardening', href: '#guide-handbook' },
        ],
      },
      {
        head: 'Architecture',
        links: [
          { label: 'Technical Spec (SPEC.md)', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/SPEC.md', external: true },
          { label: 'Product PRD (prd.md)', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/prd.md', external: true },
          { label: 'SQLite WAL Queue', href: '#blueprint' },
          { label: 'CSRF & Rebind Shield', href: '#guardrails' },
          { label: 'SSRF Webhook Guard', href: '#guardrails' },
        ],
      },
      {
        head: 'Open Source',
        links: [
          { label: 'GitHub Repository', href: 'https://github.com/Muhfaizr21/fusebox', external: true },
          { label: 'Example Config', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/fusebox.example.yaml', external: true },
          { label: 'Makefile Targets', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/Makefile', external: true },
          { label: 'MIT License', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/LICENSE', external: true },
        ],
      },
    ],
  },
};

const id: TranslationBundle = {
  metaTitle: 'fusebox — Sekring otomatis untuk setiap LLM',
  nav: {
    links: [
      { label: 'Proteksi', href: '#guardrails' },
      { label: 'Benchmark', href: '#benchmarks' },
      { label: 'Firewall', href: '#firewall', isNew: true },
      { label: 'SDK', href: '#guide-handbook' },
      { label: 'Tim', href: '#engineers' },
      { label: 'YAML', href: '#automation' },
      { label: 'Panduan', href: '#guide-handbook' },
      { label: 'Arsitektur', href: '#blueprint' },
    ],
    newTag: 'Baru',
    console: 'Konsol',
    openConsole: 'Buka Konsol (:8080)',
    install: 'Pasang',
    langAria: 'Ganti bahasa',
  },
  hero: {
    titleLine1: 'Sekring otomatis',
    titleLine2: 'untuk setiap LLM.',
    subtitle:
      'Kumpulan proteksi biaya & loop real-time dalam satu reverse proxy lokal. Cepat, tanpa bocor credential, dan tinggal pakai.',
    primaryCta: 'Pasang di Mac & Linux',
    secondaryTrigger: 'Build lewat make build',
    secondaryCopied: 'Disalin: git clone && make build',
    announcementTitle: 'Memperkenalkan fusebox Firewall',
    announcementSub: 'Amankan tagihan & agent LLM kamu sekarang.',
  },
  keyboard: {
    heading: 'Bukan soal baca notifikasi tagihan.',
    subheading: 'Tapi yakin bug loop nggak akan menguras kartu kamu.',
    cta: 'Mulai Cepat',
    keys: {
      fastTitle: 'Cepat.',
      fastSub: 'Evaluasi firewall 0.13ms.',
      dropInTitle: 'Drop-in.',
      dropInSub: 'Cukup ubah 1 BASE_URL.',
      privateTitle: 'Privat.',
      privateSub: 'Nol API key di disk.',
      solidTitle: 'Ringkas.',
      solidSub: '1 binary tunggal 12MB.',
    },
  },
  reel: {
    heading: 'Ada proteksi untuk tiap kebutuhan.',
    subheading: 'Lindungi SDK LLM favorit kamu tanpa bongkar logika aplikasi.',
    tabs: {
      all: 'Semua Modul',
      providers: 'Provider',
      firewall: 'Firewall',
      sdk: 'SDK & Storage',
      ops: 'CLI & Keamanan',
    },
    copySnippetTitle: 'Salin potongan konfigurasi',
    exploreLink: 'Lihat panduan lengkap SDK & YAML',
    cards: {
      'openai-proxy': {
        title: 'Proxy OpenAI',
        description:
          'Forwarding transparan SSE & JSON untuk Chat Completions, Responses, dan Embeddings dengan injeksi include_usage otomatis.',
      },
      'anthropic-proxy': {
        title: 'Proxy Anthropic',
        description:
          'Menormalisasi path SDK /v1/messages dan menghitung akurat token cache_read dari message_start serta output message_delta.',
      },
      'gemini-proxy': {
        title: 'Google Gemini',
        description:
          'Mendukung streamGenerateContent?alt=sse, menghitung thoughtsTokenCount, dan menghapus secret ?key= dari log.',
      },
      'openrouter-proxy': {
        title: 'OpenRouter',
        description:
          'Mendukung slug model multi-vendor (deepseek/*, meta-llama/*), menandai tier :free $0.00, dan mendeteksi model tanpa harga.',
      },
      'loop-breaker': {
        title: 'Pemutus Loop',
        description:
          'Mendeteksi lonjakan hash SHA-256 prompt identik dalam sliding window dan langsung memutus request dengan HTTP 429 + cooldown.',
      },
      'budget-reserve': {
        title: 'Reservasi Pre-Flight',
        description:
          'Menahan estimasi biaya input di RAM saat goroutine berjalan paralel agar burst request tidak pernah melampaui limit harian.',
      },
      'payload-guard': {
        title: 'Batas Token Payload',
        description:
          'Membatasi ukuran body HTTP (10 MiB) dan mengestimasi token UTF-8/CJK dalam <1ms untuk memblokir dump konteks berlebih.',
      },
      'sdk-attribution': {
        title: 'Atribusi Proyek',
        description:
          'Pisahkan biaya per fitur, klien, atau user dengan dua header opsional yang otomatis dihapus sebelum dikirim ke upstream.',
      },
      'zero-leak-db': {
        title: 'SQLite WAL Zero-Leak',
        description:
          'Database SQLite pure-Go menyimpan sidik jari SHA-256 dan biaya token sementara API key tetap hidup di RAM saja.',
      },
      'kill-switch-cli': {
        title: 'Kill Switch Darurat',
        description:
          'Hentikan seluruh traffic keluar LLM dalam satu klik dari /ui/ atau lewat `fusebox kill` yang tersimpan permanen di SQLite.',
      },
      'webhook-alerts': {
        title: 'Notifikasi Slack & Discord',
        description:
          'Webhook terdeduplikasi saat pemakaian capai 80% atau terblokir, dilengkapi proteksi SSRF terhadap IP privat.',
      },
      'localhost-csrf': {
        title: 'Perisai CSRF Localhost',
        description:
          'Memvalidasi Host, Origin, Sec-Fetch-Site, dan token X-Fusebox-Token agar tab browser lain tidak bisa mematikan sekring.',
      },
    },
  },
  firewallBento: {
    heading: 'Kenali firewall biaya real-time kamu',
    subheading:
      'fusebox duduk tepat di jalur SDK yang sudah kamu pakai untuk menghentikan runaway loop dan menegakkan limit keras.',
    sidebarIngress: 'Ingress Proxy',
    sidebarLedger: 'Buku Harian ($5.00)',
    sidebarScenarios: 'Skenario Wire Live',
    bubblePrefix: 'Intersep traffic',
    bubbleMid: 'melalui',
    bubbleSuffix: 'dan terapkan aturan firewall.',
    composerRight: 'cek RAM <1ms',
    card1Title: 'Mesin Firewall Inline',
    card1Desc:
      'Mengevaluasi kill switch, token payload, hash prompt sliding-window, dan hold USD pre-flight sebelum meneruskan ke upstream.',
    card2Hint: 'Proxy',
    card2Title: 'Routing SDK Satu Baris',
    card2Desc:
      'Ganti BASE_URL langsung untuk SDK resmi OpenAI, Anthropic, Gemini, dan OpenRouter tanpa kode wrapper tambahan.',
    card3ProxyTag: 'fusebox :8080 · cek 0.13 ms',
    card3Title: 'Buku Biaya Terpadu',
    card3Desc:
      'Satukan semua provider ke satu ledger SQLite WAL lokal dengan tabel harga bawaan 33+ model dan override YAML.',
    learnMoreLink: 'Baca panduan instalasi fusebox lengkap',
    scenarios: {
      'loop-trip': {
        label: 'Loop rekursif tool-call agent',
        verdictLabel: 'DIBLOKIR · HTTP 429',
        payloadTitle: 'Format Error Asli SDK Downstream',
        steps: [
          { stage: '1. Ingress Request', detail: 'POST /v1/anthropic/v1/messages · X-Fusebox-Project: code-reviewer' },
          { stage: '2. Hash Kanonik', detail: 'SHA-256(anthropic | claude-sonnet-4 | system+messages+tools) -> #9c41f08b2a1e44d1' },
          { stage: '3. Cek Sliding Window', detail: 'Sidik jari identik ke-6 dalam 10 detik (limit: 5). Cooldown aktif 60 detik.' },
          { stage: '4. Putus Sebelum Upstream', detail: 'Kembalikan JSON rate_limit_error Anthropic + Retry-After: 60. Biaya upstream: $0.00.' },
        ],
      },
      'concurrent-burst': {
        label: 'Burst 30 worker paralel dekat limit $5',
        verdictLabel: 'DIRESERVASI · TANPA TEMBUS',
        payloadTitle: 'Telemetri Status Budget (/api/admin/overview)',
        steps: [
          { stage: '1. Status Ledger', detail: 'Limit harian: $5.00 · Terpakai: $4.9550 · Sisa budget: $0.0450' },
          { stage: '2. Reservasi Pre-Flight', detail: 'Worker #1-#3 menahan $0.0150 per request ($0.0450 in_flight_reserve_usd di RAM).' },
          { stage: '3. Worker #4-#30 Dihentikan', detail: 'Proyeksi ($4.955 + $0.045 + $0.015 = $5.015) > $5.00 -> langsung HTTP 429.' },
          { stage: '4. Commit Setelah Respons', detail: 'Reservasi dilepas atomik saat stream selesai; usage akurat ditulis ke SQLite WAL.' },
        ],
      },
      'openai-stream-inject': {
        label: 'Stream OpenAI tanpa include_usage',
        verdictLabel: 'LOLOS · USAGE AKURAT',
        payloadTitle: 'Entri Ledger SQLite WAL',
        steps: [
          { stage: '1. Inspeksi Body', detail: 'Terdeteksi "stream": true pada /chat/completions tanpa stream_options.' },
          { stage: '2. Mutasi di Memori', detail: 'Menyuntikkan "stream_options":{"include_usage":true} sebelum forward ke api.openai.com.' },
          { stage: '3. Flush SSE Tanpa Delay', detail: 'Chunk langsung diteruskan lewat http.Flusher sambil line-tap 256 KiB membaca frame akhir.' },
          { stage: '4. Akuntansi Tepat', detail: 'Ekstrak prompt_tokens, cached_tokens, completion_tokens -> usage_source: "exact".' },
        ],
      },
      'gemini-key-scrub': {
        label: 'Sensor query secret ?key= Gemini',
        verdictLabel: 'LOLOS · KEY DISENSOR',
        payloadTitle: 'Rekam Database Bersih (Nol Bocor Secret)',
        steps: [
          { stage: '1. URL Masuk', detail: '/v1/gemini/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=AIzaSy...' },
          { stage: '2. Pembersih Endpoint', detail: 'Parameter sensitif "key" dihapus dari path telemetri; "?alt=sse" tetap utuh.' },
          { stage: '3. Forward Hanya di RAM', detail: 'Server Google menerima key asli dari memori sementara; nol byte ditulis ke disk.' },
          { stage: '4. Hitung Thinking Token', detail: 'Menambahkan thoughtsTokenCount + candidatesTokenCount untuk biaya Gemini 2.5 akurat.' },
        ],
      },
      'soft-warning-webhook': {
        label: 'Webhook peringatan 80% Slack / Discord',
        verdictLabel: 'PERINGATAN · DEDUP',
        payloadTitle: 'Payload JSON Webhook Keluar',
        steps: [
          { stage: '1. Ambang Terlewati', detail: 'Pengeluaran harian melewati $4.0000 (80% dari daily_limit_usd $5.00).' },
          { stage: '2. Deduplikasi Cooldown', detail: 'Menandai soft_budget:2026-12-27:global agar request berikutnya tidak spam chat.' },
          { stage: '3. Cek Dial SSRF', detail: 'Validasi DNS & IP webhook bukan loopback, link-local, maupun rentang privat RFC1918.' },
          { stage: '4. POST Webhook Asinkron', detail: 'Kirim payload JSON terpadu (kompatibel Slack text, Discord content, Telegram chat_id).' },
        ],
      },
    },
  },
  engineers: {
    heading: 'Dibuat untuk engineer seperti kamu.',
    subheading: 'Dipakai untuk sandbox agent lokal, agensi, hingga pipeline CI.',
    primaryGuardLabel: 'Proteksi Utama:',
    activePolicyLabel: 'Kebijakan Aktif:',
    profiles: [
      {
        id: 'agent-lab',
        name: 'Sandbox Agent',
        handle: '@agent-dev',
        role: 'Agent Tool-Call Multi-Step',
        primaryGuard: 'Pemutus Loop',
        primaryGuardNote: 'Menghentikan retry tool macet pada hash identik ke-6 dalam',
        codeTag: '10s',
        activePolicy: 'Limit Harian $2.00',
        activePolicyNote: 'Memisahkan eksperimen loop LangGraph & CrewAI dari key produksi.',
        quoteLead: 'Satu bug prompt tool rekursif dulu bisa habis $60 tanpa sadar — sekarang fusebox ',
        quoteHighlight: 'memutus HTTP 429 di request ke-6 dalam 0.09 milidetik',
        quoteTail: ' tanpa menyentuh upstream.',
      },
      {
        id: 'agency-finops',
        name: 'Agensi FinOps',
        handle: '@client-ops',
        role: 'Studio AI Multi-Klien',
        primaryGuard: 'Limit per Proyek',
        primaryGuardNote: 'Memisah budget klien di satu API key bersama lewat',
        codeTag: 'X-Fusebox-Project',
        activePolicy: 'YAML per Proyek',
        activePolicyNote: 'Atur cap harian terpisah $2.50, $5.00, atau $10.00 tiap workload.',
        quoteLead: 'Mengarahkan staging klien lewat fusebox memberi kita ',
        quoteHighlight: 'sekring keras per proyek dan atribusi model akurat',
        quoteTail: ' tanpa biaya langganan SaaS proxy.',
      },
      {
        id: 'indie-saas',
        name: 'Indie SaaS',
        handle: '@solo-founder',
        role: 'Proteksi Produk Freemium',
        primaryGuard: 'Limit Payload & User',
        primaryGuardNote: 'Memblokir prompt kebesaran melebihi',
        codeTag: '32000 tok',
        activePolicy: 'X-Fusebox-User',
        activePolicyNote: 'Mencegah satu akun gratisan menguras saldo OpenAI bulanan.',
        quoteLead: 'Mengarahkan OPENAI_BASE_URL ke localhost:8080 mengubah backend jadi ',
        quoteHighlight: 'layanan terukur dengan limit pasti dan alert Slack di 80%',
        quoteTail: ' dalam waktu kurang dari tiga menit.',
      },
      {
        id: 'ci-eval',
        name: 'Runner Eval CI',
        handle: '@ci-matrix',
        role: 'Evaluasi Malam Otomatis',
        primaryGuard: 'Reservasi Pre-Flight',
        primaryGuardNote: 'Menahan estimasi input USD pada 30 worker paralel dalam mode',
        codeTag: 'hard_block',
        activePolicy: 'Mode fail_closed',
        activePolicyNote: 'Menghentikan ledakan matrix test otomatis begitu limit tercapai.',
        quoteLead: 'Reservasi pre-flight memastikan 40 worker CI paralel ',
        quoteHighlight: 'tidak pernah melewati budget evaluasi $3.50',
        quoteTail: ' saat menjalankan benchmark pull request.',
      },
      {
        id: 'secops-local',
        name: 'Dev Zero-Trust',
        handle: '@secops-local',
        role: 'Codebase Sensitif Privasi',
        primaryGuard: 'Nol Simpan Key',
        primaryGuardNote: 'Menyensor header Authorization, parameter ?key=, dan menegakkan',
        codeTag: 'redact_prompts',
        activePolicy: 'Perisai 127.0.0.1',
        activePolicyNote: 'Memblokir CSRF lintas origin dan serangan DNS-rebinding pada admin lokal.',
        quoteLead: 'Setiap API key hanya lewat di RAM sementara SQLite WAL mencatat ',
        quoteHighlight: 'sidik jari SHA-256 16 karakter dan total token akurat',
        quoteTail: ' di disk lokal sendiri.',
      },
      {
        id: 'router-bench',
        name: 'Uji Coba Model',
        handle: '@openrouter-lab',
        role: 'Benchmark Multi-Vendor',
        primaryGuard: '33+ Model Berharga',
        primaryGuardNote: 'Melacak cached input, thinking token Gemini, dan tier OpenRouter',
        codeTag: ':free',
        activePolicy: 'Tarif YAML Kustom',
        activePolicyNote: 'Menandai model fine-tune tak dikenal sebagai UNPRICED, bukan diam-diam $0.',
        quoteLead: 'Membandingkan GPT-4.1, Claude Sonnet 4, Gemini 2.5, dan DeepSeek R1 ',
        quoteHighlight: 'di satu ledger dark-mode lokal',
        quoteTail: ' membuat perbandingan biaya model jauh lebih jelas.',
      },
    ],
  },
  automation: {
    heading: 'Setup tanpa boilerplate.',
    subheading: 'Atur semua aturan sekali di YAML dan kendalikan lewat CLI atau browser.',
    policyTitle: 'Kebijakan Deklaratif',
    policyDescLead:
      'Capek sebar middleware rate-limit di mana-mana? Tulis cap USD global, per proyek, per user, dan per model di satu file',
    policyDescTail: 'yang divalidasi ketat (known-field check).',
    copyYaml: 'Salin YAML Penuh',
    copiedYaml: 'YAML Tersalin',
    cliHeader: 'Subperintah CLI',
    copiedTag: 'Tersalin',
    copyAction: 'Salin',
    consoleAction: 'Konsol',
    cliTitle: 'Kontrol Lewat CLI',
    cliDesc:
      'Cek pengeluaran live, reset hitungan harian, atau putus sekring langsung dari terminal lewat loopback terautentikasi.',
    cliSubcommands: [
      { cmd: './fusebox start', sub: '127.0.0.1:8080 · WAL + /ui/', tag: 'Daemon' },
      { cmd: './fusebox status', sub: 'Cek status sekring & biaya', tag: 'Telemetri' },
      { cmd: './fusebox kill', sub: 'Blokir semua request keluar', tag: 'Darurat' },
      { cmd: './fusebox reset', sub: 'Reset ledger & cooldown hari ini', tag: 'Reset' },
    ],
    killTitle: 'Kill Switch Darurat',
    killDescLead:
      'Hentikan seluruh request keluar ke semua provider secara instan. Status tersimpan permanen di SQLite walau daemon restart sampai kamu menjalankan',
    killDescTail: '.',
  },
  guide: {
    wallHeading: 'Panduan lengkap fusebox: ',
    nextStep: 'Langkah berikut',
    copy: 'Salin',
    copied: 'Tersalin',
    chapters: [
      {
        id: 'build-boot',
        wallPhrase: 'Compile satu binary tunggal',
        badgeTitle: 'Langkah 01 · Build & Jalankan',
        subtitle:
          'Compile konsol React ter-embed + proxy SQLite pure-Go menjadi satu file 12 MB.',
        windowTitle: '01 — Mulai Cepat',
        heading: 'Build & Jalankan Daemon',
        intro: 'Tanpa Docker, Redis, atau setup CGO. Jalankan tiga perintah untuk menyalakan proxy + UI:',
        sectionLabel: 'Checklist Setup',
        tasks: [
          'Clone Muhfaizr21/fusebox & jalankan make build',
          'Buat file awal fusebox.yaml lewat ./fusebox init',
          'Nyalakan proxy di 127.0.0.1:8080 via ./fusebox start',
          'Buka http://127.0.0.1:8080/ui/ di browser',
        ],
        footerMeta: 'Langkah 1 dari 7 · setup < 2 mnt',
      },
      {
        id: 'openai-route',
        wallPhrase: 'Arahkan OpenAI & stream SSE',
        badgeTitle: 'Langkah 02 · SDK OpenAI',
        subtitle: 'Cukup ubah OPENAI_BASE_URL dengan injeksi stream_options.include_usage otomatis.',
        windowTitle: '02 — Integrasi OpenAI',
        heading: 'Proxy Drop-In OpenAI',
        intro: 'Arahkan OPENAI_BASE_URL ke /v1/openai. OPENAI_API_KEY kamu hanya lewat di memori:',
        sectionLabel: 'Kapabilitas Teruji',
        tasks: [
          'Chat Completions, Responses API & Embeddings',
          'Otomatis menyuntikkan include_usage: true pada SSE',
          'Header opsional X-Fusebox-Project & X-Fusebox-User',
        ],
        footerMeta: 'Langkah 2 dari 7 · /v1/openai',
      },
      {
        id: 'anthropic-route',
        wallPhrase: 'Arahkan SDK Anthropic Claude',
        badgeTitle: 'Langkah 03 · SDK Anthropic',
        subtitle:
          'Menormalisasi path /v1/messages serta melacak token cache creation & cache read.',
        windowTitle: '03 — Integrasi Anthropic',
        heading: 'Proxy Anthropic Claude',
        intro: 'SDK resmi Anthropic otomatis menambahkan /v1/messages — keduanya ditangani mulus:',
        sectionLabel: 'Akuntansi Token',
        tasks: [
          'Parsing frame SSE message_start + message_delta',
          'Potongan harga cache_read_input_tokens akurat',
          'Balas error asli rate_limit_error saat HTTP 429',
        ],
        footerMeta: 'Langkah 3 dari 7 · /v1/anthropic',
      },
      {
        id: 'gemini-openrouter',
        wallPhrase: 'Sensor key Gemini & OpenRouter',
        badgeTitle: 'Langkah 04 · Gemini & OpenRouter',
        subtitle:
          'Hapus secret ?key= dari URL tersimpan dan dukung model :free serta multi-vendor OpenRouter.',
        windowTitle: '04 — Gemini & OpenRouter',
        heading: 'Gemini & OpenRouter',
        intro: 'Teruskan request Gemini REST/SSE dan OpenRouter dengan sensor parameter query sensitif:',
        sectionLabel: 'Keamanan & Biaya',
        tasks: [
          'Sensor ?key=AIza... sebelum ditulis ke SQLite',
          'Menghitung thoughtsTokenCount di biaya output Gemini',
          'Mengenali model *:free OpenRouter seharga $0.00',
        ],
        footerMeta: 'Langkah 4 dari 7 · /v1/gemini & /v1/openrouter',
      },
      {
        id: 'yaml-policy',
        wallPhrase: 'Terapkan limit YAML per proyek',
        badgeTitle: 'Langkah 05 · Kebijakan fusebox.yaml',
        subtitle:
          'Atur batas USD harian global atau per proyek/user/model beserta cooldown loop.',
        windowTitle: '05 — Kebijakan Firewall',
        heading: 'Aturan Budget & Loop Granular',
        intro: 'Sesuaikan limit harian, ambang peringatan, dan harga model kustom di fusebox.yaml:',
        sectionLabel: 'Aturan Guardrail',
        tasks: [
          'mode: "hard_block" atau "alert_only"',
          'max_identical_requests: 5 dalam 10d -> cooldown 60d',
          'Override harga kustom untuk model fine-tune',
        ],
        footerMeta: 'Langkah 5 dari 7 · fusebox.yaml',
      },
      {
        id: 'cli-webhooks',
        wallPhrase: 'Jalankan CLI & webhook Slack',
        badgeTitle: 'Langkah 06 · CLI & Notifikasi Webhook',
        subtitle:
          'Kendalikan sekring dari terminal dan kirim alert terdeduplikasi ke Slack, Discord, atau Telegram.',
        windowTitle: '06 — Operasi & Alert',
        heading: 'CLI & Notifikasi Keluar',
        intro: 'Tangani insiden dari terminal dan terima alert chat tanpa spam saat 80% atau 429:',
        sectionLabel: 'Perintah Insiden',
        tasks: [
          './fusebox status — lihat biaya & cooldown aktif',
          './fusebox kill / resume — tombol stop darurat',
          'webhook_url anti-SSRF untuk Slack, Discord & Telegram',
        ],
        footerMeta: 'Langkah 6 dari 7 · CLI & Webhook',
      },
      {
        id: 'prod-hardening',
        wallPhrase: 'Amankan deployment server & CI',
        badgeTitle: 'Langkah 07 · Hardening Keamanan',
        subtitle:
          'Wajibkan FUSEBOX_ADMIN_TOKEN di host non-loopback dan pilih fail_open atau fail_closed.',
        windowTitle: '07 — Keamanan & Produksi',
        heading: 'Hardening Produksi',
        intro: 'Bind non-loopback menolak menyala tanpa token admin eksplisit demi keamanan:',
        sectionLabel: 'Invarian Keamanan',
        tasks: [
          'Set FUSEBOX_ADMIN_TOKEN saat bind ke 0.0.0.0',
          'Pilih fail_closed untuk enforcement ketat di CI',
          'store_api_keys: true dilarang permanen oleh validator',
        ],
        footerMeta: 'Langkah 7 dari 7 · Spesifikasi Keamanan',
      },
    ],
  },
  community: {
    heading: 'Tetap terpantau.',
    subheading: 'Cek telemetri proxy lokal secara live atau berkontribusi ke firewall open-source.',
    githubDesc:
      'Audit kode reverse proxy Go, writer SQLite WAL pure-Go, test race detector, dan dokumentasi protokol SPEC.md.',
    githubCta: 'Buka repositori',
    consoleTitle: 'Konsol Lokal',
    consoleDesc:
      'Pantau histogram biaya 24 jam, atribusi model & proyek, cooldown loop aktif, serta tombol kill switch darurat.',
    consoleCta: 'Buka /ui/',
    playbooksSub: 'Baca spesifikasi teknis lengkap untuk skema database dan bukti keamanan.',
    specCta: 'Buka SPEC.md di GitHub',
    playbooks: [
      { step: 'PLAYBOOK 01', title: 'Compile Binary Tunggal Tanpa CGO dalam 15 Detik' },
      { step: 'PLAYBOOK 02', title: 'Injeksi Otomatis include_usage pada Stream OpenAI SSE' },
      { step: 'PLAYBOOK 03', title: 'Akuntansi Cache Creation & Read di Anthropic' },
      { step: 'PLAYBOOK 04', title: 'Menyensor Secret ?key= Gemini dari Log Disk' },
      { step: 'PLAYBOOK 05', title: 'Memutus Loop Rekursif Tool-Call Agent (HTTP 429)' },
      { step: 'PLAYBOOK 06', title: 'Cegah Race Condition Paralel lewat Pre-Flight Hold' },
    ],
  },
  blueprint: {
    title: 'Dibangun di atas arsitektur bersih.',
    desc: 'fusebox memisahkan validasi YAML, adapter SSE provider, state firewall atomik, dan SQLite WAL ke paket Go yang mudah diuji.',
    readSpec: 'Baca SPEC.md',
    cardCgoTitle: 'Binary tanpa CGO',
    cardCgoDesc:
      'Compile sekali jadi file tunggal 12 MB yang jalan mulus di macOS, Linux, dan Windows tanpa dependensi sistem.',
    cardUiTitle: 'UI ter-embed',
    cardUiDesc:
      'Konsol dark-mode ikut terbungkus di dalam binary Go lewat go:embed lengkap dengan injeksi token CSRF loopback otomatis.',
    cardWalTitle: 'Antrean SQLite WAL',
    cardWalDesc:
      'Transaksi penulis batch asinkron bersama reader pool konkuren menjaga latensi proxy sub-milidetik dan drain SIGTERM aman.',
    cardExtTitle: 'Adapter pluggable',
    cardExtDesc:
      'Interface Go bersih untuk inspeksi SSE provider dan storage memudahkan tambah vendor LLM baru maupun PostgreSQL.',
    getStarted: 'Mulai sekarang',
  },
  footer: {
    ctaHeading: 'Ambil jalan yang aman.',
    ctaSub: 'Compile dan jalankan fusebox secara lokal gratis.',
    ctaButton: 'Clone & Build Binary',
    ctaMeta: 'Go 1.24+ · CGO_ENABLED=0 · macOS, Linux & Windows',
    copyInstall: 'Build lewat make build',
    copiedInstall: 'make build tersalin',
    openConsole: 'Buka Konsol (:8080)',
    quickEnvTitle: 'Env cepat proxy drop-in.',
    quickEnvDesc:
      'Arahkan panggilan SDK pertama kamu lewat fusebox dalam satu baris. Nol telemetri keluar dari perangkat kamu.',
    copy: 'Salin',
    copied: 'Tersalin',
    groups: [
      {
        head: 'Produk',
        links: [
          { label: 'Kartu Proteksi', href: '#guardrails' },
          { label: 'Benchmark', href: '#benchmarks' },
          { label: 'Mesin Firewall', href: '#firewall' },
          { label: 'Profil Engineer', href: '#engineers' },
          { label: 'Konsol Lokal (:8080)', href: 'http://127.0.0.1:8080/ui/', external: true },
          { label: 'Health Probe', href: 'http://127.0.0.1:8080/healthz', external: true },
        ],
      },
      {
        head: 'Proteksi Inti',
        links: [
          { label: 'Pemutus Loop', href: '#guardrails' },
          { label: 'Reservasi Pre-Flight', href: '#guardrails' },
          { label: 'Batas Token Payload', href: '#guardrails' },
          { label: 'Kill Switch Manual', href: '#automation' },
          { label: 'Redaksi SHA-256 Prompt', href: '#guardrails' },
          { label: 'Sensor Query Key', href: '#guide-handbook' },
          { label: 'Deduplikasi Webhook', href: '#guardrails' },
        ],
      },
      {
        head: 'SDK Didukung',
        links: [
          { label: 'OpenAI (/v1/openai)', href: '#guide-handbook' },
          { label: 'Anthropic (/v1/anthropic)', href: '#guide-handbook' },
          { label: 'Google Gemini (/v1/gemini)', href: '#guide-handbook' },
          { label: 'OpenRouter (/v1/openrouter)', href: '#guide-handbook' },
          { label: 'SSE Stream Tapper', href: '#firewall' },
          { label: '33+ Model Berharga', href: '#firewall' },
        ],
      },
      {
        head: 'Panduan Developer',
        links: [
          { label: '01 · Build Binary Tunggal', href: '#guide-handbook' },
          { label: '02 · Drop-In OpenAI', href: '#guide-handbook' },
          { label: '03 · Anthropic Claude', href: '#guide-handbook' },
          { label: '04 · Gemini & OpenRouter', href: '#guide-handbook' },
          { label: '05 · Aturan fusebox.yaml', href: '#automation' },
          { label: '06 · Subperintah CLI', href: '#automation' },
          { label: '07 · Hardening Keamanan', href: '#guide-handbook' },
        ],
      },
      {
        head: 'Arsitektur',
        links: [
          { label: 'Spesifikasi (SPEC.md)', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/SPEC.md', external: true },
          { label: 'PRD Produk (prd.md)', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/prd.md', external: true },
          { label: 'Antrean SQLite WAL', href: '#blueprint' },
          { label: 'Perisai CSRF & Rebind', href: '#guardrails' },
          { label: 'Guard Webhook SSRF', href: '#guardrails' },
        ],
      },
      {
        head: 'Open Source',
        links: [
          { label: 'Repositori GitHub', href: 'https://github.com/Muhfaizr21/fusebox', external: true },
          { label: 'Contoh Config', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/fusebox.example.yaml', external: true },
          { label: 'Target Makefile', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/Makefile', external: true },
          { label: 'Lisensi MIT', href: 'https://github.com/Muhfaizr21/fusebox/blob/main/LICENSE', external: true },
        ],
      },
    ],
  },
};

export const translations: Record<Lang, TranslationBundle> = { en, id };
