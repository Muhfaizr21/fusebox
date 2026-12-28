import { Cpu, Gauge, LockKey, PlugsConnected, TerminalWindow } from '@phosphor-icons/react';
import { useI18n } from '../i18n/I18nContext';

function DimKey({
  top,
  main,
  width = 102,
  align = 'center',
  largeLetter = false,
}: {
  top?: string;
  main: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
  largeLetter?: boolean;
}) {
  const alignCls =
    align === 'left'
      ? 'items-start text-left'
      : align === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  return (
    <div style={{ width }} className={`rc-mac-key rc-mac-key-dim ${alignCls}`}>
      {largeLetter ? (
        <div className="m-auto text-[28px] font-medium text-[#cdcece]">{main}</div>
      ) : (
        <>
          <div className="text-[15px] text-[#9c9c9d]">{top ?? ''}</div>
          <div className="text-[17px] font-medium text-[#e6e6e6]">{main}</div>
        </>
      )}
    </div>
  );
}

export function KeyboardMetricsSection() {
  const { copy } = useI18n();
  return (
    <section id="benchmarks" className="relative overflow-hidden py-20 sm:py-28">
      <div className="mx-auto grid max-w-[1204px] grid-cols-1 lg:grid-cols-[380px_1fr] items-center gap-12 lg:gap-16 px-6">
        {/* Left Copy Column (o1EREW_text) */}
        <div className="min-w-0 flex flex-col items-start gap-7 max-w-[340px]">
          <div className="text-[20px] font-medium leading-[1.45] tracking-[0.2px]">
            <h2 className="text-white">{copy.keyboard.heading}</h2>
            <p className="text-[#6a6b6c] mt-1">
              {copy.keyboard.subheading}
            </p>
          </div>

          <a href="#guide-handbook" className="rc-btn-light">
            <TerminalWindow size={15} weight="fill" className="text-[#2f3031]" />
            <span>{copy.keyboard.cta}</span>
          </a>
        </div>

        {/* Right Full Physical MacBook Keyboard Matrix (o1EREW_keyboard + h8MSgW_keyboard) */}
        <div
          aria-label="fusebox performance pillars embedded in physical keyboard grid"
          className="isolate min-w-0 overflow-hidden py-3 pl-2"
          style={{
            WebkitMaskImage:
              'radial-gradient(95% 74% at 22% 48%, #d9d9d9 22%, rgba(217,217,217,0) 86%)',
            maskImage:
              'radial-gradient(95% 74% at 22% 48%, #d9d9d9 22%, rgba(217,217,217,0) 86%)',
          }}
        >
          <div className="flex flex-col gap-3">
            {/* Row 1: esc + F1..F8 */}
            <div className="flex flex-nowrap gap-3">
              <DimKey main="esc" width={154} align="left" />
              <DimKey top="☀" main="F1" />
              <DimKey top="☀" main="F2" />
              <DimKey top="⌘" main="F3" />
              <DimKey top="⌕" main="F4" />
              <DimKey top="●" main="F5" />
              <DimKey top="☾" main="F6" />
              <DimKey top="◁◁" main="F7" />
              <DimKey top="▷" main="F8" />
            </div>

            {/* Row 2: § 1 2 3 4 5 6 7 8 */}
            <div className="flex flex-nowrap gap-3">
              <DimKey top="±" main="§" />
              <DimKey top="!" main="1" />
              <DimKey top="@" main="2" />
              <DimKey top="#" main="3" />
              <DimKey top="$" main="4" />
              <DimKey top="%" main="5" />
              <DimKey top="^" main="6" />
              <DimKey top="&" main="7" />
              <DimKey top="*" main="8" />
            </div>

            {/* Row 3: tab + [GLOWING KEY 1: Fast] + [GLOWING KEY 2: Drop-in] + E R T Y U */}
            <div className="flex flex-nowrap gap-3">
              <DimKey main="⇥" width={150} align="left" />

              {/* Wide Illuminated Feature Keycap 1 */}
              <div style={{ width: 186 }} className="rc-mac-key rc-mac-key-glow">
                <Gauge size={21} weight="bold" className="text-[#ffcdcd]" />
                <div className="text-[14.5px] leading-[1.28]">
                  <strong className="font-semibold text-white">{copy.keyboard.keys.fastTitle}</strong>{' '}
                  <span className="text-[#e6c4c4]">{copy.keyboard.keys.fastSub}</span>
                </div>
              </div>

              {/* Wide Illuminated Feature Keycap 2 */}
              <div style={{ width: 214 }} className="rc-mac-key rc-mac-key-glow">
                <PlugsConnected size={21} weight="bold" className="text-[#ffcdcd]" />
                <div className="text-[14.5px] leading-[1.28]">
                  <strong className="font-semibold text-white">{copy.keyboard.keys.dropInTitle}</strong>{' '}
                  <span className="text-[#e6c4c4]">{copy.keyboard.keys.dropInSub}</span>
                </div>
              </div>

              <DimKey main="E" largeLetter />
              <DimKey main="R" largeLetter />
              <DimKey main="T" largeLetter />
              <DimKey main="Y" largeLetter />
            </div>

            {/* Row 4: [GLOWING KEY 3: Private] + [GLOWING KEY 4: Solid] + S D F G H J */}
            <div className="flex flex-nowrap gap-3">
              {/* Wide Illuminated Feature Keycap 3 */}
              <div style={{ width: 214 }} className="rc-mac-key rc-mac-key-glow">
                <LockKey size={21} weight="bold" className="text-[#ffcdcd]" />
                <div className="text-[14.5px] leading-[1.28]">
                  <strong className="font-semibold text-white">{copy.keyboard.keys.privateTitle}</strong>{' '}
                  <span className="text-[#e6c4c4]">{copy.keyboard.keys.privateSub}</span>
                </div>
              </div>

              {/* Wide Illuminated Feature Keycap 4 */}
              <div style={{ width: 186 }} className="rc-mac-key rc-mac-key-glow">
                <Cpu size={21} weight="bold" className="text-[#ffcdcd]" />
                <div className="text-[14.5px] leading-[1.28]">
                  <strong className="font-semibold text-white">{copy.keyboard.keys.solidTitle}</strong>{' '}
                  <span className="text-[#e6c4c4]">{copy.keyboard.keys.solidSub}</span>
                </div>
              </div>

              <DimKey main="S" largeLetter />
              <DimKey main="D" largeLetter />
              <DimKey main="F" largeLetter />
              <DimKey main="G" largeLetter />
              <DimKey main="H" largeLetter />
            </div>

            {/* Row 5: shift ~ Z X C V B N M */}
            <div className="flex flex-nowrap gap-3">
              <DimKey main="⇧" width={132} align="left" />
              <DimKey top="~" main="`" />
              <DimKey main="Z" largeLetter />
              <DimKey main="X" largeLetter />
              <DimKey main="C" largeLetter />
              <DimKey main="V" largeLetter />
              <DimKey main="B" largeLetter />
              <DimKey main="N" largeLetter />
            </div>

            {/* Row 6: fn control option command [spacebar] */}
            <div className="flex flex-nowrap gap-3">
              <DimKey top="fn" main="fn" align="left" />
              <DimKey top="ctrl" main="control" align="right" />
              <DimKey top="opt" main="option" align="right" />
              <DimKey top="cmd" main="command" width={134} align="right" />
              <DimKey main="" width={420} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
