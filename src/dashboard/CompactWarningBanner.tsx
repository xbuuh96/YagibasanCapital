import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, Info } from 'lucide-react';

export interface CompactWarningBannerProps {
  /** 'caution' = gedämpftes Terrakotta (#c96a61), 'hint' = warmes Bronze (#d8a47f) */
  tone?: 'caution' | 'hint';
  /** Kurzes 1-Zeilen-Fazit im eingeklappten Zustand */
  summary: React.ReactNode;
  /** Vollständiger Erklärungstext + optionaler voller Aktions-Button beim Aufklappen */
  children: React.ReactNode;
  /** Optionaler kurzer Quick-Action-Chip rechts neben "Details" (eingeklappt) */
  quickActionLabel?: string;
  onQuickAction?: () => void;
  /** Auf Desktop (>= lg) standardmäßig aufgeklappt lassen? */
  defaultOpenDesktop?: boolean;
  /** Auf Mobil (< lg) standardmäßig aufgeklappt? (Standard: false = schlanker 1-Zeiler) */
  defaultOpenMobile?: boolean;
  className?: string;
}

/**
 * Ruhiger, platzsparender Hinweis-/Warnstreifen:
 * - Auf Mobil standardmäßig exakt 1 Zeile (min-h-[42px]) mit optionalem Quick-Action-Chip & „Details ▾“
 * - Auf Desktop optional direkt offen (defaultOpenDesktop), damit keine Info verloren geht
 */
export const CompactWarningBanner: React.FC<CompactWarningBannerProps> = ({
  tone = 'caution',
  summary,
  children,
  quickActionLabel,
  onQuickAction,
  defaultOpenDesktop = true,
  defaultOpenMobile = false,
  className = '',
}) => {
  const [openMobile, setOpenMobile] = useState(defaultOpenMobile);
  const [openDesktop, setOpenDesktop] = useState(defaultOpenDesktop);

  const isCaution = tone === 'caution';
  const boxCls = isCaution
    ? 'border-[#c96a61]/35 bg-[#c96a61]/[0.08] text-[#f4ede3]'
    : 'border-[#d8a47f]/35 bg-[#d8a47f]/[0.08] text-[#f4ede3]';
  const iconCls = isCaution ? 'text-[#c96a61]' : 'text-[#d8a47f]';
  const summaryCls = isCaution ? 'text-[#e8a49d]' : 'text-[#e4be9f]';
  const chipCls = isCaution
    ? 'border-[#c96a61]/45 bg-[#c96a61]/15 text-[#f4ede3] hover:bg-[#c96a61]/25'
    : 'border-[#d8a47f]/45 bg-[#d8a47f]/15 text-[#f4ede3] hover:bg-[#d8a47f]/25';

  const Icon = isCaution ? AlertTriangle : Info;

  return (
    <div className={`rounded-xl border overflow-hidden ${boxCls} ${className}`}>
      {/* Mobile Header (< lg) */}
      <div className="lg:hidden min-h-[42px] px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={openMobile}
          onClick={() => setOpenMobile((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
        >
          <Icon className={`h-3.5 w-3.5 shrink-0 ${iconCls}`} />
          <span className={`min-w-0 flex-1 text-[11.5px] leading-tight font-medium tabular-nums ${summaryCls}`}>
            {summary}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-1.5">
          {quickActionLabel && onQuickAction && !openMobile && (
            <button
              type="button"
              onClick={onQuickAction}
              className={`inline-flex min-h-[30px] items-center rounded-lg border px-2 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${chipCls}`}
            >
              {quickActionLabel}
            </button>
          )}
          <button
            type="button"
            aria-expanded={openMobile}
            onClick={() => setOpenMobile((prev) => !prev)}
            className={`inline-flex min-h-[30px] items-center gap-0.5 rounded-lg px-1.5 text-[11px] font-medium transition cursor-pointer bg-transparent border-0 whitespace-nowrap ${summaryCls}`}
          >
            <span>{openMobile ? 'Weniger' : 'Details'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                openMobile ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile Details (< lg) */}
      {openMobile && (
        <div className="lg:hidden border-t border-white/[0.08] px-3 py-2.5 text-[12px] leading-relaxed text-[#f4ede3]/85">
          {children}
        </div>
      )}

      {/* Desktop Header + Body (>= lg) */}
      <div className="hidden lg:block">
        {defaultOpenDesktop ? (
          <div className="px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] leading-relaxed">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconCls}`} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className={`font-semibold tabular-nums ${summaryCls}`}>{summary}</div>
              <div className="text-[#f4ede3]/85">{children}</div>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              aria-expanded={openDesktop}
              onClick={() => setOpenDesktop((prev) => !prev)}
              className="w-full min-h-[42px] px-3.5 py-2 flex items-center justify-between gap-3 text-left bg-transparent border-0 cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon className={`h-4 w-4 shrink-0 ${iconCls}`} />
                <span className={`truncate text-[12px] font-medium tabular-nums ${summaryCls}`}>
                  {summary}
                </span>
              </span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${summaryCls}`}>
                <span>{openDesktop ? 'Weniger' : 'Details'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    openDesktop ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>
            {openDesktop && (
              <div className="border-t border-white/[0.08] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#f4ede3]/85">
                {children}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
