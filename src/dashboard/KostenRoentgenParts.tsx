import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import {
  SURFACE_TOOL,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { MobileCollapsibleCheckCard, getCheckStatusMeta } from './MobileTabHelpers';
import { InfoTooltip } from './InfoTooltip';
import type { WealthItem } from './WealthAllocationCard';
import type { SubscriptionItem } from './VertraegeCockpit';
import { monthlyEquivalent, calcContractDeadline } from './VertraegeCockpit';

export const INFLATION_RATE = 0.02;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

export const formatIntegerDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(value) ? value : 0)
  );

export const formatAxisEuro = (value: number): string => {
  if (value <= 0) return '0 €';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)} Mio.`;
  }
  if (value >= 1000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(value / 1000)}k €`;
  }
  return `${Math.round(value)} €`;
};

export const formatPercent = (value: number, maxDec = 2, minDec = 2): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value)} %`;

export const formatYearsMonths = (months: number | null): string => {
  if (months === null) return '> 40 J.';
  if (months <= 0) return '0 Mt.';
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} Mt.`;
  if (m === 0) return `${y} J.`;
  return `${y} J. · ${m} Mt.`;
};

export const formatAgeWithMonths = (baseAge: number, months: number | null): string => {
  if (months === null) return `> ${baseAge + 40} J.`;
  const totalMonths = Math.round(baseAge * 12 + months);
  const y = Math.floor(totalMonths / 12);
  const m = totalMonths % 12;
  return m === 0 ? `${y} J.` : `${y} J. ${m} Mt.`;
};

// Saubere Y-Achsen-Skalierung (z. B. 602k -> 700k statt 800k, <= ~16 % Luft oben)
export const niceScaleMax = (rawMax: number): number => {
  const safe = Math.max(1000, rawMax);
  const target = safe * 1.03;
  let step = 1000;
  if (target >= 2_000_000) step = 500_000;
  else if (target >= 1_000_000) step = 200_000;
  else if (target >= 500_000) step = 100_000;
  else if (target >= 200_000) step = 50_000;
  else if (target >= 50_000) step = 25_000;
  else if (target >= 10_000) step = 5_000;
  else step = 1_000;
  return Math.ceil(target / step) * step;
};

export const calcMonthsToTarget = (
  start: number,
  monthly: number,
  target: number,
  annualRatePct: number,
  realAdjusted: boolean
): number | null => {
  if (start >= target) return 0;
  const nominal = annualRatePct / 100;
  const effAnnual = realAdjusted
    ? (1 + nominal) / (1 + INFLATION_RATE) - 1
    : nominal;
  const monthlyRate = Math.pow(1 + Math.max(-0.5, effAnnual), 1 / 12) - 1;
  let bal = start;
  for (let m = 1; m <= 60 * 12; m += 1) {
    bal = bal * (1 + monthlyRate) + monthly;
    if (bal >= target) return m;
  }
  return null;
};

export const calcFutureValue = (
  start: number,
  monthly: number,
  years: number,
  annualRatePct: number,
  realAdjusted: boolean
): number => {
  const nominal = annualRatePct / 100;
  const effAnnual = realAdjusted
    ? (1 + nominal) / (1 + INFLATION_RATE) - 1
    : nominal;
  const monthlyRate = Math.pow(1 + Math.max(-0.5, effAnnual), 1 / 12) - 1;
  let bal = start;
  for (let m = 0; m < years * 12; m += 1) {
    bal = bal * (1 + monthlyRate) + monthly;
  }
  return bal;
};

// Numerische Bisektion für echte Effektivkostenquote (RIY = Reduction in Yield % p. a.)
export const solveRiyAnnualPct = (
  start: number,
  monthly: number,
  years: number,
  grossAnnualPct: number,
  realAdjusted: boolean,
  targetNetEndValue: number
): number => {
  if (years <= 0 || (start <= 0 && monthly <= 0)) return 0;
  const simForRiy = (riyPct: number): number => {
    const netPct = grossAnnualPct - riyPct;
    const nom = netPct / 100;
    const eff = realAdjusted ? (1 + nom) / (1 + INFLATION_RATE) - 1 : nom;
    const mRate = Math.pow(1 + Math.max(-0.5, eff), 1 / 12) - 1;
    let bal = start;
    for (let m = 1; m <= years * 12; m += 1) {
      const defl = realAdjusted ? Math.pow(1 + INFLATION_RATE, -m / 12) : 1;
      bal = bal * (1 + mRate) + monthly * defl;
    }
    return bal;
  };

  let low = -1.5;
  let high = Math.max(8, grossAnnualPct + 5);
  if (simForRiy(low) <= targetNetEndValue) return low;
  if (simForRiy(high) >= targetNetEndValue) return high;

  for (let i = 0; i < 48; i += 1) {
    const mid = (low + high) / 2;
    const val = simForRiy(mid);
    if (val > targetNetEndValue) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
};

// --- 1. Aufklappbare Rendite-Herleitung ("Warum 5,58 % und 7,23 %?") ---
interface ReturnBreakdownBoxProps {
  wealthItems: WealthItem[];
  grossAssets: number;
  investedAssets: number;
  totalReturn: number;
  investedReturn: number;
}

export const ReturnBreakdownBox: React.FC<ReturnBreakdownBoxProps> = ({
  wealthItems,
  grossAssets,
  investedAssets,
  totalReturn,
  investedReturn,
}) => {
  const [open, setOpen] = useState(false);
  const positiveItems = wealthItems.filter(
    (it) => it.group !== 'schuld' && Math.max(0, it.amount || 0) > 0
  );

  return (
    <div className="wb-no-print">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-[36px] items-center gap-1.5 text-[11px] font-medium text-[#e0937a]/90 hover:text-[#f3c1ae] transition cursor-pointer"
      >
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
        <span>
          Warum {formatPercent(totalReturn, 2, 2)} und {formatPercent(investedReturn, 2, 2)}?
        </span>
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-white/[0.08] bg-[#0b0a0a]/85 p-3.5 space-y-2.5 text-[11px] tabular-nums">
          <p className="text-[#efe7dd]/65 leading-snug">
            Gewichtete Modell-Rendite live aus deinen Assetklassen in <strong className="text-[#efe7dd]">Fundament</strong>:
          </p>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            {positiveItems.length === 0 ? (
              <span className="text-[#efe7dd]/50">Noch keine positiven Assets eingetragen.</span>
            ) : (
              positiveItems.map((it) => (
                <span
                  key={it.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.025] px-2 py-1 text-[#efe7dd]/80"
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: it.color }}
                  />
                  <span>
                    {it.name} {formatEuro(it.amount)} × {formatPercent(it.expectedReturn, 1, 1)}
                  </span>
                </span>
              ))
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-white/[0.06] pt-2.5">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.025] px-3 py-2">
              <span className="text-[#efe7dd]/70">
                Gesamtvermögen ({formatEuro(grossAssets)}):
              </span>
              <strong className="text-[#efe7dd]">
                {formatPercent(totalReturn, 2, 2)} p. a.
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/[0.07] px-3 py-2">
              <span className="text-[#efe7dd]/80">
                Nur investiertes Depot ({formatEuro(investedAssets)}):
              </span>
              <strong className="text-[#e0937a]">
                {formatPercent(investedReturn, 2, 2)} p. a.
              </strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- 2. Dein Kosten-Check (5 Live-Ampeln) ---
type CheckTone = 'ok' | 'work' | 'warn';
type KostenCheckId = 'fixkosten' | 'abos' | 'produkt' | 'kuendigung' | 'sparrate';

interface KostenCheckCardProps {
  monthlyNet: number;
  monthlyFixed: number;
  monthlySavings: number;
  subscriptionsList: SubscriptionItem[];
  shareOfGrossGainPct: number;
  compareLabel: string;
  potentialMonthly: number;
  onJumpToZone: (zoneId: string) => void;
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

export const KostenCheckCard: React.FC<KostenCheckCardProps> = ({
  monthlyNet,
  monthlyFixed,
  monthlySavings,
  subscriptionsList,
  shareOfGrossGainPct,
  compareLabel,
  potentialMonthly,
  onJumpToZone,
}) => {
  const [openId, setOpenId] = useState<KostenCheckId | null>(null);

  const safeNet = Math.max(1, monthlyNet);
  const fixQuote = monthlyNet > 0 ? (monthlyFixed / safeNet) * 100 : 0;
  const fixTone: CheckTone =
    monthlyNet <= 0 ? 'work' : fixQuote <= 55 ? 'ok' : fixQuote <= 65 ? 'work' : 'warn';

  const subMonthlyTotal = subscriptionsList.reduce(
    (s, it) => s + monthlyEquivalent(it),
    0
  );
  const subQuote = monthlyNet > 0 ? (subMonthlyTotal / safeNet) * 100 : 0;
  const subTone: CheckTone =
    subscriptionsList.length === 0
      ? 'work'
      : subQuote <= 5
        ? 'ok'
        : subQuote <= 10
          ? 'work'
          : 'warn';

  const prodTone: CheckTone =
    shareOfGrossGainPct < 10 ? 'ok' : shareOfGrossGainPct <= 20 ? 'work' : 'warn';

  const deadlines = subscriptionsList
    .map((it) => calcContractDeadline(it))
    .filter((d): d is NonNullable<typeof d> => d !== null);
  const withDateCount = deadlines.length;
  const urgentSoon = deadlines.filter(
    (d) => d.urgency === 'urgent' || d.urgency === 'past'
  ).length;
  const dueWithin60 = deadlines.filter((d) => d.urgency === 'soon').length;
  const cancelTone: CheckTone =
    subscriptionsList.length === 0
      ? 'work'
      : urgentSoon > 0
        ? 'warn'
        : withDateCount === subscriptionsList.length && dueWithin60 === 0
          ? 'ok'
          : 'work';

  const baseRate = monthlyNet > 0 ? (monthlySavings / safeNet) * 100 : 0;
  const newRate = monthlyNet > 0 ? ((monthlySavings + potentialMonthly) / safeNet) * 100 : 0;
  const leverageTone: CheckTone =
    potentialMonthly >= 100 ? 'ok' : potentialMonthly > 0 ? 'work' : 'work';

  const checks: {
    id: KostenCheckId;
    title: string;
    metric: string;
    tone: CheckTone;
    tip: string;
    actionLabel: string;
    zoneId: string;
  }[] = [
    {
      id: 'fixkosten',
      title: 'Fixkosten-Quote',
      metric:
        monthlyNet <= 0
          ? 'Netto eintragen'
          : `${formatPercent(fixQuote, 1, 1)} (${fixQuote <= 55 ? 'stark' : fixQuote <= 65 ? 'beachten' : 'prüfen'})`,
      tone: fixTone,
      tip:
        fixTone === 'ok'
          ? 'Stabile Fixkosten-Quote unter 55 % – du behältst Luft für Sparrate und Rücklagen.'
          : fixTone === 'work'
            ? 'Zwischen 55–65 %: große Fixkosten (Miete, Mobilität, Verträge) jährlich kurz gegenprüfen.'
            : 'Über 65 % Fixkosten schränken deine Flexibilität stark ein – erst die größten Blöcke prüfen.',
      actionLabel: 'Fixkosten in Zone 01 einordnen',
      zoneId: 'kosten-zone-1',
    },
    {
      id: 'abos',
      title: 'Abo- & Vertragsanteil',
      metric:
        subscriptionsList.length === 0
          ? 'Noch keine Verträge erfasst'
          : `${formatPercent(subQuote, 1, 1)} (${formatEuro(subMonthlyTotal)}/Mt.)`,
      tone: subTone,
      tip:
        subscriptionsList.length === 0
          ? 'Trage deine echten Abos & Verträge in Zone 03 lokal ein, um stille Abflüsse sichtbar zu machen.'
          : subTone === 'ok'
            ? 'Schlanker Abo-Anteil unter 5 % deines Nettoeinkommens.'
            : 'Prüfe ungenutzte oder doppelte Verträge und markiere sie im Inventar als „Prüfen“.',
      actionLabel: 'Zu Zone 03 (Verträge)',
      zoneId: 'kosten-zone-3',
    },
    {
      id: 'produkt',
      title: 'Produktkosten',
      metric: `${formatPercent(shareOfGrossGainPct, 0, 0)} der Brutto-Erträge`,
      tone: prodTone,
      tip:
        prodTone === 'ok'
          ? `Geringer Gebühren-Unterschied im Vergleich „${compareLabel}“.`
          : `Im aktuellen Vergleich („${compareLabel}“) fressen Produktkosten ${formatPercent(shareOfGrossGainPct, 0, 0)} der Brutto-Erträge vor Steuern.`,
      actionLabel: 'Gebühren in Zone 02 prüfen',
      zoneId: 'kosten-zone-2',
    },
    {
      id: 'kuendigung',
      title: 'Fristen-Pflege',
      metric:
        subscriptionsList.length === 0
          ? '0 Stichtage'
          : urgentSoon > 0
            ? `${urgentSoon} dringend (≤ 14 T.)`
            : dueWithin60 > 0
              ? `${dueWithin60} bald (≤ 60 T.)`
              : `${withDateCount} / ${subscriptionsList.length} mit Datum`,
      tone: cancelTone,
      tip:
        subscriptionsList.length === 0
          ? 'Mit einem hinterlegten Stichtag kannst du per Klick eine .ics-Kalendererinnerung erstellen.'
          : urgentSoon > 0
            ? 'Mindestens ein Vertrag läuft in weniger als 14 Tagen aus – jetzt prüfen und ggf. kündigen.'
            : 'Hinterlege bei allen laufenden Verträgen das Kündigungsdatum für ruhige Jahres-Checks.',
      actionLabel: 'Stichtage in Zone 03 pflegen',
      zoneId: 'kosten-zone-3',
    },
    {
      id: 'sparrate',
      title: 'Sparquoten-Hebel',
      metric: `${formatPercent(baseRate, 1, 1)} → ${formatPercent(newRate, 1, 1)}`,
      tone: leverageTone,
      tip:
        potentialMonthly > 0
          ? `Durch +${formatEuro(potentialMonthly)}/Mt. Einsparpotenzial steigt deine Sparquote spürbar auf ${formatPercent(newRate, 1, 1)}.`
          : 'Aktiviere in der 100-€-Challenge realistische Einsparungen oder übernimm geprüfte Verträge.',
      actionLabel: 'Zur 100-€-Challenge',
      zoneId: 'kosten-challenge',
    },
  ];

  const strongCount = checks.filter((c) => c.tone === 'ok').length;
  const checkStatus = getCheckStatusMeta(strongCount, checks.length);

  return (
    <MobileCollapsibleCheckCard
      title="Kosten-Check"
      passedCount={strongCount}
      totalCount={checks.length}
    >
    <div className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-5 space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            Dein Kosten-Check
          </p>
          <InfoTooltip
            title="Dein Kosten-Check"
            text="5 automatische Live-Ampeln für Fixkosten, Abos, Produktgebühren, Kündigungsfristen und deinen Sparquoten-Hebel."
          />
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${checkStatus.pillClass}`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${checkStatus.dotClass}`} />
          <span>{checkStatus.label}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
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
                <span className="inline-flex items-center gap-2 min-w-0">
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
            <p className="text-[#efe7dd]/80 leading-relaxed">{current.tip}</p>
            <button
              type="button"
              onClick={() => onJumpToZone(current.zoneId)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 font-semibold text-[#e0937a] hover:text-[#f3c1ae] transition cursor-pointer whitespace-nowrap"
            >
              <span>{current.actionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })()}
    </div>
    </MobileCollapsibleCheckCard>
  );
};

// --- 3. "Große Hebel vs. Kleinkram" (streng konsistente Rendite & Restlaufzeit + klickbar) ---
interface BigThreeComparisonCardProps {
  horizonYears: number;
  annualReturnPct: number;
  realAdjusted: boolean;
  hourlyWage: number;
  startCapital: number;
  monthlySavings: number;
  targetCapital: number;
  liveProductFeeLossEuro: number;
  liveProductFeeCmpEnd: number;
  liveProductFeeLabel: string;
  selectedMonthlyAmount?: number;
  onSelectHabitAmount?: (amount: number, presetId: string) => void;
  onJumpToZone2?: () => void;
}

export const BigThreeComparisonCard: React.FC<BigThreeComparisonCardProps> = ({
  horizonYears,
  annualReturnPct,
  realAdjusted,
  hourlyWage,
  startCapital,
  monthlySavings,
  targetCapital,
  liveProductFeeLossEuro,
  liveProductFeeLabel,
  selectedMonthlyAmount,
  onSelectHabitAmount,
  onJumpToZone2,
}) => {
  const [openMobile, setOpenMobile] = useState<boolean>(false);
  const safeWage = Math.max(1, hourlyWage);
  const baseMonths = calcMonthsToTarget(
    startCapital,
    monthlySavings,
    targetCapital,
    annualReturnPct,
    realAdjusted
  );

  // Konsistente Berechnung der Zielkapital-Verzögerung über dieselbe Basis-Rendite!
  const monthsForMonthlyDrain = (monthlyAmt: number): number | null => {
    const withAmt = calcMonthsToTarget(
      startCapital,
      monthlySavings + Math.max(0, monthlyAmt),
      targetCapital,
      annualReturnPct,
      realAdjusted
    );
    if (baseMonths === 0) return 0;
    if (baseMonths !== null && withAmt !== null) return Math.max(0, baseMonths - withAmt);
    return null;
  };

  // Annuitäten-Endwertfaktor für 1 €/Mt. auf derselben Rendite-Basis wie Zone 01
  const fvPerEuroMonthly = calcFutureValue(0, 1, horizonYears, annualReturnPct, realAdjusted);
  const feeEquivMonthly =
    fvPerEuroMonthly > 0 && liveProductFeeLossEuro > 0
      ? liveProductFeeLossEuro / fvPerEuroMonthly
      : 0;

  const makeHabitLever = (id: string, presetId: string, label: string, monthlyAmt: number) => {
    const endValue = calcFutureValue(0, monthlyAmt, horizonYears, annualReturnPct, realAdjusted);
    const workWeeks = (monthlyAmt * 12) / safeWage / 40;
    return {
      id,
      presetId,
      monthlyAmt,
      label,
      sub: `${monthlyAmt} €/Mt. · ca. ${workWeeks.toFixed(1).replace('.', ',')} Arbeitsw./Jahr`,
      endValue,
      monthsSaved: monthsForMonthlyDrain(monthlyAmt),
    };
  };

  const levers = [
    makeHabitLever('streaming', 'streaming', 'Streaming & Abos', 35),
    makeHabitLever('auswaerts', 'auswaerts', 'Auswärts & Lieferdienst', 150),
    makeHabitLever('auto', 'auto', 'Auto / Leasing-Aufpreis', 250),
    {
      id: 'gebuehren',
      presetId: '',
      monthlyAmt: 0,
      label: 'Hohe Produktgebühren',
      sub: `Live aus Zone 02 (${liveProductFeeLabel}) · ca. ${formatEuro(feeEquivMonthly)}/Mt.-Äquivalent`,
      endValue: Math.max(0, liveProductFeeLossEuro),
      monthsSaved: monthsForMonthlyDrain(feeEquivMonthly),
    },
  ];

  const maxVal = Math.max(1, ...levers.map((l) => l.endValue));
  const maxId = levers.reduce((best, cur) => (cur.endValue > best.endValue ? cur : best), levers[0]).id;

  return (
    <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] overflow-hidden">
      {/* Mobile (< lg): 1-zeiliger Akkordeon-Kopf */}
      <button
        type="button"
        aria-expanded={openMobile}
        onClick={() => setOpenMobile((v) => !v)}
        className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-white/[0.02] cursor-pointer"
      >
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#e0937a]">
          Große Hebel vs. Kleinkram (4 Beispiele)
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
            openMobile ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        className={`${
          openMobile ? 'block border-t border-white/[0.06]' : 'hidden lg:block print:block'
        } p-4 sm:p-5 space-y-3.5`}
      >
        <div className="hidden lg:flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
              Große Hebel vs. Kleinkram
            </p>
            <InfoTooltip
              title="Große Hebel vs. Kleinkram"
              text={`Alle 4 Zeilen nutzen einheitlich ${formatPercent(annualReturnPct, 2, 2)} p. a. (${horizonYears} J.). Der Zielkapital-Hebel der Produktgebühren wird über ihr exaktes Monats-Äquivalent berechnet – so ergibt ein größerer Euro-Betrag niemals weniger Zeitverlust. Klicke eine Zeile an zum Übernehmen oder Springen.`}
            />
          </div>
          <span className="text-[10.5px] text-[#efe7dd]/55 tabular-nums">
            Endwert-Effekt ({horizonYears} J.) · Zielkapital-Hebel
          </span>
        </div>

        <div className="space-y-2">
          {levers.map((lv) => {
            const pct = clamp((lv.endValue / maxVal) * 100, lv.endValue > 0 ? 3 : 0, 100);
            const isTop = lv.id === maxId && lv.endValue > 0;
            const isSelected =
              selectedMonthlyAmount !== undefined &&
              lv.id !== 'gebuehren' &&
              lv.monthlyAmt === selectedMonthlyAmount;
            return (
              <button
                key={lv.id}
                type="button"
                onClick={() => {
                  if (lv.id === 'gebuehren') onJumpToZone2?.();
                  else onSelectHabitAmount?.(lv.monthlyAmt, lv.presetId);
                }}
                className={`block w-full min-h-[44px] rounded-lg border px-2.5 py-2 text-left transition cursor-pointer space-y-1.5 ${
                  isSelected
                    ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.05]'
                    : 'border-transparent hover:border-[#e0937a]/40 hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs tabular-nums">
                  <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span
                      className={`font-semibold ${
                        isTop ? 'text-[#e0937a]' : 'text-[#efe7dd]/90'
                      }`}
                    >
                      {lv.label}
                    </span>
                    {isSelected && (
                      <span className="rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#f3c1ae]">
                        Gewählt
                      </span>
                    )}
                    <span className="text-[10.5px] text-[#efe7dd]/50">
                      {lv.sub}
                    </span>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <strong className={isTop ? 'text-[#e0937a]' : 'text-[#efe7dd]'}>
                      {formatEuro(lv.endValue)}
                    </strong>
                    <span className="text-[10.5px] text-[#efe7dd]/55 min-w-[66px] text-right whitespace-nowrap">
                      {baseMonths === 0
                        ? 'Ziel erreicht'
                        : lv.monthsSaved && lv.monthsSaved > 0
                          ? `ca. ${formatYearsMonths(lv.monthsSaved)}`
                          : '0 Mt.'}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 text-[#e0937a]/60 ${
                        lv.id !== 'gebuehren' ? '-rotate-90 lg:rotate-0' : ''
                      }`}
                    />
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isTop
                        ? 'bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae]'
                        : lv.id === 'gebuehren'
                          ? 'bg-[#c96a61]/80'
                          : 'bg-[#efe7dd]/45'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] leading-relaxed text-[#efe7dd]/65 border-t border-white/[0.06] pt-2.5">
          Nicht jedes kleine Abo macht arm — oft entscheiden wenige große Hebel (Mobilität, Fixkosten, Produktgebühren) über Jahre deines Lebens.
        </p>
      </div>
    </div>
  );
};
