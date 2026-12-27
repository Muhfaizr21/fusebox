import { useState } from 'react';
import { ArrowCounterClockwise, Check, Copy, ShieldCheck, WarningOctagon } from '@phosphor-icons/react';
import type { FirewallStatus, ServerInfo } from '../types';

interface GuardrailSidebarProps {
  firewall: FirewallStatus;
  server: ServerInfo;
  clearingCooldowns: boolean;
  onClearCooldowns: () => Promise<void>;
}

const PROVIDERS: Array<{ id: string; label: string; envKey: string; suffix: string }> = [
  { id: 'openai', label: 'OpenAI', envKey: 'OPENAI_BASE_URL', suffix: '/v1/openai' },
  { id: 'anthropic', label: 'Anthropic', envKey: 'ANTHROPIC_BASE_URL', suffix: '/v1/anthropic' },
  { id: 'gemini', label: 'Gemini', envKey: 'GOOGLE_GEMINI_BASE_URL', suffix: '/v1/gemini' },
  { id: 'openrouter', label: 'OpenRouter', envKey: 'OPENAI_BASE_URL', suffix: '/v1/openrouter' },
];

export function GuardrailSidebar({
  firewall,
  server,
  clearingCooldowns,
  onClearCooldowns,
}: GuardrailSidebarProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const hostDisplay =
    server.listen_addr.startsWith('0.0.0.0:') || server.listen_addr.startsWith(':::')
      ? `127.0.0.1:${server.listen_addr.split(':').pop() ?? '8080'}`
      : server.listen_addr;

  const copyRoute = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <aside className="flex flex-col gap-6">
      {/* Active Loop Cooldowns */}
      <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Loop Cooldown Breakers
          </h2>
          {firewall.active_cooldowns.length > 0 && (
            <button
              type="button"
              disabled={clearingCooldowns}
              onClick={() => {
                void onClearCooldowns();
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 transition-transform active:scale-[0.98] hover:bg-zinc-800 disabled:opacity-50"
            >
              <ArrowCounterClockwise size={14} />
              <span>Clear ({firewall.active_cooldowns.length})</span>
            </button>
          )}
        </div>

        {firewall.active_cooldowns.length === 0 ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3.5">
            <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs text-zinc-400 leading-relaxed">
              No active loop cooldowns. Watching for{' '}
              <span className="font-mono text-zinc-200">
                &gt;{firewall.loop_config.max_identical_requests}
              </span>{' '}
              identical prompts within{' '}
              <span className="font-mono text-zinc-200">
                {firewall.loop_config.window_seconds}s
              </span>
              .
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-800/80 border-t border-zinc-800/80">
            {firewall.active_cooldowns.map((cd) => (
              <li key={cd.scope} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose-300">
                    <WarningOctagon size={14} className="shrink-0" />
                    <span className="truncate font-mono">
                      {cd.model || cd.provider}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-mono text-zinc-500 truncate">
                    project:{cd.project || 'default'} · #{cd.prompt_hash}
                  </div>
                </div>
                <div className="text-right shrink-0 font-mono tabular-nums">
                  <div className="text-xs font-semibold text-rose-400">
                    {cd.remaining_seconds}s
                  </div>
                  <div className="text-[11px] text-zinc-500">{cd.hit_count} hits</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Active Policy Ledger */}
      <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-5">
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400 mb-3">
          Active Guardrail Policy
        </h2>
        <dl className="divide-y divide-zinc-800/70 text-xs">
          <div className="py-2.5 flex items-center justify-between gap-2">
            <dt className="text-zinc-400">Enforcement mode</dt>
            <dd className="font-mono text-zinc-200">{firewall.budget.mode}</dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-2">
            <dt className="text-zinc-400">Max input payload</dt>
            <dd className="font-mono tabular-nums text-zinc-200">
              {firewall.max_input_tokens.toLocaleString()} tok
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-2">
            <dt className="text-zinc-400">Loop window / cooldown</dt>
            <dd className="font-mono tabular-nums text-zinc-200">
              {firewall.loop_config.enabled
                ? `${firewall.loop_config.max_identical_requests} req/${firewall.loop_config.window_seconds}s → ${firewall.loop_config.cooldown_seconds}s`
                : 'disabled'}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-2">
            <dt className="text-zinc-400">Storage fail policy</dt>
            <dd className="font-mono text-zinc-200">{firewall.fail_mode}</dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-2">
            <dt className="text-zinc-400">Prompt redaction</dt>
            <dd className="font-mono text-emerald-400">
              {server.redact_prompts ? 'enforced (hash-only)' : 'preview enabled'}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-2">
            <dt className="text-zinc-400">Alert webhook</dt>
            <dd className="font-mono text-zinc-300">
              {server.webhook_configured ? 'configured' : 'not set'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Local Proxy Endpoints */}
      <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-5">
        <h2 className="text-xs font-medium uppercase tracking-wider text-zinc-400 mb-3">
          Drop-In Proxy Base URLs
        </h2>
        <div className="divide-y divide-zinc-800/70">
          {PROVIDERS.map((p) => {
            const fullURL = `http://${hostDisplay}${p.suffix}`;
            const isCopied = copiedId === p.id;
            return (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-200">{p.label}</div>
                  <div className="text-[11px] font-mono text-zinc-400 truncate">{fullURL}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void copyRoute(p.id, fullURL);
                  }}
                  aria-label={`Copy ${p.label} proxy URL`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-zinc-800 bg-zinc-950 text-zinc-300 transition-transform active:scale-[0.98] hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {isCopied ? (
                    <Check size={15} className="text-emerald-400" />
                  ) : (
                    <Copy size={15} />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
