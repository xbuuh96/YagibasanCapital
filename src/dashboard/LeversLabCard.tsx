import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import {
  MobileCollapsibleCheckCard,
  MobileStickyResultBar,
  OptimisticReturnHint,
  activateMobileZone,
  getCheckStatusMeta,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_TOOL,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { DashboardTabId } from './dashboardConfig';
import type { PositiveWealthGroup, WealthItem } from './WealthAllocationCard';
import { migrateLegacyWealthGroup } from './WealthAllocationCard';
import type { ProjGrowthModel } from './ProjektionTab';

export type LeverRankMetric = 'value' | 'time';
export type LeverRankHorizon = 10 | 'plan' | 35;
export type LeverCompareSave = 50 | 100 | 200 | 300;
export type LeverCompareReturn = 0.5 | 1 | 2;

export interface LeverSnapshot {
  monthlySavings: number;
  targetAge: number;
  projectionYears: number;
  projectionUseCustom: boolean;
}

export interface LeversLabCardProps {
  age: number;
  monthlyNet: number;
  monthlySavings: number;
  targetCapital: number;
  emergencyActualEuro: number;
  emergencyTargetEuro: number;
  wealthItems: WealthItem[];
  planAlloc: Record<PositiveWealthGroup, number>;
  grossAssets: number;
  exactFundamentReturn: number;
  horizonYears: number;
  baseReturnOverride: number | null;
  baseSavingsDynamicPct: number;
  growthModel: ProjGrowthModel;
  capEmergencyFund: boolean;
  showReal: boolean;
  inflationPct: number;
  // Persisted lever state
  leverExtraSave: number;
  onChangeLeverExtraSave: (next: number) => void;
  leverExtraYears: number;
  onChangeLeverExtraYears: (next: number) => void;
  leverReturnDeltaPct: number;
  onChangeLeverReturnDeltaPct: (next: number) => void;
  leverDynamicPct: number;
  onChangeLeverDynamicPct: (next: number) => void;
  leverOneTimeBoost: number;
  onChangeLeverOneTimeBoost: (next: number) => void;
  leverRankHorizon: LeverRankHorizon;
  onChangeLeverRankHorizon: (next: LeverRankHorizon) => void;
  leverCompareSave: LeverCompareSave;
  onChangeLeverCompareSave: (next: LeverCompareSave) => void;
  leverCompareReturn: LeverCompareReturn;
  onChangeLeverCompareReturn: (next: LeverCompareReturn) => void;
  leverSnapshot: LeverSnapshot | null;
  // Actions
  onApplyPreset: (preset: {
    extraSave: number;
    extraYears: number;
    returnDeltaPct: number;
    dynamicPct: number;
    oneTimeBoost: number;
  }) => void;
  onApplyToFundament: () => void;
  onUndoApply: () => void;
  onResetLevers: () => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  onScrollToZone02?: () => void;
}

interface BucketMeta {
  id: PositiveWealthGroup;
  defaultReturn: number;
}

const BUCKET_ORDER: readonly BucketMeta[] = [
  { id: 'notgroschen', defaultReturn: 0.0 },
  { id: 'reserve', defaultReturn: 1.5 },
  { id: 'etfs', defaultReturn: 7.0 },
  { id: 'einzelaktien', defaultReturn: 7.5 },
  { id: 'krypto', defaultReturn: 8.0 },
];

interface BucketBaseline {
  id: PositiveWealthGroup;
  startEuro: number;
  weight: number;
  baseReturnPct: number;
}

const MINUS = '\u2212';
const MAX_GOAL_MONTHS = 720; // 60 Jahre
const CROSSOVER_YEARS = 35;
const BASE_YEAR = new Date().getFullYear();

const SAVE_COMPARE_OPTIONS: readonly LeverCompareSave[] = [50, 100, 200, 300];
const RETURN_COMPARE_OPTIONS: readonly LeverCompareReturn[] = [0.5, 1, 2];

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const formatEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded < 0) {
    return `${MINUS}${new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(Math.abs(rounded))}`;
  }
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(rounded);
};

const formatSignedEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatEuro(rounded)}`;
  if (rounded < 0) return formatEuro(rounded);
  return formatEuro(0);
};

const formatCompactK = (value: number): string => {
  const abs = Math.abs(value);
  const sign = value < 0 ? MINUS : '';
  if (abs >= 1_000_000) {
    const mio = abs / 1_000_000;
    return `${sign}${mio.toFixed(mio >= 10 ? 0 : 1).replace('.', ',')} Mio. €`;
  }
  if (abs >= 1000) {
    return `${sign}${Math.round(abs / 1000).toLocaleString('de-DE')}k\u00a0€`;
  }
  return `${sign}${Math.round(abs).toLocaleString('de-DE')}\u00a0€`;
};

const formatPctDE = (val: number, digits = 1): string =>
  `${val.toFixed(digits).replace('.', ',')}\u00a0%`;

const formatTimeSaved = (months: number): string => {
  const absM = Math.abs(Math.round(months));
  if (absM === 0) return '0 Monate';
  if (absM < 12) return `${absM} ${absM === 1 ? 'Monat' : 'Monate'}`;
  const yrs = absM / 12;
  const formatted = yrs.toFixed(1).replace('.', ',').replace(',0', '');
  return `${formatted} ${yrs === 1 ? 'Jahr' : 'Jahre'}`;
};

const formatTimeSavedShort = (months: number): string => {
  const absM = Math.abs(Math.round(months));
  if (absM === 0) return '0 Mt.';
  if (absM < 12) return `${absM} Mt.`;
  const yrs = absM / 12;
  const formatted = yrs.toFixed(1).replace('.', ',').replace(',0', '');
  return `${formatted} J.`;
};

const getNiceYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  if (!Number.isFinite(rawMax) || rawMax <= 0) {
    return { max: 100000, ticks: [0, 25000, 50000, 75000, 100000] };
  }
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / magnitude;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;
  const step = niceNorm * magnitude;
  const max = Math.ceil(rawMax / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.01; v += step) {
    ticks.push(Math.round(v));
  }
  return { max, ticks };
};

const buildBucketBaselines = (
  wealthItems: WealthItem[],
  planAlloc: Record<PositiveWealthGroup, number>,
  grossAssets: number
): {
  buckets: BucketBaseline[];
  startTotal: number;
  blendedReturn: number;
  redirectTargetId: PositiveWealthGroup;
} => {
  const sums: Record<PositiveWealthGroup, number> = {
    notgroschen: 0,
    reserve: 0,
    etfs: 0,
    einzelaktien: 0,
    krypto: 0,
  };
  const retWeighted: Record<PositiveWealthGroup, number> = {
    notgroschen: 0,
    reserve: 0,
    etfs: 0,
    einzelaktien: 0,
    krypto: 0,
  };

  for (const it of wealthItems) {
    if (it.group === 'schuld' || it.group === 'immobilie') continue;
    const grp = migrateLegacyWealthGroup(it.group) as PositiveWealthGroup;
    const amt = Math.max(0, it.amount || 0);
    const rate = Number.isFinite(it.expectedReturn) ? it.expectedReturn : 0;
    sums[grp] += amt;
    retWeighted[grp] += amt * rate;
  }

  const positiveSum = BUCKET_ORDER.reduce((s, b) => s + sums[b.id], 0);
  const allocSum = Math.max(
    1,
    BUCKET_ORDER.reduce((s, b) => s + Math.max(0, planAlloc[b.id] ?? 0), 0)
  );
  const startTotal = positiveSum > 0 ? positiveSum : Math.max(0, grossAssets);

  const buckets: BucketBaseline[] = BUCKET_ORDER.map((meta) => {
    const startEuro =
      positiveSum > 0
        ? sums[meta.id]
        : (startTotal * Math.max(0, planAlloc[meta.id] ?? 0)) / allocSum;
    const weight =
      positiveSum > 0
        ? sums[meta.id] / positiveSum
        : Math.max(0, planAlloc[meta.id] ?? 0) / allocSum;
    const baseReturnPct =
      sums[meta.id] > 0 ? retWeighted[meta.id] / sums[meta.id] : meta.defaultReturn;
    return { id: meta.id, startEuro, weight, baseReturnPct };
  });

  const blendedReturn = buckets.reduce((s, b) => s + b.weight * b.baseReturnPct, 0);

  let redirectTargetId: PositiveWealthGroup = 'etfs';
  const etfBucket = buckets.find((b) => b.id === 'etfs');
  if (!etfBucket || etfBucket.weight <= 0) {
    const fallback = [...buckets]
      .filter((b) => b.id !== 'notgroschen')
      .sort((a, b) => b.weight - a.weight)[0];
    if (fallback && fallback.weight > 0) redirectTargetId = fallback.id;
  }

  return { buckets, startTotal, blendedReturn, redirectTargetId };
};

const toEffMonthlyRate = (
  nomAnnualPct: number,
  showReal: boolean,
  inflationPct: number
): number => {
  const nom = nomAnnualPct / 100;
  const infl = showReal ? Math.max(0, inflationPct) / 100 : 0;
  const effAnnual = (1 + nom) / (1 + infl) - 1;
  return Math.pow(Math.max(0.05, 1 + effAnnual), 1 / 12) - 1;
};

interface SimInput {
  buckets: BucketBaseline[];
  redirectTargetId: PositiveWealthGroup;
  years: number;
  monthlySavings: number;
  savingsDynamicPct: number;
  growthModel: ProjGrowthModel;
  capEmergencyFund: boolean;
  emergencyTargetEuro: number;
  showReal: boolean;
  inflationPct: number;
  baseReturnOverrideDelta: number;
  returnDeltaPct: number;
  oneTimeBoost: number;
  targetCapital: number;
}

interface SimResult {
  yearlyTotals: number[];
  yearlyContribs: number[];
  endTotal: number;
  endContrib: number;
  goalMonths: number | null;
}

const simulateLeverScenario = (params: SimInput): SimResult => {
  const {
    buckets,
    redirectTargetId,
    years,
    monthlySavings,
    savingsDynamicPct,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    inflationPct,
    baseReturnOverrideDelta,
    returnDeltaPct,
    oneTimeBoost,
    targetCapital,
  } = params;

  const esc = Math.max(0, savingsDynamicPct) / 100;
  const n = buckets.length;
  const boost = Math.max(0, oneTimeBoost);
  const redirectIdx = Math.max(
    0,
    buckets.findIndex((b) => b.id === redirectTargetId)
  );
  const notgIdx = buckets.findIndex((b) => b.id === 'notgroschen');
  const hasCap = capEmergencyFund && emergencyTargetEuro > 0;

  const bal = buckets.map((b, i) => b.startEuro + (i === redirectIdx ? boost : 0));
  const contrib = buckets.map((b, i) => b.startEuro + (i === redirectIdx ? boost : 0));
  const startTotal = bal.reduce((a, b) => a + b, 0);
  const blendedStartRate = buckets.reduce((s, b) => s + b.weight * b.baseReturnPct, 0);

  const totalScenarioNom = Math.max(
    0,
    blendedStartRate + baseReturnOverrideDelta + returnDeltaPct
  );
  const rebalFullMr = toEffMonthlyRate(totalScenarioNom, showReal, inflationPct);

  const restSumW = buckets.reduce((s, b, i) => (i === notgIdx ? s : s + b.weight), 0);
  const restTargetWeights = buckets.map((b, i) =>
    i === notgIdx ? 0 : restSumW > 0 ? b.weight / restSumW : 0
  );
  const restBaseReturn = buckets.reduce(
    (s, b, i) => (i === notgIdx ? s : s + restTargetWeights[i] * b.baseReturnPct),
    0
  );
  const restScenarioNom = Math.max(
    0,
    restBaseReturn + baseReturnOverrideDelta + returnDeltaPct
  );
  const restMr = toEffMonthlyRate(restScenarioNom, showReal, inflationPct);
  const notgNom = Math.max(0, notgIdx >= 0 ? buckets[notgIdx].baseReturnPct : 0);
  const notgMr = toEffMonthlyRate(notgNom, showReal, inflationPct);

  const driftMrs = buckets.map((b) => {
    const rawNom = b.baseReturnPct + baseReturnOverrideDelta + returnDeltaPct;
    const effNom =
      b.id === 'notgroschen' ? Math.max(0, b.baseReturnPct) : Math.max(0, rawNom);
    return toEffMonthlyRate(effNom, showReal, inflationPct);
  });

  const maxYears = Math.max(years, Math.ceil(MAX_GOAL_MONTHS / 12));
  const yearlyTotals: number[] = [startTotal];
  const yearlyContribs: number[] = [startTotal];

  let rebalTotal = startTotal;
  let rebalContribTotal = startTotal;
  let goalMonths: number | null =
    targetCapital <= 0 ? 0 : startTotal >= targetCapital ? 0 : null;

  for (let y = 0; y < maxYears; y += 1) {
    const curMonthly = Math.max(0, monthlySavings) * Math.pow(1 + esc, y);
    for (let m = 0; m < 12; m += 1) {
      let curTotal = 0;
      if (growthModel === 'rebalanced' && !hasCap) {
        rebalTotal = rebalTotal * (1 + rebalFullMr) + curMonthly;
        rebalContribTotal += curMonthly;
        curTotal = rebalTotal;
      } else if (growthModel === 'rebalanced' && hasCap && notgIdx >= 0 && restSumW > 0) {
        bal[notgIdx] = bal[notgIdx] * (1 + notgMr);
        let restTotal = 0;
        for (let i = 0; i < n; i += 1) {
          if (i !== notgIdx) restTotal += bal[i];
        }
        restTotal = restTotal * (1 + restMr);

        const rawNotgAdd = curMonthly * buckets[notgIdx].weight;
        const allowedNotg = Math.min(
          rawNotgAdd,
          Math.max(0, emergencyTargetEuro - bal[notgIdx])
        );
        const restAdd = curMonthly - allowedNotg;
        bal[notgIdx] += allowedNotg;
        contrib[notgIdx] += allowedNotg;
        restTotal += restAdd;

        for (let i = 0; i < n; i += 1) {
          if (i === notgIdx) continue;
          bal[i] = restTotal * restTargetWeights[i];
          contrib[i] += restAdd * restTargetWeights[i];
        }
        curTotal = bal.reduce((a, b) => a + b, 0);
      } else {
        for (let i = 0; i < n; i += 1) {
          bal[i] = bal[i] * (1 + driftMrs[i]);
        }
        let overflow = 0;
        if (hasCap && notgIdx >= 0) {
          const rawNotgAdd = curMonthly * buckets[notgIdx].weight;
          const allowedNotg = Math.min(
            rawNotgAdd,
            Math.max(0, emergencyTargetEuro - bal[notgIdx])
          );
          overflow = rawNotgAdd - allowedNotg;
          bal[notgIdx] += allowedNotg;
          contrib[notgIdx] += allowedNotg;
        }
        for (let i = 0; i < n; i += 1) {
          if (hasCap && i === notgIdx) continue;
          const add = curMonthly * buckets[i].weight + (i === redirectIdx ? overflow : 0);
          bal[i] += add;
          contrib[i] += add;
        }
        curTotal = bal.reduce((a, b) => a + b, 0);
      }

      if (goalMonths === null && targetCapital > 0 && curTotal >= targetCapital) {
        goalMonths = y * 12 + m + 1;
      }
    }

    if (y < years) {
      if (growthModel === 'rebalanced' && !hasCap) {
        yearlyTotals.push(rebalTotal);
        yearlyContribs.push(rebalContribTotal);
      } else {
        yearlyTotals.push(bal.reduce((a, b) => a + b, 0));
        yearlyContribs.push(contrib.reduce((a, b) => a + b, 0));
      }
    }

    if (y >= years && goalMonths !== null) {
      break;
    }
  }

  return {
    yearlyTotals,
    yearlyContribs,
    endTotal: yearlyTotals[years] ?? yearlyTotals[yearlyTotals.length - 1] ?? startTotal,
    endContrib:
      yearlyContribs[years] ?? yearlyContribs[yearlyContribs.length - 1] ?? startTotal,
    goalMonths,
  };
};

type CheckId = 'winner' | 'phase' | 'emergency' | 'concentration' | 'goal';
type CheckTone = 'ok' | 'work' | 'warn';

interface LeverRow {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  effort: string;
  tooltipTitle: string;
  tooltipText: string;
  calcLine: string;
  riskNote: string;
  actionLabel: string;
  actionKind: 'kosten' | 'fundament' | 'zone02' | 'combo';
  endDeltaEuro: number;
  monthsSaved: number;
  isHorizonLever?: boolean;
}

const dotCls = (tone: CheckTone) =>
  tone === 'ok'
    ? STATUS_POSITIVE.dot
    : tone === 'work'
      ? STATUS_HINT.dot
      : STATUS_CAUTION.dot;

const metricToneCls = (tone: CheckTone) =>
  tone === 'ok'
    ? STATUS_POSITIVE.text
    : tone === 'work'
      ? STATUS_HINT.text
      : STATUS_CAUTION.text;

const tileBorderCls = (tone: CheckTone, isOpen: boolean) => {
  if (isOpen) return 'border-[#e0937a]/55 bg-[#191412]';
  if (tone === 'warn') return `${STATUS_CAUTION.border} bg-[#181312]`;
  if (tone === 'work') return `${STATUS_HINT.border} bg-[#171412]`;
  return 'border-white/[0.10] bg-[#141211] hover:border-[#e0937a]/35';
};

export const LeversLabCard: React.FC<LeversLabCardProps> = ({
  age,
  monthlyNet,
  monthlySavings,
  targetCapital,
  emergencyActualEuro,
  emergencyTargetEuro,
  wealthItems,
  planAlloc,
  grossAssets,
  exactFundamentReturn,
  horizonYears,
  baseReturnOverride,
  baseSavingsDynamicPct,
  growthModel,
  capEmergencyFund,
  showReal,
  inflationPct,
  leverExtraSave,
  onChangeLeverExtraSave,
  leverExtraYears,
  onChangeLeverExtraYears,
  leverReturnDeltaPct,
  onChangeLeverReturnDeltaPct,
  leverDynamicPct,
  onChangeLeverDynamicPct,
  leverOneTimeBoost,
  onChangeLeverOneTimeBoost,
  leverRankHorizon,
  onChangeLeverRankHorizon,
  leverCompareSave,
  onChangeLeverCompareSave,
  leverCompareReturn,
  onChangeLeverCompareReturn,
  leverSnapshot,
  onApplyPreset,
  onApplyToFundament,
  onUndoApply,
  onResetLevers,
  onNavigateTab,
  onScrollToZone02,
}) => {
  const [openCheckId, setOpenCheckId] = useState<CheckId | null>(null);
  const [showComboInputsMobile, setShowComboInputsMobile] = useState<boolean>(false);
  const [showCrossoverYearsMobile, setShowCrossoverYearsMobile] = useState<boolean>(false);
  const [openLeverId, setOpenLeverId] = useState<string | null>(null);
  const [crossHoverYr, setCrossHoverYr] = useState<number | null>(null);

  const safeHorizon = clamp(Math.round(horizonYears), 1, 60);
  const rankHorizonYears =
    leverRankHorizon === 10 ? 10 : leverRankHorizon === 35 ? 35 : safeHorizon;

  const effectiveBaseReturn =
    typeof baseReturnOverride === 'number' && Number.isFinite(baseReturnOverride)
      ? clamp(baseReturnOverride, 0, 999)
      : exactFundamentReturn;

  const baseline = useMemo(
    () => buildBucketBaselines(wealthItems, planAlloc, grossAssets),
    [wealthItems, planAlloc, grossAssets]
  );
  const baseReturnOverrideDelta = effectiveBaseReturn - baseline.blendedReturn;

  const makeSim = (overrides: Partial<SimInput> = {}): SimResult =>
    simulateLeverScenario({
      buckets: baseline.buckets,
      redirectTargetId: baseline.redirectTargetId,
      years: safeHorizon,
      monthlySavings,
      savingsDynamicPct: baseSavingsDynamicPct,
      growthModel,
      capEmergencyFund,
      emergencyTargetEuro,
      showReal,
      inflationPct,
      baseReturnOverrideDelta,
      returnDeltaPct: 0,
      oneTimeBoost: 0,
      targetCapital,
      ...overrides,
    });

  const scrollToZone02 = () => {
    if (onScrollToZone02) {
      onScrollToZone02();
    } else {
      const el = document.getElementById('stellschrauben-zone-02');
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }
  };

  // Basis-Plan Winner (für die Live-Ampeln)
  const planRanking = useMemo(() => {
    const base = makeSim({ years: safeHorizon });
    const save100 = makeSim({ years: safeHorizon, monthlySavings: monthlySavings + 100 });
    const ret05 = makeSim({ years: safeHorizon, returnDeltaPct: 0.5 });
    const ret10 = makeSim({ years: safeHorizon, returnDeltaPct: 1.0 });
    const years2 = makeSim({ years: safeHorizon + 2 });
    const dyn1 = makeSim({ years: safeHorizon, savingsDynamicPct: baseSavingsDynamicPct + 1 });
    const boost5k = makeSim({ years: safeHorizon, oneTimeBoost: 5000 });
    const candidates = [
      { label: '+100 €/Mt.', delta: save100.endTotal - base.endTotal },
      { label: '+0,5 %-Pkt. Rendite', delta: ret05.endTotal - base.endTotal },
      { label: '+1,0 %-Pkt. Rendite', delta: ret10.endTotal - base.endTotal },
      { label: '+2 J. Anlagehorizont', delta: years2.endTotal - base.endTotal },
      { label: '+1 % Dynamik', delta: dyn1.endTotal - base.endTotal },
      { label: '+5.000 € einmalig', delta: boost5k.endTotal - base.endTotal },
    ].sort((a, b) => b.delta - a.delta);
    return { base, winner: candidates[0] };
  }, [
    baseline,
    safeHorizon,
    monthlySavings,
    baseSavingsDynamicPct,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    inflationPct,
    baseReturnOverrideDelta,
    targetCapital,
  ]);

  // 1) Tornado-Hebel-Ranking (mit echtem Perspektiv-Umschalter: 10 J. | Plan | 35 J.)
  const tornadoData = useMemo(() => {
    const base = makeSim({ years: rankHorizonYears });
    const save100 = makeSim({ years: rankHorizonYears, monthlySavings: monthlySavings + 100 });
    const ret05 = makeSim({ years: rankHorizonYears, returnDeltaPct: 0.5 });
    const ret10 = makeSim({ years: rankHorizonYears, returnDeltaPct: 1.0 });
    const yearsPlus2 = makeSim({ years: rankHorizonYears + 2 });
    const dynPlus1 = makeSim({
      years: rankHorizonYears,
      savingsDynamicPct: baseSavingsDynamicPct + 1,
    });
    const boost5k = makeSim({ years: rankHorizonYears, oneTimeBoost: 5000 });

    const calcSavedMonths = (alt: SimResult): number => {
      if (base.goalMonths === null || alt.goalMonths === null) return 0;
      return Math.max(0, base.goalMonths - alt.goalMonths);
    };

    const dynEndMonthly =
      monthlySavings * Math.pow(1 + (baseSavingsDynamicPct + 1) / 100, Math.max(0, rankHorizonYears - 1));

    const rawRows: LeverRow[] = [
      {
        id: 'save100',
        label: '+100 € / Monat Sparrate',
        shortLabel: '+100 €/Mt.',
        subtitle: 'Disziplin & Einkommens-Hebel — wirkt ab dem 1. Monat sicher',
        effort: 'monatlich',
        tooltipTitle: '+100 € / Monat Sparrate',
        tooltipText:
          'Erhöht deine monatliche Sparrate dauerhaft um 100 €. Unabhängig von der Börse und besonders in den ersten 10–15 Jahren oft stärker als Rendite-Tricks.',
        calcLine: `${rankHorizonYears} Jahre × 1.200 € Einzahlung = ${formatEuro(
          rankHorizonYears * 1200
        )} eigene Einzahlung plus Zinseszins.`,
        riskNote: 'Kein Marktrisiko — einzig die Disziplin zählt (oder freie Ausgaben über Kosten-Röntgen finden).',
        actionLabel: 'Sparpotenzial in Kosten-Röntgen finden',
        actionKind: 'kosten',
        endDeltaEuro: save100.endTotal - base.endTotal,
        monthsSaved: calcSavedMonths(save100),
      },
      {
        id: 'ret05',
        label: '+0,5 %-Pkt. p. a. Rendite',
        shortLabel: '+0,5 %-Pkt. Rendite',
        subtitle: 'Oft schon durch tiefere Fondskosten statt mehr Risiko erreichbar',
        effort: 'Struktur / Kosten',
        tooltipTitle: '+0,5 %-Pkt. p. a. Rendite / Kostenersparnis',
        tooltipText:
          'Entspricht realistisch z. B. dem Wechsel von einem teuren Bank-Fonds zu einem günstigen ETF — ganz ohne zusätzliches Risiko.',
        calcLine: `Basis-Rendite ${formatPctDE(effectiveBaseReturn, 2)} → ${formatPctDE(
          effectiveBaseReturn + 0.5,
          2
        )} über ${rankHorizonYears} Jahre.`,
        riskNote: 'Durch niedrigere Gebühren sehr sicher planbar; bei höherer Aktienquote schwankungsstärker.',
        actionLabel: 'Fondskosten im Kosten-Röntgen prüfen',
        actionKind: 'kosten',
        endDeltaEuro: ret05.endTotal - base.endTotal,
        monthsSaved: calcSavedMonths(ret05),
      },
      {
        id: 'ret10',
        label: '+1,0 %-Pkt. p. a. Rendite',
        shortLabel: '+1,0 %-Pkt. Rendite',
        subtitle:
          'Erreichbar z. B. durch niedrigere Fondskosten, weniger 0-%-Tagesgeld über dem Ziel oder höhere Aktienquote (höheres Risiko, nicht garantiert).',
        effort: 'Struktur / Risiko',
        tooltipTitle: '+1,0 %-Pkt. p. a. Rendite',
        tooltipText:
          'Zeigt auf gleicher Skala, wie stark 1 %-Pkt. mehr Rendite pro Jahr im gewählten Zeitraum gegen +100 €/Mt. mehr Sparen abschneidet.',
        calcLine: `Basis-Rendite ${formatPctDE(effectiveBaseReturn, 2)} → ${formatPctDE(
          effectiveBaseReturn + 1.0,
          2
        )} über ${rankHorizonYears} Jahre.`,
        riskNote: 'Höhere Rendite über mehr Aktien ist nie garantiert und geht mit stärkeren Crash-Schwankungen einher.',
        actionLabel: 'Depot-Aufteilung in Zone 02 testen',
        actionKind: 'zone02',
        endDeltaEuro: ret10.endTotal - base.endTotal,
        monthsSaved: calcSavedMonths(ret10),
      },
      {
        id: 'years2',
        label: '+2 Jahre Anlagehorizont',
        shortLabel: '+2 J. Horizont',
        subtitle: 'Länger investiert bleiben — zwei zusätzliche Zinseszins-Jahre am Ende',
        effort: 'Wartezeit',
        tooltipTitle: '+2 Jahre Anlagehorizont',
        tooltipText:
          'Erhöht dein Endvermögen stark — bringt dich aber natürlich nicht früher ans Ziel, sondern verschiebt das Enddatum um 2 Jahre.',
        calcLine: `Anlagehorizont ${rankHorizonYears} J. (${BASE_YEAR + rankHorizonYears}) → ${
          rankHorizonYears + 2
        } J. (${BASE_YEAR + rankHorizonYears + 2}).`,
        riskNote: 'Kostenlos und risikofrei, aber du verschiebst den Zeitpunkt um 2 Jahre nach hinten.',
        actionLabel: 'Im Kombi-Labor durchspielen',
        actionKind: 'combo',
        endDeltaEuro: yearsPlus2.endTotal - base.endTotal,
        monthsSaved: 0,
        isHorizonLever: true,
      },
      {
        id: 'dyn1',
        label: '+1 % p. a. Spar-Dynamik',
        shortLabel: '+1 % Dynamik',
        subtitle: 'Jedes Jahr 1 % höhere Sparrate (z. B. parallel zum Gehalt)',
        effort: 'jährlich',
        tooltipTitle: '+1 % p. a. Spar-Dynamik',
        tooltipText:
          'Passt deine Sparrate jedes Jahr um 1 % an. Am Anfang kaum spürbar, über Jahrzehnte ein leiser, aber starker Turbo.',
        calcLine: `Start ${formatEuro(monthlySavings)}/Mt. → im Jahr ${rankHorizonYears} ca. ${formatEuro(
          dynEndMonthly
        )}/Mt.`,
        riskNote: 'Funktioniert nur, solange dein Einkommen mitwächst und du die Anpassung automatisierst.',
        actionLabel: 'Dynamik im Kombi-Labor testen',
        actionKind: 'combo',
        endDeltaEuro: dynPlus1.endTotal - base.endTotal,
        monthsSaved: calcSavedMonths(dynPlus1),
      },
      {
        id: 'boost5k',
        label: '+5.000 € Einmal-Boost heute',
        shortLabel: '+5.000 € einmalig',
        subtitle: 'Bonus, Steuerrückzahlung oder Verkauf — arbeitet ab Tag 1 mit',
        effort: 'einmalig',
        tooltipTitle: '+5.000 € Einmal-Boost',
        tooltipText:
          'Ein einmaliger Betrag heute vermehrt sich über die gesamte Restlaufzeit im Wachstumstopf.',
        calcLine: `+5.000 € heute wachsen in ${rankHorizonYears} Jahren um ca. ${formatEuro(
          boost5k.endTotal - base.endTotal - 5000
        )} Zinseszins.`,
        riskNote: 'Nur Geld investieren, das nicht als Notgroschen gebraucht wird.',
        actionLabel: 'Notgroschen-Basis in Fundament prüfen',
        actionKind: 'fundament',
        endDeltaEuro: boost5k.endTotal - base.endTotal,
        monthsSaved: calcSavedMonths(boost5k),
      },
    ];

    const sorted = [...rawRows].sort((a, b) => b.endDeltaEuro - a.endDeltaEuro);
    const maxValue = Math.max(1, ...sorted.map((r) => Math.max(0, r.endDeltaEuro)));
    const winnerTime = [...rawRows].sort((a, b) => b.monthsSaved - a.monthsSaved)[0];

    return {
      base,
      rows: sorted,
      winnerEnd: sorted[0],
      winnerTime,
      maxValue,
    };
  }, [
    baseline,
    rankHorizonYears,
    monthlySavings,
    baseSavingsDynamicPct,
    effectiveBaseReturn,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    inflationPct,
    baseReturnOverrideDelta,
    targetCapital,
  ]);

  // 2) Wechselpunkt-Chart: wählbare Paare (+50/100/200/300 € vs. +0,5/1,0/2,0 %)
  const crossoverData = useMemo(() => {
    const base35 = makeSim({ years: CROSSOVER_YEARS });
    const save35 = makeSim({
      years: CROSSOVER_YEARS,
      monthlySavings: monthlySavings + leverCompareSave,
    });
    const ret35 = makeSim({
      years: CROSSOVER_YEARS,
      returnDeltaPct: leverCompareReturn,
    });

    const points: { year: number; saveDelta: number; retDelta: number }[] = [];
    for (let y = 1; y <= CROSSOVER_YEARS; y += 1) {
      points.push({
        year: y,
        saveDelta: Math.max(0, (save35.yearlyTotals[y] ?? 0) - (base35.yearlyTotals[y] ?? 0)),
        retDelta: Math.max(0, (ret35.yearlyTotals[y] ?? 0) - (base35.yearlyTotals[y] ?? 0)),
      });
    }

    let crossYearExact: number | null = null;
    let crossValue = 0;
    let status: 'crossed' | 'always_return' | 'always_save' = 'always_save';

    if (points[0] && points[0].retDelta >= points[0].saveDelta) {
      status = 'always_return';
      crossYearExact = 1;
      crossValue = points[0].retDelta;
    } else {
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const curr = points[i];
        const prevDiff = prev.retDelta - prev.saveDelta;
        const currDiff = curr.retDelta - curr.saveDelta;
        if (prevDiff < 0 && currDiff >= 0) {
          const denom = currDiff - prevDiff;
          const frac = denom > 0 ? clamp(-prevDiff / denom, 0, 1) : 1;
          crossYearExact = prev.year + frac;
          crossValue = prev.saveDelta + (curr.saveDelta - prev.saveDelta) * frac;
          status = 'crossed';
          break;
        }
      }
    }

    const crossYearRounded = crossYearExact !== null ? Math.round(crossYearExact) : null;
    const isReturnPhase =
      status === 'always_return' ||
      (crossYearExact !== null && safeHorizon >= crossYearExact);
    const phaseLabel = isReturnPhase ? 'Rendite-Hebel-Phase' : 'Spar-Hebel-Phase';

    const rawMax = Math.max(
      1000,
      ...points.map((p) => Math.max(p.saveDelta, p.retDelta))
    );
    const niceY = getNiceYAxis(rawMax);

    // 5-Spalten-Vergleichstabelle: 5, 10, 20, H (dein Plan), 35
    const rawCols = [5, 10, 20, safeHorizon, 35];
    const uniqueCols: { year: number; isPlan: boolean }[] = [];
    rawCols
      .sort((a, b) => a - b)
      .forEach((yr) => {
        const existing = uniqueCols.find((c) => c.year === yr);
        if (existing) {
          if (yr === safeHorizon) existing.isPlan = true;
        } else if (yr >= 1 && yr <= 35) {
          uniqueCols.push({ year: yr, isPlan: yr === safeHorizon });
        }
      });

    const tableCols = uniqueCols.map((c) => {
      const pt = points[c.year - 1] ?? { year: c.year, saveDelta: 0, retDelta: 0 };
      const retWins = pt.retDelta >= pt.saveDelta;
      return { ...c, saveDelta: pt.saveDelta, retDelta: pt.retDelta, retWins };
    });

    return {
      points,
      crossYearExact,
      crossYearRounded,
      crossValue,
      status,
      isReturnPhase,
      phaseLabel,
      niceY,
      tableCols,
    };
  }, [
    baseline,
    monthlySavings,
    baseSavingsDynamicPct,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    inflationPct,
    baseReturnOverrideDelta,
    targetCapital,
    safeHorizon,
    leverCompareSave,
    leverCompareReturn,
  ]);

  // 3) Kombi-Hebel-Labor (+ Einzelbeitrag je aktivem Hebel)
  const comboData = useMemo(() => {
    const newHorizon = clamp(safeHorizon + Math.round(leverExtraYears), 1, 50);
    const newMonthly = Math.max(0, monthlySavings + leverExtraSave);
    const newDynamic = clamp(baseSavingsDynamicPct + leverDynamicPct, 0, 9);
    const newRate = effectiveBaseReturn + leverReturnDeltaPct;

    const base = makeSim({ years: safeHorizon });
    const boosted = makeSim({
      years: newHorizon,
      monthlySavings: newMonthly,
      returnDeltaPct: leverReturnDeltaPct,
      savingsDynamicPct: newDynamic,
      oneTimeBoost: leverOneTimeBoost,
    });

    const deltaEnd = boosted.endTotal - base.endTotal;
    const extraContribs = boosted.endContrib - base.endContrib;
    const compoundBonus = deltaEnd - extraContribs;
    const monthsSaved =
      base.goalMonths !== null && boosted.goalMonths !== null
        ? base.goalMonths - boosted.goalMonths
        : null;

    // Einzelbeitrag je aktivem Hebel
    const soloParts: { id: string; label: string; deltaEuro: number }[] = [];
    if (leverExtraSave !== 0) {
      const s = makeSim({ years: safeHorizon, monthlySavings: newMonthly });
      soloParts.push({
        id: 'save',
        label: `+${formatEuro(leverExtraSave)}/Mt.`,
        deltaEuro: s.endTotal - base.endTotal,
      });
    }
    if (leverExtraYears !== 0) {
      const s = makeSim({ years: newHorizon });
      soloParts.push({
        id: 'years',
        label: `${leverExtraYears > 0 ? '+' : MINUS}${Math.abs(leverExtraYears)} J. Horizont`,
        deltaEuro: s.endTotal - base.endTotal,
      });
    }
    if (Math.abs(leverReturnDeltaPct) > 0.001) {
      const s = makeSim({ years: safeHorizon, returnDeltaPct: leverReturnDeltaPct });
      soloParts.push({
        id: 'ret',
        label: `${leverReturnDeltaPct > 0 ? '+' : MINUS}${formatPctDE(Math.abs(leverReturnDeltaPct), 2)} p. a.`,
        deltaEuro: s.endTotal - base.endTotal,
      });
    }
    if (Math.abs(leverDynamicPct) > 0.001) {
      const s = makeSim({ years: safeHorizon, savingsDynamicPct: newDynamic });
      soloParts.push({
        id: 'dyn',
        label: `+${formatPctDE(leverDynamicPct, 1)} Dynamik`,
        deltaEuro: s.endTotal - base.endTotal,
      });
    }
    if (leverOneTimeBoost !== 0) {
      const s = makeSim({ years: safeHorizon, oneTimeBoost: leverOneTimeBoost });
      soloParts.push({
        id: 'boost',
        label: `+${formatEuro(leverOneTimeBoost)} einmalig`,
        deltaEuro: s.endTotal - base.endTotal,
      });
    }
    const soloSum = soloParts.reduce((sum, p) => sum + p.deltaEuro, 0);
    const synergyEuro = deltaEnd - soloSum;

    const dynEndMonthly =
      newMonthly * Math.pow(1 + newDynamic / 100, Math.max(0, newHorizon - 1));

    return {
      base,
      boosted,
      newHorizon,
      newMonthly,
      newDynamic,
      newRate,
      dynEndMonthly,
      deltaEnd,
      extraContribs,
      compoundBonus,
      monthsSaved,
      soloParts,
      synergyEuro,
    };
  }, [
    baseline,
    safeHorizon,
    monthlySavings,
    baseSavingsDynamicPct,
    effectiveBaseReturn,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    inflationPct,
    baseReturnOverrideDelta,
    targetCapital,
    leverExtraSave,
    leverExtraYears,
    leverReturnDeltaPct,
    leverDynamicPct,
    leverOneTimeBoost,
  ]);

  // 4) 5 Live-Ampeln — komplett in Klartext ausgeschrieben (kein J28 / J20 / Satelliten!)
  const checkItems = useMemo(() => {
    const emergencyPct =
      emergencyTargetEuro > 0
        ? Math.round((emergencyActualEuro / emergencyTargetEuro) * 100)
        : 100;
    const emergencyGap = Math.max(0, emergencyTargetEuro - emergencyActualEuro);
    const concPct = Math.round((planAlloc.einzelaktien ?? 0) + (planAlloc.krypto ?? 0));
    const baseGoalYears =
      planRanking.base.goalMonths !== null
        ? Math.ceil(planRanking.base.goalMonths / 12)
        : null;
    const goalDiffYears = baseGoalYears !== null ? baseGoalYears - safeHorizon : null;
    const planEndYear = BASE_YEAR + safeHorizon;

    const emergencyTone: CheckTone =
      emergencyPct >= 100 ? 'ok' : emergencyPct >= 70 ? 'work' : 'warn';
    const concTone: CheckTone = concPct <= 20 ? 'ok' : concPct <= 35 ? 'work' : 'warn';
    const goalTone: CheckTone =
      baseGoalYears !== null && baseGoalYears <= safeHorizon
        ? 'ok'
        : goalDiffYears !== null && goalDiffYears <= 5
          ? 'work'
          : 'warn';

    const winner = planRanking.winner;

    const items: {
      id: CheckId;
      title: string;
      metric: string;
      badge: React.ReactNode;
      tone: CheckTone;
      detail: string;
      tip: string;
      actionLabel: string;
      onAction: () => void;
    }[] = [
      {
        id: 'winner',
        title: 'Stärkster Einzel-Hebel',
        metric: winner.label,
        badge: `ca. ${formatSignedEuro(winner.delta)} in ${safeHorizon} J.`,
        tone: 'ok',
        detail: `Auf deinen gesamten Anlagehorizont von ${safeHorizon} Jahren bewegt „${winner.label}“ als Einzelmaßnahme am meisten Endvermögen.`,
        tip: 'Prüfe im Hebel-Ranking darunter auch den 10-Jahres-Blick — dort schlägt oft die Sparrate die Rendite.',
        actionLabel: 'Zum Hebel-Ranking',
        onAction: () =>
          document.getElementById('levers-tornado')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          }),
      },
      {
        id: 'phase',
        title: 'Lebensphase',
        metric: crossoverData.isReturnPhase ? 'Rendite-Phase' : 'Spar-Phase',
        badge:
          crossoverData.status === 'always_return'
            ? 'Rendite führt ab Jahr 1'
            : crossoverData.crossYearRounded !== null
              ? `Wechsel ab ca. Jahr ${crossoverData.crossYearRounded}`
              : 'Sparen führt über Jahr 35',
        tone: 'ok',
        detail:
          crossoverData.crossYearRounded !== null && crossoverData.status === 'crossed'
            ? `Ab Jahr ${crossoverData.crossYearRounded} bringt +${formatPctDE(
                leverCompareReturn,
                leverCompareReturn === 1 ? 0 : 1
              ).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} p.\u00a0a. mehr als +${leverCompareSave}\u00a0€ Sparrate pro Monat.`
            : crossoverData.status === 'always_return'
              ? `Bei deinem aktuellen Kapital bringt +${formatPctDE(
                  leverCompareReturn,
                  leverCompareReturn === 1 ? 0 : 1
                ).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} p.\u00a0a. schon ab Jahr 1 mehr als +${leverCompareSave}\u00a0€ Sparrate pro Monat.`
              : `Bis über Jahr 35 hinaus wirkt +${leverCompareSave}\u00a0€ mehr Sparen pro Monat stärker als +${formatPctDE(
                  leverCompareReturn,
                  leverCompareReturn === 1 ? 0 : 1
                ).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} p.\u00a0a. Rendite.`,
        tip: crossoverData.isReturnPhase
          ? 'Fokussiere dich jetzt auf niedrige Fondskosten, gute Streuung und ruhiges Durchhalten.'
          : 'Fokussiere dich jetzt auf regelmäßige Einzahlungen, Einkommen und jährliche Spar-Dynamik.',
        actionLabel: 'Zum Wechselpunkt-Chart',
        onAction: () =>
          document.getElementById('levers-crossover')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          }),
      },
      {
        id: 'emergency',
        title: 'Notgroschen-Basis',
        metric: `${emergencyPct}\u00a0% vom Ziel`,
        badge:
          emergencyGap > 0
            ? `${formatEuro(emergencyActualEuro).replace(/\s*€$/, '')} / ${formatEuro(emergencyTargetEuro)} · ${MINUS}${formatEuro(emergencyGap)}`
            : `${formatEuro(emergencyActualEuro).replace(/\s*€$/, '')} / ${formatEuro(emergencyTargetEuro)} · gedeckt`,
        tone: emergencyTone,
        detail:
          emergencyGap > 0
            ? `Dein Notgroschen deckt aktuell ${emergencyPct}\u00a0% deines Sicherheitsziels. Es fehlen noch ${formatEuro(emergencyGap)}, bis du bei Notfällen komplett ruhig schlafen kannst.`
            : `Dein Notgroschen ist mit ${formatEuro(emergencyActualEuro)} vollständig gedeckt. So musst du im Crash niemals investierte Anlagen mit Verlust verkaufen.`,
        tip:
          emergencyGap > 0
            ? 'Fülle erst den Notgroschen auf, bevor du größere Risiken oder Einmal-Investitionen startest.'
            : 'Du kannst Stellschrauben entspannt und mit vollem Sicherheitsnetz testen.',
        actionLabel: 'Zu Fundament',
        onAction: () => onNavigateTab('fundament'),
      },
      {
        id: 'concentration',
        title: 'Konzentration',
        metric: `${concPct}\u00a0% Aktien & Krypto`,
        badge: concPct <= 20 ? 'Breit gestreut' : concPct <= 35 ? 'Fokussiert' : 'Stark fokussiert',
        tone: concTone,
        detail: `Einzelaktien (${Math.round(planAlloc.einzelaktien ?? 0)}\u00a0%) und Krypto (${Math.round(
          planAlloc.krypto ?? 0
        )}\u00a0%) machen zusammen ${concPct}\u00a0% deines Plans aus. Bis 20\u00a0% gilt als breit gestreut, 21–35\u00a0% als fokussiert, darüber als stark fokussiert.`,
        tip:
          concPct > 20
            ? 'Prüfe in Zone 02, wie groß der Anteil von Aktien & Krypto an deinem gesamten Crash-Schmerz ist.'
            : 'Gute Balance: Der ruhige ETF-Kern trägt den Großteil deines Wachstums.',
        actionLabel: 'In Zone 02 testen',
        onAction: scrollToZone02,
      },
      {
        id: 'goal',
        title: 'Ziel-Kurs',
        metric:
          baseGoalYears === null
            ? 'Über 60 Jahre'
            : baseGoalYears === 0
              ? 'Bereits erreicht ✓'
              : `Jahr ${baseGoalYears} (Alter ${age + baseGoalYears})`,
        badge:
          baseGoalYears === null
            ? 'Hebel im Labor prüfen'
            : baseGoalYears === 0
              ? 'Zielkapital voll'
              : baseGoalYears <= safeHorizon
                ? (
                  <>
                    Im Zieljahr <span className="whitespace-nowrap">{planEndYear}</span> ✓
                  </>
                )
                : (
                  <>
                    {goalDiffYears} J. nach Zieljahr <span className="whitespace-nowrap">{planEndYear}</span>
                  </>
                ),
        tone: goalTone,
        detail:
          baseGoalYears === null
            ? `Mit deinem aktuellen Tempo dauert es über 60 Jahre bis ${formatEuro(targetCapital)}. Schon kleine Kombinationen im Labor verkürzen das deutlich.`
            : baseGoalYears <= safeHorizon
              ? `Du erreichst ${formatEuro(targetCapital)} voraussichtlich in Jahr ${baseGoalYears} (${BASE_YEAR + baseGoalYears}, Alter ${age + baseGoalYears}) — innerhalb deines Ziels.`
              : `Du erreichst ${formatEuro(targetCapital)} voraussichtlich im Jahr ${BASE_YEAR + baseGoalYears} (Alter ${age + baseGoalYears}) und liegst damit ${goalDiffYears} Jahre nach deinem Zieljahr ${planEndYear}.`,
        tip:
          baseGoalYears !== null && baseGoalYears > safeHorizon
            ? 'Teste im Kombi-Hebel-Labor, ob eine Kombination aus Sparrate, Dynamik und Kosten dein Zieljahr einholt.'
            : 'Prüfe im Kombi-Labor, ob du früher aufhören oder noch mehr Puffer aufbauen möchtest.',
        actionLabel: 'Zum Kombi-Labor',
        onAction: () =>
          document.getElementById('levers-combo-lab')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          }),
      },
    ];

    return items;
  }, [
    emergencyActualEuro,
    emergencyTargetEuro,
    planAlloc,
    planRanking,
    crossoverData,
    leverCompareSave,
    leverCompareReturn,
    safeHorizon,
    targetCapital,
    age,
    onNavigateTab,
  ]);

  const okCount = checkItems.filter((i) => i.tone === 'ok').length;
  const hintCount = checkItems.length - okCount;
  const leversCheckStatus = getCheckStatusMeta(okCount, checkItems.length);

  // Helpers for Crossover SVG
  const svgW = 660;
  const svgH = 220;
  const padX = 16;
  const padY = 14;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;
  const toX = (yr: number) =>
    padX + ((yr - 1) / Math.max(1, CROSSOVER_YEARS - 1)) * plotW;
  const toY = (val: number) =>
    padY + plotH - (clamp(val, 0, crossoverData.niceY.max) / crossoverData.niceY.max) * plotH;

  const savePath = crossoverData.points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(p.saveDelta).toFixed(1)}`)
    .join(' ');
  const retPath = crossoverData.points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(p.retDelta).toFixed(1)}`)
    .join(' ');

  const crossX =
    crossoverData.status === 'crossed' && crossoverData.crossYearExact !== null
      ? toX(crossoverData.crossYearExact)
      : crossoverData.status === 'always_return'
        ? padX
        : svgW - padX;

  const hoverPoint =
    crossHoverYr !== null && crossoverData.points[crossHoverYr - 1]
      ? crossoverData.points[crossHoverYr - 1]
      : crossoverData.points[Math.min(safeHorizon, CROSSOVER_YEARS) - 1] ??
        crossoverData.points[crossoverData.points.length - 1];

  const handleCrossPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = clamp(e.clientX - rect.left, 0, rect.width);
    const svgX = (relX / rect.width) * svgW;
    const ratio = clamp((svgX - padX) / Math.max(1, plotW), 0, 1);
    setCrossHoverYr(clamp(Math.round(1 + ratio * (CROSSOVER_YEARS - 1)), 1, CROSSOVER_YEARS));
  };

  const hasAnyLeverChange =
    leverExtraSave !== 0 ||
    leverExtraYears !== 0 ||
    Math.abs(leverReturnDeltaPct) > 0.001 ||
    Math.abs(leverDynamicPct) > 0.001 ||
    leverOneTimeBoost !== 0;
  const canApplyToFundament = leverExtraSave !== 0 || leverExtraYears !== 0;

  // Stacked horizontal bar widths for Combo Lab
  const barMax = Math.max(1, comboData.base.endTotal, comboData.boosted.endTotal);
  const baseBarPct = clamp((comboData.base.endTotal / barMax) * 100, 0, 100);
  const boostedBasePart = Math.min(comboData.base.endTotal, comboData.boosted.endTotal);
  const posContribs = Math.max(0, comboData.extraContribs);
  const posCompound = Math.max(0, comboData.compoundBonus);
  const boostBasePct = clamp((boostedBasePart / barMax) * 100, 0, 100);
  const boostContribPct =
    comboData.deltaEnd > 0 ? clamp((posContribs / barMax) * 100, 0, 100 - boostBasePct) : 0;
  const boostCompoundPct =
    comboData.deltaEnd > 0
      ? clamp((posCompound / barMax) * 100, 0, 100 - boostBasePct - boostContribPct)
      : 0;

  const netPctNew =
    monthlyNet > 0 ? ((comboData.newMonthly / monthlyNet) * 100).toFixed(1).replace('.', ',') : null;

  const formatGoalFull = (goalMonths: number | null) => {
    if (goalMonths === null) return `über 60 Jahre bis ${formatEuro(targetCapital)}`;
    if (goalMonths === 0) return `bereits erreicht ✓`;
    const yrs = Math.ceil(goalMonths / 12);
    return `in ca. ${yrs} Jahren (${BASE_YEAR + yrs} · Alter ${age + yrs})`;
  };

  const handleRowAction = (kind: LeverRow['actionKind']) => {
    if (kind === 'kosten') onNavigateTab('kosten');
    else if (kind === 'fundament') onNavigateTab('fundament');
    else if (kind === 'zone02') scrollToZone02();
    else {
      document.getElementById('levers-combo-lab')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  const horizonOptions: { value: LeverRankHorizon; label: string; mobileLabel: string }[] = [
    { value: 10, label: 'In 10 J.', mobileLabel: '10 J.' },
    { value: 'plan', label: `In ${safeHorizon} J. (dein Plan)`, mobileLabel: `${safeHorizon} J. (Plan)` },
    { value: 35, label: 'In 35 J.', mobileLabel: '35 J.' },
  ];

  const comboPresets: {
    id: string;
    label: string;
    mobileLabel: string;
    sub: string;
    mobileLines: readonly string[];
    values: {
      extraSave: number;
      extraYears: number;
      returnDeltaPct: number;
      dynamicPct: number;
      oneTimeBoost: number;
    };
  }[] = [
    {
      id: 'realistic',
      label: 'Realistisch',
      mobileLabel: 'Realistisch',
      sub: '+100\u00a0€/Mt. & +0,5\u00a0%-Pkt. Rendite',
      mobileLines: ['+100\u00a0€/Mt.', '+0,5\u00a0%-Pkt.'],
      values: { extraSave: 100, extraYears: 0, returnDeltaPct: 0.5, dynamicPct: 0, oneTimeBoost: 0 },
    },
    {
      id: 'turbo',
      label: 'Einkommens-Turbo',
      mobileLabel: 'Turbo',
      sub: '+200\u00a0€/Mt. & +2\u00a0% Dynamik',
      mobileLines: ['+200\u00a0€/Mt.', '+2\u00a0% Dyn.'],
      values: { extraSave: 200, extraYears: 0, returnDeltaPct: 0, dynamicPct: 2, oneTimeBoost: 0 },
    },
    {
      id: 'early',
      label: 'Früher frei',
      mobileLabel: 'Früher frei',
      sub: '\u22123\u00a0J. Horizont & +250\u00a0€/Mt.',
      mobileLines: ['\u22123\u00a0J. · +250\u00a0€'],
      values: { extraSave: 250, extraYears: -3, returnDeltaPct: 0, dynamicPct: 0, oneTimeBoost: 0 },
    },
  ];

  return (
    <div className="space-y-6">
      {/* ===== STELLSCHRAUBEN-CHECK (5 Live-Ampeln, komplett in Klartext) ===== */}
      <MobileCollapsibleCheckCard
        title="Stellschrauben-Check"
        passedCount={okCount}
        totalCount={checkItems.length}
      >
      <section className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-5 space-y-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#e0937a] shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#e0937a] wb-print-accent">
              Stellschrauben-Check · 5 Live-Ampeln
            </h3>
            <InfoTooltip
              title="Dein persönlicher Hebel-Check"
              text="Zeigt dir live in Klartext, welcher Hebel am stärksten wirkt, in welcher Lebensphase du stehst und ob Notgroschen, Streuung und Zieljahr passen. Tippe eine Kachel an für Details."
            />
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${leversCheckStatus.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${leversCheckStatus.dotClass}`} />
              <span>{leversCheckStatus.label}</span>
            </span>
            {hintCount > 0 && (
              <span className="text-[11px] text-[#efe7dd]/55 whitespace-nowrap">
                {hintCount}{'\u00a0'}{hintCount === 1 ? 'Hinweis' : 'Hinweise'}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
          {checkItems.map((item) => {
            const isOpen = openCheckId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition ${tileBorderCls(item.tone, isOpen)}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenCheckId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[44px] w-full flex-col gap-1.5 p-3 text-left cursor-pointer"
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="flex items-start gap-2 min-w-0">
                      <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dotCls(item.tone)}`} />
                      <span className="text-[11.5px] font-semibold leading-snug text-[#efe7dd] wb-print-ink">
                        {item.title}
                      </span>
                    </span>
                    <ChevronDown
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-[#efe7dd]/50 transition-transform ${
                        isOpen ? 'rotate-180 text-[#e0937a]' : ''
                      }`}
                    />
                  </div>
                  <div className="pl-4 space-y-0.5">
                    <span
                      className={`block text-[13px] font-bold tabular-nums leading-tight ${metricToneCls(
                        item.tone
                      )}`}
                    >
                      {item.metric}
                    </span>
                    <span className="block text-[10.5px] text-[#efe7dd]/[0.62] leading-snug tabular-nums">
                      {item.badge}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-white/[0.08] px-3 pb-3 pt-2.5 space-y-2">
                    <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/[0.82]">
                      {item.detail}
                    </p>
                    <p className="text-[11px] leading-relaxed text-[#efe7dd]/60">
                      <strong className="text-[#e0937a]">Tipp:</strong> {item.tip}
                    </p>
                    <button
                      type="button"
                      onClick={item.onAction}
                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      </MobileCollapsibleCheckCard>

      {/* ===== TRENN-LABEL ZONE 01 ===== */}
      <ZoneHeader id="stellschrauben-zone-01" num="01" title="Hebel-Ranking & Kombi-Labor" className="scroll-mt-28 pt-1" />

      {/* ===== A) TORNADO-HEBEL-RANKING MIT PERSPEKTIV-UMSCHALTER ===== */}
      <section
        id="levers-tornado"
        className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-6 space-y-5 scroll-mt-24`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                Was bringt dir am meisten?
              </h3>
              <InfoTooltip
                title="Faires Hebel-Ranking"
                text={`Alle 6 Einzel-Hebel werden gegen deinen Fundament-Basis-Plan (${formatEuro(
                  tornadoData.base.endTotal
                )} nach ${rankHorizonYears} Jahren, ${
                  growthModel === 'rebalanced' ? 'Rebalancing' : 'Drifting'
                }${capEmergencyFund ? ' mit Notgroschen-Deckel' : ''}${
                  showReal ? ', kaufkraftbereinigt' : ', nominal'
                }) gerechnet. Tippe auf eine Zeile für Rechenweg & nächsten Schritt.`}
              />
            </div>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Auf kurze Sicht schlägt Sparen meist die Rendite — langfristig dreht der Zinseszins das Spiel um.
            </p>
          </div>

          {/* Perspektiv-Umschalter: ZEITRAUM TESTEN */}
          <div className="wb-no-print flex flex-col lg:flex-row lg:items-center gap-1.5 lg:gap-2 self-start lg:self-center w-full lg:w-auto">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/55 whitespace-nowrap">
              Zeitraum testen:
            </span>
            <div className="grid grid-cols-3 lg:inline-flex gap-1 rounded-xl border border-white/10 bg-[#0d0c0c] p-1 w-full lg:w-auto">
              {horizonOptions.map((opt) => {
                const active = leverRankHorizon === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => onChangeLeverRankHorizon(opt.value)}
                    className={`min-h-[40px] lg:min-h-[34px] rounded-lg px-2 lg:px-3 text-[11px] lg:text-xs font-semibold transition cursor-pointer whitespace-nowrap text-center tabular-nums ${
                      active
                        ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/40'
                        : 'text-[#efe7dd]/65 border border-transparent hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="lg:hidden">{opt.mobileLabel}</span>
                    <span className="hidden lg:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile (< lg): 1 kompakter divide-y-Block */}
        <div className="lg:hidden print:hidden rounded-xl border border-white/[0.09] bg-[#100f0f] divide-y divide-white/[0.07] overflow-hidden">
          {tornadoData.rows.map((row, idx) => {
            const isWinner = idx === 0;
            const isOpen = openLeverId === row.id;
            const ratio = Math.max(0, row.endDeltaEuro) / tornadoData.maxValue;
            const barWidthPct = row.endDeltaEuro <= 0 ? 0 : Math.max(3, Math.round(ratio * 100));
            const shortTimeLabel = row.isHorizonLever
              ? '+2 J.'
              : row.monthsSaved > 0
                ? formatTimeSavedShort(row.monthsSaved)
                : '±0';

            return (
              <div
                key={`m-${row.id}`}
                className={isWinner ? 'bg-[#7ab093]/[0.07]' : isOpen ? 'bg-[#151211]' : ''}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() => setOpenLeverId(isOpen ? null : row.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setOpenLeverId(isOpen ? null : row.id);
                    }
                  }}
                  className="w-full px-2.5 sm:px-3 py-2.5 text-left cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                      <span
                        className={`inline-flex h-[18px] w-[18px] sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full text-[9.5px] sm:text-[10px] font-bold tabular-nums ${
                          isWinner
                            ? 'bg-[#7ab093]/25 text-[#7ab093] border border-[#7ab093]/40'
                            : 'bg-white/[0.06] text-[#efe7dd]/65 border border-white/10'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="truncate text-[11.5px] sm:text-[12px] font-semibold text-[#efe7dd]">
                        {row.shortLabel}
                      </span>
                      <span
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <InfoTooltip title={row.tooltipTitle} text={row.tooltipText} />
                      </span>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 tabular-nums">
                      <span
                        className={`text-[12px] sm:text-[12.5px] font-bold whitespace-nowrap ${
                          isWinner ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                        }`}
                      >
                        {formatSignedEuro(row.endDeltaEuro)}
                      </span>
                      <span className="text-[10px] sm:text-[10.5px] text-[#efe7dd]/60 whitespace-nowrap">
                        {shortTimeLabel}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/45 transition-transform ${
                          isOpen ? 'rotate-180 text-[#e0937a]' : ''
                        }`}
                      />
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isWinner
                          ? 'bg-gradient-to-r from-[#5f9578] to-[#7ab093]'
                          : 'bg-gradient-to-r from-[#c47a63] to-[#e0937a]'
                      }`}
                      style={{ width: `${barWidthPct}%` }}
                    />
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-white/[0.07] bg-[#0c0b0b]/80 px-3 py-2.5 text-[11.5px] space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/70">
                        Aufwand: {row.effort}
                      </span>
                      {isWinner && (
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${STATUS_POSITIVE.pill}`}>
                          Stärkster Hebel
                        </span>
                      )}
                    </div>
                    <p className="text-[#efe7dd]/75 leading-snug">{row.subtitle}</p>
                    <div className="space-y-1 text-[11px]">
                      <p className="text-[#efe7dd]/80 tabular-nums">
                        <strong className="text-[#efe7dd]/55 uppercase text-[9.5px] tracking-wider mr-1">Rechenweg:</strong>
                        {row.calcLine}
                      </p>
                      <p className="text-[#efe7dd]/70">
                        <strong className="text-[#efe7dd]/55 uppercase text-[9.5px] tracking-wider mr-1">Hinweis:</strong>
                        {row.riskNote}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRowAction(row.actionKind)}
                      className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] cursor-pointer"
                    >
                      <span>{row.actionLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop (lg+) & Print: bisherige 6 Karten unverändert */}
        <div className="hidden lg:block print:block space-y-2.5">
          {tornadoData.rows.map((row, idx) => {
            const isWinner = idx === 0;
            const isOpen = openLeverId === row.id;
            const ratio = Math.max(0, row.endDeltaEuro) / tornadoData.maxValue;
            const barWidthPct = row.endDeltaEuro <= 0 ? 0 : Math.max(3, Math.round(ratio * 100));

            return (
              <div
                key={row.id}
                className={`rounded-xl border transition ${
                  isWinner
                    ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg}`
                    : isOpen
                      ? 'border-[#e0937a]/40 bg-[#151211]'
                      : 'border-white/[0.08] bg-[#100f0f] hover:border-[#e0937a]/30'
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() => setOpenLeverId(isOpen ? null : row.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setOpenLeverId(isOpen ? null : row.id);
                    }
                  }}
                  className="w-full p-3 sm:p-3.5 text-left cursor-pointer"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold tabular-nums ${
                          isWinner
                            ? 'bg-[#7ab093]/25 text-[#7ab093] border border-[#7ab093]/40'
                            : 'bg-white/[0.06] text-[#efe7dd]/65 border border-white/10'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">
                        {row.label}
                      </span>
                      <span
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        <InfoTooltip title={row.tooltipTitle} text={row.tooltipText} />
                      </span>
                      {isWinner && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${STATUS_POSITIVE.pill}`}
                        >
                          Stärkster Hebel
                        </span>
                      )}
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/65 whitespace-nowrap">
                        Aufwand: {row.effort}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 pl-7 sm:pl-0 shrink-0 tabular-nums">
                      <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-3 text-right">
                        <span
                          className={`text-sm font-bold ${
                            isWinner ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                          }`}
                        >
                          {formatSignedEuro(row.endDeltaEuro)}
                        </span>
                        <span className="text-[11px] text-[#efe7dd]/65 sm:min-w-[110px]">
                          {row.isHorizonLever
                            ? '+2 J. länger sparen'
                            : row.monthsSaved > 0
                              ? `${formatTimeSavedShort(row.monthsSaved)} früher am Ziel`
                              : 'Ziel gleich'}
                        </span>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#efe7dd]/45 transition-transform ${
                          isOpen ? 'rotate-180 text-[#e0937a]' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Horizontal Bar */}
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isWinner
                          ? 'bg-gradient-to-r from-[#5f9578] to-[#7ab093]'
                          : 'bg-gradient-to-r from-[#c47a63] to-[#e0937a]'
                      }`}
                      style={{ width: `${barWidthPct}%` }}
                    />
                  </div>

                  <p className="mt-1.5 text-[11px] text-[#efe7dd]/60 leading-snug">
                    {row.subtitle}
                  </p>
                </div>

                {/* Aufklappbarer Detail-Drawer */}
                {isOpen && (
                  <div className="border-t border-white/[0.08] px-3.5 py-3 text-xs space-y-2 bg-[#0d0c0c]/70 rounded-b-xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11.5px]">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/50">
                          Rechenweg
                        </span>
                        <p className="mt-0.5 text-[#efe7dd]/85 tabular-nums">{row.calcLine}</p>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/50">
                          Ehrlichkeit &amp; Risiko
                        </span>
                        <p className="mt-0.5 text-[#efe7dd]/75">{row.riskNote}</p>
                      </div>
                    </div>
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#efe7dd]/55">
                        Alltags-Aufwand: <strong className="text-[#efe7dd]/80">{row.effort}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRowAction(row.actionKind)}
                        className="wb-no-print inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                      >
                        <span>{row.actionLabel}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Kompaktes Fazit-Band unter Platz 6 — mobil nur kurz bei abweichendem €- vs. Zeit-Sieger */}
        {tornadoData.winnerEnd.id !== tornadoData.winnerTime.id && (
          <p className={`lg:hidden print:hidden rounded-xl border px-3 py-2 text-[11.5px] leading-snug text-[#efe7dd]/80 tabular-nums ${SURFACE_RULE}`}>
            €-Sieger: <strong className={STATUS_POSITIVE.text}>{tornadoData.winnerEnd.shortLabel}</strong> ({formatSignedEuro(tornadoData.winnerEnd.endDeltaEuro)}) · Zeit-Sieger: <strong className="text-[#e0937a]">{tornadoData.winnerTime.shortLabel}</strong> ({tornadoData.winnerTime.monthsSaved > 0 ? formatTimeSavedShort(tornadoData.winnerTime.monthsSaved) : '0 Mt.'})
          </p>
        )}
        <div
          className={`hidden lg:flex print:flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border px-4 py-3 text-xs leading-relaxed tabular-nums ${SURFACE_RULE}`}
        >
          <span>
            Dein stärkster Vermögens-Hebel in <strong>{rankHorizonYears} Jahren</strong>:{' '}
            <strong className={STATUS_POSITIVE.text}>{tornadoData.winnerEnd.label}</strong> (
            <strong className={STATUS_POSITIVE.text}>
              {formatSignedEuro(tornadoData.winnerEnd.endDeltaEuro)}
            </strong>
            )
          </span>
          <span className="text-[#efe7dd]/80">
            Größter Zeit-Gewinn Richtung <strong>{formatEuro(targetCapital)}</strong>:{' '}
            <strong className="text-[#e0937a]">{tornadoData.winnerTime.label}</strong> (
            <strong className="text-[#e0937a]">
              {tornadoData.winnerTime.monthsSaved > 0
                ? `${formatTimeSaved(tornadoData.winnerTime.monthsSaved)} früher`
                : '0 Monate'}
            </strong>
            )
          </span>
        </div>
      </section>

      {/* ===== B) WECHSELPUNKT-CHART: WÄHLBARE PAARE + PHASENZONEN + TABELLE ===== */}
      <section
        id="levers-crossover"
        className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-6 space-y-4 scroll-mt-24`}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#e0937a] shrink-0" />
                <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                  Spar-Hebel vs. Rendite-Hebel (Wechselpunkt)
                </h3>
                <InfoTooltip
                  title="Der große Zinseszins-Wechselpunkt"
                  text="Links vom Kreuzungspunkt bringen zusätzliche Einzahlungen mehr als die Rendite-Steigerung. Ab dem Wechselpunkt übernimmt der Zinseszins — dann zieht die Rendite davon."
                />
              </div>
              <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/[0.68]">
                Wähle dein eigenes Vergleichspaar und sieh exakt, ab welchem Jahr der Zinseszins übernimmt.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] shrink-0">
              <span className="inline-flex items-center gap-1.5 text-[#e0937a] font-semibold tabular-nums">
                <span className="h-0.5 w-4 rounded-full bg-[#e0937a]" />
                +{leverCompareSave}{'\u00a0'}€/Mt.
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#7ab093] font-semibold tabular-nums">
                <span className="h-0.5 w-4 rounded-full bg-[#7ab093]" />
                +{formatPctDE(leverCompareReturn, leverCompareReturn === 1 ? 0 : 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} p.{'\u00a0'}a.
              </span>
            </div>
          </div>

          {/* Wählbare Vergleichs-Paare */}
          <div className="wb-no-print grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border border-white/[0.08] bg-[#100f0f] p-3">
            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a]/90">
                Sparraten-Erhöhung je Monat
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {SAVE_COMPARE_OPTIONS.map((amt) => {
                  const active = leverCompareSave === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onChangeLeverCompareSave(amt)}
                      className={`min-h-[44px] sm:min-h-[34px] rounded-lg border text-xs font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#e0937a]'
                          : 'border-white/[0.09] bg-[#151413] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35'
                      }`}
                    >
                      +{amt} €
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#7ab093]/90">
                Rendite-Steigerung pro Jahr
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {RETURN_COMPARE_OPTIONS.map((r) => {
                  const active = leverCompareReturn === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeLeverCompareReturn(r)}
                      className={`min-h-[44px] sm:min-h-[34px] rounded-lg border text-xs font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg} ${STATUS_POSITIVE.text}`
                          : 'border-white/[0.09] bg-[#151413] text-[#efe7dd]/[0.68] hover:border-[#7ab093]/35'
                      }`}
                    >
                      +{formatPctDE(r, 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Interaktive Fokuszeile */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11.5px] tabular-nums ${SURFACE_RULE}`}
        >
          <span className="font-semibold text-[#efe7dd]">
            Jahr {hoverPoint.year} · {BASE_YEAR + hoverPoint.year} · Alter {age + hoverPoint.year}
            {hoverPoint.year === safeHorizon ? ' (dein Plan)' : ''}
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="text-[#e0937a]">
              Spar-Hebel: <strong>{formatSignedEuro(hoverPoint.saveDelta)}</strong>
            </span>
            <span className={STATUS_POSITIVE.text}>
              Rendite-Hebel: <strong>{formatSignedEuro(hoverPoint.retDelta)}</strong>
            </span>
            <span className="text-[#efe7dd]/80">
              Gewinner:{' '}
              <strong
                className={
                  hoverPoint.retDelta >= hoverPoint.saveDelta
                    ? STATUS_POSITIVE.text
                    : 'text-[#e0937a]'
                }
              >
                {hoverPoint.retDelta >= hoverPoint.saveDelta ? 'Rendite' : 'Sparen'}
              </strong>
            </span>
          </div>
        </div>

        {/* Chart mit 2 schattierten Hintergrund-Zonen & exakt ausgerichteten HTML-Achsen */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0e0d0d] p-3 sm:p-4">
          {/* Saubere HTML-Phasen-Badges (nie abgeschnitten, auch auf 360px) */}
          <div className="mb-2 flex flex-wrap items-center gap-1.5 sm:justify-between text-[10.5px] sm:text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/25 bg-[#e0937a]/[0.08] px-2.5 py-0.5 font-semibold text-[#e0937a] whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e0937a]" />
              <span>Spar-Phase<span className="hidden sm:inline"> (Sparen stärker)</span></span>
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold whitespace-nowrap ${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg} ${STATUS_POSITIVE.text}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-[#7ab093]" />
              <span>Rendite-Phase<span className="hidden sm:inline"> (Zinseszins stärker)</span></span>
            </span>
          </div>
          <div className="grid grid-cols-[3.6rem_1fr] sm:grid-cols-[4.2rem_1fr] gap-2">
            {/* Y-Achse HTML */}
            <div className="relative text-right text-[10px] text-[#b8afa6] tabular-nums select-none">
              {crossoverData.niceY.ticks.map((t) => (
                <span
                  key={t}
                  style={{ top: `${(toY(t) / svgH) * 100}%` }}
                  className="absolute right-0 -translate-y-1/2 leading-none whitespace-nowrap"
                >
                  {formatCompactK(t)}
                </span>
              ))}
            </div>

            {/* SVG Plot */}
            <div className="relative min-w-0">
              {/* Lesbares HTML-Label für die Horizont-Linie (statt winzigem skaliertem SVG-Text) */}
              {safeHorizon >= 1 && safeHorizon <= CROSSOVER_YEARS && (
                <span
                  aria-hidden="true"
                  style={{
                    left: `${(toX(safeHorizon) / svgW) * 100}%`,
                    top: '4px',
                  }}
                  className={`pointer-events-none absolute z-10 whitespace-nowrap rounded bg-[#0e0d0d]/85 px-1 text-[10px] font-semibold leading-tight text-[#efe7dd]/85 tabular-nums ${
                    safeHorizon >= 22 ? '-translate-x-full -ml-1' : 'ml-1'
                  }`}
                >
                  <span className="sm:hidden">J{safeHorizon}</span>
                  <span className="hidden sm:inline">Jahr {safeHorizon}</span>
                </span>
              )}
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="block h-auto w-full select-none cursor-crosshair"
                role="img"
                aria-label="Wechselpunkt zwischen Sparraten-Erhöhung und Rendite-Steigerung"
                onMouseMove={handleCrossPointer}
                onMouseLeave={() => setCrossHoverYr(null)}
                onTouchMove={(e) => {
                  const t = e.touches[0];
                  if (!t) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = clamp(t.clientX - rect.left, 0, rect.width);
                  const svgX = (relX / rect.width) * svgW;
                  const ratio = clamp((svgX - padX) / Math.max(1, plotW), 0, 1);
                  setCrossHoverYr(
                    clamp(Math.round(1 + ratio * (CROSSOVER_YEARS - 1)), 1, CROSSOVER_YEARS)
                  );
                }}
              >
                {/* Hintergrund-Zonen: Spar-Phase (Kupfer) / Rendite-Phase (Salbei) */}
                {crossX > padX + 4 && (
                  <rect
                    x={padX}
                    y={padY}
                    width={Math.max(0, crossX - padX)}
                    height={plotH}
                    fill="rgba(224,147,122,0.065)"
                  />
                )}
                {crossX < svgW - padX - 4 && (
                  <rect
                    x={crossX}
                    y={padY}
                    width={Math.max(0, svgW - padX - crossX)}
                    height={plotH}
                    fill="rgba(122,176,147,0.075)"
                  />
                )}

                {/* Horizontal grid */}
                {crossoverData.niceY.ticks.map((t) => (
                  <line
                    key={t}
                    x1={padX}
                    x2={svgW - padX}
                    y1={toY(t)}
                    y2={toY(t)}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth={1}
                  />
                ))}

                {/* User Horizon Line (Label sauber als HTML-Overlay für scharfe 10px auf Mobile) */}
                {safeHorizon >= 1 && safeHorizon <= CROSSOVER_YEARS && (
                  <g>
                    <line
                      x1={toX(safeHorizon)}
                      x2={toX(safeHorizon)}
                      y1={padY}
                      y2={svgH - padY}
                      stroke="rgba(239,231,221,0.42)"
                      strokeWidth={1.3}
                      strokeDasharray="3 4"
                    />
                  </g>
                )}

                {/* Crossover Vertical Marker */}
                {crossoverData.status === 'crossed' &&
                  crossoverData.crossYearExact !== null && (
                    <line
                      x1={crossX}
                      x2={crossX}
                      y1={padY}
                      y2={svgH - padY}
                      stroke="rgba(224,147,122,0.6)"
                      strokeWidth={1.4}
                      strokeDasharray="4 4"
                    />
                  )}

                {/* Curves */}
                <path
                  d={savePath}
                  fill="none"
                  stroke="#e0937a"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />
                <path
                  d={retPath}
                  fill="none"
                  stroke="#7ab093"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />

                {/* Hover Cursor */}
                {crossHoverYr !== null && (
                  <g>
                    <line
                      x1={toX(hoverPoint.year)}
                      x2={toX(hoverPoint.year)}
                      y1={padY}
                      y2={svgH - padY}
                      stroke="rgba(239,231,221,0.3)"
                      strokeWidth={1}
                    />
                    <circle
                      cx={toX(hoverPoint.year)}
                      cy={toY(hoverPoint.saveDelta)}
                      r={4}
                      fill="#e0937a"
                      stroke="#121010"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={toX(hoverPoint.year)}
                      cy={toY(hoverPoint.retDelta)}
                      r={4}
                      fill="#7ab093"
                      stroke="#121010"
                      strokeWidth={1.5}
                    />
                  </g>
                )}

                {/* Crossover Point Dot */}
                {crossoverData.status === 'crossed' &&
                  crossoverData.crossYearExact !== null && (
                    <g>
                      <circle
                        cx={crossX}
                        cy={toY(crossoverData.crossValue)}
                        r={9}
                        fill="rgba(224,147,122,0.22)"
                      />
                      <circle
                        cx={crossX}
                        cy={toY(crossoverData.crossValue)}
                        r={4.5}
                        fill="#efe7dd"
                        stroke="#e0937a"
                        strokeWidth={2}
                      />
                    </g>
                  )}
              </svg>
            </div>

            <div aria-hidden="true" />
            {/* X-Achse HTML (mobil kollisionsfrei) */}
            <div className="relative h-4 text-[10.5px] text-[#b8afa6] tabular-nums select-none">
              {[1, 10, 20, 30, 35].map((yr) => {
                const pct = (toX(yr) / svgW) * 100;
                const alignCls =
                  yr === 1
                    ? 'translate-x-0'
                    : yr === 35
                      ? '-translate-x-full'
                      : '-translate-x-1/2';
                const hideMobile = yr === 10 || yr === 30 ? 'hidden sm:inline' : 'inline';
                return (
                  <span
                    key={yr}
                    style={{ left: `${pct}%` }}
                    className={`absolute top-0 whitespace-nowrap ${alignCls} ${hideMobile}`}
                  >
                    <span className="hidden sm:inline">Jahr {yr}</span>
                    <span className="sm:hidden">J{yr}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Klar beschriftete Marker-Legende direkt unter dem Plot */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.06] pt-2.5 text-[11px] text-[#efe7dd]/[0.72] tabular-nums">
            {crossoverData.status === 'crossed' && crossoverData.crossYearRounded !== null && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-[#e0937a] bg-[#efe7dd]" />
                <strong>Wechselpunkt:</strong> ca. Jahr {crossoverData.crossYearRounded} (Alter{' '}
                {age + crossoverData.crossYearRounded} · {BASE_YEAR + crossoverData.crossYearRounded})
              </span>
            )}
            {safeHorizon <= CROSSOVER_YEARS && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 border-t-2 border-dashed border-[#efe7dd]/55" />
                <strong>Dein Horizont:</strong> Jahr {safeHorizon} ({BASE_YEAR + safeHorizon})
              </span>
            )}
          </div>
        </div>

        {/* Klartext-Erklärung — mobil auf 2 klare Zeilen gestrafft */}
        <p className={`lg:hidden print:hidden rounded-xl border px-3 py-2 text-[11.5px] leading-snug text-[#efe7dd]/[0.88] tabular-nums ${SURFACE_RULE}`}>
          {crossoverData.status === 'crossed' && crossoverData.crossYearRounded !== null ? (
            <>
              Wechselpunkt: <strong>ca. Jahr {crossoverData.crossYearRounded}</strong> (+{formatEuro(crossoverData.crossValue)} je Hebel).
              <br />
              Mit <strong>{safeHorizon} J.</strong> bist du in der{' '}
              <strong className={crossoverData.isReturnPhase ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                {crossoverData.phaseLabel}
              </strong>.
            </>
          ) : crossoverData.status === 'always_return' ? (
            <>
              Ab <strong>Jahr 1</strong> schlägt <strong className={STATUS_POSITIVE.text}>+{formatPctDE(leverCompareReturn, leverCompareReturn === 1 ? 0 : 1)} p. a.</strong> die Sparrate (+{leverCompareSave} €).
              <br />
              Du bist klar in der <strong className={STATUS_POSITIVE.text}>{crossoverData.phaseLabel}</strong>.
            </>
          ) : (
            <>
              Bis über <strong>Jahr 35</strong> schlägt <strong className="text-[#e0937a]">+{leverCompareSave} €/Mt.</strong> die Rendite (+{formatPctDE(leverCompareReturn, leverCompareReturn === 1 ? 0 : 1)}).
              <br />
              Du bist klar in der <strong className="text-[#e0937a]">{crossoverData.phaseLabel}</strong>.
            </>
          )}
        </p>

        <p
          className={`hidden lg:block print:block rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed text-[#efe7dd]/[0.88] ${SURFACE_RULE}`}
        >
          {crossoverData.status === 'crossed' &&
          crossoverData.crossYearRounded !== null &&
          crossoverData.crossYearExact !== null ? (
            <>
              Ab{' '}
              <strong>
                {crossoverData.crossYearExact < crossoverData.crossYearRounded - 0.1
                  ? `kurz vor Jahr ${crossoverData.crossYearRounded} (ca. Jahr ${crossoverData.crossYearExact
                      .toFixed(1)
                      .replace('.', ',')} · Alter ${age + crossoverData.crossYearRounded})`
                  : `ca. Jahr ${crossoverData.crossYearRounded} (ca. Jahr ${crossoverData.crossYearExact
                      .toFixed(1)
                      .replace('.', ',')} · Alter ${age + crossoverData.crossYearRounded})`}
              </strong>{' '}
              bringen <strong>beide</strong> Hebel jeweils ca.{' '}
              <strong className="text-[#e0937a] tabular-nums">
                +{formatEuro(crossoverData.crossValue)} extra
              </strong>{' '}
              über deinem Basis-Plan — ab dann zieht die Rendite davon. Mit deinen{' '}
              <strong>{safeHorizon} Jahren</strong> liegst du in der{' '}
              <strong className={crossoverData.isReturnPhase ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                {crossoverData.phaseLabel}
              </strong>
              .
            </>
          ) : crossoverData.status === 'always_return' ? (
            <>
              Schon ab <strong>Jahr 1 (Alter {age + 1})</strong> bringt{' '}
              <strong className={STATUS_POSITIVE.text}>
                +{formatPctDE(leverCompareReturn, leverCompareReturn === 1 ? 0 : 1)} p. a.
              </strong>{' '}
              mehr als <strong className="text-[#e0937a]">+{leverCompareSave} €/Mt. Sparen</strong> — du liegst
              klar in der <strong className={STATUS_POSITIVE.text}>{crossoverData.phaseLabel}</strong>.
            </>
          ) : (
            <>
              Selbst bis über <strong>Jahr 35</strong> hinaus bringt{' '}
              <strong className="text-[#e0937a]">+{leverCompareSave} €/Mt. Sparen</strong> mehr als{' '}
              <strong className={STATUS_POSITIVE.text}>
                +{formatPctDE(leverCompareReturn, leverCompareReturn === 1 ? 0 : 1)} p. a.
              </strong>{' '}
              — du liegst klar in der <strong className="text-[#e0937a]">{crossoverData.phaseLabel}</strong>.
            </>
          )}
        </p>

        {/* Kompakte 5-Spalten-Vergleichstabelle (Mobil < lg: eingeklappt hinter Einzeljahre-Accordion) */}
        <div className="lg:hidden print:hidden space-y-2 tabular-nums">
          <button
            type="button"
            aria-expanded={showCrossoverYearsMobile}
            onClick={() => setShowCrossoverYearsMobile((v) => !v)}
            className="wb-no-print flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#121010] px-3 py-2 text-left text-[12px] font-semibold text-[#efe7dd]/85 cursor-pointer"
          >
            <span>
              Einzeljahre (J{crossoverData.tableCols[0]?.year ?? 5}–J{crossoverData.tableCols[crossoverData.tableCols.length - 1]?.year ?? 35})
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
                showCrossoverYearsMobile ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showCrossoverYearsMobile && (
            <div className="rounded-xl border border-white/[0.09] bg-[#141312] divide-y divide-white/[0.07] overflow-hidden">
              {crossoverData.tableCols.map((c) => (
                <div
                  key={`m-${c.year}`}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-[11px] ${
                    c.isPlan ? 'bg-[#e0937a]/[0.08]' : ''
                  }`}
                >
                  <strong className={`w-12 shrink-0 whitespace-nowrap ${c.isPlan ? 'text-[#e0937a]' : 'text-[#efe7dd]'}`}>
                    J{c.year}{c.isPlan ? '★' : ''}
                  </strong>
                  <span className="min-w-0 flex-1 truncate text-center text-[#efe7dd]/70">
                    <span className={!c.retWins ? 'font-bold text-[#e0937a]' : ''}>
                      +{formatCompactK(c.saveDelta)}
                    </span>
                    <span className="mx-1 text-[#efe7dd]/35">vs.</span>
                    <span className={c.retWins ? `font-bold ${STATUS_POSITIVE.text}` : ''}>
                      +{formatCompactK(c.retDelta)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap text-[10.5px] font-semibold ${
                      c.retWins ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                    }`}
                  >
                    {c.retWins ? 'Rendite ✓' : 'Sparen ✓'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="hidden lg:block print:block overflow-x-auto rounded-xl border border-white/[0.08]">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-white/[0.09] bg-[#111010] text-[10.5px] uppercase tracking-wider text-[#efe7dd]/60">
                <th className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">Vergleich</th>
                {crossoverData.tableCols.map((c) => (
                  <th
                    key={c.year}
                    className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                      c.isPlan ? 'text-[#e0937a] bg-[#e0937a]/[0.06]' : ''
                    }`}
                  >
                    Jahr {c.year}
                    {c.isPlan ? ' (dein Plan)' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] bg-[#141312]">
              <tr>
                <td className="px-3 py-2.5 font-medium text-[#e0937a] whitespace-nowrap">
                  +{leverCompareSave}{'\u00a0'}€/Mt.
                </td>
                {crossoverData.tableCols.map((c) => (
                  <td
                    key={c.year}
                    className={`px-3 py-2.5 text-right whitespace-nowrap ${
                      !c.retWins ? 'font-bold text-[#e0937a]' : 'text-[#efe7dd]/65'
                    } ${c.isPlan ? 'bg-[#e0937a]/[0.04]' : ''}`}
                  >
                    +{formatEuro(c.saveDelta)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className={`px-3 py-2.5 font-medium whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                  +{formatPctDE(leverCompareReturn, leverCompareReturn === 1 ? 0 : 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} p.{'\u00a0'}a.
                </td>
                {crossoverData.tableCols.map((c) => (
                  <td
                    key={c.year}
                    className={`px-3 py-2.5 text-right whitespace-nowrap ${
                      c.retWins ? `font-bold ${STATUS_POSITIVE.text}` : 'text-[#efe7dd]/65'
                    } ${c.isPlan ? 'bg-[#e0937a]/[0.04]' : ''}`}
                  >
                    +{formatEuro(c.retDelta)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-3 py-2 text-[#efe7dd]/55 whitespace-nowrap">Gewinner</td>
                {crossoverData.tableCols.map((c) => (
                  <td
                    key={c.year}
                    className={`px-3 py-2 text-right font-semibold whitespace-nowrap ${
                      c.retWins ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                    } ${c.isPlan ? 'bg-[#e0937a]/[0.04]' : ''}`}
                  >
                    {c.retWins ? 'Rendite ✓' : 'Sparen ✓'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ===== C) KOMBI-HEBEL-LABOR (EINSTEIGERFREUNDLICH & VISUELL STARK) ===== */}
      <section
        id="levers-combo-lab"
        className={`wb-card wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-6 space-y-5 scroll-mt-24`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#e0937a] shrink-0" />
              <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                Kombi-Hebel-Labor (Multi-Dreh-Test)
              </h3>
              <InfoTooltip
                title="Kombi-Wirkung live testen"
                text="Kombiniere mehrere realistische Schritte auf einmal. Alle Werte zeigen dir sofort auch das neue Gesamt-Niveau und den genauen Beitrag jedes einzelnen Reglers."
              />
            </div>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/[0.68]">
              Spiele Kombinationen ruhig durch, ohne deinen Basis-Plan sofort zu verändern.
            </p>
          </div>

          <button
            type="button"
            disabled={!hasAnyLeverChange}
            title={
              hasAnyLeverChange
                ? 'Alle Hebel im Kombi-Labor auf 0 zurücksetzen'
                : 'Bereits im Ausgangszustand – verstelle unten einen Regler zum Testen'
            }
            onClick={onResetLevers}
            className={`wb-no-print items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              hasAnyLeverChange
                ? 'inline-flex min-h-[40px] lg:min-h-[36px] border-white/15 bg-[#111010] text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#e0937a] cursor-pointer'
                : 'hidden lg:inline-flex lg:min-h-[36px] border-white/[0.06] bg-[#111010]/50 text-[#efe7dd]/35 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Zurücksetzen</span>
          </button>
        </div>

        {/* 3 schnelle 1-Klick-Szenarien */}
        <div className="wb-no-print grid grid-cols-3 gap-1.5 lg:gap-2.5">
          {comboPresets.map((p) => {
            const isActive =
              leverExtraSave === p.values.extraSave &&
              leverExtraYears === p.values.extraYears &&
              Math.abs(leverReturnDeltaPct - p.values.returnDeltaPct) < 0.001 &&
              Math.abs(leverDynamicPct - p.values.dynamicPct) < 0.001 &&
              leverOneTimeBoost === p.values.oneTimeBoost;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onApplyPreset(p.values)}
                className={`flex h-full min-h-[56px] lg:min-h-[52px] flex-col items-center lg:items-start justify-center rounded-xl border px-1.5 py-2 lg:px-3.5 lg:py-2.5 text-center lg:text-left transition cursor-pointer ${
                  isActive
                    ? 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#efe7dd]'
                    : 'border-white/[0.09] bg-[#111010] text-[#efe7dd]/85 hover:border-[#e0937a]/40'
                }`}
              >
                <span className="block text-[11.5px] lg:text-xs font-semibold leading-tight">
                  <span className="lg:hidden">{p.mobileLabel}</span>
                  <span className="hidden lg:inline">{p.label}</span>
                </span>
                <span className="mt-1 block text-[9.5px] lg:text-[10.5px] text-[#efe7dd]/65 tabular-nums leading-tight">
                  <span className="lg:hidden flex flex-col items-center">
                    {p.mobileLines.map((line, li) => (
                      <span key={li} className="whitespace-nowrap">
                        {line}
                      </span>
                    ))}
                  </span>
                  <span className="hidden lg:inline">{p.sub}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* 5 Klartext-Slider mit Live-Gesamtwerten (mobil < lg einklappbar als kompakter divide-y-Block) */}
        <button
          type="button"
          aria-expanded={showComboInputsMobile}
          onClick={() => setShowComboInputsMobile((v) => !v)}
          className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#121010] px-3.5 py-2 text-left text-[12px] font-semibold text-[#efe7dd] cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="whitespace-nowrap">Kombinations-Regler (5)</span>
            {hasAnyLeverChange && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#e0937a]" aria-label="Aktiv geändert" />
            )}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
            <span>{showComboInputsMobile ? 'Einklappen' : 'Öffnen'}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showComboInputsMobile ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {/* Mobile (< lg): 1 kompakter divide-y-Block (~50 % kürzer, 2–3 enge Zeilen je Regler) */}
        {showComboInputsMobile && (
          <div className="lg:hidden print:hidden rounded-xl border border-white/[0.09] bg-[#111010] divide-y divide-white/[0.07] overflow-hidden">
            {/* 1. Zusätzliche Sparrate */}
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1 min-w-0">
                  <label htmlFor="m-lever-save" className="truncate font-semibold text-[#efe7dd]/90">
                    Zusätzliche Sparrate
                  </label>
                  <InfoTooltip
                    title="Zusätzliche Sparrate"
                    text="Addiert monatlich 0 € bis +1.000 € zu deiner Fundament-Sparrate und zeigt sofort den Anteil an deinem Monats-Netto."
                  />
                </span>
                <span className="shrink-0 font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                  +{formatEuro(leverExtraSave).replace(/\s*€$/, '')} €/Mt.
                </span>
              </div>
              <input
                id="m-lever-save"
                type="range"
                min={0}
                max={1000}
                step={50}
                value={leverExtraSave}
                onChange={(e) => onChangeLeverExtraSave(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(leverExtraSave / 1000) * 100}%, #262321 ${(leverExtraSave / 1000) * 100}%, #262321 100%)`,
                }}
              />
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                → Gesamt: <strong className="text-[#efe7dd]/85">{formatEuro(comboData.newMonthly)}/Mt.</strong>
                {netPctNew ? ` (${netPctNew}\u00a0% Netto)` : ''}
              </p>
            </div>

            {/* 2. Anlagehorizont */}
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1 min-w-0">
                  <label htmlFor="m-lever-years" className="truncate font-semibold text-[#efe7dd]/90">
                    Anlagehorizont
                  </label>
                  <InfoTooltip
                    title="Anlagehorizont ändern"
                    text="Wie viele Jahre länger oder kürzer willst du sparen, bevor du dein Kapital nutzt?"
                  />
                </span>
                <span className="shrink-0 font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                  {leverExtraYears > 0 ? '+' : leverExtraYears < 0 ? MINUS : ''}
                  {Math.abs(leverExtraYears)} J.
                </span>
              </div>
              <input
                id="m-lever-years"
                type="range"
                min={-5}
                max={15}
                step={1}
                value={leverExtraYears}
                onChange={(e) => onChangeLeverExtraYears(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((leverExtraYears + 5) / 20) * 100}%, #262321 ${((leverExtraYears + 5) / 20) * 100}%, #262321 100%)`,
                }}
              />
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                → Gesamt: <strong className="text-[#efe7dd]/85">{comboData.newHorizon} J.</strong> ({BASE_YEAR + comboData.newHorizon} · Alter {age + comboData.newHorizon})
              </p>
            </div>

            {/* 3. Rendite-Anpassung */}
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1 min-w-0">
                  <label htmlFor="m-lever-return" className="truncate font-semibold text-[#efe7dd]/90">
                    Rendite-Anpassung
                  </label>
                  <InfoTooltip
                    title="Rendite-Anpassung"
                    text="Simuliert eine effizientere Depot-Aufteilung oder gesparte Fondskosten (positiv) bzw. vorsichtigere Annahmen (negativ). Über das Zahlenfeld rechts sind auch höhere Werte frei testbar."
                  />
                </span>
                <div className="relative w-16 shrink-0">
                  <input
                    type="number"
                    min={-99}
                    max={999}
                    step={0.25}
                    aria-label="Rendite-Anpassung in Prozentpunkten pro Jahr (Mobil)"
                    value={Math.round(leverReturnDeltaPct * 100) / 100}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      if (!Number.isFinite(raw)) return;
                      onChangeLeverReturnDeltaPct(clamp(raw, -99, 999));
                    }}
                    className="wb-unit-input h-7 w-full rounded-md border border-white/15 bg-[#0b0b0b] pl-1.5 pr-4 text-right text-[11.5px] font-bold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-[10px] font-semibold text-[#e0937a]">
                    %
                  </span>
                </div>
              </div>
              <input
                id="m-lever-return"
                type="range"
                min={-5}
                max={10}
                step={0.25}
                value={clamp(leverReturnDeltaPct, -5, 10)}
                onChange={(e) => onChangeLeverReturnDeltaPct(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((clamp(leverReturnDeltaPct, -5, 10) + 5) / 15) * 100}%, #262321 ${((clamp(leverReturnDeltaPct, -5, 10) + 5) / 15) * 100}%, #262321 100%)`,
                }}
              />
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                → Gesamt: <strong className="text-[#efe7dd]/85">{formatPctDE(comboData.newRate, 2)} p. a.</strong> (Basis {formatPctDE(effectiveBaseReturn, 2)})
              </p>
              <OptimisticReturnHint ratePct={comboData.newRate} />
            </div>

            {/* 4. Spar-Dynamik */}
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1 min-w-0">
                  <label htmlFor="m-lever-dynamic" className="truncate font-semibold text-[#efe7dd]/90">
                    Spar-Dynamik
                  </label>
                  <InfoTooltip
                    title="Sparraten-Dynamik"
                    text="Erhöht deine Sparrate jedes Jahr um diesen zusätzlichen Prozentsatz (z. B. parallel zu Gehaltssteigerungen)."
                  />
                </span>
                <span className="shrink-0 font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                  +{formatPctDE(leverDynamicPct, 1)}
                </span>
              </div>
              <input
                id="m-lever-dynamic"
                type="range"
                min={0}
                max={4}
                step={0.5}
                value={leverDynamicPct}
                onChange={(e) => onChangeLeverDynamicPct(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(leverDynamicPct / 4) * 100}%, #262321 ${(leverDynamicPct / 4) * 100}%, #262321 100%)`,
                }}
              />
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                → Gesamt: <strong className="text-[#efe7dd]/85">{formatEuro(comboData.newMonthly)} → {formatEuro(comboData.dynEndMonthly)}/Mt.</strong>
              </p>
            </div>

            {/* 5. Einmal-Einzahlung */}
            <div className="px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1 min-w-0">
                  <label htmlFor="m-lever-boost" className="truncate font-semibold text-[#efe7dd]/90">
                    Einmal-Einzahlung
                  </label>
                  <InfoTooltip
                    title="Einmalige Extra-Einzahlung"
                    text="z. B. Bonus, Steuerrückzahlung oder Verkauf — fließt heute einmalig in deinen Wachstumstopf und arbeitet ab Tag 1 mit Zinseszins mit."
                  />
                </span>
                <span className="shrink-0 font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                  +{formatEuro(leverOneTimeBoost)}
                </span>
              </div>
              <input
                id="m-lever-boost"
                type="range"
                min={0}
                max={50000}
                step={500}
                value={leverOneTimeBoost}
                onChange={(e) => onChangeLeverOneTimeBoost(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(leverOneTimeBoost / 50000) * 100}%, #262321 ${(leverOneTimeBoost / 50000) * 100}%, #262321 100%)`,
                }}
              />
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                → Startkapital: <strong className="text-[#efe7dd]/85">{formatEuro(baseline.startTotal + leverOneTimeBoost)}</strong>
              </p>
            </div>
          </div>
        )}

        <div className="hidden lg:grid print:grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* 1. Zusätzliche Sparrate pro Monat */}
          <div className="rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <label htmlFor="lever-save" className="font-semibold text-[#efe7dd]/90">
                  Zusätzliche Sparrate pro Monat
                </label>
                <InfoTooltip
                  title="Zusätzliche Sparrate"
                  text="Addiert monatlich 0 € bis +1.000 € zu deiner Fundament-Sparrate und zeigt sofort den Anteil an deinem Monats-Netto."
                />
              </div>
              <span className="font-bold text-[#e0937a] tabular-nums">
                +{formatEuro(leverExtraSave)}/Mt.
              </span>
            </div>
            <p className="text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
              → Gesamt: <strong className="text-[#efe7dd]">{formatEuro(comboData.newMonthly)}/Mt.</strong>
              {netPctNew ? ` (${netPctNew}\u00a0% vom Monats-Netto)` : ''}
            </p>
            <input
              id="lever-save"
              type="range"
              min={0}
              max={1000}
              step={50}
              value={leverExtraSave}
              onChange={(e) => onChangeLeverExtraSave(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(leverExtraSave / 1000) * 100}%, #262321 ${(leverExtraSave / 1000) * 100}%, #262321 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>0 €</span>
              <span>+500 €</span>
              <span>+1.000 €</span>
            </div>
          </div>

          {/* 2. Anlagehorizont ändern */}
          <div className="rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <label htmlFor="lever-years" className="font-semibold text-[#efe7dd]/90">
                  Anlagehorizont ändern
                </label>
                <InfoTooltip
                  title="Anlagehorizont ändern"
                  text="Wie viele Jahre länger oder kürzer willst du sparen, bevor du dein Kapital nutzt?"
                />
              </div>
              <span className="font-bold text-[#e0937a] tabular-nums">
                {leverExtraYears > 0 ? '+' : leverExtraYears < 0 ? MINUS : ''}
                {Math.abs(leverExtraYears)} J.
              </span>
            </div>
            <p className="text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
              Wie viele Jahre länger oder kürzer? → Gesamt:{' '}
              <strong className="text-[#efe7dd]">
                {comboData.newHorizon} J. (bis {BASE_YEAR + comboData.newHorizon} · Alter{' '}
                {age + comboData.newHorizon})
              </strong>
            </p>
            <input
              id="lever-years"
              type="range"
              min={-5}
              max={15}
              step={1}
              value={leverExtraYears}
              onChange={(e) => onChangeLeverExtraYears(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((leverExtraYears + 5) / 20) * 100}%, #262321 ${((leverExtraYears + 5) / 20) * 100}%, #262321 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>{MINUS}5 J.</span>
              <span>0 J.</span>
              <span>+15 J.</span>
            </div>
          </div>

          {/* 3. Rendite-Anpassung */}
          <div className="rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <label htmlFor="lever-return" className="font-semibold text-[#efe7dd]/90">
                  Rendite-Anpassung (besserer Mix / weniger Gebühren)
                </label>
                <InfoTooltip
                  title="Rendite-Anpassung"
                  text="Simuliert eine effizientere Depot-Aufteilung oder gesparte Fondskosten (positiv) bzw. vorsichtigere Annahmen (negativ). Über das Zahlenfeld rechts sind auch höhere Werte frei testbar."
                />
              </div>
              <div className="relative w-24 shrink-0">
                <input
                  type="number"
                  min={-99}
                  max={999}
                  step={0.25}
                  aria-label="Rendite-Anpassung in Prozentpunkten pro Jahr (Zahlenfeld)"
                  value={Math.round(leverReturnDeltaPct * 100) / 100}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (!Number.isFinite(raw)) return;
                    onChangeLeverReturnDeltaPct(clamp(raw, -99, 999));
                  }}
                  className="wb-unit-input min-h-[44px] sm:min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2 pr-6 text-right text-xs font-bold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] font-semibold text-[#efe7dd]/60">
                  %
                </span>
              </div>
            </div>
            <p className="text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
              → Gesamt:{' '}
              <strong className="text-[#efe7dd]">{formatPctDE(comboData.newRate, 2)} p. a.</strong>{' '}
              (Basis: {formatPctDE(effectiveBaseReturn, 2)})
            </p>
            <input
              id="lever-return"
              type="range"
              min={-5}
              max={10}
              step={0.25}
              value={clamp(leverReturnDeltaPct, -5, 10)}
              onChange={(e) => onChangeLeverReturnDeltaPct(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((clamp(leverReturnDeltaPct, -5, 10) + 5) / 15) * 100}%, #262321 ${((clamp(leverReturnDeltaPct, -5, 10) + 5) / 15) * 100}%, #262321 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>{MINUS}5,0 %</span>
              <span>0 %</span>
              <span>+10,0 %+</span>
            </div>
            <OptimisticReturnHint ratePct={comboData.newRate} />
          </div>

          {/* 4. Jährliche Sparraten-Erhöhung (Dynamik) */}
          <div className="rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <label htmlFor="lever-dynamic" className="font-semibold text-[#efe7dd]/90">
                  Jährliche Sparraten-Erhöhung (Dynamik)
                </label>
                <InfoTooltip
                  title="Sparraten-Dynamik"
                  text="Erhöht deine Sparrate jedes Jahr um diesen zusätzlichen Prozentsatz (z. B. parallel zu Gehaltssteigerungen)."
                />
              </div>
              <span className="font-bold text-[#e0937a] tabular-nums">
                +{formatPctDE(leverDynamicPct, 1)} p. a.
              </span>
            </div>
            <p className="text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
              → Start <strong className="text-[#efe7dd]">{formatEuro(comboData.newMonthly)}</strong> · Ende{' '}
              <strong className="text-[#efe7dd]">{formatEuro(comboData.dynEndMonthly)}/Mt.</strong>
            </p>
            <input
              id="lever-dynamic"
              type="range"
              min={0}
              max={4}
              step={0.5}
              value={leverDynamicPct}
              onChange={(e) => onChangeLeverDynamicPct(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(leverDynamicPct / 4) * 100}%, #262321 ${(leverDynamicPct / 4) * 100}%, #262321 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>0 %</span>
              <span>+2,0 %</span>
              <span>+4,0 %</span>
            </div>
          </div>

          {/* 5. Einmalige Extra-Einzahlung heute */}
          <div className="md:col-span-2 rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <label htmlFor="lever-boost" className="font-semibold text-[#efe7dd]/90">
                  Einmalige Extra-Einzahlung heute
                </label>
                <InfoTooltip
                  title="Einmalige Extra-Einzahlung"
                  text="Fließt heute einmalig in deinen Wachstumstopf und arbeitet über die gesamte Laufzeit mit Zinseszins mit."
                />
              </div>
              <span className="font-bold text-[#e0937a] tabular-nums">
                +{formatEuro(leverOneTimeBoost)}
              </span>
            </div>
            <p className="text-[11px] text-[#efe7dd]/[0.62]">
              z. B. Bonus, Steuerrückzahlung oder Verkauf — arbeitet ab Tag 1 mit.
            </p>
            <input
              id="lever-boost"
              type="range"
              min={0}
              max={50000}
              step={500}
              value={leverOneTimeBoost}
              onChange={(e) => onChangeLeverOneTimeBoost(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(leverOneTimeBoost / 50000) * 100}%, #262321 ${(leverOneTimeBoost / 50000) * 100}%, #262321 100%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>0 €</span>
              <span>25.000 €</span>
              <span>50.000 €</span>
            </div>
          </div>
        </div>

        {/* 1 + 2 Hero auf Mobile (< lg) */}
        <div id="levers-combo-results" className="scroll-mt-28 space-y-2.5 lg:space-y-4">
          <div className="lg:hidden print:hidden space-y-2">
            {/* Volle Breite: Gesamt-Effekt + integrierter Vergleichsbalken */}
            <div
              className={`${SURFACE_DATA} p-3.5 space-y-2.5 ${
                comboData.deltaEnd > 0
                  ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg}`
                  : comboData.deltaEnd < 0
                    ? `${STATUS_CAUTION.border} ${STATUS_CAUTION.bg}`
                    : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                    comboData.deltaEnd > 0
                      ? STATUS_POSITIVE.text
                      : comboData.deltaEnd < 0
                        ? STATUS_CAUTION.text
                        : 'text-[#efe7dd]/60'
                  }`}
                >
                  Gesamt-Effekt
                </span>
                <span className="text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                  {comboData.monthsSaved !== null && comboData.monthsSaved > 0
                    ? `${formatTimeSavedShort(comboData.monthsSaved)} früher`
                    : comboData.monthsSaved !== null && comboData.monthsSaved < 0
                      ? `${formatTimeSavedShort(Math.abs(comboData.monthsSaved))} später`
                      : 'Ziel gleich'}
                </span>
              </div>
              <p
                className={`font-serif-elegant text-2xl font-bold tabular-nums leading-tight ${
                  comboData.deltaEnd > 0
                    ? STATUS_POSITIVE.text
                    : comboData.deltaEnd < 0
                      ? STATUS_CAUTION.text
                      : 'text-[#efe7dd]'
                }`}
              >
                {formatSignedEuro(comboData.deltaEnd)}
              </p>

              {/* Integrierter Vergleichsbalken */}
              <div className="space-y-1.5 pt-1 border-t border-white/[0.08]">
                <div className="space-y-0.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-[#efe7dd]/35 transition-all duration-300"
                      style={{ width: `${baseBarPct}%` }}
                    />
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full bg-[#efe7dd]/35 transition-all duration-300"
                      style={{ width: `${boostBasePct}%` }}
                    />
                    {boostContribPct > 0 && (
                      <div
                        className="h-full bg-[#e0937a] transition-all duration-300"
                        style={{ width: `${boostContribPct}%` }}
                      />
                    )}
                    {boostCompoundPct > 0 && (
                      <div
                        className="h-full bg-[#7ab093] transition-all duration-300"
                        style={{ width: `${boostCompoundPct}%` }}
                      />
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[#efe7dd]/60 tabular-nums">
                  <span>Basis</span>
                  <span className="text-[#e0937a]">Einzahl.: {formatSignedEuro(comboData.extraContribs)}</span>
                  <span className={comboData.compoundBonus >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                    Zinseszins: {formatSignedEuro(comboData.compoundBonus)}
                  </span>
                </div>
              </div>
            </div>

            {/* Darunter grid-cols-2: Basis | Mit Hebeln */}
            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div className={`${SURFACE_DATA} px-3 py-2.5`}>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                  Basis ({safeHorizon} J.)
                </span>
                <strong className="mt-0.5 block font-serif-elegant text-lg font-bold text-[#efe7dd]">
                  {formatEuro(comboData.base.endTotal)}
                </strong>
              </div>
              <div className={`${SURFACE_DATA} border-[#e0937a]/35 px-3 py-2.5`}>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                  Mit Hebeln ({comboData.newHorizon} J.)
                </span>
                <strong className="mt-0.5 block font-serif-elegant text-lg font-bold text-[#efe7dd]">
                  {formatEuro(comboData.boosted.endTotal)}
                </strong>
              </div>
            </div>
          </div>

        {/* Desktop (lg+) & Print: 3 Live-Ergebnis-Karten unverändert */}
        <div className="hidden lg:grid print:grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className={`${SURFACE_DATA} p-4 space-y-1.5`}>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/[0.58]">
              Basis-Plan ({safeHorizon} Jahre)
            </span>
            <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] tabular-nums">
              {formatEuro(comboData.base.endTotal)}
            </p>
            <p className="text-xs text-[#efe7dd]/[0.68] tabular-nums leading-snug">
              Ziel ({formatEuro(targetCapital)}) {formatGoalFull(comboData.base.goalMonths)}
            </p>
          </div>

          <div className={`${SURFACE_DATA} border-[#e0937a]/35 p-4 space-y-1.5`}>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Mit deinen Hebeln ({comboData.newHorizon} Jahre)
            </span>
            <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] tabular-nums">
              {formatEuro(comboData.boosted.endTotal)}
            </p>
            <p className="text-xs text-[#efe7dd]/75 tabular-nums leading-snug">
              Ziel ({formatEuro(targetCapital)}) {formatGoalFull(comboData.boosted.goalMonths)}
            </p>
          </div>

          <div
            className={`${SURFACE_DATA} p-4 space-y-1.5 ${
              comboData.deltaEnd > 0
                ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg}`
                : comboData.deltaEnd < 0
                  ? `${STATUS_CAUTION.border} ${STATUS_CAUTION.bg}`
                  : ''
            }`}
          >
            <span
              className={`text-[10.5px] font-bold uppercase tracking-[0.16em] ${
                comboData.deltaEnd > 0
                  ? STATUS_POSITIVE.text
                  : comboData.deltaEnd < 0
                    ? STATUS_CAUTION.text
                    : 'text-[#efe7dd]/60'
              }`}
            >
              Gesamt-Effekt
            </span>
            <p
              className={`font-serif-elegant text-2xl font-bold tabular-nums ${
                comboData.deltaEnd > 0
                  ? STATUS_POSITIVE.text
                  : comboData.deltaEnd < 0
                    ? STATUS_CAUTION.text
                    : 'text-[#efe7dd]'
              }`}
            >
              {formatSignedEuro(comboData.deltaEnd)}
            </p>
            <p className="text-xs font-medium text-[#efe7dd]/[0.82] tabular-nums">
              {comboData.monthsSaved !== null && comboData.monthsSaved > 0
                ? `${formatTimeSaved(comboData.monthsSaved)} früher am Ziel`
                : comboData.monthsSaved !== null && comboData.monthsSaved < 0
                  ? `${formatTimeSaved(Math.abs(comboData.monthsSaved))} später am Ziel`
                  : 'Zielzeitpunkt unverändert'}
            </p>
            <div className="border-t border-white/[0.08] pt-1.5 text-[11px] leading-snug text-[#efe7dd]/[0.68] tabular-nums space-y-0.5">
              <div className="flex justify-between gap-2">
                <span>Eigene Mehreinzahlungen</span>
                <span className="font-semibold text-[#e0937a]">
                  {formatSignedEuro(comboData.extraContribs)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Reiner Zinseszins-Bonus</span>
                <span
                  className={`font-semibold ${
                    comboData.compoundBonus >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                  }`}
                >
                  {formatSignedEuro(comboData.compoundBonus)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Gestapelter Horizontal-Vergleichsbalken (Desktop lg+ & Print) */}
        <div className={`hidden lg:block print:block ${SURFACE_RULE} border p-4 space-y-3`}>
          {comboData.deltaEnd === 0 && (
            <p className="rounded-lg border border-[#e0937a]/20 bg-[#181413]/80 px-3 py-2 text-[11.5px] text-[#efe7dd]/70">
              Wähle oben ein Preset oder verschiebe einen Regler für den direkten Vergleich.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold uppercase tracking-[0.14em] text-[#efe7dd]/70">
              Endwert im direkten Vergleich
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[#efe7dd]/[0.68]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#efe7dd]/35" /> Basis-Plan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a]" /> Eigene Mehreinzahlungen
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#7ab093]" /> Reiner Zinseszins-Bonus
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs tabular-nums">
            <div className="space-y-1">
              <div className="flex justify-between text-[#efe7dd]/75">
                <span>Basis-Plan ({safeHorizon} J.)</span>
                <strong>{formatEuro(comboData.base.endTotal)}</strong>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-[#efe7dd]/35 transition-all duration-300"
                  style={{ width: `${baseBarPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[#efe7dd]">
                <span>Mit deinen Hebeln ({comboData.newHorizon} J.)</span>
                <strong className="text-[#e0937a]">{formatEuro(comboData.boosted.endTotal)}</strong>
              </div>
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full bg-[#efe7dd]/35 transition-all duration-300"
                  style={{ width: `${boostBasePct}%` }}
                />
                {boostContribPct > 0 && (
                  <div
                    className="h-full bg-[#e0937a] transition-all duration-300"
                    style={{ width: `${boostContribPct}%` }}
                  />
                )}
                {boostCompoundPct > 0 && (
                  <div
                    className="h-full bg-[#7ab093] transition-all duration-300"
                    style={{ width: `${boostCompoundPct}%` }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
        </div>

        {/* Live-Beitrag je aktivem Hebel (nur wenn >= 1 Regler aktiv ist) */}
        {comboData.soloParts.length > 0 && (
          <div className="rounded-xl border border-white/[0.09] bg-[#100f0f] p-3.5 space-y-2">
            <span className="block text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/60">
              Live-Beitrag je aktivem Hebel (einzeln gerechnet)
            </span>
            <div className="flex flex-wrap gap-2 tabular-nums">
              {comboData.soloParts.map((part) => (
                <span
                  key={part.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] bg-[#161514] px-2.5 py-1.5 text-xs"
                >
                  <span className="text-[#efe7dd]/75">{part.label}:</span>
                  <strong className={part.deltaEuro >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                    {formatSignedEuro(part.deltaEuro)}
                  </strong>
                </span>
              ))}
              {comboData.soloParts.length >= 2 && Math.abs(comboData.synergyEuro) >= 50 && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                    comboData.synergyEuro >= 0
                      ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg} ${STATUS_POSITIVE.text}`
                      : `${STATUS_HINT.border} ${STATUS_HINT.bg} ${STATUS_HINT.text}`
                  }`}
                >
                  <span>Wechselwirkung:</span>
                  <strong>{formatSignedEuro(comboData.synergyEuro)}</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Kluge Übernahme-Zeile */}
        <div className="wb-no-print flex flex-col gap-3 rounded-xl border border-white/[0.09] bg-[#100f0f] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {canApplyToFundament && (
              <button
                type="button"
                onClick={onApplyToFundament}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e0937a] bg-[#e0937a]/[0.18] px-4 text-xs sm:text-sm font-semibold text-[#efe7dd] hover:bg-[#e0937a]/[0.28] transition cursor-pointer"
              >
                <Check className="h-4 w-4 text-[#e0937a]" />
                <span>Sparrate &amp; Anlagehorizont in Fundament übernehmen</span>
              </button>
            )}

            {leverSnapshot && (
              <button
                type="button"
                onClick={onUndoApply}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#161413] px-3.5 text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>
                  Rückgängig (zurück auf {formatEuro(leverSnapshot.monthlySavings)}/Mt. · Alter{' '}
                  {leverSnapshot.targetAge})
                </span>
              </button>
            )}

            {!canApplyToFundament && !leverSnapshot && (
              <span className="text-xs text-[#efe7dd]/60">
                Bewege <strong>Zusätzliche Sparrate</strong> oder <strong>Anlagehorizont ändern</strong>, um sie
                direkt in dein Fundament zu übernehmen.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11.5px] leading-relaxed text-[#efe7dd]/[0.68]">
            <span>Deine Modell-Rendite passt du seriös über die Depot-Aufteilung oder tiefere Gebühren an:</span>
            <button
              type="button"
              onClick={scrollToZone02}
              className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <span>Zone 02</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('kosten')}
              className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <span>Kosten-Röntgen</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </section>
      <MobileStickyResultBar
        visibleInZoneId="stellschrauben-zone-01"
        hidden={!hasAnyLeverChange || Math.abs(comboData.deltaEnd) < 1}
        hideWhenVisibleOrPassedSelector="#levers-combo-results"
        eyebrow="Deine Anpassung"
        value={`${formatEuro(comboData.boosted.endTotal)} (${comboData.deltaEnd > 0 ? '+' : '\u2212'}${formatEuro(Math.abs(comboData.deltaEnd))})`}
        tone={
          comboData.deltaEnd > 0
            ? 'positive'
            : 'caution'
        }
        actionLabel="Ergebnis ↓"
        onAction={() => scrollToZoneWithOffset('levers-combo-results')}
      />
    </div>
  );
};
