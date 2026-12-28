import { useState } from 'react';
import {
  Buildings,
  Code,
  GitBranch,
  LockKey,
  Robot,
  Sliders,
} from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

const ICON_BY_ID: Record<string, typeof Robot> = {
  'agent-lab': Robot,
  'agency-finops': Buildings,
  'indie-saas': Code,
  'ci-eval': GitBranch,
  'secops-local': LockKey,
  'router-bench': Sliders,
};

export function EngineersCarouselSection() {
  const { copy } = useI18n();
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const profiles = copy.engineers.profiles;
  const current = profiles[activeIdx] ?? profiles[0]!;

  return (
    <section id="engineers" className="py-24 sm:py-32 overflow-hidden">
      <div className="mx-auto max-w-[1204px] px-6">
        {/* Centered .U5mb2W_large Title (NFhuXW_sectionTitle) */}
        <div className="mx-auto max-w-[440px] text-center">
          <h2 className="text-[28px] sm:text-[32px] font-medium tracking-[0.2px] text-white">
            {copy.engineers.heading}
          </h2>
          <p className="mt-3 text-[17px] sm:text-[18px] leading-[1.5] text-[#6a6b6c]">
            {copy.engineers.subheading}
          </p>
        </div>

        {/* Horizontal Edge-Masked Profile Strip (NFhuXW_embla + NFhuXW_card) */}
        <div
          className="rc-no-scrollbar mt-10 flex gap-3 overflow-x-auto py-4 px-2"
          style={{
            WebkitMaskImage:
              'linear-gradient(90deg, transparent 1%, #d9d9d9 14% 86%, transparent 99%)',
            maskImage:
              'linear-gradient(90deg, transparent 1%, #d9d9d9 14% 86%, transparent 99%)',
          }}
        >
          {profiles.map((item, idx) => {
            const Icon = ICON_BY_ID[item.id] ?? Robot;
            const active = idx === activeIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`shrink-0 flex items-center gap-3.5 rounded-[16px] px-4 py-3.5 text-left transition-all ${
                  active
                    ? 'border border-white/10 bg-gradient-to-br from-[#111214] to-[#0c0d0f] shadow-[inset_0_1px_1px_rgba(255,255,255,0.12),0_2px_40px_10px_rgba(154,170,255,0.05)]'
                    : 'border border-transparent opacity-60 hover:opacity-95 hover:border-white/[0.07]'
                }`}
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 ${
                    active ? 'bg-[#1c1d22] text-[#ff6363]' : 'bg-[#121316] text-[#9c9c9d]'
                  }`}
                >
                  <Icon size={22} weight="duotone" />
                </div>
                <div className="whitespace-nowrap">
                  <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
                    <span>{item.name}</span>
                    <span className="font-normal text-[#434345]">{item.handle}</span>
                  </div>
                  <div className="text-[13px] font-medium text-[#6a6b6c]">{item.role}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 1:1 Split Testimonial / Highlight Panel (NFhuXW_testimonial) */}
        <div
          className="mx-auto mt-6 grid max-w-[1064px] grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-8 pt-10 px-4"
          style={{
            borderTop: '1px solid transparent',
            borderImage:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.2) 30% 70%, transparent 100%) 1',
            background:
              'radial-gradient(49.4% 64.6% at 49.4% 0%, rgba(255,255,255,0.035) 0%, transparent 100%)',
          }}
        >
          {/* Left Highlight Pairs (NFhuXW_highlight) */}
          <div className="grid min-w-0 grid-cols-[auto_1fr] items-start gap-x-4 gap-y-2 max-w-[420px]">
            <span className="font-mono text-[13px] font-medium text-[#6a6b6c] pt-0.5">
              {copy.engineers.primaryGuardLabel}
            </span>
            <div>
              <span className="inline-flex h-[26px] items-center gap-1.5 rounded-[6px] bg-[#1b1c1e] px-2 text-[13px] font-medium text-white">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] bg-gradient-to-b from-[#ff6363] to-[#d72a2a] text-[9px] font-mono font-bold text-white">
                  FB
                </span>
                {current.primaryGuard}
              </span>
              <p className="mt-2 text-[14px] font-medium leading-[24px] text-[#9c9c9d]">
                {current.primaryGuardNote}{' '}
                <code className="rounded-[4px] border border-[#2f3031] bg-[#0c0d0f] px-1.5 py-0.5 font-mono text-[13px] font-bold text-[#ff6363]">
                  {current.codeTag}
                </code>
                .
              </p>
            </div>

            <span className="font-mono text-[13px] font-medium text-[#6a6b6c] pt-0.5 mt-4">
              {copy.engineers.activePolicyLabel}
            </span>
            <div className="mt-4">
              <span className="inline-flex h-[26px] items-center gap-1.5 rounded-[6px] bg-[#1b1c1e] px-2.5 text-[13px] font-medium text-white">
                {current.activePolicy}
              </span>
              <p className="mt-2 text-[14px] font-medium leading-[24px] text-[#9c9c9d]">
                {current.activePolicyNote}
              </p>
            </div>
          </div>

          {/* Center Hairline Divider (NFhuXW_divider) */}
          <div className="hidden lg:block h-full min-h-[150px] w-[2px] bg-[#1b1c1e]" />

          {/* Right Quote Block (NFhuXW_quote) */}
          <div className="relative min-w-0 max-w-[480px] pl-4 lg:pl-2">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute -top-6 -left-3 font-mono text-[54px] font-bold leading-none text-[#1b1c1e]"
            >
              “
            </span>
            <p className="relative text-[19px] sm:text-[20px] font-medium leading-[1.6] text-[#6a6b6c]">
              {current.quoteLead}
              <span className="text-white">{current.quoteHighlight}</span>
              {current.quoteTail}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
