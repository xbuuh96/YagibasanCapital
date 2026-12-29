import React, { useMemo, useState } from 'react';
import {
  Shield,
  Layers,
  TrendingUp,
  RefreshCw,
  AlertTriangle,
  Info,
  ArrowDown,
  ChevronDown,
  Minus,
  Plus,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';

export type BucketRefillRule = 'upYear' | 'annual' | 'depleted';
export type BucketReturnSourceId = 'fundament' | 'world7' | 'cautious5';

export const BUCKET_CASH_RETURN_PCT = 1.5;
export const BUCKET_RESERVE_RETURN_PCT = 2.5;

export interface BucketStrategyCardProps {
  capitalEuro: number;
  capitalSourceLabel: string;
  annualWithdrawalEuro: number;
  withdrawalRatePct: number;
  equityReturnPct: number;
  returnSourceId: BucketReturnSourceId;
  durationYears: number;
  useInflation: boolean;
  inflationPct: number;
  bucketCashYears: number;
  bucketReserveYears: number;
  bucketRefillRule: BucketRefillRule;
  crashYear: number;
  crashBenefitEuro: number;
  isRealView?: boolean;
  isBucketsActiveInLab: boolean;
  onActivateBucketsInLab: () => void;
  onChangeCashYears: (years: number) => void;
  onChangeReserveYears: (years: number) => void;
  onChangeRefillRule: (rule: BucketRefillRule) => void;
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded < 0) {
    return `\u2212${formatIntDE(Math.abs(rounded))}\u00a0€`;
  }
  return `${formatIntDE(rounded)}\u00a0€`;
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string => {
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  const sign = value < 0 ? '\u2212' : '';
  return `${sign}${absFormatted}\u00a0%`;
};

const formatYearsDE = (years: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: years % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(years);

/**
 * Berechnet den ehrlichen Cash-Drag (Rendite-Bremse) im ruhigen Markt ohne Crash:
 * Vergleich Endvermögen 100 % Wachstums-Kern vs. 3-Töpfe-Aufteilung bei gleicher Entnahme.
 */
export const computeCalmCashDrag = (params: {
  capitalEuro: number;
  annualWithdrawalEuro: number;
  cashEuro: number;
  reserveEuro: number;
  equityEuro: number;
  equityReturnPct: number;
  durationYears: number;
  useInflation: boolean;
  inflationPct: number;
}): {
  endPureCalm: number;
  endBucketCalm: number;
  cashDragEuro: number;
  blendedReturnPct: number;
  cashReserveSharePct: number;
} => {
  const {
    capitalEuro,
    annualWithdrawalEuro,
    cashEuro,
    reserveEuro,
    equityEuro,
    equityReturnPct,
    durationYears,
    useInflation,
    inflationPct,
  } = params;

  const safeCap = Math.max(1, capitalEuro);
  const cashReserveSharePct = ((cashEuro + reserveEuro) / safeCap) * 100;
  const blendedReturnPct =
    (cashEuro * BUCKET_CASH_RETURN_PCT +
      reserveEuro * BUCKET_RESERVE_RETURN_PCT +
      equityEuro * equityReturnPct) /
    safeCap;

  const rEq = equityReturnPct / 100;
  const rBlend = blendedReturnPct / 100;
  const infl = useInflation ? clamp(inflationPct, 0, 6) / 100 : 0;

  let bPure = capitalEuro;
  let bBlend = capitalEuro;

  for (let y = 1; y <= durationYears; y += 1) {
    const w = annualWithdrawalEuro * Math.pow(1 + infl, y - 1);
    bPure = Math.max(0, (bPure - Math.min(bPure, w)) * (1 + rEq));
    bBlend = Math.max(0, (bBlend - Math.min(bBlend, w)) * (1 + rBlend));
  }

  return {
    endPureCalm: bPure,
    endBucketCalm: bBlend,
    cashDragEuro: Math.max(0, Math.round(bPure - bBlend)),
    blendedReturnPct,
    cashReserveSharePct,
  };
};

const REFILL_RULES: readonly {
  id: BucketRefillRule;
  title: string;
  shortTitle: string;
  badge?: string;
  desc: string;
}[] = [
  {
    id: 'upYear',
    title: 'Nur nach guten Jahren',
    shortTitle: 'Gute Jahre',
    badge: 'Standard',
    desc: 'Topf 1 wird aus Topf 3/2 nur aufgefüllt, wenn der Aktienmarkt im Plus lag — in Crash-Jahren lebst du ruhig aus dem Cash-Puffer.',
  },
  {
    id: 'annual',
    title: 'Jährlich fest',
    shortTitle: 'Jährlich',
    desc: 'Stures jährliches Auffüllen — einfach, aber riskiert Verkäufe im Rückgang.',
  },
  {
    id: 'depleted',
    title: 'Erst wenn Topf 1 leer ist',
    shortTitle: 'Wenn leer',
    desc: 'Lässt den Wachstumskern maximal lange arbeiten, bis der Cash-Topf aufgebraucht ist.',
  },
];

export const BucketStrategyCard: React.FC<BucketStrategyCardProps> = ({
  capitalEuro,
  capitalSourceLabel,
  annualWithdrawalEuro,
  withdrawalRatePct,
  equityReturnPct,
  returnSourceId,
  durationYears,
  useInflation,
  inflationPct,
  bucketCashYears,
  bucketReserveYears,
  bucketRefillRule,
  crashYear,
  crashBenefitEuro,
  isRealView = false,
  isBucketsActiveInLab,
  onActivateBucketsInLab,
  onChangeCashYears,
  onChangeReserveYears,
  onChangeRefillRule,
}) => {
  const [isBucketDetailsOpenMobile, setIsBucketDetailsOpenMobile] = useState(false);

  const safeCapital = Math.max(1000, Math.round(capitalEuro));
  const safeCashYears = clamp(Math.round(bucketCashYears), 0, 4);
  const safeReserveYears = clamp(Math.round(bucketReserveYears), 0, 6);
  const safeAnnualWd = Math.max(0, Math.round(annualWithdrawalEuro));

  const desiredCashEuro = Math.round(safeAnnualWd * safeCashYears);
  const desiredReserveEuro = Math.round(safeAnnualWd * safeReserveYears);
  const isCapped = desiredCashEuro + desiredReserveEuro > safeCapital;

  const cashEuro = Math.min(safeCapital, desiredCashEuro);
  const reserveEuro = Math.min(
    Math.max(0, safeCapital - cashEuro),
    desiredReserveEuro
  );
  const equityEuro = Math.max(0, safeCapital - cashEuro - reserveEuro);

  const cashPct = (cashEuro / safeCapital) * 100;
  const reservePct = (reserveEuro / safeCapital) * 100;
  const equityPct = Math.max(0, 100 - cashPct - reservePct);

  const coveredCashYears = safeAnnualWd > 0 ? cashEuro / safeAnnualWd : 0;
  const coveredReserveYears = safeAnnualWd > 0 ? reserveEuro / safeAnnualWd : 0;
  const coveredEquityYears = safeAnnualWd > 0 ? equityEuro / safeAnnualWd : 0;

  const topf3Title =
    returnSourceId === 'world7'
      ? 'Topf 3 · ETF / Aktienkern'
      : returnSourceId === 'cautious5'
        ? 'Topf 3 · Defensiver Wachstumskern'
        : 'Topf 3 · Depot-Mix / Wachstumskern';

  const topf3BarShort =
    returnSourceId === 'world7' ? 'ETF-Kern' : 'Depot-Mix';

  const dragStats = useMemo(
    () =>
      computeCalmCashDrag({
        capitalEuro: safeCapital,
        annualWithdrawalEuro: safeAnnualWd,
        cashEuro,
        reserveEuro,
        equityEuro,
        equityReturnPct,
        durationYears,
        useInflation,
        inflationPct,
      }),
    [
      safeCapital,
      safeAnnualWd,
      cashEuro,
      reserveEuro,
      equityEuro,
      equityReturnPct,
      durationYears,
      useInflation,
      inflationPct,
    ]
  );

  const activeRefillRuleObj =
    REFILL_RULES.find((r) => r.id === bucketRefillRule) ?? REFILL_RULES[0];

  const topf3CompactLabel =
    returnSourceId === 'world7'
      ? 'Topf 3 · ETF-Kern'
      : returnSourceId === 'cautious5'
        ? 'Topf 3 · Wachstumskern'
        : 'Topf 3 · Depot-Mix';

  return (
    <div className={`wb-card ${SURFACE_STAGE} p-3.5 lg:p-6 space-y-3.5 lg:space-y-5`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-3 lg:pb-3.5">
        <div className="min-w-0">
          <p className="hidden md:block print:block wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            Liquiditäts-Schutzschild im Ruhestand
          </p>
          <h3 className="hidden md:flex print:flex wb-print-ink mt-1 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd] items-center gap-2">
            <span>3-Töpfe-Entnahme-Puffer</span>
            <InfoTooltip
              title="Warum 3 Töpfe in der Entnahme?"
              text="Statt in einem Börsencrash Anteile mit 30 % Verlust für deine Miete oder Einkäufe verkaufen zu müssen, lebst du in schwachen Marktjahren ruhig aus Topf 1 (Tagesgeld) und Topf 2 (Reserve), bis sich Topf 3 erholt hat."
            />
          </h3>
          <p className="wb-print-muted md:mt-0.5 text-xs text-[#efe7dd]/[0.68] tabular-nums">
            <span className="lg:hidden print:hidden">
              Basis:{' '}
              <strong className="text-[#efe7dd]">{formatEuro(safeCapital)}</strong> (
              {capitalSourceLabel}) ·{' '}
              <strong className="text-[#e0937a]">
                {formatEuro(safeAnnualWd)}/J.
              </strong>{' '}
              ({formatPercent(withdrawalRatePct, 1, 1)})
            </span>
            <span className="hidden lg:inline print:inline">
              Berechnet auf Basis von{' '}
              <strong className="text-[#efe7dd]">{formatEuro(safeCapital)}</strong> (
              {capitalSourceLabel}) und deiner gewählten Jahres-Entnahme von{' '}
              <strong className="text-[#e0937a]">
                {formatEuro(safeAnnualWd)}/Jahr
              </strong>{' '}
              ({formatPercent(withdrawalRatePct, 1, 1)}).
            </span>
          </p>
        </div>
        <span className="self-start sm:self-auto shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/[0.08] px-3 py-1 text-[11px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
          <span className="lg:hidden print:hidden">
            Brücke: {formatYearsDE(coveredCashYears + coveredReserveYears)} J. ohne Verkauf
          </span>
          <span className="hidden lg:inline print:inline">
            Sicherheits-Brücke:{' '}
            {formatYearsDE(coveredCashYears + coveredReserveYears)} Jahre ohne
            Depot-Verkauf
          </span>
        </span>
      </div>

      {/* Regler + Auffüll-Regel (SURFACE_CONTROL) */}
      <div className={`${SURFACE_CONTROL} p-3 lg:p-5 space-y-3.5 lg:space-y-5`}>
        {/* Mobil (< lg): kompaktes grid-cols-2 Stepper-Duell */}
        <div className="lg:hidden print:hidden grid grid-cols-2 gap-2 tabular-nums">
          {/* Topf 1 · Cash */}
          <div className="rounded-xl border border-white/[0.09] bg-[#121110] p-2 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-0.5 sm:gap-1">
              <span className="text-[10.5px] sm:text-[11px] font-semibold tracking-[-0.01em] sm:tracking-normal text-[#efe7dd] whitespace-nowrap">
                Topf 1 · Cash
              </span>
              <span className="shrink-0">
                <InfoTooltip
                  title="Topf 1 · Kurzfristiger Ausgaben-Puffer"
                  text="Deckt deine unmittelbaren Lebenshaltungskosten auf einem täglich verfügbaren Tagesgeld- oder Geldmarktkonto (konservativ mit ca. 1,5 % p. a. verzinst)."
                />
              </span>
            </div>
            <div className="flex items-center justify-between gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5">
              <button
                type="button"
                aria-label="Topf 1 Jahre verringern"
                disabled={safeCashYears <= 0}
                onClick={() => onChangeCashYears(Math.max(0, safeCashYears - 1))}
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="flex-1 text-center text-xs font-bold text-[#efe7dd] whitespace-nowrap">
                {safeCashYears} J.
              </span>
              <button
                type="button"
                aria-label="Topf 1 Jahre erhöhen"
                disabled={safeCashYears >= 4}
                onClick={() => onChangeCashYears(Math.min(4, safeCashYears + 1))}
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-center text-[11px] leading-tight text-[#e5dcd0]">
              <strong className="font-bold">{formatEuro(cashEuro)}</strong>{' '}
              <span className="text-[#efe7dd]/55">({formatPercent(cashPct, 0)})</span>
            </p>
          </div>

          {/* Topf 2 · Reserve */}
          <div className="rounded-xl border border-white/[0.09] bg-[#121110] p-2 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-0.5 sm:gap-1">
              <span className="text-[10.5px] sm:text-[11px] font-semibold tracking-[-0.01em] sm:tracking-normal text-[#efe7dd] whitespace-nowrap">
                Topf 2 · Reserve
              </span>
              <span className="shrink-0">
                <InfoTooltip
                  title="Topf 2 · Mittelfristige Übergangsbrücke"
                  text="Schwankungsarme Reserve (z. B. Festgeldleiter oder kurzlaufende Staatsanleihen höchster Bonität, ca. 2,5 % p. a.), die bei längeren Bärenmärkten einspringt, sobald Topf 1 schrumpft."
                />
              </span>
            </div>
            <div className="flex items-center justify-between gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5">
              <button
                type="button"
                aria-label="Topf 2 Jahre verringern"
                disabled={safeReserveYears <= 0}
                onClick={() =>
                  onChangeReserveYears(Math.max(0, safeReserveYears - 1))
                }
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="flex-1 text-center text-xs font-bold text-[#efe7dd] whitespace-nowrap">
                {safeReserveYears} J.
              </span>
              <button
                type="button"
                aria-label="Topf 2 Jahre erhöhen"
                disabled={safeReserveYears >= 6}
                onClick={() =>
                  onChangeReserveYears(Math.min(6, safeReserveYears + 1))
                }
                className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-center text-[11px] leading-tight text-[#a89b8d]">
              <strong className="font-bold">{formatEuro(reserveEuro)}</strong>{' '}
              <span className="text-[#efe7dd]/55">({formatPercent(reservePct, 0)})</span>
            </p>
          </div>
        </div>

        {/* Desktop (lg+) & Print: unveränderte Slider + Pills */}
        <div className="hidden lg:grid print:grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Topf 1 Slider + Pills */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                <span>Topf 1 · Cash / Tagesgeld</span>
                <InfoTooltip
                  title="Topf 1 · Kurzfristiger Ausgaben-Puffer"
                  text="Deckt deine unmittelbaren Lebenshaltungskosten auf einem täglich verfügbaren Tagesgeld- oder Geldmarktkonto (konservativ mit ca. 1,5 % p. a. verzinst)."
                />
              </span>
              <strong className="text-[#e5dcd0]">
                {safeCashYears} {safeCashYears === 1 ? 'Jahr' : 'Jahre'} (
                {formatEuro(desiredCashEuro)})
              </strong>
            </div>

            <input
              type="range"
              min={0}
              max={4}
              step={1}
              aria-label="Jahrespuffer Topf 1 Cash und Tagesgeld"
              value={safeCashYears}
              onChange={(e) => onChangeCashYears(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                  (safeCashYears / 4) * 100
                }%, #252322 ${(safeCashYears / 4) * 100}%, #252322 100%)`,
              }}
            />

            {/* Mobil (< sm): kompakter Stepper statt gequetschtem 5er-Raster */}
            <div className="sm:hidden flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d0c0c] p-1 tabular-nums">
              <button
                type="button"
                aria-label="Topf 1 Jahre verringern"
                disabled={safeCashYears <= 0}
                onClick={() => onChangeCashYears(Math.max(0, safeCashYears - 1))}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-[#efe7dd] whitespace-nowrap">
                {safeCashYears} J.
              </span>
              <button
                type="button"
                aria-label="Topf 1 Jahre erhöhen"
                disabled={safeCashYears >= 4}
                onClick={() => onChangeCashYears(Math.min(4, safeCashYears + 1))}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="hidden sm:grid sm:grid-cols-5 gap-1.5">
              {([0, 1, 2, 3, 4] as const).map((yr) => {
                const active = safeCashYears === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => onChangeCashYears(yr)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold tabular-nums transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                    }`}
                  >
                    {yr} J.
                  </button>
                );
              })}
            </div>
          </div>

          {/* Topf 2 Slider + Pills (alle mit J.) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                <span>Topf 2 · Reserve / kurze Anleihen</span>
                <InfoTooltip
                  title="Topf 2 · Mittelfristige Übergangsbrücke"
                  text="Schwankungsarme Reserve (z. B. Festgeldleiter oder kurzlaufende Staatsanleihen höchster Bonität, ca. 2,5 % p. a.), die bei längeren Bärenmärkten einspringt, sobald Topf 1 schrumpft."
                />
              </span>
              <strong className="text-[#a89b8d]">
                {safeReserveYears}{' '}
                {safeReserveYears === 1 ? 'Jahr' : 'Jahre'} (
                {formatEuro(desiredReserveEuro)})
              </strong>
            </div>

            <input
              type="range"
              min={0}
              max={6}
              step={1}
              aria-label="Jahrespuffer Topf 2 Reserve und kurze Anleihen"
              value={safeReserveYears}
              onChange={(e) => onChangeReserveYears(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                  (safeReserveYears / 6) * 100
                }%, #252322 ${(safeReserveYears / 6) * 100}%, #252322 100%)`,
              }}
            />

            {/* Mobil (< sm): kompakter Stepper statt 4+3-Waise */}
            <div className="sm:hidden flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d0c0c] p-1 tabular-nums">
              <button
                type="button"
                aria-label="Topf 2 Jahre verringern"
                disabled={safeReserveYears <= 0}
                onClick={() =>
                  onChangeReserveYears(Math.max(0, safeReserveYears - 1))
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-bold text-[#efe7dd] whitespace-nowrap">
                {safeReserveYears} J.
              </span>
              <button
                type="button"
                aria-label="Topf 2 Jahre erhöhen"
                disabled={safeReserveYears >= 6}
                onClick={() =>
                  onChangeReserveYears(Math.min(6, safeReserveYears + 1))
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <div className="hidden sm:grid sm:grid-cols-7 gap-1.5">
              {([0, 1, 2, 3, 4, 5, 6] as const).map((yr) => {
                const active = safeReserveYears === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => onChangeReserveYears(yr)}
                    className={`min-h-[44px] rounded-xl border px-1 text-xs font-bold tabular-nums transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                    }`}
                  >
                    {yr} J.
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Deckelungs-Warnung falls Topf 1 + Topf 2 > Startkapital */}
        {isCapped && (
          <CompactWarningBanner
            tone="hint"
            summary={`Auf Startkapital gedeckelt (${formatEuro(safeCapital)})`}
          >
            {safeCashYears} + {safeReserveYears} Jahre Entnahme (
            {formatEuro(desiredCashEuro + desiredReserveEuro)}) übersteigen dein
            gewähltes Kapital ({formatEuro(safeCapital)}). Die Töpfe wurden
            sauber auf {formatEuro(safeCapital)} begrenzt – reduziere die
            Puffer-Jahre oder die Entnahmequote, damit Topf 3 als
            Wachstumsmotor erhalten bleibt.
          </CompactWarningBanner>
        )}

        {/* Interaktive Auffüll-Regel */}
        <div className="space-y-2 pt-2.5 lg:space-y-2.5 lg:pt-2 border-t border-white/[0.08]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
              <RefreshCw className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Auffüll-Regel für Topf 1 &amp; 2</span>
              <InfoTooltip
                title="Wann wird der Cash-Puffer nachgefüllt?"
                text="Die wichtigste Praxis-Frage der 3-Töpfe-Strategie: Füllst du nach jedem Jahr stur auf, verkaufst du im Crash trotzdem Anteile. Füllst du erst nach echten Plus-Jahren auf, bleibt der Wachstumskern im Tief geschont. Deine Wahl wirkt direkt auf die 3-Töpfe-Kurve im Entnahme-Labor (Zone 03)!"
              />
            </span>
            <span className="hidden lg:inline print:inline text-[10.5px] text-[#efe7dd]/55">
              Steuert live die 3-Töpfe-Linie im Entnahme-Labor (Zone 03)
            </span>
          </div>

          {/* Mobil (< lg): 3 kompakte Buttons + 1 aktive Erklärzeile */}
          <div className="lg:hidden print:hidden space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {REFILL_RULES.map((rule) => {
                const active = bucketRefillRule === rule.id;
                return (
                  <button
                    key={rule.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeRefillRule(rule.id)}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1.5 py-1 text-center transition cursor-pointer ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.14] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="text-[11px] font-bold leading-tight whitespace-nowrap">
                      {rule.shortTitle}
                    </span>
                    {rule.badge && (
                      <span
                        className={`mt-0.5 text-[9.5px] font-semibold leading-none ${
                          active ? STATUS_POSITIVE.text : 'text-[#e0937a]/85'
                        }`}
                      >
                        {rule.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="px-0.5 text-[11px] leading-snug text-[#efe7dd]/[0.72]">
              {activeRefillRuleObj.desc}
            </p>
          </div>

          {/* Desktop (lg+) & Print: unveränderte 3-Karten-Auswahl */}
          <div className="hidden lg:grid print:grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
            {REFILL_RULES.map((rule) => {
              const active = bucketRefillRule === rule.id;
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => onChangeRefillRule(rule.id)}
                  className={`flex min-h-[72px] flex-col justify-between rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    active
                      ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.14] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#efe7dd]">
                      {rule.title}
                    </span>
                    {rule.badge && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold whitespace-nowrap ${
                          active
                            ? STATUS_POSITIVE.pill
                            : 'border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]'
                        }`}
                      >
                        {rule.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#efe7dd]/[0.68]">
                    {rule.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Gestapelter Übersichts-Balken */}
      <div className="space-y-2 tabular-nums">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/[0.72]">
          <span>
            Aufteilung von{' '}
            <strong className="text-[#efe7dd]">{formatEuro(safeCapital)}</strong>
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#e5dcd0]" />
              Cash {formatPercent(cashPct, 0)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#a89b8d]" />
              Reserve {formatPercent(reservePct, 0)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#e0937a] font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-[#e0937a]" />
              {topf3BarShort} {formatPercent(equityPct, 0)}
            </span>
          </div>
        </div>

        <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06] gap-0.5">
          {cashPct > 0 && (
            <div
              className="h-full bg-[#e5dcd0] transition-all duration-300"
              style={{ width: `${cashPct}%` }}
            />
          )}
          {reservePct > 0 && (
            <div
              className="h-full bg-[#a89b8d] transition-all duration-300"
              style={{ width: `${reservePct}%` }}
            />
          )}
          {equityPct > 0 && (
            <div
              className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
              style={{ width: `${equityPct}%` }}
            />
          )}
        </div>
      </div>

      {/* Mobil (< lg): 1 kompakter divide-y-Block statt 3 großer Karten */}
      <div className="lg:hidden print:hidden rounded-xl border border-white/[0.09] bg-[#161514] divide-y divide-white/[0.07] tabular-nums">
        {/* Topf 1 */}
        <div className="px-3 py-2.5 space-y-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e5dcd0] min-w-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#e5dcd0]" />
              <span>Topf 1 · Cash</span>
              <span className="text-[10.5px] font-normal text-[#efe7dd]/55 whitespace-nowrap">
                ({formatYearsDE(coveredCashYears)} J. · {formatPercent(cashPct, 0)})
              </span>
            </span>
            <strong className="text-xs font-bold text-[#efe7dd] whitespace-nowrap">
              {formatEuro(cashEuro)}
            </strong>
          </div>
          <p className="pl-3.5 text-[10.5px] leading-snug text-[#efe7dd]/60">
            Tagesgeld ca. {formatPercent(BUCKET_CASH_RETURN_PCT, 1, 1)} p.&nbsp;a. · laufende Auszahlung
          </p>
        </div>

        {/* Topf 2 */}
        <div className="px-3 py-2.5 space-y-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#a89b8d] min-w-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#a89b8d]" />
              <span>Topf 2 · Reserve</span>
              <span className="text-[10.5px] font-normal text-[#efe7dd]/55 whitespace-nowrap">
                ({formatYearsDE(coveredReserveYears)} J. · {formatPercent(reservePct, 0)})
              </span>
            </span>
            <strong className="text-xs font-bold text-[#efe7dd] whitespace-nowrap">
              {formatEuro(reserveEuro)}
            </strong>
          </div>
          <p className="pl-3.5 text-[10.5px] leading-snug text-[#efe7dd]/60">
            Anleihen ca. {formatPercent(BUCKET_RESERVE_RETURN_PCT, 1, 1)} p.&nbsp;a. · mehrjährige Brücke
          </p>
        </div>

        {/* Topf 3 */}
        <div className="px-3 py-2.5 space-y-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#e0937a] min-w-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#e0937a]" />
              <span>{topf3CompactLabel}</span>
              <span className="text-[10.5px] font-normal text-[#efe7dd]/55 whitespace-nowrap">
                (ca. {formatYearsDE(coveredEquityYears)} J. · {formatPercent(equityPct, 0)})
              </span>
            </span>
            <strong className="text-xs font-bold text-[#e0937a] whitespace-nowrap">
              {formatEuro(equityEuro)}
            </strong>
          </div>
          <p className="pl-3.5 text-[10.5px] leading-snug text-[#efe7dd]/60">
            {formatPercent(equityReturnPct, 2, 2)} p.&nbsp;a. · Wachstumskern
          </p>
        </div>

        {/* Einklappbare Detail-Erklärungen */}
        <div>
          <button
            type="button"
            aria-expanded={isBucketDetailsOpenMobile}
            onClick={() => setIsBucketDetailsOpenMobile((v) => !v)}
            className="flex min-h-[40px] w-full items-center justify-between gap-2 bg-transparent border-0 px-3 py-2 text-left text-[11px] font-semibold text-[#efe7dd]/65 hover:text-[#e0937a] transition cursor-pointer"
          >
            <span>Details zu den 3 Töpfen</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                isBucketDetailsOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </button>
          {isBucketDetailsOpenMobile && (
            <div className="border-t border-white/[0.06] px-3 pb-3 pt-2.5 space-y-2 text-[11px] leading-snug text-[#efe7dd]/70">
              <p>
                <strong className="text-[#e5dcd0]">Topf 1 · Wann anfassen?</strong>{' '}
                Laufende Monatsauszahlungen &amp; sofort bei Börsen-Rücksetzern.
              </p>
              <p>
                <strong className="text-[#a89b8d]">Topf 2 · Wann anfassen?</strong>{' '}
                Speist Topf 1 in mehrjährigen Bärenmärkten, bevor Topf 3 verkauft wird.
              </p>
              {returnSourceId === 'fundament' ? (
                <p className="rounded-lg border border-[#d8a47f]/20 bg-[#d8a47f]/[0.05] px-2.5 py-1.5 text-[10.5px] text-[#efe7dd]/75">
                  <strong className="text-[#d8a47f]">Hinweis Topf 3:</strong> Enthält
                  bereits deinen Cash-Anteil aus Fundament — für reinen Aktien-Kern
                  oben „ETF-Referenz (7,00&nbsp;%)“ testen.
                </p>
              ) : (
                <p>
                  <strong className="text-[#e0937a]">Topf 3 · Wann anfassen?</strong>{' '}
                  Möglichst nur nach starken Börsenjahren zum ruhigen Nachfüllen der
                  Puffer.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Desktop (lg+) & Print: 3 edle Topf-Karten (SURFACE_DATA) */}
      <div className="hidden lg:grid print:grid grid-cols-1 md:grid-cols-3 gap-3.5 tabular-nums">
        {/* Topf 1 */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 flex flex-col justify-between space-y-3`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#e5dcd0]">
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>Topf 1 · Cash / Tagesgeld</span>
              </span>
              <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold text-[#e5dcd0]">
                {formatPercent(cashPct, 0)}
              </span>
            </div>
            <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink">
              {formatEuro(cashEuro)}
            </p>
            <p className="text-xs font-semibold text-[#e5dcd0]">
              Deckt ca. {formatYearsDE(coveredCashYears)} Jahre Entnahme
            </p>
          </div>
          <div className="space-y-1 border-t border-white/[0.07] pt-2.5 text-[11px] leading-snug text-[#efe7dd]/65">
            <p>
              <strong className="text-[#efe7dd]/85">Rolle &amp; Rendite:</strong>{' '}
              Tagesgeld / Geldmarkt · ca.{' '}
              {formatPercent(BUCKET_CASH_RETURN_PCT, 1, 1)} p.&nbsp;a.
            </p>
            <p>
              <strong className="text-[#efe7dd]/85">Wann anfassen?</strong>{' '}
              Laufende Monatsauszahlungen &amp; sofort bei Börsen-Rücksetzern.
            </p>
          </div>
        </div>

        {/* Topf 2 */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 flex flex-col justify-between space-y-3`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#a89b8d]">
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>Topf 2 · Reserve / Anleihen</span>
              </span>
              <span className="rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold text-[#a89b8d]">
                {formatPercent(reservePct, 0)}
              </span>
            </div>
            <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink">
              {formatEuro(reserveEuro)}
            </p>
            <p className="text-xs font-semibold text-[#a89b8d]">
              Deckt ca. {formatYearsDE(coveredReserveYears)} Jahre Übergangsbrücke
            </p>
          </div>
          <div className="space-y-1 border-t border-white/[0.07] pt-2.5 text-[11px] leading-snug text-[#efe7dd]/65">
            <p>
              <strong className="text-[#efe7dd]/85">Rolle &amp; Rendite:</strong>{' '}
              Festgeldleiter / kurze Anleihen · ca.{' '}
              {formatPercent(BUCKET_RESERVE_RETURN_PCT, 1, 1)} p.&nbsp;a.
            </p>
            <p>
              <strong className="text-[#efe7dd]/85">Wann anfassen?</strong>{' '}
              Speist Topf 1 in mehrjährigen Bärenmärkten, bevor Topf 3 verkauft
              wird.
            </p>
          </div>
        </div>

        {/* Topf 3 (ehrlich beschriftet je nach gewählter Rendite-Quelle!) */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/35 p-4 sm:p-5 flex flex-col justify-between space-y-3`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#e0937a]">
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {topf3Title} ({formatPercent(equityReturnPct, 2, 2)})
                </span>
              </span>
              <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2 py-0.5 text-[10px] font-bold text-[#e0937a]">
                {formatPercent(equityPct, 0)}
              </span>
            </div>
            <p className="font-serif-elegant text-2xl font-bold text-[#e0937a] wb-print-accent">
              {formatEuro(equityEuro)}
            </p>
            <p className="text-xs font-semibold text-[#efe7dd]/85">
              Wachstumsmotor (rechnerisch ca. {formatYearsDE(coveredEquityYears)} J.
              Basis)
            </p>
          </div>
          <div className="space-y-1.5 border-t border-white/[0.07] pt-2.5 text-[11px] leading-snug text-[#efe7dd]/65">
            <p>
              <strong className="text-[#efe7dd]/85">Rolle &amp; Rendite:</strong>{' '}
              Langfristiger Kaufkraft-Motor ·{' '}
              {formatPercent(equityReturnPct, 2, 2)} p.&nbsp;a.
            </p>
            {returnSourceId === 'fundament' ? (
              <p className="rounded-lg border border-[#d8a47f]/20 bg-[#d8a47f]/[0.05] px-2.5 py-1.5 text-[10.5px] text-[#efe7dd]/75">
                Enthält bereits deinen Cash-Anteil aus Fundament — für reinen
                Aktien-Kern oben „ETF-Referenz (7,00&nbsp;%)“ testen.
              </p>
            ) : (
              <p>
                <strong className="text-[#efe7dd]/85">Wann anfassen?</strong>{' '}
                Möglichst nur nach starken Börsenjahren zum ruhigen Nachfüllen der
                Puffer.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Fairer Zwei-Seiten-Vergleich: Ehrliche Rendite-Bremse vs. Crash-Schutz-Effekt */}
      <div className="rounded-xl border border-[#d8a47f]/25 bg-[#151311] p-3 lg:p-4 text-xs leading-relaxed text-[#efe7dd]/[0.82] tabular-nums space-y-2.5 lg:space-y-3">
        {cashEuro + reserveEuro > 0 ? (
          <>
            {/* Mobil (< lg): klares grid-cols-2 Duell + 1 schlanker Sprung-Button */}
            <div className="lg:hidden print:hidden space-y-2.5">
              <div className="grid grid-cols-2 gap-2 items-stretch">
                <div className="flex flex-col justify-between rounded-xl border border-[#d8a47f]/25 bg-[#d8a47f]/[0.06] p-2.5 min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#d8a47f] leading-tight">
                    Ohne Crash ({durationYears} J.)
                  </p>
                  <p className="mt-1 font-serif-elegant text-lg font-bold text-[#d8a47f] leading-tight whitespace-nowrap">
                    {'\u2212'}
                    {formatIntDE(dragStats.cashDragEuro)}&nbsp;€
                  </p>
                  <p className="mt-1 text-[10px] leading-snug text-[#efe7dd]/65">
                    {formatPercent(dragStats.blendedReturnPct, 2, 2)} statt{' '}
                    {formatPercent(equityReturnPct, 2, 2)} Rendite
                  </p>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.07] p-2.5 min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#7ab093] leading-tight">
                    Crash in Jahr {crashYear}
                  </p>
                  <p
                    className={`mt-1 font-serif-elegant text-lg font-bold leading-tight whitespace-nowrap ${
                      crashBenefitEuro >= 0
                        ? STATUS_POSITIVE.text
                        : STATUS_HINT.text
                    }`}
                  >
                    {crashBenefitEuro > 0 ? '+' : ''}
                    {formatEuro(crashBenefitEuro)}
                  </p>
                  <p className="mt-1 text-[10px] leading-snug text-[#efe7dd]/65">
                    Schutz vs. ohne 3-Töpfe ({isRealView ? 'real' : 'nom.'})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onActivateBucketsInLab}
                className="wb-no-print flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#7ab093]/40 bg-[#121614] px-3 py-2 text-[11.5px] font-semibold text-[#7ab093] hover:border-[#7ab093]/70 hover:bg-[#7ab093]/15 transition cursor-pointer whitespace-nowrap"
              >
                <span>
                  {isBucketsActiveInLab
                    ? 'Im Entnahme-Labor aktiv · Hin'
                    : 'Im Entnahme-Labor live einblenden'}
                </span>
                <ArrowDown className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>

            {/* Desktop (lg+) & Print: unveränderter Zwei-Seiten-Vergleich */}
            <div className="hidden lg:grid print:grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
            {/* Seite 1: Ruhiger Markt (Preis) */}
            <div className="lg:col-span-7 flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#d8a47f]" />
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#d8a47f]">
                  1. Ruhiger Markt ohne Crash (Ehrlicher Preis)
                </p>
                <p className="mt-0.5">
                  Mit{' '}
                  <strong className="text-[#d8a47f]">
                    {formatPercent(dragStats.cashReserveSharePct, 0)}
                  </strong>{' '}
                  in Cash &amp; Reserve sinkt deine Misch-Rendite auf ca.{' '}
                  <strong className="text-[#efe7dd]">
                    {formatPercent(dragStats.blendedReturnPct, 2, 2)}
                  </strong>{' '}
                  statt{' '}
                  <strong className="text-[#e0937a]">
                    {formatPercent(equityReturnPct, 2, 2)}
                  </strong>{' '}
                  — das kostet über {durationYears} glatte Jahre ca.{' '}
                  <strong className="text-[#d8a47f]">
                    {'\u2212'}
                    {formatIntDE(dragStats.cashDragEuro)}&nbsp;€
                  </strong>{' '}
                  Endwert.
                </p>
              </div>
            </div>

            {/* Seite 2: Crash-Nutzen live aus dem Labor */}
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.07] px-3.5 py-3">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7ab093]">
                  2. Bei Crash in Jahr {crashYear} (Schutz-Effekt)
                </p>
                <p
                  className={`mt-0.5 font-serif-elegant text-lg font-bold ${
                    crashBenefitEuro >= 0
                      ? STATUS_POSITIVE.text
                      : STATUS_HINT.text
                  }`}
                >
                  {crashBenefitEuro > 0 ? '+' : ''}
                  {formatEuro(crashBenefitEuro)}{' '}
                  <span className="whitespace-nowrap">Schutz-Effekt</span>
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/65">
                  gegenüber ohne 3-Töpfe (
                  {isRealView ? 'heutige Kaufkraft' : 'nominal'})
                </p>
              </div>

              <button
                type="button"
                onClick={onActivateBucketsInLab}
                className="wb-no-print inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#7ab093]/40 bg-[#121614] px-3 py-2 text-[11px] font-semibold text-[#7ab093] hover:border-[#7ab093]/70 hover:bg-[#7ab093]/15 transition cursor-pointer whitespace-nowrap"
              >
                <span>
                  {isBucketsActiveInLab
                    ? 'Im Chart aktiv · Zum Labor'
                    : 'Im Chart live einblenden'}
                </span>
                <ArrowDown className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>
          </>
        ) : (
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#d8a47f]" />
            <p>
              <strong className="text-[#efe7dd]">
                Kein Cash-Puffer gewählt (0&nbsp;%):
              </strong>{' '}
              Dein gesamtes Kapital arbeitet mit{' '}
              <strong className="text-[#e0937a]">
                {formatPercent(equityReturnPct, 2, 2)}
              </strong>{' '}
              ohne Rendite-Bremse – dafür musst du Entnahmen auch mitten im
              Börsencrash direkt aus Topf 3 verkaufen.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default BucketStrategyCard;
