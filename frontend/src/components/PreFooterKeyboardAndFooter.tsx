import { useState } from 'react';
import { ArrowUpRight, Check, Copy, TerminalWindow } from '@phosphor-icons/react';
import { INSTALL_CLONE_CMD } from '../data/fuseboxContent';
import { useI18n } from '../i18n/I18nContext';
import { FuseboxRayMark } from './Navbar';

const BOTTOM_KEY_ROWS: string[][] = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'"],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/'],
];

export function PreFooterKeyboardAndFooter() {
  const { copy } = useI18n();
  const [copiedInstall, setCopiedInstall] = useState(false);
  const [copiedQuickEnv, setCopiedQuickEnv] = useState(false);

  const quickEnv = 'export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openai"';

  const copyText = async (text: string, which: 'install' | 'env') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'install') {
        setCopiedInstall(true);
        window.setTimeout(() => setCopiedInstall(false), 1800);
      } else {
        setCopiedQuickEnv(true);
        window.setTimeout(() => setCopiedQuickEnv(false), 1800);
      }
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* SECTION 10A — Illuminated Physical Keyboard Backdrop + "Take the short way" CTA (rfxe3q_container) */}
      <section className="relative flex flex-col items-center justify-center overflow-hidden pt-16 pb-28">
        {/* Decorative Physical Keyboard Rows Fading Behind CTA */}
        <div
          aria-hidden="true"
          className="pointer-events-none flex flex-col items-center gap-3 opacity-35 mb-14"
          style={{
            WebkitMaskImage:
              'radial-gradient(60% 75% at 50% 50%, black 15%, transparent 85%)',
            maskImage:
              'radial-gradient(60% 75% at 50% 50%, black 15%, transparent 85%)',
          }}
        >
          {BOTTOM_KEY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex flex-nowrap gap-3">
              {row.map((letter) => (
                <div
                  key={letter}
                  style={{ width: 92, height: 92 }}
                  className="rc-mac-key items-center justify-center"
                >
                  <span className="m-auto text-[24px] font-medium text-[#9c9c9d]">{letter}</span>
                </div>
              ))}
            </div>
          ))}
          <div className="flex flex-nowrap gap-3">
            <div style={{ width: 126, height: 92 }} className="rc-mac-key items-end text-right">
              <span className="mt-auto text-[15px] text-[#9c9c9d]">command</span>
            </div>
            <div
              style={{ width: 420, height: 92 }}
              className="rc-mac-key rc-mac-key-glow"
            />
            <div style={{ width: 126, height: 92 }} className="rc-mac-key items-start text-left">
              <span className="mt-auto text-[15px] text-[#9c9c9d]">command</span>
            </div>
          </div>
        </div>

        {/* Centered Action Stack (rfxe3q_action + EQy08a_container) */}
        <div className="mx-auto flex max-w-[440px] flex-col items-center px-6 text-center">
          <h2 className="text-[28px] sm:text-[32px] font-medium tracking-[0.2px] text-white">
            {copy.footer.ctaHeading}
          </h2>
          <p className="mt-2.5 text-[17px] sm:text-[18px] leading-[1.5] text-[#6a6b6c]">
            {copy.footer.ctaSub}
          </p>

          <div className="mt-9 flex flex-col items-center">
            <a
              href="https://github.com/Muhfaizr21/fusebox"
              target="_blank"
              rel="noreferrer"
              className="rc-btn-light px-5 min-h-[42px]"
            >
              <TerminalWindow size={17} weight="fill" className="text-[#2f3031]" />
              <span>{copy.footer.ctaButton}</span>
            </a>

            <p className="mt-3 font-mono text-[12px] tracking-[0.2px] text-white/40">
              {copy.footer.ctaMeta}
            </p>

            {/* EQy08a_sub with vertical divider between links */}
            <div className="mt-3 flex items-center gap-6 font-mono text-[12px] text-[#9c9c9d]">
              <button
                type="button"
                onClick={() => {
                  void copyText(INSTALL_CLONE_CMD, 'install');
                }}
                className="transition-colors hover:text-white"
              >
                {copiedInstall ? copy.footer.copiedInstall : copy.footer.copyInstall}
              </button>
              <span className="h-2.5 w-[1px] bg-[#434345]" />
              <a
                href="http://127.0.0.1:8080/ui/"
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-white"
              >
                {copy.footer.openConsole}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 10B — 1:1 6-Column Footer + Bottom Horizontal Bar (nhiC3q_container) */}
      <footer className="relative border-t border-[#1b1c1e] bg-[#07080a] pb-16">
        <div
          className="mx-auto flex max-w-[1064px] flex-col gap-14 px-6 pt-20"
          style={{
            background:
              'radial-gradient(49.4% 64.6% at 49.4% 0%, rgba(255,255,255,0.03) 0%, transparent 100%)',
          }}
        >
          {/* 6-Column Link Matrix (nhiC3q_links) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8">
            {copy.footer.groups.map((grp) => (
              <div key={grp.head} className="flex flex-col gap-5">
                <div className="text-[14px] font-medium tracking-[0.2px] text-white">
                  {grp.head}
                </div>
                <div className="flex flex-col gap-2.5">
                  {grp.links.map((lnk) => (
                    <a
                      key={lnk.label}
                      href={lnk.href}
                      target={lnk.external ? '_blank' : undefined}
                      rel={lnk.external ? 'noreferrer' : undefined}
                      className="group inline-flex items-center gap-1 text-[14px] font-medium tracking-[0.2px] text-[#9c9c9d] transition-colors hover:text-white"
                    >
                      <span>{lnk.label}</span>
                      {lnk.external && (
                        <ArrowUpRight
                          size={11}
                          className="text-[#6a6b6c] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        />
                      )}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Horizontal Bar (nhiC3q_newsletter equivalent — Real Copyable Quick-Env Bar) */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-t border-[#1b1c1e] pt-8">
            <div className="max-w-[300px]">
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-white">
                <FuseboxRayMark size={17} />
                <span>{copy.footer.quickEnvTitle}</span>
              </div>
              <p className="mt-1 text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
                {copy.footer.quickEnvDesc}
              </p>
            </div>

            <div className="flex w-full min-w-0 max-w-[460px] items-center gap-2">
              <code className="flex-1 min-w-0 truncate rounded-[8px] border border-white/10 bg-[#0c0d0f] px-3.5 py-2.5 font-mono text-[12px] text-[#cdcece]">
                {quickEnv}
              </code>
              <button
                type="button"
                onClick={() => {
                  void copyText(quickEnv, 'env');
                }}
                className="rc-btn-dark shrink-0 min-h-[38px]"
              >
                {copiedQuickEnv ? (
                  <>
                    <Check size={14} weight="bold" className="text-emerald-400" />
                    <span>{copy.footer.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>{copy.footer.copy}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
