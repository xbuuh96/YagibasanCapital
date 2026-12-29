import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  Plus,
  Minus,
  Camera,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  ShieldCheck,
  Clock,
  Sparkles,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';

export interface WealthRankToolProps {
  /** Steuert die Sichtbarkeit der Komponente (Standard: true) */
  isOpen?: boolean;
  /** Optionaler Callback zum Schließen des Modals/Containers */
  onClose?: () => void;
  /** Wird aufgerufen, wenn der Nutzer zum 1:1 Mentoring-Audit wechseln möchte */
  onOpenAudit?: () => void;
  /** Wird aufgerufen, wenn der Nutzer zum kostenlosen Budgetplaner wechseln möchte */
  onNavigateToBudget?: () => void;
  /** Übergabe in den Generationen-Rechner (Schritt 05 → 06) */
  onTransferToGenerationen?: (payload: {
    startCapital: number;
    monthlySavings: number;
  }) => void;
  /** Optional vorbefülltes Vermögen aus dem Freiheits-Rechner */
  prefilledWealth?: number | null;
  /** Optional vorbefülltes Alter aus dem Freiheits-Rechner */
  prefilledAge?: number | null;
  /** Optional vorbefüllte monatliche Sparrate aus dem Freiheits-Rechner */
  prefilledMonthlySavings?: number | null;
  /** Zähler, damit eine erneute Übernahme zuverlässig ausgelöst wird */
  prefillVersion?: number;
}

interface AgeBenchmark {
  label: string;
  minAge: number;
  maxAge: number;
  median: number; // Top 50 %
  top20: number;  // Top 20 %
  top10: number;  // Top 10 %
  top1: number;   // Top 1 %
}

interface StandingResult {
  percentile: number;
  barProgress: number;
  tierTitle: string;
}

interface MilestoneTarget {
  label: string;
  amount: number;
}

type MilestoneTierId = 'median' | 'top20' | 'top10' | 'top1';

interface MilestoneChartPoint {
  year: number;
  etfBalance: number;
  cashBalance: number;
  etfReached: boolean;
}

interface WealthResultCardProps {
  age: number;
  wealth: number;
  benchmark: AgeBenchmark;
  standing: StandingResult;
  nextMilestone: MilestoneTarget;
  isScreenshotMode?: boolean;
}

const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';

const DEFAULT_AGE = 24;
const DEFAULT_MONTHLY_SAVINGS = 300;
const QUICK_WEALTH_CHIPS: readonly number[] = [2500, 15000, 50000, 150000];

/**
 * Exakte Ankerpunkte für Fortschrittsleiste, Stufen-Markierungen und 4-Spalten-Beschriftung:
 * - Start: 0 % (Spalte 1 linksbündig)
 * - Ø Gruppe: 37.5 % (exakte geometrische Mitte von Spalte 2 im 4-Spalten-Raster)
 * - Top 20 %: 62.5 % (exakte geometrische Mitte von Spalte 3 im 4-Spalten-Raster)
 * - Top 10 %: 93 % (sauber über Spalte 4 rechtsbündig ausgerichtet; 93–100 % = Top 10 % bis Top 1 %)
 */
const BAR_ANCHOR_MEDIAN = 37.5;
const BAR_ANCHOR_TOP20 = 62.5;
const BAR_ANCHOR_TOP10 = 93;

const BENCHMARKS: readonly AgeBenchmark[] = [
  {
    label: '18–24 Jahre',
    minAge: 18,
    maxAge: 24,
    median: 2500,
    top20: 9500,
    top10: 18000,
    top1: 48000,
  },
  {
    label: '25–29 Jahre',
    minAge: 25,
    maxAge: 29,
    median: 8500,
    top20: 24000,
    top10: 45000,
    top1: 135000,
  },
  {
    label: '30–34 Jahre',
    minAge: 30,
    maxAge: 34,
    median: 19000,
    top20: 52000,
    top10: 95000,
    top1: 260000,
  },
  {
    label: '35–45 Jahre',
    minAge: 35,
    maxAge: 45,
    median: 35000,
    top20: 90000,
    top10: 165000,
    top1: 420000,
  },
];

/**
 * Erzeugt die smarte, gestaffelte Werteskala von 0 € bis 300.000 €:
 * - 0 € bis 25.000 € in 250-€-Schritten
 * - 25.000 € bis 100.000 € in 1.000-€-Schritten
 * - 100.000 € bis 300.000 € in 2.500-€-Schritten
 */
const buildWealthSteps = (): number[] => {
  const steps: number[] = [];
  for (let v = 0; v <= 25000; v += 250) {
    steps.push(v);
  }
  for (let v = 26000; v <= 100000; v += 1000) {
    steps.push(v);
  }
  for (let v = 102500; v <= 300000; v += 2500) {
    steps.push(v);
  }
  return steps;
};

const WEALTH_STEPS: readonly number[] = buildWealthSteps();
const MAX_WEALTH_INDEX = WEALTH_STEPS.length - 1;
const DEFAULT_WEALTH_INDEX = WEALTH_STEPS.indexOf(4500);
const RESOLVED_DEFAULT_WEALTH_INDEX =
  DEFAULT_WEALTH_INDEX >= 0 ? DEFAULT_WEALTH_INDEX : 18;

/** Findet den nächstgelegenen Index in der gestaffelten Vermögensskala */
const findClosestWealthIndex = (targetValue: number): number => {
  let closestIdx = 0;
  let smallestDiff = Math.abs(WEALTH_STEPS[0] - targetValue);

  for (let i = 1; i < WEALTH_STEPS.length; i += 1) {
    const diff = Math.abs(WEALTH_STEPS[i] - targetValue);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      closestIdx = i;
    }
  }
  return closestIdx;
};

/** Formatiert Beträge sauber im deutschen Währungsformat ohne Nachkommastellen */
const formatEuro = (value: number): string => {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
};

/** Kompakte Darstellung für mobile Meilenstein-Beschriftungen (z. B. 165 Tsd. €) */
const formatCompactEuro = (value: number): string => {
  if (value >= 100000) {
    return `${Math.round(value / 1000)} Tsd. €`;
  }
  return formatEuro(value);
};

/** Kompakte Achsen-Beschriftung für den Meilenstein-SVG-Chart (ohne Aufrunden bei halben Tausendern, z. B. 18,5k €) */
const formatAxisEuro = (value: number): string => {
  if (value >= 1_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value / 1_000_000)} Mio.`;
  }
  if (value >= 1000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value / 1000)}k €`;
  }
  return `${Math.round(value)} €`;
};

/** Berechnet die exakte horizontale Mitte des 22px-Slider-Thumbs für Skalen-Labels */
const sliderThumbCenterLeft = (
  value: number,
  min: number,
  max: number
): string => {
  const ratio = (value - min) / (max - min);
  const pct = ratio * 100;
  const thumbOffsetPx = (0.5 - ratio) * 22;
  return `calc(${pct.toFixed(4)}% + ${thumbOffsetPx.toFixed(2)}px)`;
};

/** Formatiert Jahreszahlen mit maximal einer Nachkommastelle im deutschen Format */
const formatYears = (years: number): string => {
  const rounded = Math.max(0.1, Math.round(years * 10) / 10);
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(rounded);
  return `${formatted} ${rounded === 1 ? 'Jahr' : 'Jahre'}`;
};

/** Ermittelt den passenden Benchmark-Datensatz für das gewählte Alter */
const getBenchmarkForAge = (age: number): AgeBenchmark => {
  return (
    BENCHMARKS.find((b) => age >= b.minAge && age <= b.maxAge) || BENCHMARKS[0]
  );
};

/**
 * Berechnet das Perzentil ("Weiter als X %") sowie die visuelle Position
 * auf der 4-stufigen Fortschrittsleiste passend zu den Raster-Ankern.
 */
const calculateStanding = (
  wealth: number,
  benchmark: AgeBenchmark
): StandingResult => {
  const { median, top20, top10, top1 } = benchmark;

  let percentile = 0;
  let barProgress = 0;
  let tierTitle = 'Fundament-Phase';

  if (wealth <= 0) {
    percentile = 5;
    barProgress = 2;
    tierTitle = 'Startpunkt';
  } else if (wealth < median) {
    const ratio = wealth / median;
    percentile = Math.round(5 + ratio * 45);
    barProgress = 2 + ratio * (BAR_ANCHOR_MEDIAN - 2);
    tierTitle = 'Aufbauphase';
  } else if (wealth < top20) {
    const ratio = (wealth - median) / (top20 - median);
    percentile = Math.round(50 + ratio * 30);
    barProgress =
      BAR_ANCHOR_MEDIAN + ratio * (BAR_ANCHOR_TOP20 - BAR_ANCHOR_MEDIAN);
    tierTitle = 'Über dem Durchschnitt';
  } else if (wealth < top10) {
    const ratio = (wealth - top20) / (top10 - top20);
    percentile = Math.round(80 + ratio * 10);
    barProgress =
      BAR_ANCHOR_TOP20 + ratio * (BAR_ANCHOR_TOP10 - BAR_ANCHOR_TOP20);
    tierTitle = 'Top 20 % deiner Altersgruppe';
  } else if (wealth < top1) {
    const ratio = (wealth - top10) / (top1 - top10);
    percentile = Math.round(90 + ratio * 9);
    barProgress = BAR_ANCHOR_TOP10 + ratio * (99 - BAR_ANCHOR_TOP10);
    tierTitle = 'Top 10 % deiner Altersgruppe';
  } else {
    percentile = 99;
    barProgress = 100;
    tierTitle = 'Top 1 % deiner Altersgruppe';
  }

  return {
    percentile: Math.min(99, Math.max(1, percentile)),
    barProgress: Math.min(100, Math.max(2, barProgress)),
    tierTitle,
  };
};

/** Bestimmt den nächsten erreichbaren Meilenstein basierend auf dem aktuellen Vermögen */
const getNextMilestone = (
  wealth: number,
  benchmark: AgeBenchmark
): MilestoneTarget => {
  if (wealth < benchmark.median) {
    return { label: 'Ø Gruppe (Top 50 %)', amount: benchmark.median };
  }
  if (wealth < benchmark.top20) {
    return { label: 'Top 20 %', amount: benchmark.top20 };
  }
  if (wealth < benchmark.top10) {
    return { label: 'Top 10 %', amount: benchmark.top10 };
  }
  if (wealth < benchmark.top1) {
    return { label: 'Top 1 %', amount: benchmark.top1 };
  }
  const nextRoundStep = Math.ceil((wealth + 25000) / 50000) * 50000;
  return {
    label: 'Nächstes Etappenziel',
    amount: Math.max(benchmark.top1 + 50000, nextRoundStep),
  };
};

/**
 * Berechnet die Dauer bis zum nächsten Meilenstein bei 7 % p.a. (weltweiter Aktien-ETF)
 * im Vergleich zu 0 % p.a. (unverzinstes Girokonto).
 */
const calculateFutureLever = (
  currentWealth: number,
  targetAmount: number,
  monthlySavings: number,
  currentAge: number
) => {
  const gap = Math.max(0, targetAmount - currentWealth);
  if (gap === 0 || monthlySavings <= 0) {
    return {
      monthsInvested: 0,
      yearsInvested: 0,
      targetAge: currentAge,
      monthsCash: 0,
      yearsCash: 0,
      yearsSaved: 0,
      monthsSaved: 0,
    };
  }

  // Monatlicher Zinsfaktor für exakt 7,0 % effektive Jahresrendite
  const monthlyRate = Math.pow(1.07, 1 / 12) - 1;

  let balance = currentWealth;
  let monthsInvested = 0;
  const maxMonths = 12 * 60; // Sicherheitsdeckel bei 60 Jahren

  while (balance < targetAmount && monthsInvested < maxMonths) {
    balance = balance * (1 + monthlyRate) + monthlySavings;
    monthsInvested += 1;
  }

  const monthsCash = Math.ceil(gap / monthlySavings);
  const monthsSaved = Math.max(0, monthsCash - monthsInvested);

  const yearsInvested = monthsInvested / 12;
  const yearsCash = monthsCash / 12;
  const yearsSaved = monthsSaved / 12;
  const targetAge = Math.round(currentAge + yearsInvested);

  return {
    monthsInvested,
    yearsInvested,
    targetAge,
    monthsCash,
    yearsCash,
    yearsSaved,
    monthsSaved,
  };
};

/**
 * Glatte rechtsschiefe Dichtefunktion (0..100) mit Maximum bei ~37,5 % (Ø Gruppe / Median)
 * für die Vermögensverteilungskurve.
 */
const distributionDensity = (t: number): number => {
  const clamped = Math.max(0, Math.min(100, t));
  const peak = BAR_ANCHOR_MEDIAN;
  const sigma = clamped <= peak ? 19 : 29;
  const z = (clamped - peak) / sigma;
  return 0.08 + 0.92 * Math.exp(-0.5 * z * z);
};

/**
 * Erzeugt Stützpunkte für den kompakten Meilenstein-Chart (ETF 7 % p.a. vs. Girokonto 0 %)
 * vom Startzeitpunkt bis zum Erreichen des nächsten Meilensteins im Girokonto.
 */
const buildMilestoneSeries = (
  currentWealth: number,
  targetAmount: number,
  monthlySavings: number,
  monthsCash: number
): MilestoneChartPoint[] => {
  const horizonMonths = Math.max(6, Math.min(monthsCash, 12 * 40));
  const monthlyRate = Math.pow(1.07, 1 / 12) - 1;
  const numSteps = Math.min(12, Math.max(6, Math.ceil(horizonMonths / 12) + 1));

  const points: MilestoneChartPoint[] = [];
  for (let i = 0; i <= numSteps; i += 1) {
    const month = Math.round((horizonMonths * i) / numSteps);
    let etfVal = currentWealth;
    for (let m = 0; m < month; m += 1) {
      etfVal = etfVal * (1 + monthlyRate) + monthlySavings;
    }
    const cashVal = currentWealth + monthlySavings * month;
    points.push({
      year: Math.round((month / 12) * 10) / 10,
      etfBalance: Math.min(targetAmount, etfVal),
      cashBalance: Math.min(targetAmount, cashVal),
      etfReached: etfVal >= targetAmount,
    });
  }
  return points;
};

/**
 * Ausgelagerte interne Ergebnis-Karte:
 * Wird identisch in der normalen Ansicht und im Screenshot-Modus gerendert.
 */
const WealthResultCard: React.FC<WealthResultCardProps> = ({
  age,
  wealth,
  benchmark,
  standing,
  nextMilestone,
  isScreenshotMode = false,
}) => {
  const [logoError, setLogoError] = useState<boolean>(false);

  // Indikator-Punkt leicht begrenzen, damit er an den Track-Enden nicht abschneidet
  const indicatorLeft = Math.min(98.5, Math.max(1.5, standing.barProgress));

  // SVG-Geometrie für die Verteilungs-Kurve
  const distSvgWidth = 420;
  const distSvgHeight = 76;
  const distPadX = 8;
  const distPadTop = 10;
  const distPadBottom = 8;
  const distPlotW = distSvgWidth - distPadX * 2;
  const distPlotH = distSvgHeight - distPadTop - distPadBottom;
  const distBaselineY = distPadTop + distPlotH;

  const { fullCurvePath, filledAreaPath, markerX, markerY } = useMemo(() => {
    const sampleCount = 80;
    const coords: Array<{ t: number; x: number; y: number }> = [];
    for (let i = 0; i <= sampleCount; i += 1) {
      const t = (i / sampleCount) * 100;
      const d = distributionDensity(t);
      const x = distPadX + (t / 100) * distPlotW;
      const y = distBaselineY - d * distPlotH;
      coords.push({ t, x, y });
    }

    const fullLine = coords
      .map(
        (pt, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`
      )
      .join(' ');

    const clampedPos = Math.min(99.5, Math.max(1.5, standing.barProgress));
    const mX = distPadX + (clampedPos / 100) * distPlotW;
    const mY = distBaselineY - distributionDensity(clampedPos) * distPlotH;

    const areaCoords = coords.filter((pt) => pt.t <= clampedPos);
    areaCoords.push({ t: clampedPos, x: mX, y: mY });

    const areaLine = areaCoords
      .map(
        (pt, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`
      )
      .join(' ');

    const filledPath = `${areaLine} L ${mX.toFixed(2)} ${distBaselineY.toFixed(
      2
    )} L ${distPadX.toFixed(2)} ${distBaselineY.toFixed(2)} Z`;

    return {
      fullCurvePath: fullLine,
      filledAreaPath: filledPath,
      markerX: mX,
      markerY: mY,
    };
  }, [standing.barProgress, distPlotW, distPlotH, distBaselineY]);

  const gapToNextMilestone = Math.max(0, nextMilestone.amount - wealth);
  // Exakte prozentuale X-Position des Marker-Punkts im SVG (inkl. distPadX)
  const markerSvgPct = (markerX / distSvgWidth) * 100;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[#e0937a]/50 bg-gradient-to-b from-[#1a1a1a] via-[#111111] to-[#0a0a0a] ${
        isScreenshotMode
          ? 'p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.88)]'
          : 'p-5 sm:p-7 shadow-[0_16px_50px_rgba(0,0,0,0.65)]'
      }`}
    >
      {/* Dezenter Kupfer-Lichtakzent im Hintergrund */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#e0937a]/[0.12] blur-3xl" />

      <div
        className={`relative z-10 flex flex-col ${
          isScreenshotMode ? 'space-y-6' : 'space-y-5'
        }`}
      >
        {/* Karten-Kopf: Yagibasan Capital Logo mit Kupfer-Glow + Ranking-Badge */}
        <div
          className={`flex flex-col items-center gap-3 border-b border-white/10 pb-4 ${
            isScreenshotMode
              ? 'sm:items-start'
              : 'sm:flex-row sm:items-center sm:justify-between'
          }`}
        >
          <div className="flex w-full items-center justify-center sm:w-auto sm:justify-start">
            {!logoError ? (
              <img
                src={LOGO_SRC}
                alt="Yagibasan Capital Logo"
                onError={() => setLogoError(true)}
                className="h-11 w-auto object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.22)] sm:h-12"
              />
            ) : (
              <span className="font-serif-elegant text-xl sm:text-2xl font-semibold tracking-wider text-[#efe7dd] drop-shadow-[0_0_10px_rgba(224,147,122,0.22)]">
                YAGIBASAN <span className="text-[#e0937a]">CAPITAL</span>
              </span>
            )}
          </div>

          <span className="mx-auto inline-flex w-fit items-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e0937a] whitespace-nowrap sm:mx-0">
            VERMÖGENS-RANKING DE (OHNE ERBE)
          </span>
        </div>

        {/* Hauptergebnis */}
        <div
          className={
            isScreenshotMode
              ? 'py-1 text-center'
              : 'flex flex-col justify-between gap-3 sm:flex-row sm:items-end'
          }
        >
          <div>
            {isScreenshotMode && (
              <p className="mb-1.5 text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                Altersgruppe {benchmark.label}
              </p>
            )}
            <div
              className={`font-serif-elegant font-semibold tracking-tight text-[#efe7dd] ${
                isScreenshotMode
                  ? 'text-4xl sm:text-5xl'
                  : 'text-3xl sm:text-4xl'
              }`}
            >
              Weiter als{' '}
              <span className="bg-gradient-to-r from-[#c07a63] to-[#e0937a] bg-clip-text text-transparent">
                {standing.percentile} %
              </span>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-neutral-300 leading-relaxed">
              deiner Altersgruppe ({age} Jahre) ·{' '}
              <span className="whitespace-nowrap">
                Nettovermögen:{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {formatEuro(wealth)}
                </span>
              </span>
            </p>
          </div>

          <div
            className={`inline-flex w-fit items-center gap-1.5 rounded-full border border-[#e0937a]/30 bg-[#0a0a0a]/80 px-3 py-1 text-[11px] sm:text-xs font-medium text-[#efe7dd] whitespace-nowrap shrink-0 ${
              isScreenshotMode ? 'mx-auto mt-3' : ''
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>{standing.tierTitle}</span>
          </div>
        </div>

        {/* Präzise ausgerichtete, überlappungsfreie Fortschrittsleiste (Mobile & Desktop) */}
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5 sm:p-4">
          <div className="relative py-2">
            {/* Hintergrund-Track */}
            <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
              {/* Fortschrittsbalken */}
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                style={{ width: `${standing.barProgress}%` }}
              />
              {/* Stufen-Markierungen exakt auf den Ankerpunkten der 4 Spalten */}
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/20"
                style={{ left: `${BAR_ANCHOR_MEDIAN}%` }}
              />
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/20"
                style={{ left: `${BAR_ANCHOR_TOP20}%` }}
              />
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#e0937a]/50"
                style={{ left: `${BAR_ANCHOR_TOP10}%` }}
              />
            </div>

            {/* Sichtbarer Positions-Indikator des Nutzers */}
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              style={{ left: `${indicatorLeft}%` }}
            >
              <div className="h-4 w-4 rounded-full border-2 border-[#0a0a0a] bg-[#efe7dd] shadow-[0_0_12px_rgba(224,147,122,0.9)]" />
            </div>
          </div>

          {/* 4-Spalten-Raster: überlappungsfrei auf Smartphone & Desktop, synchron mit den Track-Markierungen */}
          <div className="grid grid-cols-4 gap-1 text-[10px] sm:text-xs leading-tight">
            <div className="min-w-0 text-left">
              <span className="block truncate font-medium text-neutral-300">
                Start
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-neutral-500 tabular-nums">
                0 €
              </span>
            </div>

            <div className="min-w-0 text-center">
              <span
                className={`block truncate font-medium ${
                  wealth >= benchmark.median
                    ? 'text-[#efe7dd]'
                    : 'text-neutral-400'
                }`}
              >
                Ø Gruppe
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-neutral-500 tabular-nums">
                {formatCompactEuro(benchmark.median)}
              </span>
            </div>

            <div className="min-w-0 text-center">
              <span
                className={`block truncate font-medium ${
                  wealth >= benchmark.top20
                    ? 'text-[#efe7dd]'
                    : 'text-neutral-400'
                }`}
              >
                Top 20 %
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-neutral-500 tabular-nums">
                {formatCompactEuro(benchmark.top20)}
              </span>
            </div>

            <div className="min-w-0 text-right">
              <span
                className={`block truncate font-medium ${
                  wealth >= benchmark.top10
                    ? 'text-[#e0937a]'
                    : 'text-neutral-400'
                }`}
              >
                Top 10 %
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-neutral-500 tabular-nums">
                {formatCompactEuro(benchmark.top10)}
              </span>
            </div>
          </div>
        </div>

        {/* Verteilungs-Kurve („Deine Position in der Verteilung“) */}
        <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5 sm:p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-300">
              Deine Position in der Verteilung
            </span>
            <span className="inline-flex items-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap tabular-nums">
              Perzentil {standing.percentile} %
            </span>
          </div>

          {/* Überlappungsfreie Label-Spur exakt über dem Marker-Punkt */}
          <div className="relative h-6 w-full">
            <span
              className="absolute top-0 -translate-x-1/2 inline-flex items-center rounded-full border border-[#e0937a]/60 bg-[#1a1a1a] px-2.5 py-0.5 text-[10px] font-semibold text-[#efe7dd] shadow-[0_2px_10px_rgba(224,147,122,0.28)] whitespace-nowrap transition-all duration-300"
              style={{
                left: `clamp(44px, ${markerSvgPct.toFixed(3)}%, calc(100% - 44px))`,
              }}
            >
              Du bist hier
            </span>
          </div>

          <svg
            viewBox={`0 0 ${distSvgWidth} ${distSvgHeight}`}
            className="block h-auto w-full select-none"
            role="img"
            aria-label={`Verteilungskurve: Du liegst weiter als ${standing.percentile} Prozent deiner Altersgruppe`}
          >
            <defs>
              <linearGradient
                id="wealthDistFill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#e0937a" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#e0937a" stopOpacity="0.04" />
              </linearGradient>
            </defs>

            {/* Grundlinie */}
            <line
              x1={distPadX}
              y1={distBaselineY}
              x2={distSvgWidth - distPadX}
              y2={distBaselineY}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={1}
            />

            {/* Gefüllte Fläche bis zur Nutzer-Position */}
            <path d={filledAreaPath} fill="url(#wealthDistFill)" />

            {/* Vollständige Kurvenlinie in Kupfer */}
            <path
              d={fullCurvePath}
              fill="none"
              stroke="#e0937a"
              strokeWidth={2}
              strokeLinecap="round"
            />

            {/* Vertikale Hilfslinie von der Label-Spur durch den Marker bis zur Grundlinie */}
            <line
              x1={markerX}
              y1={0}
              x2={markerX}
              y2={distBaselineY}
              stroke="#e0937a"
              strokeOpacity={0.65}
              strokeWidth={1.25}
              strokeDasharray="3 3"
            />

            {/* Marker-Punkt auf der Kurve */}
            <circle
              cx={markerX}
              cy={markerY}
              r={5.5}
              fill="#e0937a"
              fillOpacity={0.28}
            />
            <circle
              cx={markerX}
              cy={markerY}
              r={3.5}
              fill="#efe7dd"
              stroke="#e0937a"
              strokeWidth={1.75}
            />
          </svg>
        </div>

        {/* 1-Zeilen-Zusammenfassung direkt unter der Kurve */}
        <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/65 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-300">
          Du liegst vor{' '}
          <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
            {standing.percentile} %
          </span>{' '}
          der Altersgruppe{' '}
          <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
            {benchmark.label}
          </span>
          {gapToNextMilestone > 0 ? (
            <>
              {' '}
              – noch{' '}
              <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                {formatEuro(gapToNextMilestone)}
              </span>{' '}
              bis{' '}
              <span className="font-semibold text-[#efe7dd]">
                {nextMilestone.label}
              </span>
              .
            </>
          ) : (
            <> – du hast den aktuellen Meilenstein bereits erreicht.</>
          )}
        </p>

        {/* Schlichter, typografischer Karten-Footer */}
        <div
          className={`flex flex-col items-center border-t border-white/10 text-center ${
            isScreenshotMode ? 'pt-5' : 'pt-4'
          }`}
        >
          <p className="font-serif-elegant text-[11px] sm:text-xs font-medium uppercase tracking-[0.32em] text-[#efe7dd]/90">
            WERTE FÜR GENERATIONEN
          </p>
          <p className="mt-1.5 text-[10px] font-medium tracking-[0.22em] text-[#e0937a]/80">
            yagibasan-capital.de
          </p>
        </div>
      </div>
    </div>
  );
};

export const WealthRankTool: React.FC<WealthRankToolProps> = ({
  isOpen = true,
  onClose,
  onOpenAudit,
  onNavigateToBudget,
  onTransferToGenerationen,
  prefilledWealth = null,
  prefilledAge = null,
  prefilledMonthlySavings = null,
  prefillVersion = 0,
}) => {
  const [age, setAge] = useState<number>(DEFAULT_AGE);
  const [wealthIndex, setWealthIndex] = useState<number>(
    RESOLVED_DEFAULT_WEALTH_INDEX
  );
  const [monthlySavings, setMonthlySavings] = useState<number>(
    DEFAULT_MONTHLY_SAVINGS
  );
  const [isScreenshotMode, setIsScreenshotMode] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [headerLogoError, setHeaderLogoError] = useState<boolean>(false);

  // Interaktiver Hover-/Tap-Zustand für den Meilenstein-Chart & aktive Stufe auf der Leiter
  const [selectedTierId, setSelectedTierId] = useState<MilestoneTierId | null>(
    null
  );
  const [hoveredStepIdx, setHoveredStepIdx] = useState<number | null>(null);
  const [selectedStepIdx, setSelectedStepIdx] = useState<number | null>(null);

  const copyTimerRef = useRef<number | null>(null);
  const mouseDownOnBackdropRef = useRef<boolean>(false);

  const wealth = WEALTH_STEPS[wealthIndex] ?? 4500;

  // Aktuelle smarte Schrittweite für Barrierefreiheit / Aria-Labels
  const currentStepSize =
    wealth < 25000 ? 250 : wealth < 100000 ? 1000 : 2500;

  // Aufräumen des Kopier-Timers beim Unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Übernimmt Vermögen, Alter & Sparrate aus dem Freiheits-Rechner (Schritt 04 → 05)
  useEffect(() => {
    if (prefillVersion <= 0) return;
    if (prefilledAge !== null) {
      setAge(Math.min(70, Math.max(16, Math.round(prefilledAge))));
    }
    if (prefilledWealth !== null) {
      let closestIdx = 0;
      let smallestDiff = Math.abs(WEALTH_STEPS[0] - prefilledWealth);
      for (let i = 1; i < WEALTH_STEPS.length; i += 1) {
        const diff = Math.abs(WEALTH_STEPS[i] - prefilledWealth);
        if (diff < smallestDiff) {
          smallestDiff = diff;
          closestIdx = i;
        }
      }
      setWealthIndex(closestIdx);
    }
    if (prefilledMonthlySavings !== null) {
      setMonthlySavings(
        Math.min(5000, Math.max(50, Math.round(prefilledMonthlySavings)))
      );
    }
    setSelectedTierId(null);
    setHoveredStepIdx(null);
    setSelectedStepIdx(null);
  }, [prefilledWealth, prefilledAge, prefilledMonthlySavings, prefillVersion]);

  // ESC-Taste schließt zuerst die Screenshot-Ansicht, danach das Modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isScreenshotMode) {
          setIsScreenshotMode(false);
        } else if (onClose) {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isScreenshotMode, onClose]);

  const benchmark = useMemo(() => getBenchmarkForAge(age), [age]);
  const standing = useMemo(
    () => calculateStanding(wealth, benchmark),
    [wealth, benchmark]
  );
  const nextMilestone = useMemo(
    () => getNextMilestone(wealth, benchmark),
    [wealth, benchmark]
  );

  // Alle 4 Stufen der Altersgruppe bis Top 1 % für die klickbare Meilenstein-Leiter
  const milestoneLadder = useMemo(() => {
    const tiers: Array<{
      id: MilestoneTierId;
      label: string;
      shortLabel: string;
      amount: number;
    }> = [
      {
        id: 'median',
        label: 'Ø Gruppe (Top 50 %)',
        shortLabel: 'Ø Gruppe',
        amount: benchmark.median,
      },
      {
        id: 'top20',
        label: 'Top 20 %',
        shortLabel: 'Top 20 %',
        amount: benchmark.top20,
      },
      {
        id: 'top10',
        label: 'Top 10 %',
        shortLabel: 'Top 10 %',
        amount: benchmark.top10,
      },
      {
        id: 'top1',
        label: 'Top 1 %',
        shortLabel: 'Top 1 %',
        amount: benchmark.top1,
      },
    ];

    return tiers.map((tier) => {
      const isReached = wealth >= tier.amount;
      const gap = Math.max(0, tier.amount - wealth);
      const projection = calculateFutureLever(
        wealth,
        tier.amount,
        monthlySavings,
        age
      );
      return {
        ...tier,
        isReached,
        gap,
        projection,
      };
    });
  }, [benchmark, wealth, monthlySavings, age]);

  // Bei Änderung von Alter oder Vermögen wieder automatisch den nächsten offenen Meilenstein fokussieren
  useEffect(() => {
    setSelectedTierId(null);
  }, [age, wealth]);

  const activeTier = useMemo(() => {
    if (selectedTierId !== null) {
      const found = milestoneLadder.find((t) => t.id === selectedTierId);
      if (found) return found;
    }
    return (
      milestoneLadder.find((t) => !t.isReached) ||
      milestoneLadder[milestoneLadder.length - 1]
    );
  }, [milestoneLadder, selectedTierId]);

  const top1Tier = milestoneLadder[milestoneLadder.length - 1];
  const hasOpenTargetUpToTop1 = !top1Tier.isReached;
  const chartHorizonMonths = useMemo(() => {
    if (!hasOpenTargetUpToTop1) return 12;
    const cashMonths = top1Tier.projection.monthsCash;
    const etfMonths = top1Tier.projection.monthsInvested;
    return Math.max(
      6,
      Math.min(cashMonths, Math.max(12 * 40, Math.ceil(etfMonths * 1.15)))
    );
  }, [
    hasOpenTargetUpToTop1,
    top1Tier.projection.monthsCash,
    top1Tier.projection.monthsInvested,
  ]);

  const futureProjection = activeTier.projection;

  const milestoneSeries = useMemo(
    () =>
      buildMilestoneSeries(
        wealth,
        top1Tier.amount,
        monthlySavings,
        chartHorizonMonths
      ),
    [wealth, top1Tier.amount, monthlySavings, chartHorizonMonths]
  );

  // Chart-Auswahl zurücksetzen, wenn sich die Stützpunkt-Anzahl ändert
  useEffect(() => {
    if (selectedStepIdx !== null && selectedStepIdx >= milestoneSeries.length) {
      setSelectedStepIdx(null);
    }
    if (hoveredStepIdx !== null && hoveredStepIdx >= milestoneSeries.length) {
      setHoveredStepIdx(null);
    }
  }, [milestoneSeries.length, selectedStepIdx, hoveredStepIdx]);

  const activeStepIdx = hoveredStepIdx ?? selectedStepIdx;
  const activeMilestonePoint =
    activeStepIdx !== null ? milestoneSeries[activeStepIdx] ?? null : null;

  const isDefaultState =
    age === DEFAULT_AGE &&
    wealthIndex === RESOLVED_DEFAULT_WEALTH_INDEX &&
    monthlySavings === DEFAULT_MONTHLY_SAVINGS &&
    !isScreenshotMode;

  if (!isOpen) {
    return null;
  }

  /**
   * Schließt das Modal ausschließlich bei einem echten Klick auf den dunklen Hintergrund
   * außerhalb der Dialog-Box (und niemals im Screenshot-Modus oder beim Ziehen eines Sliders).
   */
  const handleBackdropMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    mouseDownOnBackdropRef.current =
      !isScreenshotMode && event.target === event.currentTarget;
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (
      !isScreenshotMode &&
      mouseDownOnBackdropRef.current &&
      event.target === event.currentTarget
    ) {
      onClose?.();
    }
    mouseDownOnBackdropRef.current = false;
  };

  const handleReset = () => {
    setAge(DEFAULT_AGE);
    setWealthIndex(RESOLVED_DEFAULT_WEALTH_INDEX);
    setMonthlySavings(DEFAULT_MONTHLY_SAVINGS);
    setIsScreenshotMode(false);
    setSelectedTierId(null);
    setHoveredStepIdx(null);
    setSelectedStepIdx(null);
  };

  const stepWealthByIndex = (deltaIndex: number) => {
    setWealthIndex((prev) =>
      Math.min(MAX_WEALTH_INDEX, Math.max(0, prev + deltaIndex))
    );
  };

  const selectQuickWealth = (amount: number) => {
    setWealthIndex(findClosestWealthIndex(amount));
  };

  const handleCopyResult = async () => {
    const shareText = `Vermögens-Ranking DE (ohne Erbe): Mit ${age} Jahren und ${formatEuro(
      wealth
    )} aktuellem Vermögen bin ich weiter als ${
      standing.percentile
    } % meiner Altersgruppe (${
      standing.tierTitle
    }). Vermögens-Check auf yagibasan-capital.de`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    } catch {
      // Stilles Fehlerhandling, falls Zwischenablage im Browser blockiert ist
      setCopied(false);
    }
  };

  const ageFillPercent = ((age - 18) / (45 - 18)) * 100;
  const wealthFillPercent = (wealthIndex / MAX_WEALTH_INDEX) * 100;
  const savingsFillPercent = ((monthlySavings - 50) / (2000 - 50)) * 100;
  const remainingGapToTop1 = Math.max(0, top1Tier.amount - wealth);

  // Normalisierte Prozent-Geometrie (0..100) für den erweiterten Chart „Weg bis Top 1 %“
  // SVG zeichnet nur Kurven & Linien (preserveAspectRatio="none" + non-scaling-stroke),
  // während alle Achsen-, Stufen- und Marker-Labels scharfe HTML-Overlays sind (kein SVG-Text-Schrumpfen auf Mobile).
  const msMinY = wealth;
  const msMaxY = Math.max(top1Tier.amount, wealth + 1);
  const msSpanY = Math.max(1, msMaxY - msMinY);
  const msCount = Math.max(1, milestoneSeries.length - 1);
  const msHorizonYears = Math.max(
    0.1,
    milestoneSeries[milestoneSeries.length - 1]?.year ||
      chartHorizonMonths / 12 ||
      1
  );

  const mapMsXPct = (idx: number) => (idx / msCount) * 100;
  const mapMsYearXPct = (yr: number) =>
    Math.min(100, Math.max(0, (yr / msHorizonYears) * 100));
  const mapMsYPct = (val: number) =>
    100 - ((val - msMinY) / msSpanY) * 100;

  // ETF-Kurve endet exakt beim Erreichen von Top 1 % (kein flaches Weiterlaufen)
  const etfEndYear = Math.min(top1Tier.projection.yearsInvested, msHorizonYears);
  const etfTargetXPct = mapMsYearXPct(etfEndYear);
  const etfTargetYPct = mapMsYPct(top1Tier.amount);

  const etfCurveCoords = (() => {
    if (!hasOpenTargetUpToTop1) return [];
    const monthlyRate = Math.pow(1.07, 1 / 12) - 1;
    const sampleSteps = 28;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= sampleSteps; i += 1) {
      const yr = (etfEndYear * i) / sampleSteps;
      const exactMonths = yr * 12;
      const wholeMonths = Math.floor(exactMonths);
      const fracMonth = exactMonths - wholeMonths;
      let val = wealth;
      for (let m = 0; m < wholeMonths; m += 1) {
        val = val * (1 + monthlyRate) + monthlySavings;
      }
      if (fracMonth > 0) {
        val =
          val * Math.pow(1 + monthlyRate, fracMonth) +
          monthlySavings * fracMonth;
      }
      const clampedVal =
        i === sampleSteps
          ? top1Tier.amount
          : Math.min(top1Tier.amount, val);
      pts.push({ x: mapMsYearXPct(yr), y: mapMsYPct(clampedVal) });
    }
    return pts;
  })();

  const etfLinePath = etfCurveCoords
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`
    )
    .join(' ');

  const etfAreaPath =
    etfCurveCoords.length > 0
      ? `${etfLinePath} L ${etfTargetXPct.toFixed(2)} 100 L 0 100 Z`
      : '';

  const cashLinePath = milestoneSeries
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${mapMsXPct(idx).toFixed(2)} ${mapMsYPct(
          pt.cashBalance
        ).toFixed(2)}`
    )
    .join(' ');

  // Referenzlinien & HTML-Labels für Top 20 %, Top 10 % und Top 1 % (mind. 12 % vertikaler Abstand -> kein Overlap auf Mobile)
  const chartReferenceTiers = (() => {
    if (!hasOpenTargetUpToTop1) return [];
    const candidates = milestoneLadder
      .filter((t) => t.id !== 'median' && !t.isReached)
      .reverse(); // Top 1 % zuerst für höchste Priorität
    const placedYPcts: number[] = [100]; // Grundlinie (Startvermögen) reservieren

    return candidates
      .map((tier) => {
        const yPct = mapMsYPct(tier.amount);
        const crossXPct = mapMsYearXPct(
          Math.min(tier.projection.yearsInvested, msHorizonYears)
        );
        const collides = placedYPcts.some((py) => Math.abs(py - yPct) < 12);
        const showLabel = tier.id === 'top1' || !collides;
        if (showLabel) {
          placedYPcts.push(yPct);
        }
        return {
          tier,
          yPct,
          crossXPct,
          showLabel,
          isSelected: activeTier.id === tier.id,
        };
      })
      .reverse();
  })();

  const formatShortYearTick = (yr: number): string => {
    const formatted = new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(yr);
    return `${formatted} J.`;
  };
  const midSeriesPoint =
    milestoneSeries[Math.floor(milestoneSeries.length / 2)];
  const endSeriesPoint = milestoneSeries[milestoneSeries.length - 1];

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center overflow-y-auto bg-[#0a0a0a]/[0.92] p-0 sm:p-6 backdrop-blur-md font-['Montserrat',sans-serif] text-[#efe7dd]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wealth-rank-title"
    >
      {/* Lokale Stil-Definitionen für die Website-Serifenschrift & Kupfer-Slider */}
      <style>{`
        .font-serif-elegant {
          font-family: 'Playfair Display', Georgia, serif;
        }

        .yagibasan-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
        }

        .yagibasan-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
        }

        .yagibasan-slider::-webkit-slider-thumb:hover {
          transform: scale(1.08);
          background: #efe7dd;
        }

        .yagibasan-slider::-moz-range-thumb {
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
        }
      `}</style>

      {/* Screenshot-Modus: Zentriert ausschließlich die Ergebnis-Karte für Smartphone-Screenshots */}
      {isScreenshotMode ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="my-auto flex w-full max-w-md flex-col items-center justify-center px-3 py-6"
        >
          <div className="mb-4 flex items-center gap-2 rounded-full border border-[#e0937a]/30 bg-[#1a1a1a]/90 px-3.5 py-1.5 text-xs text-[#efe7dd]/80">
            <Camera className="h-3.5 w-3.5 text-[#e0937a]" />
            <span>Bereit für deinen Handy-Screenshot</span>
          </div>

          <WealthResultCard
            age={age}
            wealth={wealth}
            benchmark={benchmark}
            standing={standing}
            nextMilestone={nextMilestone}
            isScreenshotMode
          />

          <div className="mt-6 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setIsScreenshotMode(false)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#1a1a1a] px-5 py-3 text-xs sm:text-sm font-medium text-[#efe7dd] transition hover:border-[#e0937a]/60 hover:bg-[#222222] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-[#e0937a]" />
              <span>Zurück zur Bearbeitung</span>
            </button>
            <span className="text-[11px] text-neutral-500">
              Oder ESC-Taste drücken zum Zurückkehren
            </span>
          </div>
        </div>
      ) : (
        /* Reguläre Hauptansicht im Dark-Luxury-Container (Mobile: Fullscreen-Sheet, Desktop: max-w-2xl) */
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative min-h-screen sm:min-h-0 sm:my-auto w-full max-w-2xl overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border sm:border-white/10 bg-[#111111] shadow-[0_25px_80px_rgba(0,0,0,0.85)]"
        >
          {/* Top-Akzentlinie */}
          <div className="h-1 w-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#c07a63]" />

          {/* 1. Header */}
          <div className="relative border-b border-white/10 bg-[#1a1a1a]/65 px-4 py-5 sm:px-8 sm:py-6">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Vermögens-Check schließen"
                className="absolute right-3.5 top-3.5 sm:right-6 sm:top-6 flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/10 bg-[#0a0a0a]/80 text-neutral-400 transition hover:border-[#e0937a]/50 hover:text-[#efe7dd] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 px-12 sm:justify-start sm:gap-3 sm:pl-0 sm:pr-11">
              <div className="flex w-full items-center justify-center sm:w-auto sm:justify-start">
                {!headerLogoError ? (
                  <img
                    src={LOGO_SRC}
                    alt="Yagibasan Capital Logo"
                    onError={() => setHeaderLogoError(true)}
                    className="h-9 sm:h-10 w-auto object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.22)]"
                  />
                ) : (
                  <span className="font-serif-elegant text-base sm:text-lg font-semibold tracking-wider text-[#efe7dd]">
                    YAGIBASAN <span className="text-[#e0937a]">CAPITAL</span>
                  </span>
                )}
              </div>
              <span className="hidden sm:inline-block h-4 w-px bg-white/15" />
              <span className="inline-flex items-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
                Vermögens-Check
              </span>
              <span className="text-[11px] font-medium text-[#e0937a]/80 tabular-nums whitespace-nowrap">
                Schritt 5 / 6
              </span>
            </div>

            <div className="mt-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="min-w-0 flex-1 sm:pr-2">
                <h2
                  id="wealth-rank-title"
                  className="font-serif-elegant text-2xl sm:text-3xl font-semibold tracking-tight text-[#efe7dd]"
                >
                  Wo stehst du in deinem Alter?
                </h2>
                <p className="mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-neutral-400">
                  Vergleiche dein aktuelles Vermögen (ohne Erbe &amp;
                  Schenkungen) mit deiner Altersgruppe in Deutschland.
                </p>
              </div>

              {/* Dezenter „Zurücksetzen“-Button im Header */}
              <button
                type="button"
                onClick={handleReset}
                disabled={isDefaultState}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isDefaultState
                    ? 'border-white/5 bg-[#0a0a0a]/40 text-neutral-600 cursor-default'
                    : 'border-white/15 bg-[#0a0a0a]/80 text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd] cursor-pointer'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#e0937a]" />
                <span>Zurücksetzen</span>
              </button>
            </div>
          </div>

          <div className="space-y-6 p-4 pb-8 sm:p-8">
            {/* 2. Eingabe-Bereich */}
            <div className="grid grid-cols-1 gap-5 rounded-xl border border-white/10 bg-[#1a1a1a]/55 p-4 sm:p-5">
              {/* Regler: Alter */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="age-slider"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Dein aktuelles Alter
                  </label>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                      {age} Jahre
                    </span>
                    <span className="text-[11px] text-neutral-400 whitespace-nowrap">
                      (Gruppe {benchmark.label})
                    </span>
                  </div>
                </div>
                <input
                  id="age-slider"
                  type="range"
                  min={18}
                  max={45}
                  step={1}
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${ageFillPercent}%, #0a0a0a ${ageFillPercent}%, #0a0a0a 100%)`,
                  }}
                />
                <div className="mt-1.5 flex justify-between text-[11px] text-neutral-500">
                  <span>18 Jahre</span>
                  <span>30 Jahre</span>
                  <span>45 Jahre</span>
                </div>
              </div>

              <div className="h-px bg-white/10" />

              {/* Regler, Feinjustierung & Schnellwahl-Chips: Aktuelles Vermögen */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="wealth-slider"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Aktuelles Vermögen
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => stepWealthByIndex(-1)}
                      disabled={wealthIndex <= 0}
                      aria-label={`Vermögen verringern (Schrittweite ${formatEuro(
                        currentStepSize
                      )})`}
                      className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0a0a0a] text-neutral-300 transition hover:border-[#e0937a]/60 hover:text-[#efe7dd] disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[112px] text-center text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                      {formatEuro(wealth)}
                    </span>
                    <button
                      type="button"
                      onClick={() => stepWealthByIndex(1)}
                      disabled={wealthIndex >= MAX_WEALTH_INDEX}
                      aria-label={`Vermögen erhöhen (Schrittweite ${formatEuro(
                        currentStepSize
                      )})`}
                      className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0a0a0a] text-neutral-300 transition hover:border-[#e0937a]/60 hover:text-[#efe7dd] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  id="wealth-slider"
                  type="range"
                  min={0}
                  max={MAX_WEALTH_INDEX}
                  step={1}
                  value={wealthIndex}
                  onChange={(e) => setWealthIndex(Number(e.target.value))}
                  aria-valuetext={formatEuro(wealth)}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${wealthFillPercent}%, #0a0a0a ${wealthFillPercent}%, #0a0a0a 100%)`,
                  }}
                />
                <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                  <span className="absolute left-0 top-0 whitespace-nowrap">
                    0 €
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        findClosestWealthIndex(25000),
                        0,
                        MAX_WEALTH_INDEX
                      ),
                    }}
                  >
                    25.000 €
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        findClosestWealthIndex(100000),
                        0,
                        MAX_WEALTH_INDEX
                      ),
                    }}
                  >
                    100.000 €
                  </span>
                  <span className="absolute right-0 top-0 whitespace-nowrap">
                    300.000 €
                  </span>
                </div>

                {/* 4 kompakte Schnellwahl-Chips für schnelle Smartphone-Bedienung */}
                <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2">
                  {QUICK_WEALTH_CHIPS.map((chipAmount) => {
                    const isActive = wealth === chipAmount;
                    return (
                      <button
                        key={chipAmount}
                        type="button"
                        onClick={() => selectQuickWealth(chipAmount)}
                        className={`min-h-[44px] sm:min-h-[36px] rounded-lg border px-1.5 sm:px-2 py-2 text-[11px] sm:text-xs font-medium tabular-nums transition cursor-pointer ${
                          isActive
                            ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                            : 'border-white/10 bg-[#0a0a0a]/80 text-neutral-300 hover:border-[#e0937a]/50 hover:text-[#efe7dd]'
                        }`}
                      >
                        {formatEuro(chipAmount)}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-3 text-[11px] sm:text-xs leading-relaxed text-neutral-400">
                  Alles, was du dir selbst erarbeitet hast minus Schulden – ohne
                  Erbe oder Schenkungen.
                </p>
              </div>
            </div>

            {/* 3. Ergebnis-Karte (identische Teilkomponente für Normal- & Screenshot-Modus) */}
            <WealthResultCard
              age={age}
              wealth={wealth}
              benchmark={benchmark}
              standing={standing}
              nextMilestone={nextMilestone}
            />

            {/* 4. Zukunfts-Hebel (Sparrate 50 € bis 2.000 €) */}
            <div className="rounded-xl border border-white/10 bg-[#1a1a1a]/55 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#e0937a]">
                <TrendingUp className="h-4 w-4" />
                <span>Dein Zukunfts-Hebel</span>
              </div>

              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label
                    htmlFor="savings-slider"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Monatliche Sparrate
                  </label>
                  <span className="text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                    {formatEuro(monthlySavings)}{' '}
                    <span className="text-xs font-normal text-neutral-400">
                      / Monat
                    </span>
                  </span>
                </div>

                <input
                  id="savings-slider"
                  type="range"
                  min={50}
                  max={2000}
                  step={25}
                  value={monthlySavings}
                  onChange={(e) => setMonthlySavings(Number(e.target.value))}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${savingsFillPercent}%, #0a0a0a ${savingsFillPercent}%, #0a0a0a 100%)`,
                  }}
                />
                <div className="mt-1.5 flex justify-between text-[11px] text-neutral-500">
                  <span>50 €</span>
                  <span>1.000 €</span>
                  <span>2.000 €</span>
                </div>
              </div>

              {/* Dynamische Meilenstein-Berechnung (7 % p.a. ETF vs. 0 % Girokonto) */}
              <div className="mt-4 rounded-xl border border-[#e0937a]/25 bg-[#0a0a0a]/85 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <span className="text-xs text-neutral-400">
                    Gewählter Meilenstein:
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-[#efe7dd] tabular-nums">
                    {activeTier.label} ({formatEuro(activeTier.amount)})
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Szenario 1: Weltweiter Aktien-ETF (7 % p.a.) */}
                  <div className="rounded-lg border border-[#e0937a]/30 bg-[#1a1a1a]/75 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#e0937a]">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span>Weltweiter Aktien-ETF (7 % p.a.)</span>
                    </div>
                    {activeTier.isReached ? (
                      <>
                        <p className="mt-1.5 text-base sm:text-lg font-bold text-[#efe7dd]">
                          Bereits erreicht
                        </p>
                        <p className="text-xs text-neutral-400">
                          Du liegst bereits bei oder über {formatEuro(activeTier.amount)}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1.5 text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums">
                          in {formatYears(futureProjection.yearsInvested)}
                        </p>
                        <p className="text-xs text-neutral-400">
                          erreicht mit ca.{' '}
                          <span className="font-semibold text-neutral-200 tabular-nums">
                            {futureProjection.targetAge} Jahren
                          </span>
                        </p>
                      </>
                    )}
                  </div>

                  {/* Szenario 2: Unverzinstes Girokonto (0 %) & Zeitersparnis */}
                  <div className="rounded-lg border border-white/10 bg-[#111111] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>Girokonto (0 % Zinsen)</span>
                    </div>
                    {activeTier.isReached ? (
                      <>
                        <p className="mt-1.5 text-base sm:text-lg font-semibold text-neutral-300 tabular-nums">
                          0 Jahre
                        </p>
                        <p className="text-xs text-[#e0937a]">
                          Stufe bereits geschafft
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1.5 text-base sm:text-lg font-semibold text-neutral-300 tabular-nums">
                          {formatYears(futureProjection.yearsCash)}
                        </p>
                        <p className="text-xs text-[#e0937a]">
                          {futureProjection.monthsSaved >= 1
                            ? `Du sparst ${formatYears(
                                futureProjection.yearsSaved
                              )} durch Investieren`
                            : 'Kurze Distanz bis zum Ziel'}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* Klickbare Meilenstein-Leiter bis Top 1 % */}
                <div className="mt-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-300">
                      Meilenstein-Leiter ({benchmark.label})
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      Stufe wählen zum Vergleichen
                    </span>
                  </div>

                  <div className="space-y-2" role="list">
                    {milestoneLadder.map((tier) => {
                      const isActive = activeTier.id === tier.id;
                      const statusLabel = tier.isReached
                        ? 'Erreicht'
                        : isActive
                        ? 'Aktiv'
                        : 'Offen';

                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setSelectedTierId(tier.id)}
                          aria-pressed={isActive}
                          className={`min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                            isActive
                              ? 'border-[#e0937a]/75 bg-[#e0937a]/[0.12] shadow-[0_0_20px_rgba(224,147,122,0.12)]'
                              : tier.isReached
                              ? 'border-white/10 bg-[#111111]/70 hover:border-white/20'
                              : 'border-white/10 bg-[#141414]/90 hover:border-[#e0937a]/45'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`text-xs sm:text-sm font-semibold ${
                                  isActive
                                    ? 'text-[#efe7dd]'
                                    : tier.isReached
                                    ? 'text-neutral-300'
                                    : 'text-[#efe7dd]/90'
                                }`}
                              >
                                {tier.label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                  tier.isReached
                                    ? 'border-white/15 bg-white/5 text-neutral-300'
                                    : isActive
                                    ? 'border-[#e0937a]/60 bg-[#e0937a]/20 text-[#e0937a]'
                                    : 'border-white/10 bg-[#0a0a0a] text-neutral-400'
                                }`}
                              >
                                {tier.isReached && (
                                  <Check className="h-2.5 w-2.5 text-[#e0937a]" />
                                )}
                                <span>{statusLabel}</span>
                              </span>
                            </div>
                            <span className="text-xs sm:text-sm font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                              {formatEuro(tier.amount)}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
                            {tier.isReached ? (
                              <span className="text-neutral-400">
                                Bereits erreicht · Rest-Abstand 0 €
                              </span>
                            ) : (
                              <>
                                <span className="text-neutral-400">
                                  Abstand:{' '}
                                  <span className="font-medium text-neutral-200">
                                    {formatEuro(tier.gap)}
                                  </span>
                                </span>
                                <span className="text-[#e0937a]">
                                  ETF (7 %):{' '}
                                  <span className="font-semibold">
                                    {formatYears(tier.projection.yearsInvested)}
                                  </span>
                                </span>
                                <span className="text-neutral-300">
                                  {tier.projection.monthsSaved >= 1
                                    ? `Spart ${formatYears(
                                        tier.projection.yearsSaved
                                      )} vs. Girokonto`
                                    : 'Kurze Distanz vs. Girokonto'}
                                </span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Erweiterter Chart „Weg bis Top 1 %“ (ETF 7 % vs. Girokonto 0 %) */}
                <div className="mt-4 rounded-xl border border-white/10 bg-[#111111]/90 px-2.5 py-3 sm:p-3.5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-300">
                      Weg bis Top 1 %
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap tabular-nums">
                      {hasOpenTargetUpToTop1
                        ? `Abstand Top 1 %: ${formatEuro(remainingGapToTop1)}`
                        : `Top 1 % (${formatEuro(top1Tier.amount)}) erreicht`}
                    </span>
                  </div>

                  {!hasOpenTargetUpToTop1 ? (
                    <div className="rounded-lg border border-[#e0937a]/30 bg-[#0a0a0a]/85 px-4 py-5 text-center">
                      <p className="font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
                        Alle Stufen bis Top 1 % erreicht
                      </p>
                      <p className="mt-1 text-xs text-neutral-400">
                        Dein Vermögen ({formatEuro(wealth)}) liegt bereits über
                        der Top-1-%-Schwelle deiner Altersgruppe (
                        {formatEuro(top1Tier.amount)}).
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Eigene Top-Spur für das kompakte „Ziel erreicht“-Badge (Mindestabstand zu Linien & oberem Rand) */}
                      {top1Tier.projection.yearsInvested > 0 && (
                        <div className="relative mb-2 ml-11 sm:ml-14 h-6 pt-0.5">
                          <span
                            className="absolute top-0.5 -translate-x-1/2 inline-flex items-center rounded-full border border-[#e0937a]/55 bg-[#1a1a1a] px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold leading-none text-[#e0937a] shadow-[0_2px_8px_rgba(0,0,0,0.45)] whitespace-nowrap"
                            style={{
                              left: `clamp(38px, ${etfTargetXPct.toFixed(
                                2
                              )}%, calc(100% - 38px))`,
                            }}
                          >
                            Ziel erreicht
                          </span>
                        </div>
                      )}

                      {/* Chart-Hauptbereich: Scharfe HTML-Y-Achse + responsive SVG-Kurven (min-h-[220px] mobil, 250px Desktop) */}
                      <div className="flex items-stretch">
                        {/* Y-Achse als HTML-Overlay (kein SVG-Text-Schrumpfen) */}
                        <div className="relative w-11 sm:w-14 shrink-0 pr-2 text-right text-[10px] sm:text-xs tabular-nums whitespace-nowrap select-none">
                          <span className="absolute right-2 bottom-0 translate-y-1/2 text-neutral-400">
                            {formatAxisEuro(msMinY)}
                          </span>
                          {chartReferenceTiers.map(
                            (ref) =>
                              (ref.tier.id === 'top1' || ref.showLabel) && (
                                <span
                                  key={`y-${ref.tier.id}`}
                                  className={`absolute right-2 -translate-y-1/2 ${
                                    ref.tier.id === 'top1' || ref.isSelected
                                      ? 'font-medium text-[#e0937a]'
                                      : 'text-neutral-400'
                                  }`}
                                  style={{ top: `${ref.yPct.toFixed(2)}%` }}
                                >
                                  {formatAxisEuro(ref.tier.amount)}
                                </span>
                              )
                          )}
                        </div>

                        {/* Plot-Fläche mit SVG-Linien/Flächen + runden HTML-Markern & Stufen-Labels */}
                        <div
                          className="relative min-h-[220px] sm:min-h-[250px] flex-1 select-none"
                          onMouseLeave={() => setHoveredStepIdx(null)}
                        >
                          <svg
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            className="absolute inset-0 block h-full w-full overflow-visible"
                            role="img"
                            aria-label={`Verlaufsdiagramm Weg bis Top 1 Prozent (${formatEuro(
                              top1Tier.amount
                            )}): Weltweiter Aktien-ETF mit 7 Prozent gegen Girokonto mit 0 Prozent`}
                          >
                            <defs>
                              <linearGradient
                                id="msEtfArea"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="0%"
                                  stopColor="#e0937a"
                                  stopOpacity="0.32"
                                />
                                <stop
                                  offset="100%"
                                  stopColor="#e0937a"
                                  stopOpacity="0.02"
                                />
                              </linearGradient>
                            </defs>

                            {/* Grundlinie */}
                            <line
                              x1={0}
                              y1={100}
                              x2={100}
                              y2={100}
                              stroke="rgba(255,255,255,0.14)"
                              strokeWidth={1}
                              vectorEffect="non-scaling-stroke"
                            />

                            {/* Referenzlinien für Top 20 %, Top 10 %, Top 1 % */}
                            {chartReferenceTiers.map((ref) => (
                              <line
                                key={`line-${ref.tier.id}`}
                                x1={0}
                                y1={ref.yPct}
                                x2={100}
                                y2={ref.yPct}
                                stroke={
                                  ref.tier.id === 'top1'
                                    ? 'rgba(224,147,122,0.5)'
                                    : ref.isSelected
                                    ? 'rgba(224,147,122,0.55)'
                                    : 'rgba(255,255,255,0.12)'
                                }
                                strokeWidth={1}
                                strokeDasharray="3 3"
                                vectorEffect="non-scaling-stroke"
                              />
                            ))}

                            {/* Fläche unter ETF-7%-Kurve */}
                            <path d={etfAreaPath} fill="url(#msEtfArea)" />

                            {/* Girokonto 0% Linie (gedeckt gestrichelt) */}
                            <path
                              d={cashLinePath}
                              fill="none"
                              stroke="rgba(239,231,221,0.45)"
                              strokeWidth={1.75}
                              strokeDasharray="4 3"
                              vectorEffect="non-scaling-stroke"
                            />

                            {/* ETF 7% Linie (Kupfer) – endet exakt bei Top 1 % */}
                            <path
                              d={etfLinePath}
                              fill="none"
                              stroke="#e0937a"
                              strokeWidth={2.5}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              vectorEffect="non-scaling-stroke"
                            />

                            {/* Vertikale Ziel-Linie am Endpunkt der ETF-Kurve */}
                            {top1Tier.projection.yearsInvested > 0 && (
                              <line
                                x1={etfTargetXPct}
                                y1={etfTargetYPct}
                                x2={etfTargetXPct}
                                y2={100}
                                stroke="#e0937a"
                                strokeOpacity={0.65}
                                strokeWidth={1.25}
                                strokeDasharray="3 3"
                                vectorEffect="non-scaling-stroke"
                              />
                            )}
                          </svg>

                          {/* HTML-Stufen-Labels rechts im Chart (klar lesbar, kein Overlap) */}
                          {chartReferenceTiers.map(
                            (ref) =>
                              ref.showLabel && (
                                <span
                                  key={`lbl-${ref.tier.id}`}
                                  className={`pointer-events-none absolute right-1 rounded bg-[#111111]/80 px-1 text-[10px] sm:text-xs tabular-nums whitespace-nowrap ${
                                    ref.tier.id === 'top1'
                                      ? 'translate-y-1 font-semibold text-[#e0937a]'
                                      : ref.isSelected
                                      ? '-translate-y-full -mt-0.5 font-semibold text-[#e0937a]'
                                      : '-translate-y-full -mt-0.5 font-medium text-[#efe7dd]/65'
                                  }`}
                                  style={{ top: `${ref.yPct.toFixed(2)}%` }}
                                >
                                  {ref.tier.shortLabel}
                                </span>
                              )
                          )}

                          {/* Runde HTML-Marker auf der ETF-Kurve für Top 20 % & Top 10 % */}
                          {chartReferenceTiers
                            .filter((ref) => ref.tier.id !== 'top1')
                            .map((ref) => (
                              <span
                                key={`dot-${ref.tier.id}`}
                                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e0937a] ${
                                  ref.isSelected
                                    ? 'h-2.5 w-2.5 bg-[#efe7dd]'
                                    : 'h-2 w-2 bg-[#1a1a1a]'
                                }`}
                                style={{
                                  left: `${ref.crossXPct.toFixed(2)}%`,
                                  top: `${ref.yPct.toFixed(2)}%`,
                                }}
                              />
                            ))}

                          {/* Ziel-Marker-Punkt am Endpunkt (Top 1 %) */}
                          {top1Tier.projection.yearsInvested > 0 && (
                            <span
                              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border-2 border-[#e0937a] bg-[#efe7dd] shadow-[0_0_8px_rgba(224,147,122,0.85)]"
                              style={{
                                left: `${etfTargetXPct.toFixed(2)}%`,
                                top: `${etfTargetYPct.toFixed(2)}%`,
                              }}
                            />
                          )}

                          {/* Aktiver Hover-/Tap-Indikator */}
                          {activeStepIdx !== null && activeMilestonePoint && (
                            <>
                              <span
                                className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 border-l border-dashed border-[#e0937a]/60"
                                style={{
                                  left: `${mapMsXPct(activeStepIdx).toFixed(2)}%`,
                                }}
                              />
                              <span
                                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border border-[#111111] bg-[#efe7dd]"
                                style={{
                                  left: `${mapMsXPct(activeStepIdx).toFixed(2)}%`,
                                  top: `${mapMsYPct(
                                    activeMilestonePoint.cashBalance
                                  ).toFixed(2)}%`,
                                }}
                              />
                              {activeMilestonePoint.year <= etfEndYear + 0.05 && (
                                <span
                                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-[#efe7dd] bg-[#e0937a]"
                                  style={{
                                    left: `${mapMsXPct(activeStepIdx).toFixed(
                                      2
                                    )}%`,
                                    top: `${mapMsYPct(
                                      activeMilestonePoint.etfBalance
                                    ).toFixed(2)}%`,
                                  }}
                                />
                              )}
                            </>
                          )}

                          {/* Interaktive vertikale Hit-Spalten über die gesamte Plot-Höhe */}
                          <div className="absolute inset-0 flex">
                            {milestoneSeries.map((_, idx) => (
                              <button
                                key={idx}
                                type="button"
                                aria-label={`Verlauf Punkt ${idx + 1} anzeigen`}
                                onMouseEnter={() => setHoveredStepIdx(idx)}
                                onClick={() =>
                                  setSelectedStepIdx((prev) =>
                                    prev === idx ? null : idx
                                  )
                                }
                                className="h-full flex-1 cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* X-Achsen-Labels als klares HTML-Overlay (Heute, Mitte, Ende) */}
                      <div className="mt-2.5 flex items-center justify-between pl-11 sm:pl-14 text-[10px] sm:text-xs text-neutral-400 tabular-nums whitespace-nowrap">
                        <span>Heute</span>
                        {midSeriesPoint && midSeriesPoint.year > 0 && (
                          <span>{formatShortYearTick(midSeriesPoint.year)}</span>
                        )}
                        {endSeriesPoint && (
                          <span>{formatShortYearTick(endSeriesPoint.year)}</span>
                        )}
                      </div>

                      {/* Hover-/Tap-Detailbox unterhalb des Charts (stabile Höhe, kein Springen) */}
                      <div
                        aria-live="polite"
                        className="mt-2.5 flex min-h-[60px] sm:min-h-[46px] items-center rounded-lg border border-white/10 bg-[#0a0a0a]/90 px-3 py-2 text-[11px] sm:text-xs"
                      >
                        {activeMilestonePoint ? (
                          <div className="flex w-full flex-col gap-1">
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                              <span className="font-semibold text-[#efe7dd] tabular-nums">
                                {activeMilestonePoint.year === 0
                                  ? 'Start (Heute)'
                                  : `Nach ${formatYears(
                                      activeMilestonePoint.year
                                    )}`}
                              </span>
                              <span className="text-neutral-300 tabular-nums">
                                ETF (7 %):{' '}
                                <span className="font-semibold text-[#e0937a]">
                                  {formatEuro(activeMilestonePoint.etfBalance)}
                                </span>{' '}
                                · Girokonto:{' '}
                                <span className="font-semibold text-[#efe7dd]">
                                  {formatEuro(activeMilestonePoint.cashBalance)}
                                </span>
                              </span>
                            </div>
                            {activeMilestonePoint.etfBalance >
                              activeMilestonePoint.cashBalance && (
                              <p className="text-[10px] sm:text-[11px] text-[#e0937a] tabular-nums">
                                ETF-Vorsprung: +
                                {formatEuro(
                                  activeMilestonePoint.etfBalance -
                                    activeMilestonePoint.cashBalance
                                )}
                                {activeMilestonePoint.etfReached
                                  ? ` · Top 1 % (${formatEuro(
                                      top1Tier.amount
                                    )}) erreicht!`
                                  : ''}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-neutral-400">
                            <span>
                              Tippe oder fahre über den Verlauf für
                              Jahres-Details.
                            </span>
                            <div className="flex items-center gap-3 text-[10px]">
                              <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                                <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                                ETF (7 %)
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-neutral-300">
                                <span className="h-2 w-2 rounded-full bg-[#efe7dd]/50" />
                                Girokonto (0 %)
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Einheitliche „Nächster Schritt“-Karte (05 → 06) */}
            {onTransferToGenerationen && (
              <div className="rounded-xl border border-[#e0937a]/25 bg-[#111] p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e0937a]">
                      Nächster Schritt
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                      Rechne mit deinem Vermögen von{' '}
                      <span className="font-semibold text-[#efe7dd] tabular-nums">
                        {formatEuro(wealth)}
                      </span>{' '}
                      als Startkapital über 3 Generationen weiter.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onTransferToGenerationen({
                        startCapital: wealth,
                        monthlySavings,
                      })
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/65 bg-[#e0937a]/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                  >
                    <span>In Generationen-Rechner</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* 5. Aktionen unten */}
            <div className="flex flex-col gap-3 pt-1">
              {/* Beide Haupt-CTAs dauerhaft und stabil nebeneinander */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onNavigateToBudget?.()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e0937a]/60 bg-[#1a1a1a] px-4 py-3.5 text-xs sm:text-sm font-semibold text-[#efe7dd] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition hover:border-[#e0937a] hover:bg-[#e0937a]/15 cursor-pointer"
                >
                  <span>Kostenlosen Budgetplaner sichern</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a]" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenAudit?.()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#c07a63] to-[#e0937a] px-4 py-3.5 text-xs sm:text-sm font-semibold text-[#0a0a0a] shadow-[0_8px_25px_rgba(224,147,122,0.3)] transition hover:from-[#efe7dd] hover:to-[#efe7dd] cursor-pointer"
                >
                  <span>1:1 Mentoring-Audit anfragen</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>

              {/* Sekundäre Aktionen: Screenshot-Ansicht (nur mobil) & Ergebnis kopieren */}
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setIsScreenshotMode(true)}
                  className="inline-flex min-h-[44px] md:hidden items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1a1a1a] px-4 py-3 text-xs sm:text-sm font-medium text-[#efe7dd] transition hover:border-[#e0937a]/60 hover:bg-[#222222] cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-[#e0937a]" />
                  <span>Screenshot-Ansicht</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyResult}
                  className={`inline-flex min-h-[44px] md:col-span-2 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium transition cursor-pointer ${
                    copied
                      ? 'border-[#e0937a]/70 bg-[#e0937a]/15 text-[#efe7dd]'
                      : 'border-white/15 bg-[#1a1a1a] text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#e0937a]" />
                      <span>Ergebnis kopiert</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#e0937a]" />
                      <span>Ergebnis kopieren</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WealthRankTool;
