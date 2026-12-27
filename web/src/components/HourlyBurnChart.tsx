import { useState } from 'react';
import { Check, Copy, TerminalWindow } from '@phosphor-icons/react';
import type { HourlyBucket } from '../types';

interface HourlyBurnChartProps {
  buckets: HourlyBucket[];
  totalRequests: number;
  listenAddr: string;
}

export function HourlyBurnChart({ buckets, totalRequests, listenAddr }: HourlyBurnChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const normalizedHost =
    listenAddr.startsWith('0.0.0.0:') || listenAddr.startsWith(':::')
      ? `127.0.0.1:${listenAddr.split(':').pop() ?? '8080'}`
      : listenAddr;
  const quickEnv = `export OPENAI_BASE_URL="http://${normalizedHost}/v1/openai"`;

  const handleCopyQuickStart = async () => {
    try {
      await navigator.clipboard.writeText(quickEnv);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // clipboard unavailable in non-secure context
    }
  };

  if (totalRequests === 0 && buckets.every((b) => b.requests === 0)) {
    return (
      <div className="border-t border-zinc-800/80 pt-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            Hourly spend &amp; intercepted bursts (last 24h)
          </h3>
          <span className="text-xs font-mono text-zinc-500">Awaiting first request</span>
        </div>
        <div className="rounded-lg border border-zinc-800/90 bg-zinc-900/40 p-5">
          <div className="flex items-start gap-3">
            <TerminalWindow size={20} className="text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-200">
                No LLM traffic intercepted yet today
              </p>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Point your SDK base URL to this local proxy to begin real-time token accounting and
                loop protection. Your API keys pass strictly in memory.
              </p>
              <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs font-mono text-zinc-200">
                  {quickEnv}
                </code>
                <button
                  type="button"
                  onClick={handleCopyQuickStart}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-medium text-zinc-200 transition-transform active:scale-[0.98] hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {copiedCmd ? (
                    <>
                      <Check size={15} className="text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={15} />
                      <span>Copy env</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const maxCost = Math.max(...buckets.map((b) => b.cost_usd), 0.0001);
  const maxReqs = Math.max(...buckets.map((b) => b.requests), 1);
  const selected =
    activeIdx !== null && buckets[activeIdx]
      ? buckets[activeIdx]
      : buckets[buckets.length - 1] ?? null;

  return (
    <div className="border-t border-zinc-800/80 pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
          Hourly spend &amp; intercepted bursts (last 24h)
        </h3>
        {selected && (
          <div className="text-xs font-mono tabular-nums text-zinc-300 flex items-center gap-3">
            <span className="text-zinc-500">{selected.hour}</span>
            <span>${selected.cost_usd.toFixed(4)}</span>
            <span className="text-zinc-400">{selected.requests} req</span>
            {selected.blocked > 0 && (
              <span className="text-rose-400">{selected.blocked} blocked</span>
            )}
          </div>
        )}
      </div>

      <div
        className="grid grid-cols-24 gap-1 items-end h-32 pt-2"
        role="group"
        aria-label="24-hour spend and blocked request histogram"
      >
        {buckets.map((bucket, idx) => {
          const costRatio = bucket.cost_usd > 0 ? Math.max(bucket.cost_usd / maxCost, 0.08) : 0;
          const volRatio = bucket.requests > 0 ? Math.max(bucket.requests / maxReqs, 0.08) : 0;
          const heightPct = Math.round(Math.max(costRatio, volRatio * 0.55) * 100);
          const hasBlocks = bucket.blocked > 0;
          const isSelected = activeIdx === idx;

          return (
            <button
              key={bucket.timestamp_ms}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onFocus={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              aria-label={`${bucket.hour}: $${bucket.cost_usd.toFixed(4)}, ${bucket.requests} requests, ${bucket.blocked} blocked`}
              className="group relative flex h-full w-full flex-col justify-end rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500"
            >
              <div className="w-full rounded-xs bg-zinc-900/70 h-full flex flex-col justify-end overflow-hidden">
                {bucket.requests > 0 ? (
                  <div
                    style={{ height: `${Math.max(heightPct, 8)}%` }}
                    className={`w-full transition-opacity ${
                      hasBlocks
                        ? 'bg-rose-500/85 group-hover:bg-rose-400'
                        : 'bg-emerald-500/80 group-hover:bg-emerald-400'
                    } ${isSelected ? 'opacity-100' : 'opacity-85'}`}
                  />
                ) : (
                  <div className="h-[2px] w-full bg-zinc-800/80" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-zinc-500 tabular-nums">
        <span>{buckets[0]?.hour ?? ''}</span>
        <span>{buckets[11]?.hour ?? ''}</span>
        <span>{buckets[buckets.length - 1]?.hour ?? 'Now'}</span>
      </div>
    </div>
  );
}
