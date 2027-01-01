import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Shield,
  Download,
  HelpCircle,
  History,
  Check,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Activity,
  Info,
  Loader2,
} from 'lucide-react';
import { createCsvBlob } from '../utils/mobileExport';
import { InfoTooltip } from './InfoTooltip';
import type { BucketRefillRule } from './BucketStrategyCard';
import {
  BUCKET_CASH_RETURN_PCT,
  BUCKET_RESERVE_RETURN_PCT,
} from './BucketStrategyCard';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import {
  buildExportFileBaseName,
  exportEntnahmeVerlaufXlsx,
  triggerBlobDownload,
} from './exports';

export type WdCapitalSource = 'target' | 'fullFire' | 'gapCapital';
export type WdReturnSource = 'fundament' | 'world7' | 'cautious5';
export type WdDurationYears = 20 | 30 | 40 | 50;
export type WdStrategy = 'fixed' | 'guardrails' | 'vpw';
export type WdChartView = 'timing' | 'strategies' | 'payouts';
export type HistoricalCohortId =
  | 'custom'
  | 'stagflation1966'
  | 'dotcom2000'
  | 'gfc2008'
  | 'calm';

export interface WithdrawalLabCardProps {
  startAge: number;
  capitalEuro: number;
  capitalSourceLabel: string;
  equityReturnPct: number;
  returnSourceLabel: string;
  inflationPct: number;
  wdSwrPct: number;
  wdDurationYears: WdDurationYears;
  wdStrategy: WdStrategy;
  wdUseBuckets: boolean;
  wdUseInflation: boolean;
  wdSpendingSmile: boolean;
  wdCrashYear: number;
  wdCrashDropPct: number;
  wdChartView: WdChartView;
  wdShowReal: boolean;
  bucketCashYears: number;
  bucketReserveYears: number;
  bucketRefillRule: BucketRefillRule;
  onChangeSwrPct: (next: number) => void;
  onChangeDurationYears: (next: WdDurationYears) => void;
  onChangeStrategy: (next: WdStrategy) => void;
  onChangeUseBuckets: (next: boolean) => void;
  onChangeUseInflation: (next: boolean) => void;
  onChangeSpendingSmile: (next: boolean) => void;
  onChangeCrashYear: (next: number) => void;
  onChangeCrashDropPct: (next: number) => void;
  onChangeChartView: (next: WdChartView) => void;
  onChangeShowReal: (next: boolean) => void;
  ownerName?: string;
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

/** Einheitlich k € (ohne Leerzeichen vor k!) und Mio. € für Chart-Achsen & Endwert-Badges. */
const formatAxisEuro = (value: number): string => {
  if (value <= 0) return '0\u00a0€';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)}\u00a0Mio.\u00a0€`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    const digits = k < 10 && k % 1 !== 0 ? 1 : 0;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(k)}k\u00a0€`;
  }
  return `${Math.round(value)}\u00a0€`;
};

/** Kompakte Endwert-Labels (ab 1,0 Mio. € mit 2 Nachkommastellen, z. B. 1,01 Mio. €). */
const formatEndBadgeEuro = (value: number): string => {
  if (value <= 0) return '0\u00a0€';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(m)}\u00a0Mio.\u00a0€`;
  }
  return formatAxisEuro(value);
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string => {
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  const sign = value < 0 ? '\u2212' : '';
  return `${sign}${absFormatted}\u00a0%`;
};

const pvAnnuityFactor = (r: number, nYears: number): number => {
  const n = Math.max(0, nYears);
  if (n === 0) return 0;
  if (Math.abs(r) < 1e-6) return n;
  return (1 - Math.pow(1 + r, -n)) / r;
};

/** Glatte k € / Mio. € Y-Achse ohne krumme Zwischenwerte wie 1,1 Mio. oder 2,1 Mio. */
const buildSmoothYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  const safeMax = Math.max(50_000, rawMax * 1.05);
  const cleanSteps = [
    25_000,
    50_000,
    100_000,
    250_000,
    500_000,
    1_000_000,
    2_500_000,
    5_000_000,
    10_000_000,
    25_000_000,
  ];

  let chosenStep = cleanSteps[cleanSteps.length - 1];
  let chosenCount = 4;

  for (const step of cleanSteps) {
    const count = Math.ceil(safeMax / step);
    if (step === 250_000 && count > 4) continue;
    if (count >= 3 && count <= 5) {
      chosenStep = step;
      chosenCount = count;
      break;
    }
  }

  const niceMax = chosenStep * chosenCount;
  const ticks: number[] = [];
  for (let i = chosenCount; i >= 0; i -= 1) {
    ticks.push(i * chosenStep);
  }
  return { max: niceMax, ticks };
};

/** Glatte Y-Achse für Monats-Auszahlungen (€/Mt.). */
const buildSmoothMonthlyAxis = (
  rawMaxMonthly: number
): { max: number; ticks: number[] } => {
  const safeMax = Math.max(500, rawMaxMonthly * 1.08);
  const cleanSteps = [250, 500, 1000, 1500, 2000, 2500, 5000, 10_000];
  let chosenStep = cleanSteps[cleanSteps.length - 1];
  let chosenCount = 4;

  for (const step of cleanSteps) {
    const count = Math.ceil(safeMax / step);
    if (count >= 3 && count <= 5) {
      chosenStep = step;
      chosenCount = count;
      break;
    }
  }

  const niceMax = chosenStep * chosenCount;
  const ticks: number[] = [];
  for (let i = chosenCount; i >= 0; i -= 1) {
    ticks.push(i * chosenStep);
  }
  return { max: niceMax, ticks };
};

/**
 * Konstruiert D Jahresrenditen mit einem 2-jährigen Crash (-dropPct kumuliert ab crashYear),
 * sodass die geometrische Durchschnittsrendite über alle D Jahre EXAKT targetReturnPct beträgt!
 */
export const buildControlledCrashSeries = (
  durationYears: number,
  targetReturnPct: number,
  crashYear: number,
  crashDropPct: number
): { series: number[]; normalYearPct: number } => {
  const d = Math.max(4, durationYears);
  const g = targetReturnPct / 100;
  const drop = clamp(crashDropPct, 10, 60) / 100;
  const startIdx = clamp(Math.round(crashYear) - 1, 0, d - 2);

  const f1 = Math.pow(1 - drop, 0.6);
  const f2 = Math.pow(1 - drop, 0.4);
  const r1 = f1 - 1;
  const r2 = f2 - 1;

  const totalCompound = Math.pow(1 + g, d);
  const rNorm = Math.pow(totalCompound / (1 - drop), 1 / (d - 2)) - 1;

  const series = Array<number>(d).fill(rNorm);
  series[startIdx] = r1;
  series[startIdx + 1] = r2;
  return { series, normalYearPct: rNorm * 100 };
};

/** Vereinfachte, lokal datierte historische Rendite-Muster (Stand: 01/2026, ohne externe APIs). */
const HISTORICAL_COHORTS: readonly {
  id: Exclude<HistoricalCohortId, 'custom'>;
  title: string;
  period: string;
  shortDesc: string;
  contextNote?: string;
  extraInflationFirst15Pct: number;
  pattern: readonly number[];
}[] = [
  {
    id: 'stagflation1966',
    title: 'Inflation 1966',
    period: 'Stagflation 1966–1982',
    shortDesc: 'Seitwärtsmarkt + hohe Teuerung im ersten Jahrzehnt',
    extraInflationFirst15Pct: 2.2,
    pattern: [
      -0.082, 0.192, 0.085, -0.095, 0.025, 0.118, 0.156, -0.158, -0.264, 0.325,
      0.196, -0.072, 0.054, 0.142, 0.238, -0.049, 0.184, 0.192, 0.048, 0.246,
      0.162, 0.042, 0.148, 0.234, -0.032, 0.228, 0.072, 0.094, 0.012, 0.284,
    ],
  },
  {
    id: 'dotcom2000',
    title: 'Dotcom 2000',
    period: '3 Minusjahre + 2008',
    shortDesc: 'Drei Minusjahre direkt zum Start, danach Finanzkrise',
    extraInflationFirst15Pct: 0,
    pattern: [
      -0.101, -0.13, -0.234, 0.264, 0.09, 0.049, 0.136, 0.035, -0.385, 0.235,
      0.128, 0.005, 0.134, 0.296, 0.114, -0.007, 0.095, 0.194, -0.062, 0.289,
      0.163, 0.269, -0.194, 0.242, 0.233, 0.085, 0.072, -0.045, 0.124, 0.092,
    ],
  },
  {
    id: 'gfc2008',
    title: 'Finanzkrise 2008',
    period: 'Tiefer Schock Jahr 1',
    shortDesc: 'Scharfer Einbruch zu Beginn, rasche Stabilisierung',
    contextNote: 'Nach 2008 folgte historisch ein sehr starker Aufschwung.',
    extraInflationFirst15Pct: 0,
    pattern: [
      -0.385, 0.235, 0.128, 0.005, 0.134, 0.296, 0.114, -0.007, 0.095, 0.194,
      -0.062, 0.289, 0.163, 0.269, -0.194, 0.242, 0.233, 0.075, 0.068, -0.055,
      0.118, 0.094, 0.062, -0.038, 0.112, 0.084, 0.072, 0.058, -0.042, 0.106,
    ],
  },
  {
    id: 'calm',
    title: 'Ruhige Jahre',
    period: 'Milde Schwankung',
    shortDesc: 'Stetiger Aufschwung mit normalen kleinen Rücksetzern',
    extraInflationFirst15Pct: 0,
    pattern: [],
  },
];

const buildCalmCycleSeries = (
  durationYears: number,
  targetReturnPct: number
): number[] => {
  const g = targetReturnPct / 100;
  const offsets = [0.035, 0.018, -0.028, 0.042, 0.01, -0.018, 0.026, -0.032];
  const raw = Array.from(
    { length: durationYears },
    (_, i) => g + offsets[i % offsets.length]
  );
  const prod = raw.reduce((acc, r) => acc * (1 + r), 1);
  const actualGeo = Math.pow(prod, 1 / durationYears);
  const scale = (1 + g) / actualGeo;
  return raw.map((r) => (1 + r) * scale - 1);
};

const expandCohortSeries = (
  cohortId: Exclude<HistoricalCohortId, 'custom'>,
  durationYears: number,
  targetReturnPct: number
): { returns: number[]; extraInflFirst15: number } => {
  if (cohortId === 'calm') {
    return {
      returns: buildCalmCycleSeries(durationYears, targetReturnPct),
      extraInflFirst15: 0,
    };
  }
  const found = HISTORICAL_COHORTS.find((c) => c.id === cohortId)!;
  const res: number[] = [];
  for (let i = 0; i < durationYears; i += 1) {
    res.push(found.pattern[i % found.pattern.length]);
  }
  return {
    returns: res,
    extraInflFirst15: found.extraInflationFirst15Pct,
  };
};

const getSpendingSmileFactor = (year1Indexed: number, enabled: boolean): number => {
  if (!enabled) return 1.0;
  if (year1Indexed <= 10) return 1.1; // +10 % Aktiv / Reisen
  if (year1Indexed <= 19) return 0.85; // -15 % Ruhigere Mitte
  return 1.05; // +5 % Gesundheit / Pflege ab Jahr 20+
};

export interface SimYearPoint {
  year: number;
  marketReturn: number;
  withdrawalAnnual: number;
  endBalance: number;
  cashEnd: number;
  reserveEnd: number;
  equityEnd: number;
  /** Kumulierter Kaufkraft-Deflator seit Ruhestands-Beginn (1.0 bei Start) */
  deflator: number;
}

export interface SimRunResult {
  points: SimYearPoint[];
  endBalance: number;
  endBalanceReal: number;
  depleteYear: number | null;
  minAnnualWithdrawal: number;
  minRealAnnualWithdrawal: number;
}

/**
 * Einheitlicher Jahres-Simulator für alle 3 Entnahme-Strategien, optional mit 3-Töpfe-Puffer.
 */
export const runWithdrawalSimulation = (params: {
  startCapital: number;
  initialSwrPct: number;
  returns: number[];
  strategy: WdStrategy;
  useInflation: boolean;
  baseInflationPct: number;
  extraInflationFirst15Pct?: number;
  spendingSmile: boolean;
  useBuckets: boolean;
  bucketCashYears: number;
  bucketReserveYears: number;
  bucketRefillRule: BucketRefillRule;
}): SimRunResult => {
  const {
    startCapital,
    initialSwrPct,
    returns,
    strategy,
    useInflation,
    baseInflationPct,
    extraInflationFirst15Pct = 0,
    spendingSmile,
    useBuckets,
    bucketCashYears,
    bucketReserveYears,
    bucketRefillRule,
  } = params;

  const d = returns.length;
  const swr = clamp(initialSwrPct, 1, 15) / 100;
  const initialAnnualWd = startCapital * swr;
  const rCash = BUCKET_CASH_RETURN_PCT / 100;
  const rRes = BUCKET_RESERVE_RETURN_PCT / 100;

  let b1 = useBuckets
    ? Math.min(startCapital, initialAnnualWd * clamp(bucketCashYears, 0, 4))
    : 0;
  let b2 = useBuckets
    ? Math.min(
        Math.max(0, startCapital - b1),
        initialAnnualWd * clamp(bucketReserveYears, 0, 6)
      )
    : 0;
  let b3 = Math.max(0, startCapital - b1 - b2);

  let equityHighWater = b3;
  let depleteYear: number | null = null;
  let minAnnualWd = initialAnnualWd;
  let minRealAnnualWd = initialAnnualWd;

  let runningBaseWd = initialAnnualWd;
  let inflIndex = 1.0;
  let realDeflator = 1.0;

  const basePvAnchor = pvAnnuityFactor(0.035, d + 8);

  const points: SimYearPoint[] = [
    {
      year: 0,
      marketReturn: 0,
      withdrawalAnnual: initialAnnualWd * getSpendingSmileFactor(1, spendingSmile),
      endBalance: startCapital,
      cashEnd: b1,
      reserveEnd: b2,
      equityEnd: b3,
      deflator: 1.0,
    },
  ];

  for (let y = 1; y <= d; y += 1) {
    const rMarket = returns[y - 1];
    const smile = getSpendingSmileFactor(y, spendingSmile);
    const totalStart = b1 + b2 + b3;

    const rawInflRate =
      (clamp(baseInflationPct, 0, 8) +
        (y <= 15 ? extraInflationFirst15Pct : 0)) /
      100;
    const yearInflRate = useInflation ? rawInflRate : 0;

    if (y > 1) {
      inflIndex *= 1 + yearInflRate;
    }
    const startOfYearDeflator = realDeflator;

    let desiredWd = 0;

    if (totalStart <= 0.5) {
      desiredWd = 0;
      if (depleteYear === null) depleteYear = y;
    } else if (strategy === 'fixed') {
      desiredWd = initialAnnualWd * inflIndex * smile;
    } else if (strategy === 'guardrails') {
      if (y > 1) {
        const prevMarket = returns[y - 2];
        if (useInflation && prevMarket >= 0) {
          runningBaseWd *= 1 + yearInflRate;
        }
        const curRate = (runningBaseWd * smile) / totalStart;
        if (curRate > swr * 1.2 || prevMarket < -0.08) {
          const floorWd = initialAnnualWd * inflIndex * 0.52;
          runningBaseWd = Math.max(floorWd, runningBaseWd * 0.9);
        } else if (curRate < swr * 0.8 && prevMarket > 0.04) {
          runningBaseWd *= 1.1;
        }
      }
      desiredWd = runningBaseWd * smile;
    } else {
      const remHorizonWithTail = d - y + 1 + 8;
      const curPv = pvAnnuityFactor(0.035, remHorizonWithTail);
      const rawVpwRate = swr * (basePvAnchor / Math.max(1, curPv)) * smile;
      const vpwRate = clamp(rawVpwRate, 0.022, 0.24);
      desiredWd = totalStart * vpwRate;
    }

    const actualWd = Math.min(totalStart, Math.max(0, desiredWd));
    if (totalStart > 0.5) {
      minAnnualWd = Math.min(minAnnualWd, actualWd);
      minRealAnnualWd = Math.min(minRealAnnualWd, actualWd / startOfYearDeflator);
    } else {
      minAnnualWd = 0;
      minRealAnnualWd = 0;
    }

    if (!useBuckets) {
      const rem = totalStart - actualWd;
      if (rem <= 0.5 && depleteYear === null) {
        depleteYear = y;
      }
      b3 = Math.max(0, rem * (1 + rMarket));
      b1 = 0;
      b2 = 0;
    } else {
      const take1 = Math.min(b1, actualWd);
      const remAfter1 = actualWd - take1;
      const take2 = Math.min(b2, remAfter1);
      const remAfter2 = remAfter1 - take2;
      const take3 = Math.min(b3, remAfter2);

      b1 -= take1;
      b2 -= take2;
      b3 -= take3;

      if (b1 + b2 + b3 <= 0.5 && depleteYear === null) {
        depleteYear = y;
      }

      b1 = Math.max(0, b1 * (1 + rCash));
      b2 = Math.max(0, b2 * (1 + rRes));
      b3 = Math.max(0, b3 * (1 + rMarket));

      const targetCash = actualWd * clamp(bucketCashYears, 0, 4);
      const targetRes = actualWd * clamp(bucketReserveYears, 0, 6);

      if (bucketRefillRule === 'annual') {
        const needCash = Math.max(0, targetCash - b1);
        const pullCash = Math.min(b3, needCash);
        b1 += pullCash;
        b3 -= pullCash;

        const needRes = Math.max(0, targetRes - b2);
        const pullRes = Math.min(b3, needRes);
        b2 += pullRes;
        b3 -= pullRes;
      } else if (bucketRefillRule === 'upYear') {
        if (rMarket > 0 && b3 > equityHighWater) {
          const surplusAbovePeak = b3 - equityHighWater;
          const needCash = Math.max(0, targetCash - b1);
          const pullCash = Math.min(
            b3 * 0.3,
            Math.min(needCash, surplusAbovePeak)
          );
          b1 += pullCash;
          b3 -= pullCash;
        } else if (b1 < actualWd && b2 > 0 && rMarket <= 0) {
          const shift = Math.min(b2, Math.max(0, actualWd - b1));
          b1 += shift;
          b2 -= shift;
        }
      } else {
        if (b1 <= 1) {
          if (rMarket >= 0 && b3 > targetCash) {
            const pull = Math.min(b3 * 0.3, targetCash);
            b1 += pull;
            b3 -= pull;
          } else if (b2 > 0) {
            const shift = Math.min(b2, Math.max(actualWd, targetCash * 0.5));
            b1 += shift;
            b2 -= shift;
          }
        }
      }

      equityHighWater = Math.max(equityHighWater, b3);
    }

    realDeflator *= 1 + rawInflRate;

    const endTotal = b1 + b2 + b3;
    if (endTotal <= 0.5 && depleteYear === null) {
      depleteYear = y;
    }

    points.push({
      year: y,
      marketReturn: rMarket,
      withdrawalAnnual: actualWd,
      endBalance: endTotal,
      cashEnd: b1,
      reserveEnd: b2,
      equityEnd: b3,
      deflator: realDeflator,
    });
  }

  const lastPt = points[points.length - 1];
  return {
    points,
    endBalance: lastPt.endBalance,
    endBalanceReal: lastPt.endBalance / lastPt.deflator,
    depleteYear,
    minAnnualWithdrawal: minAnnualWd,
    minRealAnnualWithdrawal: minRealAnnualWd,
  };
};

/** Deterministischer Seed-PRNG (Mulberry32) für 500 reproduzierbare Ruhestands-Läufe im Browser. */
const createMulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Erzeugt 500 deterministische Pfad-Matrizen der Länge D mit geometrischem Median = equityReturnPct. */
const generate500ReturnPaths = (
  durationYears: number,
  equityReturnPct: number
): number[][] => {
  const rand = createMulberry32(20260909 + durationYears * 97);
  const g = Math.max(0.01, equityReturnPct / 100);
  const muLog = Math.log(1 + g);
  const sigma =
    equityReturnPct >= 6.5 ? 0.155 : equityReturnPct <= 5.2 ? 0.118 : 0.138;

  const paths: number[][] = [];
  for (let run = 0; run < 500; run += 1) {
    const seq: number[] = [];
    for (let y = 0; y < durationYears; y += 2) {
      const u1 = Math.max(1e-7, rand());
      const u2 = rand();
      const mag = Math.sqrt(-2.0 * Math.log(u1));
      const z0 = mag * Math.cos(2.0 * Math.PI * u2);
      const z1 = mag * Math.sin(2.0 * Math.PI * u2);

      seq.push(clamp(Math.exp(muLog + sigma * z0) - 1, -0.52, 0.65));
      if (y + 1 < durationYears) {
        seq.push(clamp(Math.exp(muLog + sigma * z1) - 1, -0.52, 0.65));
      }
    }
    paths.push(seq);
  }
  return paths;
};

interface EndBadgeItem {
  id: string;
  label: string;
  color: string;
  rawTopPct: number;
  topPx: number;
}

/** Löst Überlappungen der rechten Endwert-Labels innerhalb der Chart-Höhe auf. */
const resolveEndBadges = (
  items: Omit<EndBadgeItem, 'topPx'>[],
  chartHeightPx: number,
  minGapPx = 24
): EndBadgeItem[] => {
  const sorted = items
    .map((it) => ({
      ...it,
      topPx: clamp((it.rawTopPct / 100) * chartHeightPx, 10, chartHeightPx - 12),
    }))
    .sort((a, b) => a.topPx - b.topPx);

  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].topPx - sorted[i - 1].topPx < minGapPx) {
      sorted[i].topPx = sorted[i - 1].topPx + minGapPx;
    }
  }
  const maxBottom = chartHeightPx - 10;
  if (sorted.length > 0 && sorted[sorted.length - 1].topPx > maxBottom) {
    sorted[sorted.length - 1].topPx = maxBottom;
    for (let i = sorted.length - 2; i >= 0; i -= 1) {
      if (sorted[i + 1].topPx - sorted[i].topPx < minGapPx) {
        sorted[i].topPx = Math.max(10, sorted[i + 1].topPx - minGapPx);
      }
    }
  }
  return sorted;
};

const STRATEGIES: readonly {
  id: WdStrategy;
  title: string;
  shortDesc: string;
  color: string;
  tooltip: string;
}[] = [
  {
    id: 'fixed',
    title: 'Fest + Inflation',
    shortDesc: 'Gleiche Kaufkraft jedes Jahr – auch mitten im Crash',
    color: '#e0937a',
    tooltip:
      'Klassische 4-%-Studien-Logik: Du erhöhst deine Start-Entnahme jedes Jahr stur um die Inflation, unabhängig vom Börsenstand. Planbares Budget, aber höchstes Pleite-Risiko bei frühen Crashs.',
  },
  {
    id: 'guardrails',
    title: 'Grenzen (Guardrails)',
    shortDesc: 'Kürzt in schwachen Jahren −10 %, erhöht in starken +10 %',
    color: '#efe7dd',
    tooltip:
      'Vereinfachte Guyton-Klinger-Grenzen: Steigt deine laufende Entnahmequote im Crash um mehr als 20 % über deinen Startwert, verzichtest du auf den Inflationsaufschlag und kürzt um 10 %. In Boom-Phasen erhöhst du um 10 %.',
  },
  {
    id: 'vpw',
    title: 'Variable % (VPW)',
    shortDesc: 'Altersangepasster % vom Restdepot – fällt nie auf 0\u00a0€',
    color: '#7ab093',
    tooltip:
      'Variable Percentage Withdrawal (VPW): Du entnimmst jährlich einen mit dem Alter leicht steigenden Prozentsatz des aktuellen Depotwerts. Rechnerisch kann das Depot niemals auf 0\u00a0€ fallen – dafür schwankt deine Monats-Entnahme mit dem Markt.',
  },
];

export const WithdrawalLabCard: React.FC<WithdrawalLabCardProps> = ({
  startAge,
  capitalEuro,
  capitalSourceLabel,
  equityReturnPct,
  returnSourceLabel,
  inflationPct,
  wdSwrPct,
  wdDurationYears,
  wdStrategy,
  wdUseBuckets,
  wdUseInflation,
  wdSpendingSmile,
  wdCrashYear,
  wdCrashDropPct,
  wdChartView,
  wdShowReal,
  bucketCashYears,
  bucketReserveYears,
  bucketRefillRule,
  onChangeSwrPct,
  onChangeDurationYears,
  onChangeStrategy,
  onChangeUseBuckets,
  onChangeUseInflation,
  onChangeSpendingSmile,
  onChangeCrashYear,
  onChangeCrashDropPct,
  onChangeChartView,
  onChangeShowReal,
  ownerName,
}) => {
  const [isIntroOpen, setIsIntroOpen] = useState(false);
  const [activeCohort, setActiveCohort] = useState<HistoricalCohortId>('custom');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [scrubYear, setScrubYear] = useState<number | null>(null);
  const [isLedgerOpen, setIsLedgerOpen] = useState(false);

  const safeCapital = Math.max(10_000, Math.round(capitalEuro));
  const safeSwrPct = clamp(Math.round(wdSwrPct * 10) / 10, 2.5, 6.0);
  const maxCrashYear = Math.max(1, wdDurationYears - 2);
  const safeCrashYear = clamp(Math.round(wdCrashYear), 1, maxCrashYear);
  const safeDropPct =
    wdCrashDropPct === 20 || wdCrashDropPct === 40 ? wdCrashDropPct : 30;
  const lateCompareYear = clamp(
    Math.round(wdDurationYears * 0.7),
    2,
    maxCrashYear
  );

  const pickVal = (pt: SimYearPoint): number =>
    wdShowReal ? pt.endBalance / pt.deflator : pt.endBalance;

  const pickMonthlyWd = (pt: SimYearPoint): number =>
    (wdShowReal ? pt.withdrawalAnnual / pt.deflator : pt.withdrawalAnnual) / 12;

  // Haupt-Simulationen für alle 3 Chart-Tabs
  const simBundle = useMemo(() => {
    let activeReturns: number[];
    let activeExtraInfl = 0;
    let normalYearPct = equityReturnPct;

    if (activeCohort === 'custom') {
      const built = buildControlledCrashSeries(
        wdDurationYears,
        equityReturnPct,
        safeCrashYear,
        safeDropPct
      );
      activeReturns = built.series;
      normalYearPct = built.normalYearPct;
    } else {
      const exp = expandCohortSeries(
        activeCohort,
        wdDurationYears,
        equityReturnPct
      );
      activeReturns = exp.returns;
      activeExtraInfl = exp.extraInflFirst15;
    }

    const lateBuilt = buildControlledCrashSeries(
      wdDurationYears,
      equityReturnPct,
      lateCompareYear,
      safeDropPct
    );
    const smoothReturns = Array<number>(wdDurationYears).fill(
      equityReturnPct / 100
    );

    const prod = activeReturns.reduce((acc, r) => acc * (1 + r), 1);
    const rawGeoPct = (Math.pow(prod, 1 / wdDurationYears) - 1) * 100;
    const geoAvgPct = Math.round(rawGeoPct * 1e6) / 1e6;

    const commonArgs = {
      startCapital: safeCapital,
      initialSwrPct: safeSwrPct,
      useInflation: wdUseInflation,
      baseInflationPct: inflationPct,
      spendingSmile: wdSpendingSmile,
      bucketCashYears,
      bucketReserveYears,
      bucketRefillRule,
    };

    const earlySim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: wdStrategy,
      returns: activeReturns,
      extraInflationFirst15Pct: activeExtraInfl,
      useBuckets: false,
    });

    const bucketSim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: wdStrategy,
      returns: activeReturns,
      extraInflationFirst15Pct: activeExtraInfl,
      useBuckets: true,
    });

    const lateSim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: wdStrategy,
      returns: lateBuilt.series,
      extraInflationFirst15Pct: 0,
      useBuckets: false,
    });

    const smoothSim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: wdStrategy,
      returns: smoothReturns,
      extraInflationFirst15Pct: 0,
      useBuckets: false,
    });

    // Alle 3 Strategien gleichzeitig für Tab 2 ("Alle 3 Strategien live") & Tab 3 Referenz
    const stratFixedSim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: 'fixed',
      returns: activeReturns,
      extraInflationFirst15Pct: activeExtraInfl,
      useBuckets: wdUseBuckets,
    });
    const stratGuardrailsSim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: 'guardrails',
      returns: activeReturns,
      extraInflationFirst15Pct: activeExtraInfl,
      useBuckets: wdUseBuckets,
    });
    const stratVpwSim = runWithdrawalSimulation({
      ...commonArgs,
      strategy: 'vpw',
      returns: activeReturns,
      extraInflationFirst15Pct: activeExtraInfl,
      useBuckets: wdUseBuckets,
    });

    const toVal = (pt: SimYearPoint) =>
      wdShowReal ? pt.endBalance / pt.deflator : pt.endBalance;
    const toMonthly = (pt: SimYearPoint) =>
      (wdShowReal ? pt.withdrawalAnnual / pt.deflator : pt.withdrawalAnnual) /
      12;

    let rawMaxTiming = safeCapital * 1.08;
    let rawMaxStrats = safeCapital * 1.08;
    let rawMaxMonthly = (safeCapital * (safeSwrPct / 100)) / 12 * 1.15;

    for (let i = 0; i <= wdDurationYears; i += 1) {
      rawMaxTiming = Math.max(
        rawMaxTiming,
        toVal(earlySim.points[i]),
        toVal(lateSim.points[i]),
        toVal(smoothSim.points[i]),
        wdUseBuckets ? toVal(bucketSim.points[i]) : 0
      );
      rawMaxStrats = Math.max(
        rawMaxStrats,
        toVal(stratFixedSim.points[i]),
        toVal(stratGuardrailsSim.points[i]),
        toVal(stratVpwSim.points[i])
      );
      if (i >= 1) {
        rawMaxMonthly = Math.max(
          rawMaxMonthly,
          toMonthly(stratFixedSim.points[i]),
          toMonthly(stratGuardrailsSim.points[i]),
          toMonthly(stratVpwSim.points[i])
        );
      }
    }

    return {
      earlySim,
      bucketSim,
      lateSim,
      smoothSim,
      stratFixedSim,
      stratGuardrailsSim,
      stratVpwSim,
      geoAvgPct,
      normalYearPct,
      yAxisTiming: buildSmoothYAxis(rawMaxTiming),
      yAxisStrats: buildSmoothYAxis(rawMaxStrats),
      yAxisMonthly: buildSmoothMonthlyAxis(rawMaxMonthly),
    };
  }, [
    activeCohort,
    wdDurationYears,
    equityReturnPct,
    safeCrashYear,
    safeDropPct,
    lateCompareYear,
    safeCapital,
    safeSwrPct,
    wdStrategy,
    wdUseInflation,
    inflationPct,
    wdSpendingSmile,
    bucketCashYears,
    bucketReserveYears,
    bucketRefillRule,
    wdUseBuckets,
    wdShowReal,
  ]);

  // 500 deterministische Ruhestands-Läufe (Überlebens-Quote)
  const monteCarloStats = useMemo(() => {
    const paths = generate500ReturnPaths(wdDurationYears, equityReturnPct);
    const initialRealWd = safeCapital * (safeSwrPct / 100);
    const lowerSwr = Math.max(2.5, Math.round((safeSwrPct - 0.5) * 10) / 10);
    const lowerInitialRealWd = safeCapital * (lowerSwr / 100);

    const evaluateSet = (strat: WdStrategy, ratePct: number, initWd: number) => {
      let survived = 0;
      const runOutcomes: { end: number; depleteYear: number | null }[] = [];
      for (let i = 0; i < paths.length; i += 1) {
        const res = runWithdrawalSimulation({
          startCapital: safeCapital,
          initialSwrPct: ratePct,
          returns: paths[i],
          strategy: strat,
          useInflation: wdUseInflation,
          baseInflationPct: inflationPct,
          spendingSmile: wdSpendingSmile,
          useBuckets: wdUseBuckets,
          bucketCashYears,
          bucketReserveYears,
          bucketRefillRule,
        });
        // Bei VPW fällt das Depot nie auf 0 €, daher gilt ein Lauf als tragfähig bestanden,
        // wenn die reale Kaufkraft der Auszahlung nie unter 50 % des Startniveaus einbricht.
        const passed =
          strat === 'vpw'
            ? res.depleteYear === null &&
              res.minRealAnnualWithdrawal >= initWd * 0.5
            : res.depleteYear === null;
        if (passed) survived += 1;
        runOutcomes.push({
          end: wdShowReal ? res.endBalanceReal : res.endBalance,
          depleteYear: res.depleteYear,
        });
      }
      runOutcomes.sort((a, b) => {
        if (a.end !== b.end) return a.end - b.end;
        if (a.depleteYear !== null && b.depleteYear !== null) {
          return a.depleteYear - b.depleteYear;
        }
        if (a.depleteYear !== null) return -1;
        if (b.depleteYear !== null) return 1;
        return 0;
      });
      const p10Item = runOutcomes[Math.floor(paths.length * 0.1)];
      return {
        passPct: Math.round((survived / paths.length) * 100),
        p10: p10Item?.end ?? 0,
        p10DepleteYear: p10Item?.depleteYear ?? null,
        p50: runOutcomes[Math.floor(paths.length * 0.5)]?.end ?? 0,
        p90: runOutcomes[Math.floor(paths.length * 0.9)]?.end ?? 0,
      };
    };

    const current = evaluateSet(wdStrategy, safeSwrPct, initialRealWd);
    const lowerRateCheck = evaluateSet(
      wdStrategy,
      lowerSwr,
      lowerInitialRealWd
    );
    const altGuardrails =
      wdStrategy !== 'guardrails'
        ? evaluateSet('guardrails', safeSwrPct, initialRealWd)
        : null;
    const refFixed =
      wdStrategy !== 'fixed'
        ? evaluateSet('fixed', safeSwrPct, initialRealWd)
        : null;

    return {
      ...current,
      lowerSwr,
      lowerRatePassPct: lowerRateCheck.passPct,
      guardrailsPassPct: altGuardrails?.passPct ?? current.passPct,
      fixedPassPct: refFixed?.passPct ?? current.passPct,
    };
  }, [
    wdDurationYears,
    equityReturnPct,
    safeCapital,
    safeSwrPct,
    wdStrategy,
    wdUseInflation,
    inflationPct,
    wdSpendingSmile,
    wdUseBuckets,
    bucketCashYears,
    bucketReserveYears,
    bucketRefillRule,
    wdShowReal,
  ]);

  // Live-Urteile für alle 4 historischen Krisen-Karten gleichzeitig
  const cohortVerdicts = useMemo(() => {
    return HISTORICAL_COHORTS.map((c) => {
      const exp = expandCohortSeries(c.id, wdDurationYears, equityReturnPct);
      const run = runWithdrawalSimulation({
        startCapital: safeCapital,
        initialSwrPct: safeSwrPct,
        returns: exp.returns,
        strategy: wdStrategy,
        useInflation: wdUseInflation,
        baseInflationPct: inflationPct,
        extraInflationFirst15Pct: exp.extraInflFirst15,
        spendingSmile: wdSpendingSmile,
        useBuckets: wdUseBuckets,
        bucketCashYears,
        bucketReserveYears,
        bucketRefillRule,
      });

      let status: 'pass' | 'tight' | 'fail' = 'pass';
      let label = 'Bestanden';
      if (run.depleteYear !== null) {
        status = 'fail';
        label = `Pleite in Jahr ${run.depleteYear}`;
      } else if (
        run.endBalanceReal < safeCapital * 0.25 ||
        run.minRealAnnualWithdrawal < safeCapital * (safeSwrPct / 100) * 0.65
      ) {
        status = 'tight';
        label = 'Knapp bestanden';
      }

      return {
        ...c,
        status,
        label,
        displayEndBalance: wdShowReal ? run.endBalanceReal : run.endBalance,
        depleteYear: run.depleteYear,
      };
    });
  }, [
    wdDurationYears,
    equityReturnPct,
    safeCapital,
    safeSwrPct,
    wdStrategy,
    wdUseInflation,
    inflationPct,
    wdSpendingSmile,
    wdUseBuckets,
    bucketCashYears,
    bucketReserveYears,
    bucketRefillRule,
    wdShowReal,
  ]);

  // X-Achsen-Ticks
  const xAxisTicksDesktop = useMemo(() => {
    const step =
      wdDurationYears === 20
        ? 5
        : wdDurationYears === 30
          ? 6
          : wdDurationYears === 40
            ? 8
            : 10;
    const ticks: number[] = [];
    for (let y = 0; y <= wdDurationYears; y += step) {
      ticks.push(y);
    }
    if (ticks[ticks.length - 1] !== wdDurationYears) {
      ticks.push(wdDurationYears);
    }
    return ticks;
  }, [wdDurationYears]);

  const xAxisTicksMobile = useMemo(() => {
    if (wdDurationYears === 20) return [0, 10, 20];
    if (wdDurationYears === 30) return [0, 10, 20, 30];
    if (wdDurationYears === 40) return [0, 20, 40];
    return [0, 25, 50];
  }, [wdDurationYears]);

  // Standardmäßig immer auf dem Endjahr (z. B. Jahr 30 · Alter 97), niemals tot auf Start!
  const effectiveScrubYear =
    scrubYear !== null && scrubYear >= 1 && scrubYear <= wdDurationYears
      ? scrubYear
      : wdDurationYears;

  const focusYear =
    hoveredYear !== null && hoveredYear >= 1 && hoveredYear <= wdDurationYears
      ? hoveredYear
      : effectiveScrubYear;

  const focusEarly = simBundle.earlySim.points[focusYear];
  const focusBucket = simBundle.bucketSim.points[focusYear];
  const focusLate = simBundle.lateSim.points[focusYear];
  const focusStratFixed = simBundle.stratFixedSim.points[focusYear];
  const focusStratGuard = simBundle.stratGuardrailsSim.points[focusYear];
  const focusStratVpw = simBundle.stratVpwSim.points[focusYear];

  const smilePhaseTag = wdSpendingSmile
    ? focusYear <= 10
      ? 'inkl. +10\u00a0% Aktiv-Phase'
      : focusYear <= 19
        ? 'inkl. \u221215\u00a0% Ruhig-Phase'
        : 'inkl. +5\u00a0% Pflege-Phase'
    : null;

  const activeCohortMeta =
    activeCohort !== 'custom'
      ? HISTORICAL_COHORTS.find((c) => c.id === activeCohort)
      : undefined;

  const primaryLineLabel = activeCohortMeta
    ? `Krise: ${activeCohortMeta.title}`
    : `Crash in Jahr ${safeCrashYear}`;

  const activeSurvivalSim = wdUseBuckets
    ? simBundle.bucketSim
    : simBundle.earlySim;

  const earlyEndDisplay = wdShowReal
    ? simBundle.earlySim.endBalanceReal
    : simBundle.earlySim.endBalance;
  const lateEndDisplay = wdShowReal
    ? simBundle.lateSim.endBalanceReal
    : simBundle.lateSim.endBalance;
  const bucketEndDisplay = wdShowReal
    ? simBundle.bucketSim.endBalanceReal
    : simBundle.bucketSim.endBalance;
  const smoothEndDisplay = wdShowReal
    ? simBundle.smoothSim.endBalanceReal
    : simBundle.smoothSim.endBalance;

  const timingDiffDisplay = Math.round(lateEndDisplay - earlyEndDisplay);
  const bucketAdvantageDisplay = Math.round(bucketEndDisplay - earlyEndDisplay);

  const strategyMeta =
    STRATEGIES.find((s) => s.id === wdStrategy) ?? STRATEGIES[0];

  const activeYAxis =
    wdChartView === 'payouts'
      ? simBundle.yAxisMonthly
      : wdChartView === 'strategies'
        ? simBundle.yAxisStrats
        : simBundle.yAxisTiming;

  const buildSvgPath = (pts: SimYearPoint[], maxVal: number): string => {
    return pts
      .map((p, idx) => {
        const x = (p.year / wdDurationYears) * 600;
        const y = 240 - clamp(pickVal(p) / maxVal, 0, 1) * 240;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const buildMonthlyLinePath = (pts: SimYearPoint[], maxVal: number): string => {
    return pts
      .slice(1)
      .map((p, idx) => {
        const x = ((p.year - 0.5) / wdDurationYears) * 600;
        const y = 240 - clamp(pickMonthlyWd(p) / maxVal, 0, 1) * 240;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  // Schattierte Verlust-Fläche zwischen Crash spät und Crash früh für Tab 1
  const shadedTimingAreaPath = useMemo(() => {
    const maxVal = simBundle.yAxisTiming.max;
    const forward = simBundle.lateSim.points.map((p, idx) => {
      const x = (p.year / wdDurationYears) * 600;
      const y = 240 - clamp(pickVal(p) / maxVal, 0, 1) * 240;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    const backward = [...simBundle.earlySim.points]
      .reverse()
      .map((p) => {
        const x = (p.year / wdDurationYears) * 600;
        const y = 240 - clamp(pickVal(p) / maxVal, 0, 1) * 240;
        return `L ${x.toFixed(1)} ${y.toFixed(1)}`;
      });
    return `${forward.join(' ')} ${backward.join(' ')} Z`;
  }, [
    simBundle.yAxisTiming.max,
    simBundle.lateSim.points,
    simBundle.earlySim.points,
    wdDurationYears,
    wdShowReal,
  ]);

  // Kollisionsfreie rechte Endwert-Labels für Tab 1 & Tab 2
  const rightEndBadges = useMemo(() => {
    if (wdChartView === 'payouts') return [];
    const maxVal = activeYAxis.max;
    const toPct = (v: number) => 100 - clamp(v / maxVal, 0, 1) * 100;

    if (wdChartView === 'timing') {
      const raw: Omit<EndBadgeItem, 'topPx'>[] = [
        {
          id: 'early',
          label:
            simBundle.earlySim.depleteYear !== null
              ? `0\u00a0€ (J.${simBundle.earlySim.depleteYear})`
              : formatEndBadgeEuro(earlyEndDisplay),
          color: '#e0937a',
          rawTopPct: toPct(earlyEndDisplay),
        },
        {
          id: 'late',
          label:
            simBundle.lateSim.depleteYear !== null
              ? `0\u00a0€ (J.${simBundle.lateSim.depleteYear})`
              : formatEndBadgeEuro(lateEndDisplay),
          color: '#e5dcd0',
          rawTopPct: toPct(lateEndDisplay),
        },
        {
          id: 'smooth',
          label: formatEndBadgeEuro(smoothEndDisplay),
          color: '#8f96a3',
          rawTopPct: toPct(smoothEndDisplay),
        },
      ];
      if (wdUseBuckets) {
        raw.push({
          id: 'bucket',
          label:
            simBundle.bucketSim.depleteYear !== null
              ? `0\u00a0€ (J.${simBundle.bucketSim.depleteYear})`
              : formatAxisEuro(bucketEndDisplay),
          color: '#7ab093',
          rawTopPct: toPct(bucketEndDisplay),
        });
      }
      return resolveEndBadges(raw, 272, 25);
    }

    const fixedEnd = wdShowReal
      ? simBundle.stratFixedSim.endBalanceReal
      : simBundle.stratFixedSim.endBalance;
    const guardEnd = wdShowReal
      ? simBundle.stratGuardrailsSim.endBalanceReal
      : simBundle.stratGuardrailsSim.endBalance;
    const vpwEnd = wdShowReal
      ? simBundle.stratVpwSim.endBalanceReal
      : simBundle.stratVpwSim.endBalance;

    return resolveEndBadges(
      [
        {
          id: 'fixed',
          label:
            simBundle.stratFixedSim.depleteYear !== null
              ? `0\u00a0€ (J.${simBundle.stratFixedSim.depleteYear})`
              : formatAxisEuro(fixedEnd),
          color: '#e0937a',
          rawTopPct: toPct(fixedEnd),
        },
        {
          id: 'guardrails',
          label:
            simBundle.stratGuardrailsSim.depleteYear !== null
              ? `0\u00a0€ (J.${simBundle.stratGuardrailsSim.depleteYear})`
              : formatAxisEuro(guardEnd),
          color: '#efe7dd',
          rawTopPct: toPct(guardEnd),
        },
        {
          id: 'vpw',
          label: formatAxisEuro(vpwEnd),
          color: '#7ab093',
          rawTopPct: toPct(vpwEnd),
        },
      ],
      272,
      26
    );
  }, [
    wdChartView,
    activeYAxis.max,
    simBundle,
    earlyEndDisplay,
    lateEndDisplay,
    smoothEndDisplay,
    bucketEndDisplay,
    wdUseBuckets,
    wdShowReal,
  ]);

  const [isExportingXlsx, setIsExportingXlsx] = useState<boolean>(false);

  const handleExportXlsx = async () => {
    if (isExportingXlsx) return;
    setIsExportingXlsx(true);
    try {
      const xlsxRows = Array.from({ length: wdDurationYears }, (_, idx) => {
        const y = idx + 1;
        const ePt = simBundle.earlySim.points[y];
        const bPt = simBundle.bucketSim.points[y];
        const activePt = wdUseBuckets ? bPt : ePt;
        const activeWdAnnual = wdShowReal
          ? activePt.withdrawalAnnual / activePt.deflator
          : activePt.withdrawalAnnual;
        return {
          year: y,
          ageRangeLabel: `${startAge + y - 1} → ${startAge + y}`,
          marketReturnDecimal: ePt.marketReturn,
          withdrawalAnnualEuro: activeWdAnnual,
          withdrawalMonthlyEuro: activeWdAnnual / 12,
          primaryEndBalanceEuro: pickVal(ePt),
          bucketsEndBalanceEuro: pickVal(bPt),
          cashBucketEndEuro: wdShowReal ? bPt.cashEnd / bPt.deflator : bPt.cashEnd,
          reserveBucketEndEuro: wdShowReal ? bPt.reserveEnd / bPt.deflator : bPt.reserveEnd,
          equityBucketEndEuro: wdShowReal ? bPt.equityEnd / bPt.deflator : bPt.equityEnd,
        };
      });
      await exportEntnahmeVerlaufXlsx({
        ownerName,
        durationYears: wdDurationYears,
        startAge,
        startCapitalEuro: safeCapital,
        swrPct: safeSwrPct,
        strategyLabel: strategyMeta.title,
        primaryLineLabel,
        isRealView: wdShowReal,
        inflationPct,
        crashDropPct: safeDropPct,
        crashYear: 1,
        rows: xlsxRows,
      });
    } catch (err) {
      console.error('[Excel-Export] Entnahme-Verlauf fehlgeschlagen:', err);
    } finally {
      setIsExportingXlsx(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Jahr',
      'Alter',
      'Marktrendite (%)',
      'Entnahme / Jahr (€)',
      'Entnahme / Monat (€)',
      `Restdepot (${primaryLineLabel}) (€)`,
      'Restdepot (mit 3-Töpfen) (€)',
      'Topf 1 Cash-Rest (€)',
    ].join(';');

    const rows: string[] = [header];
    for (let y = 1; y <= wdDurationYears; y += 1) {
      const ePt = simBundle.earlySim.points[y];
      const bPt = simBundle.bucketSim.points[y];
      const activePt = wdUseBuckets ? bPt : ePt;
      const activeWd = wdShowReal
        ? activePt.withdrawalAnnual / activePt.deflator
        : activePt.withdrawalAnnual;
      const retFormatted = (ePt.marketReturn * 100)
        .toFixed(2)
        .replace('.', ',');
      rows.push(
        [
          `Jahr ${y}`,
          `${startAge + y - 1} → ${startAge + y}`,
          retFormatted,
          `${Math.round(activeWd)}`,
          `${Math.round(activeWd / 12)}`,
          `${Math.round(pickVal(ePt))}`,
          `${Math.round(pickVal(bPt))}`,
          `${Math.round(wdShowReal ? bPt.cashEnd / bPt.deflator : bPt.cashEnd)}`,
        ].join(';')
      );
    }

    const csvContent = `\uFEFF${rows.join('\r\n')}`;
    const blob = createCsvBlob(csvContent);
    triggerBlobDownload(
      blob,
      `${buildExportFileBaseName('Entnahme-Verlauf', ownerName)}.csv`
    );
  };

  const activePayoutSim =
    wdStrategy === 'guardrails'
      ? simBundle.stratGuardrailsSim
      : wdStrategy === 'vpw'
        ? simBundle.stratVpwSim
        : simBundle.stratFixedSim;

  const crashWindowLeftPct = clamp(
    ((safeCrashYear - 1) / wdDurationYears) * 100,
    1.5,
    74
  );

  return (
    <div className="space-y-6">
      <div className={`wb-card ${SURFACE_STAGE} p-4 sm:p-6 space-y-5`}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Reihenfolge-Risiko &amp; Entnahme-Strategien
            </p>
            <h3 className="wb-print-ink mt-1 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              Reihenfolge-Risiko- &amp; Entnahme-Strategien-Labor
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/[0.68] tabular-nums">
              Startkapital{' '}
              <strong className="text-[#efe7dd]">{formatEuro(safeCapital)}</strong>{' '}
              ({capitalSourceLabel}) · Ø-Rendite{' '}
              <strong className="text-[#e0937a]">
                {formatPercent(simBundle.geoAvgPct, 2, 2)} p.&nbsp;a.
              </strong>{' '}
              ({activeCohortMeta ? activeCohortMeta.title : returnSourceLabel}) ·
              vor Kapitalertragsteuer.
            </p>
          </div>

          <button
            type="button"
            aria-expanded={isIntroOpen}
            onClick={() => setIsIntroOpen((prev) => !prev)}
            className="wb-no-print self-start sm:self-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.08] px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a]/60 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Was ist das Reihenfolge-Risiko?</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                isIntroOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* 1. Aufklappbare Kurz-Erklärung */}
        {isIntroOpen && (
          <div className="rounded-xl border border-[#e0937a]/30 bg-[#171311] px-4 py-3.5 text-xs sm:text-[13px] leading-relaxed text-[#efe7dd]/85">
            Im Aufbau ist ein Crash gut für dich (du kaufst günstig nach).{' '}
            <strong className="text-[#e0937a]">
              In der Entnahme ist er umgekehrt gefährlich:
            </strong>{' '}
            Wenn du im Crash Anteile verkaufen musst, fehlen genau diese Anteile
            später im Aufschwung — obwohl die Durchschnittsrendite über den
            gesamten Zeitraum exakt dieselbe bleibt!
          </div>
        )}

        {/* 2. Interaktive Labor-Steuerung (SURFACE_CONTROL) */}
        <div className={`${SURFACE_CONTROL} p-4 sm:p-5 space-y-5`}>
          {/* Zeile 1: Entnahme-Dauer & Start-Entnahmequote + Inflation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Entnahme-Dauer */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                  <span>Entnahme-Dauer</span>
                  <InfoTooltip
                    title="Horizont für Früh-Ruheständler"
                    text="Die klassische 4-%-Regel wurde nur für 30 Jahre getestet. Wer bereits mit 45 oder 55 in den Ruhestand startet, sollte unbedingt 40 bis 50 Jahre Entnahme-Dauer auf Haltbarkeit prüfen!"
                  />
                </span>
                <strong className="text-[#e0937a]">
                  {wdDurationYears} Jahre (bis Alter {startAge + wdDurationYears})
                </strong>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {([20, 30, 40, 50] as const).map((dur) => {
                  const active = wdDurationYears === dur;
                  return (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => {
                        onChangeDurationYears(dur);
                        setScrubYear(null);
                        if (safeCrashYear > dur - 2) {
                          onChangeCrashYear(Math.max(1, dur - 2));
                        }
                      }}
                      className={`min-h-[44px] rounded-xl border text-xs font-bold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      {dur} J.
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start-Entnahmequote + Toggle Inflation ausgleichen */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                  <span>Start-Entnahmequote</span>
                  <InfoTooltip
                    title="Start-Entnahmequote im Stresstest"
                    text="Synchron mit dem Quellen-Steuerband und dem 3-Töpfe-Puffer oben. Teste frei zwischen 2,5 % und 6,0 %, ab welcher Quote dein Depot unter verschiedenen Strategien kritisch wird."
                  />
                </span>
                <strong
                  className={
                    safeSwrPct > 4.5 ? STATUS_CAUTION.text : 'text-[#e0937a]'
                  }
                >
                  {formatPercent(safeSwrPct, 1, 1)} (
                  {formatEuro((safeCapital * safeSwrPct) / 100)}/J. ·{' '}
                  {formatEuro((safeCapital * safeSwrPct) / 100 / 12)}/Mt.)
                </strong>
              </div>

              <input
                type="range"
                min={2.5}
                max={6.0}
                step={0.1}
                aria-label="Start-Entnahmequote im Entnahme-Labor"
                value={safeSwrPct}
                onChange={(e) =>
                  onChangeSwrPct(Math.round(Number(e.target.value) * 10) / 10)
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    ((safeSwrPct - 2.5) / 3.5) * 100
                  }%, #252322 ${
                    ((safeSwrPct - 2.5) / 3.5) * 100
                  }%, #252322 100%)`,
                }}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex gap-3 text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                  <span>2,5&nbsp;% sicher</span>
                  <span>4,0&nbsp;% klassisch</span>
                  <span>6,0&nbsp;% Stresstest</span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={wdUseInflation}
                  onClick={() => onChangeUseInflation(!wdUseInflation)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold tabular-nums transition cursor-pointer ${
                    wdUseInflation
                      ? 'border-[#7ab093]/40 bg-[#7ab093]/[0.12] text-[#7ab093]'
                      : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35'
                  }`}
                >
                  <span>
                    Inflation ausgleichen ({formatPercent(inflationPct, 1, 1)}{' '}
                    p.&nbsp;a.)
                  </span>
                  <span
                    className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
                      wdUseInflation ? 'bg-[#7ab093]' : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-[#111111] transition-transform ${
                        wdUseInflation ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Zeile 2: Crash-Zeitpunkt (Alter 67->68!) + Crash-Tiefe + 3-Töpfe-Schutz-Toggle */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-white/[0.08] items-start">
            {/* Crash-Zeitpunkt Slider */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                  <span>Crash-Zeitpunkt im Ruhestand</span>
                  <InfoTooltip
                    title="Timing-Effekt live verschieben"
                    text="Ziehe den zweijährigen Markteinbruch von Jahr 1 nach hinten Richtung Ruhestands-Mitte oder -Ende. Die Durchschnittsrendite bleibt identisch – aber dein Endvermögen verändert sich dramatisch!"
                  />
                </span>
                <strong className="text-[#e0937a] whitespace-nowrap">
                  Jahr {safeCrashYear} (Alter {startAge + safeCrashYear - 1}→
                  {startAge + safeCrashYear})
                </strong>
              </div>

              <input
                type="range"
                min={1}
                max={maxCrashYear}
                step={1}
                aria-label="Crash-Zeitpunkt in Ruhestandsjahren"
                value={safeCrashYear}
                onChange={(e) => {
                  if (activeCohort !== 'custom') setActiveCohort('custom');
                  onChangeCrashYear(Number(e.target.value));
                }}
                className="wb-slider"
                style={{
                  background:
                    maxCrashYear > 1
                      ? `linear-gradient(to right, #e0937a 0%, #e0937a ${
                          ((safeCrashYear - 1) / (maxCrashYear - 1)) * 100
                        }%, #252322 ${
                          ((safeCrashYear - 1) / (maxCrashYear - 1)) * 100
                        }%, #252322 100%)`
                      : '#e0937a',
                }}
              />

              <div className="flex justify-between text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                <span>Jahr 1 (direkt am Start)</span>
                <span>Jahr {Math.round(maxCrashYear / 2)}</span>
                <span>Jahr {maxCrashYear}</span>
              </div>
            </div>

            {/* Crash-Tiefe */}
            <div className="lg:col-span-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                  <span>Crash-Tiefe</span>
                  <InfoTooltip
                    title="Kumulierter 2-Jahres-Rückgang"
                    text="Simuliert einen zweijährigen Bärenmarkt mit −20 %, −30 % oder −40 % Gesamteinbruch, gefolgt von einer Erholung auf deine gewählte Durchschnittsrendite."
                  />
                </span>
                <strong className={STATUS_CAUTION.text}>
                  {'\u2212'}
                  {safeDropPct}&nbsp;%
                </strong>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {([20, 30, 40] as const).map((drop) => {
                  const active =
                    activeCohort === 'custom' && safeDropPct === drop;
                  return (
                    <button
                      key={drop}
                      type="button"
                      onClick={() => {
                        setActiveCohort('custom');
                        onChangeCrashDropPct(drop);
                      }}
                      className={`min-h-[44px] rounded-xl border text-xs font-bold tabular-nums transition cursor-pointer ${
                        active
                          ? `${STATUS_CAUTION.border} bg-[#c96a61]/15 text-[#efe7dd]`
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      {'\u2212'}
                      {drop}&nbsp;%
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggle: Mit meinem 3-Töpfe-Puffer abfedern */}
            <div className="lg:col-span-4 space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                <Shield className="h-3.5 w-3.5 text-[#7ab093]" />
                <span>3-Töpfe-Schutz zuschalten</span>
                <InfoTooltip
                  title="Live-Vergleich mit deinem 3-Töpfe-Puffer"
                  text={`Übernimmt exakt deine Einstellung aus der Karte oben (${bucketCashYears} J. Cash + ${bucketReserveYears} J. Reserve) und blendet die grüne Schutz-Kurve direkt gegen das ungeschützte Depot ein.`}
                />
              </span>

              <button
                type="button"
                role="switch"
                aria-checked={wdUseBuckets}
                onClick={() => onChangeUseBuckets(!wdUseBuckets)}
                className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition cursor-pointer tabular-nums ${
                  wdUseBuckets
                    ? 'border-[#7ab093]/55 bg-[#7ab093]/15 text-[#7ab093]'
                    : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/75 hover:border-[#7ab093]/45'
                }`}
              >
                <span className="leading-snug">
                  Mit meinem 3-Töpfe-Puffer abfedern (
                  {bucketCashYears + bucketReserveYears} J.)
                </span>
                <span
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
                    wdUseBuckets ? 'bg-[#7ab093]' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-[#111111] transition-transform ${
                      wdUseBuckets ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Zeile 3: 3 Entnahme-Strategien + Ausgaben-Verlauf (Spending Smile) */}
          <div className="space-y-4 pt-4 border-t border-white/[0.08]">
            <div className="space-y-2">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/55">
                Aktive Entnahme-Strategie
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
                {STRATEGIES.map((st) => {
                  const active = wdStrategy === st.id;
                  return (
                    <div
                      key={st.id}
                      onClick={() => onChangeStrategy(st.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onChangeStrategy(st.id);
                        }
                      }}
                      className={`flex min-h-[68px] flex-col justify-between rounded-xl border p-3.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.14] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[#efe7dd]">
                          {st.title}
                        </span>
                        <InfoTooltip title={st.title} text={st.tooltip} />
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[#efe7dd]/65">
                        {st.shortDesc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ausgaben-Verlauf (Spending Smile) */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#121110] px-3.5 py-2.5">
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                  <Sparkles className="h-3.5 w-3.5 text-[#e0937a]" />
                  <span>Ausgaben-Verlauf über das Alter</span>
                  <InfoTooltip
                    title="Ruhestands-Lächeln („Spending Smile“)"
                    text="Studien zeigen: Viele Ruheständler geben in den ersten 10 fitten Jahren mehr für Reisen & Hobbys aus (+10 %), leben in der ruhigeren Mitte sparsamer (−15 %) und haben im hohen Alter ab Jahr 20 wieder leicht höhere Gesundheits- und Pflegekosten (+5 %)."
                  />
                </span>
                <p className="text-[11px] text-[#efe7dd]/60">
                  {wdSpendingSmile
                    ? 'Aktiv: Jahre 1–10 +10 % Reisen/Aktiv · Jahre 11–19 −15 % ruhiger · ab Jahr 20 +5 % Gesundheit/Pflege.'
                    : 'Gleichmäßig: Konstante reale Wunsch-Ausgaben in jeder Ruhestandsphase.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeSpendingSmile(false)}
                  className={`min-h-[44px] flex-1 sm:flex-initial rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    !wdSpendingSmile
                      ? 'bg-[#e0937a]/15 border-[#e0937a]/50 text-[#e0937a]'
                      : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                  }`}
                >
                  Gleichmäßig
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSpendingSmile(true)}
                  className={`min-h-[44px] flex-1 sm:flex-initial rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    wdSpendingSmile
                      ? 'bg-[#e0937a]/15 border-[#e0937a]/50 text-[#e0937a]'
                      : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                  }`}
                >
                  Aktiv → Ruhig → Pflege
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ======================== 3. CHAMPIONS-LEAGUE MULTI-TAB CHART STAGE ======================== */}
        <div
          id="withdrawal-lab-chart"
          className={`${SURFACE_DATA} p-4 sm:p-5 space-y-4 scroll-mt-24`}
        >
          {/* 3-Tab-Umschalter + Nominal / Heutige Kaufkraft Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 border-b border-white/[0.08] pb-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'timing' as const, label: '1 · Timing-Vergleich' },
                  { id: 'strategies' as const, label: '2 · Alle 3 Strategien live' },
                  { id: 'payouts' as const, label: '3 · Monats-Auszahlung (€)' },
                ]
              ).map((tab) => {
                const active = wdChartView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeChartView(tab.id)}
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.68] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeCohort !== 'custom' && (
                <button
                  type="button"
                  onClick={() => setActiveCohort('custom')}
                  className="wb-no-print inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-3 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Zurück zu freiem Crash</span>
                </button>
              )}

              <div className="inline-flex rounded-xl border border-white/[0.12] bg-[#0d0c0c] p-1">
                <button
                  type="button"
                  onClick={() => onChangeShowReal(false)}
                  className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    !wdShowReal
                      ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/45'
                      : 'text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  Nominal
                </button>
                <button
                  type="button"
                  onClick={() => onChangeShowReal(true)}
                  className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    wdShowReal
                      ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/45'
                      : 'text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  Heutige Kaufkraft
                </button>
              </div>
            </div>
          </div>

          {/* Legende + Mathe-Erklärung für Normaljahre */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              {wdChartView === 'timing' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                    <span className="h-0.5 w-4 bg-[#e0937a]" />
                    {primaryLineLabel} ({strategyMeta.title})
                  </span>
                  {wdUseBuckets && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#7ab093]">
                      <span className="h-0.5 w-4 bg-[#7ab093]" />+ Mit 3-Töpfen
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/85">
                    <span className="w-4 border-t-2 border-dashed border-[#efe7dd]/85" />
                    Crash spät (Jahr {lateCompareYear})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#8f96a3]">
                    <span className="w-4 border-t border-dotted border-[#8f96a3]" />
                    Glatter Verlauf (ohne Crash)
                  </span>
                </div>
              )}

              {wdChartView === 'strategies' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                    <span className="h-0.5 w-4 bg-[#e0937a]" />
                    Fest + Inflation
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                    <span className="w-4 border-t-2 border-dashed border-[#efe7dd]" />
                    Grenzen (Guardrails)
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#7ab093]">
                    <span className="h-0.5 w-4 bg-[#7ab093]" />
                    Variable % (VPW)
                  </span>
                  <span className="text-[#efe7dd]/55">
                    Szenario: {primaryLineLabel}
                    {wdUseBuckets ? ' · inkl. 3-Töpfe' : ''}
                  </span>
                </div>
              )}

              {wdChartView === 'payouts' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a]" />
                    Monats-Auszahlung ({strategyMeta.title})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#c96a61]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#c96a61]/80" />
                    Crash- / Minusjahr
                  </span>
                  {wdStrategy !== 'vpw' && (
                    <span className="inline-flex items-center gap-1.5 text-[#7ab093]">
                      <span className="w-4 border-t-2 border-dashed border-[#7ab093]" />
                      Vergleich: Variable % (VPW)
                    </span>
                  )}
                </div>
              )}

              {wdChartView === 'timing' && timingDiffDisplay !== 0 && (
                <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10.5px] font-bold text-[#e0937a] whitespace-nowrap">
                  Timing-Lücke:{' '}
                  {timingDiffDisplay > 0
                    ? `\u2212${formatIntDE(Math.abs(timingDiffDisplay))}\u00a0€`
                    : `+${formatIntDE(Math.abs(timingDiffDisplay))}\u00a0€`}
                </span>
              )}
            </div>

            {wdChartView === 'timing' && activeCohort === 'custom' && (
              <p className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[#111010] px-3 py-2 text-[11px] leading-relaxed text-[#efe7dd]/[0.68] tabular-nums">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                <span>
                  Damit <strong className="text-[#efe7dd]">Crash früh</strong> und{' '}
                  <strong className="text-[#efe7dd]">Crash spät</strong> exakt
                  dieselbe{' '}
                  <strong className="text-[#e0937a]">
                    Ø {formatPercent(simBundle.geoAvgPct, 2, 2)}-Jahresrendite
                  </strong>{' '}
                  behalten, liegen die übrigen Normaljahre rechnerisch bei ca.{' '}
                  <strong className="text-[#efe7dd]">
                    {formatPercent(simBundle.normalYearPct, 2, 2)} p.&nbsp;a.
                  </strong>{' '}
                  (2 Crash-Jahre, {Math.max(0, wdDurationYears - 2)}{' '}
                  Normaljahre) — deshalb liegt „Crash spät“ höher als die glatte{' '}
                  {formatPercent(simBundle.geoAvgPct, 2, 2)}-Linie.
                </span>
              </p>
            )}
          </div>

          {/* Chart Stage: Y-Achse + SVG + rechte Endwert-Labels */}
          <div className="flex items-stretch gap-2">
            {/* Glatte HTML-Y-Achse */}
            <div className="flex w-16 sm:w-20 shrink-0 flex-col justify-between text-right text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums py-0.5">
              {activeYAxis.ticks.map((tick) => (
                <span
                  key={tick}
                  className={
                    tick === 0 && wdChartView !== 'payouts'
                      ? 'font-bold text-[#c96a61] whitespace-nowrap'
                      : 'whitespace-nowrap'
                  }
                >
                  {tick === 0 && wdChartView !== 'payouts'
                    ? '0\u00a0€ (Pleite)'
                    : formatAxisEuro(tick)}
                </span>
              ))}
            </div>

            {/* SVG Stage */}
            <div
              className="relative flex-1 h-64 sm:h-[272px] min-w-0"
              onMouseLeave={() => setHoveredYear(null)}
            >
              {/* Crash-Fenster Label oben im Chart (nie abgeschnitten) */}
              {activeCohort === 'custom' && (
                <span
                  style={{ left: `${crashWindowLeftPct}%` }}
                  className="pointer-events-none absolute top-1.5 z-10 rounded-md border border-[#c96a61]/40 bg-[#1a1211]/90 px-1.5 py-0.5 text-[9.5px] font-bold text-[#c96a61] tabular-nums whitespace-nowrap"
                >
                  {'\u2212'}
                  {safeDropPct}&nbsp;% Crash
                </span>
              )}

              <svg
                viewBox="0 0 600 240"
                preserveAspectRatio="none"
                className="block h-full w-full"
                role="img"
                aria-label="Interaktiver Ruhestands- und Entnahme-Chart"
              >
                {/* Sanfte Pleite-Zone am Boden (für Vermögens-Tabs) */}
                {wdChartView !== 'payouts' && (
                  <rect
                    x={0}
                    y={231}
                    width={600}
                    height={9}
                    fill="rgba(201, 106, 97, 0.14)"
                  />
                )}

                {/* Horizontale Gitterlinien */}
                {activeYAxis.ticks.map((tick) => {
                  const yPos = 240 - clamp(tick / activeYAxis.max, 0, 1) * 240;
                  const isZero = tick === 0;
                  return (
                    <line
                      key={tick}
                      x1={0}
                      x2={600}
                      y1={yPos}
                      y2={yPos}
                      stroke={
                        isZero && wdChartView !== 'payouts'
                          ? 'rgba(201, 106, 97, 0.72)'
                          : 'rgba(255, 255, 255, 0.07)'
                      }
                      strokeWidth={isZero && wdChartView !== 'payouts' ? 2 : 1}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}

                {/* Crash-Zeitfenster-Band */}
                {activeCohort === 'custom' && (
                  <rect
                    x={((safeCrashYear - 1) / wdDurationYears) * 600}
                    y={0}
                    width={(2 / wdDurationYears) * 600}
                    height={240}
                    fill="rgba(201, 106, 97, 0.11)"
                  />
                )}

                {/* TAB 1: TIMING-VERGLEICH */}
                {wdChartView === 'timing' && (
                  <>
                    {/* Schattierte Verlust-Fläche zwischen Crash spät und Crash früh */}
                    <path
                      d={shadedTimingAreaPath}
                      fill="rgba(224, 147, 122, 0.11)"
                    />
                    <path
                      d={buildSvgPath(
                        simBundle.smoothSim.points,
                        activeYAxis.max
                      )}
                      fill="none"
                      stroke="#8f96a3"
                      strokeOpacity={0.65}
                      strokeWidth={1.6}
                      strokeDasharray="2 5"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={buildSvgPath(
                        simBundle.lateSim.points,
                        activeYAxis.max
                      )}
                      fill="none"
                      stroke="#e5dcd0"
                      strokeWidth={2.2}
                      strokeDasharray="6 4"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={buildSvgPath(
                        simBundle.earlySim.points,
                        activeYAxis.max
                      )}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth={2.8}
                      vectorEffect="non-scaling-stroke"
                    />
                    {wdUseBuckets && (
                      <path
                        d={buildSvgPath(
                          simBundle.bucketSim.points,
                          activeYAxis.max
                        )}
                        fill="none"
                        stroke="#7ab093"
                        strokeWidth={2.8}
                        vectorEffect="non-scaling-stroke"
                      />
                    )}
                  </>
                )}

                {/* TAB 2: ALLE 3 STRATEGIEN LIVE */}
                {wdChartView === 'strategies' && (
                  <>
                    <path
                      d={buildSvgPath(
                        simBundle.stratFixedSim.points,
                        activeYAxis.max
                      )}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth={2.8}
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={buildSvgPath(
                        simBundle.stratGuardrailsSim.points,
                        activeYAxis.max
                      )}
                      fill="none"
                      stroke="#efe7dd"
                      strokeWidth={2.4}
                      strokeDasharray="6 4"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={buildSvgPath(
                        simBundle.stratVpwSim.points,
                        activeYAxis.max
                      )}
                      fill="none"
                      stroke="#7ab093"
                      strokeWidth={2.8}
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                )}

                {/* TAB 3: MONATS-AUSZAHLUNG (€) ALS BALKEN-/STUFEN-CHART */}
                {wdChartView === 'payouts' && (
                  <>
                    {activePayoutSim.points.slice(1).map((pt) => {
                      const slot = 600 / wdDurationYears;
                      const barW = Math.max(3, slot * 0.72);
                      const x = (pt.year - 1) * slot + (slot - barW) / 2;
                      const mVal = pickMonthlyWd(pt);
                      const h = clamp(mVal / activeYAxis.max, 0, 1) * 240;
                      const y = 240 - h;
                      const isNegMarket = pt.marketReturn < 0;
                      const isFocused = pt.year === focusYear;
                      return (
                        <rect
                          key={pt.year}
                          x={x}
                          y={y}
                          width={barW}
                          height={Math.max(1.5, h)}
                          rx={1.5}
                          fill={
                            mVal <= 0.5
                              ? 'rgba(201, 106, 97, 0.35)'
                              : isNegMarket
                                ? '#c96a61'
                                : '#e0937a'
                          }
                          fillOpacity={isFocused ? 1 : 0.78}
                        />
                      );
                    })}
                    {wdStrategy !== 'vpw' && (
                      <path
                        d={buildMonthlyLinePath(
                          simBundle.stratVpwSim.points,
                          activeYAxis.max
                        )}
                        fill="none"
                        stroke="#7ab093"
                        strokeWidth={2.2}
                        strokeDasharray="5 3"
                        vectorEffect="non-scaling-stroke"
                      />
                    )}
                  </>
                )}

                {/* Interaktive Hover-/Tap-Zonen (Jahr 1..D) */}
                {Array.from({ length: wdDurationYears }, (_, idx) => {
                  const yr = idx + 1;
                  const slot = 600 / wdDurationYears;
                  const x = idx * slot;
                  return (
                    <rect
                      key={yr}
                      x={x}
                      y={0}
                      width={slot}
                      height={240}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredYear(yr)}
                      onClick={() => setScrubYear(yr)}
                    />
                  );
                })}
              </svg>

              {/* Vertikaler Fokus-Crosshair */}
              <div
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/75 transition-all duration-75"
                style={{
                  left: `${
                    wdChartView === 'payouts'
                      ? ((focusYear - 0.5) / wdDurationYears) * 100
                      : (focusYear / wdDurationYears) * 100
                  }%`,
                }}
              />
            </div>

            {/* Direkte rechte Endwert-Labels ohne Überlappung (für Tab 1 & Tab 2) */}
            {rightEndBadges.length > 0 && (
              <div className="hidden sm:block relative w-24 shrink-0 h-[272px] tabular-nums">
                {rightEndBadges.map((b) => (
                  <div
                    key={b.id}
                    style={{ top: `${b.topPx}px` }}
                    className="absolute left-0 right-0 -translate-y-1/2 flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#100f0e]/95 px-2 py-0.5 text-[10.5px] font-bold shadow-sm whitespace-nowrap"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: b.color }}
                    />
                    <span style={{ color: b.color }}>{b.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mobile kompakte Endwert-Leiste (auf < sm, damit SVG maximale Breite behält) */}
          {rightEndBadges.length > 0 && (
            <div className="flex sm:hidden flex-wrap items-center gap-1.5 pl-[72px] text-[10px] tabular-nums">
              <span className="text-[#efe7dd]/50">Endwerte:</span>
              {rightEndBadges.map((b) => (
                <span
                  key={b.id}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#100f0e] px-2 py-0.5 font-bold"
                  style={{ color: b.color }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  {b.label}
                </span>
              ))}
            </div>
          )}

          {/* HTML X-Achse */}
          <div className="flex sm:hidden justify-between pl-[72px] text-[10px] text-[#efe7dd]/65 tabular-nums">
            {xAxisTicksMobile.map((yr) => (
              <div key={yr} className="text-center leading-tight whitespace-nowrap">
                <span className="block font-semibold text-[#efe7dd]/80">
                  {yr === 0 ? 'Start' : `Jahr ${yr}`}
                </span>
                <span className="block text-[9.5px] text-[#efe7dd]/50">
                  Alter {startAge + yr}
                </span>
              </div>
            ))}
          </div>
          <div
            className={`hidden sm:flex justify-between pl-[88px] ${
              rightEndBadges.length > 0 ? 'pr-[104px]' : ''
            } text-[11px] text-[#efe7dd]/65 tabular-nums`}
          >
            {xAxisTicksDesktop.map((yr) => (
              <div key={yr} className="text-center leading-tight whitespace-nowrap">
                <span className="block font-semibold text-[#efe7dd]/80">
                  {yr === 0 ? 'Start' : `Jahr ${yr}`}
                </span>
                <span className="block text-[10px] text-[#efe7dd]/50">
                  Alter {startAge + yr}
                </span>
              </div>
            ))}
          </div>

          {/* Interaktiver Jahres-Scrubber (standardmäßig am Endjahr!) */}
          <div className="wb-no-print flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.07] bg-[#111010] px-3.5 py-2 tabular-nums">
            <span className="text-[11px] font-semibold text-[#efe7dd]/70 whitespace-nowrap">
              Jahres-Fokus:
            </span>
            <input
              type="range"
              min={1}
              max={wdDurationYears}
              step={1}
              aria-label="Jahres-Scrubber für Fokuszeile"
              value={focusYear}
              onChange={(e) => setScrubYear(Number(e.target.value))}
              className="wb-slider flex-1 min-w-[140px]"
              style={{
                background:
                  wdDurationYears > 1
                    ? `linear-gradient(to right, #e0937a 0%, #e0937a ${
                        ((focusYear - 1) / (wdDurationYears - 1)) * 100
                      }%, #252322 ${
                        ((focusYear - 1) / (wdDurationYears - 1)) * 100
                      }%, #252322 100%)`
                    : '#e0937a',
              }}
            />
            <span className="text-xs font-bold text-[#e0937a] whitespace-nowrap">
              Jahr {focusYear} · Alter {startAge + focusYear}
              {focusYear === wdDurationYears ? ' (Endjahr)' : ''}
            </span>
            {focusYear !== wdDurationYears && (
              <button
                type="button"
                onClick={() => setScrubYear(null)}
                className="min-h-[44px] rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
              >
                Zum Endjahr ({wdDurationYears})
              </button>
            )}
          </div>

          {/* Live Fokus-Zeile passend zum aktiven Chart-Tab */}
          {wdChartView === 'strategies' ? (
            <div className="wb-print-bg-soft grid grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-xl border border-white/10 bg-[#0d0c0c] px-3.5 py-3 text-xs tabular-nums">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                  Fokus ({wdShowReal ? 'Kaufkraft' : 'Nominal'})
                </span>
                <strong className="text-sm text-[#efe7dd]">
                  Jahr {focusYear} · Alter {startAge + focusYear}
                </strong>
                {smilePhaseTag && (
                  <span className="mt-1 inline-block rounded-md border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#e0937a] whitespace-nowrap">
                    {smilePhaseTag}
                  </span>
                )}
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#e0937a]">
                  Fest + Inflation
                </span>
                <strong className="text-sm text-[#e0937a]">
                  {focusStratFixed.endBalance <= 0.5
                    ? '0\u00a0€ (leer)'
                    : formatEuro(pickVal(focusStratFixed))}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/80">
                  Grenzen (Guardrails)
                </span>
                <strong className="text-sm text-[#efe7dd]">
                  {focusStratGuard.endBalance <= 0.5
                    ? '0\u00a0€ (leer)'
                    : formatEuro(pickVal(focusStratGuard))}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#7ab093]">
                  Variable % (VPW)
                </span>
                <strong className="text-sm text-[#7ab093]">
                  {formatEuro(pickVal(focusStratVpw))}
                </strong>
              </div>
            </div>
          ) : wdChartView === 'payouts' ? (
            <div className="wb-print-bg-soft grid grid-cols-2 lg:grid-cols-4 gap-2.5 rounded-xl border border-white/10 bg-[#0d0c0c] px-3.5 py-3 text-xs tabular-nums">
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                  Fokus ({wdShowReal ? 'Kaufkraft' : 'Nominal'})
                </span>
                <strong className="text-sm text-[#efe7dd]">
                  Jahr {focusYear} · Alter {startAge + focusYear}
                </strong>
                {smilePhaseTag && (
                  <span className="mt-1 inline-block rounded-md border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#e0937a] whitespace-nowrap">
                    {smilePhaseTag}
                  </span>
                )}
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#e0937a]">
                  Auszahlung ({strategyMeta.title})
                </span>
                <strong className="text-sm text-[#e0937a]">
                  {formatEuro(pickMonthlyWd(activePayoutSim.points[focusYear]))}
                  /Mt.
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                  Marktrendite in Jahr {focusYear}
                </span>
                <strong
                  className={`text-sm ${
                    focusEarly.marketReturn < 0
                      ? STATUS_CAUTION.text
                      : STATUS_POSITIVE.text
                  }`}
                >
                  {focusEarly.marketReturn > 0 ? '+' : ''}
                  {formatPercent(focusEarly.marketReturn * 100, 1, 1)}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#7ab093]">
                  VPW-Auszahlung zum Vergleich
                </span>
                <strong className="text-sm text-[#7ab093]">
                  {formatEuro(pickMonthlyWd(focusStratVpw))}/Mt.
                </strong>
              </div>
            </div>
          ) : (
            <div
              className={`wb-print-bg-soft grid grid-cols-2 ${
                wdUseBuckets ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
              } gap-2.5 rounded-xl border border-white/10 bg-[#0d0c0c] px-3.5 py-3 text-xs tabular-nums`}
            >
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                  Fokus ({wdShowReal ? 'Kaufkraft' : 'Nominal'})
                </span>
                <strong className="text-sm text-[#efe7dd]">
                  Jahr {focusYear} · Alter {startAge + focusYear}
                </strong>
                {smilePhaseTag && (
                  <span className="mt-1 inline-block rounded-md border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#e0937a] whitespace-nowrap">
                    {smilePhaseTag}
                  </span>
                )}
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                  Entnahme / Mt.
                </span>
                <strong className="text-sm text-[#efe7dd]">
                  {formatEuro(
                    pickMonthlyWd(wdUseBuckets ? focusBucket : focusEarly)
                  )}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#e0937a]">
                  {primaryLineLabel}
                </span>
                <strong
                  className={`text-sm ${
                    focusEarly.endBalance <= 0.5
                      ? STATUS_CAUTION.text
                      : 'text-[#e0937a]'
                  }`}
                >
                  {focusEarly.endBalance <= 0.5
                    ? '0\u00a0€ (leer)'
                    : formatEuro(pickVal(focusEarly))}
                </strong>
              </div>
              {wdUseBuckets && (
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[#7ab093]">
                    + Mit 3-Töpfen
                  </span>
                  <strong
                    className={`text-sm ${
                      focusBucket.endBalance <= 0.5
                        ? STATUS_CAUTION.text
                        : 'text-[#7ab093]'
                    }`}
                  >
                    {focusBucket.endBalance <= 0.5
                      ? '0\u00a0€ (leer)'
                      : formatEuro(pickVal(focusBucket))}
                  </strong>
                </div>
              )}
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/60">
                  Crash spät (Jahr {lateCompareYear})
                </span>
                <strong className="text-sm text-[#efe7dd]">
                  {focusLate.endBalance <= 0.5
                    ? '0\u00a0€ (leer)'
                    : formatEuro(pickVal(focusLate))}
                </strong>
              </div>
            </div>
          )}

          {/* Spezielle 3-Spalten-Strategie-Vergleichszeile direkt unter Tab 2 */}
          {wdChartView === 'strategies' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1 tabular-nums">
              {(
                [
                  {
                    id: 'fixed' as const,
                    title: 'Fest + Inflation',
                    color: 'text-[#e0937a]',
                    border: 'border-[#e0937a]/30',
                    sim: simBundle.stratFixedSim,
                  },
                  {
                    id: 'guardrails' as const,
                    title: 'Grenzen (Guardrails)',
                    color: 'text-[#efe7dd]',
                    border: 'border-white/15',
                    sim: simBundle.stratGuardrailsSim,
                  },
                  {
                    id: 'vpw' as const,
                    title: 'Variable % (VPW)',
                    color: 'text-[#7ab093]',
                    border: 'border-[#7ab093]/35',
                    sim: simBundle.stratVpwSim,
                  },
                ]
              ).map((item) => {
                const endVal = wdShowReal
                  ? item.sim.endBalanceReal
                  : item.sim.endBalance;
                const minMonthly =
                  (wdShowReal
                    ? item.sim.minRealAnnualWithdrawal
                    : item.sim.minAnnualWithdrawal) / 12;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border ${item.border} bg-[#111010] p-3.5 space-y-2 text-xs`}
                  >
                    <p className={`font-bold ${item.color}`}>{item.title}</p>
                    <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/[0.06]">
                      <div>
                        <span className="block text-[10px] text-[#efe7dd]/50">
                          Endwert
                        </span>
                        <strong className="text-[11.5px] text-[#efe7dd]">
                          {item.sim.depleteYear !== null
                            ? '0\u00a0€'
                            : formatAxisEuro(endVal)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[#efe7dd]/50">
                          Tiefste Mt.-Rate
                        </span>
                        <strong className="text-[11.5px] text-[#efe7dd]">
                          {formatEuro(minMonthly)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[#efe7dd]/50">
                          Haltbarkeit
                        </span>
                        <strong
                          className={`text-[11.5px] ${
                            item.sim.depleteYear === null
                              ? STATUS_POSITIVE.text
                              : STATUS_CAUTION.text
                          }`}
                        >
                          {item.sim.depleteYear === null
                            ? `Volle ${wdDurationYears} J. ✓`
                            : `Leer J.${item.sim.depleteYear}!`}
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. 4 klare Ergebnis-KPIs (SURFACE_DATA) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
          {/* KPI 1 */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-1.5`}>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a]">
              Endwert ({primaryLineLabel})
            </p>
            <p
              className={`font-serif-elegant text-xl sm:text-2xl font-bold ${
                simBundle.earlySim.depleteYear !== null
                  ? STATUS_CAUTION.text
                  : 'text-[#efe7dd] wb-print-ink'
              }`}
            >
              {simBundle.earlySim.depleteYear !== null
                ? `Leer in Jahr ${simBundle.earlySim.depleteYear}!`
                : formatEuro(earlyEndDisplay)}
            </p>
            <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
              {wdShowReal ? 'Heutige Kaufkraft' : 'Nominal'} · {strategyMeta.title}
            </p>
          </div>

          {/* KPI 2 */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-1.5`}>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              Endwert (Crash spät · Jahr {lateCompareYear})
            </p>
            <p
              className={`font-serif-elegant text-xl sm:text-2xl font-bold ${
                simBundle.lateSim.depleteYear !== null
                  ? STATUS_CAUTION.text
                  : 'text-[#efe7dd] wb-print-ink'
              }`}
            >
              {simBundle.lateSim.depleteYear !== null
                ? `Leer in Jahr ${simBundle.lateSim.depleteYear}!`
                : formatEuro(lateEndDisplay)}
            </p>
            <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
              Identische Ø-Rendite, später Rücksetzer
            </p>
          </div>

          {/* KPI 3 */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-1.5`}>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              {wdUseBuckets
                ? '3-Töpfe-Schutz-Effekt'
                : 'Unterschied nur durch Timing'}
            </p>
            {wdUseBuckets ? (
              <>
                <p
                  className={`font-serif-elegant text-xl sm:text-2xl font-bold ${
                    bucketAdvantageDisplay >= 0
                      ? STATUS_POSITIVE.text
                      : STATUS_HINT.text
                  }`}
                >
                  {bucketAdvantageDisplay > 0 ? '+' : ''}
                  {formatEuro(bucketAdvantageDisplay)}
                </p>
                <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
                  Endwert mit 3-Töpfen:{' '}
                  {simBundle.bucketSim.depleteYear !== null
                    ? `Leer in Jahr ${simBundle.bucketSim.depleteYear}`
                    : formatEuro(bucketEndDisplay)}
                </p>
              </>
            ) : (
              <>
                <p className="font-serif-elegant text-xl sm:text-2xl font-bold text-[#e0937a] wb-print-accent">
                  {formatEuro(Math.abs(timingDiffDisplay))}
                </p>
                <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
                  Reiner Reihenfolge-Unterschied nach {wdDurationYears} Jahren
                </p>
              </>
            )}
          </div>

          {/* KPI 4 */}
          <div
            className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-1.5 ${
              activeSurvivalSim.depleteYear === null
                ? 'border-[#7ab093]/30'
                : 'border-[#c96a61]/35'
            }`}
          >
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              Haltbarkeit / Pleite-Check
            </p>
            <p
              className={`font-serif-elegant text-lg sm:text-xl font-bold leading-snug ${
                activeSurvivalSim.depleteYear === null
                  ? STATUS_POSITIVE.text
                  : STATUS_CAUTION.text
              }`}
            >
              {activeSurvivalSim.depleteYear === null ? (
                <>
                  Reicht volle {wdDurationYears}&nbsp;J.{' '}
                  <span className="whitespace-nowrap">
                    (Alter {startAge + wdDurationYears}) ✓
                  </span>
                </>
              ) : (
                <>
                  Depot leer nach {activeSurvivalSim.depleteYear}&nbsp;J.{' '}
                  <span className="whitespace-nowrap">
                    (Alter {startAge + activeSurvivalSim.depleteYear})!
                  </span>
                </>
              )}
            </p>
            <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
              {wdUseBuckets
                ? `Geprüft inkl. ${bucketCashYears + bucketReserveYears} J. 3-Töpfe-Puffer`
                : 'Geprüft ohne 3-Töpfe-Puffer'}
            </p>
          </div>
        </div>

        {/* ======================== NEU: ÜBERLEBENS-QUOTE (500 RUHESTANDS-LÄUFE) ======================== */}
        <div
          className={`${SURFACE_DATA} border-[#e0937a]/[0.28] p-4 sm:p-5 space-y-3.5 tabular-nums`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Activity className="h-4 w-4 shrink-0 text-[#e0937a]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#e0937a]">
                  Überlebens-Quote (500 Ruhestands-Läufe)
                </span>
                <InfoTooltip
                  title="Ruhestands-Überlebensquote (Trinity-Check)"
                  text="Prüft lokal im Browser über 500 zufällige Börsen-Reihenfolgen mit realistischer Schwankung und Inflation, wie oft dein Entnahmeplan die vollen Ruhestandsjahre besteht. Bei VPW gilt ein Lauf als tragfähig bestanden, wenn die reale Kaufkraft nie unter 50 % deiner Start-Auszahlung fällt. (Abgegrenzt vom Anspar-Fächer in Tab 07 Projektion.)"
                />
              </div>
              <p className="text-xs text-[#efe7dd]/[0.72] leading-relaxed">
                Wie oft trägt dein Depot (
                <strong className="text-[#efe7dd]">
                  {formatEuro(safeCapital)}
                </strong>
                ,{' '}
                <strong className="text-[#e0937a]">
                  {formatPercent(safeSwrPct, 1, 1)}
                </strong>{' '}
                Start-Entnahme,{' '}
                <strong className="text-[#efe7dd]">
                  {wdDurationYears} Jahre
                </strong>
                , <strong className="text-[#efe7dd]">{strategyMeta.title}</strong>
                {wdUseBuckets ? ' + 3-Töpfe' : ''}) durch 500 zufällige
                Marktverläufe?
              </p>
            </div>

            <div className="shrink-0 text-left lg:text-right">
              <p
                className={`font-serif-elegant text-2xl sm:text-3xl font-bold ${
                  monteCarloStats.passPct >= 85
                    ? STATUS_POSITIVE.text
                    : monteCarloStats.passPct >= 65
                      ? STATUS_HINT.text
                      : STATUS_CAUTION.text
                }`}
              >
                {monteCarloStats.passPct}&nbsp;% der 500 Läufe bestehen
              </p>
              <span className="text-[10.5px] text-[#efe7dd]/55">
                {monteCarloStats.passPct >= 85
                  ? 'Sehr robuste Ruhestands-Planung (≥ 85 %)'
                  : monteCarloStats.passPct >= 65
                    ? 'Solide Basis mit Anpassungs-Bedarf in Krisen (65–84 %)'
                    : 'Erhöhtes Erschöpfungs-Risiko (< 65 %)'}
              </span>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                monteCarloStats.passPct >= 85
                  ? 'bg-[#7ab093]'
                  : monteCarloStats.passPct >= 65
                    ? 'bg-[#d8a47f]'
                    : 'bg-[#c96a61]'
              }`}
              style={{ width: `${clamp(monteCarloStats.passPct, 2, 100)}%` }}
            />
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 pt-0.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#efe7dd]/75">
              <span>
                Endwerte ({wdShowReal ? 'Kaufkraft heute' : 'nominal'}):
              </span>
              <span>
                Pech (P10):{' '}
                <strong
                  className={
                    monteCarloStats.p10 <= 0.5
                      ? STATUS_CAUTION.text
                      : 'text-[#efe7dd]'
                  }
                >
                  {monteCarloStats.p10 <= 0.5
                    ? monteCarloStats.p10DepleteYear !== null
                      ? `0\u00a0€ (leer ca. Jahr ${monteCarloStats.p10DepleteYear})`
                      : '0\u00a0€'
                    : formatAxisEuro(monteCarloStats.p10)}
                </strong>
              </span>
              <span>
                Mitte (P50):{' '}
                <strong className="text-[#e0937a]">
                  {monteCarloStats.p50 <= 0.5
                    ? '0\u00a0€'
                    : formatAxisEuro(monteCarloStats.p50)}
                </strong>
              </span>
              <span>
                Rückenwind (P90):{' '}
                <strong className={STATUS_POSITIVE.text}>
                  {formatAxisEuro(monteCarloStats.p90)}
                </strong>
              </span>
            </div>

            <p className="text-[11.5px] text-[#efe7dd]/[0.72]">
              {wdStrategy === 'fixed' ? (
                <>
                  Mit{' '}
                  <strong className="text-[#efe7dd]">
                    Grenzen (Guardrails)
                  </strong>{' '}
                  <span className="text-[#efe7dd]/60">
                    (bei ±10&nbsp;% Anpassung in Krisen)
                  </span>{' '}
                  steigt deine Quote auf{' '}
                  <strong className={STATUS_POSITIVE.text}>
                    {monteCarloStats.guardrailsPassPct}&nbsp;%
                  </strong>{' '}
                  — mit{' '}
                  <strong className="text-[#e0937a]">
                    {'\u2212'}0,5{'\u00a0'}%-Pkt. Entnahme (
                    {formatPercent(monteCarloStats.lowerSwr, 1, 1)})
                  </strong>{' '}
                  auf{' '}
                  <strong className={STATUS_POSITIVE.text}>
                    {monteCarloStats.lowerRatePassPct}&nbsp;%
                  </strong>
                  !
                </>
              ) : (
                <>
                  Mit{' '}
                  <strong className="text-[#e0937a]">
                    {'\u2212'}0,5{'\u00a0'}%-Pkt. Entnahme (
                    {formatPercent(monteCarloStats.lowerSwr, 1, 1)})
                  </strong>{' '}
                  steigt deine Quote auf{' '}
                  <strong className={STATUS_POSITIVE.text}>
                    {monteCarloStats.lowerRatePassPct}&nbsp;%
                  </strong>{' '}
                  (starre „Fest + Inflation“ läge bei{' '}
                  <strong>{monteCarloStats.fixedPassPct}&nbsp;%</strong>).
                </>
              )}
            </p>
          </div>
        </div>

        {/* 5. Kompakter Historischer Krisen-Check (4 klickbare Mini-Karten) */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
              <History className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Historischer Krisen-Check (1-Klick-Stresstest im Chart)</span>
              <InfoTooltip
                title="Historische Ruhestands-Kohorten (Stand 01/2026)"
                text="Testet deine aktuelle Entnahmequote, Strategie und Puffer-Einstellung gegen vier prägende Marktphasen der Börsengeschichte. Klicke auf eine Karte, um ihren Verlauf direkt oben in den Chart zu laden."
              />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {activeCohort !== 'custom' && (
                <button
                  type="button"
                  onClick={() => setActiveCohort('custom')}
                  className="wb-no-print inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.22] transition cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Zurück zu freiem Crash</span>
                </button>
              )}
              <span className="text-[10.5px] text-[#efe7dd]/50">
                Endwerte aktuell:{' '}
                <strong className="text-[#e0937a]">
                  {wdShowReal ? 'heutige Kaufkraft' : 'nominal'}
                </strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums items-stretch">
            {cohortVerdicts.map((cv) => {
              const isSelected = activeCohort === cv.id;
              const statusPalette =
                cv.status === 'pass'
                  ? STATUS_POSITIVE
                  : cv.status === 'tight'
                    ? STATUS_HINT
                    : STATUS_CAUTION;
              return (
                <button
                  key={cv.id}
                  type="button"
                  onClick={() =>
                    setActiveCohort((prev) => (prev === cv.id ? 'custom' : cv.id))
                  }
                  className={`flex h-full min-h-[96px] flex-col rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.14] text-[#efe7dd]'
                      : 'border-white/10 bg-[#121110] text-[#efe7dd]/80 hover:border-[#e0937a]/40'
                  }`}
                >
                  <div className="w-full space-y-0.5">
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-[#efe7dd]">
                          {cv.title}
                        </span>
                        {isSelected && (
                          <span className="rounded-full border border-[#e0937a]/45 bg-[#e0937a]/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#e0937a] whitespace-nowrap">
                            Aktiv
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${statusPalette.pill}`}
                      >
                        {cv.status === 'pass' ? (
                          <Check className="h-2.5 w-2.5" />
                        ) : cv.status === 'fail' ? (
                          <AlertTriangle className="h-2.5 w-2.5" />
                        ) : null}
                        {cv.label}
                      </span>
                    </div>
                    <span className="block text-[10px] text-[#efe7dd]/55 whitespace-nowrap">
                      {cv.period}
                    </span>
                  </div>
                  <div className="mt-auto pt-2 space-y-1 text-[10.5px] text-[#efe7dd]/65 leading-snug">
                    <p>
                      {cv.shortDesc} · Endwert (
                      {wdShowReal ? 'heutige Kaufkraft' : 'nominal'}):{' '}
                      <strong className="text-[#efe7dd]">
                        {cv.depleteYear !== null
                          ? '0\u00a0€'
                          : formatEuro(cv.displayEndBalance)}
                      </strong>
                    </p>
                    {cv.contextNote && (
                      <p className="text-[10px] text-[#e0937a]/90">
                        {cv.contextNote}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ======================== 4. AUFKLAPPBARE JAHR-FÜR-JAHR-ENTNAHMETABELLE (SURFACE_LEDGER) ======================== */}
      <div className={`wb-card ${SURFACE_LEDGER} overflow-hidden`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 p-4 sm:px-5">
          <button
            type="button"
            aria-expanded={isLedgerOpen}
            onClick={() => setIsLedgerOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full sm:w-auto sm:flex-1 items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div>
              <h4 className="font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
                Entnahme-Verlauf im Detail (Jahr 1–{wdDurationYears})
              </h4>
              <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                Jahr-für-Jahr-Protokoll ({wdShowReal ? 'heutige Kaufkraft' : 'nominal'}) für{' '}
                {primaryLineLabel}, Strategie „{strategyMeta.title}“ &amp;
                3-Töpfe-Vergleich
              </p>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                isLedgerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className="wb-no-print self-start sm:self-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={isExportingXlsx}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a]/70 hover:bg-[#e0937a]/[0.22] transition cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
            >
              {isExportingXlsx ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {isExportingXlsx ? 'Excel wird erstellt …' : 'Entnahme-Verlauf (.xlsx)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#121110] px-3 py-2 text-[11px] font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Rohdaten CSV</span>
            </button>
          </div>
        </div>

        {isLedgerOpen && (
          <div className="border-t border-white/[0.08] px-4 pb-4 pt-2 sm:px-5">
            {/* Mobil (< md): kompakte Jahres-Kartenliste ohne horizontales Scrollen */}
            <div className="md:hidden divide-y divide-white/[0.07] tabular-nums">
              {Array.from({ length: wdDurationYears }, (_, idx) => {
                const y = idx + 1;
                const ePt = simBundle.earlySim.points[y];
                const bPt = simBundle.bucketSim.points[y];
                const activePt = wdUseBuckets ? bPt : ePt;
                const activeWdAnnual = wdShowReal
                  ? activePt.withdrawalAnnual / activePt.deflator
                  : activePt.withdrawalAnnual;
                const retPct = ePt.marketReturn * 100;
                const cashRest = wdShowReal
                  ? bPt.cashEnd / bPt.deflator
                  : bPt.cashEnd;

                return (
                  <div
                    key={y}
                    className={`py-2.5 space-y-1 ${
                      retPct < 0 ? 'bg-[#c96a61]/[0.05] -mx-4 px-4' : ''
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#efe7dd]">
                        Jahr {y}{' '}
                        <span className="font-normal text-[#efe7dd]/60">
                          · Alter {startAge + y - 1}→{startAge + y}
                        </span>
                      </span>
                      <span
                        className={`text-xs font-bold whitespace-nowrap ${
                          bPt.endBalance <= 0.5
                            ? STATUS_CAUTION.text
                            : 'text-[#7ab093]'
                        }`}
                      >
                        {bPt.endBalance <= 0.5
                          ? '0\u00a0€ (leer)'
                          : formatEuro(pickVal(bPt))}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/65">
                      <span>
                        Entnahme: {formatEuro(activeWdAnnual)}/J. ({formatEuro(activeWdAnnual / 12)}/Mt.)
                      </span>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          retPct < 0 ? STATUS_CAUTION.text : STATUS_POSITIVE.text
                        }`}
                      >
                        {retPct > 0 ? '+' : ''}
                        {formatPercent(retPct, 1, 1)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/55">
                      <span>
                        Crash früh:{' '}
                        <strong
                          className={
                            ePt.endBalance <= 0.5
                              ? STATUS_CAUTION.text
                              : 'text-[#e0937a]'
                          }
                        >
                          {ePt.endBalance <= 0.5
                            ? '0\u00a0€'
                            : formatEuro(pickVal(ePt))}
                        </strong>
                      </span>
                      <span>Topf 1 Cash: {formatEuro(cashRest)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop (md+): klassische Jahr-für-Jahr-Tabelle */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/[0.58]">
                    <th className="py-2.5 pr-3 font-semibold">Jahr</th>
                    <th className="py-2.5 px-2 font-semibold">Alter</th>
                    <th className="py-2.5 px-2 text-right font-semibold">
                      Marktrendite
                    </th>
                    <th className="py-2.5 px-2 text-right font-semibold">
                      Entnahme / Jahr
                    </th>
                    <th className="py-2.5 px-2 text-right font-semibold">
                      Entnahme / Mt.
                    </th>
                    <th className="py-2.5 px-2 text-right font-semibold text-[#e0937a]">
                      Restdepot (Crash früh)
                    </th>
                    <th className="py-2.5 px-2 text-right font-semibold text-[#7ab093]">
                      Restdepot (mit 3-Töpfen)
                    </th>
                    <th className="py-2.5 pl-2 text-right font-semibold">
                      Topf 1 Cash-Rest
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {Array.from({ length: wdDurationYears }, (_, idx) => {
                    const y = idx + 1;
                    const ePt = simBundle.earlySim.points[y];
                    const bPt = simBundle.bucketSim.points[y];
                    const activePt = wdUseBuckets ? bPt : ePt;
                    const activeWdAnnual = wdShowReal
                      ? activePt.withdrawalAnnual / activePt.deflator
                      : activePt.withdrawalAnnual;
                    const retPct = ePt.marketReturn * 100;

                    return (
                      <tr
                        key={y}
                        className={
                          retPct < 0
                            ? 'bg-[#c96a61]/[0.05]'
                            : 'hover:bg-white/[0.02]'
                        }
                      >
                        <td className="py-2 pr-3 font-semibold text-[#efe7dd] whitespace-nowrap">
                          Jahr {y}
                        </td>
                        <td className="py-2 px-2 text-[#efe7dd]/75 whitespace-nowrap">
                          Alter {startAge + y - 1}→{startAge + y}
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-semibold whitespace-nowrap ${
                            retPct < 0
                              ? STATUS_CAUTION.text
                              : STATUS_POSITIVE.text
                          }`}
                        >
                          {retPct > 0 ? '+' : ''}
                          {formatPercent(retPct, 1, 1)}
                        </td>
                        <td className="py-2 px-2 text-right text-[#efe7dd] whitespace-nowrap">
                          {formatEuro(activeWdAnnual)}
                        </td>
                        <td className="py-2 px-2 text-right text-[#efe7dd]/75 whitespace-nowrap">
                          {formatEuro(activeWdAnnual / 12)}
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-semibold whitespace-nowrap ${
                            ePt.endBalance <= 0.5
                              ? STATUS_CAUTION.text
                              : 'text-[#e0937a]'
                          }`}
                        >
                          {ePt.endBalance <= 0.5
                            ? '0\u00a0€ (leer)'
                            : formatEuro(pickVal(ePt))}
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-semibold whitespace-nowrap ${
                            bPt.endBalance <= 0.5
                              ? STATUS_CAUTION.text
                              : 'text-[#7ab093]'
                          }`}
                        >
                          {bPt.endBalance <= 0.5
                            ? '0\u00a0€ (leer)'
                            : formatEuro(pickVal(bPt))}
                        </td>
                        <td className="py-2 pl-2 text-right text-[#efe7dd]/75 whitespace-nowrap">
                          {formatEuro(
                            wdShowReal
                              ? bPt.cashEnd / bPt.deflator
                              : bPt.cashEnd
                          )}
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
  );
};

export default WithdrawalLabCard;
