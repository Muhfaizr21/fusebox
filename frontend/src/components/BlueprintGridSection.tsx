import { ArrowUpRight, Cpu, Database, Layout, PlugsConnected } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

function FigCaption({ label }: { label: string }) {
  return (
    <span className="absolute top-0 left-0 bg-[#08090c] px-2.5 py-1.5 font-mono text-[10px] font-light uppercase tracking-[0.5px] text-[#6a6b6c]">
      {label}
    </span>
  );
}

export function BlueprintGridSection() {
  const { copy } = useI18n();
  return (
    <section id="blueprint" className="relative overflow-hidden py-16">
      {/* Top & Bottom Edge Fades into #07080a (DBt7hq_fadeY) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-[#07080a] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-[#07080a] to-transparent"
      />

      <div className="mx-auto max-w-[1065px] px-4 sm:px-0">
        {/* Top Decorative Spacer Row */}
        <div className="hidden md:grid grid-cols-3 border-t border-l border-[#1b1c1e]">
          <div className="h-14 border-r border-b border-[#1b1c1e]" />
          <div className="h-14 border-r border-b border-[#1b1c1e]" />
          <div className="h-14 border-r border-b border-[#1b1c1e]" />
        </div>

        {/* Main 3-Column Architectural Blueprint Grid (DBt7hq_grid) */}
        <div className="grid grid-cols-1 md:grid-cols-3 border-t md:border-t-0 border-l border-[#1b1c1e]">
          {/* Row 1+2 Col 1: Title + Read Docs Cell */}
          <div className="flex flex-col border-r border-b border-[#1b1c1e]">
            <div className="p-7 border-b border-[#1b1c1e]">
              <h2 className="text-[36px] lg:text-[48px] font-normal leading-[1.15] tracking-[0.2px] text-white">
                {copy.blueprint.title}
              </h2>
            </div>
            <a
              href="https://github.com/Muhfaizr21/fusebox/blob/main/SPEC.md"
              target="_blank"
              rel="noreferrer"
              className="group flex flex-1 flex-col justify-between gap-6 p-7 transition-colors hover:bg-[#0c0d0f]"
            >
              <p className="font-mono text-[13.5px] font-medium leading-[1.6] tracking-[0.3px] text-[#6a6b6c]">
                {copy.blueprint.desc}
              </p>
              <span className="inline-flex items-center gap-2 font-mono text-[14px] font-medium text-white">
                <span>{copy.blueprint.readSpec}</span>
                <ArrowUpRight
                  size={15}
                  className="text-[#6a6b6c] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                />
              </span>
            </a>
          </div>

          {/* Row 1+2 Col 2-3 (Span 2): FIG_1 Dotted Schematic Cell */}
          <div className="rc-blueprint-dots relative md:col-span-2 min-h-[260px] flex items-center justify-center border-r border-b border-[#1b1c1e] p-10">
            <FigCaption label="FIG_1" />
            {/* Clean Schematic SVG Pipeline Diagram */}
            <svg
              viewBox="0 0 520 150"
              className="w-full max-w-[460px] text-[#434345]"
              fill="none"
              aria-hidden="true"
            >
              <rect x="8" y="45" width="112" height="60" rx="8" stroke="currentColor" strokeWidth="1.2" fill="#090a0d" />
              <text x="64" y="72" textAnchor="middle" fill="#e6e6e6" fontSize="11" fontFamily="monospace">SDK Request</text>
              <text x="64" y="88" textAnchor="middle" fill="#6a6b6c" fontSize="9.5" fontFamily="monospace">BASE_URL :8080</text>

              <line x1="120" y1="75" x2="188" y2="75" stroke="#ff6363" strokeWidth="1.2" strokeDasharray="4 3" />

              <rect x="188" y="28" width="144" height="94" rx="10" stroke="#ff6363" strokeOpacity="0.6" strokeWidth="1.3" fill="#0c0d10" />
              <text x="260" y="56" textAnchor="middle" fill="#ffffff" fontSize="11" fontFamily="monospace">Firewall Engine</text>
              <text x="260" y="75" textAnchor="middle" fill="#ff8a8a" fontSize="9.5" fontFamily="monospace">Kill · Payload · Loop</text>
              <text x="260" y="92" textAnchor="middle" fill="#9c9c9d" fontSize="9.5" fontFamily="monospace">Pre-Flight Hold 0.13ms</text>

              <line x1="332" y1="56" x2="398" y2="40" stroke="currentColor" strokeWidth="1.2" />
              <line x1="332" y1="94" x2="398" y2="110" stroke="currentColor" strokeWidth="1.2" />

              <rect x="398" y="14" width="114" height="48" rx="8" stroke="currentColor" strokeWidth="1.2" fill="#090a0d" />
              <text x="455" y="36" textAnchor="middle" fill="#e6e6e6" fontSize="10.5" fontFamily="monospace">Upstream SSE</text>
              <text x="455" y="50" textAnchor="middle" fill="#6a6b6c" fontSize="9" fontFamily="monospace">200 Flusher</text>

              <rect x="398" y="88" width="114" height="48" rx="8" stroke="currentColor" strokeWidth="1.2" fill="#090a0d" />
              <text x="455" y="110" textAnchor="middle" fill="#ff8a8a" fontSize="10.5" fontFamily="monospace">HTTP 429</text>
              <text x="455" y="124" textAnchor="middle" fill="#6a6b6c" fontSize="9" fontFamily="monospace">$0.00 Billed</text>
            </svg>
          </div>

          {/* Row 3: FIG_2 (Span 2) + Cross-Platform Single Binary */}
          <div className="rc-blueprint-dots relative hidden md:flex md:col-span-2 min-h-[320px] items-center justify-center border-r border-b border-[#1b1c1e] p-10">
            <FigCaption label="FIG_2" />
            <div className="rounded-xl border border-[#2f3031] bg-[#08090c] px-5 py-3.5 font-mono text-xs text-[#9c9c9d]">
              CGO_ENABLED=0 go build -trimpath -ldflags=&quot;-s -w&quot; ./cmd/fusebox
            </div>
          </div>

          <a
            href="https://github.com/Muhfaizr21/fusebox"
            target="_blank"
            rel="noreferrer"
            className="group flex min-h-[300px] flex-col justify-between p-7 border-r border-b border-[#1b1c1e] transition-colors hover:bg-[#0c0d0f]"
          >
            <Cpu size={22} className="text-[#6a6b6c] transition-colors group-hover:text-white" />
            <div>
              <h3 className="text-[22px] font-medium text-white">{copy.blueprint.cardCgoTitle}</h3>
              <p className="mt-2 font-mono text-[13.5px] font-medium leading-[1.6] text-[#6a6b6c]">
                {copy.blueprint.cardCgoDesc}
              </p>
            </div>
          </a>

          {/* Row 4: FIG_3 + Built-in Console UI + FIG_4 */}
          <div className="rc-blueprint-dots relative hidden md:flex min-h-[320px] border-r border-b border-[#1b1c1e]">
            <FigCaption label="FIG_3" />
          </div>

          <a
            href="http://127.0.0.1:8080/ui/"
            target="_blank"
            rel="noreferrer"
            className="group flex min-h-[300px] flex-col justify-between p-7 border-r border-b border-[#1b1c1e] transition-colors hover:bg-[#0c0d0f]"
          >
            <Layout size={22} className="text-[#6a6b6c] transition-colors group-hover:text-white" />
            <div>
              <h3 className="text-[22px] font-medium text-white">{copy.blueprint.cardUiTitle}</h3>
              <p className="mt-2 font-mono text-[13.5px] font-medium leading-[1.6] text-[#6a6b6c]">
                {copy.blueprint.cardUiDesc}
              </p>
            </div>
          </a>

          <div className="rc-blueprint-dots relative hidden md:flex min-h-[320px] border-r border-b border-[#1b1c1e]">
            <FigCaption label="FIG_4" />
          </div>

          {/* Row 5: Dual-Handle WAL + FIG_5 (Span 2) */}
          <a
            href="https://github.com/Muhfaizr21/fusebox/blob/main/internal/store/sqlite.go"
            target="_blank"
            rel="noreferrer"
            className="group flex min-h-[300px] flex-col justify-between p-7 border-r border-b border-[#1b1c1e] transition-colors hover:bg-[#0c0d0f]"
          >
            <Database size={22} className="text-[#6a6b6c] transition-colors group-hover:text-white" />
            <div>
              <h3 className="text-[22px] font-medium text-white">{copy.blueprint.cardWalTitle}</h3>
              <p className="mt-2 font-mono text-[13.5px] font-medium leading-[1.6] text-[#6a6b6c]">
                {copy.blueprint.cardWalDesc}
              </p>
            </div>
          </a>

          <div className="rc-blueprint-dots relative hidden md:flex md:col-span-2 min-h-[320px] items-center justify-center border-r border-b border-[#1b1c1e] p-10">
            <FigCaption label="FIG_5" />
            <div className="rounded-xl border border-[#2f3031] bg-[#08090c] px-5 py-3.5 font-mono text-xs text-[#9c9c9d]">
              go test -race -v ./... &amp;&amp; go test -bench=. ./internal/firewall
            </div>
          </div>

          {/* Row 6: FIG_6 (Span 2) + Pluggable Adapters */}
          <div className="rc-blueprint-dots relative hidden md:flex md:col-span-2 min-h-[300px] border-r border-b border-[#1b1c1e]">
            <FigCaption label="FIG_6" />
          </div>

          <a
            href="https://github.com/Muhfaizr21/fusebox/tree/main/internal/provider"
            target="_blank"
            rel="noreferrer"
            className="group flex min-h-[300px] flex-col justify-between p-7 border-r border-b border-[#1b1c1e] transition-colors hover:bg-[#0c0d0f]"
          >
            <PlugsConnected size={22} className="text-[#6a6b6c] transition-colors group-hover:text-white" />
            <div>
              <h3 className="text-[22px] font-medium text-white">{copy.blueprint.cardExtTitle}</h3>
              <p className="mt-2 font-mono text-[13.5px] font-medium leading-[1.6] text-[#6a6b6c]">
                {copy.blueprint.cardExtDesc}
              </p>
            </div>
          </a>

          {/* Row 7: Centered Get Started Cell */}
          <div className="hidden md:block border-r border-b border-[#1b1c1e] h-16" />
          <a
            href="#guide-handbook"
            className="group flex h-16 items-center justify-center gap-2 border-r border-b border-[#1b1c1e] font-mono text-[14px] font-medium text-white transition-colors hover:bg-[#0c0d0f]"
          >
            <span>{copy.blueprint.getStarted}</span>
            <ArrowUpRight
              size={15}
              className="text-[#6a6b6c] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
            />
          </a>
          <div className="hidden md:block border-r border-b border-[#1b1c1e] h-16" />
        </div>
      </div>
    </section>
  );
}
