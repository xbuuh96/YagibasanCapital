import React, { useMemo, useState } from 'react';
import { Activity, ArrowRight, ChevronDown, HelpCircle } from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import {
  SURFACE_DATA,
  SURFACE_LEDGER,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { DashboardTabId } from './dashboardConfig';

export type McRiskProfile = 'balanced' | 'mix' | 'offensive';

export interface MonteCarloCardProps {
  startTotal: number;
  monthlySavings: number;
  horizonYears: number;
  age: number;
  currentYear: number;
  targetCapital: number;
  /** Nominal base annual return (%) matching active Plan curve */
  baseNominalReturnPct: number;
  /** Annual savings dynamic (%) */
  savingsDynamicPct: number;
  /** Whether real purchasing power mode is active */
  showReal: boolean;
  /** Base annual inflation rate (%) */
  inflationPct: number;
  /** Live estimated portfolio volatility from user's Fundament mix (%) */
  mixVolatilityPct: number;
  /** Optional controlled risk profile for syncing live volatility with parent header */
  riskProfile?: McRiskProfile;
  onChangeRiskProfile?: (next: McRiskProfile) => void;
  /** Optional callback to turn on Kaufkraft-Modus (realMode) directly from variable inflation toggle */
  onEnableRealMode?: () => void;
  /** Share of risk assets (ETFs, Aktien, Krypto) in % for tooltip context */
  mixGrowthSharePct: number;
  /** Share of crypto in % for tooltip context */
  mixCryptoSharePct: number;
  /** Cumulative own contributions (start + savings) over the horizon for P10 comparison */
  totalContributions: number;
  onNavigateTab: (tab: DashboardTabId) => void;
}

const SIM_RUNS = 500;
const MINUS = '\u2212';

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

const formatAxisEuro = (value: number): string => {
  const abs = Math.abs(value);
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

const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(value)} %`;

const getNiceYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  if (!Number.isFinite(rawMax) || rawMax <= 0) {
    return { max: 100000, ticks: [0, 25000, 50000, 75000, 100000] };
  }
  const roughStep = rawMax / 4;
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

// Reproducible local random generator for flicker-free curves
const createLocalRandom = (seed: number): (() => number) => {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

const sampleNormal = (rand: () => number): number => {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
};

interface YearBand {
  year: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

interface HistogramBin {
  label: string;
  shortLabel: string;
  count: number;
  pct: number;
  meetsTarget: boolean;
}

const pickValue = (sorted: number[], q: number): number => {
  if (sorted.length === 0) return 0;
  const idx = clamp(Math.floor(q * (sorted.length - 1)), 0, sorted.length - 1);
  return sorted[idx];
};

interface SamplePaths {
  low: number[];
  mid: number[];
  high: number[];
}

const runLocalSimulation = (params: {
  seed: number;
  startTotal: number;
  monthlySavings: number;
  horizonYears: number;
  baseNominalReturnPct: number;
  savingsDynamicPct: number;
  showReal: boolean;
  inflationPct: number;
  variableInflation: boolean;
  volPct: number;
  targetCapital: number;
}): {
  fanSeries: YearBand[];
  last: YearBand;
  finals: number[];
  successPct: number;
  samplePaths: SamplePaths;
} => {
  const {
    seed,
    startTotal,
    monthlySavings,
    horizonYears,
    baseNominalReturnPct,
    savingsDynamicPct,
    showReal,
    inflationPct,
    variableInflation,
    volPct,
    targetCapital,
  } = params;

  const rand = createLocalRandom(seed);
  const esc = Math.max(0, savingsDynamicPct) / 100;
  const nomRate = baseNominalReturnPct / 100;
  const baseInfl = clamp(inflationPct, 0, 6) / 100;
  const sigma = Math.max(0.01, volPct / 100);

  // Align median annual growth directly with the compounded Plan rate (no double volatility drag!)
  const medianLogGrowth = Math.log(Math.max(0.25, 1 + nomRate));

  const perYear: number[][] = [];
  for (let y = 0; y <= horizonYears; y += 1) {
    perYear.push(new Array<number>(SIM_RUNS));
  }

  let hitCount = 0;
  const finals = new Array<number>(SIM_RUNS);

  for (let r = 0; r < SIM_RUNS; r += 1) {
    let bal = startTotal;
    perYear[0][r] = bal;
    let inflWave = 0;

    for (let y = 1; y <= horizonYears; y += 1) {
      const zRet = sampleNormal(rand);
      const zInfl = sampleNormal(rand);
      const nomFactor = Math.exp(medianLogGrowth + sigma * zRet);

      let yrFactor = nomFactor;
      if (showReal) {
        if (variableInflation) {
          // Smooth annual inflation variation around base inflation (±1,0 %, bounded 0–6 %)
          inflWave = 0.55 * inflWave + Math.sqrt(1 - 0.55 * 0.55) * 0.01 * zInfl;
          const yrInfl = clamp(baseInfl + inflWave, 0, 0.06);
          yrFactor = nomFactor / (1 + yrInfl);
        } else {
          yrFactor = nomFactor / (1 + baseInfl);
        }
      }

      const yrSave = monthlySavings * Math.pow(1 + esc, y - 1) * 12;
      const safeYrFactor = clamp(yrFactor, 0.35, 2.35);
      // Approximate mid-year compounding of monthly savings contributions
      bal = Math.max(0, bal * safeYrFactor + yrSave * Math.sqrt(safeYrFactor));
      perYear[y][r] = bal;
    }

    finals[r] = perYear[horizonYears][r];
    if (finals[r] >= targetCapital) {
      hitCount += 1;
    }
  }

  const fanSeries: YearBand[] = perYear.map((vals, year) => {
    const sorted = [...vals].sort((a, b) => a - b);
    return {
      year,
      p10: pickValue(sorted, 0.1),
      p25: pickValue(sorted, 0.25),
      p50: pickValue(sorted, 0.5),
      p75: pickValue(sorted, 0.75),
      p90: pickValue(sorted, 0.9),
    };
  });

  const last = fanSeries[fanSeries.length - 1];
  const findClosestIdx = (targetVal: number): number => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let r = 0; r < SIM_RUNS; r += 1) {
      const dist = Math.abs(finals[r] - targetVal);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = r;
      }
    }
    return bestIdx;
  };
  const idxLow = findClosestIdx(last.p10);
  const idxMid = findClosestIdx(last.p50);
  const idxHigh = findClosestIdx(last.p90);
  const extractPath = (rIdx: number): number[] => perYear.map((vals) => vals[rIdx]);

  return {
    fanSeries,
    last,
    finals,
    successPct: Math.round((hitCount / SIM_RUNS) * 100),
    samplePaths: {
      low: extractPath(idxLow),
      mid: extractPath(idxMid),
      high: extractPath(idxHigh),
    },
  };
};

const buildHistogram = (finals: number[], targetCapital: number): HistogramBin[] => {
  const safeTarget = Math.max(10000, targetCapital);
  // Equal-width inner bins aligned strictly at targetCapital (for 500k: 150k steps -> <200k | 200-350k | 350-500k | 500-650k | 650-800k | >800k)
  const rawStep = safeTarget / 3.33;
  const niceStep =
    safeTarget >= 200000
      ? Math.max(50000, Math.round(rawStep / 50000) * 50000)
      : Math.max(25000, Math.round(rawStep / 25000) * 25000);

  const b3 = safeTarget;
  const b2 = Math.max(niceStep, b3 - niceStep);
  const b1 = Math.max(0, b2 - niceStep);
  const b4 = b3 + niceStep;
  const b5 = b4 + niceStep;

  const fmtK = (v: number) =>
    v >= 1_000_000
      ? `${(v / 1_000_000).toFixed(1).replace('.', ',')} Mio.`
      : `${Math.round(v / 1000)}k`;

  const fmtShort = (v: number) =>
    v >= 1_000_000
      ? `${(v / 1_000_000).toFixed(1).replace('.', ',')}M`
      : `${Math.round(v / 1000)}`;

  const edges =
    b1 > 0
      ? [
          { min: -Infinity, max: b1, label: `< ${fmtK(b1)} €`, shortLabel: `<${fmtShort(b1)}`, meets: false },
          { min: b1, max: b2, label: `${fmtK(b1)}–${fmtK(b2)} €`, shortLabel: `${fmtShort(b1)}–${fmtShort(b2)}`, meets: false },
          { min: b2, max: b3, label: `${fmtK(b2)}–${fmtK(b3)} €`, shortLabel: `${fmtShort(b2)}–${fmtShort(b3)}`, meets: false },
          { min: b3, max: b4, label: `${fmtK(b3)}–${fmtK(b4)} €`, shortLabel: `${fmtShort(b3)}–${fmtShort(b4)}`, meets: true },
          { min: b4, max: b5, label: `${fmtK(b4)}–${fmtK(b5)} €`, shortLabel: `${fmtShort(b4)}–${fmtShort(b5)}`, meets: true },
          { min: b5, max: Infinity, label: `> ${fmtK(b5)} €`, shortLabel: `>${fmtShort(b5)}`, meets: true },
        ]
      : [
          { min: -Infinity, max: b2, label: `< ${fmtK(b2)} €`, shortLabel: `<${fmtShort(b2)}`, meets: false },
          { min: b2, max: b3, label: `${fmtK(b2)}–${fmtK(b3)} €`, shortLabel: `${fmtShort(b2)}–${fmtShort(b3)}`, meets: false },
          { min: b3, max: b4, label: `${fmtK(b3)}–${fmtK(b4)} €`, shortLabel: `${fmtShort(b3)}–${fmtShort(b4)}`, meets: true },
          { min: b4, max: b5, label: `${fmtK(b4)}–${fmtK(b5)} €`, shortLabel: `${fmtShort(b4)}–${fmtShort(b5)}`, meets: true },
          { min: b5, max: b5 + niceStep, label: `${fmtK(b5)}–${fmtK(b5 + niceStep)} €`, shortLabel: `${fmtShort(b5)}–${fmtShort(b5 + niceStep)}`, meets: true },
          { min: b5 + niceStep, max: Infinity, label: `> ${fmtK(b5 + niceStep)} €`, shortLabel: `>${fmtShort(b5 + niceStep)}`, meets: true },
        ];

  return edges.map((e) => {
    const count = finals.filter((v) => v >= e.min && v < e.max).length;
    return {
      label: e.label,
      shortLabel: e.shortLabel,
      count,
      pct: Math.round((count / Math.max(1, finals.length)) * 100),
      meetsTarget: e.meets,
    };
  });
};

const RISK_PROFILES: readonly {
  id: McRiskProfile;
  label: string;
  sub: string;
}[] = [
  { id: 'balanced', label: 'Ausgewogen', sub: 'ca. 10 % Schwankung' },
  { id: 'mix', label: 'Dein Mix', sub: 'live geschätzt' },
  { id: 'offensive', label: 'Offensiv', sub: 'ca. 15 % Schwankung' },
];

export const MonteCarloCard: React.FC<MonteCarloCardProps> = ({
  startTotal,
  monthlySavings,
  horizonYears,
  age,
  currentYear,
  targetCapital,
  baseNominalReturnPct,
  savingsDynamicPct,
  showReal,
  inflationPct,
  mixVolatilityPct,
  riskProfile: controlledRiskProfile,
  onChangeRiskProfile,
  onEnableRealMode,
  mixGrowthSharePct,
  mixCryptoSharePct,
  totalContributions,
  onNavigateTab,
}) => {
  const [internalRiskProfile, setInternalRiskProfile] = useState<McRiskProfile>('mix');
  const riskProfile = controlledRiskProfile ?? internalRiskProfile;
  const setRiskProfile = (next: McRiskProfile) => {
    if (onChangeRiskProfile) {
      onChangeRiskProfile(next);
    } else {
      setInternalRiskProfile(next);
    }
  };
  const [variableInflation, setVariableInflation] = useState<boolean>(true);
  const [autoEnabledRealNote, setAutoEnabledRealNote] = useState<boolean>(false);
  const [showExplain, setShowExplain] = useState<boolean>(true);
  const [showExplainMobile, setShowExplainMobile] = useState<boolean>(false);
  const [showParamsMobile, setShowParamsMobile] = useState<boolean>(false);
  const [showSamplePaths, setShowSamplePaths] = useState<boolean>(false);
  const [hoverYear, setHoverYear] = useState<number | null>(null);

  const safeHorizon = clamp(Math.round(horizonYears), 5, 45);
  const activeVolPct =
    riskProfile === 'balanced'
      ? 10.0
      : riskProfile === 'offensive'
        ? 15.0
        : clamp(mixVolatilityPct, 2, 28);

  const seedBase =
    riskProfile === 'balanced' ? 196901 : riskProfile === 'offensive' ? 196903 : 202611;

  const simulation = useMemo(
    () =>
      runLocalSimulation({
        seed: seedBase,
        startTotal,
        monthlySavings,
        horizonYears: safeHorizon,
        baseNominalReturnPct,
        savingsDynamicPct,
        showReal,
        inflationPct,
        variableInflation,
        volPct: activeVolPct,
        targetCapital,
      }),
    [
      seedBase,
      startTotal,
      monthlySavings,
      safeHorizon,
      baseNominalReturnPct,
      savingsDynamicPct,
      showReal,
      inflationPct,
      variableInflation,
      activeVolPct,
      targetCapital,
    ]
  );

  // Live 1-line Aha lever: +100 € / Mt.
  const boostSim = useMemo(
    () =>
      runLocalSimulation({
        seed: seedBase,
        startTotal,
        monthlySavings: monthlySavings + 100,
        horizonYears: safeHorizon,
        baseNominalReturnPct,
        savingsDynamicPct,
        showReal,
        inflationPct,
        variableInflation,
        volPct: activeVolPct,
        targetCapital,
      }),
    [
      seedBase,
      startTotal,
      monthlySavings,
      safeHorizon,
      baseNominalReturnPct,
      savingsDynamicPct,
      showReal,
      inflationPct,
      variableInflation,
      activeVolPct,
      targetCapital,
    ]
  );

  const medianBoostEuro = Math.max(0, boostSim.last.p50 - simulation.last.p50);

  const histogramBins = useMemo(
    () => buildHistogram(simulation.finals, targetCapital),
    [simulation.finals, targetCapital]
  );
  const maxBinCount = Math.max(1, ...histogramBins.map((b) => b.count));

  // Chart scaling (HTML axes + SVG fan area)
  const niceAxis = useMemo(() => {
    let rawMax = Math.max(1000, targetCapital * 1.08);
    for (const pt of simulation.fanSeries) {
      if (pt.p90 > rawMax) rawMax = pt.p90;
    }
    return getNiceYAxis(rawMax);
  }, [simulation.fanSeries, targetCapital]);

  const svgW = 640;
  const svgH = 224;
  const toX = (year: number) => (year / Math.max(1, safeHorizon)) * svgW;
  const toY = (val: number) => svgH - clamp(val / niceAxis.max, 0, 1) * svgH;

  const buildBandPath = (
    upper: (p: YearBand) => number,
    lower: (p: YearBand) => number
  ) => {
    const pts = simulation.fanSeries;
    if (pts.length === 0) return '';
    const top = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(upper(p)).toFixed(1)}`)
      .join(' ');
    const bot = [...pts]
      .reverse()
      .map((p) => `L ${toX(p.year).toFixed(1)} ${toY(lower(p)).toFixed(1)}`)
      .join(' ');
    return `${top} ${bot} Z`;
  };

  const buildLinePath = (getter: (p: YearBand) => number) =>
    simulation.fanSeries
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(getter(p)).toFixed(1)}`
      )
      .join(' ');

  const buildSamplePath = (vals: number[]) =>
    vals
      .map((v, yr) => `${yr === 0 ? 'M' : 'L'} ${toX(yr).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(' ');

  const p10VsContrib = simulation.last.p10 - totalContributions;

  const xTicks = useMemo(() => {
    const steps = safeHorizon >= 15 ? 4 : Math.min(4, Math.max(2, safeHorizon));
    const arr: number[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const yr = Math.round((safeHorizon * i) / steps);
      if (arr[arr.length - 1] !== yr) arr.push(yr);
    }
    return arr;
  }, [safeHorizon]);

  const focusYear = hoverYear !== null ? clamp(hoverYear, 0, safeHorizon) : safeHorizon;
  const focusBand = simulation.fanSeries[focusYear] ?? simulation.last;

  const probTone =
    simulation.successPct >= 80
      ? STATUS_POSITIVE
      : simulation.successPct >= 50
        ? STATUS_HINT
        : STATUS_CAUTION;

  const targetYPct = clamp((1 - targetCapital / niceAxis.max) * 100, 2, 98);
  const activeProfileLabel =
    RISK_PROFILES.find((r) => r.id === riskProfile)?.label ?? 'Dein Mix';
  const showAutoRealNotice = showReal && variableInflation && autoEnabledRealNote;
  const handleToggleVariableInflation = () => {
    if (!showReal) {
      setVariableInflation(true);
      setAutoEnabledRealNote(true);
      onEnableRealMode?.();
      return;
    }
    setVariableInflation((prev) => {
      const next = !prev;
      if (!next) setAutoEnabledRealNote(false);
      return next;
    });
  };
  const handleChartPointer = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    setHoverYear(Math.round(ratio * safeHorizon));
  };

  return (
    <div className={`${SURFACE_LEDGER} wb-card wb-print-bg-soft p-3.5 sm:p-6 space-y-3.5 lg:space-y-5`}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 lg:gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <h3 className="font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Monte-Carlo-Korridor
            </h3>
            <span className="rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#e0937a] tabular-nums">
              {SIM_RUNS} Verläufe · live
            </span>
            <InfoTooltip
              title="Wie wird die Schwankung geschätzt?"
              text={`Dein Mix nutzt grobe Erfahrungswerte für die jährliche Schwankung (Aktien/ETFs ca. 14,7 %, Krypto ca. 45 %, Rücklagen 0 %). Dein aktuelles Depot: ${formatPercent(mixGrowthSharePct, 0)} investiert, davon ${formatPercent(mixCryptoSharePct, 0)} Krypto → ca. ${formatPercent(mixVolatilityPct, 1, 1)} Schwankung pro Jahr.`}
            />
          </div>
          {/* Mobile (< lg): 1 ruhige Zeile ohne Doppelung */}
          <p className="lg:hidden print:hidden text-[11.5px] text-[#efe7dd]/65 leading-snug tabular-nums">
            {SIM_RUNS} Verläufe · {safeHorizon}{'\u00a0'}J. · ca. {formatPercent(activeVolPct, 1, 1)} Schwankung p.{'\u00a0'}a.
            {showReal ? ' · real' : ' · nom.'}
          </p>
          {/* Desktop (lg+) & Print: unverändert */}
          <p className="hidden lg:block print:block text-xs text-[#efe7dd]/65 leading-relaxed">
            {SIM_RUNS} zufällige Börsen-Verläufe · lokal im Browser berechnet über {safeHorizon} Jahre
            {showReal ? ' in heutiger Kaufkraft' : ' (nominal)'}.
          </p>
        </div>

        <span className="hidden lg:inline print:inline text-[11px] font-medium text-[#efe7dd]/70 tabular-nums shrink-0 whitespace-nowrap">
          Schwankung: ca. {formatPercent(activeVolPct, 1, 1)} p.{'\u00a0'}a.
        </span>
      </div>

      {/* Einsteiger-Erklärungsbox (Desktop lg+ & Print default offen; mobil < lg kompakt eingeklappt) */}
      <div className="rounded-xl border border-white/[0.08] bg-[#121010]/75 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowExplainMobile((v) => !v)}
          aria-expanded={showExplainMobile}
          className="lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-semibold text-[#efe7dd]/90 hover:text-[#e0937a] transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span className="whitespace-nowrap">Was bringt mir Monte Carlo?</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
              showExplainMobile ? 'rotate-180 text-[#e0937a]' : ''
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => setShowExplain((v) => !v)}
          aria-expanded={showExplain}
          className="hidden lg:flex print:flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs font-semibold text-[#efe7dd]/90 hover:text-[#e0937a] transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>Was ist Monte Carlo &amp; was bringt mir das?</span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
              showExplain ? 'rotate-180 text-[#e0937a]' : ''
            }`}
          />
        </button>

        <div
          className={`${showExplainMobile ? 'grid' : 'hidden'} ${
            showExplain ? 'lg:grid print:grid' : 'lg:hidden print:hidden'
          } grid-cols-1 md:grid-cols-3 gap-3 border-t border-white/[0.07] p-4 text-[11.5px] leading-relaxed text-[#efe7dd]/75`}
        >
            <div className="space-y-1">
              <p className="font-semibold text-[#efe7dd]">1. Was passiert hier?</p>
              <p>
                Stell dir das vor wie <strong className="text-[#efe7dd]">500 verschiedene Börsen-Wetterberichte</strong>{' '}
                für dieselben {safeHorizon} Jahre: Im Schnitt liegt die Rendite bei{' '}
                <strong className="text-[#efe7dd] tabular-nums">
                  {formatPercent(baseNominalReturnPct, 2, 2)}
                </strong>
                , aber die Reihenfolge von guten und schlechten Jahren wird jedes Mal neu gewürfelt.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-[#efe7dd]">2. Warum die Reihenfolge zählt</p>
              <p>
                Ein Crash kurz <strong className="text-[#efe7dd]">vor</strong> deinem Ziel tut viel
                mehr weh als ein Crash ganz am Anfang — genau dieses Timing-Risiko siehst du hier
                für deine{' '}
                <strong className="text-[#efe7dd] tabular-nums">{formatEuro(targetCapital)}</strong>.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-[#efe7dd]">3. So liest du Linie &amp; Bereiche:</p>
              <ul className="space-y-1">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-3 shrink-0 rounded-full bg-[#e0937a]" />
                  <span>
                    <strong className="text-[#e0937a]">Mitte (P50):</strong> Typischer Mittelweg —
                    die Hälfte der 500 Läufe liegt darüber, die andere darunter.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2.5 w-3 shrink-0 rounded-sm border border-[#e0937a]/45 bg-[#e0937a]/25" />
                  <span>
                    <strong className="text-[#efe7dd]">Mittlerer Bereich (P25–P75):</strong> Der
                    häufigste Bereich — hier landen die mittleren 50 % aller Läufe.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-2.5 w-3 shrink-0 rounded-sm border border-[#e0937a]/[0.22] bg-[#e0937a]/10" />
                  <span>
                    <strong className="text-[#efe7dd]">Äußerer Bereich (P10–P90):</strong> Vom
                    Pech-Rand (nur 10 % sind schlechter) bis zum Rückenwind (nur 10 % sind besser).
                  </span>
                </li>
              </ul>
            </div>
        </div>
      </div>

      {/* Controls: 3 Risk Profiles + Variable Inflation Toggle (mobil < lg hinter Annahmen ▾ eingeklappt) */}
      <div className="space-y-2.5">
        <button
          type="button"
          aria-expanded={showParamsMobile}
          onClick={() => setShowParamsMobile((v) => !v)}
          className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#0f0e0e] px-3.5 py-2 text-left transition hover:border-[#e0937a]/40 cursor-pointer"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <span className="block text-[12px] font-semibold text-[#efe7dd]">
              Annahmen
            </span>
            <span className="block text-[11px] text-[#efe7dd]/65 tabular-nums whitespace-nowrap">
              {activeProfileLabel} · {formatPercent(activeVolPct, 1, 1)} ·{' '}
              {showReal ? 'real' : 'nom.'}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
            <span>{showParamsMobile ? 'Einklappen' : 'Anpassen'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showParamsMobile ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

      <div
        className={`${
          showParamsMobile ? 'grid' : 'hidden lg:grid print:grid'
        } grid-cols-1 lg:grid-cols-12 gap-3`}
      >
        <div className="lg:col-span-8 grid grid-cols-3 gap-1.5 lg:gap-2">
          {RISK_PROFILES.map((p) => {
            const active = riskProfile === p.id;
            const subText =
              p.id === 'mix'
                ? `ca. ${formatPercent(mixVolatilityPct, 1, 1)} Schwankung`
                : p.sub;
            const shortVol =
              p.id === 'balanced'
                ? '10 %'
                : p.id === 'offensive'
                  ? '15 %'
                  : formatPercent(clamp(mixVolatilityPct, 2, 28), 1, 1);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRiskProfile(p.id)}
                className={`flex min-h-[52px] lg:min-h-[44px] flex-col items-center lg:items-start justify-center rounded-xl border px-2 lg:px-3.5 py-1.5 lg:py-2 text-center lg:text-left transition cursor-pointer ${
                  active
                    ? 'border-[#e0937a]/60 bg-[#e0937a]/15 text-[#efe7dd]'
                    : 'border-white/[0.09] bg-[#0f0e0e] text-[#efe7dd]/65 hover:border-white/20 hover:text-[#efe7dd]'
                }`}
              >
                <span className="text-[11.5px] lg:text-xs font-semibold leading-tight whitespace-nowrap">
                  {p.label}
                </span>
                <span className="lg:hidden print:hidden mt-0.5 text-[10.5px] opacity-80 tabular-nums leading-tight">
                  {shortVol}
                </span>
                <span className="hidden lg:block print:block text-[10.5px] opacity-75 tabular-nums">
                  {subText}
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-white/[0.09] bg-[#0f0e0e] px-3.5 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#efe7dd]">
                  Schwankende Inflation (±1,0 %)
                </span>
                <InfoTooltip
                  title="Schwankende Teuerungsraten"
                  text="Wirkt im Kaufkraft-Modus: Neben der Börsenrendite schwankt auch die jährliche Inflation realistisch um deinen Basiswert (0 % bis 6 %). So werden längere Teuerungswellen sichtbar."
                />
              </div>
              <p className="text-[10.5px] text-[#efe7dd]/60 leading-snug tabular-nums">
                {showReal
                  ? variableInflation
                    ? `um ${formatPercent(inflationPct, 1, 1)} Basis-Inflation aktiv`
                    : 'konstante Inflation aktiv'
                  : `Aktiviert Kaufkraft-Modus (ca. ${formatPercent(inflationPct, 1, 1)} Infl.) mit`}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={showReal && variableInflation}
              aria-label="Schwankende Inflation umschalten"
              onClick={handleToggleVariableInflation}
              className="flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center cursor-pointer"
            >
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
                  showReal && variableInflation
                    ? 'border-[#e0937a] bg-[#e0937a]/25'
                    : 'border-white/[0.12] bg-[#1a1817]'
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full transition-transform ${
                    showReal && variableInflation
                      ? 'translate-x-5 bg-[#e0937a]'
                      : 'translate-x-1 bg-[#a89b8d]'
                  }`}
                />
              </span>
            </button>
          </div>
          {showAutoRealNotice && (
            <p className="border-t border-white/[0.06] pt-1.5 text-[10.5px] leading-snug text-[#7ab093] tabular-nums">
              Kaufkraft-Modus (ca. {formatPercent(inflationPct, 1, 1)} Inflation) wurde mit aktiviert.{' '}
              <span className="text-[#efe7dd]/50">
                Auch unter 01 Szenarien → Erweiterte Regler umschaltbar.
              </span>
            </p>
          )}
        </div>
      </div>
      </div>

      {/* Fan Chart with HTML Axes + Interactive Hover Crosshair */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
              <span className="h-0.5 w-4 bg-[#e0937a]" />
              Mitte (P50)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75">
              <span className="h-2.5 w-4 rounded-sm border border-[#e0937a]/40 bg-[#e0937a]/[0.22]" />
              Mittlere 50 % (P25–P75)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/60">
              <span className="h-2.5 w-4 rounded-sm border border-[#e0937a]/20 bg-[#e0937a]/[0.09]" />
              Pech bis Rückenwind (P10–P90)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75 tabular-nums">
              <span className="w-4 border-t border-dashed border-[#efe7dd]/75" />
              Ziel: {formatEuro(targetCapital)}
              {showReal && <span className="text-[#e0937a]"> (Kaufkraft)</span>}
            </span>
            <button
              type="button"
              onClick={() => setShowSamplePaths((v) => !v)}
              aria-pressed={showSamplePaths}
              className={`wb-no-print inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition cursor-pointer ${
                showSamplePaths
                  ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                  : 'border-white/[0.12] bg-[#141211] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
              }`}
            >
              <span>3 echte Zickzack-Beispiele zeigen</span>
            </button>
          </div>
        </div>

        <div className="flex items-stretch gap-2">
          {/* HTML Y-Axis (pixel-aligned to SVG gridlines) */}
          <div className="relative w-[54px] sm:w-[62px] shrink-0 text-right text-[10px] sm:text-[10.5px] text-[#b8afa6] tabular-nums">
            {niceAxis.ticks.map((tick, idx) => {
              const topPct = (1 - tick / niceAxis.max) * 100;
              const alignCls =
                idx === 0
                  ? '-translate-y-full'
                  : idx === niceAxis.ticks.length - 1
                    ? 'translate-y-0'
                    : '-translate-y-1/2';
              return (
                <span
                  key={tick}
                  style={{ top: `${topPct}%` }}
                  className={`absolute right-0 ${alignCls} leading-none whitespace-nowrap`}
                >
                  {formatAxisEuro(tick)}
                </span>
              );
            })}
          </div>

          {/* Interactive SVG Fan Plot */}
          <div className="relative min-w-0 flex-1">
            <div
              onMouseMove={handleChartPointer}
              onClick={handleChartPointer}
              onMouseLeave={() => setHoverYear(null)}
              className="relative h-[204px] sm:h-[232px] w-full rounded-xl border border-white/[0.06] bg-[#0e0d0d]/85 overflow-hidden cursor-crosshair"
            >
              {/* Gridlines */}
              {niceAxis.ticks.map((tick) => {
                const topPct = (1 - tick / niceAxis.max) * 100;
                return (
                  <div
                    key={tick}
                    aria-hidden="true"
                    style={{ top: `${topPct}%` }}
                    className="pointer-events-none absolute inset-x-0 border-t border-white/[0.06]"
                  />
                );
              })}

              {/* Target label */}
              {targetCapital <= niceAxis.max && (
                <div
                  aria-hidden="true"
                  style={{ top: `${targetYPct}%` }}
                  className={`pointer-events-none absolute right-2 ${
                    targetYPct < 12 ? 'translate-y-[20%]' : '-translate-y-[115%]'
                  } rounded bg-[#0e0d0d]/90 px-1.5 py-0.5 text-[9.5px] font-medium text-[#efe7dd]/80 tabular-nums`}
                >
                  Ziel {formatAxisEuro(targetCapital)}
                </div>
              )}

              {/* Hover crosshair line */}
              {hoverYear !== null && (
                <div
                  aria-hidden="true"
                  style={{ left: `${(focusYear / Math.max(1, safeHorizon)) * 100}%` }}
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/70"
                />
              )}

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                preserveAspectRatio="none"
                className="block h-full w-full"
                role="img"
                aria-label="Fächerdiagramm über 500 mögliche Börsen-Verläufe"
              >
                <path
                  d={buildBandPath((p) => p.p90, (p) => p.p10)}
                  fill="rgba(224,147,122,0.085)"
                />
                <path
                  d={buildBandPath((p) => p.p75, (p) => p.p25)}
                  fill="rgba(224,147,122,0.19)"
                />
                {targetCapital <= niceAxis.max && (
                  <line
                    x1={0}
                    x2={svgW}
                    y1={toY(targetCapital)}
                    y2={toY(targetCapital)}
                    stroke="#efe7dd"
                    strokeWidth={1.3}
                    strokeDasharray="6 5"
                    opacity={0.72}
                    vectorEffect="non-scaling-stroke"
                  />
                )}
                <path
                  d={buildLinePath((p) => p.p10)}
                  fill="none"
                  stroke="rgba(201,106,97,0.45)"
                  strokeWidth={1.2}
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={buildLinePath((p) => p.p90)}
                  fill="none"
                  stroke="rgba(122,176,147,0.52)"
                  strokeWidth={1.2}
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={buildLinePath((p) => p.p50)}
                  fill="none"
                  stroke="#e0937a"
                  strokeWidth={2.7}
                  vectorEffect="non-scaling-stroke"
                />
                {showSamplePaths && (
                  <>
                    <path
                      d={buildSamplePath(simulation.samplePaths.low)}
                      fill="none"
                      stroke="#c96a61"
                      strokeOpacity={0.78}
                      strokeWidth={1.35}
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={buildSamplePath(simulation.samplePaths.mid)}
                      fill="none"
                      stroke="#efe7dd"
                      strokeOpacity={0.72}
                      strokeWidth={1.35}
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={buildSamplePath(simulation.samplePaths.high)}
                      fill="none"
                      stroke="#7ab093"
                      strokeOpacity={0.78}
                      strokeWidth={1.35}
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                )}
              </svg>
            </div>

            {/* Two-line HTML X-Axis */}
            <div className="mt-1.5 flex items-start justify-between text-[10px] sm:text-[10.5px] text-[#b8afa6] tabular-nums">
              {xTicks.map((yr, idx) => (
                <div
                  key={yr}
                  className={
                    idx === 0
                      ? 'text-left'
                      : idx === xTicks.length - 1
                        ? 'text-right'
                        : 'text-center hidden sm:block'
                  }
                >
                  <span className="block font-medium text-[#efe7dd]/80 leading-tight">
                    {currentYear + yr}
                  </span>
                  <span className="block text-[9.5px] text-[#b8afa6]/80 leading-tight">
                    Alter {age + yr}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Focus Row (always shows hovered year, or end year by default) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 rounded-xl border border-white/[0.08] bg-[#0e0d0d] px-3.5 py-2.5 text-xs tabular-nums">
          <div>
            <span className="block text-[10px] text-[#efe7dd]/50">
              {hoverYear !== null ? 'Fokus (Maus/Tippen)' : 'Endjahr (Standard)'}
            </span>
            <strong className="text-[#efe7dd]">
              J{focusBand.year} · {currentYear + focusBand.year} · A{age + focusBand.year}
            </strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#efe7dd]/50">Pech (P10)</span>
            <strong className="text-[#efe7dd]/85">{formatEuro(focusBand.p10)}</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#efe7dd]/50">Unteres Viertel (P25)</span>
            <strong className="text-[#efe7dd]/90">{formatEuro(focusBand.p25)}</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#e0937a]">Mitte (P50)</span>
            <strong className="text-[#e0937a]">{formatEuro(focusBand.p50)}</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#efe7dd]/50">Oberes Viertel (P75)</span>
            <strong className="text-[#efe7dd]/90">{formatEuro(focusBand.p75)}</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#7ab093]">Rückenwind (P90)</span>
            <strong className={STATUS_POSITIVE.text}>{formatEuro(focusBand.p90)}</strong>
          </div>
        </div>
      </div>

      {/* Mobile (< lg): 1 kompakte Ziel-Hero-Karte + 2-Spalten-Kurzhinweis (keine 3 doppelten KPI-Boxen) */}
      <div className={`lg:hidden print:hidden ${SURFACE_DATA} ${probTone.border} p-3.5 space-y-2.5 tabular-nums`}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/60">
              Ziel-Wahrscheinlichkeit
            </p>
            <p className="text-[11px] text-[#efe7dd]/65 leading-tight mt-0.5">
              ab {formatEuro(targetCapital)} nach {safeHorizon}{'\u00a0'}J.
            </p>
          </div>
          <span className={`font-serif-elegant text-2xl font-bold shrink-0 ${probTone.text}`}>
            {simulation.successPct}{'\u00a0'}%
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-2 text-[11px]">
          <div className="min-w-0">
            <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/50">
              Pech P10
            </span>
            <span className={`block font-semibold leading-tight mt-0.5 ${p10VsContrib >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}`}>
              {p10VsContrib >= 0
                ? `+${formatEuro(p10VsContrib)} über Einzahl.`
                : `−${formatEuro(Math.abs(p10VsContrib))} unter Einzahl.`}
            </span>
          </div>
          <div className="min-w-0 text-right">
            <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/50">
              Mitte P50
            </span>
            <span className="block font-semibold text-[#e0937a] leading-tight mt-0.5">
              {formatEuro(simulation.last.p50)}
            </span>
          </div>
        </div>
      </div>

      {/* Desktop (lg+) & Print: 3 Result Tiles (SURFACE_DATA) unverändert */}
      <div className="hidden lg:grid print:grid grid-cols-3 gap-3 tabular-nums">
        <div className={`${SURFACE_DATA} ${probTone.border} p-4 space-y-1.5`}>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/60">
            Ziel-Wahrscheinlichkeit
          </p>
          <p className={`font-serif-elegant text-2xl font-bold ${probTone.text}`}>
            {simulation.successPct} % der {SIM_RUNS} Läufe
          </p>
          <p className="text-[11px] text-[#efe7dd]/[0.68]">
            liegen nach {safeHorizon} J. bei ≥ {formatEuro(targetCapital)}
          </p>
        </div>

        <div className={`${SURFACE_DATA} p-4 space-y-1.5`}>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/60">
            Schlechtere 10 % (Pech-Rand)
          </p>
          <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd]">
            ca. {formatEuro(simulation.last.p10)}
          </p>
          <p className="text-[11px] text-[#efe7dd]/[0.72] leading-snug">
            {p10VsContrib >= 0 ? (
              <>
                Selbst hier noch{' '}
                <strong className={STATUS_POSITIVE.text}>
                  +{formatEuro(p10VsContrib)} über deinen {formatEuro(totalContributions)}{' '}
                  Einzahlungen
                </strong>
                !
              </>
            ) : (
              <>
                ca.{' '}
                <strong className={STATUS_CAUTION.text}>
                  {formatEuro(Math.abs(p10VsContrib))} unter deinen {formatEuro(totalContributions)}{' '}
                  Einzahlungen
                </strong>
                .
              </>
            )}
          </p>
        </div>

        <div className={`${SURFACE_DATA} border-[#e0937a]/[0.28] p-4 space-y-1.5`}>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a]/85">
            Mitte (P50) &amp; Gute 10 % (Rückenwind)
          </p>
          <p className="font-serif-elegant text-xl sm:text-2xl font-bold text-[#e0937a]">
            {formatEuro(simulation.last.p50)}{' '}
            <span className={`text-base sm:text-lg font-semibold ${STATUS_POSITIVE.text}`}>
              / {formatEuro(simulation.last.p90)}
            </span>
          </p>
          <p className="text-[11px] text-[#efe7dd]/65">
            Typischer Mittelwert vs. Top-10-%-Verlauf
          </p>
        </div>
      </div>

      {/* Endwert-Histogramm: Wo landen die 500 Verläufe am Ende? */}
      <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-2.5 lg:space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5">
            <h4 className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#efe7dd]/85">
              Wo landen die {SIM_RUNS} Verläufe am Ende?
            </h4>
            <InfoTooltip
              title={`Verteilung nach ${safeHorizon} Jahren`}
              text={`Jeder Balken zählt, wie viele der ${SIM_RUNS} Test-Zukünfte in genau dieser Euro-Stufe landen. Grüne Balken erreichen oder übertreffen dein Ziel.`}
            />
          </div>
          <span className="text-[10.5px] sm:text-[11px] text-[#efe7dd]/55 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#7ab093]" />
              ab {formatEuro(targetCapital)}
              <span className="hidden sm:inline"> (Ziel erreicht)</span>
            </span>
          </span>
        </div>

        {/* Mobile (< lg): kompaktes vertikales 6-Säulen-Histogramm */}
        <div className="lg:hidden print:hidden space-y-1 tabular-nums">
          <div className="grid grid-cols-6 gap-1.5 items-end">
            {histogramBins.map((bin) => {
              const barHeightPct =
                bin.count > 0 ? Math.max(6, (bin.count / maxBinCount) * 100) : 2;
              return (
                <div key={bin.label} className="flex flex-col items-center gap-1 min-w-0">
                  <span
                    className={`text-[10px] font-semibold leading-none whitespace-nowrap ${
                      bin.meetsTarget ? STATUS_POSITIVE.text : 'text-[#efe7dd]/85'
                    }`}
                  >
                    {bin.pct}{'\u00a0'}%
                  </span>
                  <div className="h-24 w-full flex items-end rounded-md bg-[#0d0c0c] px-1 pt-1 pb-0.5">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        bin.meetsTarget
                          ? 'bg-[#7ab093]/85 border-t border-[#7ab093]'
                          : 'bg-[#e0937a]/45 border-t border-[#e0937a]/70'
                      }`}
                      style={{ height: `${barHeightPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-[#efe7dd]/65 leading-none tracking-tight whitespace-nowrap">
                    {bin.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-right text-[9.5px] text-[#efe7dd]/45">(Tsd. €)</p>
        </div>

        {/* Desktop (lg+) & Print: unverändert */}
        <div className="hidden lg:grid print:grid grid-cols-6 gap-2.5 items-end tabular-nums">
          {histogramBins.map((bin) => {
            const barHeightPct =
              bin.count > 0 ? Math.max(8, (bin.count / maxBinCount) * 100) : 2;
            return (
              <div key={bin.label} className="space-y-1.5">
                <div className="text-center text-[10.5px]">
                  <strong className={bin.meetsTarget ? STATUS_POSITIVE.text : 'text-[#efe7dd]/85'}>
                    {bin.count}
                  </strong>{' '}
                  <span className="text-[#efe7dd]/50">({bin.pct} %)</span>
                </div>
                <div className="h-[64px] w-full flex items-end rounded-lg bg-[#0d0c0c] px-1.5 pt-1.5 pb-0.5">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      bin.meetsTarget
                        ? 'bg-[#7ab093]/80 border-t border-[#7ab093]'
                        : 'bg-[#e0937a]/40 border-t border-[#e0937a]/65'
                    }`}
                    style={{ height: `${barHeightPct}%` }}
                  />
                </div>
                <p className="text-center text-[10px] text-[#efe7dd]/65 leading-tight">
                  {bin.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 1-Zeilen-Aha-Hebel: Was ändert +100 € / Mt.? */}
      <div className="rounded-xl border border-[#e0937a]/25 bg-[#181412] px-4 py-3 text-xs leading-relaxed text-[#efe7dd]/[0.82] flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <span>
          Mit <strong className="text-[#e0937a]">+100 € / Mt.</strong> mehr Sparrate steigt deine
          Ziel-Wahrscheinlichkeit von{' '}
          <strong className="text-[#efe7dd]">{simulation.successPct} %</strong> auf{' '}
          <strong className={STATUS_POSITIVE.text}>{boostSim.successPct} %</strong> (Mitte:{' '}
          <strong className={STATUS_POSITIVE.text}>{formatSignedEuro(medianBoostEuro)}</strong>).
        </span>
        <button
          type="button"
          onClick={() => onNavigateTab('stellschrauben')}
          className="wb-no-print inline-flex min-h-[44px] sm:min-h-[30px] shrink-0 items-center gap-1 font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
        >
          <span>Hebel im Detail → Stellschrauben</span>
        </button>
      </div>

      {/* Honest Disclaimer + Stresstest Bridge */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-[#efe7dd]/[0.62]">
        <span>
          500 zufällige Börsen-Verläufe · lokal im Browser berechnet (vor Steuern, keine Prognose).
          Starke Crashs &amp; lange Durststrecken prüfst du gezielt unter →
        </span>
        <button
          type="button"
          onClick={() => onNavigateTab('stresstest')}
          className="wb-no-print inline-flex min-h-[44px] sm:min-h-[32px] shrink-0 items-center gap-1 font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer"
        >
          <span>Stresstest</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export default MonteCarloCard;
