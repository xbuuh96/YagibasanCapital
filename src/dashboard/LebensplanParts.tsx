import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, TrendingUp, Pause, ArrowDownRight } from 'lucide-react';
import {
  SURFACE_TOOL,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { getCheckStatusMeta } from './MobileTabHelpers';
import type { LifeEvent, RentVsBuyConfig } from './LebensplanTab';

export const INFLATION_RATE = 0.02;

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mär',
  'Apr',
  'Mai',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Okt',
  'Nov',
  'Dez',
] as const;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const formatEuro = (value: number): string => {
  const rounded = Math.round(value);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(abs);
  return rounded < 0 ? `\u2212${formatted}` : formatted;
};

export const formatIntegerDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(value) ? value : 0)
  );

export const formatAxisEuro = (value: number): string => {
  if (Math.abs(value) < 1) return '0 €';
  const sign = value < 0 ? '\u2212' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)} Mio.`;
  }
  if (abs >= 1000) {
    return `${sign}${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(abs / 1000)}k €`;
  }
  return `${sign}${Math.round(abs)} €`;
};

export const formatPercent = (value: number, maxDec = 2, minDec = 2): string => {
  const safeMax = Math.max(0, Math.min(20, Math.round(maxDec)));
  const safeMin = Math.max(0, Math.min(safeMax, Math.round(minDec)));
  return `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: safeMin,
    maximumFractionDigits: safeMax,
  }).format(value)} %`;
};

export const formatYearsMonths = (months: number): string => {
  const abs = Math.abs(Math.round(months));
  if (abs === 0) return '0 Mt.';
  const y = Math.floor(abs / 12);
  const m = abs % 12;
  if (y === 0) return `${m} Mt.`;
  if (m === 0) return `${y} J. · 0 Mt.`;
  return `${y} J. · ${m} Mt.`;
};

export const formatAgeWithMonths = (baseAge: number, monthsFromNow: number | null): string => {
  if (monthsFromNow === null) return '> Alter 85';
  const totalM = Math.round(baseAge * 12 + monthsFromNow);
  const y = Math.floor(totalM / 12);
  const m = totalM % 12;
  return m === 0 ? `Alter ${y} J.` : `Alter ${y} J. ${m} Mt.`;
};

export const formatAgeShort = (baseAge: number, monthsFromNow: number | null): string => {
  if (monthsFromNow === null) return '> 85 J.';
  const totalM = Math.round(baseAge * 12 + monthsFromNow);
  const y = Math.floor(totalM / 12);
  const m = totalM % 12;
  return m === 0 ? `${y} J.` : `${y} J. ${m} Mt.`;
};

export const niceScaleMax = (rawMax: number): number => {
  const safe = Math.max(1000, rawMax);
  const target = safe * 1.05;
  let step = 1000;
  if (target >= 2_000_000) step = 500_000;
  else if (target >= 1_000_000) step = 200_000;
  else if (target >= 500_000) step = 100_000;
  else if (target >= 200_000) step = 50_000;
  else if (target >= 50_000) step = 25_000;
  else if (target >= 10_000) step = 5_000;
  return Math.ceil(target / step) * step;
};

export const eventStartMonthOffset = (ev: LifeEvent, currentAge: number): number => {
  const sm = clamp(typeof ev.startMonth === 'number' ? ev.startMonth : 0, 0, 11);
  return Math.max(0, Math.round((ev.startAge - currentAge) * 12) + sm);
};

export const eventCalendarLabel = (ev: LifeEvent, currentAge: number): string => {
  const [openMobile, setOpenMobile] = useState<boolean>(false);
  const baseYear = new Date().getFullYear();
  const sm = clamp(typeof ev.startMonth === 'number' ? ev.startMonth : 0, 0, 11);
  const calYear = baseYear + Math.round(ev.startAge - currentAge);
  return sm > 0 ? `${MONTH_NAMES_SHORT[sm]} ${calYear}` : `${calYear}`;
};

export const sortEventsChronologically = (
  events: LifeEvent[],
  currentAge: number
): LifeEvent[] =>
  [...events].sort((a, b) => {
    const da = eventStartMonthOffset(a, currentAge);
    const db = eventStartMonthOffset(b, currentAge);
    if (da !== db) return da - db;
    return a.title.localeCompare(b.title, 'de');
  });

// --- 2-Zeilen-Segmented-Control (1:1 Design aus Kosten-Röntgen) ---
interface ReturnBasisSegmentedProps {
  useInvested: boolean;
  totalReturn: number;
  investedReturn: number;
  onChange: (useInvested: boolean) => void;
}

export const ReturnBasisSegmented: React.FC<ReturnBasisSegmentedProps> = ({
  useInvested,
  totalReturn,
  investedReturn,
  onChange,
}) => (
  <div className="wb-no-print flex w-full lg:w-auto flex-col items-stretch lg:items-end gap-1.5 shrink-0">
    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#efe7dd]/55">
      <span>Rechnen mit:</span>
      <InfoTooltip
        title="Rendite-Basis wählen"
        text="‚Gesamtvermögen‘ berücksichtigt auch deinen Notgroschen und Reserve. ‚Nur Depot‘ rechnet ausschließlich mit deinem investierten Kapital."
      />
    </div>
    <div className="grid w-full lg:w-auto grid-cols-2 gap-1.5 rounded-xl bg-[#111010] p-1 border border-white/10 lg:min-w-[280px]">
      <button
        type="button"
        onClick={() => onChange(false)}
        aria-pressed={!useInvested}
        className={`min-h-[44px] lg:min-h-[48px] rounded-lg px-2.5 lg:px-3 py-1.5 text-center transition cursor-pointer ${
          !useInvested
            ? 'bg-gradient-to-b from-[#e0937a]/20 to-[#c47a63]/15 border border-[#e0937a]/55 text-[#f3c1ae] shadow-[0_0_16px_-6px_rgba(224,147,122,0.45)]'
            : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd] hover:bg-white/[0.04]'
        }`}
      >
        <span className="block text-xs font-medium leading-tight whitespace-nowrap">
          Gesamtvermögen
        </span>
        <span className="mt-0.5 block text-[11px] tabular-nums opacity-85 whitespace-nowrap">
          {formatPercent(totalReturn, 2, 2)} p. a.
        </span>
      </button>
      <button
        type="button"
        onClick={() => onChange(true)}
        aria-pressed={useInvested}
        className={`min-h-[44px] lg:min-h-[48px] rounded-lg px-2.5 lg:px-3 py-1.5 text-center transition cursor-pointer ${
          useInvested
            ? 'bg-gradient-to-b from-[#e0937a]/20 to-[#c47a63]/15 border border-[#e0937a]/55 text-[#f3c1ae] shadow-[0_0_16px_-6px_rgba(224,147,122,0.45)]'
            : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd] hover:bg-white/[0.04]'
        }`}
      >
        <span className="block text-xs font-medium leading-tight whitespace-nowrap">
          Nur Depot
        </span>
        <span className="mt-0.5 block text-[11px] tabular-nums opacity-85 whitespace-nowrap">
          {formatPercent(investedReturn, 2, 2)} p. a.
        </span>
      </button>
    </div>
  </div>
);

// --- Neuer kompakter Lebensplan-Check (4 Live-Ampeln) ---
type CheckTone = 'ok' | 'work' | 'warn';
type LpCheckId = 'puffer' | 'balance' | 'dynamik' | 'immo';

interface LebensplanCheckCardProps {
  currentAge: number;
  lowestBalanceEuro: number;
  lowestBalanceAge: number;
  emergencyTargetEuro: number;
  deltaMonths: number | null;
  savingsDynamicPct: number;
  grossAssets: number;
  rentVsBuy: RentVsBuyConfig;
  onJumpToZone: (zoneId: string) => void;
  onOpenImmobilieTab?: () => void;
}

const dotCls = (tone: CheckTone): string =>
  tone === 'ok'
    ? `${STATUS_POSITIVE.dot} shadow-[0_0_8px_rgba(122,176,147,0.45)]`
    : tone === 'warn'
      ? `${STATUS_CAUTION.dot} shadow-[0_0_8px_rgba(201,106,97,0.4)]`
      : `${STATUS_HINT.dot} shadow-[0_0_8px_rgba(216,164,127,0.4)]`;

const metricToneCls = (tone: CheckTone): string =>
  tone === 'ok'
    ? STATUS_POSITIVE.text
    : tone === 'warn'
      ? STATUS_CAUTION.text
      : STATUS_HINT.text;

export const LebensplanCheckCard: React.FC<LebensplanCheckCardProps> = ({
  lowestBalanceEuro,
  lowestBalanceAge,
  emergencyTargetEuro,
  deltaMonths,
  savingsDynamicPct,
  grossAssets,
  rentVsBuy,
  onJumpToZone,
  onOpenImmobilieTab,
}) => {
  const [openId, setOpenId] = useState<LpCheckId | null>(null);
  const [openMobile, setOpenMobile] = useState<boolean>(false);

  // 1. Liquiditäts-Puffer im Plan
  const bufferTone: CheckTone =
    lowestBalanceEuro < 0
      ? 'warn'
      : emergencyTargetEuro > 0 && lowestBalanceEuro < emergencyTargetEuro
        ? 'warn'
        : 'ok';
  const bufferMetric =
    bufferTone === 'ok'
      ? 'Stabil'
      : `Engpass ab Alter ${Math.floor(lowestBalanceAge)}`;

  // 2. Ereignis-Balance
  const balanceTone: CheckTone =
    deltaMonths === null
      ? 'work'
      : deltaMonths > 12
        ? 'work'
        : 'ok';
  const balanceMetric =
    deltaMonths === null
      ? 'Prüfen'
      : deltaMonths < 0
        ? `Beschleunigt (${formatYearsMonths(deltaMonths)})`
        : deltaMonths === 0
          ? 'Auf Kurs'
          : deltaMonths <= 12
            ? `Leicht später (+${formatYearsMonths(deltaMonths)})`
            : `${formatYearsMonths(deltaMonths)} später`;

  // 3. Einkommens- & Spar-Dynamik
  const dynTone: CheckTone = savingsDynamicPct > 0 ? 'ok' : 'work';
  const dynMetric =
    savingsDynamicPct > 0
      ? `+${formatPercent(savingsDynamicPct, 0, 0)} p. a. aktiv`
      : '0 % (statisch)';

  // 4. Immobilien-Belastbarkeit
  const closingCosts = rentVsBuy.purchasePrice * (rentVsBuy.closingCostsPct / 100);
  const loan = Math.max(0, rentVsBuy.purchasePrice + closingCosts - rentVsBuy.equity);
  const ltvPct = rentVsBuy.purchasePrice > 0 ? (loan / rentVsBuy.purchasePrice) * 100 : 0;
  const touchesEmergency =
    grossAssets > 0 &&
    emergencyTargetEuro > 0 &&
    grossAssets - rentVsBuy.equity < emergencyTargetEuro;
  const immoTone: CheckTone =
    ltvPct > 100 ? 'warn' : touchesEmergency ? 'warn' : ltvPct > 90 ? 'work' : 'ok';
  const immoMetric =
    ltvPct > 100
      ? `${Math.round(ltvPct)} % Beleihung`
      : touchesEmergency
        ? 'Notgroschen berührt'
        : `${Math.round(ltvPct)} % Beleihung`;

  const checks: {
    id: LpCheckId;
    title: string;
    metric: string;
    tone: CheckTone;
    tip: string;
    actionLabel: string;
    zoneId: string;
    tooltip?: { title: string; text: string };
  }[] = [
    {
      id: 'puffer',
      title: 'Liquiditäts-Puffer',
      metric: bufferMetric,
      tone: bufferTone,
      tip:
        bufferTone === 'ok'
          ? 'Deine geplante Kapitalkurve fällt zu keinem Zeitpunkt unter deinen Notgroschen.'
          : `Durch geplante Entnahmen oder Pausen fällt dein Bestand ab Alter ${Math.floor(lowestBalanceAge)} unter den Ziel-Notgroschen (${formatEuro(emergencyTargetEuro)}).`,
      actionLabel: 'Ereignisse in Zone 01 prüfen',
      zoneId: 'lebensplan-zone-1',
    },
    {
      id: 'balance',
      title: 'Ereignis-Balance',
      metric: balanceMetric,
      tone: balanceTone,
      tip:
        balanceTone === 'ok'
          ? 'Deine aktiven Lebensereignisse halten deinen Zielplan stabil oder beschleunigen ihn.'
          : 'Aktive Entnahmen oder Pausen verzögern dein Zielkapital um mehr als 1 Jahr – prüfe Betrag, Timing oder Gegen-Hebel.',
      actionLabel: 'Zeitachse anpassen',
      zoneId: 'lebensplan-zone-1',
    },
    {
      id: 'dynamik',
      title: 'Spar-Dynamik',
      metric: dynMetric,
      tone: dynTone,
      tip:
        savingsDynamicPct > 0
          ? `Deine Sparrate wächst jährlich um ${formatPercent(savingsDynamicPct, 0, 0)} mit. 0 % = heutige Sparrate bleibt gleich. 2–3 % p. a. simuliert typische Gehaltsanpassungen.`
          : '0 % = heutige Sparrate bleibt gleich. 2–3 % p. a. simuliert typische Gehaltsanpassungen.',
      actionLabel: 'Dynamik in Zone 01 testen',
      zoneId: 'lebensplan-zone-1',
    },
    {
      id: 'immo',
      title: 'Immobilien-Puffer',
      metric: immoMetric,
      tone: immoTone,
      tooltip: {
        title: 'Beleihung (Immobilien-Puffer)',
        text: 'Zeigt das Verhältnis von Darlehen zu Kaufpreis (Beleihung). Über 100 % bedeutet: Selbst Kaufnebenkosten sind mitfinanziert.',
      },
      tip:
        ltvPct > 100
          ? 'Die Kaufnebenkosten werden teilweise fremdfinanziert (> 100 % Beleihung). Banken verlangen meist höhere Zinsaufschläge.'
          : touchesEmergency
            ? 'Das eingetragene Eigenkapital würde deinen Notgroschen antasten – besser Kaufpreis oder Eigenkapital-Ziel prüfen.'
            : 'Eigenkapital deckt die Kaufnebenkosten solide ab, ohne den Notgroschen zu gefährden.',
      actionLabel: 'Zu Immobilie (Mieten vs. Kaufen)',
      zoneId: '__tab_immobilie__',
    },
  ];

  const strongCount = checks.filter((c) => c.tone === 'ok').length;
  const checkStatus = getCheckStatusMeta(strongCount, checks.length);
  const mobileTopAccent =
    checkStatus.tier === 'neutral'
      ? 'border-t-[#e0937a]/35'
      : checkStatus.tier === 'positive'
        ? 'border-t-[#7ab093]/60'
        : 'border-t-[#e0937a]/60';

  return (
    <div>
      <button
        type="button"
        aria-expanded={openMobile}
        onClick={() => setOpenMobile((prev) => !prev)}
        className={`wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border ${checkStatus.borderClass} border-t-2 ${mobileTopAccent} bg-[#14110f] px-3 py-2 text-left transition hover:border-[#e0937a]/50 cursor-pointer`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${checkStatus.dotClass}`} />
          <span className="truncate text-[12px] font-semibold text-[#efe7dd]">
            Lebensplan-Check
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums whitespace-nowrap ${checkStatus.pillClass}`}
          >
            {checkStatus.label}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
              openMobile ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
      <div className={openMobile ? 'mt-2 block' : 'hidden lg:block print:block'}>
        <div className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} border-[#e0937a]/35 p-4 sm:p-5 space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            Dein Lebensplan-Check
          </p>
          <InfoTooltip
            title="Dein Lebensplan-Check"
            text="4 automatische Live-Ampeln für Liquidität, Ereignis-Timing, Sparraten-Dynamik und Immobilien-Belastbarkeit."
          />
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${checkStatus.pillClass}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${checkStatus.dotClass}`} />
          <span>{checkStatus.label}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {checks.map((c) => {
          const isOpen = openId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenId(isOpen ? null : c.id)}
              aria-expanded={isOpen}
              className={`min-h-[58px] rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                isOpen
                  ? 'border-[#e0937a]/55 bg-[#121010]'
                  : 'border-white/[0.08] bg-[#121010]/70 hover:border-[#e0937a]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-2">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${dotCls(c.tone)}`} />
                  <span className="text-[11.5px] font-semibold text-[#efe7dd] whitespace-nowrap">
                    {c.title}
                  </span>
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/45 transition-transform ${
                    isOpen ? 'rotate-180 text-[#e0937a]' : ''
                  }`}
                />
              </div>
              <p className={`mt-1 text-[10.5px] font-medium tabular-nums ${metricToneCls(c.tone)}`}>
                {c.metric}
              </p>
            </button>
          );
        })}
      </div>

      {openId && (() => {
        const current = checks.find((c) => c.id === openId);
        if (!current) return null;
        return (
          <div className="wb-no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0c0c] px-4 py-3 text-xs">
            <div className="flex items-start gap-2 text-[#efe7dd]/80 leading-relaxed">
              <span>{current.tip}</span>
              {current.tooltip && (
                <span className="shrink-0 mt-0.5">
                  <InfoTooltip title={current.tooltip.title} text={current.tooltip.text} />
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                if (current.zoneId === '__tab_immobilie__' && onOpenImmobilieTab) {
                  onOpenImmobilieTab();
                } else {
                  onJumpToZone(current.zoneId);
                }
              }}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 font-semibold text-[#e0937a] hover:text-[#f3c1ae] transition cursor-pointer whitespace-nowrap"
            >
              <span>{current.actionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })()}
        </div>
      </div>
    </div>
  );
};

// --- Interaktiver Lebenskapitel-Zeitstrahl (1 Zeile pro Event, null Abschneiden!) ---
interface LifeChapterTimelineProps {
  age: number;
  horizonYears: number;
  events: LifeEvent[];
  highlightedEventId: string | null;
  baseHitMonth?: number | null;
  eventHitMonth?: number | null;
  onSelectEvent: (ev: LifeEvent) => void;
}

const compactAmountBadge = (ev: LifeEvent): string => {
  if (ev.type === 'pause') return `${Math.max(1, ev.durationMonths || 12)} Mt.`;
  const abs = Math.abs(ev.amount);
  const sign = ev.amount >= 0 ? '+' : '−';
  if (ev.type === 'savingsDelta') {
    const dur = ev.durationMonths && ev.durationMonths > 0 ? ` (${ev.durationMonths} Mt.)` : ' dauerhaft';
    return `${sign}${formatIntegerDE(abs)} €/Mt.${dur}`;
  }
  return `${sign}${formatEuro(abs)}`;
};

export const LifeChapterTimeline: React.FC<LifeChapterTimelineProps> = ({
  age,
  horizonYears,
  events,
  highlightedEventId,
  baseHitMonth = null,
  eventHitMonth = null,
  onSelectEvent,
}) => {
  const [openMobile, setOpenMobile] = useState<boolean>(false);
  const baseYear = new Date().getFullYear();
  const totalMonths = Math.max(12, horizonYears * 12);
  const sortedActive = sortEventsChronologically(
    events.filter((e) => e.enabled),
    age
  );

  // Dichtere Skalen-Ticks (5–6 auf Desktop)
  const tickYears = useMemo(() => {
    const step = horizonYears <= 12 ? 2 : horizonYears <= 20 ? 4 : 5;
    const arr: number[] = [];
    for (let y = 0; y < horizonYears; y += step) {
      arr.push(y);
    }
    if (arr.length === 0 || horizonYears - arr[arr.length - 1] >= Math.max(2, step * 0.45)) {
      arr.push(horizonYears);
    } else {
      arr[arr.length - 1] = horizonYears;
    }
    return arr;
  }, [horizonYears]);

  const baseGoalPct =
    baseHitMonth !== null && baseHitMonth >= 0 && baseHitMonth <= totalMonths
      ? (baseHitMonth / totalMonths) * 100
      : null;
  const eventGoalPct =
    eventHitMonth !== null && eventHitMonth >= 0 && eventHitMonth <= totalMonths
      ? (eventHitMonth / totalMonths) * 100
      : null;
  const activeCount = sortedActive.length;

  return (
    <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] lg:p-4 space-y-0 lg:space-y-2.5 overflow-hidden lg:overflow-visible">
      <button
        type="button"
        aria-expanded={openMobile}
        onClick={() => setOpenMobile((prev) => !prev)}
        className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[11.5px] font-semibold text-[#efe7dd] hover:bg-white/[0.03] transition cursor-pointer tabular-nums"
      >
        <span className="truncate">
          Zeitstrahl ({activeCount} {activeCount === 1 ? 'Ereignis' : 'Ereignisse'}) · {age}–{age + horizonYears} J.
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
            openMobile ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div className={`${openMobile ? 'block border-t border-white/[0.07] px-3 pb-3 pt-2.5' : 'hidden'} lg:block lg:border-0 lg:p-0 print:block space-y-2.5`}>
      <div className="hidden lg:flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
          Lebenskapitel-Zeitstrahl
        </span>

        {/* Beide Ziel-Erreichungs-Badges immer sauber sichtbar! */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] tabular-nums">
          {baseHitMonth !== null && (
            <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-medium text-[#efe7dd]/80 whitespace-nowrap">
              Basis-Ziel: {formatAgeShort(age, baseHitMonth)}
            </span>
          )}
          {eventHitMonth !== null && (
            <span className="rounded-full border border-[#e0937a]/50 bg-[#e0937a]/15 px-2 py-0.5 font-semibold text-[#f3c1ae] whitespace-nowrap">
              Mit Events: {formatAgeShort(age, eventHitMonth)}
            </span>
          )}
        </div>
      </div>

      {/* Horizontale Skala + 1 dedizierte Zeile pro Event (null "…"-Abkürzungen!) */}
      <div className="relative overflow-x-clip">
        <div className="relative h-5 border-b border-white/[0.1]">
          {tickYears.map((yr, idx) => {
            const pct = (yr / Math.max(1, horizonYears)) * 100;
            const alignCls =
              idx === 0
                ? 'left-0 translate-x-0 text-left'
                : idx === tickYears.length - 1
                  ? 'right-0 translate-x-0 text-right'
                  : '-translate-x-1/2 text-center';
            const showMobile =
              idx === 0 ||
              idx === tickYears.length - 1 ||
              idx === Math.floor(tickYears.length / 2);
            return (
              <span
                key={yr}
                className={`absolute bottom-1 text-[10px] text-[#efe7dd]/55 tabular-nums whitespace-nowrap ${alignCls} ${
                  showMobile ? 'inline' : 'hidden sm:inline'
                }`}
                style={idx > 0 && idx < tickYears.length - 1 ? { left: `${pct}%` } : undefined}
              >
                <span className="hidden lg:inline">Alter {age + yr} · {baseYear + yr}</span>
                <span className="lg:hidden">{age + yr} J.</span>
              </span>
            );
          })}
        </div>

        <div className="relative mt-2 divide-y divide-white/[0.07] rounded-lg border border-white/[0.07] bg-[#121010]/60 overflow-hidden lg:divide-y-0 lg:border-0 lg:bg-transparent lg:rounded-none lg:overflow-visible lg:space-y-2">
          {tickYears.map((yr) => (
            <div
              key={yr}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-px bg-white/[0.04]"
              style={{ left: `${(yr / Math.max(1, horizonYears)) * 100}%` }}
            />
          ))}
          {baseGoalPct !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-white/25"
              style={{ left: `${baseGoalPct}%` }}
            />
          )}
          {eventGoalPct !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/50"
              style={{ left: `${eventGoalPct}%` }}
            />
          )}

          {sortedActive.length === 0 ? (
            <div className="flex h-10 items-center justify-center rounded-lg border border-dashed border-white/10 text-[11px] text-[#efe7dd]/45">
              Aktiviere Ereignisse unten, um sie auf deiner Lebensachse zu sehen.
            </div>
          ) : (
            sortedActive.map((ev) => {
              const startM = clamp(eventStartMonthOffset(ev, age), 0, totalMonths);
              const leftPct = (startM / totalMonths) * 100;
              const isHl = highlightedEventId === ev.id;
              const isPause = ev.type === 'pause';
              const isPos = !isPause && ev.amount >= 0;
              const isPermSavings =
                ev.type === 'savingsDelta' && (!ev.durationMonths || ev.durationMonths <= 0);
              const isTempBar =
                ev.type === 'pause' || (ev.type === 'savingsDelta' && ev.durationMonths > 1);
              const isBar = isPermSavings || isTempBar;

              const rawDurM = isPermSavings
                ? totalMonths - startM
                : isTempBar
                  ? clamp(Math.max(1, ev.durationMonths), 1, totalMonths - startM)
                  : 0;
              const widthPct = isBar
                ? Math.min(100 - leftPct, Math.max(3.5, (rawDurM / totalMonths) * 100))
                : 0;

              const iconEl = isPause ? (
                <Pause className="h-3.5 w-3.5 shrink-0 text-[#d8a47f]" />
              ) : isPos ? (
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-[#7ab093]" />
              ) : (
                <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-[#c96a61]" />
              );

              const textTone = isPause
                ? 'text-[#f0cfb3]'
                : isPos
                  ? 'text-[#c2e0cf]'
                  : 'text-[#e7b2ac]';
              const barCls = isPause
                ? 'border-[#d8a47f]/65'
                : isPos
                  ? 'border-[#7ab093]/55 bg-[#7ab093]/[0.18]'
                  : 'border-[#c96a61]/55 bg-[#c96a61]/[0.18]';
              const hatchStyle = isPause
                ? {
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, rgba(216,164,127,0.32) 0px, rgba(216,164,127,0.32) 5px, rgba(216,164,127,0.10) 5px, rgba(216,164,127,0.10) 10px)',
                  }
                : undefined;

              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className={`group relative block w-full px-2.5 py-1.5 lg:rounded-lg lg:border lg:py-2 text-left transition cursor-pointer ${
                    isHl
                      ? 'bg-[#1a1513] lg:border-[#e0937a]/60'
                      : 'bg-transparent hover:bg-white/[0.02] lg:border-white/[0.05] lg:bg-[#121010]/70 lg:hover:border-[#e0937a]/35'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] mb-1 lg:mb-1.5 leading-snug">
                    <span className={`inline-flex items-center gap-1.5 font-semibold min-w-0 ${textTone}`}>
                      {iconEl}
                      <span className="truncate lg:whitespace-normal">{ev.title}</span>
                    </span>
                    <span className="text-[10.5px] text-[#efe7dd]/65 tabular-nums whitespace-nowrap">
                      <span className="lg:hidden">A.{ev.startAge} · {compactAmountBadge(ev)}</span>
                      <span className="hidden lg:inline">Alter&nbsp;{ev.startAge} ({eventCalendarLabel(ev, age)}) · {compactAmountBadge(ev)}</span>
                    </span>
                  </div>

                  <div className="relative h-2 lg:h-2.5 w-full rounded-full bg-white/[0.05]">
                    {isBar ? (
                      <div
                        className={`absolute inset-y-0 rounded-full border ${barCls} ${
                          isHl ? 'ring-1 ring-[#f3c1ae]' : ''
                        }`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          ...hatchStyle,
                        }}
                      />
                    ) : (
                      <span
                        className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border border-[#0d0c0c] ${
                          isPos ? 'bg-[#7ab093]' : 'bg-[#c96a61]'
                        } ${isHl ? 'ring-2 ring-[#f3c1ae]' : ''}`}
                        style={{ left: `${clamp(leftPct, 1.5, 98.5)}%` }}
                      />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Einheitliche Icon-Legende */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/[0.06] pt-2 text-[10px] text-[#efe7dd]/55">
        <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="h-3 w-3 text-[#7ab093]" /> Positiver Hebel / Zufluss
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Pause className="h-3 w-3 text-[#d8a47f]" /> Sparpause / Reduktion
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ArrowDownRight className="h-3 w-3 text-[#c96a61]" /> Einmal-Abfluss
          </span>
        </div>
        <span className="hidden sm:inline text-[#efe7dd]/45">Klick öffnet Editor</span>
      </div>
      </div>
    </div>
  );
};
