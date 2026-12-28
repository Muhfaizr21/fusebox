import { useState } from 'react';
import {
  ArrowRight,
  CaretDown,
  CheckCircle,
  FolderSimple,
  Lightning,
  Plus,
  ShieldWarning,
  SlidersHorizontal,
  TerminalWindow,
} from '@phosphor-icons/react';
import { FIREWALL_SCENARIOS } from '../data/fuseboxContent';
import { useI18n } from '../i18n/I18nContext';
import { FuseboxRayMark } from './Navbar';

const QUICK_ROUTES = [
  'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openai"',
  'export ANTHROPIC_BASE_URL="http://127.0.0.1:8080/v1/anthropic"',
  'export GOOGLE_GEMINI_BASE_URL="http://127.0.0.1:8080/v1/gemini"',
  'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openrouter"',
  'X-Fusebox-Project: customer-support-bot',
  'X-Fusebox-User: usr_prod_9182',
];

export function FirewallAssistantBentoSection() {
  const { copy } = useI18n();
  const [selectedId, setSelectedId] = useState<string>(FIREWALL_SCENARIOS[0]?.id ?? 'loop-trip');
  const [activeRouteIdx, setActiveRouteIdx] = useState<number>(0);

  const active =
    FIREWALL_SCENARIOS.find((s) => s.id === selectedId) ?? FIREWALL_SCENARIOS[0]!;
  const activeCopy = copy.firewallBento.scenarios[active.id];

  return (
    <section id="firewall" className="py-24 sm:py-32">
      <div className="mx-auto max-w-[1204px] px-6">
        {/* Centered .U5mb2W_large Heading (1:1 Raycast Section 4: "Meet your new virtual assistant") */}
        <div className="mx-auto max-w-[540px] text-center">
          <h2 className="text-[28px] sm:text-[32px] font-medium tracking-[0.2px] text-white">
            {copy.firewallBento.heading}
          </h2>
          <p className="mt-3 text-[17px] sm:text-[18px] leading-[1.5] tracking-[0.2px] text-[#6a6b6c]">
            {copy.firewallBento.subheading}
          </p>
        </div>

        {/* 2-Row Bento Grid (mhqQ5G_bento: Row 1 spans 2 cols, Row 2 has 2 equal cols) */}
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-2 gap-7">
          {/* ROW 1 — Full-Width Split App Window Card (RhnfLq_ sidebar + MUYDYa_chat pane) */}
          <div className="rc-bento-card lg:col-span-2 flex flex-col min-w-0">
            <div className="rc-window mb-6 w-full min-w-0 overflow-hidden">
              <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] min-h-[430px] divide-y md:divide-y-0 md:divide-x divide-white/[0.08]">
                {/* Left Sidebar (RhnfLq_group) */}
                <div className="min-w-0 bg-[#0c0d10] p-3.5 flex flex-col gap-3">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#6a6b6c]">
                    <FolderSimple size={15} />
                    <span>{copy.firewallBento.sidebarIngress}</span>
                  </div>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#6a6b6c]">
                    <SlidersHorizontal size={15} />
                    <span>{copy.firewallBento.sidebarLedger}</span>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#9c9c9d]">
                      <CaretDown size={12} />
                      <span>{copy.firewallBento.sidebarScenarios}</span>
                    </div>
                    <div className="mt-1 flex flex-col gap-0.5">
                      {FIREWALL_SCENARIOS.map((sc) => {
                        const isSelected = sc.id === active.id;
                        const label = copy.firewallBento.scenarios[sc.id]?.label ?? sc.label;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => setSelectedId(sc.id)}
                            className={`min-h-10 rounded-lg px-2.5 py-2 text-left text-[13px] leading-snug transition-colors ${
                              isSelected
                                ? 'bg-white/[0.09] font-medium text-white'
                                : 'text-[#9c9c9d] hover:bg-white/[0.04] hover:text-[#e6e6e6]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Chat / Pipeline Trace Pane (MUYDYa_chat) */}
                <div className="min-w-0 flex flex-col justify-between bg-[#101114]">
                  {/* Window Top Header */}
                  <div className="flex flex-wrap items-start sm:items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-white">
                        {activeCopy?.label ?? active.label}
                      </div>
                      <div className="text-[12px] text-[#6a6b6c]">{active.providerTag}</div>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                        active.verdictType === 'blocked'
                          ? 'border-[#ff6363]/40 bg-[#ff6363]/15 text-[#ff8a8a]'
                          : active.verdictType === 'warning'
                            ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                            : 'border-emerald-400/35 bg-emerald-400/15 text-emerald-200'
                      }`}
                    >
                      {activeCopy?.verdictLabel ?? active.verdictLabel}
                    </span>
                  </div>

                  {/* Middle Trace Content (Bubble + ToolCall Rows + Wire JSON) */}
                  <div className="min-w-0 p-5 flex flex-col gap-4">
                    {/* Incoming Request Bubble (_2Bjs8W_bubble with Ue6KlW_pill inline tags) */}
                    <div className="self-end max-w-full break-words rounded-2xl border border-white/10 bg-[#18191e] px-4 py-2.5 text-[13px] leading-relaxed text-[#e6e6e6]">
                      {copy.firewallBento.bubblePrefix}{' '}
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[12px] text-white">
                        <Lightning size={12} className="text-[#ff6363]" weight="fill" />
                        {active.providerTag}
                      </span>{' '}
                      {copy.firewallBento.bubbleMid}{' '}
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[12px] text-white">
                        127.0.0.1:8080
                      </span>{' '}
                      {copy.firewallBento.bubbleSuffix}
                    </div>

                    {/* Tool-Call Style Firewall Execution Rows (j4Wm4q_tools) */}
                    <div className="min-w-0 flex flex-col gap-2.5 pl-1">
                      {active.steps.map((st, sIdx) => {
                        const stepCopy = activeCopy?.steps[sIdx];
                        return (
                          <div
                            key={st.stage}
                            className="flex items-start justify-between gap-3 text-[13px]"
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              {st.state === 'block' ? (
                                <ShieldWarning
                                  size={16}
                                  weight="fill"
                                  className="mt-0.5 text-[#ff6363] shrink-0"
                                />
                              ) : (
                                <CheckCircle
                                  size={16}
                                  weight="fill"
                                  className="mt-0.5 text-emerald-400 shrink-0"
                                />
                              )}
                              <span className="min-w-0 break-words leading-snug text-[#cdcece]">
                                <strong className="font-medium text-white">
                                  {stepCopy?.stage ?? st.stage}:
                                </strong>{' '}
                                {stepCopy?.detail ?? st.detail}
                              </span>
                            </div>
                            <span className="mt-0.5 rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-[#9c9c9d] shrink-0 whitespace-nowrap">
                              {st.timing}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Output JSON Envelope (dSRCBG_message) */}
                    <pre className="w-full max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.07] bg-[#08090c] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#cdcece]">
                      <code>{active.payloadJSON}</code>
                    </pre>
                  </div>

                  {/* Bottom Composer Bar (D6--Sa_footer) */}
                  <div className="border-t border-white/[0.07] px-4 py-3">
                    <div className="flex items-center justify-between gap-3 min-w-0 rounded-full border border-white/10 bg-[#15161a] px-3.5 py-2 text-xs text-[#6a6b6c]">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <Plus size={14} className="text-[#9c9c9d] shrink-0" />
                        <span className="font-mono truncate">
                          {activeCopy?.payloadTitle ?? active.payloadTitle}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#9c9c9d] shrink-0 whitespace-nowrap">
                        {copy.firewallBento.composerRight}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="text-[16px] font-medium text-white">{copy.firewallBento.card1Title}</h3>
            <p className="mt-1 max-w-[460px] text-[15px] leading-[1.5] text-white/45">
              {copy.firewallBento.card1Desc}
            </p>
          </div>

          {/* ROW 2, COL 1 — Quick Drop-In Bar (XFvUVG_visual) */}
          <div className="rc-bento-card min-w-0 flex flex-col justify-between">
            <div className="rc-window mb-6 min-w-0 p-4">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FuseboxRayMark size={18} />
                  <code className="truncate font-mono text-[12px] text-white">
                    {QUICK_ROUTES[activeRouteIdx]}
                  </code>
                  <span className="h-4 w-[2px] bg-[#ff6363] animate-pulse shrink-0" />
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9c9c9d] shrink-0">
                  <span>{copy.firewallBento.card2Hint}</span>
                  <kbd className="rc-kbd">⇥</kbd>
                </span>
              </div>

              <ul className="mt-3 space-y-1">
                {QUICK_ROUTES.map((route, idx) => (
                  <li key={route}>
                    <button
                      type="button"
                      onClick={() => setActiveRouteIdx(idx)}
                      className={`block w-full min-w-0 rounded-lg px-2.5 py-2 text-left font-mono text-[12px] truncate transition-colors ${
                        idx === activeRouteIdx
                          ? 'bg-white/[0.08] text-white'
                          : 'text-[#9c9c9d] hover:bg-white/[0.04] hover:text-[#e6e6e6]'
                      }`}
                    >
                      {route}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[16px] font-medium text-white">{copy.firewallBento.card2Title}</h3>
              <p className="mt-1 max-w-[440px] text-[15px] leading-[1.5] text-white/45">
                {copy.firewallBento.card2Desc}
              </p>
            </div>
          </div>

          {/* ROW 2, COL 2 — Multi-Provider Accounting Graph (Lrz6Zq_visual) */}
          <div className="rc-bento-card min-w-0 flex flex-col justify-between">
            <div className="rc-window mb-6 min-w-0 p-5 flex flex-col justify-center gap-4 min-h-[268px]">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#15161b] px-4 py-3">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-white">
                  <TerminalWindow size={16} className="text-[#9c9c9d]" />
                  App / Autonomous Agent
                </span>
                <span className="font-mono text-[11px] text-[#9c9c9d]">SSE + JSON</span>
              </div>

              <div className="mx-auto flex items-center gap-2 rounded-full border border-[#ff6363]/40 bg-[#ff6363]/12 px-4 py-1.5 text-xs font-medium text-white shadow-[0_0_24px_rgba(255,99,99,0.2)]">
                <FuseboxRayMark size={16} />
                <span>{copy.firewallBento.card3ProxyTag}</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 font-mono text-[11.5px]">
                <div className="rounded-lg border border-white/[0.08] bg-[#0b0c0f] px-3 py-2 text-[#cdcece] flex items-center justify-between">
                  <span>OpenAI</span>
                  <span className="text-emerald-400">exact</span>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#0b0c0f] px-3 py-2 text-[#cdcece] flex items-center justify-between">
                  <span>Anthropic</span>
                  <span className="text-emerald-400">cache</span>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#0b0c0f] px-3 py-2 text-[#cdcece] flex items-center justify-between">
                  <span>Gemini</span>
                  <span className="text-emerald-400">scrub</span>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#0b0c0f] px-3 py-2 text-[#cdcece] flex items-center justify-between">
                  <span>OpenRouter</span>
                  <span className="text-emerald-400">:free</span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-[16px] font-medium text-white">{copy.firewallBento.card3Title}</h3>
              <p className="mt-1 max-w-[440px] text-[15px] leading-[1.5] text-white/45">
                {copy.firewallBento.card3Desc}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Learn More Link (sAqLmG_aiLearnMore) */}
        <div className="mt-10 text-center">
          <a
            href="#guide-handbook"
            className="group inline-flex items-center gap-1.5 text-[15px] font-medium text-[#cdcece] transition-colors hover:text-white"
          >
            <span>{copy.firewallBento.learnMoreLink}</span>
            <ArrowRight
              size={15}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </a>
        </div>
      </div>
    </section>
  );
}
