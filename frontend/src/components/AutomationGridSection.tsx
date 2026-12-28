import { useState } from 'react';
import { Check, Command, FileCode, Power, TerminalWindow } from '@phosphor-icons/react';
import { FULL_YAML_CONFIG } from '../data/fuseboxContent';
import { useI18n } from '../i18n/I18nContext';
import { FuseboxRayMark } from './Navbar';

export function AutomationGridSection() {
  const { copy } = useI18n();
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [copiedCli, setCopiedCli] = useState<string | null>(null);

  const handleCopyYaml = async () => {
    try {
      await navigator.clipboard.writeText(FULL_YAML_CONFIG);
      setCopiedYaml(true);
      window.setTimeout(() => setCopiedYaml(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyCli = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCli(cmd);
      window.setTimeout(() => setCopiedCli((p) => (p === cmd ? null : p)), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <section id="automation" className="py-24 sm:py-32">
      <div className="mx-auto max-w-[1204px] px-6">
        {/* Centered .U5mb2W_large Heading (1:1 Raycast Section 6: "Don't repeat yourself.") */}
        <div className="mx-auto max-w-[510px] text-center">
          <h2 className="text-[28px] sm:text-[32px] font-medium tracking-[0.2px] text-white">
            {copy.automation.heading}
          </h2>
          <p className="mt-3 text-[17px] sm:text-[18px] leading-[1.5] text-[#6a6b6c]">
            {copy.automation.subheading}
          </p>
        </div>

        {/* 1 Top Full-Width + 2 Bottom Equal Cards Grid (frj_5G_grid) */}
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* TOP FULL-WIDTH CARD (frj_5G_topWrapper with blue glass atmospheric glow) */}
          <div className="isolate relative lg:col-span-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 z-0 blur-2xl opacity-80"
              style={{
                background:
                  'radial-gradient(65% 55% at 72% 45%, rgba(86, 194, 255, 0.16) 0%, transparent 75%)',
              }}
            />
            <div className="rc-auto-card relative z-10 grid grid-cols-1 lg:grid-cols-[380px_1fr] items-center gap-6 p-6 sm:p-8">
              {/* Left Description (frj_5G_description) */}
              <div className="min-w-0 flex flex-col items-start gap-3">
                <h3 className="inline-flex items-center gap-2.5 text-[18px] font-normal text-white">
                  <FileCode size={22} className="text-[#56c2ff]" />
                  <span>{copy.automation.policyTitle}</span>
                </h3>
                <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
                  {copy.automation.policyDescLead}{' '}
                  <code className="font-mono text-white">fusebox.yaml</code>{' '}
                  {copy.automation.policyDescTail}
                </p>
              </div>

              {/* Right Floating YAML Completion Showcase (OvGovq_snippetsShowcase) */}
              <div className="rc-window min-w-0 p-5">
                <div className="text-xs font-mono text-[#9c9c9d]"># ./fusebox init</div>
                <pre className="mt-2.5 overflow-x-auto rounded-lg bg-[#56c2ff]/[0.07] border border-[#56c2ff]/20 p-3.5 font-mono text-[12px] leading-relaxed text-[#e6e6e6]">
                  <code>{`budget:
  daily_limit_usd: 5.00
  soft_warning_percent: 80
  mode: "hard_block"
  projects:
    customer-support-bot: 2.50
firewall:
  loop_detection: { enabled: true, max_identical_requests: 5, window_seconds: 10 }
  max_input_tokens: 32000`}</code>
                </pre>
                <div className="mt-4 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#6a6b6c]">
                    privacy.redact_prompts: true
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyYaml();
                    }}
                    className="rc-btn-light text-xs min-h-[34px] px-3.5"
                  >
                    {copiedYaml ? (
                      <>
                        <Check size={14} weight="bold" />
                        <span>{copy.automation.copiedYaml}</span>
                      </>
                    ) : (
                      <span>{copy.automation.copyYaml}</span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* BOTTOM-LEFT CARD — Quicklinks / CLI Launcher Window (frj_5G_left) */}
          <div className="rc-auto-card min-w-0 flex flex-col justify-between p-6 sm:p-7 gap-6">
            <div className="rc-window overflow-hidden">
              {/* Mini Launcher Header */}
              <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <FuseboxRayMark size={17} />
                  <span className="font-mono text-[13px] text-white">fusebox</span>
                  <span className="h-4 w-[2px] bg-[#ff6363]" />
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#6a6b6c]">
                  <span>CLI</span>
                  <kbd className="rc-kbd">⇥</kbd>
                </span>
              </div>

              {/* Results Group */}
              <div className="p-2.5">
                <div className="px-2 py-1 text-[11px] font-medium text-[#6a6b6c]">
                  {copy.automation.cliHeader}
                </div>
                <div className="space-y-1">
                  {copy.automation.cliSubcommands.map((item) => (
                    <button
                      key={item.cmd}
                      type="button"
                      onClick={() => {
                        void handleCopyCli(item.cmd);
                      }}
                      className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <TerminalWindow size={16} className="text-[#ff6363] shrink-0" />
                        <span className="font-mono text-[12.5px] text-white shrink-0">
                          {item.cmd}
                        </span>
                        <span className="text-[12px] text-[#6a6b6c] truncate">{item.sub}</span>
                      </div>
                      <span className="text-[11px] font-mono text-[#9c9c9d] shrink-0">
                        {copiedCli === item.cmd ? copy.automation.copiedTag : item.tag}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mini Window Footer Pill Bar (WlhA6W_footer) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#0b0c0f] px-3.5 py-2 text-[11px] text-[#9c9c9d]">
                <span>.fusebox/admin.token (0600)</span>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-white">
                    {copy.automation.copyAction} <kbd className="rc-kbd">↵</kbd>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {copy.automation.consoleAction} <kbd className="rc-kbd">⌘</kbd>
                    <kbd className="rc-kbd">K</kbd>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 max-w-[400px]">
              <h3 className="inline-flex items-center gap-2 text-[18px] font-normal text-white">
                <TerminalWindow size={20} className="text-[#cdcece]" />
                <span>{copy.automation.cliTitle}</span>
              </h3>
              <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
                {copy.automation.cliDesc}
              </p>
            </div>
          </div>

          {/* BOTTOM-RIGHT CARD — 3 Physical Sculpted Hotkey Caps (frj_5G_right) */}
          <div className="rc-auto-card min-w-0 flex flex-col justify-between p-6 sm:p-7 gap-6">
            <div className="flex flex-1 items-center justify-center py-10 overflow-x-auto">
              <div className="flex items-center gap-3">
                <div style={{ width: 96 }} className="rc-mac-key items-end text-right">
                  <span className="text-[16px] text-[#9c9c9d]">⌥</span>
                  <span className="text-[16px] font-medium text-[#e6e6e6]">fusebox</span>
                </div>
                <span className="text-xl font-mono text-[#6a6b6c]">+</span>
                <div style={{ width: 118 }} className="rc-mac-key rc-mac-key-glow items-end text-right">
                  <Command size={18} className="text-[#ffcdcd]" />
                  <span className="text-[17px] font-semibold text-white">kill</span>
                </div>
                <span className="text-xl font-mono text-[#6a6b6c]">+</span>
                <div style={{ width: 88 }} className="rc-mac-key items-center justify-center">
                  <span className="m-auto text-[26px] font-medium text-white">↵</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 max-w-[400px]">
              <h3 className="inline-flex items-center gap-2 text-[18px] font-normal text-white">
                <Power size={20} className="text-[#ff6363]" />
                <span>{copy.automation.killTitle}</span>
              </h3>
              <p className="text-[14px] font-medium leading-[1.6] text-[#9c9c9d]">
                {copy.automation.killDescLead}{' '}
                <code className="font-mono text-white">fusebox resume</code>
                {copy.automation.killDescTail}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
