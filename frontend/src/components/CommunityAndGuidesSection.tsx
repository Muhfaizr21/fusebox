import { ArrowRight, ArrowUpRight, Gauge, GithubLogo, TerminalWindow } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

const PLAYBOOK_META = [
  { cmd: 'make build && ./fusebox version', accent: '#ff6363' },
  { cmd: 'OPENAI_BASE_URL=http://127.0.0.1:8080/v1/openai', accent: '#56c2ff' },
  { cmd: 'ANTHROPIC_BASE_URL=http://127.0.0.1:8080/v1/anthropic', accent: '#d97757' },
  { cmd: '/v1/gemini/v1beta/models/gemini-2.5-flash', accent: '#38bdf8' },
  { cmd: 'max_identical_requests: 5 / 10s -> 60s', accent: '#ff6363' },
  { cmd: 'spent + in_flight_reserved <= daily_limit_usd', accent: '#a78bfa' },
];

export function CommunityAndGuidesSection() {
  const { copy } = useI18n();
  return (
    <section className="isolate relative overflow-hidden py-24 sm:py-32">
      {/* Subtle Ambient Center Glow (MQiDUG_bgImg equivalent) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 z-0 h-[520px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 99, 99, 0.24) 0%, rgba(86, 194, 255, 0.1) 48%, transparent 75%)',
        }}
      />

      {/* Centered Heading + 2 Glass Social/Access Cards (MQiDUG_socials) */}
      <div className="relative z-10 mx-auto max-w-[948px] px-6">
        <div className="mx-auto max-w-[486px] text-center">
          <h2 className="text-[28px] sm:text-[32px] font-medium tracking-[0.2px] text-white">
            {copy.community.heading}
          </h2>
          <p className="mt-3 text-[17px] sm:text-[18px] leading-[1.5] text-[#6a6b6c]">
            {copy.community.subheading}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: GitHub Repository (MQiDUG_socialCard) */}
          <a
            href="https://github.com/Muhfaizr21/fusebox"
            target="_blank"
            rel="noreferrer"
            className="group relative flex flex-col justify-between gap-4 rounded-[16px] border border-white/[0.07] bg-gradient-to-br from-[#111214]/80 to-[#0c0d0f]/90 p-6 backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.15)] transition-colors hover:bg-white/[0.04]"
          >
            <div className="flex items-center gap-2.5">
              <GithubLogo size={24} weight="fill" className="text-white" />
              <h3 className="flex-1 text-[20px] font-medium text-white">GitHub</h3>
              <span className="font-mono text-[14px] font-medium text-[#9c9c9d]">MIT License</span>
            </div>
            <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
              {copy.community.githubDesc}
            </p>
            <span className="inline-flex items-center gap-1 text-[14px] font-medium text-white">
              <span>{copy.community.githubCta}</span>
              <ArrowRight
                size={15}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </a>

          {/* Card 2: Local Embedded Console (MQiDUG_socialCard) */}
          <a
            href="http://127.0.0.1:8080/ui/"
            target="_blank"
            rel="noreferrer"
            className="group relative flex flex-col justify-between gap-4 rounded-[16px] border border-white/[0.07] bg-gradient-to-br from-[#111214]/80 to-[#0c0d0f]/90 p-6 backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.15)] transition-colors hover:bg-white/[0.04]"
          >
            <div className="flex items-center gap-2.5">
              <Gauge size={24} weight="duotone" className="text-[#ff6363]" />
              <h3 className="flex-1 text-[20px] font-medium text-white">
                {copy.community.consoleTitle}
              </h3>
              <span className="font-mono text-[14px] font-medium text-[#9c9c9d]">
                127.0.0.1:8080
              </span>
            </div>
            <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
              {copy.community.consoleDesc}
            </p>
            <span className="inline-flex items-center gap-1 text-[14px] font-medium text-white">
              <span>{copy.community.consoleCta}</span>
              <ArrowUpRight
                size={15}
                className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </span>
          </a>
        </div>
      </div>

      {/* Horizontal Playbook Cards Strip (MQiDUG_youtube / Jy8ojW_embla equivalent) */}
      <div className="relative z-10 mx-auto mt-20 max-w-[1204px]">
        <div
          className="rc-no-scrollbar flex gap-5 overflow-x-auto px-6 py-2"
          style={{
            WebkitMaskImage: 'linear-gradient(90deg, transparent, black 10% 88%, transparent)',
            maskImage: 'linear-gradient(90deg, transparent, black 10% 88%, transparent)',
          }}
        >
          {copy.community.playbooks.map((pb, idx) => {
            const pMeta = PLAYBOOK_META[idx] ?? { cmd: '', accent: '#ff6363' };
            return (
              <a
                key={pb.step}
                href="#guide-handbook"
                className="group shrink-0 w-[290px] flex flex-col gap-2.5"
              >
                <div className="aspect-video w-full rounded-xl border border-white/10 bg-[#0d0e12] p-4 flex flex-col justify-between transition-colors group-hover:border-white/25">
                  <div className="flex items-center justify-between">
                    <span
                      style={{ color: pMeta.accent }}
                      className="font-mono text-[10.5px] font-semibold tracking-wider"
                    >
                      {pb.step}
                    </span>
                    <TerminalWindow size={15} className="text-[#6a6b6c]" />
                  </div>
                  <code className="block truncate rounded bg-black/50 border border-white/[0.06] px-2.5 py-1.5 font-mono text-[11px] text-[#cdcece]">
                    {pMeta.cmd}
                  </code>
                </div>
                <p className="text-[13.5px] font-medium leading-snug text-[#cdcece] group-hover:text-white">
                  {pb.title}
                </p>
              </a>
            );
          })}
        </div>

        <div className="mx-auto mt-8 max-w-[380px] px-6 text-center">
          <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
            {copy.community.playbooksSub}
          </p>
          <a
            href="https://github.com/Muhfaizr21/fusebox/blob/main/SPEC.md"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-white hover:text-[#ff8a8a]"
          >
            <span>{copy.community.specCta}</span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </section>
  );
}
