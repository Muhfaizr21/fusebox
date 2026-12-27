import { useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import type { BreakdownRow } from '../types';

interface BreakdownPanelProps {
  byModel: BreakdownRow[];
  byProject: BreakdownRow[];
  totalCostUSD: number;
}

export function BreakdownPanel({ byModel, byProject, totalCostUSD }: BreakdownPanelProps) {
  const [dimension, setDimension] = useState<'model' | 'project'>('model');
  const rows = dimension === 'model' ? byModel : byProject;

  return (
    <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-medium text-zinc-100">Daily Spend Attribution</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Token consumption, blocked attempts, and USD share grouped by{' '}
            {dimension === 'model' ? 'upstream model' : 'X-Fusebox-Project header'}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-1">
          <button
            type="button"
            onClick={() => setDimension('model')}
            className={`min-h-11 rounded-md px-3.5 text-xs font-medium transition-colors ${
              dimension === 'model'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            By Model
          </button>
          <button
            type="button"
            onClick={() => setDimension('project')}
            className={`min-h-11 rounded-md px-3.5 text-xs font-medium transition-colors ${
              dimension === 'project'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            By Project
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="border-t border-zinc-800/80 py-8 text-center text-xs text-zinc-500">
          No {dimension} attribution records for today yet. Send a request with{' '}
          <code className="font-mono text-zinc-300">X-Fusebox-Project</code> to segment costs.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-zinc-800/80 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="py-2.5 pr-4">{dimension === 'model' ? 'Model' : 'Project'}</th>
                <th className="py-2.5 px-3 text-right">Cost (USD)</th>
                <th className="py-2.5 px-3 text-right">Requests</th>
                <th className="py-2.5 px-3 text-right">Blocked 429</th>
                <th className="py-2.5 pl-3 text-right">Tokens (In / Out)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-xs font-mono tabular-nums">
              {rows.map((row) => {
                const sharePct =
                  totalCostUSD > 0 ? Math.min((row.cost_usd / totalCostUSD) * 100, 100) : 0;
                return (
                  <tr key={row.key} className="hover:bg-zinc-900/60">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="text-zinc-100 font-medium">{row.key}</span>
                        {row.unpriced_count > 0 && (
                          <span
                            title="Model missing from local pricing table — add custom override in fusebox.yaml"
                            className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-sans font-medium text-amber-300"
                          >
                            <Warning size={11} />
                            unpriced ({row.unpriced_count})
                          </span>
                        )}
                      </div>
                      {sharePct > 0 && (
                        <div className="mt-1.5 h-1 w-32 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(sharePct, 3)}%` }}
                            className="h-full bg-emerald-500/80"
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right text-zinc-100">
                      ${row.cost_usd.toFixed(5)}
                    </td>
                    <td className="py-3 px-3 text-right text-zinc-300">
                      {row.requests.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {row.blocked > 0 ? (
                        <span className="text-rose-400">{row.blocked.toLocaleString()}</span>
                      ) : (
                        <span className="text-zinc-600">0</span>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right text-zinc-400">
                      {row.input_tokens.toLocaleString()} / {row.output_tokens.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
