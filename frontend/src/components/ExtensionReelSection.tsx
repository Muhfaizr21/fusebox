import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRinging,
  Check,
  Copy,
  Cpu,
  Database,
  FileCode,
  Gauge,
  Key,
  Lightning,
  LockKey,
  PlugsConnected,
  Power,
  ShieldCheck,
  ShieldWarning,
  TerminalWindow,
} from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

type ReelTab = 'providers' | 'firewall' | 'sdk' | 'ops';

interface ReelCardItem {
  id: string;
  tab: ReelTab;
  title: string;
  description: string;
  gradient: string;
  iconBg: string;
  copyValue: string;
  previewHeader: string;
  previewLines: Array<{ label: string; value: string; tone?: 'ok' | 'danger' | 'muted' }>;
  icon: typeof Lightning;
}

const REEL_CARDS: ReelCardItem[] = [
  {
    id: 'openai-proxy',
    tab: 'providers',
    title: 'OpenAI Proxy',
    description:
      'Transparent SSE & JSON forwarding for Chat Completions, Responses, and Embeddings with automatic include_usage injection.',
    gradient: 'linear-gradient(138deg, rgba(32, 45, 98, 0.78) 18%, rgba(8, 11, 30, 0.88) 84%)',
    iconBg: 'linear-gradient(135deg, #2b58de, #16296b)',
    copyValue: 'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openai"',
    previewHeader: 'POST /v1/openai/chat/completions',
    previewLines: [
      { label: 'stream_options', value: 'include_usage: true', tone: 'ok' },
      { label: 'gpt-4o-mini', value: '1,040 in · 512 out', tone: 'muted' },
      { label: 'cost_usd', value: '$0.00046 (exact)', tone: 'ok' },
    ],
    icon: PlugsConnected,
  },
  {
    id: 'anthropic-proxy',
    tab: 'providers',
    title: 'Anthropic Proxy',
    description:
      'Normalizes /v1/messages SDK paths and reconciles message_start cache reads with message_delta output tokens.',
    gradient: 'radial-gradient(94% 80% at 50% 28%, rgba(118, 56, 36, 0.72), rgba(18, 12, 14, 0.92))',
    iconBg: 'linear-gradient(135deg, #d97757, #6f3320)',
    copyValue: 'export ANTHROPIC_BASE_URL="http://127.0.0.1:8080/v1/anthropic"',
    previewHeader: 'POST /v1/anthropic/v1/messages',
    previewLines: [
      { label: 'claude-sonnet-4', value: 'SSE event tap', tone: 'ok' },
      { label: 'cache_read_input', value: '500 tok @ $0.30/1M', tone: 'muted' },
      { label: 'x-api-key', value: 'RAM only (0 disk)', tone: 'ok' },
    ],
    icon: Cpu,
  },
  {
    id: 'gemini-proxy',
    tab: 'providers',
    title: 'Google Gemini',
    description:
      'Streams streamGenerateContent?alt=sse, accounts thoughtsTokenCount accurately, and scrubs ?key= secrets from logs.',
    gradient: 'radial-gradient(92% 76% at 50% 30%, rgba(22, 88, 152, 0.74), rgba(8, 15, 28, 0.92))',
    iconBg: 'linear-gradient(135deg, #3898ff, #154580)',
    copyValue: 'export GOOGLE_GEMINI_BASE_URL="http://127.0.0.1:8080/v1/gemini"',
    previewHeader: 'POST /v1beta/models/gemini-2.5-flash',
    previewLines: [
      { label: 'query ?key=', value: 'scrubbed before DB', tone: 'ok' },
      { label: 'thoughtsTokens', value: '+100 billed output', tone: 'muted' },
      { label: '429 format', value: 'RESOURCE_EXHAUSTED', tone: 'ok' },
    ],
    icon: Key,
  },
  {
    id: 'openrouter-proxy',
    tab: 'providers',
    title: 'OpenRouter',
    description:
      'Routes multi-vendor model slugs (deepseek/*, meta-llama/*), prices :free tiers at $0.00, and flags unpriced custom models.',
    gradient: 'radial-gradient(84% 72% at 50% 34%, rgba(16, 104, 72, 0.72), rgba(8, 20, 16, 0.92))',
    iconBg: 'linear-gradient(135deg, #10b981, #065f46)',
    copyValue: 'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openrouter"',
    previewHeader: 'POST /v1/openrouter/chat/completions',
    previewLines: [
      { label: 'deepseek-r1', value: '$0.55 / $2.19 1M', tone: 'ok' },
      { label: '*:free tier', value: '$0.00000 (known)', tone: 'ok' },
      { label: 'custom model', value: 'YAML pricing map', tone: 'muted' },
    ],
    icon: Lightning,
  },
  {
    id: 'loop-breaker',
    tab: 'firewall',
    title: 'Loop Breaker',
    description:
      'Detects identical canonical SHA-256 prompt bursts inside a sliding window and short-circuits with HTTP 429 + cooldown.',
    gradient: 'radial-gradient(92% 76% at 50% 26%, rgba(138, 28, 42, 0.78), rgba(22, 9, 13, 0.94))',
    iconBg: 'linear-gradient(135deg, #ff6363, #8f1d28)',
    copyValue: 'max_identical_requests: 5\nwindow_seconds: 10\ncooldown_seconds: 60',
    previewHeader: 'Sliding Window · 10s / 60s Cooldown',
    previewLines: [
      { label: 'fingerprint', value: '#9c41f08b2a1e44d1', tone: 'muted' },
      { label: 'request #6', value: '429 loop_detected', tone: 'danger' },
      { label: 'upstream hit', value: 'halted ($0.00)', tone: 'ok' },
    ],
    icon: ShieldWarning,
  },
  {
    id: 'budget-reserve',
    tab: 'firewall',
    title: 'Pre-Flight Reserve',
    description:
      'Holds estimated input USD in RAM while concurrent worker goroutines execute so bursts never overshoot daily caps.',
    gradient: 'radial-gradient(88% 74% at 50% 30%, rgba(72, 46, 138, 0.76), rgba(14, 11, 26, 0.94))',
    iconBg: 'linear-gradient(135deg, #8b5cf6, #4c1d95)',
    copyValue: 'daily_limit_usd: 5.00\nsoft_warning_percent: 80\nmode: "hard_block"',
    previewHeader: 'Atomic Spend + In-Flight Hold',
    previewLines: [
      { label: 'daily_limit_usd', value: '$5.00 (hard_block)', tone: 'muted' },
      { label: 'in_flight_hold', value: '$0.0450 reserved', tone: 'ok' },
      { label: 'worker #30', value: '429 budget_exceeded', tone: 'danger' },
    ],
    icon: Gauge,
  },
  {
    id: 'payload-guard',
    tab: 'firewall',
    title: 'Payload Token Guard',
    description:
      'Caps raw HTTP body bytes (10 MiB) and estimates UTF-8 & CJK tokens in <1ms to block accidental context dumps.',
    gradient: 'radial-gradient(88% 74% at 50% 30%, rgba(4, 92, 108, 0.74), rgba(7, 18, 22, 0.94))',
    iconBg: 'linear-gradient(135deg, #06b6d4, #155e75)',
    copyValue: 'max_input_tokens: 32000\nmax_body_bytes: 10485760',
    previewHeader: 'Pre-Flight Context Estimator',
    previewLines: [
      { label: 'max_input_tokens', value: '32,000 tok', tone: 'muted' },
      { label: 'accidental dump', value: '48,500 tok -> 429', tone: 'danger' },
      { label: 'eval latency', value: '0.13 ms', tone: 'ok' },
    ],
    icon: ShieldCheck,
  },
  {
    id: 'sdk-attribution',
    tab: 'sdk',
    title: 'Project Attribution',
    description:
      'Segment spend by feature, client, or end-user with two optional headers that fusebox strips before forwarding upstream.',
    gradient: 'radial-gradient(92% 76% at 50% 28%, rgba(42, 74, 148, 0.76), rgba(10, 14, 26, 0.94))',
    iconBg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
    copyValue: 'X-Fusebox-Project: support-bot\nX-Fusebox-User: user-123',
    previewHeader: 'Granular Attribution Headers',
    previewLines: [
      { label: 'X-Fusebox-Project', value: 'support-bot ($2.50)', tone: 'ok' },
      { label: 'X-Fusebox-User', value: 'user-123 ($0.50)', tone: 'ok' },
      { label: 'upstream leak', value: 'stripped on wire', tone: 'muted' },
    ],
    icon: FileCode,
  },
  {
    id: 'zero-leak-db',
    tab: 'sdk',
    title: 'Zero-Leak SQLite WAL',
    description:
      'Pure-Go SQLite ledger stores SHA-256 prompt fingerprints and token costs while keeping credentials strictly in RAM.',
    gradient: 'radial-gradient(90% 74% at 50% 30%, rgba(68, 76, 86, 0.75), rgba(11, 13, 16, 0.94))',
    iconBg: 'linear-gradient(135deg, #71717a, #27272a)',
    copyValue: 'redact_prompts: true\nstore_api_keys: false',
    previewHeader: '.fusebox/fusebox.db (WAL Mode)',
    previewLines: [
      { label: 'writer / reader', value: '1 batch / 4 pool', tone: 'ok' },
      { label: 'redact_prompts', value: 'SHA-256 hash only', tone: 'ok' },
      { label: 'store_api_keys', value: 'forbidden invariant', tone: 'muted' },
    ],
    icon: Database,
  },
  {
    id: 'kill-switch-cli',
    tab: 'ops',
    title: 'Emergency Kill Switch',
    description:
      'Suspend all outbound LLM calls in one click from /ui/ or via `fusebox kill` backed by persistent SQLite state.',
    gradient: 'radial-gradient(92% 76% at 50% 26%, rgba(145, 32, 32, 0.78), rgba(20, 9, 10, 0.94))',
    iconBg: 'linear-gradient(135deg, #ef4444, #7f1d1d)',
    copyValue: './fusebox kill',
    previewHeader: 'CLI & Console Emergency Breaker',
    previewLines: [
      { label: 'command', value: './fusebox kill', tone: 'danger' },
      { label: 'auth token', value: '.fusebox/admin.token', tone: 'muted' },
      { label: 'recovery', value: './fusebox resume', tone: 'ok' },
    ],
    icon: Power,
  },
  {
    id: 'webhook-alerts',
    tab: 'ops',
    title: 'Slack & Discord Alerts',
    description:
      'Deduplicated webhook notifications on 80% soft budget warnings or hard blocks, hardened against private-IP SSRF.',
    gradient: 'radial-gradient(90% 74% at 50% 30%, rgba(96, 36, 98, 0.76), rgba(18, 10, 20, 0.94))',
    iconBg: 'linear-gradient(135deg, #d946ef, #701a75)',
    copyValue: 'webhook_url: "https://hooks.slack.com/services/..."',
    previewHeader: 'Outbound Alert Dispatcher',
    previewLines: [
      { label: 'soft_warning', value: '80% daily cap', tone: 'muted' },
      { label: 'dedup window', value: '60s anti-spam', tone: 'ok' },
      { label: 'SSRF dialer', value: 'RFC1918 blocked', tone: 'ok' },
    ],
    icon: BellRinging,
  },
  {
    id: 'localhost-csrf',
    tab: 'ops',
    title: 'Localhost CSRF Shield',
    description:
      'Validates Host, Origin, Sec-Fetch-Site, and constant-time X-Fusebox-Token so browser tabs cannot disarm your firewall.',
    gradient: 'radial-gradient(90% 74% at 50% 30%, rgba(26, 86, 68, 0.76), rgba(9, 17, 15, 0.94))',
    iconBg: 'linear-gradient(135deg, #14b8a6, #0f766e)',
    copyValue: 'cat .fusebox/admin.token',
    previewHeader: '127.0.0.1 Admin Hardening',
    previewLines: [
      { label: 'DNS rebinding', value: 'Host validated', tone: 'ok' },
      { label: 'Cross-site POST', value: '403 Forbidden', tone: 'ok' },
      { label: '0.0.0.0 bind', value: 'requires ADMIN_TOKEN', tone: 'muted' },
    ],
    icon: LockKey,
  },
];

export function ExtensionReelSection() {
  const { copy } = useI18n();
  const [activeTab, setActiveTab] = useState<ReelTab | 'all'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const tabs: Array<{ id: ReelTab | 'all'; label: string }> = [
    { id: 'all', label: copy.reel.tabs.all },
    { id: 'providers', label: copy.reel.tabs.providers },
    { id: 'firewall', label: copy.reel.tabs.firewall },
    { id: 'sdk', label: copy.reel.tabs.sdk },
    { id: 'ops', label: copy.reel.tabs.ops },
  ];

  const visibleCards =
    activeTab === 'all' ? REEL_CARDS : REEL_CARDS.filter((c) => c.tab === activeTab);

  const scrollByCards = (dir: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: dir * 388, behavior: 'smooth' });
  };

  const handleCopy = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section id="guardrails" className="py-24 sm:py-32 overflow-hidden">
      {/* Top Heading + Pill Tabs (_3Yq4tG_top) */}
      <div className="mx-auto flex max-w-[1204px] flex-col lg:flex-row lg:items-end justify-between gap-7 px-6">
        <div className="max-w-[460px] text-[20px] font-medium leading-[1.45] tracking-[0.2px]">
          <h2 className="text-white">{copy.reel.heading}</h2>
          <p className="text-[#6a6b6c] mt-1">
            {copy.reel.subheading}
          </p>
        </div>

        {/* 31px-Rounded Category Pill Bar (_3Yq4tG_categories) */}
        <div
          role="tablist"
          aria-label="Guardrail categories"
          className="inline-flex flex-wrap items-center gap-1.5 self-start rounded-[31px] border border-white/[0.07] bg-gradient-to-br from-[#111214] to-[#0c0d0f] p-1.5 shadow-[inset_0_1px_rgba(255,255,255,0.1)]"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`h-[40px] rounded-[24px] px-4 text-[14px] font-medium tracking-[0.2px] transition-all ${
                  active
                    ? 'text-white shadow-[inset_0_1px_rgba(255,255,255,0.22)]'
                    : 'text-[#6a6b6c] hover:text-white'
                }`}
                style={
                  active
                    ? {
                        background:
                          'radial-gradient(51% 92% at 51% 8%, #5a5a5a 0%, #1a1a1a 100%)',
                      }
                    : undefined
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Jewel-Gradient Card Reel (_3Yq4tG_reelContainer + pFn2Lq_card) */}
      <div className="relative mx-auto mt-10 max-w-[1680px]">
        <div
          ref={scrollerRef}
          className="rc-no-scrollbar flex gap-6 overflow-x-auto px-6 md:px-[max(24px,calc((100vw-1204px)/2+24px))] py-4 snap-x snap-mandatory"
          style={{
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 48px, black calc(100% - 96px), transparent 100%)',
            maskImage:
              'linear-gradient(to right, transparent 0%, black 48px, black calc(100% - 96px), transparent 100%)',
          }}
        >
          {visibleCards.map((card) => {
            const Icon = card.icon;
            const isCopied = copiedId === card.id;
            const cardText = copy.reel.cards[card.id];
            const cardTitle = cardText?.title ?? card.title;
            const cardDesc = cardText?.description ?? card.description;
            return (
              <article
                key={card.id}
                style={{ background: card.gradient }}
                className="snap-start shrink-0 w-[320px] sm:w-[360px] rounded-[22px] border border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_20px_50px_-20px_rgba(0,0,0,0.8)] flex flex-col justify-between overflow-hidden"
              >
                {/* Top Card Header & Description (pFn2Lq_headerContainer) */}
                <div className="p-6 pb-4 flex flex-col gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      style={{ background: card.iconBg }}
                      className="flex h-13 w-13 shrink-0 items-center justify-center rounded-[13px] border border-white/15 text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                    >
                      <Icon size={25} weight="duotone" />
                    </div>
                    <h3 className="flex-1 text-[18px] font-medium text-white">{cardTitle}</h3>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopy(card.id, card.copyValue);
                      }}
                      title={copy.reel.copySnippetTitle}
                      aria-label={`${copy.reel.copySnippetTitle}: ${cardTitle}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-gradient-to-b from-white/[0.05] to-white/[0.12] text-[#e6e6e6] shadow-[inset_0_1px_rgba(255,255,255,0.08),0_0_0_1px_rgba(255,255,255,0.25)] transition-all hover:shadow-[inset_0_1px_rgba(255,255,255,0.12),0_0_0_1px_rgba(255,255,255,0.6)]"
                    >
                      {isCopied ? (
                        <Check size={15} weight="bold" className="text-emerald-300" />
                      ) : (
                        <Copy size={15} />
                      )}
                    </button>
                  </div>

                  <p className="text-[15px] font-medium leading-[1.55] text-white/80 min-h-[72px]">
                    {cardDesc}
                  </p>

                  <div className="h-[1px] w-full bg-white/[0.08]" />
                </div>

                {/* Embedded Bottom Console Preview Window (pFn2Lq_image equivalent) */}
                <div className="px-5 pb-0">
                  <div className="rounded-t-[12px] border border-b-0 border-white/12 bg-[#090a0d]/90 p-4 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]">
                    <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9c9c9d] truncate">
                        <TerminalWindow size={13} className="text-[#ff6363] shrink-0" />
                        {card.previewHeader}
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-2 font-mono text-[11.5px]">
                      {card.previewLines.map((ln) => (
                        <div key={ln.label} className="flex items-center justify-between gap-2">
                          <span className="text-[#6a6b6c]">{ln.label}</span>
                          <span
                            className={
                              ln.tone === 'danger'
                                ? 'text-[#ff7b7b]'
                                : ln.tone === 'ok'
                                  ? 'text-[#e6e6e6]'
                                  : 'text-[#9c9c9d]'
                            }
                          >
                            {ln.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Bottom Browse Link + Prev/Next Round Pills (_3Yq4tG_bottom) */}
      <div className="mx-auto mt-6 flex max-w-[1204px] items-center justify-between px-6">
        <a
          href="#guide-handbook"
          className="group inline-flex items-center gap-1.5 text-[15px] font-medium text-[#9c9c9d] transition-colors hover:text-white"
        >
          <span>{copy.reel.exploreLink}</span>
          <ArrowRight
            size={15}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </a>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Scroll cards left"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-[#111214] to-[#0c0d0f] text-white shadow-[inset_0_1px_rgba(255,255,255,0.1)] transition-colors hover:border-white/25"
          >
            <ArrowLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Scroll cards right"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-[#111214] to-[#0c0d0f] text-white shadow-[inset_0_1px_rgba(255,255,255,0.1)] transition-colors hover:border-white/25"
          >
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
