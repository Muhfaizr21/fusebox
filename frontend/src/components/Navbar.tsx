import { useState } from 'react';
import { TerminalWindow } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

/** Clean geometric diamond-ray mark matching Raycast's 24x24 red emblem proportions */
export function FuseboxRayMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 2.2L21.8 12L12 21.8L2.2 12L12 2.2Z"
        stroke="#FF6363"
        strokeWidth="1.8"
      />
      <path
        d="M12.7 6.8L8.6 12.4H12.2L11.3 17.2L15.4 11.6H11.8L12.7 6.8Z"
        fill="#FF6363"
      />
    </svg>
  );
}

function LanguageSwitch() {
  const { lang, setLang, copy } = useI18n();
  return (
    <div
      role="group"
      aria-label={copy.nav.langAria}
      className="inline-flex items-center rounded-[8px] border border-white/10 bg-[#111214]/90 p-0.5 font-mono text-[11px]"
    >
      {(['en', 'id'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            aria-pressed={active}
            className={`rounded-[6px] px-2 py-1 font-medium uppercase transition-colors ${
              active
                ? 'bg-white/[0.14] text-white'
                : 'text-[#9c9c9d] hover:text-white'
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { copy } = useI18n();

  return (
    <div className="fixed top-0 left-0 right-0 z-50 flex justify-center px-4 pt-4">
      <div className="w-full max-w-[1204px]">
        <header className="rc-navbar relative flex items-center justify-between px-5 sm:px-7">
          {/* Left Logo (pSp8Ga_logoContainer) */}
          <a
            href="#top"
            className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-md"
          >
            <FuseboxRayMark size={22} />
            <span>fusebox</span>
          </a>

          {/* Center 8 Links (pSp8Ga_navigation) */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
            {copy.nav.links.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-[14px] font-medium tracking-[0.2px] text-[#9c9c9d] transition-colors hover:text-white"
              >
                <span>{item.label}</span>
                {item.isNew && <span className="rc-tag-new">{copy.nav.newTag}</span>}
              </a>
            ))}
          </nav>

          {/* Right Secondary Actions (Language Switch + Console + Install) */}
          <div className="hidden sm:flex items-center gap-3.5">
            <LanguageSwitch />
            <a
              href="http://127.0.0.1:8080/ui/"
              target="_blank"
              rel="noreferrer"
              className="text-[14px] font-medium tracking-[0.2px] text-[#9c9c9d] transition-colors hover:text-white"
            >
              {copy.nav.console}
            </a>
            <a href="#guide-handbook" className="rc-btn-light">
              <TerminalWindow size={15} weight="fill" className="text-[#2f3031]" />
              <span>{copy.nav.install}</span>
            </a>
          </div>

          {/* Mobile Toggle + Language Switch */}
          <div className="flex lg:hidden items-center gap-2">
            <div className="sm:hidden">
              <LanguageSwitch />
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Toggle navigation"
              className="relative flex h-9 w-9 items-center justify-center rounded-md text-white/90"
            >
              <span className="sr-only">Menu</span>
              <div className="relative h-3.5 w-5">
                <span
                  className={`absolute left-0 h-[1.5px] w-full bg-white transition-transform duration-300 ${
                    menuOpen ? 'top-1.5 -rotate-45' : 'top-0'
                  }`}
                />
                <span
                  className={`absolute left-0 top-1.5 h-[1.5px] w-full bg-white transition-opacity duration-200 ${
                    menuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`absolute left-0 h-[1.5px] w-full bg-white transition-transform duration-300 ${
                    menuOpen ? 'top-1.5 rotate-45' : 'top-3'
                  }`}
                />
              </div>
            </button>
          </div>
        </header>

        {menuOpen && (
          <div className="mt-2 rounded-2xl border border-white/10 bg-[#0c0d0f]/95 p-4 backdrop-blur-xl lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {copy.nav.links.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#cdcece] hover:bg-white/5 hover:text-white"
                >
                  <span>{item.label}</span>
                  {item.isNew && <span className="rc-tag-new">{copy.nav.newTag}</span>}
                </a>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-3 sm:hidden">
              <a
                href="http://127.0.0.1:8080/ui/"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-[#cdcece]"
              >
                {copy.nav.openConsole}
              </a>
              <a
                href="#guide-handbook"
                onClick={() => setMenuOpen(false)}
                className="rc-btn-light"
              >
                <TerminalWindow size={15} weight="fill" />
                <span>{copy.nav.install}</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
