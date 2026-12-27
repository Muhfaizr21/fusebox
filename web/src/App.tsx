import { useCallback, useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  BellRinging,
  Key,
  Lightning,
  Power,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  ApiError,
  fetchAlerts,
  fetchOverview,
  fetchRequests,
  saveManualAuthToken,
  triggerClearCooldowns,
  triggerKillSwitch,
  triggerResetToday,
  triggerResumeCircuit,
} from './api';
import { BreakdownPanel } from './components/BreakdownPanel';
import { GuardrailSidebar } from './components/GuardrailSidebar';
import { HourlyBurnChart } from './components/HourlyBurnChart';
import { RequestLedger } from './components/RequestLedger';
import type {
  AlertRecord,
  CircuitState,
  OverviewResponse,
  ProviderFilter,
  RequestRecord,
  RequestVerdictFilter,
} from './types';

function circuitBadgeMeta(state: CircuitState): {
  label: string;
  dotClass: string;
  pillClass: string;
} {
  switch (state) {
    case 'TRIPPED_KILL_SWITCH':
      return {
        label: 'TRIPPED · KILL SWITCH',
        dotClass: 'bg-rose-500',
        pillClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
      };
    case 'TRIPPED_BUDGET':
      return {
        label: 'TRIPPED · DAILY CAP',
        dotClass: 'bg-rose-500',
        pillClass: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
      };
    case 'TRIPPED_COOLDOWN':
      return {
        label: 'COOLDOWN ACTIVE',
        dotClass: 'bg-amber-400',
        pillClass: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
      };
    case 'ARMED':
    default:
      return {
        label: 'CIRCUIT ARMED',
        dotClass: 'bg-emerald-400',
        pillClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
      };
  }
}

export function App() {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);

  const [verdictFilter, setVerdictFilter] = useState<RequestVerdictFilter>('all');
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>('all');

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [mutatingKill, setMutatingKill] = useState(false);
  const [clearingCooldowns, setClearingCooldowns] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resettingToday, setResettingToday] = useState(false);

  const loadAll = useCallback(
    async (signal?: AbortSignal, isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      }
      try {
        const [ov, reqs, al] = await Promise.all([
          fetchOverview(signal),
          fetchRequests({ filter: verdictFilter, provider: providerFilter }, signal),
          fetchAlerts(signal),
        ]);
        setOverview(ov);
        setRequests(reqs);
        setAlerts(al);
        setAuthRequired(false);
        setErrorMsg(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          setAuthRequired(true);
          setErrorMsg('Admin token required to read firewall telemetry.');
        } else if (err instanceof Error) {
          setErrorMsg(err.message);
        } else {
          setErrorMsg('Unable to reach local fusebox server.');
        }
      } finally {
        setLoadingInitial(false);
        if (isManual) {
          setRefreshing(false);
        }
      }
    },
    [verdictFilter, providerFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadAll(controller.signal);
      }
    }, 2500);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [loadAll]);

  const handleToggleKillSwitch = async () => {
    if (!overview || mutatingKill) {
      return;
    }
    setMutatingKill(true);
    try {
      if (overview.firewall.kill_switch_active) {
        await triggerResumeCircuit();
      } else {
        await triggerKillSwitch();
      }
      await loadAll(undefined, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to toggle kill switch');
    } finally {
      setMutatingKill(false);
    }
  };

  const handleClearCooldowns = async () => {
    setClearingCooldowns(true);
    try {
      await triggerClearCooldowns();
      await loadAll(undefined, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear cooldowns');
    } finally {
      setClearingCooldowns(false);
    }
  };

  const handleResetToday = async () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      window.setTimeout(() => setConfirmingReset(false), 4000);
      return;
    }
    setResettingToday(true);
    setConfirmingReset(false);
    try {
      await triggerResetToday();
      await loadAll(undefined, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset daily ledger');
    } finally {
      setResettingToday(false);
    }
  };

  const handleTokenSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    saveManualAuthToken(tokenInput);
    setLoadingInitial(true);
    await loadAll(undefined, true);
  };

  if (authRequired) {
    return (
      <div className="min-h-[100dvh] bg-zinc-950 flex items-center justify-center px-4">
        <form
          onSubmit={(e) => {
            void handleTokenSubmit(e);
          }}
          className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/60 p-6"
        >
          <div className="flex items-center gap-2.5 text-zinc-100 font-medium text-base">
            <Key size={20} className="text-emerald-400" />
            <h1>Authenticate to fusebox</h1>
          </div>
          <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
            This instance requires an admin token (found in{' '}
            <code className="font-mono text-zinc-200">.fusebox/admin.token</code> or{' '}
            <code className="font-mono text-zinc-200">FUSEBOX_ADMIN_TOKEN</code>).
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <label htmlFor="admin-token-input" className="text-xs font-medium text-zinc-300">
              Admin Token
            </label>
            <input
              id="admin-token-input"
              type="password"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste X-Fusebox-Token..."
              className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-xs font-mono text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            />
          </div>
          {errorMsg && <p className="mt-2 text-xs text-rose-400">{errorMsg}</p>}
          <button
            type="submit"
            className="mt-4 w-full min-h-11 rounded-lg bg-emerald-500 px-4 text-xs font-semibold text-zinc-950 transition-transform active:scale-[0.98] hover:bg-emerald-400"
          >
            Unlock Console
          </button>
        </form>
      </div>
    );
  }

  const badge = overview ? circuitBadgeMeta(overview.firewall.circuit_state) : null;
  const budget = overview?.firewall.budget;
  const totals = overview?.metrics.totals;
  const rawPct = budget ? budget.usage_percent : 0;
  const clampedBarPct = Math.min(Math.max(rawPct, 0), 100);
  const isOverWarning = budget ? rawPct >= budget.soft_warning_percent : false;
  const isOverLimit = budget ? rawPct >= 100 : false;

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100">
      {/* Top Circuit Breaker Command Bar */}
      <header className="border-b border-zinc-800/90 bg-zinc-950/95 sticky top-0 z-20 backdrop-blur-sm">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-emerald-400">
              <Lightning size={18} weight="bold" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-semibold tracking-tight text-zinc-100">fusebox</span>
                {badge && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-mono font-medium ${badge.pillClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`} />
                    {badge.label}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono text-zinc-500">
                {overview ? `${overview.server.listen_addr} · local LLM cost firewall` : 'Connecting to local daemon...'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void loadAll(undefined, true);
              }}
              aria-label="Refresh telemetry"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 text-xs font-medium text-zinc-300 transition-transform active:scale-[0.98] hover:border-zinc-700 hover:text-zinc-100"
            >
              <ArrowsClockwise size={15} className={refreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              disabled={resettingToday || loadingInitial}
              onClick={() => {
                void handleResetToday();
              }}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-transform active:scale-[0.98] disabled:opacity-50 ${
                confirmingReset
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                  : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
              }`}
            >
              <Trash size={15} />
              <span>{confirmingReset ? 'Confirm Reset?' : 'Reset Day'}</span>
            </button>

            {overview && (
              <button
                type="button"
                disabled={mutatingKill}
                onClick={() => {
                  void handleToggleKillSwitch();
                }}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-transform active:scale-[0.98] disabled:opacity-50 ${
                  overview.firewall.kill_switch_active
                    ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                    : 'bg-rose-600 text-white hover:bg-rose-500'
                }`}
              >
                <Power size={16} weight="bold" />
                <span>
                  {overview.firewall.kill_switch_active
                    ? 'Re-arm Circuit'
                    : 'Engage Kill Switch'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 sm:px-6 py-6 flex flex-col gap-6">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            <WarningCircle size={18} className="shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loadingInitial && !overview ? (
          /* Skeletal Loading Layout matching real proportions */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-6 h-80 animate-pulse" />
            <div className="lg:col-span-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 p-6 h-80 animate-pulse" />
          </div>
        ) : (
          overview &&
          budget &&
          totals && (
            <>
              {/* Asymmetric Split: Left 8 cols (Budget & Hourly Burn) / Right 4 cols (Breakers & Routes) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-8 rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-5 sm:p-6 flex flex-col gap-6">
                  {/* Primary Daily Budget Readout */}
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                        Daily Spend vs Hard Cap ({budget.day_bucket})
                      </span>
                      <span className="text-xs font-mono text-zinc-400">
                        Soft warning at {budget.soft_warning_percent}% · mode:{' '}
                        <strong className="text-zinc-200 font-medium">{budget.mode}</strong>
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
                      <div className="font-mono tabular-nums">
                        <span className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-50">
                          ${budget.spent_usd.toFixed(4)}
                        </span>
                        <span className="ml-2 text-base text-zinc-500">
                          / ${budget.daily_limit_usd.toFixed(2)}
                        </span>
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <div
                          className={`text-sm font-medium ${
                            isOverLimit
                              ? 'text-rose-400'
                              : isOverWarning
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {rawPct.toFixed(1)}% consumed
                        </div>
                        <div className="text-xs text-zinc-500">
                          ${budget.remaining_usd.toFixed(4)} remaining
                        </div>
                      </div>
                    </div>

                    {/* Budget Meter with Soft Warning Tick */}
                    <div className="relative mt-4 h-3 w-full rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
                      <div
                        style={{ width: `${clampedBarPct}%` }}
                        className={`h-full transition-all duration-300 ${
                          isOverLimit
                            ? 'bg-rose-500'
                            : isOverWarning
                              ? 'bg-amber-400'
                              : 'bg-emerald-500'
                        }`}
                      />
                      <div
                        style={{ left: `${budget.soft_warning_percent}%` }}
                        title={`Soft warning threshold (${budget.soft_warning_percent}%)`}
                        className="absolute inset-y-0 w-[2px] bg-zinc-400/60"
                      />
                    </div>

                    {/* Key Operational Counters (Hairline Divided, Zero Card Bloat) */}
                    <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-800/80 border-t border-zinc-800/80 pt-4 text-xs">
                      <div className="py-2 sm:py-0 sm:pr-4">
                        <dt className="text-zinc-400">Requests today</dt>
                        <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-zinc-100">
                          {totals.total_requests.toLocaleString()}
                        </dd>
                      </div>
                      <div className="py-2 sm:py-0 sm:px-4">
                        <dt className="text-zinc-400">Intercepted (429)</dt>
                        <dd
                          className={`mt-1 font-mono text-lg font-medium tabular-nums ${
                            totals.blocked_count > 0 ? 'text-rose-400' : 'text-zinc-100'
                          }`}
                        >
                          {totals.blocked_count.toLocaleString()}
                        </dd>
                      </div>
                      <div className="py-2 sm:py-0 sm:px-4">
                        <dt className="text-zinc-400">Tokens (in / out)</dt>
                        <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-zinc-200">
                          {totals.input_tokens.toLocaleString()} /{' '}
                          {totals.output_tokens.toLocaleString()}
                        </dd>
                      </div>
                      <div className="py-2 sm:py-0 sm:pl-4">
                        <dt className="text-zinc-400">In-flight reserve</dt>
                        <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-zinc-200">
                          ${budget.in_flight_reserve_usd.toFixed(5)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* 24-Hour Spend & Intercept Histogram */}
                  <HourlyBurnChart
                    buckets={overview.metrics.hourly_24h}
                    totalRequests={totals.total_requests}
                    listenAddr={overview.server.listen_addr}
                  />
                </section>

                {/* Right Column: Breakers, Policy & Proxy Routes */}
                <div className="lg:col-span-4">
                  <GuardrailSidebar
                    firewall={overview.firewall}
                    server={overview.server}
                    clearingCooldowns={clearingCooldowns}
                    onClearCooldowns={handleClearCooldowns}
                  />
                </div>
              </div>

              {/* Recent Firewall Alerts (Rendered Only When Real Events Exist) */}
              {alerts.length > 0 && (
                <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/35 p-4 sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400 mb-3">
                    <BellRinging size={15} className="text-amber-400" />
                    <h2>Recent Firewall Events</h2>
                  </div>
                  <ul className="divide-y divide-zinc-800/70 text-xs font-mono">
                    {alerts.slice(0, 5).map((al) => (
                      <li
                        key={al.id}
                        className="py-2 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                              al.level === 'critical'
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {al.event_type}
                          </span>
                          <span className="text-zinc-200 truncate">{al.message}</span>
                        </div>
                        <span className="text-zinc-500 tabular-nums shrink-0">
                          {new Date(al.created_at).toLocaleTimeString([], { hour12: false })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Attribution Ledger (By Model / By Project) */}
              <BreakdownPanel
                byModel={overview.metrics.by_model}
                byProject={overview.metrics.by_project}
                totalCostUSD={totals.total_cost_usd}
              />

              {/* Live Request & Intercept Ledger */}
              <RequestLedger
                requests={requests}
                verdictFilter={verdictFilter}
                providerFilter={providerFilter}
                onVerdictChange={setVerdictFilter}
                onProviderChange={setProviderFilter}
              />
            </>
          )
        )}
      </main>
    </div>
  );
}
