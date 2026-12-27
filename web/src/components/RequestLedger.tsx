import type { ProviderFilter, RequestRecord, RequestVerdictFilter } from '../types';

interface RequestLedgerProps {
  requests: RequestRecord[];
  verdictFilter: RequestVerdictFilter;
  providerFilter: ProviderFilter;
  onVerdictChange: (v: RequestVerdictFilter) => void;
  onProviderChange: (p: ProviderFilter) => void;
}

const VERDICT_TABS: Array<{ id: RequestVerdictFilter; label: string }> = [
  { id: 'all', label: 'All Traffic' },
  { id: 'blocked', label: 'Blocked (429)' },
  { id: 'allowed', label: 'Allowed' },
  { id: 'errors', label: 'Upstream Errors' },
];

const PROVIDER_OPTIONS: Array<{ id: ProviderFilter; label: string }> = [
  { id: 'all', label: 'All Providers' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'openrouter', label: 'OpenRouter' },
];

function formatTime(epochMs: number): string {
  const d = new Date(epochMs);
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function RequestLedger({
  requests,
  verdictFilter,
  providerFilter,
  onVerdictChange,
  onProviderChange,
}: RequestLedgerProps) {
  return (
    <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-5 sm:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-medium text-zinc-100">Live Intercept &amp; Request Ledger</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Real-time stream of firewall decisions, token accounting, and prompt SHA-256
            fingerprints
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            {VERDICT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onVerdictChange(tab.id)}
                className={`min-h-11 rounded-md px-3 text-xs font-medium transition-colors ${
                  verdictFilter === tab.id
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="sr-only" htmlFor="provider-filter">
            Filter by provider
          </label>
          <select
            id="provider-filter"
            value={providerFilter}
            onChange={(e) => onProviderChange(e.target.value as ProviderFilter)}
            className="min-h-11 rounded-lg border border-zinc-800 bg-zinc-950 px-3 text-xs font-medium text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {PROVIDER_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {requests.length === 0 ? (
        <div className="border-t border-zinc-800/80 py-10 text-center text-xs text-zinc-500">
          {verdictFilter === 'all' && providerFilter === 'all'
            ? 'Ledger is empty. Forward an OpenAI, Anthropic, Gemini, or OpenRouter call through fusebox to inspect traffic here.'
            : 'No requests match the active verdict/provider filter. Switch back to All Traffic to view all records.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-zinc-800/80 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <th className="py-2.5 pr-3">Verdict</th>
                <th className="py-2.5 px-3">Provider / Model</th>
                <th className="py-2.5 px-3">Project / User</th>
                <th className="py-2.5 px-3 text-right">Tokens (In → Out)</th>
                <th className="py-2.5 px-3 text-right">Cost</th>
                <th className="py-2.5 px-3 text-right">Latency</th>
                <th className="py-2.5 px-3">Fingerprint</th>
                <th className="py-2.5 pl-3 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 text-xs font-mono tabular-nums">
              {requests.map((rec) => {
                const isErr = !rec.blocked && rec.status_code >= 400;
                return (
                  <tr key={rec.id} className="hover:bg-zinc-900/60">
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {rec.blocked ? (
                        <span className="inline-flex items-center rounded border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                          429 · {rec.block_reason}
                        </span>
                      ) : isErr ? (
                        <span className="inline-flex items-center rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                          {rec.status_code === 499 ? '499 · canceled' : `HTTP ${rec.status_code}`}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          {rec.status_code} · {rec.stream ? 'sse' : 'json'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-zinc-100 font-medium">
                        {rec.model || <span className="text-zinc-500">unspecified</span>}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {rec.provider} · {rec.endpoint}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-zinc-300">
                      <div>{rec.project || 'default'}</div>
                      {rec.user_id && (
                        <div className="text-[11px] text-zinc-500 truncate max-w-[140px]">
                          {rec.user_id}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap text-zinc-300">
                      {rec.input_tokens.toLocaleString()} → {rec.output_tokens.toLocaleString()}
                      {rec.usage_source === 'estimated' && (
                        <span className="ml-1.5 text-[10px] text-zinc-500" title="Estimated tokens">
                          est
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {rec.blocked ? (
                        <span className="text-zinc-500">$0.00000</span>
                      ) : !rec.pricing_known ? (
                        <span className="text-amber-300 text-[11px]">UNPRICED</span>
                      ) : (
                        <span className="text-zinc-100">${rec.cost_usd.toFixed(5)}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap text-zinc-400">
                      {rec.latency_ms} ms
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-zinc-500">
                      {rec.prompt_hash ? `#${rec.prompt_hash.slice(0, 10)}` : '—'}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap text-zinc-400">
                      {formatTime(rec.created_at)}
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
