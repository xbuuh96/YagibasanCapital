import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Table2,
  Loader2,
} from 'lucide-react';
import { createCsvBlob } from '../utils/mobileExport';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { MonteCarloCard } from './MonteCarloCard';
import type { McRiskProfile } from './MonteCarloCard';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  MobileCollapsibleCheckCard,
  MobileCollapsibleSection,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  OptimisticReturnHint,
  getCheckStatusMeta,
  scrollToZoneWithOffset,
  useMobileZoneContext,
} from './MobileTabHelpers';

const PROJEKTION_MOBILE_ZONES = [
  { id: 'projektion-zone-1', num: '01', label: 'Szenarien' },
  { id: 'projektion-zone-2', num: '02', label: 'Ziel-Rechner' },
  { id: 'projektion-zone-3', num: '03', label: 'Monte Carlo & Roadmap' },
] as const;
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_TOOL,
  SURFACE_LEDGER,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { DashboardTabId } from './dashboardConfig';
import type { WealthItem, PositiveWealthGroup } from './WealthAllocationCard';
import { migrateLegacyWealthGroup } from './WealthAllocationCard';
import {
  buildExportFileBaseName,
  exportProjektionXlsx,
  triggerBlobDownload,
} from './exports';

export type ProjGrowthModel = 'rebalanced' | 'drifting';

export interface ProjektionTabProps {
  age: number;
  targetAge: number;
  monthlySavings: number;
  targetCapital: number;
  emergencyTargetEuro: number;
  wealthItems: WealthItem[];
  planAlloc: Record<PositiveWealthGroup, number>;
  grossAssets: number;
  exactFundamentReturn: number;
  totalDebtsEuro?: number;
  nonMortgageDebtsEuro?: number;
  immobilieEuro?: number;
  netWorthEuro?: number;
  // Persisted projection controls
  horizonYears: number;
  onChangeHorizonYears: (next: number) => void;
  returnOverride: number | null;
  onChangeReturnOverride: (next: number | null) => void;
  savingsDynamicPct: number;
  onChangeSavingsDynamicPct: (next: number) => void;
  growthModel: ProjGrowthModel;
  onChangeGrowthModel: (next: ProjGrowthModel) => void;
  capEmergencyFund: boolean;
  onChangeCapEmergencyFund: (next: boolean) => void;
  showReal: boolean;
  onChangeShowReal: (next: boolean) => void;
  inflationPct: number;
  onChangeInflationPct: (next: number) => void;
  selectedYear: number | null;
  onChangeSelectedYear: (next: number | null) => void;
  // Actions & cross-tab bridges
  onApplyMonthlySavings: (nextMonthly: number) => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  renderLockedSection: (children: React.ReactNode) => React.ReactNode;
  ownerName?: string;
}

interface BucketMeta {
  id: PositiveWealthGroup;
  label: string;
  shortName: string;
  color: string;
  defaultReturn: number;
  volatilityPct: number;
}

const BUCKET_ORDER: readonly BucketMeta[] = [
  {
    id: 'notgroschen',
    label: 'Notgroschen / Tagesgeld',
    shortName: 'Notgroschen',
    color: '#e5dcd0',
    defaultReturn: 0.0,
    volatilityPct: 0.0,
  },
  {
    id: 'reserve',
    label: 'Investitions-Reserve',
    shortName: 'Inv.-Reserve',
    color: '#a89b8d',
    defaultReturn: 1.5,
    volatilityPct: 1.5,
  },
  {
    id: 'etfs',
    label: 'ETFs',
    shortName: 'ETFs',
    color: '#e0937a',
    defaultReturn: 7.0,
    volatilityPct: 14.7,
  },
  {
    id: 'einzelaktien',
    label: 'Einzelaktien',
    shortName: 'Einzelaktien',
    color: '#c47a63',
    defaultReturn: 7.5,
    volatilityPct: 20.0,
  },
  {
    id: 'krypto',
    label: 'Krypto (z. B. Bitcoin)',
    shortName: 'Krypto',
    color: '#d4b37e',
    defaultReturn: 8.0,
    volatilityPct: 45.0,
  },
];

const INFLATION_PRESETS: readonly { value: number; label: string; sub: string }[] = [
  { value: 2.0, label: '2,0 %', sub: 'EZB-Ziel' },
  { value: 2.6, label: '2,6 %', sub: 'DE Nov. 2026' },
  { value: 3.3, label: '3,3 %', sub: 'Stress' },
];

const DYNAMIC_PRESETS: readonly number[] = [0, 1, 2, 3];

const MINUS = '\u2212';

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const formatEuro = (value: number): string => {
  if (!Number.isFinite(value) || value > 999_000_000_000) return '> 999\u00a0Mrd.\u00a0€';
  if (value < -999_000_000_000) return `${MINUS}> 999\u00a0Mrd.\u00a0€`;
  const rounded = Math.round(value);
  if (rounded < 0) {
    return `${MINUS}${new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    })
      .format(Math.abs(rounded))
      .replace(/\s+€/g, '\u00a0€')}`;
  }
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  })
    .format(rounded)
    .replace(/\s+€/g, '\u00a0€');
};

const formatSignedEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatEuro(rounded)}`;
  if (rounded < 0) return formatEuro(rounded);
  return formatEuro(0);
};

const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string => {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(abs);
  const sign = value < 0 && Number(abs.toFixed(maxDigits)) > 0 ? MINUS : '';
  return `${sign}${formatted}\u00a0%`;
};

const formatSignedPercent = (value: number, maxDigits = 1, minDigits = 1): string => {
  const abs = Math.abs(value);
  const roundedZero = Number(abs.toFixed(maxDigits)) === 0;
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(abs);
  if (roundedZero) return `${formatted}\u00a0%`;
  return `${value > 0 ? '+' : MINUS}${formatted}\u00a0%`;
};

const formatAxisEuro = (value: number): string => {
  if (!Number.isFinite(value)) return '> 999 Mrd.';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    const mrd = value / 1_000_000_000;
    const txt = mrd.toFixed(mrd >= 10 ? 0 : 1).replace('.', ',');
    return `${txt} Mrd.`;
  }
  if (abs >= 1_000_000) {
    const mio = value / 1_000_000;
    const txt = mio.toFixed(mio >= 10 ? 0 : 1).replace('.', ',');
    return `${txt} Mio.`;
  }
  if (abs >= 1000) {
    return `${Math.round(value / 1000).toLocaleString('de-DE')}k €`;
  }
  return `${Math.round(value)} €`;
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

interface BucketBaseline {
  id: PositiveWealthGroup;
  startEuro: number;
  weight: number;
  baseReturnPct: number;
  volatilityPct: number;
}

interface YearPoint {
  year: number;
  low: number;
  mid: number;
  high: number;
  contrib: number;
  monthlySave: number;
  cashPct: number;
}

interface BucketEndResult {
  id: PositiveWealthGroup;
  startEuro: number;
  startPct: number;
  endEuro: number;
  endPct: number;
  contribEuro: number;
  gainEuro: number;
}

interface SimulationOutput {
  series: YearPoint[];
  endBuckets: BucketEndResult[];
  endLow: number;
  endMid: number;
  endHigh: number;
  endContrib: number;
  endGain: number;
}

const buildBucketBaselines = (
  wealthItems: WealthItem[],
  planAlloc: Record<PositiveWealthGroup, number>,
  grossAssets: number,
  nonMortgageDebtsEuro = 0
): { buckets: BucketBaseline[]; startTotal: number; blendedReturn: number; redirectTargetId: PositiveWealthGroup } => {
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
  const safeNonMortgageDebt = Math.max(0, nonMortgageDebtsEuro || 0);
  const rawStartTotal = positiveSum > 0 ? positiveSum : Math.max(0, grossAssets);
  const netStartTotal = Math.max(0, rawStartTotal - safeNonMortgageDebt);
  const netScale = rawStartTotal > 0 ? netStartTotal / rawStartTotal : 0;

  const buckets: BucketBaseline[] = BUCKET_ORDER.map((meta) => {
    const rawBucketEuro =
      positiveSum > 0
        ? sums[meta.id]
        : (rawStartTotal * Math.max(0, planAlloc[meta.id] ?? 0)) / allocSum;
    const startEuro = rawBucketEuro * netScale;
    const weight =
      positiveSum > 0
        ? sums[meta.id] / positiveSum
        : Math.max(0, planAlloc[meta.id] ?? 0) / allocSum;
    const baseReturnPct =
      sums[meta.id] > 0 ? retWeighted[meta.id] / sums[meta.id] : meta.defaultReturn;
    return {
      id: meta.id,
      startEuro,
      weight,
      baseReturnPct,
      volatilityPct: meta.volatilityPct,
    };
  });

  const startTotal = netStartTotal;

  const blendedReturn = buckets.reduce((s, b) => s + b.weight * b.baseReturnPct, 0);

  // Overflow from capped Notgroschen goes into ETFs (or highest-weight non-notgroschen asset)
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

const toEffMonthlyRate = (nomAnnualPct: number, showReal: boolean, inflationPct: number): number => {
  const nom = nomAnnualPct / 100;
  const infl = showReal ? Math.max(0, inflationPct) / 100 : 0;
  const effAnnual = (1 + nom) / (1 + infl) - 1;
  return Math.pow(Math.max(0.05, 1 + effAnnual), 1 / 12) - 1;
};

interface RunScenarioParams {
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
  baseReturnOverrideDelta: number; // activeBaseReturn - blendedReturn
  scenarioDelta: number; // -2, 0, +2
}

const simulateSingleScenario = (
  params: RunScenarioParams
): {
  yearlyTotals: number[];
  yearlyContribs: number[];
  yearlyCashPct: number[];
  yearlyMonthlySave: number[];
  endBuckets: number[];
  endBucketContribs: number[];
} => {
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
    scenarioDelta,
  } = params;

  const esc = Math.max(0, savingsDynamicPct) / 100;
  const n = buckets.length;
  const bal = buckets.map((b) => b.startEuro);
  const contrib = buckets.map((b) => b.startEuro);
  const startTotal = bal.reduce((a, b) => a + b, 0);
  const blendedStartRate = buckets.reduce((s, b) => s + b.weight * b.baseReturnPct, 0);

  const isCashBucket = (id: PositiveWealthGroup) => id === 'notgroschen' || id === 'reserve';
  const startCashWeightPct =
    buckets.reduce((s, b) => (isCashBucket(b.id) ? s + b.weight : s), 0) * 100;

  const yearlyTotals: number[] = [startTotal];
  const yearlyContribs: number[] = [startTotal];
  const yearlyCashPct: number[] = [startCashWeightPct];
  const yearlyMonthlySave: number[] = [monthlySavings];

  const hasCap = capEmergencyFund && emergencyTargetEuro > 0;
  const notgIdx = buckets.findIndex((b) => b.id === 'notgroschen');
  const redirectIdx = Math.max(
    0,
    buckets.findIndex((b) => b.id === redirectTargetId)
  );

  // Precompute rates — Untergrenze 0 %, damit „Vorsichtig“ niemals über „Basis-Plan“ liegt!
  const baseScenarioNom = Math.max(0, blendedStartRate + baseReturnOverrideDelta);
  const totalScenarioNom =
    scenarioDelta < 0
      ? Math.min(baseScenarioNom, Math.max(0, baseScenarioNom + scenarioDelta))
      : Math.max(0, baseScenarioNom + scenarioDelta);
  const rebalFullMr = toEffMonthlyRate(totalScenarioNom, showReal, inflationPct);

  // For rebalanced + capEmergencyFund: Notgroschen stays capped, rest stays rebalanced
  const restSumW = buckets.reduce((s, b, i) => (i === notgIdx ? s : s + b.weight), 0);
  const restTargetWeights = buckets.map((b, i) =>
    i === notgIdx ? 0 : restSumW > 0 ? b.weight / restSumW : 0
  );
  const restBaseReturn = buckets.reduce(
    (s, b, i) => (i === notgIdx ? s : s + restTargetWeights[i] * b.baseReturnPct),
    0
  );
  const restBaseNom = Math.max(0, restBaseReturn + baseReturnOverrideDelta);
  const restScenarioNom =
    scenarioDelta < 0
      ? Math.min(restBaseNom, Math.max(0, restBaseNom + scenarioDelta))
      : Math.max(0, restBaseNom + scenarioDelta);
  const restMr = toEffMonthlyRate(restScenarioNom, showReal, inflationPct);
  const notgNom = Math.max(0, (notgIdx >= 0 ? buckets[notgIdx].baseReturnPct : 0));
  const notgMr = toEffMonthlyRate(notgNom, showReal, inflationPct);

  // For drifting: each bucket grows with its own nominal return shifted by override/scenario
  const driftMrs = buckets.map((b) => {
    const rawNom = b.baseReturnPct + baseReturnOverrideDelta + scenarioDelta;
    // Keep Notgroschen non-negative; allow reserve/risk assets to shift cleanly while floored at 0 %
    const effNom = b.id === 'notgroschen' ? Math.max(0, b.baseReturnPct) : Math.max(0, rawNom);
    return toEffMonthlyRate(effNom, showReal, inflationPct);
  });

  // For rebalanced + no cap, keep exact total value and allocate proportionally by start weight
  let rebalTotal = startTotal;
  let rebalContribTotal = startTotal;

  for (let y = 0; y < years; y += 1) {
    const curMonthly = monthlySavings * Math.pow(1 + esc, y);
    for (let m = 0; m < 12; m += 1) {
      if (growthModel === 'rebalanced' && !hasCap) {
        rebalTotal = Math.min(1e15, rebalTotal * (1 + rebalFullMr) + curMonthly);
        rebalContribTotal += curMonthly;
      } else if (growthModel === 'rebalanced' && hasCap && notgIdx >= 0 && restSumW > 0) {
        bal[notgIdx] = Math.min(1e15, bal[notgIdx] * (1 + notgMr));
        let restTotal = 0;
        for (let i = 0; i < n; i += 1) {
          if (i !== notgIdx) restTotal += bal[i];
        }
        restTotal = Math.min(1e15, restTotal * (1 + restMr));

        const rawNotgAdd = curMonthly * buckets[notgIdx].weight;
        const allowedNotg = Math.min(rawNotgAdd, Math.max(0, emergencyTargetEuro - bal[notgIdx]));
        const restAdd = curMonthly - allowedNotg;
        bal[notgIdx] += allowedNotg;
        contrib[notgIdx] += allowedNotg;
        restTotal += restAdd;

        for (let i = 0; i < n; i += 1) {
          if (i === notgIdx) continue;
          bal[i] = restTotal * restTargetWeights[i];
          contrib[i] += restAdd * restTargetWeights[i];
        }
      } else {
        // Drifting model (with or without Notgroschen cap)
        for (let i = 0; i < n; i += 1) {
          bal[i] = Math.min(1e15, bal[i] * (1 + driftMrs[i]));
        }
        let overflow = 0;
        if (hasCap && notgIdx >= 0) {
          const rawNotgAdd = curMonthly * buckets[notgIdx].weight;
          const allowedNotg = Math.min(rawNotgAdd, Math.max(0, emergencyTargetEuro - bal[notgIdx]));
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
      }
    }

    const curYearMonthly = monthlySavings * Math.pow(1 + esc, y);
    if (growthModel === 'rebalanced' && !hasCap) {
      yearlyTotals.push(rebalTotal);
      yearlyContribs.push(rebalContribTotal);
      yearlyCashPct.push(startCashWeightPct);
      yearlyMonthlySave.push(curYearMonthly);
    } else {
      const yrSum = bal.reduce((a, b) => a + b, 0);
      const yrCash = buckets.reduce(
        (s, b, i) => (isCashBucket(b.id) ? s + bal[i] : s),
        0
      );
      yearlyTotals.push(yrSum);
      yearlyContribs.push(contrib.reduce((a, b) => a + b, 0));
      yearlyCashPct.push(yrSum > 0 ? (yrCash / yrSum) * 100 : startCashWeightPct);
      yearlyMonthlySave.push(curYearMonthly);
    }
  }

  if (growthModel === 'rebalanced' && !hasCap) {
    return {
      yearlyTotals,
      yearlyContribs,
      yearlyCashPct,
      yearlyMonthlySave,
      endBuckets: buckets.map((b) => rebalTotal * b.weight),
      endBucketContribs: buckets.map((b) => b.startEuro + (rebalContribTotal - startTotal) * b.weight),
    };
  }
  return {
    yearlyTotals,
    yearlyContribs,
    yearlyCashPct,
    yearlyMonthlySave,
    endBuckets: bal,
    endBucketContribs: contrib,
  };
};

/** Exact month-level doubling check matching simulateSingleScenario (scenarioDelta = 0). */
const findDoubleWithSavingsMonths = (
  params: Omit<RunScenarioParams, 'scenarioDelta'>
): number | null => {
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
  } = params;

  const esc = Math.max(0, savingsDynamicPct) / 100;
  const n = buckets.length;
  const bal = buckets.map((b) => b.startEuro);
  const startTotal = bal.reduce((a, b) => a + b, 0);
  if (startTotal <= 0) return null;
  const goal = startTotal * 2;
  const blendedStartRate = buckets.reduce((s, b) => s + b.weight * b.baseReturnPct, 0);

  const hasCap = capEmergencyFund && emergencyTargetEuro > 0;
  const notgIdx = buckets.findIndex((b) => b.id === 'notgroschen');
  const redirectIdx = Math.max(
    0,
    buckets.findIndex((b) => b.id === redirectTargetId)
  );

  const rebalFullMr = toEffMonthlyRate(
    Math.max(0, blendedStartRate + baseReturnOverrideDelta),
    showReal,
    inflationPct
  );
  const restSumW = buckets.reduce((s, b, i) => (i === notgIdx ? s : s + b.weight), 0);
  const restTargetWeights = buckets.map((b, i) =>
    i === notgIdx ? 0 : restSumW > 0 ? b.weight / restSumW : 0
  );
  const restBaseReturn = buckets.reduce(
    (s, b, i) => (i === notgIdx ? s : s + restTargetWeights[i] * b.baseReturnPct),
    0
  );
  const restMr = toEffMonthlyRate(
    Math.max(0, restBaseReturn + baseReturnOverrideDelta),
    showReal,
    inflationPct
  );
  const notgNom = Math.max(0, notgIdx >= 0 ? buckets[notgIdx].baseReturnPct : 0);
  const notgMr = toEffMonthlyRate(notgNom, showReal, inflationPct);
  const driftMrs = buckets.map((b) => {
    const rawNom = b.baseReturnPct + baseReturnOverrideDelta;
    const effNom = b.id === 'notgroschen' ? Math.max(0, b.baseReturnPct) : Math.max(0, rawNom);
    return toEffMonthlyRate(effNom, showReal, inflationPct);
  });

  let rebalTotal = startTotal;
  for (let y = 0; y < years; y += 1) {
    const curMonthly = monthlySavings * Math.pow(1 + esc, y);
    for (let m = 0; m < 12; m += 1) {
      if (growthModel === 'rebalanced' && !hasCap) {
        rebalTotal = Math.min(1e15, rebalTotal * (1 + rebalFullMr) + curMonthly);
        if (rebalTotal >= goal) return y * 12 + m + 1;
      } else if (growthModel === 'rebalanced' && hasCap && notgIdx >= 0 && restSumW > 0) {
        bal[notgIdx] = Math.min(1e15, bal[notgIdx] * (1 + notgMr));
        let restTotal = 0;
        for (let i = 0; i < n; i += 1) {
          if (i !== notgIdx) restTotal += bal[i];
        }
        restTotal = Math.min(1e15, restTotal * (1 + restMr));
        const rawNotgAdd = curMonthly * buckets[notgIdx].weight;
        const allowedNotg = Math.min(rawNotgAdd, Math.max(0, emergencyTargetEuro - bal[notgIdx]));
        const restAdd = curMonthly - allowedNotg;
        bal[notgIdx] += allowedNotg;
        restTotal += restAdd;
        for (let i = 0; i < n; i += 1) {
          if (i === notgIdx) continue;
          bal[i] = restTotal * restTargetWeights[i];
        }
        if (bal.reduce((a, b) => a + b, 0) >= goal) return y * 12 + m + 1;
      } else {
        for (let i = 0; i < n; i += 1) {
          bal[i] = Math.min(1e15, bal[i] * (1 + driftMrs[i]));
        }
        let overflow = 0;
        if (hasCap && notgIdx >= 0) {
          const rawNotgAdd = curMonthly * buckets[notgIdx].weight;
          const allowedNotg = Math.min(rawNotgAdd, Math.max(0, emergencyTargetEuro - bal[notgIdx]));
          overflow = rawNotgAdd - allowedNotg;
          bal[notgIdx] += allowedNotg;
        }
        for (let i = 0; i < n; i += 1) {
          if (hasCap && i === notgIdx) continue;
          bal[i] += curMonthly * buckets[i].weight + (i === redirectIdx ? overflow : 0);
        }
        if (bal.reduce((a, b) => a + b, 0) >= goal) return y * 12 + m + 1;
      }
    }
  }
  return null;
};

/**
 * Zone-01-Sticky-Bar: Nur sichtbar, solange der Nutzer oberhalb des Chart-Containers
 * in den Eingabe-Reglern ist. Sobald der Chart den Viewport erreicht ODER der Nutzer
 * darunter scrollt (Zeit-Schieber, KPI-Karten, Entnahme, Footer), blendet sie sanft aus.
 */
const Zone01StickyResultBar: React.FC<{
  visibleInZoneId: string;
  hideAtOrBelowId: string;
  eyebrow: string;
  value: string;
  actionLabel: string;
  onAction: () => void;
}> = ({ visibleInZoneId, hideAtOrBelowId, eyebrow, value, actionLabel, onAction }) => {
  const ctx = useMobileZoneContext();
  const [showBar, setShowBar] = useState(false);

  const isHiddenByCtx = Boolean(
    ctx && (ctx.showAll || ctx.activeZoneId !== visibleInZoneId)
  );

  useEffect(() => {
    if (isHiddenByCtx || typeof window === 'undefined' || typeof document === 'undefined') {
      setShowBar(false);
      return;
    }

    const update = () => {
      if (window.innerWidth >= 1024) {
        setShowBar(false);
        return;
      }
      const target = document.getElementById(hideAtOrBelowId);
      if (!target) {
        setShowBar(false);
        return;
      }
      const rect = target.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setShowBar(false);
        return;
      }
      // Show ONLY while the chart card is still strictly below the sticky bar's top edge (~140px from bottom)
      const isStrictlyAboveChart = rect.top > window.innerHeight - 140;
      setShowBar(isStrictlyAboveChart);
    };

    update();
    const rafId = requestAnimationFrame(update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);

    let ro: ResizeObserver | null = null;
    const zoneEl = document.getElementById(visibleInZoneId);
    if (zoneEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      ro.observe(zoneEl);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      ro?.disconnect();
    };
  }, [isHiddenByCtx, ctx?.activeZoneId, hideAtOrBelowId, visibleInZoneId]);

  if (isHiddenByCtx) return null;

  return (
    <div
      aria-hidden={!showBar}
      style={{ bottom: 'calc(var(--yc-mobile-nav-h) + max(0.45rem, env(safe-area-inset-bottom)) + 10px)' }}
      className={`wb-no-print fixed left-2 right-2 z-30 lg:hidden print:hidden min-h-[48px] rounded-2xl border border-[#e0937a]/30 bg-[#1a1613]/95 backdrop-blur-md px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center justify-between gap-2 transition-all duration-200 ${
        showBar ? 'opacity-100 translate-y-0' : 'opacity-0 pointer-events-none translate-y-2'
      }`}
    >
      <div className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 leading-none truncate">
          {eyebrow}
        </span>
        <span className="mt-1 block text-[13.5px] font-semibold leading-tight tabular-nums truncate text-[#e0937a]">
          {value}
        </span>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/15 px-3 text-[12px] font-semibold text-[#efe7dd] hover:bg-[#e0937a]/25 active:bg-[#e0937a]/30 transition cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    </div>
  );
};

const runFullSimulation = (
  buckets: BucketBaseline[],
  redirectTargetId: PositiveWealthGroup,
  years: number,
  monthlySavings: number,
  savingsDynamicPct: number,
  growthModel: ProjGrowthModel,
  capEmergencyFund: boolean,
  emergencyTargetEuro: number,
  showReal: boolean,
  inflationPct: number,
  baseReturnOverrideDelta: number
): SimulationOutput => {
  const shared = {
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
  };

  const low = simulateSingleScenario({ ...shared, scenarioDelta: -2 });
  const mid = simulateSingleScenario({ ...shared, scenarioDelta: 0 });
  const high = simulateSingleScenario({ ...shared, scenarioDelta: 2 });

  const series: YearPoint[] = [];
  for (let y = 0; y <= years; y += 1) {
    series.push({
      year: y,
      low: low.yearlyTotals[y],
      mid: mid.yearlyTotals[y],
      high: high.yearlyTotals[y],
      contrib: mid.yearlyContribs[y],
      monthlySave: mid.yearlyMonthlySave[y],
      cashPct: mid.yearlyCashPct[y],
    });
  }

  const endMid = mid.yearlyTotals[years];
  const endLow = low.yearlyTotals[years];
  const endHigh = high.yearlyTotals[years];
  const endContrib = mid.yearlyContribs[years];

  const endBuckets: BucketEndResult[] = buckets.map((b, i) => {
    const endEuro = mid.endBuckets[i];
    const contribEuro = mid.endBucketContribs[i];
    return {
      id: b.id,
      startEuro: b.startEuro,
      startPct: b.weight * 100,
      endEuro,
      endPct: endMid > 0 ? (endEuro / endMid) * 100 : 0,
      contribEuro,
      gainEuro: endEuro - contribEuro,
    };
  });

  return {
    series,
    endBuckets,
    endLow,
    endMid,
    endHigh,
    endContrib,
    endGain: endMid - endContrib,
  };
};

type CheckTone = 'ok' | 'work' | 'warn';
type ProjCheckId = 'zielkurs' | 'luecke' | 'notgroschen' | 'modell' | 'kaufkraft';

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

export const ProjektionTab: React.FC<ProjektionTabProps> = ({
  age,
  targetAge,
  monthlySavings,
  targetCapital,
  emergencyTargetEuro,
  wealthItems,
  planAlloc,
  grossAssets,
  exactFundamentReturn,
  totalDebtsEuro = 0,
  nonMortgageDebtsEuro = 0,
  immobilieEuro = 0,
  netWorthEuro,
  horizonYears,
  onChangeHorizonYears,
  returnOverride,
  onChangeReturnOverride,
  savingsDynamicPct,
  onChangeSavingsDynamicPct,
  growthModel,
  onChangeGrowthModel,
  capEmergencyFund,
  onChangeCapEmergencyFund,
  showReal,
  onChangeShowReal,
  inflationPct,
  onChangeInflationPct,
  selectedYear,
  onChangeSelectedYear,
  onApplyMonthlySavings,
  onNavigateTab,
  renderLockedSection,
  ownerName,
}) => {
  const [openCheckId, setOpenCheckId] = useState<ProjCheckId | null>(null);
  const [undoMonthlySavings, setUndoMonthlySavings] = useState<number | null>(null);
  const [coastTargetAgeState, setCoastTargetAgeState] = useState<number>(67);
  const [showYearlyTable, setShowYearlyTable] = useState<boolean>(false);
  const [mainChartMode, setMainChartMode] = useState<'scenarios' | 'stack'>('scenarios');
  const [showAdvancedControlsMobile, setShowAdvancedControlsMobile] = useState<boolean>(false);
  const [showWithdrawalMobile, setShowWithdrawalMobile] = useState<boolean>(false);
  const [openRoadmapKey, setOpenRoadmapKey] = useState<string | null>(null);
  const [mcRiskProfile, setMcRiskProfile] = useState<McRiskProfile>('mix');

  const currentYear = new Date().getFullYear();
  const safeHorizon = clamp(Math.round(horizonYears || Math.max(1, targetAge - age)), 1, 60);
  const safeInflation = clamp(Number.isFinite(inflationPct) ? inflationPct : 2.0, 0, 6);
  const safeDynamic = clamp(Number.isFinite(savingsDynamicPct) ? savingsDynamicPct : 0, 0, 5);

  const { buckets, startTotal, blendedReturn, redirectTargetId } = useMemo(
    () => buildBucketBaselines(wealthItems, planAlloc, grossAssets, nonMortgageDebtsEuro),
    [wealthItems, planAlloc, grossAssets, nonMortgageDebtsEuro]
  );

  // Synced exact Fundament return (e.g. 5.575 % displayed as 5,58 %) so Lebensplan & Projektion agree to the euro
  const fundamentReturnExact = exactFundamentReturn > 0 ? exactFundamentReturn : blendedReturn;
  const activeBaseReturn =
    returnOverride !== null ? clamp(returnOverride, 0, 999) : fundamentReturnExact;
  const baseReturnOverrideDelta = activeBaseReturn - blendedReturn;

  // Main simulation using current toggles
  const sim = useMemo(
    () =>
      runFullSimulation(
        buckets,
        redirectTargetId,
        safeHorizon,
        monthlySavings,
        safeDynamic,
        growthModel,
        capEmergencyFund,
        emergencyTargetEuro,
        showReal,
        safeInflation,
        baseReturnOverrideDelta
      ),
    [
      buckets,
      redirectTargetId,
      safeHorizon,
      monthlySavings,
      safeDynamic,
      growthModel,
      capEmergencyFund,
      emergencyTargetEuro,
      showReal,
      safeInflation,
      baseReturnOverrideDelta,
    ]
  );

  // Counterpart simulation (opposite growthModel) for honest drift comparison banner
  const altModelSim = useMemo(
    () =>
      runFullSimulation(
        buckets,
        redirectTargetId,
        safeHorizon,
        monthlySavings,
        safeDynamic,
        growthModel === 'rebalanced' ? 'drifting' : 'rebalanced',
        capEmergencyFund,
        emergencyTargetEuro,
        showReal,
        safeInflation,
        baseReturnOverrideDelta
      ),
    [
      buckets,
      redirectTargetId,
      safeHorizon,
      monthlySavings,
      safeDynamic,
      growthModel,
      capEmergencyFund,
      emergencyTargetEuro,
      showReal,
      safeInflation,
      baseReturnOverrideDelta,
    ]
  );

  // Counterpart simulation for Notgroschen cap effect (always computed so toggle & check show exact delta)
  const capOnSim = useMemo(
    () =>
      capEmergencyFund
        ? sim
        : runFullSimulation(
            buckets,
            redirectTargetId,
            safeHorizon,
            monthlySavings,
            safeDynamic,
            growthModel,
            true,
            emergencyTargetEuro,
            showReal,
            safeInflation,
            baseReturnOverrideDelta
          ),
    [
      capEmergencyFund,
      sim,
      buckets,
      redirectTargetId,
      safeHorizon,
      monthlySavings,
      safeDynamic,
      growthModel,
      emergencyTargetEuro,
      showReal,
      safeInflation,
      baseReturnOverrideDelta,
    ]
  );

  const capOffSim = useMemo(
    () =>
      !capEmergencyFund
        ? sim
        : runFullSimulation(
            buckets,
            redirectTargetId,
            safeHorizon,
            monthlySavings,
            safeDynamic,
            growthModel,
            false,
            emergencyTargetEuro,
            showReal,
            safeInflation,
            baseReturnOverrideDelta
          ),
    [
      capEmergencyFund,
      sim,
      buckets,
      redirectTargetId,
      safeHorizon,
      monthlySavings,
      safeDynamic,
      growthModel,
      emergencyTargetEuro,
      showReal,
      safeInflation,
      baseReturnOverrideDelta,
    ]
  );

  const capBoostEuro = Math.max(0, capOnSim.endMid - capOffSim.endMid);
  const driftDiffEuro =
    growthModel === 'rebalanced' ? altModelSim.endMid - sim.endMid : sim.endMid - altModelSim.endMid;
  const uncappedNotgroschenEnd =
    capOffSim.endBuckets.find((b) => b.id === 'notgroschen')?.endEuro ?? 0;

  // Extended 60-year simulation to find exact target hit year
  const extSim = useMemo(
    () =>
      simulateSingleScenario({
        buckets,
        redirectTargetId,
        years: 60,
        monthlySavings,
        savingsDynamicPct: safeDynamic,
        growthModel,
        capEmergencyFund,
        emergencyTargetEuro,
        showReal,
        inflationPct: safeInflation,
        baseReturnOverrideDelta,
        scenarioDelta: 0,
      }),
    [
      buckets,
      redirectTargetId,
      monthlySavings,
      safeDynamic,
      growthModel,
      capEmergencyFund,
      emergencyTargetEuro,
      showReal,
      safeInflation,
      baseReturnOverrideDelta,
    ]
  );

  const extendedTargetHitYear = useMemo(() => {
    const idx = extSim.yearlyTotals.findIndex((v) => v >= targetCapital);
    return idx >= 0 ? idx : null;
  }, [extSim.yearlyTotals, targetCapital]);

  const targetReachedInHorizon = sim.endMid >= targetCapital;

  // Required annual return delta via bisection on the EXACT current model
  const requiredReturnInfo = useMemo(() => {
    if (startTotal >= targetCapital) {
      return { ratePct: 0, alreadyFunded: true, gapPct: 0 };
    }
    const evalDelta = (delta: number) =>
      simulateSingleScenario({
        buckets,
        redirectTargetId,
        years: safeHorizon,
        monthlySavings,
        savingsDynamicPct: safeDynamic,
        growthModel,
        capEmergencyFund,
        emergencyTargetEuro,
        showReal,
        inflationPct: safeInflation,
        baseReturnOverrideDelta: delta,
        scenarioDelta: 0,
      }).yearlyTotals[safeHorizon];

    if (evalDelta(-blendedReturn) >= targetCapital) {
      return { ratePct: 0, alreadyFunded: true, gapPct: activeBaseReturn };
    }
    let lo = -blendedReturn;
    let hi = 24;
    if (evalDelta(hi) < targetCapital) {
      return { ratePct: null as number | null, alreadyFunded: false, gapPct: null as number | null };
    }
    for (let i = 0; i < 42; i += 1) {
      const mid = (lo + hi) / 2;
      if (evalDelta(mid) >= targetCapital) hi = mid;
      else lo = mid;
    }
    const reqRate = Math.max(0, blendedReturn + hi);
    return {
      ratePct: reqRate,
      alreadyFunded: false,
      gapPct: activeBaseReturn - reqRate,
    };
  }, [
    startTotal,
    targetCapital,
    buckets,
    redirectTargetId,
    safeHorizon,
    monthlySavings,
    safeDynamic,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    safeInflation,
    blendedReturn,
    activeBaseReturn,
  ]);

  // Extra monthly savings lever via bisection when target not met
  const extraMonthlyNeeded = useMemo(() => {
    if (targetReachedInHorizon) return 0;
    let lo = 0;
    let hi = Math.max(2000, monthlySavings * 8 + 1000);
    const evalSave = (extra: number) =>
      simulateSingleScenario({
        buckets,
        redirectTargetId,
        years: safeHorizon,
        monthlySavings: monthlySavings + extra,
        savingsDynamicPct: safeDynamic,
        growthModel,
        capEmergencyFund,
        emergencyTargetEuro,
        showReal,
        inflationPct: safeInflation,
        baseReturnOverrideDelta,
        scenarioDelta: 0,
      }).yearlyTotals[safeHorizon];
    if (evalSave(hi) < targetCapital) return null;
    for (let i = 0; i < 32; i += 1) {
      const mid = (lo + hi) / 2;
      if (evalSave(mid) >= targetCapital) hi = mid;
      else lo = mid;
    }
    return Math.ceil(hi / 5) * 5;
  }, [
    targetReachedInHorizon,
    monthlySavings,
    buckets,
    redirectTargetId,
    safeHorizon,
    safeDynamic,
    growthModel,
    capEmergencyFund,
    emergencyTargetEuro,
    showReal,
    safeInflation,
    baseReturnOverrideDelta,
    targetCapital,
  ]);

  // Honest doubling metrics
  const effectiveAnnualPlanPct = showReal
    ? ((1 + activeBaseReturn / 100) / (1 + safeInflation / 100) - 1) * 100
    : activeBaseReturn;
  const rule72Years =
    effectiveAnnualPlanPct > 0.2 ? 72 / effectiveAnnualPlanPct : null;
  const doubleWithSavingsMonths = useMemo(
    () =>
      findDoubleWithSavingsMonths({
        buckets,
        redirectTargetId,
        years: safeHorizon,
        monthlySavings,
        savingsDynamicPct: safeDynamic,
        growthModel,
        capEmergencyFund,
        emergencyTargetEuro,
        showReal,
        inflationPct: safeInflation,
        baseReturnOverrideDelta,
      }),
    [
      buckets,
      redirectTargetId,
      safeHorizon,
      monthlySavings,
      safeDynamic,
      growthModel,
      capEmergencyFund,
      emergencyTargetEuro,
      showReal,
      safeInflation,
      baseReturnOverrideDelta,
    ]
  );
  const doubleWithSavingsExactLabel =
    startTotal <= 0
      ? '–'
      : doubleWithSavingsMonths !== null
        ? `ca.\u00a0${(doubleWithSavingsMonths / 12).toFixed(1).replace('.', ',')}\u00a0J.\u00a0(J${Math.ceil(doubleWithSavingsMonths / 12)})`
        : `>\u00a0J${safeHorizon}`;
  const notgWeightPct = Math.round(
    (buckets.find((b) => b.id === 'notgroschen')?.weight ?? 0) * 100
  );

  // Balance shares & withdrawal orientation
  const contribSharePct =
    sim.endMid > 0 ? clamp((sim.endContrib / sim.endMid) * 100, 0, 100) : 0;
  const gainSharePct = Math.max(0, 100 - contribSharePct);
  const withdrawal35Monthly = (sim.endMid * 0.035) / 12;
  const withdrawal40Monthly = (sim.endMid * 0.04) / 12;
  const inflationDeflator = Math.pow(1 + safeInflation / 100, safeHorizon);
  const withdrawal35Real = withdrawal35Monthly / inflationDeflator;
  const withdrawal40Real = withdrawal40Monthly / inflationDeflator;

  // Default time scrubber ALWAYS starts at end year (J{H})
  const activeScrubYear =
    selectedYear !== null ? clamp(Math.round(selectedYear), 0, safeHorizon) : safeHorizon;
  const activeScrubPoint = sim.series[activeScrubYear] ?? sim.series[sim.series.length - 1];
  const activeScrubGain = activeScrubPoint.mid - activeScrubPoint.contrib;

  // Chart geometry
  const projW = 680;
  const projH = 290;
  const projPadL = 62;
  const projPadR = 24;
  const projPadT = 22;
  const projPadB = 46;
  const projPlotW = projW - projPadL - projPadR;
  const projPlotH = projH - projPadT - projPadB;

  const niceProjAxis = useMemo(() => {
    let maxV = Math.max(1000, targetCapital * 1.06);
    for (const p of sim.series) {
      if (p.high > maxV) maxV = p.high;
    }
    return getNiceYAxis(maxV);
  }, [sim.series, targetCapital]);

  const toProjX = (y: number) => projPadL + (y / Math.max(1, safeHorizon)) * projPlotW;
  const toProjY = (v: number) =>
    projPadT + projPlotH - clamp(v / niceProjAxis.max, 0, 1) * projPlotH;

  const buildPath = (getter: (p: YearPoint) => number) =>
    sim.series
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toProjX(p.year).toFixed(1)} ${toProjY(getter(p)).toFixed(1)}`
      )
      .join(' ');

  const corridorPath =
    sim.series.length === 0
      ? ''
      : `${sim.series
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toProjX(p.year).toFixed(1)} ${toProjY(p.high).toFixed(1)}`
          )
          .join(' ')} ${[...sim.series]
          .reverse()
          .map((p) => `L ${toProjX(p.year).toFixed(1)} ${toProjY(p.low).toFixed(1)}`)
          .join(' ')} Z`;

  const targetHitInHorizon =
    sim.series.find((p) => p.mid >= targetCapital)?.year ?? null;

  // Stacked Kapitalaufbau area paths (PLAN path: own contributions vs compound gain)
  const buildContribAreaPath =
    sim.series.length === 0
      ? ''
      : `${sim.series
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toProjX(p.year).toFixed(1)} ${toProjY(p.contrib).toFixed(1)}`
          )
          .join(' ')} L ${toProjX(safeHorizon).toFixed(1)} ${toProjY(0).toFixed(1)} L ${toProjX(0).toFixed(1)} ${toProjY(0).toFixed(1)} Z`;

  const buildGainAreaPath =
    sim.series.length === 0
      ? ''
      : `${sim.series
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toProjX(p.year).toFixed(1)} ${toProjY(Math.max(p.contrib, p.mid)).toFixed(1)}`
          )
          .join(' ')} ${[...sim.series]
          .reverse()
          .map((p) => `L ${toProjX(p.year).toFixed(1)} ${toProjY(p.contrib).toFixed(1)}`)
          .join(' ')} Z`;

  const gainOvertakesContribYear =
    sim.series.find((p) => p.year > 0 && p.mid - p.contrib >= p.contrib)?.year ?? null;

  // Start vs End Cash / Invested mix for structure bar in WOHER DER WERT KOMMT
  const isCashId = (id: PositiveWealthGroup) => id === 'notgroschen' || id === 'reserve';
  const startCashPct = Math.round(
    clamp(
      buckets.reduce((s, b) => (isCashId(b.id) ? s + b.weight : s), 0) * 100,
      0,
      100
    )
  );
  const startInvPct = Math.max(0, 100 - startCashPct);
  const endCashPct = Math.round(
    clamp(
      sim.endBuckets.reduce((s, b) => (isCashId(b.id) ? s + b.endPct : s), 0),
      0,
      100
    )
  );
  const endInvPct = Math.max(0, 100 - endCashPct);

  // 5–6 evenly spaced X-axis ticks (Desktop sm+) + 4 clear ticks (Mobile < sm)
  const xTicks = useMemo(() => {
    const steps = safeHorizon >= 15 ? 5 : Math.min(5, Math.max(3, safeHorizon));
    const arr: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const yr = Math.round((safeHorizon * i) / steps);
      if (arr[arr.length - 1] !== yr) arr.push(yr);
    }
    return arr;
  }, [safeHorizon]);
  const xTicksMobile = useMemo(() => {
    const steps = Math.min(3, Math.max(1, safeHorizon));
    const arr: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const yr = Math.round((safeHorizon * i) / steps);
      if (arr[arr.length - 1] !== yr) arr.push(yr);
    }
    return arr;
  }, [safeHorizon]);

  // Live volatility & share context for MonteCarloCard (MSCI World EUR 1969–Nov. 2026 orientation)
  const { portfolioVolPct, mixGrowthSharePct, mixCryptoSharePct } = useMemo(() => {
    const rawVar = buckets.reduce((s, b) => s + b.weight * b.weight * b.volatilityPct * b.volatilityPct, 0);
    const growthBuckets = buckets.filter((b) => b.id !== 'notgroschen' && b.id !== 'reserve');
    const growthShare = growthBuckets.reduce((s, b) => s + b.weight, 0) * 100;
    const cryptoShare = (buckets.find((b) => b.id === 'krypto')?.weight ?? 0) * 100;
    const growthWeightedVol = growthBuckets.reduce((s, b) => s + b.weight * b.volatilityPct, 0);
    const estimated = Math.max(Math.sqrt(rawVar), growthWeightedVol * 0.85);
    return {
      portfolioVolPct: clamp(estimated, 1, 28),
      mixGrowthSharePct: growthShare,
      mixCryptoSharePct: cryptoShare,
    };
  }, [buckets]);
  const activeMcVolPct =
    mcRiskProfile === 'balanced'
      ? 10.0
      : mcRiskProfile === 'offensive'
        ? 15.0
        : clamp(portfolioVolPct, 2, 28);

  // Coast FIRE target age options (unique sorted: planEndAge, 60, 67; all > age)
  const planEndAge = age + safeHorizon;
  const coastAgeOptions = useMemo(() => {
    const raw = [planEndAge, 60, 67].filter((a) => a > age);
    return Array.from(new Set(raw)).sort((a, b) => a - b);
  }, [planEndAge, age]);
  const coastTargetAge = coastAgeOptions.includes(coastTargetAgeState)
    ? coastTargetAgeState
    : coastAgeOptions[coastAgeOptions.length - 1] ?? Math.max(age + 1, 67);
  const coastYearsRemaining = Math.max(1, coastTargetAge - age);

  const coastInfo = useMemo(() => {
    const r = effectiveAnnualPlanPct / 100;
    const todayAmount =
      r <= -0.5 ? targetCapital : targetCapital / Math.pow(1 + r, coastYearsRemaining);
    if (startTotal >= todayAmount) {
      return {
        todayAmount,
        crossAmount: todayAmount,
        hitYear: 0 as number | null,
        reached: true,
      };
    }
    if (r > 0) {
      for (let y = 1; y <= Math.min(60, coastYearsRemaining); y += 1) {
        const neededAtY = targetCapital / Math.pow(1 + r, Math.max(0, coastYearsRemaining - y));
        if (extSim.yearlyTotals[y] >= neededAtY) {
          return {
            todayAmount,
            crossAmount: neededAtY,
            hitYear: y,
            reached: false,
          };
        }
      }
    }
    return {
      todayAmount,
      crossAmount: todayAmount,
      hitYear: null as number | null,
      reached: false,
    };
  }, [effectiveAnnualPlanPct, coastYearsRemaining, targetCapital, startTotal, extSim.yearlyTotals]);

  // Meilenstein-Roadmap 2.0 (6 chronologisch sortierte Karten mit Kontext & ohne Text-Dopplung)
  const { roadmapMilestones, firstHalfYears, secondHalfYears, accelerationYears } = useMemo(() => {
    const halfway = Math.round(targetCapital / 2);
    const findYear = (amt: number): number | null => {
      const idx = extSim.yearlyTotals.findIndex((v) => v >= amt);
      return idx >= 0 ? idx : null;
    };
    const findCrossover = (): number | null => {
      const esc = safeDynamic / 100;
      for (let y = 1; y <= 60; y += 1) {
        const annualContrib = monthlySavings * Math.pow(1 + esc, y - 1) * 12;
        const gainThisYr = extSim.yearlyTotals[y] - extSim.yearlyTotals[y - 1] - annualContrib;
        if (annualContrib > 0 && gainThisYr >= annualContrib) return y;
      }
      return null;
    };

    const crossYear = findCrossover();
    const halfYear = findYear(halfway);
    const goalYear = findYear(targetCapital);
    const progressOf = (amt: number) =>
      amt > 0 ? clamp((startTotal / amt) * 100, 0, 100) : 100;

    const effR = Math.max(0, effectiveAnnualPlanPct) / 100;
    const annualSave = Math.max(0, monthlySavings * 12);
    const yield50k = 50000 * effR;
    const yield100k = 100000 * effR;
    const yield100kPctOfSave = annualSave > 0 ? Math.round((yield100k / annualSave) * 100) : 0;
    const goalW35 = (targetCapital * 0.035) / 12;
    const goalW40 = (targetCapital * 0.04) / 12;

    const defs: {
      key: string;
      title: string;
      amountLabel: string;
      remainingLabel: string | null;
      contextLine: string;
      tooltipTitle: string;
      tooltipText: string;
      progressPct: number;
      years: number | null;
      isCoast?: boolean;
    }[] = [
      {
        key: 'm50k',
        title: 'Erster Puffer',
        amountLabel: '50.000 €',
        remainingLabel: startTotal >= 50000 ? null : `noch ${formatEuro(50000 - startTotal)} offen`,
        contextLine: `ca. ${formatEuro(yield50k)}/J. Ertrag bei ${formatPercent(effectiveAnnualPlanPct, 2, 2)}`,
        tooltipTitle: 'Warum 50.000 € zählen',
        tooltipText: `Bei 50.000 € arbeitet dein Kapital schon spürbar mit: Rund ${formatEuro(yield50k)} pro Jahr (${formatPercent(effectiveAnnualPlanPct, 2, 2)}) entstehen rein rechnerisch ohne eigenes Zutun.`,
        progressPct: progressOf(50000),
        years: findYear(50000),
      },
      {
        key: 'm100k',
        title: 'Erster Zinseszins-Kick',
        amountLabel: '100.000 €',
        remainingLabel: startTotal >= 100000 ? null : `noch ${formatEuro(100000 - startTotal)} offen`,
        contextLine:
          annualSave > 0
            ? `ca. ${formatEuro(yield100k)}/J. Ertrag (${yield100kPctOfSave} % deiner Jahres-Sparrate)`
            : `ca. ${formatEuro(yield100k)}/J. Ertrag`,
        tooltipTitle: 'Warum sind 100.000 € besonders?',
        tooltipText: `Bei ${formatPercent(effectiveAnnualPlanPct, 2, 2)} bringen 100.000 € schon ca. ${formatEuro(yield100k)}/Jahr – ab hier übernimmt der Zinseszins spürbar Tempo neben deiner Sparrate.`,
        progressPct: progressOf(100000),
        years: findYear(100000),
      },
      {
        key: 'cross',
        title: 'Crossover-Punkt',
        amountLabel: 'Ertrag > Sparrate (jährlich)',
        remainingLabel: crossYear === 0 ? null : 'Dein Depot wächst jährlich stärker als du einzahlst',
        contextLine:
          annualSave > 0
            ? `Schwelle: ca. ${formatEuro(annualSave / Math.max(0.005, effR))} Depot bei ${formatPercent(effectiveAnnualPlanPct, 2, 2)}`
            : 'Ohne Sparrate sofort erreicht',
        tooltipTitle: 'Was ist der Crossover-Punkt?',
        tooltipText: 'Ab diesem Jahr wirft dein Depot im Schnitt mehr Ertrag ab, als du selbst neu einzahlst – ein riesiger psychologischer Wendepunkt auf dem Weg zur Freiheit.',
        progressPct:
          crossYear === 0
            ? 100
            : crossYear !== null && annualSave > 0
              ? clamp(((startTotal * effR) / annualSave) * 100, 0, 99)
              : 0,
        years: crossYear,
      },
      {
        key: 'coast',
        title: 'Coast FIRE',
        amountLabel: `ca. ${formatEuro(coastInfo.crossAmount)}`,
        remainingLabel: coastInfo.reached
          ? `Puffer heute: +${formatEuro(startTotal - coastInfo.todayAmount)}`
          : `Heute (Alter ${age}) bräuchtest du ${formatEuro(coastInfo.todayAmount)}`,
        contextLine:
          coastInfo.hitYear !== null && coastInfo.hitYear > 0
            ? `mit Sparplan erreicht ab Alter ${age + coastInfo.hitYear} (Ziel: Alter ${coastTargetAge})`
            : coastInfo.reached
              ? `Ab heute 0 €/Mt. bis Alter ${coastTargetAge} möglich`
              : `vor Alter ${coastTargetAge} mit aktuellem Plan nicht erreicht`,
        tooltipTitle: 'Warum weicht die Zahl von heute ab?',
        tooltipText: `Heute (Alter ${age}) bräuchtest du ${formatEuro(coastInfo.todayAmount)}, weil dein Geld noch ${coastYearsRemaining} J. bis Alter ${coastTargetAge} Zeit hätte. Jedes Jahr später bleiben weniger Zinseszins-Jahre – daher steigt der nötige Betrag beim Erreichen auf ca. ${formatEuro(coastInfo.crossAmount)}.`,
        progressPct: progressOf(coastInfo.todayAmount),
        years: coastInfo.hitYear,
        isCoast: true,
      },
      {
        key: 'half',
        title: 'Halbzeit',
        amountLabel: formatEuro(halfway),
        remainingLabel: startTotal >= halfway ? null : `noch ${formatEuro(halfway - startTotal)} offen`,
        contextLine: 'ab hier übernimmt der Zinseszins immer stärker',
        tooltipTitle: 'Die magische Hälfte',
        tooltipText: 'Die erste Hälfte deines Ziels braucht fast immer deutlich länger als die zweite – weil das Kapital für die zweite Hälfte schon komplett mitarbeitet.',
        progressPct: progressOf(halfway),
        years: halfYear,
      },
      {
        key: 'goal',
        title: 'Zielkapital',
        amountLabel: formatEuro(targetCapital),
        remainingLabel:
          startTotal >= targetCapital ? null : `noch ${formatEuro(targetCapital - startTotal)} offen`,
        contextLine: `ca. ${formatEuro(goalW35)}–${formatEuro(goalW40)}/Mt. (3,5–4 % Faustregel · ${showReal ? 'real' : 'nominal'} · vor Steuern)`,
        tooltipTitle: 'Zielkapital vor Steuern',
        tooltipText: 'Dein Zielwert aus dem Fundament. Nach der 3,5–4-%-Faustregel entspräche das grob der gezeigten monatlichen Entnahme vor Steuern und ohne gesetzliche Rente.',
        progressPct: progressOf(targetCapital),
        years: goalYear,
      },
    ];

    const sorted = defs
      .map((d) => ({
        ...d,
        reached: d.years === 0,
        calendarYear: d.years === null ? null : currentYear + d.years,
        hitAge: d.years === null ? null : age + d.years,
      }))
      .sort((a, b) => {
        if (a.years === null && b.years === null) return 0;
        if (a.years === null) return 1;
        if (b.years === null) return -1;
        if (a.years !== b.years) return a.years - b.years;
        return a.progressPct > b.progressPct ? -1 : 1;
      });

    const firstUnreachedIdx = sorted.findIndex((m) => !m.reached && m.years !== null);

    const fHalf = halfYear;
    const sHalf = halfYear !== null && goalYear !== null ? Math.max(0, goalYear - halfYear) : null;
    const accel = fHalf !== null && sHalf !== null ? Math.max(0, fHalf - sHalf) : null;

    return {
      roadmapMilestones: sorted.map((m, i) => ({
        ...m,
        stepNo: String(i + 1).padStart(2, '0'),
        isNext: i === firstUnreachedIdx,
      })),
      firstHalfYears: fHalf,
      secondHalfYears: sHalf,
      accelerationYears: accel,
    };
  }, [
    extSim.yearlyTotals,
    targetCapital,
    safeDynamic,
    monthlySavings,
    startTotal,
    effectiveAnnualPlanPct,
    coastInfo,
    coastTargetAge,
    currentYear,
    age,
  ]);

  const [isExportingXlsx, setIsExportingXlsx] = useState<boolean>(false);

  const handleExportXlsx = async () => {
    if (isExportingXlsx) return;
    setIsExportingXlsx(true);
    try {
      const xlsxRows = sim.series.slice(1).map((pt) => {
        const prevContrib = sim.series[pt.year - 1]?.contrib ?? startTotal;
        const cashPct = clamp(pt.cashPct, 0, 100);
        const invPct = Math.max(0, 100 - cashPct);
        return {
          year: pt.year,
          calendarYear: currentYear + pt.year,
          age: age + pt.year,
          monthlySaveEuro: pt.monthlySave,
          annualContributionEuro: Math.max(0, pt.contrib - prevContrib),
          cumulativeContribEuro: pt.contrib,
          lowEuro: pt.low,
          planEuro: pt.mid,
          highEuro: pt.high,
          investedSharePct: invPct,
        };
      });
      await exportProjektionXlsx({
        ownerName,
        horizonYears: safeHorizon,
        startCapitalEuro: startTotal,
        targetCapitalEuro: targetCapital,
        baseReturnPct: activeBaseReturn,
        inflationPct: safeInflation,
        isRealView: showReal,
        growthModelLabel:
          growthModel === 'rebalanced'
            ? 'Jährliches Rebalancing'
            : 'Natürliches Wachstum (Drift)',
        rows: xlsxRows,
      });
    } catch (err) {
      console.error('[Excel-Export] Projektion fehlgeschlagen:', err);
    } finally {
      setIsExportingXlsx(false);
    }
  };

  const handleExportCsv = () => {
    const numDE = (v: number, digits = 0) =>
      v.toFixed(digits).replace('.', ',');
    const header = [
      'Jahr',
      'Kalenderjahr',
      'Alter',
      'Sparrate_Monat_EUR',
      'Eingezahlt_kum_EUR',
      'Vorsichtig_EUR',
      'Plan_EUR',
      'Optimistisch_EUR',
      'Cash_Anteil_Pct',
      'Investiert_Anteil_Pct',
    ].join(';');
    const rows = sim.series.slice(1).map((pt) => {
      const cashPct = clamp(pt.cashPct, 0, 100);
      const invPct = Math.max(0, 100 - cashPct);
      return [
        `J${pt.year}`,
        String(currentYear + pt.year),
        String(age + pt.year),
        numDE(pt.monthlySave, 0),
        numDE(pt.contrib, 0),
        numDE(pt.low, 0),
        numDE(pt.mid, 0),
        numDE(pt.high, 0),
        numDE(cashPct, 1),
        numDE(invPct, 1),
      ].join(';');
    });
    const csv = `\uFEFF${header}\r\n${rows.join('\r\n')}`;
    const blob = createCsvBlob(csv);
    triggerBlobDownload(
      blob,
      `${buildExportFileBaseName('Projektion', ownerName)}.csv`
    );
  };

  // Asset bar chart max & exact euro-rounded distribution (absorbs ±2 € rounding on largest asset)
  const maxBucketEnd = Math.max(1, ...sim.endBuckets.map((b) => b.endEuro));
  const sumBucketEnds = sim.endBuckets.reduce((s, b) => s + b.endEuro, 0);
  const roundedPlanTotal = Math.round(sumBucketEnds);
  const displayEndBuckets = useMemo(() => {
    const rawRounded = sim.endBuckets.map((b) => Math.round(b.endEuro));
    const roundedSum = rawRounded.reduce((s, v) => s + v, 0);
    const residual = roundedPlanTotal - roundedSum;
    let largestIdx = 0;
    for (let i = 1; i < sim.endBuckets.length; i += 1) {
      if (sim.endBuckets[i].endEuro > sim.endBuckets[largestIdx].endEuro) largestIdx = i;
    }
    return sim.endBuckets.map((b, i) => {
      const displayEndEuro = rawRounded[i] + (i === largestIdx ? residual : 0);
      const displayGainEuro = displayEndEuro - Math.round(b.contribEuro);
      return { ...b, displayEndEuro, displayGainEuro };
    });
  }, [sim.endBuckets, roundedPlanTotal]);

  // 5 Live Traffic-Light Checks for Projektion-Check
  const checkItems: {
    id: ProjCheckId;
    title: string;
    tone: CheckTone;
    metric: string;
    detail: React.ReactNode;
  }[] = [
    {
      id: 'zielkurs',
      title: 'Ziel-Kurs',
      tone: targetReachedInHorizon
        ? 'ok'
        : extendedTargetHitYear !== null && extendedTargetHitYear <= safeHorizon + 5
          ? 'work'
          : 'warn',
      metric: targetReachedInHorizon
        ? `Erreicht in J${targetHitInHorizon ?? safeHorizon}`
        : extendedTargetHitYear !== null
          ? `${extendedTargetHitYear - safeHorizon} J. über Horizont`
          : 'Über 60 J. entfernt',
      detail: (
        <div className="space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <p>
            Aktueller Plan-Endwert nach <strong>{safeHorizon} J.</strong>:{' '}
            <strong className="tabular-nums text-[#efe7dd]">{formatEuro(sim.endMid)}</strong>{' '}
            vs. Ziel <strong className="tabular-nums text-[#efe7dd]">{formatEuro(targetCapital)}</strong>.
          </p>
          {!targetReachedInHorizon && extendedTargetHitYear !== null ? (
            <p className="text-[#efe7dd]/65">
              Mit unveränderten Parametern fällt dein Ziel in{' '}
              <strong className="text-[#e0937a] tabular-nums">
                Jahr {extendedTargetHitYear} ({currentYear + extendedTargetHitYear} · Alter{' '}
                {age + extendedTargetHitYear})
              </strong>
              . Tipp: Prüfe in Zone 02 · Ziel-Rechner die 3 Hebel.
            </p>
          ) : targetReachedInHorizon ? (
            <p className={STATUS_POSITIVE.text}>
              Tipp: Du bist auf Kurs – prüfe in Zone 03 · Monte Carlo &amp; Roadmap auch schwächere Marktphasen.
            </p>
          ) : null}
        </div>
      ),
    },
    {
      id: 'luecke',
      title: 'Rendite-Lücke',
      tone:
        requiredReturnInfo.alreadyFunded || (requiredReturnInfo.gapPct ?? -1) >= 0
          ? 'ok'
          : (requiredReturnInfo.gapPct ?? -9) >= -1.0
            ? 'work'
            : 'warn',
      metric: requiredReturnInfo.alreadyFunded
        ? 'gedeckt ✓'
        : requiredReturnInfo.gapPct === null
          ? 'sehr hoch'
          : requiredReturnInfo.gapPct >= 0
            ? 'gedeckt ✓'
            : `${formatSignedPercent(requiredReturnInfo.gapPct, 1, 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} p.\u00a0a.`,
      detail: (
        <div className="space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75">
          {requiredReturnInfo.alreadyFunded ? (
            <p>
              Deine Einzahlungen allein decken das Ziel von{' '}
              <strong className="tabular-nums text-[#efe7dd]">{formatEuro(targetCapital)}</strong>{' '}
              im Horizont ab – jede positive Rendite ist zusätzlicher Puffer.
            </p>
          ) : requiredReturnInfo.ratePct !== null ? (
            <>
              <p>
                Erforderlich: <strong className="tabular-nums text-[#e0937a]">{formatPercent(requiredReturnInfo.ratePct, 1, 1)} p.{'\u00a0'}a.</strong>{' '}
                · Dein Plan: <strong className="tabular-nums text-[#efe7dd]">{formatPercent(activeBaseReturn, 2, 2)} p.{'\u00a0'}a.</strong>.
              </p>
              <p className="text-[#efe7dd]/65">
                Tipp: Statt mehr Risiko einzugehen, schließen oft eine leicht höhere Sparrate oder 1–2 Jahre extra die Lücke ruhiger.
              </p>
            </>
          ) : (
            <p>Selbst bei sehr hoher Rendite wird das Ziel im gewählten Zeitraum kaum erreicht – erhöhe am besten Horizont oder Sparrate.</p>
          )}
        </div>
      ),
    },
    {
      id: 'notgroschen',
      title: 'Notgroschen-Effekt',
      tone: capEmergencyFund ? 'ok' : emergencyTargetEuro > 0 && uncappedNotgroschenEnd > emergencyTargetEuro * 1.1 ? 'work' : 'ok',
      metric: capEmergencyFund
        ? 'Gedeckelt ✓'
        : `Weiter auf ${formatEuro(uncappedNotgroschenEnd)}`,
      detail: (
        <div className="space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <p>
            Jeder Euro über deinem Notgroschen-Ziel (
            <strong className="tabular-nums text-[#efe7dd]">{formatEuro(emergencyTargetEuro)}</strong>
            ) bringt auf dem Tagesgeld kaum Rendite und verliert real an Kaufkraft.
          </p>
          {capEmergencyFund ? (
            <p>
              Stark eingestellt: Überschüsse fließen direkt in dein Wachstumskapital (Effekt:{' '}
              <strong className="text-[#7ab093] tabular-nums">ca. +{formatEuro(capBoostEuro)}</strong> bis J{safeHorizon}).
            </p>
          ) : (
            <p>
              Ohne Deckel wächst dein Notgroschen auf{' '}
              <strong className="tabular-nums text-[#d8a47f]">{formatEuro(uncappedNotgroschenEnd)}</strong>.
              Tipp: Deckeln bringt rund <strong className="tabular-nums text-[#7ab093]">ca. +{formatEuro(capBoostEuro)}</strong> bis J{safeHorizon}.
            </p>
          )}
          {!capEmergencyFund && emergencyTargetEuro > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeCapEmergencyFund(true);
              }}
              className="wb-no-print inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <span>Deckel jetzt aktivieren</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
    {
      id: 'modell',
      title: 'Wachstums-Logik',
      tone: 'ok',
      metric: growthModel === 'rebalanced' ? 'Mit Rebalancing' : 'Frei wachsend (Drift)',
      detail: (
        <div className="space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75">
          {growthModel === 'rebalanced' ? (
            <>
              <p>
                Feste Zielgewichte halten die Start-Mischrendite ({formatPercent(activeBaseReturn, 2, 2)} p.{'\u00a0'}a.).
                Frei wachsend (Drift) läge bei{' '}
                <strong className="tabular-nums text-[#efe7dd]">{formatEuro(altModelSim.endMid)}</strong>.
              </p>
              <p className="text-[#efe7dd]/65">
                Tipp: Rebalancing begrenzt Risiko, verschiebt ohne Deckel aber Gewinne in 0-%-Cash.
              </p>
            </>
          ) : (
            <>
              <p>
                Jedes Asset wächst mit seiner eigenen Rendite – ETFs, Aktien &amp; Krypto gewinnen über
                Jahrzehnte Gewicht. Mit Rebalancing läge das Ergebnis bei{' '}
                <strong className="tabular-nums text-[#efe7dd]">{formatEuro(altModelSim.endMid)}</strong>.
              </p>
              <p className="text-[#efe7dd]/65">
                Tipp: Prüfe regelmäßig, ob dein gestiegener Aktien-/Krypto-Anteil noch zu deiner Risikobereitschaft passt.
              </p>
            </>
          )}
        </div>
      ),
    },
    {
      id: 'kaufkraft',
      title: 'Kaufkraft-Fokus',
      tone: showReal ? 'ok' : 'work',
      metric: showReal ? `Real (${formatPercent(safeInflation, 1, 1)} Infl.)` : 'Nominal',
      detail: (
        <div className="space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75">
          {showReal ? (
            <>
              <p>
                Alle Kurven, Balken und Zielwerte werden in <strong>heutiger Kaufkraft</strong> gezeigt
                (bereinigt um {formatPercent(safeInflation, 1, 1)} Inflation p.{'\u00a0'}a.).
              </p>
              <p className="text-[#efe7dd]/65">
                Tipp: So erkennst du ehrlich, was du dir später tatsächlich von deinem Depot leisten kannst.
              </p>
            </>
          ) : (
            <>
              <p>
                Du siehst künftige Euro-Beträge ohne Inflationsabzug. Bei{' '}
                {formatPercent(safeInflation, 1, 1)} Inflation p.{'\u00a0'}a. verliert Geld über {safeHorizon} J. rund{' '}
                <strong className="tabular-nums text-[#d8a47f]">
                  {formatPercent((1 - 1 / inflationDeflator) * 100, 0)}
                </strong>{' '}
                an Kaufkraft.
              </p>
              <p className="text-[#efe7dd]/65">
                Tipp: Schalte oben „In heutiger Kaufkraft“ ein, um realistische Preise von heute zu vergleichen.
              </p>
            </>
          )}
        </div>
      ),
    },
  ];
  const strongCheckCount = checkItems.filter((i) => i.tone === 'ok').length;

  const handleApplySavingsLever = () => {
    if (extraMonthlyNeeded === null || extraMonthlyNeeded <= 0) return;
    setUndoMonthlySavings(monthlySavings);
    onApplyMonthlySavings(monthlySavings + extraMonthlyNeeded);
  };

  const handleUndoSavingsLever = () => {
    if (undoMonthlySavings === null) return;
    onApplyMonthlySavings(undoMonthlySavings);
    setUndoMonthlySavings(null);
  };

  const isReturnOverridden =
    returnOverride !== null && Math.abs(returnOverride - fundamentReturnExact) > 0.004;

  const scenarioCards = [
    {
      key: 'low',
      label: 'Vorsichtig',
      nomRate: Math.max(0.5, activeBaseReturn - 2),
      val: sim.endLow,
      gain: sim.endLow - sim.endContrib,
      strokeClass: 'text-[#efe7dd]/75',
      cardClass: `${SURFACE_DATA} border-white/[0.09]`,
      valClass: 'text-[#efe7dd]',
    },
    {
      key: 'mid',
      label: 'Plan',
      nomRate: activeBaseReturn,
      val: sim.endMid,
      gain: sim.endMid - sim.endContrib,
      strokeClass: 'text-[#e0937a]',
      cardClass:
        'rounded-2xl border border-[#e0937a]/55 bg-gradient-to-br from-[#211815] to-[#141211] shadow-[0_12px_30px_-16px_rgba(224,147,122,0.38)]',
      valClass: 'text-[#e0937a]',
    },
    {
      key: 'high',
      label: 'Optimistisch',
      nomRate: activeBaseReturn + 2,
      val: sim.endHigh,
      gain: sim.endHigh - sim.endContrib,
      strokeClass: STATUS_POSITIVE.text,
      cardClass: `${SURFACE_DATA} border-[#7ab093]/25`,
      valClass: STATUS_POSITIVE.text,
    },
  ];

  const effScenarioRate = (nom: number) =>
    showReal ? ((1 + nom / 100) / (1 + safeInflation / 100) - 1) * 100 : nom;

  return (
    <MobileZoneProvider tabKey="projektion" zones={PROJEKTION_MOBILE_ZONES}>
    <div className="min-w-0 max-w-full space-y-6">
      {/* Print Header */}
      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          07 · Projektion – Wohin dein Vermögen wächst
        </h2>
      </div>

      {/* Quiet-Luxury Page Header */}
      <div className="space-y-1.5">
        <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
          07 · PROJEKTION
        </p>
        <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
          Wohin dein Vermögen wächst
        </h2>
        <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/[0.72] max-w-3xl leading-relaxed">
          Dein langfristiges Vermögenswachstum im Basis-Plan – vor Steuern, mit Kaufkraft und echter{' '}
          <span className="whitespace-nowrap">Asset-Entwicklung.</span>
        </p>
      </div>

      <MobileZoneJumpBar
        ariaLabel="Abschnitte im Bereich Projektion"
        zones={PROJEKTION_MOBILE_ZONES}
      />

      {/* Projektion-Check (5 Live-Ampeln, SURFACE_TOOL, 2px Kupfer-Kopflinie, items-start Fix, Score-Badge) */}
      {(() => {
        const projektionCheckStatus = getCheckStatusMeta(strongCheckCount, checkItems.length);
        const hintCount = Math.max(0, checkItems.length - strongCheckCount);
        return (
      <MobileCollapsibleCheckCard
        title="Projektion-Check"
        passedCount={strongCheckCount}
        totalCount={checkItems.length}
      >
      <div className={`${SURFACE_TOOL} wb-card p-4 sm:p-5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e0937a] wb-print-accent">
              Projektion-Check
            </h3>
            <InfoTooltip
              title="5 Live-Prüfungen"
              text="Prüft deinen aktuellen Basis-Plan automatisch auf Zielerreichung, Rendite-Lücke, Notgroschen-Bremse, Wachstums-Logik und Kaufkraft-Fokus. Klicke auf eine Kachel für Details."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ${projektionCheckStatus.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${projektionCheckStatus.dotClass}`} />
              <span>{projektionCheckStatus.label}</span>
            </span>
            {hintCount > 0 && (
              <span className="text-[11px] text-[#efe7dd]/55 whitespace-nowrap">
                {hintCount}{'\u00a0'}{hintCount === 1 ? 'Hinweis' : 'Hinweise'}
              </span>
            )}
            <span className="text-[11px] text-[#efe7dd]/55 hidden sm:inline whitespace-nowrap">
              · vor Steuern · Basis ohne Ereignisse
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
          {checkItems.map((item) => {
            const isOpen = openCheckId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  isOpen
                    ? 'border-[#e0937a]/45 bg-[#120f0e]'
                    : 'border-white/[0.08] bg-[#0e0c0c]/85 hover:border-white/[0.16]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenCheckId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[52px] w-full items-start justify-between gap-2.5 p-3 text-left cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotCls(item.tone)}`} />
                      <span className="text-[11px] font-semibold text-[#efe7dd] leading-snug break-words">
                        {item.title}
                      </span>
                    </div>
                    <p
                      className={`pl-4 text-[11px] font-medium leading-snug tabular-nums break-words ${metricToneCls(
                        item.tone
                      )}`}
                    >
                      {item.metric}
                    </p>
                  </div>
                  <ChevronDown
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 text-[#efe7dd]/50 transition-transform ${
                      isOpen ? 'rotate-180 text-[#e0937a]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/[0.07] px-3 py-2.5">{item.detail}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </MobileCollapsibleCheckCard>
        );
      })()}

      {/* Undo banner for 1-click savings lever */}
      {undoMonthlySavings !== null && (
        <div
          className={`wb-no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border ${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg} px-4 py-2.5 text-xs text-[#efe7dd]`}
        >
          <span>
            Sparrate im Fundament aktualisiert:{' '}
            <strong className="tabular-nums">{formatEuro(undoMonthlySavings)}</strong> →{' '}
            <strong className={`tabular-nums ${STATUS_POSITIVE.text}`}>
              {formatEuro(monthlySavings)} / Mt.
            </strong>
          </span>
          <button
            type="button"
            onClick={handleUndoSavingsLever}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#121110] px-3 text-[11px] font-semibold text-[#efe7dd] hover:border-[#e0937a]/55 hover:text-[#e0937a] transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Rückgängig</span>
          </button>
        </div>
      )}

      <MobileZonePanel zoneId="projektion-zone-1" className="space-y-4 pb-6 lg:pb-0 print:pb-0">
      {/* ======================== ZONE 01 · STEUERPULT & SZENARIO-VERGLEICH ======================== */}
      <div id="projektion-zone-1" className="scroll-mt-28 space-y-4">
        <ZoneHeader
          num="01"
          title="Steuerpult & Szenario-Vergleich"
          className="pt-1"
          right={
            <span className="text-[11px] text-[#efe7dd]/60 tabular-nums">
              {isReturnOverridden
                ? `Eigene Rendite aktiv (Fundament: ${formatPercent(fundamentReturnExact, 2, 2)})`
                : `Synchron mit Fundament · ${formatPercent(fundamentReturnExact, 2, 2)} p.\u00a0a.`}
            </span>
          }
        />

        {(totalDebtsEuro > 0 || immobilieEuro > 0) && (
          <p className="rounded-xl border border-white/[0.08] bg-[#141211] px-3.5 py-2 text-[11px] leading-relaxed text-[#efe7dd]/70 tabular-nums">
            {nonMortgageDebtsEuro > 0 ? (
              <>
                Hinweis: Bestehende Verbindlichkeiten von{' '}
                <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                  {formatEuro(nonMortgageDebtsEuro)}
                </span>{' '}
                sind abgezogen (Finanz-Startkapital:{' '}
                <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                  {formatEuro(startTotal)}
                </span>
                {typeof netWorthEuro === 'number' && (
                  <>
                    {' '}· Nettovermögen:{' '}
                    <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                      {formatEuro(netWorthEuro)}
                    </span>
                  </>
                )}
                ).
                {immobilieEuro > 0 && (
                  <>
                    {' '}Sync-Immobilie (
                    <span className="yc-privacy-masked">{formatEuro(immobilieEuro)}</span>
                    ) separat erfasst.
                  </>
                )}
              </>
            ) : (
              <>
                Hinweis: Sync-Immobilie (
                <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                  {formatEuro(immobilieEuro)}
                </span>
                ) und zugehörige Restschuld (
                <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                  {formatEuro(totalDebtsEuro)}
                </span>
                ) sind in der Finanz-Projektion separat ausgeklammert (Startkapital:{' '}
                <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                  {formatEuro(startTotal)}
                </span>
                ).
              </>
            )}
          </p>
        )}

        {/* A) Steuerpult (SURFACE_CONTROL) */}
        <div className={`${SURFACE_CONTROL} wb-card p-3.5 sm:p-5 space-y-4 sm:space-y-5`}>
          <p className="text-[11px] leading-snug text-[#efe7dd]/65 lg:rounded-lg lg:border lg:border-white/[0.07] lg:bg-[#121110]/80 lg:px-3 lg:py-2 lg:leading-relaxed lg:text-[#efe7dd]/[0.68] print:rounded-lg print:border print:border-white/[0.07] print:bg-[#121110]/80 print:px-3 print:py-2">
            Startwerte aus deinem <strong className="text-[#efe7dd]">Fundament</strong>{' '}
            geladen – frei testbar, Grunddaten bleiben unverändert.
          </p>
          {/* Row 1: 3 Sliders */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Anlagehorizont */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#efe7dd]/85">
                  Anlagehorizont
                  <InfoTooltip
                    title="Anlagehorizont"
                    text="Zeitraum in Jahren bis zu deinem Planungsziel. Du siehst daneben direkt das Ziel-Kalenderjahr und dein Alter."
                  />
                </span>
                <span className="font-bold text-[#e0937a] tabular-nums text-right">
                  {safeHorizon} J. · {currentYear + safeHorizon} · Alter {age + safeHorizon}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={50}
                step={1}
                value={clamp(safeHorizon, 1, 50)}
                aria-label="Anlagehorizont in Jahren"
                onChange={(e) => {
                  const nextH = Number(e.target.value);
                  onChangeHorizonYears(nextH);
                  if (selectedYear !== null && selectedYear > nextH) {
                    onChangeSelectedYear(nextH);
                  }
                }}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((clamp(safeHorizon, 1, 50) - 1) / 49) * 100}%, #252220 ${((clamp(safeHorizon, 1, 50) - 1) / 49) * 100}%, #252220 100%)`,
                }}
              />
              <div className="flex justify-between text-[10px] text-[#efe7dd]/45 tabular-nums">
                <span>1 J.</span>
                <span>25 J.</span>
                <span>50 J.</span>
              </div>
            </div>

            {/* Basis-Rendite p. a. */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#efe7dd]/85">
                  Basis-Rendite p.{'\u00a0'}a.
                  <InfoTooltip
                    title="Basis-Rendite (vor Steuern)"
                    text="Startet exakt mit der ungerundeten Mischrendite aus deinem Fundament (identisch mit dem Lebensplan und den Stellschrauben). Über das Zahlenfeld rechts sind auch Szenarien über 15 % frei testbar."
                  />
                </span>
                <div className="relative w-24 shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={999}
                    step={0.1}
                    aria-label="Basis-Rendite pro Jahr (Zahlenfeld)"
                    value={Math.round(activeBaseReturn * 100) / 100}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      if (!Number.isFinite(raw)) return;
                      onChangeReturnOverride(clamp(raw, 0, 999));
                    }}
                    className="wb-unit-input min-h-[44px] sm:min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2 pr-6 text-right text-xs font-bold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] font-semibold text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={15}
                step={0.1}
                value={clamp(activeBaseReturn, 0, 15)}
                aria-label="Basis-Rendite pro Jahr"
                onChange={(e) => onChangeReturnOverride(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(clamp(activeBaseReturn, 0, 15) / 15) * 100}%, #252220 ${(clamp(activeBaseReturn, 0, 15) / 15) * 100}%, #252220 100%)`,
                }}
              />
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#efe7dd]/50">
                <span>0,0 %</span>
                {isReturnOverridden ? (
                  <button
                    type="button"
                    onClick={() => onChangeReturnOverride(null)}
                    className="inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Reset auf Fundament ({formatPercent(fundamentReturnExact, 2, 2)})</span>
                  </button>
                ) : (
                  <span>Exakt aus Fundament</span>
                )}
                <span>15,0 %+</span>
              </div>
              <OptimisticReturnHint ratePct={activeBaseReturn} />
            </div>

            {/* Sparraten-Dynamik */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#efe7dd]/85">
                  Sparraten-Dynamik
                  <InfoTooltip
                    title="Sparraten-Dynamik"
                    text="Erhöht deine Sparrate jährlich, z. B. passend zu Gehaltserhöhungen."
                  />
                </span>
                <span className="font-bold text-[#e0937a] tabular-nums">
                  {safeDynamic > 0 ? `+${formatPercent(safeDynamic, 1, 1)}` : '0,0\u00a0%'} p.{'\u00a0'}a.
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={safeDynamic}
                aria-label="Jährliche Sparraten-Dynamik"
                onChange={(e) => onChangeSavingsDynamicPct(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(safeDynamic / 5) * 100}%, #252220 ${(safeDynamic / 5) * 100}%, #252220 100%)`,
                }}
              />
              <div className="flex flex-wrap gap-1.5">
                {DYNAMIC_PRESETS.map((p) => {
                  const active = Math.abs(safeDynamic - p) < 0.01;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onChangeSavingsDynamicPct(p)}
                      className={`min-h-[44px] sm:min-h-[30px] flex-1 rounded-lg border px-2 text-[11px] font-medium tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                          : 'border-white/[0.09] bg-[#111010] text-[#efe7dd]/65 hover:border-white/20 hover:text-[#efe7dd]'
                      }`}
                    >
                      {p} %
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Wachstums-Modell + Notgroschen deckeln + Inflation & Kaufkraft (mobil eingeklappt) */}
          <div className="border-t border-white/[0.08] pt-3 lg:pt-4">
            <button
              type="button"
              aria-expanded={showAdvancedControlsMobile}
              onClick={() => setShowAdvancedControlsMobile((prev) => !prev)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#121010] px-3 py-2 text-left transition hover:border-[#e0937a]/50 cursor-pointer"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <span className="block text-[12px] font-semibold text-[#efe7dd]">
                  Erweiterte Szenario-Regler
                </span>
                <span className="block truncate text-[11px] text-[#efe7dd]/65 tabular-nums">
                  {growthModel === 'rebalanced' ? 'Rebalancing' : 'Drift'} · Deckel{' '}
                  {capEmergencyFund ? 'an' : 'aus'} ·{' '}
                  {showReal ? `Real (${formatPercent(safeInflation, 1, 1)})` : 'Nominal'}
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
                <span>{showAdvancedControlsMobile ? 'Einklappen' : 'Öffnen'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showAdvancedControlsMobile ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            <div
              className={`${
                showAdvancedControlsMobile ? 'mt-3 grid' : 'hidden lg:grid print:grid'
              } grid-cols-1 lg:grid-cols-12 gap-4`}
            >
            {/* Wachstums-Modell */}
            <div className="lg:col-span-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#efe7dd]/85">
                <span>Wachstums-Modell</span>
                <InfoTooltip
                  title="Rebalancing vs. Drift"
                  text="Mit Rebalancing bleibt deine Start-Gewichtung fix (z. B. 5,58 % Mischrendite). Frei wachsend (Drift) lässt jedes Asset mit seiner eigenen Rendite laufen – wachstumsstarke Bausteine gewinnen über Jahrzehnte Gewicht."
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                <div
                  className={`flex min-h-[44px] items-start justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                    growthModel === 'rebalanced'
                      ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#efe7dd]'
                      : 'border-white/[0.09] bg-[#111010] text-[#efe7dd]/65 hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChangeGrowthModel('rebalanced')}
                    aria-pressed={growthModel === 'rebalanced'}
                    className="flex flex-1 min-w-0 flex-col justify-center text-left cursor-pointer bg-transparent border-0 p-0 text-inherit"
                  >
                    <span className="text-xs font-semibold">
                      Mit Rebalancing (fixe %)
                    </span>
                    <span className="text-[10.5px] text-[#efe7dd]/60">
                      Ruhiger · schichtet jährlich Gewinne in Rücklagen um.
                    </span>
                  </button>
                  <span className="shrink-0 pt-0.5">
                    <InfoTooltip
                      title="Mit Rebalancing (fixe %)"
                      text="Einmal jährlich schöpfst du Gewinne von ETFs/Aktien/Krypto ab und schiebst sie zurück in sichere Anlagen, damit deine Start-Verteilung (z. B. 50 % ETF / 15 % Cash) konstant bleibt."
                    />
                  </span>
                </div>
                <div
                  className={`flex min-h-[44px] items-start justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                    growthModel === 'drifting'
                      ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#efe7dd]'
                      : 'border-white/[0.09] bg-[#111010] text-[#efe7dd]/65 hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChangeGrowthModel('drifting')}
                    aria-pressed={growthModel === 'drifting'}
                    className="flex flex-1 min-w-0 flex-col justify-center text-left cursor-pointer bg-transparent border-0 p-0 text-inherit"
                  >
                    <span className="text-xs font-semibold">
                      Frei wachsend (Drift)
                    </span>
                    <span className="text-[10.5px] text-[#efe7dd]/60">
                      Rendite-stärker · Aktien/ETFs wachsen frei weiter.
                    </span>
                  </button>
                  <span className="shrink-0 pt-0.5">
                    <InfoTooltip
                      title="Was bedeutet Drift?"
                      text="„Drift“ heißt, dass sich deine Prozentanteile über die Jahre von selbst verschieben: Stärkere Anlagen (ETFs, Aktien, Krypto) nehmen immer mehr Platz im Depot ein, weil du nichts umschichtest."
                    />
                  </span>
                </div>
              </div>
            </div>

            {/* Notgroschen deckeln */}
            <div className="lg:col-span-4 rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 flex flex-col justify-between gap-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#efe7dd]">Notgroschen deckeln</span>
                    <InfoTooltip
                      title="Notgroschen deckeln"
                      text={`Sobald dein Notgroschen sein Ziel (${formatEuro(emergencyTargetEuro)}) erreicht, wird sein monatlicher Sparraten-Anteil in dein Haupt-ETF-Asset umgeleitet – statt jahrzehntelang zu 0 % auf dem Konto zu liegen.`}
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#efe7dd]/65">
                    Sobald dein Notgroschen sein Ziel{' '}
                    <span className="whitespace-nowrap">
                      (
                      <strong className="tabular-nums text-[#efe7dd]">
                        {formatEuro(emergencyTargetEuro)}
                      </strong>
                      )
                    </span>{' '}
                    erreicht, fließt sein Sparraten-Anteil automatisch in dein Haupt-ETF-Asset.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={capEmergencyFund}
                  aria-label="Notgroschen deckeln"
                  onClick={() => onChangeCapEmergencyFund(!capEmergencyFund)}
                  className="flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
                      capEmergencyFund
                        ? 'border-[#e0937a] bg-[#e0937a]/25'
                        : 'border-white/[0.12] bg-[#1a1817]'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full transition-transform ${
                        capEmergencyFund
                          ? 'translate-x-5 bg-[#e0937a]'
                          : 'translate-x-1 bg-[#a89b8d]'
                      }`}
                    />
                  </span>
                </button>
              </div>
              <div className="space-y-1 border-t border-white/[0.06] pt-2 text-[11px] tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/55">Effekt bis J{safeHorizon}</span>
                  <strong className={capEmergencyFund ? STATUS_POSITIVE.text : STATUS_HINT.text}>
                    {capBoostEuro > 0 ? `ca. +${formatEuro(capBoostEuro)}` : 'kein Unterschied'}
                  </strong>
                </div>
                <p className="text-[10px] leading-snug text-[#efe7dd]/55">
                  Sparrate ab {formatEuro(emergencyTargetEuro)} fließt in ETFs – und Gewinne werden
                  nicht ins Tagesgeld umgeschichtet.
                </p>
              </div>
            </div>

            {/* Inflation & Kaufkraft */}
            <div className="lg:col-span-4 rounded-xl border border-white/[0.09] bg-[#111010] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#efe7dd]">In heutiger Kaufkraft</span>
                  <InfoTooltip
                    title="Inflation & Kaufkraft"
                    text="Rechnet alle Werte auf heutige Kaufkraft herunter. Referenzwerte: 2,0 % EZB-Ziel · +2,6 % Deutschland (Destatis Stand Nov. 2026) · 3,3 % Stress-Annahme."
                  />
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showReal}
                  aria-label="In heutiger Kaufkraft anzeigen"
                  onClick={() => onChangeShowReal(!showReal)}
                  className="flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
                      showReal
                        ? 'border-[#e0937a] bg-[#e0937a]/25'
                        : 'border-white/[0.12] bg-[#1a1817]'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full transition-transform ${
                        showReal ? 'translate-x-5 bg-[#e0937a]' : 'translate-x-1 bg-[#a89b8d]'
                      }`}
                    />
                  </span>
                </button>
              </div>

              <div className={`space-y-2.5 transition-opacity ${showReal ? 'opacity-100' : 'opacity-45'}`}>
                {!showReal && (
                  <p className="text-[10px] text-[#efe7dd]/65 italic">
                    (aktuell aus – oben aktivieren)
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {INFLATION_PRESETS.map((p) => {
                    const active = Math.abs(safeInflation - p.value) < 0.05;
                    return (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => onChangeInflationPct(p.value)}
                        className={`last:odd:col-span-2 sm:last:odd:col-span-1 flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-1.5 py-1 text-center transition cursor-pointer ${
                          active
                            ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                            : 'border-white/[0.08] bg-[#161514] text-[#efe7dd]/65 hover:border-white/20'
                        }`}
                      >
                        <span className="text-[11px] font-semibold tabular-nums">{p.label}</span>
                        <span className="text-[9.5px] opacity-75 leading-tight">{p.sub}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  id="proj-inflation-row"
                  className="scroll-mt-28 scroll-mb-40 flex items-center justify-between gap-2 text-[11px]"
                >
                  <label htmlFor="proj-inflation-input" className="text-[#efe7dd]/65">
                    Eigene Inflation (0–6 %)
                  </label>
                  <div className="flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#161514] px-2.5 py-1">
                    <input
                      id="proj-inflation-input"
                      type="number"
                      min={0}
                      max={6}
                      step={0.1}
                      value={safeInflation}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        if (Number.isFinite(val)) onChangeInflationPct(clamp(val, 0, 6));
                      }}
                      className="wb-unit-input w-12 bg-transparent text-right text-xs font-semibold text-[#efe7dd] tabular-nums focus:outline-none"
                    />
                    <span className="text-[#efe7dd]/55">%</span>
                  </div>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* B) Haupt-Chart (SURFACE_STAGE) */}
        <div id="projektion-scenario-card" className={`${SURFACE_STAGE} wb-card p-4 sm:p-6 space-y-4`}>
          {/* 2-Tab Chart Mode Switcher + Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="wb-no-print flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/[0.09] bg-[#0e0c0c] p-1 text-xs">
                <button
                  type="button"
                  aria-pressed={mainChartMode === 'scenarios'}
                  onClick={() => setMainChartMode('scenarios')}
                  className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-lg px-3 font-semibold transition cursor-pointer ${
                    mainChartMode === 'scenarios'
                      ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                      : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  <span>Szenarien</span>
                </button>
                <button
                  type="button"
                  aria-pressed={mainChartMode === 'stack'}
                  onClick={() => setMainChartMode('stack')}
                  className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-lg px-3 font-semibold transition cursor-pointer ${
                    mainChartMode === 'stack'
                      ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                      : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  <span>Kapitalaufbau</span>
                </button>
              </div>
              <InfoTooltip
                title={'Was bedeuten die ±2\u00a0% p.\u00a0a.?'}
                text={'Die Linien „Vorsichtig“ und „Optimistisch“ zeigen eine grobe Schwankungs-Spanne (±2\u00a0% p.\u00a0a. rund um deinen Plan) – keine Garantie.'}
              />
            </div>

            {mainChartMode === 'scenarios' ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75 tabular-nums">
                  <span className="h-0.5 w-4 bg-[#efe7dd]/45" />
                  Vorsichtig ({formatPercent(Math.max(0.5, activeBaseReturn - 2), 2, 2)})
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a] tabular-nums">
                  <span className="h-0.5 w-4 bg-[#e0937a]" />
                  Plan ({formatPercent(activeBaseReturn, 2, 2)})
                </span>
                <span className={`inline-flex items-center gap-1.5 tabular-nums ${STATUS_POSITIVE.text}`}>
                  <span className="h-0.5 w-4 bg-[#7ab093]" />
                  Optimistisch ({formatPercent(activeBaseReturn + 2, 2, 2)})
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80 tabular-nums">
                  <span className="w-4 border-t border-dashed border-[#efe7dd]/75" />
                  Ziel: {formatEuro(targetCapital)}
                  {showReal && <span className="text-[#e0937a]"> (in heutiger Kaufkraft)</span>}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80">
                  <span className="h-2.5 w-4 rounded-sm bg-[#efe7dd]/30 border border-[#efe7dd]/45" />
                  Eigene Einzahlungen
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                  <span className="h-2.5 w-4 rounded-sm bg-[#e0937a]/45 border border-[#e0937a]/70" />
                  Zinseszins / Gewinn
                </span>
                {gainOvertakesContribYear !== null && (
                  <span className="text-[#e0937a] tabular-nums">
                    Gewinn &gt; Einzahlungen ab J{gainOvertakesContribYear} ({currentYear + gainOvertakesContribYear})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* SVG Chart */}
          <div id="projektion-scenario-chart" className="relative scroll-mt-28">
            <svg
              viewBox={`0 0 ${projW} ${projH}`}
              className="block h-auto w-full select-none"
              role="img"
              aria-label={
                mainChartMode === 'scenarios'
                  ? 'Projektion über drei Renditeszenarien'
                  : 'Kapitalaufbau: Eigene Einzahlungen gegen Zinseszins-Gewinn'
              }
            >
              <defs>
                <linearGradient id="projGainGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e0937a" stopOpacity="0.52" />
                  <stop offset="100%" stopColor="#e0937a" stopOpacity="0.16" />
                </linearGradient>
              </defs>
              {niceProjAxis.ticks.map((v) => {
                const y = toProjY(v);
                return (
                  <g key={v}>
                    <line
                      x1={projPadL}
                      x2={projW - projPadR}
                      y1={y}
                      y2={y}
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth={1}
                    />
                    <text
                      x={projPadL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#b8afa6"
                      fontSize={10.5}
                      className="tabular-nums"
                    >
                      {formatAxisEuro(v)}
                    </text>
                  </g>
                );
              })}

              {mainChartMode === 'scenarios' ? (
                <>
                  {corridorPath && <path d={corridorPath} fill="rgba(224,147,122,0.085)" />}

                  {/* Target capital dashed line */}
                  <line
                    x1={projPadL}
                    x2={projW - projPadR}
                    y1={toProjY(targetCapital)}
                    y2={toProjY(targetCapital)}
                    stroke="#efe7dd"
                    strokeWidth={1.25}
                    strokeDasharray="5 4"
                    opacity={0.68}
                  />

                  {/* Contributions subtle baseline */}
                  <path
                    d={buildPath((p) => p.contrib)}
                    fill="none"
                    stroke="rgba(216,164,127,0.38)"
                    strokeWidth={1.4}
                    strokeDasharray="3 3"
                  />

                  {/* 3 Scenario lines */}
                  <path d={buildPath((p) => p.low)} fill="none" stroke="rgba(239,231,221,0.45)" strokeWidth={1.9} />
                  <path d={buildPath((p) => p.high)} fill="none" stroke="#7ab093" strokeWidth={2} />
                  <path d={buildPath((p) => p.mid)} fill="none" stroke="#e0937a" strokeWidth={2.9} />

                  {/* Target hit dot */}
                  {targetHitInHorizon !== null && (() => {
                    const pt = sim.series[targetHitInHorizon];
                    if (!pt) return null;
                    return (
                      <g>
                        <circle
                          cx={toProjX(pt.year)}
                          cy={toProjY(pt.mid)}
                          r={5}
                          fill="#efe7dd"
                          stroke="#e0937a"
                          strokeWidth={2}
                        />
                        <text
                          x={Math.min(projW - projPadR - 4, Math.max(projPadL + 40, toProjX(pt.year)))}
                          y={Math.max(14, toProjY(pt.mid) - 10)}
                          textAnchor={pt.year > safeHorizon * 0.8 ? 'end' : 'middle'}
                          fill="#e0937a"
                          fontSize={10.5}
                          fontWeight={600}
                        >
                          Ziel J{pt.year}
                        </text>
                      </g>
                    );
                  })()}
                </>
              ) : (
                <>
                  {/* Stacked Kapitalaufbau area chart */}
                  {buildContribAreaPath && (
                    <path d={buildContribAreaPath} fill="rgba(239,231,221,0.18)" />
                  )}
                  {buildGainAreaPath && (
                    <path d={buildGainAreaPath} fill="url(#projGainGrad)" />
                  )}
                  <path
                    d={buildPath((p) => p.contrib)}
                    fill="none"
                    stroke="rgba(239,231,221,0.58)"
                    strokeWidth={1.6}
                  />
                  <path
                    d={buildPath((p) => p.mid)}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2.6}
                  />
                  {/* Target dashed line */}
                  <line
                    x1={projPadL}
                    x2={projW - projPadR}
                    y1={toProjY(targetCapital)}
                    y2={toProjY(targetCapital)}
                    stroke="#efe7dd"
                    strokeWidth={1.2}
                    strokeDasharray="5 4"
                    opacity={0.58}
                  />
                  {gainOvertakesContribYear !== null && (() => {
                    const pt = sim.series[gainOvertakesContribYear];
                    if (!pt) return null;
                    return (
                      <g>
                        <circle
                          cx={toProjX(pt.year)}
                          cy={toProjY(pt.mid)}
                          r={5}
                          fill="#e0937a"
                          stroke="#efe7dd"
                          strokeWidth={1.8}
                        />
                        <text
                          x={Math.min(projW - projPadR - 4, Math.max(projPadL + 55, toProjX(pt.year)))}
                          y={Math.max(14, toProjY(pt.mid) - 10)}
                          textAnchor={pt.year > safeHorizon * 0.72 ? 'end' : 'middle'}
                          fill="#e0937a"
                          fontSize={10}
                          fontWeight={600}
                        >
                          Gewinn &gt; Eingezahlt · J{pt.year} ({currentYear + pt.year}) · kumuliert
                        </text>
                      </g>
                    );
                  })()}
                </>
              )}

              {/* Scrubber crosshair */}
              <g>
                <line
                  x1={toProjX(activeScrubPoint.year)}
                  x2={toProjX(activeScrubPoint.year)}
                  y1={projPadT}
                  y2={projH - projPadB}
                  stroke="rgba(224,147,122,0.55)"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={toProjX(activeScrubPoint.year)}
                  cy={toProjY(activeScrubPoint.mid)}
                  r={5.5}
                  fill="#e0937a"
                  stroke="#efe7dd"
                  strokeWidth={2}
                />
              </g>

              {/* Click/hover zones */}
              {sim.series.map((pt) => {
                const slot = projPlotW / Math.max(1, sim.series.length - 1);
                return (
                  <rect
                    key={pt.year}
                    x={Math.max(projPadL, toProjX(pt.year) - slot / 2)}
                    y={projPadT}
                    width={slot}
                    height={projPlotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onClick={() => onChangeSelectedYear(pt.year)}
                  />
                );
              })}

              {/* 4 clear X-Axis ticks on mobile (< sm) */}
              <g className="sm:hidden">
                {xTicksMobile.map((yr, idx) => {
                  const anchor = idx === 0 ? 'start' : idx === xTicksMobile.length - 1 ? 'end' : 'middle';
                  const xPos = toProjX(yr);
                  return (
                    <text
                      key={yr}
                      x={xPos}
                      y={projH - 22}
                      textAnchor={anchor}
                      fontSize={12.5}
                      className="tabular-nums"
                    >
                      <tspan x={xPos} dy={0} fill="#d8d0c7" fontWeight={500}>
                        {currentYear + yr}
                      </tspan>
                      <tspan x={xPos} dy={15} fill="#b8afa6" fontSize={11}>
                        A{age + yr}
                      </tspan>
                    </text>
                  );
                })}
              </g>

              {/* 5–6 two-line X-Axis ticks with Calendar Year & Age (sm+) */}
              <g className="hidden sm:block">
                {xTicks.map((yr, idx) => {
                  const anchor = idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle';
                  const xPos = toProjX(yr);
                  return (
                    <text
                      key={yr}
                      x={xPos}
                      y={projH - 22}
                      textAnchor={anchor}
                      fontSize={10}
                      className="tabular-nums"
                    >
                      <tspan x={xPos} dy={0} fill="#d8d0c7" fontWeight={500}>
                        {currentYear + yr}
                      </tspan>
                      <tspan x={xPos} dy={13} fill="#b8afa6" fontSize={9.5}>
                        Alter {age + yr}
                      </tspan>
                    </text>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Honest doubling metrics in chart footer (clean 2-row comparison, no orphan (i) or wrapped unit) */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0e0c0c]/85 px-3.5 py-2.5 text-[11px] tabular-nums space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd]/50">
              <span className="whitespace-nowrap">Startkapital verdoppelt</span>
              <span className="whitespace-nowrap text-[#efe7dd]/70">
                2 × Start = {formatEuro(startTotal * 2)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-[#efe7dd]/75">
                <span className="truncate">Ohne Sparrate (72er-Regel)</span>
                <InfoTooltip
                  title="72er-Regel einfach erklärt"
                  text={`Nur durch Rendite (ohne Sparrate): 72 ÷ Jahresrendite = Jahre bis zur Verdopplung (72 ÷ ${formatPercent(effectiveAnnualPlanPct, 2, 2)} = ca.\u00a0${rule72Years !== null ? `${rule72Years.toFixed(1).replace('.', ',')}\u00a0J.` : '–'}).`}
                />
              </span>
              <strong className="shrink-0 whitespace-nowrap text-[#efe7dd]">
                {rule72Years !== null
                  ? `ca.\u00a0${rule72Years.toFixed(1).replace('.', ',')}\u00a0J.`
                  : 'nicht real erreichbar'}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] pt-1.5">
              <span className="min-w-0 truncate text-[#efe7dd]/75">
                Mit {formatEuro(monthlySavings)}/Mt. Sparrate
              </span>
              <strong className="shrink-0 whitespace-nowrap text-[#e0937a]">
                {doubleWithSavingsExactLabel}
              </strong>
            </div>
          </div>

          {/* Interaktiver Zeit-Schieber (standardmäßig am Endjahr J{H}) */}
          <div className="wb-no-print rounded-xl border border-white/[0.09] bg-[#0e0c0c] px-3.5 py-2.5 sm:px-4 sm:py-3 space-y-2 sm:space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="text-[#efe7dd]/75 font-medium">Zeit-Schieber</span>
              {activeScrubYear !== safeHorizon && (
                <button
                  type="button"
                  onClick={() => onChangeSelectedYear(null)}
                  className="inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 text-[11px] font-medium text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
                >
                  Zum Endjahr (J{safeHorizon})
                </button>
              )}
            </div>
            <input
              type="range"
              min={0}
              max={safeHorizon}
              step={1}
              value={activeScrubYear}
              aria-label="Jahr auf der Projektionskurve auswählen"
              onChange={(e) => onChangeSelectedYear(Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(activeScrubYear / Math.max(1, safeHorizon)) * 100}%, #252220 ${(activeScrubYear / Math.max(1, safeHorizon)) * 100}%, #252220 100%)`,
              }}
            />

            {/* Mobile (< lg) kompakte Fokus-Ansicht */}
            <div className="lg:hidden print:hidden border-t border-white/[0.07] pt-2 space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <strong className="text-[#efe7dd] whitespace-nowrap">
                  J{activeScrubPoint.year} · {currentYear + activeScrubPoint.year} · A{age + activeScrubPoint.year}
                </strong>
                <span className="text-[#efe7dd]/50">
                  {activeScrubYear === safeHorizon ? 'Endjahr' : 'Ausgewählt'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] text-[#efe7dd]/50">Vors.</span>
                  <strong className="block truncate text-[12px] text-[#efe7dd]/85">
                    {formatEuro(activeScrubPoint.low)}
                  </strong>
                </div>
                <div className="min-w-0 text-center">
                  <span className="block text-[10px] text-[#e0937a]">Plan</span>
                  <strong className="block truncate text-[12px] text-[#e0937a]">
                    {formatEuro(activeScrubPoint.mid)}
                  </strong>
                </div>
                <div className="min-w-0 text-right">
                  <span className="block text-[10px] text-[#7ab093]">Opt.</span>
                  <strong className={`block truncate text-[12px] ${STATUS_POSITIVE.text}`}>
                    {formatEuro(activeScrubPoint.high)}
                  </strong>
                </div>
              </div>
              <p className="text-[10.5px] text-[#efe7dd]/60 truncate">
                Eingezahlt {formatEuro(activeScrubPoint.contrib)} · Gewinn{' '}
                <span className={activeScrubGain >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                  {formatSignedEuro(activeScrubGain)}
                </span>
              </p>
            </div>

            {/* Desktop (lg+) & Print Fokuszeile */}
            <div className="hidden lg:grid print:grid grid-cols-6 gap-2.5 border-t border-white/[0.07] pt-2.5 text-xs tabular-nums">
              <div>
                <span className="block text-[10px] text-[#efe7dd]/50">Zeitpunkt</span>
                <strong className="text-[#efe7dd]">
                  J{activeScrubPoint.year} · {currentYear + activeScrubPoint.year} · A
                  {age + activeScrubPoint.year}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#efe7dd]/50">Vorsichtig</span>
                <strong className="text-[#efe7dd]/85">{formatEuro(activeScrubPoint.low)}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#e0937a]">Plan</span>
                <strong className="text-[#e0937a]">{formatEuro(activeScrubPoint.mid)}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#7ab093]">Optimistisch</span>
                <strong className={STATUS_POSITIVE.text}>{formatEuro(activeScrubPoint.high)}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#efe7dd]/50">davon eingezahlt</span>
                <strong className="text-[#efe7dd]/90">{formatEuro(activeScrubPoint.contrib)}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#efe7dd]/50">davon Gewinn</span>
                <strong className={activeScrubGain >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                  {formatSignedEuro(activeScrubGain)}
                </strong>
              </div>
            </div>
          </div>

          {/* Mobile (< lg) verdichtete KPI-Karten: 1 PLAN-Hero mit Split-Balken + 2er-Row + Entnahme-Accordion */}
          <div className="lg:hidden print:hidden space-y-2.5 tabular-nums">
            <div className="rounded-2xl border border-[#e0937a]/55 bg-gradient-to-br from-[#211815] to-[#141211] p-3.5 shadow-[0_12px_30px_-16px_rgba(224,147,122,0.38)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  Plan
                </span>
                <span className="text-[10.5px] text-[#efe7dd]/65 whitespace-nowrap">
                  {formatPercent(effScenarioRate(activeBaseReturn), 2, 2)} p.{'\u00a0'}a. · {showReal ? 'real' : 'vor Steuern'}
                </span>
              </div>
              <p className="font-serif-elegant text-[28px] leading-none font-bold text-[#e0937a]">
                {formatEuro(sim.endMid)}
              </p>
              <div className="space-y-1 pt-0.5">
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full bg-[#a89b8d]/75 transition-all duration-300"
                    style={{ width: `${contribSharePct}%` }}
                  />
                  <div
                    className="h-full bg-[#e0937a] transition-all duration-300"
                    style={{ width: `${gainSharePct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-[#efe7dd]/70">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#a89b8d]" />
                    {formatEuro(sim.endContrib)} Einz. · {Math.round(contribSharePct)}{'\u00a0'}%
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#e0937a]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e0937a]" />
                    {formatSignedEuro(sim.endGain)} Zins · {Math.round(gainSharePct)}{'\u00a0'}%
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className={`${SURFACE_DATA} border-white/[0.09] p-3 space-y-1 min-w-0`}>
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold uppercase tracking-[0.12em] text-[#efe7dd]/75 truncate">
                    Vorsichtig
                  </span>
                  <span className="text-[#efe7dd]/55 whitespace-nowrap">
                    {formatPercent(effScenarioRate(Math.max(0.5, activeBaseReturn - 2)), 2, 2)}
                  </span>
                </div>
                <p className="font-serif-elegant text-lg font-bold text-[#efe7dd] leading-tight truncate">
                  {formatEuro(sim.endLow)}
                </p>
                <p className="text-[10.5px] text-[#efe7dd]/60 truncate">
                  {formatSignedEuro(sim.endLow - sim.endContrib)}
                </p>
              </div>
              <div className={`${SURFACE_DATA} border-[#7ab093]/25 p-3 space-y-1 min-w-0`}>
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <span className={`font-bold uppercase tracking-[0.12em] truncate ${STATUS_POSITIVE.text}`}>
                    Optimistisch
                  </span>
                  <span className="text-[#efe7dd]/55 whitespace-nowrap">
                    {formatPercent(effScenarioRate(activeBaseReturn + 2), 2, 2)}
                  </span>
                </div>
                <p className={`font-serif-elegant text-lg font-bold leading-tight truncate ${STATUS_POSITIVE.text}`}>
                  {formatEuro(sim.endHigh)}
                </p>
                <p className="text-[10.5px] text-[#efe7dd]/60 truncate">
                  {formatSignedEuro(sim.endHigh - sim.endContrib)}
                </p>
              </div>
            </div>

            {/* Kompakte 1-Zeilen-Entnahme-Accordion */}
            <div className={`${SURFACE_DATA} overflow-hidden`}>
              <button
                type="button"
                aria-expanded={showWithdrawalMobile}
                onClick={() => setShowWithdrawalMobile((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left cursor-pointer"
              >
                <span className="min-w-0 truncate text-[11.5px] font-medium text-[#efe7dd]/85">
                  Entnahme-Richtwert ·{' '}
                  <strong className="text-[#e0937a]">
                    ca.{'\u00a0'}
                    {new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
                      Math.round(showReal ? withdrawal35Monthly : withdrawal35Real)
                    )}
                    –
                    {new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
                      Math.round(showReal ? withdrawal40Monthly : withdrawal40Real)
                    )}
                    {'\u00a0'}€/Mt.
                  </strong>{' '}
                  <span className="text-[#efe7dd]/55">real</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                    showWithdrawalMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {showWithdrawalMobile && (
                <div className="border-t border-white/[0.07] px-3.5 py-2.5 space-y-1.5 text-[11.5px]">
                  <div className="flex items-center gap-1.5 text-[10.5px] text-[#efe7dd]/60">
                    <span>3,5-%- &amp; 4,0-%-Faustregel (vor Steuern, ohne gesetzl. Rente)</span>
                    <InfoTooltip
                      title="3,5-%- & 4-%-Faustregel"
                      text="Zeigt, was du nach der 3,5-%- bzw. 4-%-Faustregel monatlich entnehmen könntest – vor Steuern und ohne gesetzliche Rente. Die echte Rentenlücke prüfst du unter „Entnahme & Rente“."
                    />
                  </div>
                  <p className="text-[#efe7dd]/90">
                    <strong>3,5{'\u00a0'}%:</strong> {formatEuro(withdrawal35Monthly)}/Mt.
                    {!showReal ? (
                      <span className="text-[#efe7dd]/55">
                        {' '}nominal (ca. {formatEuro(withdrawal35Real)} real)
                      </span>
                    ) : (
                      <span className="text-[#efe7dd]/55"> real</span>
                    )}
                  </p>
                  <p className="text-[#e0937a]">
                    <strong>4,0{'\u00a0'}%:</strong> {formatEuro(withdrawal40Monthly)}/Mt.
                    {!showReal ? (
                      <span className="text-[#efe7dd]/60">
                        {' '}nominal (ca. {formatEuro(withdrawal40Real)} real)
                      </span>
                    ) : (
                      <span className="text-[#efe7dd]/60"> real</span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('entnahme')}
                    className="inline-flex min-h-[44px] items-center gap-1 text-[11.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    <span>Rente &amp; Lücke unter Entnahme &amp; Rente →</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Desktop (lg+) & Print: 3 Szenario-KPI-Karten */}
          <div className="hidden lg:grid print:grid grid-cols-3 gap-3 tabular-nums">
            {scenarioCards.map((c) => (
              <div key={c.key} className={`${c.cardClass} wb-print-bg-soft p-4 space-y-1.5`}>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-bold uppercase tracking-[0.16em] ${c.strokeClass}`}
                  >
                    {c.label}
                  </span>
                  <span className="text-[10.5px] text-[#efe7dd]/60 whitespace-nowrap">
                    {formatPercent(effScenarioRate(c.nomRate), 2, 2)} p.{'\u00a0'}a.
                  </span>
                </div>
                <p className={`font-serif-elegant text-2xl font-bold ${c.valClass}`}>
                  {formatEuro(c.val)}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/[0.68]">
                  <span>Gewinn: {formatSignedEuro(c.gain)}</span>
                  <span className="text-[10px] text-[#efe7dd]/50">
                    {showReal ? 'real · vor Steuern' : 'vor Steuern'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop (lg+) & Print: 3 Bilanz-Karten darunter (SURFACE_DATA) */}
          <div className="hidden lg:grid print:grid grid-cols-3 gap-3 pt-1">
            <div className={`${SURFACE_DATA} wb-print-bg-soft p-4 space-y-1`}>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/55">
                Eigene Einzahlungen
              </p>
              <p className="text-xl font-bold text-[#efe7dd] tabular-nums">
                {formatEuro(sim.endContrib)}
              </p>
              <p className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                {formatPercent(contribSharePct, 0)} vom Plan
              </p>
            </div>

            <div className={`${SURFACE_DATA} wb-print-bg-soft border-[#e0937a]/[0.28] p-4 space-y-1`}>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a]/85">
                Wertzuwachs (Zinseszins)
              </p>
              <p className="text-xl font-bold text-[#e0937a] tabular-nums">
                {formatSignedEuro(sim.endGain)}
              </p>
              <p className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                {formatPercent(gainSharePct, 0)} vom Plan · vor Steuern
              </p>
            </div>

            <div className={`${SURFACE_DATA} wb-print-bg-soft p-4 space-y-1.5`}>
              <div className="flex items-center gap-1.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/55">
                  Grobe Entnahme-Orientierung
                </p>
                <InfoTooltip
                  title="3,5-%- & 4-%-Faustregel"
                  text="Zeigt, was du nach der 3,5-%- bzw. 4-%-Faustregel monatlich entnehmen könntest – vor Steuern und ohne gesetzliche Rente. Die echte Rentenlücke prüfst du unter „Entnahme & Rente“."
                />
              </div>
              <div className="space-y-1 text-xs tabular-nums">
                <p className="text-[#efe7dd]/90">
                  <strong>3,5{'\u00a0'}%:</strong> {formatEuro(withdrawal35Monthly)}/Mt.
                  {!showReal ? (
                    <span className="text-[#efe7dd]/55">
                      {' '}
                      nominal (ca. {formatEuro(withdrawal35Real)} heutige Kaufkraft)
                    </span>
                  ) : (
                    <span className="text-[#efe7dd]/55"> real</span>
                  )}
                </p>
                <p className="text-[#e0937a]">
                  <strong>4,0{'\u00a0'}%:</strong> {formatEuro(withdrawal40Monthly)}/Mt.
                  {!showReal ? (
                    <span className="text-[#efe7dd]/60">
                      {' '}
                      nominal (ca. {formatEuro(withdrawal40Real)} heutige Kaufkraft)
                    </span>
                  ) : (
                    <span className="text-[#efe7dd]/60"> real</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('entnahme')}
                className="wb-no-print inline-flex min-h-[44px] sm:min-h-[28px] items-center gap-1 pt-0.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
              >
                <span>Rente &amp; Lücke unter Entnahme &amp; Rente →</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <Zone01StickyResultBar
        visibleInZoneId="projektion-zone-1"
        hideAtOrBelowId="projektion-scenario-card"
        eyebrow={`Plan-Endwert (${safeHorizon} J.)`}
        value={formatEuro(sim.endMid)}
        actionLabel="Chart ↓"
        onAction={() => scrollToZoneWithOffset('projektion-scenario-card')}
      />
      </MobileZonePanel>

      {/* ======================== ZONE 02 · ASSET-AUFTEILUNG & ZIEL-RÜCKWÄRTSRECHNER (offen im Vorschau-Modus) ======================== */}
      <MobileZonePanel zoneId="projektion-zone-2" className="space-y-5">
        <div id="projektion-zone-2" className="scroll-mt-28 space-y-5 pt-2">
          <ZoneHeader
            num="02"
            title="Asset-Aufteilung & Ziel-Rückwärtsrechner"
            className="pt-0"
            right={
              <span className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                Summe Assets: {formatEuro(sumBucketEnds)} = Plan-Endwert
              </span>
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* WOHER DER WERT KOMMT */}
            <div className={`${SURFACE_DATA} wb-print-bg-soft lg:col-span-7 p-4 sm:p-5 space-y-4`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a] tabular-nums">
                  Verteilung des Plan-Endwerts ({formatEuro(sumBucketEnds)})
                </h3>
                <span className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                  {growthModel === 'rebalanced' ? 'Mit Rebalancing' : 'Frei wachsend (Drift)'}
                  {capEmergencyFund ? ' · Notgroschen gedeckelt' : ''} · {safeHorizon} J.
                </span>
              </div>

              {/* Kompakte Farblegende mit % p. a. & Rolle aus Fundament (auf < lg ausgeblendet, da Rendite direkt in jeder Zeile steht) */}
              <div className="hidden lg:flex print:flex flex-wrap gap-1.5">
                {BUCKET_ORDER.map((meta) => {
                  const base = buckets.find((bk) => bk.id === meta.id);
                  const ratePct = base ? base.baseReturnPct : meta.defaultReturn;
                  const role = meta.id === 'notgroschen' || meta.id === 'reserve' ? ' · Rücklage' : '';
                  return (
                    <span
                      key={meta.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#100f0f] px-2.5 py-1 text-[10px] text-[#efe7dd]/75 tabular-nums"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>
                        {meta.shortName} ({formatPercent(ratePct, 1, 1)}
                        {role})
                      </span>
                    </span>
                  );
                })}
              </div>

              {/* 2-Zeilen-Struktur-Balken: Heute -> Ende */}
              <div className="rounded-xl border border-white/[0.08] bg-[#100f0f] p-3 space-y-2 text-[10.5px] tabular-nums">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#efe7dd]/70 font-medium">Heute</span>
                    <span className="text-[#efe7dd]/75">
                      Rücklagen {startCashPct} % / Investiert {startInvPct} %
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full bg-[#a89b8d]/75 transition-all duration-300"
                      style={{ width: `${startCashPct}%` }}
                    />
                    <div
                      className="h-full bg-[#e0937a] transition-all duration-300"
                      style={{ width: `${startInvPct}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#efe7dd]/70 font-medium">In {safeHorizon} J.</span>
                    <span className="text-[#efe7dd]/85">
                      Rücklagen {endCashPct} % / Investiert {endInvPct} %
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full bg-[#a89b8d]/75 transition-all duration-300"
                      style={{ width: `${endCashPct}%` }}
                    />
                    <div
                      className="h-full bg-[#e0937a] transition-all duration-300"
                      style={{ width: `${endInvPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {growthModel === 'rebalanced' && !capEmergencyFund && (
                <CompactWarningBanner
                  tone="hint"
                  defaultOpenDesktop={true}
                  defaultOpenMobile={false}
                  summary={`${notgWeightPct}\u00a0%-Cash-Quote bremst Rendite`}
                >
                  Durch die feste {notgWeightPct}-%-Quote wandern rechnerisch Teile deiner
                  ETF-/Aktiengewinne ins Tagesgeld (0{'\u00a0'}% Zins). Genau deshalb lohnt sich
                  oben „Notgroschen deckeln“ oder „Frei wachsend“!
                </CompactWarningBanner>
              )}

              <div className="space-y-3">
                {displayEndBuckets.map((b) => {
                  const meta = BUCKET_ORDER.find((m) => m.id === b.id);
                  if (!meta) return null;
                  const base = buckets.find((bk) => bk.id === b.id);
                  const ratePct = base ? base.baseReturnPct : meta.defaultReturn;
                  const barW =
                    b.displayEndEuro > 0 ? Math.max(3, (b.displayEndEuro / maxBucketEnd) * 100) : 0;
                  const isRebalNotg =
                    growthModel === 'rebalanced' && !capEmergencyFund && b.id === 'notgroschen';
                  const isRebalReserve =
                    growthModel === 'rebalanced' && !capEmergencyFund && b.id === 'reserve';
                  return (
                    <div key={b.id} className="space-y-1.5">
                      {/* Mobile (< lg): Einheitliche 2-Zeilen-Struktur — alle 5 Endwerte rechtsbündig auf Zeile 1 */}
                      <div className="lg:hidden print:hidden min-w-0 space-y-1.5 tabular-nums">
                        <div className="flex min-w-0 items-center justify-between gap-2 text-xs">
                          <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-[#efe7dd]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: meta.color }}
                            />
                            <span className="truncate font-medium">{meta.shortName}</span>
                            <span className="shrink-0 whitespace-nowrap text-[10px] text-[#efe7dd]/55">
                              {Math.round(b.startPct)}→{Math.round(b.endPct)}{'\u00a0'}%
                            </span>
                            <span className="shrink-0 whitespace-nowrap text-[9.5px] text-[#efe7dd]/45">
                              ({formatPercent(ratePct, 1, 0)})
                            </span>
                          </span>
                          <strong className="shrink-0 whitespace-nowrap text-xs font-bold text-[#efe7dd]">
                            {formatEuro(b.displayEndEuro)}
                          </strong>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${barW}%`, backgroundColor: meta.color }}
                          />
                        </div>
                        <p className="text-[10.5px] text-[#efe7dd]/60 leading-none">
                          {isRebalNotg ? (
                            <span className="text-[#d8a47f]/90">
                              Einz. {formatEuro(Math.round(b.contribEuro))} → umgesch. {formatSignedEuro(b.displayGainEuro)}
                            </span>
                          ) : isRebalReserve ? (
                            <span className="text-[#d8a47f]/90">
                              Zins &amp; Umsch.: {formatSignedEuro(b.displayGainEuro)}
                            </span>
                          ) : (
                            <span>
                              Zuwachs:{' '}
                              <span
                                className={
                                  b.displayGainEuro >= 0 ? 'text-[#e0937a]' : STATUS_CAUTION.text
                                }
                              >
                                {formatSignedEuro(b.displayGainEuro)}
                              </span>
                            </span>
                          )}
                        </p>
                      </div>

                      {/* Desktop (lg+) & Print: Unverändert */}
                      <div className="hidden lg:block print:block space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
                          <span className="inline-flex items-center gap-2 text-[#efe7dd]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: meta.color }}
                            />
                            <span className="font-medium">{meta.shortName}</span>
                            <span className="text-[10.5px] text-[#efe7dd]/55">
                              {formatPercent(b.startPct, 1, 1)} → {formatPercent(b.endPct, 1, 1)}
                            </span>
                          </span>
                          <span className="whitespace-nowrap">
                            <strong className="text-[#efe7dd]">{formatEuro(b.displayEndEuro)}</strong>
                            {isRebalNotg ? (
                              <span className="ml-1.5 text-[10.5px] text-[#d8a47f]/90">
                                Einz. {formatEuro(Math.round(b.contribEuro))} → umgeschichtet {formatSignedEuro(b.displayGainEuro)}
                              </span>
                            ) : isRebalReserve ? (
                              <span className="ml-1.5 text-[10.5px] text-[#d8a47f]/90">
                                davon Zins &amp; Umschichtung: {formatSignedEuro(b.displayGainEuro)}
                              </span>
                            ) : (
                              <span
                                className={`ml-1.5 text-[10.5px] ${
                                  b.displayGainEuro >= 0 ? 'text-[#e0937a]' : STATUS_CAUTION.text
                                }`}
                              >
                                {formatSignedEuro(b.displayGainEuro)}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${barW}%`, backgroundColor: meta.color }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sum verification + Drift comparison banner */}
              <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs tabular-nums">
                <span className="font-semibold text-[#efe7dd]/80">Summe nach {safeHorizon} J.</span>
                <strong className="text-[#e0937a]">{formatEuro(sumBucketEnds)}</strong>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#111010] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#efe7dd]/75 tabular-nums flex flex-wrap items-center justify-between gap-2">
                <span>
                  {growthModel === 'rebalanced' ? (
                    <>
                      Ohne Rebalancing (frei wachsend):{' '}
                      <strong className="text-[#efe7dd]">{formatEuro(altModelSim.endMid)}</strong>{' '}
                      ({formatSignedEuro(driftDiffEuro)} Drift, da ETFs/Aktien/Krypto schneller
                      wachsen als Cash)
                    </>
                  ) : (
                    <>
                      Mit Rebalancing (fixe %):{' '}
                      <strong className="text-[#efe7dd]">{formatEuro(altModelSim.endMid)}</strong>{' '}
                      (frei wachsend liegt bei {formatSignedEuro(driftDiffEuro)})
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeGrowthModel(growthModel === 'rebalanced' ? 'drifting' : 'rebalanced')
                  }
                  className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
                >
                  {growthModel === 'rebalanced' ? 'Drift anzeigen →' : 'Rebalancing anzeigen →'}
                </button>
              </div>
            </div>

            {/* DEIN WEG ZUM ZIELKAPITAL (SURFACE_TOOL) */}
            <div className={`${SURFACE_TOOL} wb-print-bg-soft lg:col-span-5 p-4 sm:p-5 flex flex-col justify-between gap-4`}>
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  Dein Weg zum Zielkapital
                </h3>

                <div className="rounded-xl border border-white/[0.08] bg-[#110f0e] p-3.5 space-y-2 tabular-nums text-xs">
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[#efe7dd]/65 leading-snug">
                      <span className="min-w-0">Erforderliche Mindest-Rendite</span>
                      <InfoTooltip
                        title="Erforderliche Mindest-Rendite"
                        text="Die jährliche Durchschnittsrendite, die du mit deinem heutigen Startkapital und deiner aktuellen Sparrate bräuchtest, um das Zielkapital exakt im gewählten Horizont zu erreichen."
                      />
                    </span>
                    <strong className="shrink-0 whitespace-nowrap text-[#e0937a]">
                      {requiredReturnInfo.alreadyFunded
                        ? '0,0\u00a0% p.\u00a0a.'
                        : requiredReturnInfo.ratePct !== null
                          ? `ca.\u00a0${formatPercent(requiredReturnInfo.ratePct, 1, 1)}\u00a0p.\u00a0a.`
                          : '>\u00a024\u00a0% p.\u00a0a.'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#efe7dd]/65">Aktuelle Plan-Rendite</span>
                    <strong className="shrink-0 whitespace-nowrap text-[#efe7dd]">
                      {formatPercent(activeBaseReturn, 2, 2)}{'\u00a0'}p.{'\u00a0'}a.
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                    <span className="text-[#efe7dd]/75">
                      {requiredReturnInfo.alreadyFunded || (requiredReturnInfo.gapPct ?? -1) >= 0
                        ? 'Sicherheitspuffer'
                        : 'Lücke'}
                    </span>
                    <strong
                      className={`shrink-0 whitespace-nowrap ${
                        requiredReturnInfo.alreadyFunded || (requiredReturnInfo.gapPct ?? -1) >= 0
                          ? STATUS_POSITIVE.text
                          : STATUS_CAUTION.text
                      }`}
                    >
                      {requiredReturnInfo.alreadyFunded
                        ? 'gedeckt ✓'
                        : requiredReturnInfo.gapPct !== null
                          ? `${formatSignedPercent(requiredReturnInfo.gapPct, 1, 1)}\u00a0p.\u00a0a.`
                          : 'zu groß'}
                    </strong>
                  </div>
                </div>

                {targetReachedInHorizon ? (
                  <div
                    className={`rounded-xl border ${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg} px-3.5 py-3 text-xs leading-relaxed text-[#efe7dd]`}
                  >
                    <strong className={STATUS_POSITIVE.text}>Auf Zielkurs ✓</strong> Dein Plan erreicht{' '}
                    <strong className="tabular-nums">{formatEuro(targetCapital)}</strong> bereits in{' '}
                    <strong className="tabular-nums">
                      Jahr {targetHitInHorizon ?? safeHorizon} ({currentYear + (targetHitInHorizon ?? safeHorizon)})
                    </strong>
                    .
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/55">
                      3 konkrete Hebel
                    </p>

                    <div className="rounded-xl border border-white/[0.08] bg-[#12100f] divide-y divide-white/[0.07]">
                      {/* Hebel 1: Sparrate erhöhen */}
                      <div className="p-3 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold text-[#efe7dd]">
                              1. Sparrate erhöhen
                            </p>
                            {extraMonthlyNeeded !== null && (
                              <InfoTooltip
                                title="In Fundament testen"
                                text="Übernimmt die höhere Sparrate testweise in Tab 01 „Fundament“ – inklusive Rückgängig-Möglichkeit."
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                            {extraMonthlyNeeded !== null ? (
                              <>
                                +{formatEuro(extraMonthlyNeeded)}/Mt.{' '}
                                <span className="whitespace-nowrap">
                                  ({formatEuro(monthlySavings)} →{' '}
                                  {formatEuro(monthlySavings + extraMonthlyNeeded)})
                                </span>
                              </>
                            ) : (
                              'Übersteigt sinnvolle Rate – prüfe Horizont'
                            )}
                          </p>
                        </div>
                        {extraMonthlyNeeded !== null && (
                          <button
                            type="button"
                            onClick={handleApplySavingsLever}
                            className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.22] transition cursor-pointer"
                          >
                            Im Fundament testen
                          </button>
                        )}
                      </div>

                      {/* Hebel 2: Mehr Zeit geben */}
                      <div className="p-3 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs font-semibold text-[#efe7dd]">2. Mehr Zeit geben</p>
                          <p className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                            {extendedTargetHitYear !== null
                              ? `+${Math.max(1, extendedTargetHitYear - safeHorizon)} J. (Ziel J${extendedTargetHitYear} · Alter ${age + extendedTargetHitYear})`
                              : 'Über 60 Jahre entfernt'}
                          </p>
                        </div>
                        {extendedTargetHitYear !== null && extendedTargetHitYear <= 45 && (
                          <button
                            type="button"
                            onClick={() => onChangeHorizonYears(extendedTargetHitYear)}
                            className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.22] transition cursor-pointer"
                          >
                            Horizont auf {extendedTargetHitYear} J. setzen
                          </button>
                        )}
                      </div>

                      {/* Hebel 3: Notgroschen deckeln */}
                      <div className="p-3 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-semibold text-[#efe7dd]">
                              3. Notgroschen deckeln
                            </p>
                            <InfoTooltip
                              title="Notgroschen deckeln"
                              text={`Im Standard-Rebalancing wächst dein Notgroschen fest bei ${notgWeightPct}\u00a0% auf ca.\u00a0${formatEuro(uncappedNotgroschenEnd)} (0\u00a0% Zins). Mit aktiviertem Deckel bleibt er fest bei ${formatEuro(emergencyTargetEuro)} — jeder Überschuss fließt stattdessen in ETFs und erzeugt im Modell ${formatEuro(capBoostEuro)} mehr bis zum Zielhorizont. Jederzeit umkehrbar.`}
                            />
                          </div>
                          <p className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                            {capEmergencyFund ? (
                              <>
                                Notgroschen bei {formatEuro(emergencyTargetEuro)} gedeckelt · aktiv{' '}
                                <span className="whitespace-nowrap">
                                  (+{formatEuro(capBoostEuro)})
                                </span>
                              </>
                            ) : (
                              <>
                                Notgroschen bei {formatEuro(emergencyTargetEuro)} deckeln · Überschuss in ETFs
                              </>
                            )}
                          </p>
                        </div>
                        {!capEmergencyFund && emergencyTargetEuro > 0 && (
                          <button
                            type="button"
                            onClick={() => onChangeCapEmergencyFund(true)}
                            className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.22] transition cursor-pointer"
                          >
                            Deckel aktivieren{' '}
                            <span className="ml-1 whitespace-nowrap">
                              (+{formatEuro(capBoostEuro)})
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('stellschrauben')}
                className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 border-t border-white/[0.08] pt-3 text-xs font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
              >
                <span>Alle Hebel im direkten Vergleich → Stellschrauben</span>
              </button>
            </div>
          </div>
        </div>
        </MobileZonePanel>

      {/* ======================== ZONE 03 · SCHWANKUNGSBREITE, ROADMAP & JAHRESWERTE (gesperrt im Vorschau-Modus) ======================== */}
      {renderLockedSection(
        <MobileZonePanel zoneId="projektion-zone-3" className="space-y-5">
          {/* ======================== ZONE 03 · SCHWANKUNGSBREITE, ROADMAP & JAHRESWERTE ======================== */}
          <div id="projektion-zone-3" className="scroll-mt-28 space-y-5 pt-3 border-t border-white/[0.08]">
            <ZoneHeader
              num="03"
              title="Schwankungsbreite, Roadmap & Jahreswerte"
              className="pt-0"
              right={
                <span className="text-[11px] text-[#efe7dd]/55 tabular-nums">
                  vor Steuern · {showReal ? `real (${formatPercent(safeInflation, 1, 1)} Infl.)` : 'nominal'}
                </span>
              }
            />

            {/* 1. Instant-Monte-Carlo-Korridor */}
            <MobileCollapsibleSection
              eyebrow="03A · MONTE-CARLO-KORRIDOR"
              title="Monte-Carlo-Korridor & Ziel-Wahrscheinlichkeit"
              summary={`500 Pfade · ${safeHorizon}\u00a0J. · Vola ca.\u00a0${formatPercent(activeMcVolPct, 1, 1)}`}
              defaultOpenMobile={true}
            >
            <MonteCarloCard
              startTotal={startTotal}
              monthlySavings={monthlySavings}
              horizonYears={safeHorizon}
              age={age}
              currentYear={currentYear}
              targetCapital={targetCapital}
              baseNominalReturnPct={activeBaseReturn}
              savingsDynamicPct={safeDynamic}
              showReal={showReal}
              inflationPct={safeInflation}
              mixVolatilityPct={portfolioVolPct}
              riskProfile={mcRiskProfile}
              onChangeRiskProfile={setMcRiskProfile}
              onEnableRealMode={() => onChangeShowReal(true)}
              mixGrowthSharePct={mixGrowthSharePct}
              mixCryptoSharePct={mixCryptoSharePct}
              totalContributions={sim.endContrib}
              onNavigateTab={onNavigateTab}
            />
            </MobileCollapsibleSection>

            {/* 2. Meilenstein-Roadmap 2.0 (inkl. Coast FIRE & Zinseszins-Beschleunigung) */}
            <MobileCollapsibleSection
              eyebrow="03B · ROADMAP & COAST FIRE"
              title="6 Etappen bis zum Zielkapital"
              summary={`Coast A${coastTargetAge} · Ziel ${formatAxisEuro(targetCapital)}`}
              defaultOpenMobile={true}
            >
            <div className={`${SURFACE_DATA} wb-card wb-print-bg-soft p-4 sm:p-6 space-y-5`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#e0937a]" />
                    <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                      Meilenstein-Roadmap
                    </h3>
                  </div>
                  <p className="text-xs text-[#efe7dd]/65 tabular-nums">
                    6 chronologische Etappen nach Plan-Kurve ({formatPercent(activeBaseReturn, 2, 2)} p.{'\u00a0'}a.
                    {showReal ? ', real' : ''}, vor Steuern)
                  </p>
                </div>

                {/* Coast-FIRE Ziel-Alter Toggle (z. B. Alter 52 | 60 | 67) */}
                {coastAgeOptions.length > 1 && (
                  <div className="wb-no-print flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.09] bg-[#0f0e0e] p-1 text-[11px]">
                    <span className="px-2 text-[#efe7dd]/55 hidden sm:inline">Coast bis:</span>
                    {coastAgeOptions.map((optAge) => {
                      const active = coastTargetAge === optAge;
                      return (
                        <button
                          key={optAge}
                          type="button"
                          onClick={() => setCoastTargetAgeState(optAge)}
                          aria-pressed={active}
                          className={`min-h-[44px] sm:min-h-[32px] rounded-lg px-2.5 font-semibold tabular-nums transition cursor-pointer ${
                            active
                              ? 'bg-[#e0937a]/20 text-[#f3c1ae] border border-[#e0937a]/45'
                              : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                          }`}
                        >
                          Alter {optAge}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Mobile (< lg): kompakte offene Etappen-Liste in 1 divide-y-Block (~44-48px je Zeile) */}
              <div className="lg:hidden print:hidden rounded-xl border border-white/[0.08] bg-[#100f0f] divide-y divide-white/[0.07] overflow-hidden">
                {roadmapMilestones.map((ms) => {
                  const pctRounded = Math.round(ms.progressPct);
                  const isOpen = openRoadmapKey === ms.key;
                  return (
                    <div key={ms.key}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenRoadmapKey(isOpen ? null : ms.key)}
                        className={`flex min-h-[46px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition cursor-pointer tabular-nums ${
                          ms.reached
                            ? 'bg-[#7ab093]/[0.06]'
                            : ms.isNext
                              ? 'bg-[#e0937a]/[0.06]'
                              : ''
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span
                            className={`flex h-5 w-6 shrink-0 items-center justify-center rounded-md border text-[10px] font-bold ${
                              ms.reached
                                ? 'border-[#7ab093]/60 bg-[#7ab093]/20 text-[#7ab093]'
                                : ms.isNext || ms.isCoast
                                  ? 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#e0937a]'
                                  : 'border-[#e0937a]/20 bg-[#161413] text-[#efe7dd]/65'
                            }`}
                          >
                            {ms.stepNo}
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-[#efe7dd] leading-tight">
                              {ms.title}
                            </span>
                            <span className="block truncate text-[10px] text-[#efe7dd]/55 leading-tight">
                              {ms.amountLabel} · {pctRounded}{'\u00a0'}% heute
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`text-[11px] font-semibold whitespace-nowrap ${
                              ms.reached ? STATUS_POSITIVE.text : ms.isNext ? 'text-[#e0937a]' : 'text-[#efe7dd]/80'
                            }`}
                          >
                            {ms.reached
                              ? 'Erreicht ✓'
                              : ms.years !== null
                                ? `J${ms.years} · A${ms.hitAge}`
                                : '> 60 J.'}
                          </span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/45 transition-transform ${
                              isOpen ? 'rotate-180 text-[#e0937a]' : ''
                            }`}
                          />
                        </div>
                      </button>
                      {isOpen && (
                        <div className="border-t border-white/[0.06] bg-[#141211] px-3 py-2.5 space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
                          {ms.remainingLabel && (
                            <p className="font-medium text-[#efe7dd]/90">{ms.remainingLabel}</p>
                          )}
                          <p className="text-[#efe7dd]/65">{ms.contextLine}</p>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-[#efe7dd]/55">
                              <span>{pctRounded}{'\u00a0'}% heute erreicht</span>
                              <span>
                                {ms.reached
                                  ? 'Erreicht ✓'
                                  : ms.years !== null
                                    ? `Jahr ${ms.years} · ${ms.calendarYear} · Alter ${ms.hitAge}`
                                    : '> 60 Jahre'}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                              <div
                                className={`h-full rounded-full ${
                                  ms.reached ? 'bg-[#7ab093]' : 'bg-[#e0937a]'
                                }`}
                                style={{ width: `${clamp(ms.progressPct, 0, 100)}%` }}
                              />
                            </div>
                          </div>
                          <p className="text-[10.5px] text-[#efe7dd]/55">{ms.tooltipText}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop (lg+) & Print: 6-Karten-Grid unverändert */}
              <div className="hidden lg:grid print:grid grid-cols-3 gap-3">
                {roadmapMilestones.map((ms) => {
                  const pctRounded = Math.round(ms.progressPct);
                  return (
                    <div
                      key={ms.key}
                      className={`rounded-xl border border-solid p-4 flex flex-col justify-between gap-3 transition-colors ${
                        ms.reached
                          ? 'border-[#7ab093]/35 bg-[#121815]/80'
                          : ms.isCoast
                            ? 'border-[#e0937a]/35 bg-[#1a1513]/80'
                            : ms.isNext
                              ? 'border-[#e0937a]/30 bg-[#141211]'
                              : 'border-[#e0937a]/15 bg-[#100f0f]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`flex h-5 w-6 shrink-0 items-center justify-center rounded-md border text-[10px] font-bold tabular-nums ${
                                ms.reached
                                  ? 'border-[#7ab093]/60 bg-[#7ab093]/20 text-[#7ab093]'
                                  : ms.isNext || ms.isCoast
                                    ? 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#e0937a]'
                                    : 'border-[#e0937a]/20 bg-[#161413] text-[#efe7dd]/65'
                              }`}
                            >
                              {ms.stepNo}
                            </span>
                            <span className="text-xs font-bold text-[#efe7dd] leading-snug">
                              {ms.title}
                            </span>
                            <InfoTooltip title={ms.tooltipTitle} text={ms.tooltipText} />
                          </div>
                          {ms.reached ? (
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_POSITIVE.pill}`}
                            >
                              Erreicht ✓
                            </span>
                          ) : ms.isNext ? (
                            <span className="shrink-0 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-2 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                              Nächster Schritt
                            </span>
                          ) : ms.isCoast ? (
                            <span className="shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#f3c1ae]">
                              Freiheits-Meilenstein
                            </span>
                          ) : null}
                        </div>

                        <p className="font-serif-elegant text-lg font-bold text-[#e0937a] tabular-nums">
                          {ms.amountLabel}
                        </p>
                        {ms.remainingLabel && (
                          <p className="text-[11px] font-medium text-[#efe7dd]/75 tabular-nums leading-snug">
                            {ms.remainingLabel}
                          </p>
                        )}
                        <p className="text-[10.5px] text-[#efe7dd]/[0.58] leading-snug tabular-nums">
                          {ms.contextLine}
                        </p>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between gap-2 text-[10.5px] tabular-nums">
                          <span className="text-[#efe7dd]/55">{pctRounded} % heute erreicht</span>
                          <strong className={ms.reached ? STATUS_POSITIVE.text : 'text-[#efe7dd]/90'}>
                            {ms.reached
                              ? 'Erreicht ✓'
                              : ms.years !== null
                                ? `Jahr ${ms.years} · ${ms.calendarYear} · Alter ${ms.hitAge}`
                                : '> 60 Jahre'}
                          </strong>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              ms.reached ? 'bg-[#7ab093]' : 'bg-[#e0937a]'
                            }`}
                            style={{ width: `${clamp(ms.progressPct, 0, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Aha-Zeile: Zinseszins-Beschleunigung */}
              <div className="rounded-xl border border-[#e0937a]/25 bg-[#181412] px-4 py-3 text-xs leading-relaxed text-[#efe7dd]/[0.82] tabular-nums">
                {firstHalfYears === 0 ? (
                  <>
                    Die ersten <strong className="text-[#efe7dd]">{formatEuro(Math.round(targetCapital / 2))}</strong>{' '}
                    hast du bereits hinter dir – dein Zinseszins beschleunigt jetzt den Weg zu{' '}
                    <strong className="text-[#e0937a]">{formatEuro(targetCapital)}</strong>.
                  </>
                ) : firstHalfYears !== null && secondHalfYears !== null ? (
                  <>
                    Die <strong>ersten {formatEuro(Math.round(targetCapital / 2))}</strong> brauchen
                    laut Plan ca. <strong className="text-[#efe7dd]">{firstHalfYears} Jahre</strong> –
                    die <strong>zweiten {formatEuro(Math.round(targetCapital / 2))}</strong> nur noch
                    ca. <strong className="text-[#e0937a]">{secondHalfYears} Jahre</strong>
                    {accelerationYears !== null && accelerationYears > 0
                      ? ` (${accelerationYears} J. schneller durch den Zinseszins).`
                      : '.'}
                  </>
                ) : (
                  <>
                    Mit den aktuellen Annahmen liegt die zweite Hälfte deines Ziels noch über 60
                    Jahre entfernt – prüfe oben Sparrate oder Zeithorizont.
                  </>
                )}
              </div>

            </div>

            {/* Ein ruhiges Abschluss-Band: Vertiefend weiterrechnen (Desktop lg+ & Print) */}
            <div className="wb-no-print hidden lg:block print:block space-y-3 pt-1">
              <ZoneHeader title="Vertiefend weiterrechnen" className="pt-0" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    tab: 'lebensplan' as DashboardTabId,
                    title: 'Lebensplan',
                    desc: 'Gehaltssprung, Auszeit & Spartöpfe',
                  },
                  {
                    tab: 'kosten' as DashboardTabId,
                    title: 'Kosten-Röntgen',
                    desc: 'Fondskosten & Alt-Fonds-Wechsel',
                  },
                  {
                    tab: 'steuern' as DashboardTabId,
                    title: 'Steuern & FIFO',
                    desc: 'Vorabpauschale & Freibeträge',
                  },
                  {
                    tab: 'stresstest' as DashboardTabId,
                    title: 'Stresstest',
                    desc: 'Crash-Szenarien & Erholungsdauer',
                  },
                ].map((link) => (
                  <button
                    key={link.tab}
                    type="button"
                    onClick={() => onNavigateTab(link.tab)}
                    className={`${SURFACE_DATA} group flex min-h-[68px] items-center justify-between gap-3 p-4 text-left hover:border-[#e0937a]/45 transition-colors cursor-pointer`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <span className="block text-xs font-bold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors">
                        {link.title}
                      </span>
                      <span className="block text-[11px] text-[#efe7dd]/60 leading-snug">
                        {link.desc}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a]/70 group-hover:translate-x-0.5 group-hover:text-[#e0937a] transition" />
                  </button>
                ))}
              </div>
            </div>
            </MobileCollapsibleSection>

            {/* 3. Aufklappbare Jahr-für-Jahr-Tabelle + CSV-Export (;) */}
            <div className={`${SURFACE_LEDGER} wb-card wb-print-bg-soft overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setShowYearlyTable((v) => !v)}
                    aria-expanded={showYearlyTable}
                    className="inline-flex min-h-[44px] items-center gap-2 text-xs sm:text-sm font-semibold text-[#efe7dd] hover:text-[#e0937a] transition cursor-pointer"
                  >
                    <Table2 className="h-4 w-4 shrink-0 text-[#e0937a]" />
                    <span>Jahreswerte im Detail anzeigen (J1–J{safeHorizon})</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#efe7dd]/55 transition-transform ${
                        showYearlyTable ? 'rotate-180 text-[#e0937a]' : ''
                      }`}
                    />
                  </button>
                  <InfoTooltip
                    title="Live-Synchronisation"
                    text="Spiegelt exakt dein aktuelles Wachstums-Modell, den Notgroschen-Deckel und die Kaufkraft-Einstellung wider (alle Werte vor Steuern)."
                  />
                </div>

                <div className="wb-no-print grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={handleExportXlsx}
                    disabled={isExportingXlsx}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 sm:px-3.5 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a]/70 hover:bg-[#e0937a]/[0.22] transition cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
                  >
                    {isExportingXlsx ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {isExportingXlsx ? (
                        'Wird erstellt …'
                      ) : (
                        <>
                          <span className="sm:hidden">Excel (.xlsx)</span>
                          <span className="hidden sm:inline">Projektion (.xlsx)</span>
                        </>
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121110] px-3 text-[11px] font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      <span className="sm:hidden">CSV</span>
                      <span className="hidden sm:inline">Rohdaten CSV</span>
                    </span>
                  </button>
                </div>
              </div>

              {showYearlyTable && (
                <div className="border-t border-white/[0.08] space-y-2 pb-3">
                  <p className="px-4 pt-3 sm:px-5 text-[11px] text-[#efe7dd]/60">
                    Alle Werte vor Steuern (entsprechend deinem gewählten Wachstums-Modell &amp;
                    Kaufkraft-Schalter).
                  </p>
                  {/* Mobile (< md): kompakte Jahres-Kartenliste ohne horizontales Scrollen */}
                  <div className="md:hidden divide-y divide-white/[0.06] border-t border-white/[0.08]">
                    {sim.series.slice(1).map((pt) => {
                      const cashPct = Math.round(clamp(pt.cashPct, 0, 100));
                      const invPct = Math.max(0, 100 - cashPct);
                      const isEndRow = pt.year === safeHorizon;
                      const gainEuro = Math.round(pt.mid - pt.contrib);
                      return (
                        <div
                          key={pt.year}
                          className={`px-4 py-3 space-y-1.5 tabular-nums ${
                            isEndRow ? 'bg-[#e0937a]/[0.07]' : ''
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="min-w-0 text-xs">
                              <strong className="font-semibold text-[#efe7dd]">
                                J{pt.year} · {currentYear + pt.year}
                              </strong>
                              <span className="ml-1.5 text-[11px] text-[#efe7dd]/60">
                                Alter {age + pt.year}
                              </span>
                            </div>
                            <strong className="shrink-0 text-sm font-bold text-[#e0937a]">
                              {formatEuro(pt.mid)}
                            </strong>
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/70">
                            <span>Eingezahlt: {formatEuro(pt.contrib)}</span>
                            <span className="text-right">
                              Ertrag:{' '}
                              <span className={gainEuro >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                                {formatSignedEuro(gainEuro)}
                              </span>
                            </span>
                            <span>Rate: {formatEuro(pt.monthlySave)}/Mt.</span>
                            <span className="text-right">
                              Mix: {cashPct} % / {invPct} %
                            </span>
                            <span className="col-span-2 text-[10.5px] text-[#efe7dd]/55">
                              Spanne: {formatEuro(pt.low)} – {formatEuro(pt.high)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop (>= md): volle 9-spaltige Jahrestabelle */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[780px] border-collapse text-xs tabular-nums">
                      <thead>
                        <tr className="border-y border-white/[0.08] bg-[#0e0d0d] text-left text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55">
                          <th className="px-4 py-2.5 font-semibold">Jahr</th>
                          <th className="px-3 py-2.5 font-semibold">Kalenderjahr</th>
                          <th className="px-3 py-2.5 font-semibold">Alter</th>
                          <th className="px-3 py-2.5 text-right font-semibold">Sparrate / Mt.</th>
                          <th className="px-3 py-2.5 text-right font-semibold">Eingezahlt kum.</th>
                          <th className="px-3 py-2.5 text-right font-semibold">Vorsichtig</th>
                          <th className="px-3 py-2.5 text-right font-semibold text-[#e0937a]">Plan</th>
                          <th className="px-3 py-2.5 text-right font-semibold text-[#7ab093]">
                            Optimistisch
                          </th>
                          <th className="px-4 py-2.5 text-right font-semibold">
                            Asset-Mix (Cash / Inv.)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {sim.series.slice(1).map((pt) => {
                          const cashPct = Math.round(clamp(pt.cashPct, 0, 100));
                          const invPct = Math.max(0, 100 - cashPct);
                          const isEndRow = pt.year === safeHorizon;
                          return (
                            <tr
                              key={pt.year}
                              className={isEndRow ? 'bg-[#e0937a]/[0.06]' : 'hover:bg-white/[0.02]'}
                            >
                              <td className="px-4 py-2.5 font-medium text-[#efe7dd]/80">
                                J{pt.year}
                              </td>
                              <td className="px-3 py-2.5 text-[#efe7dd]/70">
                                {currentYear + pt.year}
                              </td>
                              <td className="px-3 py-2.5 text-[#efe7dd]/70">{age + pt.year}</td>
                              <td className="px-3 py-2.5 text-right text-[#efe7dd]/80">
                                {formatEuro(pt.monthlySave)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-[#efe7dd]/75">
                                {formatEuro(pt.contrib)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-[#efe7dd]/70">
                                {formatEuro(pt.low)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold text-[#e0937a]">
                                {formatEuro(pt.mid)}
                              </td>
                              <td
                                className={`px-3 py-2.5 text-right font-medium ${STATUS_POSITIVE.text}`}
                              >
                                {formatEuro(pt.high)}
                              </td>
                              <td className="px-4 py-2.5 text-right text-[#efe7dd]/65 whitespace-nowrap">
                                {cashPct} % / {invPct} %
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </MobileZonePanel>
      )}
      <MobileZoneFooterNav tabTitle="Projektion" />
    </div>
    </MobileZoneProvider>
  );
};
export default ProjektionTab;
