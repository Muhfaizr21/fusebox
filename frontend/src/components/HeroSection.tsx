import { useState } from 'react';
import { ArrowUpRight, Check, TerminalWindow } from '@phosphor-icons/react';
import { INSTALL_CLONE_CMD } from '../data/fuseboxContent';
import { useI18n } from '../i18n/I18nContext';
import { HeroStreaksCanvas } from './HeroStreaksCanvas';

export function HeroSection() {
  const [copiedBrew, setCopiedBrew] = useState(false);
  const { copy } = useI18n();

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_CLONE_CMD);
      setCopiedBrew(true);
      window.setTimeout(() => setCopiedBrew(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      id="top"
      className="isolate relative flex flex-col items-center justify-center pt-[210px] sm:pt-[265px] pb-20 mb-20 sm:mb-36"
    >
      {/* 1:1 Diagonal Stippled Crimson & Blue-Edged Light Blades */}
      <HeroStreaksCanvas />

      {/* H3BVAa_heroText */}
      <div className="relative z-10 mx-auto flex max-w-[818px] flex-col items-center px-4 text-center">
        <h1 className="max-w-[720px] text-[40px] sm:text-[56px] md:text-[64px] font-semibold leading-[1.03] tracking-[-0.025em] text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
          {copy.hero.titleLine1}
          <br />
          {copy.hero.titleLine2}
        </h1>

        <p
          className="mt-5 max-w-[540px] text-[15px] sm:text-[18px] font-normal leading-[1.5] tracking-[0.2px] text-white/95 drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]"
          style={{ textWrap: 'balance' }}
        >
          {copy.hero.subtitle}
        </p>
      </div>

      {/* EQy08a_container: Centered Silver CTA Button + Centered Subtle Monospace Trigger Underneath */}
      <div className="relative z-10 mt-10 flex flex-col items-center">
        <a href="#guide-handbook" className="rc-btn-light px-5 min-h-[42px] text-[14px]">
          <TerminalWindow size={17} weight="fill" className="text-[#2f3031]" />
          <span>{copy.hero.primaryCta}</span>
        </a>

        <button
          type="button"
          onClick={() => {
            void handleCopyCommand();
          }}
          className="mt-3.5 inline-flex items-center gap-1.5 rounded px-2 py-1 font-mono text-[12px] tracking-[0.2px] text-[#e6e6e6]/80 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {copiedBrew ? (
            <>
              <Check size={13} weight="bold" className="text-emerald-400" />
              <span className="text-emerald-300">{copy.hero.secondaryCopied}</span>
            </>
          ) : (
            <span>{copy.hero.secondaryTrigger}</span>
          )}
        </button>
      </div>

      {/* Z-xxZq_announcement: 1:1 Animated Sweeping Border Pill + 44x44 Metallic Diamond Icon */}
      <a
        href="#firewall"
        className="rc-announcement relative z-10 mt-14 sm:mt-16"
      >
        <span className="rc-announcement-ring" />

        {/* 44x44 3D Metallic Faceted Diamond Tile matching Raycast Agents icon */}
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-white/15 bg-gradient-to-b from-[#2a2c30] via-[#17181b] to-[#0c0d0f] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_4px_10px_rgba(0,0,0,0.6)]">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="fbDiamondTop" x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F5F5F7" />
                <stop offset="55%" stopColor="#9E9FA4" />
                <stop offset="100%" stopColor="#4A4B50" />
              </linearGradient>
            </defs>
            <path d="M12 3L21 12L12 21L3 12L12 3Z" fill="url(#fbDiamondTop)" />
            <path d="M12 3L21 12H12V3Z" fill="rgba(255,255,255,0.35)" />
            <path d="M12 12L21 12L12 21V12Z" fill="rgba(0,0,0,0.28)" />
          </svg>
        </span>

        <span className="flex flex-col text-left leading-[18px]">
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-white leading-[20px]">
            {copy.hero.announcementTitle}
          </span>
          <span className="inline-flex items-center gap-1 text-[13px] text-[#cdcece]/75">
            <span>{copy.hero.announcementSub}</span>
            <ArrowUpRight size={13} className="text-[#cdcece]" />
          </span>
        </span>
      </a>
    </section>
  );
}
