import { useState } from 'react';
import { Check, Copy, Lightning } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

const CHAPTER_META: Record<string, { ribbonRgb: string; codeBlock: string }> = {
  'build-boot': {
    ribbonRgb: '215, 42, 42',
    codeBlock: `git clone https://github.com/Muhfaizr21/fusebox.git
cd fusebox && make build
./fusebox init && ./fusebox start`,
  },
  'openai-route': {
    ribbonRgb: '45, 118, 235',
    codeBlock: `export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openai"

# Optional attribution headers:
# X-Fusebox-Project: customer-support-bot
# X-Fusebox-User: user-123`,
  },
  'anthropic-route': {
    ribbonRgb: '217, 119, 87',
    codeBlock: `export ANTHROPIC_BASE_URL="http://127.0.0.1:8080/v1/anthropic"

# SDK calls https://api.anthropic.com/v1/messages
# transparently through 127.0.0.1:8080`,
  },
  'gemini-openrouter': {
    ribbonRgb: '16, 185, 129',
    codeBlock: `export GOOGLE_GEMINI_BASE_URL="http://127.0.0.1:8080/v1/gemini"
export OPENAI_BASE_URL="http://127.0.0.1:8080/v1/openrouter"`,
  },
  'yaml-policy': {
    ribbonRgb: '139, 92, 246',
    codeBlock: `budget:
  daily_limit_usd: 5.00
  projects:
    support-bot: 2.50
  models:
    o1: 2.00`,
  },
  'cli-webhooks': {
    ribbonRgb: '245, 158, 11',
    codeBlock: `./fusebox status
./fusebox kill
./fusebox resume
./fusebox reset`,
  },
  'prod-hardening': {
    ribbonRgb: '86, 194, 255',
    codeBlock: `export FUSEBOX_ADMIN_TOKEN="$(openssl rand -hex 24)"
./fusebox start -config fusebox.yaml`,
  },
};

export function GuideWallAndStageSection() {
  const { copy } = useI18n();
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState(false);

  const chapters = copy.guide.chapters;
  const chapter = chapters[activeIdx] ?? chapters[0]!;
  const meta = CHAPTER_META[chapter.id] ?? { ribbonRgb: '215, 42, 42', codeBlock: '' };

  const toggleTask = (taskKey: string) => {
    setCheckedMap((prev) => ({
      ...prev,
      [taskKey]: !(prev[taskKey] ?? true),
    }));
  };

  const handleCopyChapterCode = async () => {
    try {
      await navigator.clipboard.writeText(meta.codeBlock);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section id="guide-handbook" className="py-24 sm:py-32">
      <div className="mx-auto flex max-w-[1204px] flex-col lg:flex-row items-center justify-between gap-12 px-6">
        {/* LEFT COLUMN — Interactive Dimmed Sentence Wall (qipMHW_left + qipMHW_wall) */}
        <div className="flex flex-1 min-w-0 flex-col gap-12 max-w-[440px]">
          <div className="text-[22px] sm:text-[25px] font-medium leading-[1.58] tracking-[0.2px] text-[#434345]">
            <span className="text-white">{copy.guide.wallHeading}</span>
            {chapters.map((ch, idx) => {
              const isCurrent = idx === activeIdx;
              return (
                <span key={ch.id}>
                  <button
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`inline text-left font-medium transition-colors focus-visible:outline-none focus-visible:underline ${
                      isCurrent ? 'text-white' : 'text-[#434345] hover:text-[#9c9c9d]'
                    }`}
                    style={
                      isCurrent
                        ? { textShadow: '0 0 20px rgba(154, 170, 255, 0.65)' }
                        : undefined
                    }
                  >
                    {ch.wallPhrase}.
                  </button>{' '}
                </span>
              );
            })}
          </div>

          {/* Active Chapter Badge + Description (qipMHW_feature) */}
          <div className="flex flex-col items-start gap-2.5 max-w-[340px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#141518] px-3 py-1 text-xs font-medium text-white">
              <Lightning size={13} weight="fill" className="text-[#ff6363]" />
              {chapter.badgeTitle}
            </span>
            <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
              {chapter.subtitle}{' '}
              <button
                type="button"
                onClick={() => setActiveIdx((prev) => (prev + 1) % chapters.length)}
                className="text-white underline underline-offset-4 hover:text-[#ff8a8a]"
              >
                {copy.guide.nextStep}
              </button>
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN — Glowing Ribbon Stage + Interactive macOS Handbook Editor (qipMHW_right + AyiUca_root) */}
        <div className="flex flex-col items-center w-full min-w-0 lg:w-auto">
          <div
            style={{
              boxShadow: `-60px -40px 50px -50px rgba(${meta.ribbonRgb}, 0.14)`,
            }}
            className="relative w-full max-w-[560px] rounded-[18px] border border-white/[0.08] bg-[#0a0b0e] p-4 sm:p-8 overflow-hidden transition-shadow duration-300"
          >
            {/* Dynamic Atmospheric Ribbon Glow (qipMHW_ribbon) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -left-16 h-[380px] w-[380px] rounded-full blur-3xl transition-all duration-500"
              style={{
                background: `radial-gradient(circle, rgba(${meta.ribbonRgb}, 0.34) 0%, transparent 70%)`,
              }}
            />

            {/* Floating macOS Notes / Guide Window (AyiUca_root) */}
            <div className="rc-window relative mx-auto w-full max-w-[430px] min-h-[440px] flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  </div>
                  <span className="min-w-0 truncate text-[13px] font-medium text-white/60">
                    {chapter.windowTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyChapterCode();
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-mono text-[#cdcece] hover:bg-white/[0.1] hover:text-white"
                  >
                    {copiedCode ? (
                      <>
                        <Check size={12} weight="bold" className="text-emerald-400" />
                        <span>{copy.guide.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>{copy.guide.copy}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4 text-[14px] leading-[1.48]">
                  <h3 className="text-[21px] font-semibold tracking-[-0.15px] text-white">
                    {chapter.heading}
                  </h3>
                  <p className="mt-2 text-[13.5px] text-[#cdcece]/85">{chapter.intro}</p>

                  <h4 className="mt-4 text-[15px] font-semibold text-white">
                    {chapter.sectionLabel}
                  </h4>
                  <ul className="mt-2 space-y-2">
                    {chapter.tasks.map((task, tIdx) => {
                      const key = `${chapter.id}-${tIdx}`;
                      const checked = checkedMap[key] ?? true;
                      return (
                        <li key={key} className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => toggleTask(key)}
                            aria-label={`Toggle ${task}`}
                            className="mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-[4px] border-[1.5px] border-[#ff6363]"
                          >
                            {checked && (
                              <span className="h-2 w-2 rounded-[2px] bg-[#ff6363]" />
                            )}
                          </button>
                          <span
                            className={`text-[13px] ${
                              checked ? 'text-white/80' : 'text-white/45 line-through'
                            }`}
                          >
                            {task}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <pre className="mt-4 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#07080a] p-3 font-mono text-[11.5px] leading-relaxed text-[#e6e6e6]">
                    <code>{meta.codeBlock}</code>
                  </pre>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[12px] font-mono tabular-nums text-white/35">
                <span>fusebox v0.1.0</span>
                <span>{chapter.footerMeta}</span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex w-[260px] items-center gap-1.5">
            {chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                aria-label={`Go to ${ch.badgeTitle}`}
                onClick={() => setActiveIdx(idx)}
                className="group py-2 flex-1"
              >
                <span
                  className={`block h-[2px] w-full rounded-full transition-colors ${
                    idx === activeIdx
                      ? 'bg-[#eca5a7]'
                      : 'bg-[#452324] group-hover:bg-[#7c3b3d]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
