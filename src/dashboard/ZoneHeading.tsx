import React from 'react';

export interface ZoneHeaderProps {
  /** Zonen-Nummer wie '01', '02', '05A', '05B' (optional für unnummerierte Trenn-Zeilen) */
  num?: string;
  /** Zonen-Titel ohne Nummer (z. B. 'Lebenszeit & Opportunität') */
  title: string;
  /** Optionale Anker-ID für Sprung-Scrolls */
  id?: string;
  /** Optionaler Zusatz rechts neben der auslaufenden Kupfer-Linie (z. B. Tab 06 Summary) */
  right?: React.ReactNode;
  /** Zusätzliche Klassen am äußeren Container (z. B. 'hidden lg:flex', 'pt-2', 'scroll-mt-28') */
  className?: string;
}

/**
 * Einheitliche Quiet-Luxury-Zonen-Überschrift über alle 13 Tabs (Desktop & Mobile):
 * Kupfer-Nummer (`#e0937a`) + dezenter Trenner + Champagner-Creme-Titel + auslaufende Kupfer-Haarlinie.
 */
export const ZoneHeader: React.FC<ZoneHeaderProps> = ({
  num,
  title,
  id,
  right,
  className = 'scroll-mt-24 pt-1',
}) => {
  const hasHiddenClass = /\bhidden\b/.test(className);
  const displayClass = hasHiddenClass ? '' : 'flex';

  const labelEl = (
    <span className="min-w-0 inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0 text-[11px] font-medium uppercase leading-snug tracking-[0.14em]">
      {num && (
        <>
          <span className="wb-print-accent shrink-0 font-semibold tabular-nums text-[#e0937a]">
            {num}
          </span>
          <span aria-hidden="true" className="shrink-0 text-[#e0937a]/45">
            ·
          </span>
        </>
      )}
      <span className="wb-print-accent min-w-0 text-[#efe7dd]/80">{title}</span>
    </span>
  );

  const lineEl = (
    <span
      aria-hidden="true"
      className="h-px flex-1 min-w-[24px] bg-gradient-to-r from-[#e0937a]/35 via-[#e0937a]/[0.12] to-transparent"
    />
  );

  if (right) {
    return (
      <div
        id={id}
        className={`${displayClass} min-w-0 flex-col lg:flex-row lg:items-center gap-x-3 gap-y-1 ${className}`.trim()}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          {labelEl}
          {lineEl}
        </div>
        <div className="shrink-0 max-w-full">{right}</div>
      </div>
    );
  }

  return (
    <div
      id={id}
      className={`${displayClass} min-w-0 items-center gap-2.5 sm:gap-3 ${className}`.trim()}
    >
      {labelEl}
      {lineEl}
    </div>
  );
};

/** Zerlegt einen bestehenden String wie '01 · Lebenszeit & Opportunität' sauber in { num, title }. */
export const splitZoneLabel = (label: string): { num?: string; title: string } => {
  const match = label.match(/^(\d+[A-Z]?)\s*·\s*(.+)$/);
  if (match) {
    return { num: match[1], title: match[2].trim() };
  }
  return { title: label.trim() };
};
