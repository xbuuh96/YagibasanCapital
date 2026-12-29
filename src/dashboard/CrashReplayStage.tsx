import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { QuietSelect } from './QuietSelect';
import type { QuietSelectOption } from './QuietSelect';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_STAGE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { HISTORICAL_CRASH_REPLAYS } from './historicalCrashesData';
import type { HistoricalCrashReplay } from './historicalCrashesData';

export type ReplayChartView = 'value' | 'drawdown' | 'shares';
export type ReplaySpeedSeconds = 10 | 20 | 30;
export type CourageDecision = 'panic' | 'hold' | 'buy' | null;

export interface CrashReplayPoint {
  month: number;
  phase: string;
  withSavings: number;
  withReserve: number;
  withoutSavings: number;
  panicCash: number;
  savingsSleeveValue: number;
  drawdownWithPct: number;
  drawdownWithoutPct: number;
  sharePriceIdx: number;
  sharesBought: number;
  reserveTrancheFired: number;
}

export interface CrashReplayStageProps {
  containerRef?: React.RefObject<HTMLElement>;
  series: CrashReplayPoint[];
  horizonMonths: number;
  troughMonth: number;
  flatMonths: number;
  recoveryWithSavings: number | null;
  recoveryWithoutSavings: number | null;
  startCapital: number;
  troughCapital: number;
  roundedLoss: number;
  effectiveDropPct: number;
  monthlySavings: number;
  weightedReturn: number;
  reserveEuro: number;
  notgroschenEuro: number;
  totalDeployedEuro: number;
  stressUseReserve: boolean;
  curveShortLabel: string;
  curveSubtitle: string;
  activeReplay?: HistoricalCrashReplay;
  replaySource?: 'zone1' | 'zone2' | null;
  onSelectReplay?: (replay: HistoricalCrashReplay | null) => void;
  onJumpToAllCrises?: () => void;
  onTriggerReserveBuy: () => void;
  /** Wechselt bei Szenario-Änderung (Slider, V/U/L, Replay) */
  replayKey: string;
  /** Erhöht sich bei explizitem Klick auf eine Krisen-Karte, um Wiedergabe ab Mt. 0 zu starten */
  autoPlayToken?: number;
  // Exact pre-rounded comparison numbers (single source of truth!)
  roundedPanicEnd: number;
  roundedHoldEnd: number;
  roundedReserveEnd: number;
  roundedDeposits: number;
  roundedAdvantage: number;
  roundedRecoveryGain: number;
  roundedDcaGain: number;
  roundedReserveDelta: number;
}

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const roundAbs = (value: number): number => Math.round(Math.abs(value));

const formatEuroAbs = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(roundAbs(value));

const formatEuroSigned = (value: number): string => {
  const abs = roundAbs(value);
  if (abs === 0) return '0 €';
  return `${value < 0 ? '−' : '+'}${formatEuroAbs(abs)}`;
};

const formatAxisEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (Math.abs(rounded) >= 1_000_000) {
    const mio = rounded / 1_000_000;
    const formatted = Number.isInteger(mio)
      ? `${mio}`
      : mio.toFixed(1).replace('.', ',');
    return `${formatted} Mio. €`;
  }
  if (Math.abs(rounded) >= 1000) {
    const k = rounded / 1000;
    const formatted = Number.isInteger(k)
      ? `${k}`
      : k.toFixed(1).replace('.', ',');
    return `${formatted}k €`;
  }
  return `${rounded} €`;
};

const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(value)} %`;

const formatNumber = (value: number, digits = 1): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

const NICE_EURO_STEPS = [
  1000, 2000, 5000, 10000, 15000, 20000, 25000, 50000, 100000, 150000, 200000,
  250000, 500000, 1000000, 2000000, 5000000,
];

function computeNiceEuroAxis(
  rawMin: number,
  rawMax: number
): { yMin: number; yMax: number; ticks: number[] } {
  const safeMax = Math.max(1000, rawMax);
  const safeMin = Math.max(0, Math.min(rawMin, safeMax - 1000));
  const rawSpan = Math.max(1000, safeMax - safeMin);

  let chosen: { yMin: number; yMax: number; step: number } | null = null;

  // Prefer 3 intervals (4 smooth labels e.g. 0 € / 20k € / 40k € / 60k €), then 4 intervals (e.g. 0 / 15k / 30k / 45k / 60k)
  for (const targetIntervals of [3, 4, 2, 5]) {
    for (const step of NICE_EURO_STEPS) {
      const lo = Math.max(0, Math.floor(safeMin / step) * step);
      const hi = Math.ceil(safeMax / step) * step;
      const intervals = Math.round((hi - lo) / step);
      if (intervals === targetIntervals) {
        chosen = { yMin: lo, yMax: hi, step };
        break;
      }
    }
    if (chosen) break;
  }

  if (!chosen) {
    const rough = rawSpan / 3;
    const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1, rough))));
    const step = Math.ceil(rough / pow) * pow;
    const lo = Math.max(0, Math.floor(safeMin / step) * step);
    const hi = Math.ceil(safeMax / step) * step;
    chosen = { yMin: lo, yMax: Math.max(lo + step, hi), step };
  }

  const ticks: number[] = [];
  for (let v = chosen.yMin; v <= chosen.yMax + 0.5; v += chosen.step) {
    ticks.push(Math.round(v));
  }
  return { yMin: chosen.yMin, yMax: chosen.yMax, ticks };
}

function computeNiceSharesAxis(rawMax: number): { yMax: number; ticks: number[] } {
  const safeMax = Math.max(1, rawMax);
  const candidates = [0.5, 1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100];
  let step = 1;
  for (const s of candidates) {
    const intervals = Math.ceil(safeMax / s);
    if (intervals >= 2 && intervals <= 4) {
      step = s;
      break;
    }
  }
  const yMax = Math.ceil(safeMax / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= yMax + 1e-6; v += step) {
    ticks.push(Math.round(v * 10) / 10);
  }
  return { yMax, ticks };
}

const lerpPoint = (
  series: CrashReplayPoint[],
  floatMonth: number
): CrashReplayPoint => {
  if (series.length === 0) {
    return {
      month: 0,
      phase: 'Start',
      withSavings: 0,
      withReserve: 0,
      withoutSavings: 0,
      panicCash: 0,
      savingsSleeveValue: 0,
      drawdownWithPct: 0,
      drawdownWithoutPct: 0,
      sharePriceIdx: 1,
      sharesBought: 0,
      reserveTrancheFired: 0,
    };
  }
  const clamped = clamp(floatMonth, 0, series.length - 1);
  const lo = Math.floor(clamped);
  const hi = Math.min(series.length - 1, Math.ceil(clamped));
  const t = clamped - lo;
  const a = series[lo];
  const b = series[hi];
  const l = (x: number, y: number) => x + (y - x) * t;
  return {
    month: Math.round(clamped),
    phase: t < 0.5 ? a.phase : b.phase,
    withSavings: l(a.withSavings, b.withSavings),
    withReserve: l(a.withReserve, b.withReserve),
    withoutSavings: l(a.withoutSavings, b.withoutSavings),
    panicCash: l(a.panicCash, b.panicCash),
    savingsSleeveValue: l(a.savingsSleeveValue, b.savingsSleeveValue),
    drawdownWithPct: l(a.drawdownWithPct, b.drawdownWithPct),
    drawdownWithoutPct: l(a.drawdownWithoutPct, b.drawdownWithoutPct),
    sharePriceIdx: l(a.sharePriceIdx, b.sharePriceIdx),
    sharesBought: l(a.sharesBought, b.sharesBought),
    reserveTrancheFired: a.reserveTrancheFired || b.reserveTrancheFired,
  };
};

interface TickerMessage {
  badge: string;
  tone: 'pos' | 'hint' | 'warn' | 'copper';
  headline: string;
}

const getSentimentMessage = (
  pt: CrashReplayPoint,
  troughMonth: number,
  flatMonths: number,
  recoveryWithSavings: number | null,
  activeReplay?: HistoricalCrashReplay
): TickerMessage => {
  const m = pt.month;
  const dd = pt.drawdownWithoutPct; // negative %, e.g. -25
  const isBreakEven =
    recoveryWithSavings !== null &&
    recoveryWithSavings > 0 &&
    m >= recoveryWithSavings &&
    m <= recoveryWithSavings + 3;

  if (m === 0) {
    return {
      badge: 'Start',
      tone: 'pos',
      headline:
        activeReplay?.id === 'dotcom-2000'
          ? 'Jahr 2000: Euphorie rund um das Internet – „New Economy kennt nur eine Richtung.“'
          : activeReplay?.id === 'gfc-2008'
            ? 'Spätsommer 2007: Rekordstände bei Immobilien und Aktien – wenige rechnen mit einer Bankenkrise.'
            : activeReplay?.id === 'corona-2020'
              ? 'Anfang 2020: Allzeithochs – viele Anleger fühlen sich sicher.'
              : activeReplay?.id === 'rates-2022'
                ? 'Ende 2021: Nach der Pandemie-Rallye wirkt die Welt unbesiegbar.'
                : 'Viele Anleger fühlen sich sicher – „Diesmal geht es nur nach oben.“',
    };
  }

  if (isBreakEven) {
    return {
      badge: 'Neues Hoch!',
      tone: 'pos',
      headline:
        'Wieder im Plus! Dank günstig eingesammelter Anteile deutlich früher als ohne Sparplan.',
    };
  }

  if (m === troughMonth) {
    return {
      badge: 'Tiefpunkt',
      tone: 'warn',
      headline:
        'Die Panik-Phase: „Aktien lohnen sich nie wieder“ – genau hier verkaufen die meisten emotional.',
    };
  }

  if (m > troughMonth && m <= troughMonth + flatMonths) {
    return {
      badge: 'Seitwärts',
      tone: 'hint',
      headline:
        'Die Zermürbungs-Phase: Monatelang keine Rettung in Sicht – Disziplin zählt jetzt doppelt.',
    };
  }

  if (m < troughMonth) {
    if (dd <= -25) {
      return {
        badge: 'Rückgang',
        tone: 'warn',
        headline:
          activeReplay?.id === 'gfc-2008'
            ? 'Krisen-Nachrichten überschlagen sich: Banken wanken, die Angst dominiert die Schlagzeilen.'
            : activeReplay?.id === 'dotcom-2000'
              ? 'Zahlreiche Tech-Firmen verschwinden – Zweifel an der gesamten Börse wachsen.'
              : 'Tiefe rote Zahlen im Depot: Der Impuls „Jetzt schnell retten, was noch da ist“ wird am stärksten.',
      };
    }
    if (dd <= -12) {
      return {
        badge: 'Rückgang',
        tone: 'hint',
        headline:
          'Schlagzeilen werden lauter: Experten warnen vor weiterem Abverkauf.',
      };
    }
    return {
      badge: 'Rückgang',
      tone: 'copper',
      headline:
        'Erste Nervosität am Markt – „Nur eine kurze Delle oder der Beginn von etwas Größerem?“',
    };
  }

  if (pt.withSavings > pt.withoutSavings && pt.drawdownWithPct >= 0) {
    return {
      badge: 'Erholung',
      tone: 'pos',
      headline:
        'Zinseszins arbeitet für dich: Die im Sturm günstig gekauften Anteile tragen jetzt den größten Teil der Erholung.',
    };
  }

  return {
    badge: 'Erholung',
    tone: 'copper',
    headline:
      'Kaum jemand traut dem Aufschwung schon – doch genau hier legt dein laufender Sparplan den Turbo ein.',
  };
};

const CRISIS_DROPDOWN_LABELS: Record<string, string> = {
  'dotcom-2000': 'Dotcom 2000–02',
  'gfc-2008': 'Finanzkrise 2007–09',
  'corona-2020': 'Corona 2020',
  'rates-2022': 'Zinswende 2022',
  'tariffs-2025': 'Zollkrieg 2025',
  'market-2026': 'Markt-Check 12/26',
};

const CRISIS_SELECT_OPTIONS: QuietSelectOption[] = [
  {
    value: 'custom',
    label: 'Eigenes Szenario',
    sublabel: 'Frei einstellbare Regler oben',
  },
  ...HISTORICAL_CRASH_REPLAYS.map((r) => ({
    value: r.id,
    label: CRISIS_DROPDOWN_LABELS[r.id] ?? r.shortTitle,
    sublabel: `S&P 500 −${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(r.marketDropPct)} % · ${r.badgeLabel}`,
  })),
];

export const CrashReplayStage: React.FC<CrashReplayStageProps> = ({
  containerRef,
  series,
  horizonMonths,
  troughMonth,
  flatMonths,
  recoveryWithSavings,
  recoveryWithoutSavings: _recoveryWithoutSavings,
  startCapital,
  troughCapital,
  roundedLoss,
  effectiveDropPct,
  monthlySavings,
  weightedReturn,
  reserveEuro,
  notgroschenEuro,
  totalDeployedEuro,
  stressUseReserve,
  curveShortLabel,
  curveSubtitle,
  activeReplay,
  replaySource = null,
  onSelectReplay,
  onJumpToAllCrises,
  onTriggerReserveBuy,
  replayKey,
  autoPlayToken = 0,
  roundedPanicEnd,
  roundedHoldEnd,
  roundedReserveEnd,
  roundedDeposits,
  roundedAdvantage,
  roundedRecoveryGain,
  roundedDcaGain,
  roundedReserveDelta,
}) => {
  const [chartView, setChartView] = useState<ReplayChartView>('value');
  const [speedSeconds, setSpeedSeconds] = useState<ReplaySpeedSeconds>(20);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playSession, setPlaySession] = useState(0);
  const [playMonth, setPlayMonth] = useState<number>(horizonMonths);
  const [courageTestEnabled, setCourageTestEnabled] = useState(true);
  const [courageDecision, setCourageDecision] = useState<CourageDecision>(null);
  const [courageModalOpen, setCourageModalOpen] = useState(false);
  const [hasFinishedReplay, setHasFinishedReplay] = useState(false);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [showReplayOptionsMobile, setShowReplayOptionsMobile] = useState(false);
  const [showDuelDetailsMobile, setShowDuelDetailsMobile] = useState(false);

  // Refs for rock-solid rAF playback without stale closures or dependency resets
  const rafIdRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const startMonthRef = useRef<number>(horizonMonths);
  const currentMonthRef = useRef<number>(horizonMonths);
  const pausedForCourageRef = useRef<boolean>(false);
  const lastAutoPlayTokenRef = useRef<number>(autoPlayToken);

  const configRef = useRef({
    horizonMonths,
    speedSeconds,
    courageTestEnabled,
    roundedLoss,
    courageDecision,
    troughMonth,
  });
  configRef.current = {
    horizonMonths,
    speedSeconds,
    courageTestEnabled,
    roundedLoss,
    courageDecision,
    troughMonth,
  };

  const stopRaf = () => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    startTimeRef.current = null;
  };

  // Scenario change resets cleanly to full end view — OR explicitly starts playback from month 0
  // when triggered by a click on a historical crisis card (never blocked by prefers-reduced-motion!).
  useEffect(() => {
    stopRaf();
    pausedForCourageRef.current = false;
    setCourageModalOpen(false);
    setCourageDecision(null);
    setHasFinishedReplay(false);
    setHoveredMonth(null);

    const isExplicitCrisisPlay =
      autoPlayToken > 0 && autoPlayToken !== lastAutoPlayTokenRef.current;
    lastAutoPlayTokenRef.current = autoPlayToken;

    if (isExplicitCrisisPlay) {
      currentMonthRef.current = 0;
      startMonthRef.current = 0;
      setPlayMonth(0);
      setIsPlaying(true);
      setPlaySession((s) => s + 1);
    } else {
      currentMonthRef.current = horizonMonths;
      startMonthRef.current = horizonMonths;
      setIsPlaying(false);
      setPlayMonth(horizonMonths);
    }
  }, [replayKey, horizonMonths, autoPlayToken]);

  // Dedicated requestAnimationFrame loop — depends ONLY on isPlaying so state updates never reset it.
  // NOTE: Explicit user playback ALWAYS runs smoothly even if prefers-reduced-motion is set on Windows.
  useEffect(() => {
    if (!isPlaying) {
      stopRaf();
      return undefined;
    }

    startMonthRef.current = currentMonthRef.current;
    startTimeRef.current = null;

    const tick = (ts: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = ts;
      }
      const cfg = configRef.current;
      const elapsedSec = Math.max(0, (ts - startTimeRef.current) / 1000);
      const monthsPerSec = Math.max(0.25, cfg.horizonMonths / cfg.speedSeconds);
      const prev = currentMonthRef.current;
      const next = Math.min(
        cfg.horizonMonths,
        startMonthRef.current + elapsedSec * monthsPerSec
      );

      const crossedTrough =
        cfg.courageTestEnabled &&
        cfg.roundedLoss > 0 &&
        cfg.courageDecision === null &&
        !pausedForCourageRef.current &&
        prev < cfg.troughMonth &&
        next >= cfg.troughMonth;

      if (crossedTrough) {
        pausedForCourageRef.current = true;
        currentMonthRef.current = cfg.troughMonth;
        startMonthRef.current = cfg.troughMonth;
        rafIdRef.current = null;
        startTimeRef.current = null;
        setPlayMonth(cfg.troughMonth);
        setCourageModalOpen(true);
        setIsPlaying(false);
        return;
      }

      if (next >= cfg.horizonMonths) {
        currentMonthRef.current = cfg.horizonMonths;
        startMonthRef.current = cfg.horizonMonths;
        rafIdRef.current = null;
        startTimeRef.current = null;
        setPlayMonth(cfg.horizonMonths);
        setHasFinishedReplay(true);
        setIsPlaying(false);
        return;
      }

      currentMonthRef.current = next;
      setPlayMonth(next);
      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      stopRaf();
    };
  }, [isPlaying, playSession]);

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (courageModalOpen) {
      setCourageModalOpen(false);
    }
    if (currentMonthRef.current >= horizonMonths - 0.05) {
      pausedForCourageRef.current = false;
      setCourageDecision(null);
      setHasFinishedReplay(false);
      currentMonthRef.current = 0;
      startMonthRef.current = 0;
      setPlayMonth(0);
    }
    setHoveredMonth(null);
    setIsPlaying(true);
    setPlaySession((s) => s + 1);
  };

  const handleReset = () => {
    stopRaf();
    setIsPlaying(false);
    pausedForCourageRef.current = false;
    setCourageModalOpen(false);
    setCourageDecision(null);
    setHasFinishedReplay(false);
    setHoveredMonth(null);
    currentMonthRef.current = 0;
    startMonthRef.current = 0;
    setPlayMonth(0);
  };

  const handleStep = (delta: number) => {
    stopRaf();
    setIsPlaying(false);
    setHoveredMonth(null);
    const next = clamp(Math.round(currentMonthRef.current) + delta, 0, horizonMonths);
    currentMonthRef.current = next;
    startMonthRef.current = next;
    setPlayMonth(next);
    if (
      courageTestEnabled &&
      roundedLoss > 0 &&
      courageDecision === null &&
      next === troughMonth
    ) {
      pausedForCourageRef.current = true;
      setCourageModalOpen(true);
    } else {
      setCourageModalOpen(false);
    }
  };

  const handleScrub = (val: number) => {
    stopRaf();
    setIsPlaying(false);
    setHoveredMonth(null);
    const next = clamp(val, 0, horizonMonths);
    currentMonthRef.current = next;
    startMonthRef.current = next;
    setPlayMonth(next);
    setHasFinishedReplay(next >= horizonMonths);
    if (
      courageTestEnabled &&
      roundedLoss > 0 &&
      courageDecision === null &&
      Math.round(next) === troughMonth
    ) {
      pausedForCourageRef.current = true;
      setCourageModalOpen(true);
    } else {
      setCourageModalOpen(false);
    }
  };

  const handleSpeedChange = (sec: ReplaySpeedSeconds) => {
    setSpeedSeconds(sec);
    // Re-anchor smoothly if currently playing so speed updates immediately without restarting
    if (isPlaying) {
      startMonthRef.current = currentMonthRef.current;
      startTimeRef.current = null;
    }
  };

  const handleCourageChoice = (choice: Exclude<CourageDecision, null>) => {
    setCourageDecision(choice);
    setCourageModalOpen(false);
    if (choice === 'buy' && reserveEuro > 0 && !stressUseReserve) {
      onTriggerReserveBuy();
    }
    // Always continue animating from the trough month forward
    if (currentMonthRef.current < troughMonth) {
      currentMonthRef.current = troughMonth;
      startMonthRef.current = troughMonth;
      setPlayMonth(troughMonth);
    }
    setIsPlaying(true);
    setPlaySession((s) => s + 1);
  };

  // Current interpolated point for live readout / ticker
  const displayMonthFloat =
    hoveredMonth !== null && !isPlaying ? hoveredMonth : playMonth;
  const activePt = useMemo(
    () => lerpPoint(series, displayMonthFloat),
    [series, displayMonthFloat]
  );
  const displayMonthInt = Math.round(displayMonthFloat);
  const troughPoint = series[troughMonth] ?? series[0];
  const startShares =
    series[0]?.sharesBought ?? (monthlySavings > 0 ? monthlySavings / 100 : 0);
  const troughShares = troughPoint?.sharesBought ?? startShares;
  const shareDiscountMultiplier =
    startShares > 0 ? troughShares / startShares : 1;
  const currentDiscountPct =
    activePt.sharePriceIdx > 0 && activePt.sharePriceIdx < 1
      ? Math.round((1 - activePt.sharePriceIdx) * 100)
      : 0;

  const ticker = useMemo(
    () =>
      getSentimentMessage(
        activePt,
        troughMonth,
        flatMonths,
        recoveryWithSavings,
        activeReplay
      ),
    [activePt, troughMonth, flatMonths, recoveryWithSavings, activeReplay]
  );

  const tickerToneCls =
    ticker.tone === 'pos'
      ? STATUS_POSITIVE.pill
      : ticker.tone === 'warn'
        ? STATUS_CAUTION.pill
        : ticker.tone === 'hint'
          ? STATUS_HINT.pill
          : 'border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]';

  // How many months underwater (Drawdown < -0.1 %)
  const monthsUnderWaterWith = useMemo(
    () => series.filter((p) => p.month > 0 && p.drawdownWithPct < -0.1).length,
    [series]
  );
  const monthsUnderWaterWithout = useMemo(
    () => series.filter((p) => p.month > 0 && p.drawdownWithoutPct < -0.1).length,
    [series]
  );

  // Chart Geometries with clean smooth ticks
  const svgW = 600;
  const svgH = 260;
  const padTop = 18;
  const padBottom = 38;
  const plotH = svgH - padTop - padBottom;
  const toX = (m: number) => (m / Math.max(1, horizonMonths)) * svgW;
  const playX = toX(playMonth);
  const clipId = `replay-clip-${chartView}`;

  const valueGeom = useMemo(() => {
    const vals = series.flatMap((p) => [
      p.withSavings,
      p.withoutSavings,
      p.panicCash,
      ...(stressUseReserve ? [p.withReserve] : []),
    ]);
    const rawMax = Math.max(startCapital * 1.06, ...vals, 1000);
    const rawMin = Math.max(0, Math.min(startCapital * 0.96, ...vals));
    const axis = computeNiceEuroAxis(rawMin, rawMax);
    const ySpan = Math.max(1, axis.yMax - axis.yMin);
    const toY = (v: number) => padTop + (1 - (v - axis.yMin) / ySpan) * plotH;
    const toYPct = (v: number) => (toY(v) / svgH) * 100;
    return { ...axis, ySpan, toY, toYPct };
  }, [series, startCapital, stressUseReserve, plotH]);

  const drawdownGeom = useMemo(() => {
    const rawMinDD = Math.min(
      -10,
      ...series.map((p) => Math.min(p.drawdownWithPct, p.drawdownWithoutPct))
    );
    const ddSteps = [5, 10, 15, 20, 25];
    let ddStep = 10;
    for (const s of ddSteps) {
      const intervals = Math.ceil(Math.abs(rawMinDD) / s);
      if (intervals >= 2 && intervals <= 4) {
        ddStep = s;
        break;
      }
    }
    const yMin = -Math.ceil(Math.abs(rawMinDD) / ddStep) * ddStep;
    const ticks: number[] = [];
    for (let v = 0; v >= yMin; v -= ddStep) {
      ticks.push(v);
    }
    const ySpan = Math.max(5, 0 - yMin);
    const toY = (v: number) => padTop + (1 - (clamp(v, yMin, 0) - yMin) / ySpan) * plotH;
    const toYPct = (v: number) => (toY(v) / svgH) * 100;
    return { yMin, yMax: 0, ticks, toY, toYPct };
  }, [series, plotH]);

  const sharesGeom = useMemo(() => {
    const maxS = Math.max(startShares * 1.25, ...series.map((p) => p.sharesBought), 1);
    const axis = computeNiceSharesAxis(maxS * 1.08);
    const toY = (v: number) => padTop + (1 - v / Math.max(0.1, axis.yMax)) * plotH;
    const toYPct = (v: number) => (toY(v) / svgH) * 100;
    return { ...axis, toY, toYPct };
  }, [series, startShares, plotH]);

  const makePath = (
    accessor: (p: CrashReplayPoint) => number,
    toY: (v: number) => number
  ) =>
    series
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toX(p.month).toFixed(1)} ${toY(accessor(p)).toFixed(1)}`
      )
      .join(' ');

  const troughXPct = (troughMonth / Math.max(1, horizonMonths)) * 100;
  const breakEvenXPct =
    recoveryWithSavings !== null && recoveryWithSavings <= horizonMonths
      ? (recoveryWithSavings / Math.max(1, horizonMonths)) * 100
      : null;
  const troughYPct = clamp(valueGeom.toYPct(troughPoint.withoutSavings), 10, 82);
  const troughBadgeAlignCls =
    troughXPct < 28
      ? 'translate-x-0'
      : troughXPct > 76
        ? '-translate-x-[94%]'
        : '-translate-x-1/2';

  const scrubProgress = (displayMonthFloat / Math.max(1, horizonMonths)) * 100;
  const isAtEnd = !isPlaying && playMonth >= horizonMonths - 0.05;
  const holdOnlyEndEuro = Math.round(
    series.length > 0 ? series[series.length - 1].withoutSavings : startCapital
  );
  const scrubberMarkersTight =
    roundedLoss > 0 &&
    breakEvenXPct !== null &&
    Math.abs(breakEvenXPct - troughXPct) < 12;

  const showCourageSummary =
    courageDecision !== null &&
    (hasFinishedReplay || playMonth >= horizonMonths - 0.1);

  const activeHeadValue =
    courageDecision === 'panic' && displayMonthFloat >= troughMonth
      ? activePt.panicCash
      : courageDecision === 'buy' && stressUseReserve
        ? activePt.withReserve
        : activePt.withSavings;

  const activeHeadColor =
    courageDecision === 'panic' && displayMonthFloat >= troughMonth
      ? '#c96a61'
      : courageDecision === 'buy' && stressUseReserve
        ? '#7ab093'
        : '#e0937a';

  const compactDdVal = activePt.drawdownWithoutPct;
  const compactDdLabel =
    compactDdVal < -0.05
      ? `−${formatPercent(Math.abs(compactDdVal), 0)}`
      : `+${formatPercent(
          startCapital > 0
            ? Math.max(0, (activePt.withoutSavings / startCapital - 1) * 100)
            : 0,
          0
        )}`;

  // Frame Chart + Mut-Test sauber auf Mobilgeräten (< lg), sobald der Mut-Test pausiert
  useEffect(() => {
    if (!courageModalOpen || typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const el = containerRef?.current ?? document.getElementById('crash-zeitmaschine');
    if (!el) return;
    requestAnimationFrame(() => {
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 68);
      window.scrollTo({ top, behavior: 'smooth' });
    });
  }, [courageModalOpen, containerRef]);

  return (
    <div className="space-y-4">
    <section
      ref={containerRef}
      id="crash-zeitmaschine"
      className={`wb-card wb-print-bg-soft ${SURFACE_STAGE} p-3 sm:p-6 lg:p-5 flex flex-col gap-2.5 lg:gap-2.5 scroll-mt-24`}
    >
      {/* 1. Kompakter Header (Desktop 1 Zeile: Titel links, Chart-Ansichten + Dropdown rechts nebeneinander) */}
      <div className="order-1 lg:order-1 print:order-none flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-[11px] lg:text-xs font-bold uppercase tracking-[0.14em] lg:tracking-[0.15em] text-[#e0937a] wb-print-accent truncate">
              Crash-Zeitmaschine ({horizonMonths}{'\u00a0'}Mt. · {curveShortLabel})
            </h3>
            <span className="shrink-0">
              <InfoTooltip
                title="Crash- & Erholungskurve"
                text="Vergleicht vier Wege über denselben Crash: Durchhalten mit Sparplan, nur Halten, Panik-Verkauf im Tief (Geld zu 0 % auf Konto) und optional Nachkauf."
              />
            </span>
          </div>
          <p className="hidden lg:block print:block wb-print-muted text-[11px] text-[#efe7dd]/[0.62] truncate">
            {curveSubtitle} · Erholung mit {formatPercent(weightedReturn, 2, 2)} p.{'\u00a0'}a. auf das Gesamtdepot.
          </p>
        </div>

        {/* 3 umschaltbare Chart-Ansichten + kompaktes Krisen-Dropdown (Desktop nebeneinander!) */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-1.5 lg:gap-2 shrink-0">
          <div
            className="grid grid-cols-3 lg:inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#e0937a]/[0.14] bg-[#0e0c0c] p-0.5 lg:p-1"
            role="tablist"
            aria-label="Chart-Ansicht wählen"
          >
            {(
              [
                { id: 'value', label: 'Depotwert (€)', mobileLabel: 'Wert (€)' },
                { id: 'drawdown', label: 'Unter Wasser (%)', mobileLabel: 'Rückgang %' },
                { id: 'shares', label: 'Gekaufte Anteile', mobileLabel: 'Anteile' },
              ] as const
            ).map((tab) => {
              const active = chartView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setChartView(tab.id)}
                  className={`min-h-[40px] lg:min-h-[32px] rounded-lg px-1.5 lg:px-2.5 text-[11px] lg:text-[11.5px] font-semibold transition cursor-pointer whitespace-nowrap text-center ${
                    active
                      ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/45'
                      : 'text-[#efe7dd]/65 border border-transparent hover:text-[#efe7dd]'
                  }`}
                >
                  <span className="lg:hidden print:hidden">{tab.mobileLabel}</span>
                  <span className="hidden lg:inline print:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {onSelectReplay && (
            <div className={`wb-no-print w-full lg:w-[190px] xl:w-[206px] ${courageModalOpen ? 'hidden lg:block' : ''}`}>
              <QuietSelect
                compact
                align="right"
                ariaLabel="Historische Krise direkt laden"
                sheetTitle="Historische Krise laden"
                placeholder="Historische Krise laden…"
                value={activeReplay ? activeReplay.id : 'custom'}
                options={CRISIS_SELECT_OPTIONS}
                onChange={(val) => {
                  if (val === 'custom') {
                    onSelectReplay(null);
                    return;
                  }
                  const found = HISTORICAL_CRASH_REPLAYS.find((r) => r.id === val);
                  if (found) onSelectReplay(found);
                }}
                triggerClassName={
                  activeReplay
                    ? 'border-[#e0937a]/45 bg-[#1b1412] text-[#e0937a]'
                    : 'bg-[#0e0c0c]'
                }
              />
            </div>
          )}
        </div>
      </div>

      {/* Rück-Chip, falls Krise aus Zone 02 gestartet wurde */}
      {activeReplay && replaySource === 'zone2' && onJumpToAllCrises && (
        <div className={`order-1 lg:order-1 print:hidden wb-no-print flex items-center ${courageModalOpen ? 'hidden lg:flex' : ''}`}>
          <button
            type="button"
            onClick={onJumpToAllCrises}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-3 py-1 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.18] transition cursor-pointer"
          >
            <span className="truncate">
              Krise: {CRISIS_DROPDOWN_LABELS[activeReplay.id] ?? activeReplay.title}
            </span>
            <span className="text-[#efe7dd]/65 shrink-0">· ← Alle 6 (Z02)</span>
          </button>
        </div>
      )}

      {/* ===== MOBILE (< lg) REPLAY-STEUERLEISTE — 100 % unverändert ===== */}
      <div
        className={`order-4 lg:hidden print:hidden wb-no-print ${SURFACE_CONTROL} p-2.5 sm:p-4 space-y-2 ${
          courageModalOpen ? 'hidden' : ''
        }`}
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 lg:gap-3">
          {/* Play / Pause / Reset / Step — mobil 1 kompakte Zeile */}
          <div className="flex items-center gap-1.5 lg:gap-2">
            <button
              type="button"
              onClick={handlePlayToggle}
              className="inline-flex flex-1 lg:flex-none min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e0937a] bg-[#e0937a] px-4 text-xs font-bold text-[#141110] hover:bg-[#e9a48d] transition cursor-pointer whitespace-nowrap shadow-[0_0_20px_-8px_rgba(224,147,122,0.75)]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Abspielen</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              aria-label="Replay auf Start zurücksetzen"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#111010] lg:px-3 text-xs font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Neu</span>
            </button>

            <div className="inline-flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="1 Monat zurück"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111010] text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="1 Monat vor"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-[#111010] text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Desktop Tempo-Pills + Mut-Test Toggle (unverändert sichtbar ab lg+) */}
          <div className="hidden lg:flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#100f0f] p-1">
              <span className="px-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/50">
                Tempo
              </span>
              {([10, 20, 30] as ReplaySpeedSeconds[]).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSpeedChange(sec)}
                  aria-pressed={speedSeconds === sec}
                  className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold tabular-nums transition cursor-pointer ${
                    speedSeconds === sec
                      ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/45'
                      : 'text-[#efe7dd]/65 border border-transparent hover:text-[#efe7dd]'
                  }`}
                >
                  {sec} s
                </button>
              ))}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={courageTestEnabled}
              onClick={() => setCourageTestEnabled((v) => !v)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                courageTestEnabled
                  ? 'border-[#d8a47f]/45 bg-[#d8a47f]/[0.09] text-[#d8a47f]'
                  : 'border-white/[0.12] bg-[#100f0f] text-[#efe7dd]/65'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>Mut-Test im Tief</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  courageTestEnabled
                    ? 'bg-[#d8a47f]/25 text-[#d8a47f]'
                    : 'bg-white/10 text-[#efe7dd]/50'
                }`}
              >
                {courageTestEnabled ? 'AN' : 'AUS'}
              </span>
            </button>
          </div>
        </div>

        {/* Monats-Scrubber mit Tiefpunkt- & Break-even-Kerbe */}
        <div className="space-y-1">
          <div className="relative pt-1">
            <input
              type="range"
              min={0}
              max={horizonMonths}
              step={1}
              value={displayMonthInt}
              aria-label="Monats-Zeitleiste"
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="wb-slider relative z-10"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${scrubProgress}%, #272321 ${scrubProgress}%, #272321 100%)`,
              }}
            />
            {/* Tiefpunkt-Kerbe */}
            {roundedLoss > 0 && (
              <span
                aria-hidden="true"
                title={`Tiefpunkt: Monat ${troughMonth}`}
                className="pointer-events-none absolute top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-[#c96a61]"
                style={{ left: `${troughXPct}%` }}
              />
            )}
            {/* Break-even-Kerbe */}
            {breakEvenXPct !== null && (
              <span
                aria-hidden="true"
                title={`Break-even (mit Sparplan): Monat ${recoveryWithSavings}`}
                className="pointer-events-none absolute top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-[#7ab093]"
                style={{ left: `${breakEvenXPct}%` }}
              />
            )}
          </div>
          {/* Mobile: strikt einzeilige Beschriftung */}
          <div className="lg:hidden flex items-center justify-between gap-1 text-[10px] text-[#efe7dd]/55 tabular-nums whitespace-nowrap">
            <span>Start</span>
            {roundedLoss > 0 && (
              <span className="text-[#c96a61]">Tief Mt. {troughMonth}</span>
            )}
            {breakEvenXPct !== null && (
              <span className="text-[#7ab093]">BE Mt. {recoveryWithSavings}</span>
            )}
            <span>Mt. {horizonMonths}</span>
          </div>
          {/* Desktop: unverändert */}
          <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#efe7dd]/55 tabular-nums">
            <span>Start (Mt. 0)</span>
            <span className="inline-flex items-center gap-3">
              {roundedLoss > 0 && (
                <span className="inline-flex items-center gap-1 text-[#c96a61]">
                  <span className="h-2 w-0.5 rounded-full bg-[#c96a61]" /> Tief Mt. {troughMonth}
                </span>
              )}
              {breakEvenXPct !== null && (
                <span className="inline-flex items-center gap-1 text-[#7ab093]">
                  <span className="h-2 w-0.5 rounded-full bg-[#7ab093]" /> Break-even Mt. {recoveryWithSavings}
                </span>
              )}
            </span>
            <span>Ende (Mt. {horizonMonths})</span>
          </div>
        </div>

        {/* Mobile (< lg): Eingeklappte Replay-Optionen (Tempo + Mut-Test im Tief) */}
        <div className="lg:hidden border-t border-white/[0.07] pt-1.5">
          <button
            type="button"
            aria-expanded={showReplayOptionsMobile}
            onClick={() => setShowReplayOptionsMobile((v) => !v)}
            className="flex min-h-[38px] w-full items-center justify-between gap-2 px-1 text-[11px] font-medium text-[#efe7dd]/70 hover:text-[#e0937a] transition cursor-pointer tabular-nums"
          >
            <span>
              Optionen · {speedSeconds} s · Mut-Test {courageTestEnabled ? 'AN' : 'AUS'}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/50 transition-transform ${
                showReplayOptionsMobile ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </button>

          {showReplayOptionsMobile && (
            <div className="mt-2 space-y-2 pb-1">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#100f0f] p-1">
                <span className="pl-2 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/50">
                  Tempo
                </span>
                <div className="flex items-center gap-1">
                  {([10, 20, 30] as ReplaySpeedSeconds[]).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleSpeedChange(sec)}
                      aria-pressed={speedSeconds === sec}
                      className={`min-h-[40px] rounded-lg px-2.5 text-xs font-bold tabular-nums transition cursor-pointer ${
                        speedSeconds === sec
                          ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/45'
                          : 'text-[#efe7dd]/65 border border-transparent'
                      }`}
                    >
                      {sec} s
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={courageTestEnabled}
                onClick={() => setCourageTestEnabled((v) => !v)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                  courageTestEnabled
                    ? 'border-[#d8a47f]/45 bg-[#d8a47f]/[0.09] text-[#d8a47f]'
                    : 'border-white/[0.12] bg-[#100f0f] text-[#efe7dd]/65'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>Mut-Test im Tief</span>
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    courageTestEnabled
                      ? 'bg-[#d8a47f]/25 text-[#d8a47f]'
                      : 'bg-white/10 text-[#efe7dd]/50'
                  }`}
                >
                  {courageTestEnabled ? 'AN' : 'AUS'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ===== DESKTOP (lg+) 4. SCRUBBER — direkt UNTER dem Chart, bündig zur X-Achse ===== */}
      <div className="hidden lg:block lg:order-4 print:hidden wb-no-print pl-16 pr-0.5 space-y-1">
        <div className="relative pt-1">
          <input
            type="range"
            min={0}
            max={horizonMonths}
            step={1}
            value={displayMonthInt}
            aria-label="Monats-Zeitleiste"
            onChange={(e) => handleScrub(Number(e.target.value))}
            className="wb-slider relative z-10"
            style={{
              background: `linear-gradient(to right, #e0937a 0%, #e0937a ${scrubProgress}%, #272321 ${scrubProgress}%, #272321 100%)`,
            }}
          />
          {roundedLoss > 0 && (
            <span
              aria-hidden="true"
              title={`Tiefpunkt: Monat ${troughMonth}`}
              className="pointer-events-none absolute top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-[#c96a61]"
              style={{ left: `${troughXPct}%` }}
            />
          )}
          {breakEvenXPct !== null && (
            <span
              aria-hidden="true"
              title={`Break-even (mit Sparplan): Monat ${recoveryWithSavings}`}
              className="pointer-events-none absolute top-0 h-4 w-0.5 -translate-x-1/2 rounded-full bg-[#7ab093]"
              style={{ left: `${breakEvenXPct}%` }}
            />
          )}
        </div>
        <div className="flex items-start justify-between gap-2 text-[10.5px] text-[#efe7dd]/55 tabular-nums">
          <span className="whitespace-nowrap">Start (Mt.{'\u00a0'}0)</span>
          <span
            className={`inline-flex items-center whitespace-nowrap ${
              scrubberMarkersTight ? 'flex-col gap-0.5 items-center' : 'gap-3'
            }`}
          >
            {roundedLoss > 0 && (
              <span className="inline-flex items-center gap-1 text-[#c96a61] whitespace-nowrap">
                <span className="h-2 w-0.5 rounded-full bg-[#c96a61]" /> Tief Mt.{'\u00a0'}{troughMonth}
              </span>
            )}
            {breakEvenXPct !== null && (
              <span className="inline-flex items-center gap-1 text-[#7ab093] whitespace-nowrap">
                <span className="h-2 w-0.5 rounded-full bg-[#7ab093]" /> Break-even Mt.{'\u00a0'}{recoveryWithSavings}
              </span>
            )}
          </span>
          <span className="whitespace-nowrap">Ende (Mt.{'\u00a0'}{horizonMonths})</span>
        </div>
      </div>

      {/* ===== DESKTOP (lg+) 5. 1-ZEILIGES PLAYER-DOCK — direkt UNTER dem Scrubber ===== */}
      <div className="hidden lg:flex lg:order-5 print:hidden wb-no-print items-center justify-between gap-3 rounded-xl border border-[#e0937a]/[0.14] bg-[#12100f] px-3 py-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handlePlayToggle}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a] bg-[#e0937a] px-3.5 text-xs font-bold text-[#090808] hover:bg-[#e9a48d] transition cursor-pointer whitespace-nowrap shadow-[0_0_18px_-8px_rgba(224,147,122,0.75)]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-current shrink-0" />
                <span>Pause</span>
              </>
            ) : isAtEnd ? (
              <>
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Nochmal</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                <span>Abspielen</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Replay auf Start zurücksetzen"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/[0.14] bg-[#15110e] px-2.5 text-xs font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Neu</span>
          </button>

          <div className="inline-flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="1 Monat zurück"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#e0937a]/[0.14] bg-[#15110e] text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="1 Monat vor"
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#e0937a]/[0.14] bg-[#15110e] text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5 rounded-xl border border-[#e0937a]/[0.14] bg-[#0e0c0c] p-0.5">
            <span className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/50 whitespace-nowrap">
              Tempo
            </span>
            {([10, 20, 30] as ReplaySpeedSeconds[]).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => handleSpeedChange(sec)}
                aria-pressed={speedSeconds === sec}
                className={`min-h-[30px] rounded-lg px-2 text-[11.5px] font-bold tabular-nums transition cursor-pointer whitespace-nowrap ${
                  speedSeconds === sec
                    ? 'bg-[#e0937a]/20 text-[#e0937a] border border-[#e0937a]/45'
                    : 'text-[#efe7dd]/65 border border-transparent hover:text-[#efe7dd]'
                }`}
              >
                {sec}{'\u00a0'}s
              </button>
            ))}
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={courageTestEnabled}
            onClick={() => setCourageTestEnabled((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2.5 text-[11.5px] font-semibold transition cursor-pointer whitespace-nowrap ${
              courageTestEnabled
                ? 'border-[#d8a47f]/45 bg-[#d8a47f]/[0.09] text-[#d8a47f]'
                : 'border-[#e0937a]/[0.14] bg-[#0e0c0c] text-[#efe7dd]/65'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>Mut-Test im Tief</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold whitespace-nowrap ${
                courageTestEnabled
                  ? 'bg-[#d8a47f]/25 text-[#d8a47f]'
                  : 'bg-[#efe7dd]/10 text-[#efe7dd]/50'
              }`}
            >
              {courageTestEnabled ? 'AN' : 'AUS'}
            </span>
          </button>
        </div>
      </div>

      {/* ===== LIVE-TACHO-BAND (mobil einzeiliger 4-Spalten-Streifen direkt unterm Chart; desktop 6. schlankes grid-cols-4 unter Player-Dock) ===== */}
      <div className="order-3 lg:order-6 print:order-none">
        {/* Mobile (< lg): kompakter einzeiliger Live-KPI-Streifen */}
        <div
          data-testid="replay-month-readout-mobile"
          className={`lg:hidden print:hidden ${SURFACE_DATA} grid grid-cols-4 divide-x divide-white/[0.08] px-1 py-2 text-center tabular-nums`}
        >
          <span className="px-1 text-[11px] font-bold text-[#efe7dd] whitespace-nowrap">
            Mt. {activePt.month}/{horizonMonths}
          </span>
          <span className="px-1 text-[11px] font-bold text-[#e0937a] whitespace-nowrap">
            {formatEuroAbs(activePt.withSavings)}
          </span>
          <span
            className={`px-1 text-[11px] font-bold whitespace-nowrap ${
              compactDdVal < -0.05 ? STATUS_CAUTION.text : STATUS_POSITIVE.text
            }`}
          >
            {compactDdLabel}
          </span>
          <span className="px-1 text-[11px] font-bold text-[#efe7dd]/90 whitespace-nowrap">
            {formatNumber(activePt.sharesBought, 1)} Ant.
          </span>
        </div>

        {/* Desktop (lg+) & Print: schlanke 4-Karten-Readout-Leiste */}
        <div className="hidden lg:grid print:grid grid-cols-4 gap-2">
        <div className={`${SURFACE_DATA} px-3 py-2 space-y-0.5`}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd]/55 whitespace-nowrap">
            Zeitpunkt
          </p>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              data-testid="replay-month-readout"
              className="text-[14px] xl:text-[15px] font-bold text-[#efe7dd] tabular-nums whitespace-nowrap"
            >
              Monat{'\u00a0'}{activePt.month}/{horizonMonths}
            </span>
            <span className={`rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${tickerToneCls}`}>
              {ticker.badge}
            </span>
          </div>
        </div>

        <div className={`${SURFACE_DATA} px-3 py-2 space-y-0.5`}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd]/55 whitespace-nowrap">
            Depot (Mit Sparplan)
          </p>
          <p className="text-[14px] xl:text-[15px] font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
            {formatEuroAbs(activePt.withSavings)}
          </p>
        </div>

        <div className={`${SURFACE_DATA} px-3 py-2 space-y-0.5`}>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd]/55 whitespace-nowrap">
            Marktpreis vs. Hoch
          </p>
          <p
            className={`inline-flex items-center gap-1 text-[14px] xl:text-[15px] font-bold tabular-nums whitespace-nowrap ${
              activePt.drawdownWithoutPct < -0.05
                ? STATUS_CAUTION.text
                : STATUS_POSITIVE.text
            }`}
          >
            {activePt.drawdownWithoutPct < -0.05 ? (
              <TrendingDown className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {activePt.drawdownWithoutPct < -0.05
                ? `−${formatPercent(Math.abs(activePt.drawdownWithoutPct), 1)}`
                : `+${formatPercent(
                    startCapital > 0
                      ? Math.max(0, (activePt.withoutSavings / startCapital - 1) * 100)
                      : 0,
                    1
                  )}`}
            </span>
          </p>
        </div>

        <div className={`${SURFACE_DATA} px-3 py-2 space-y-0.5`}>
          <div className="flex items-center justify-between gap-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd]/55 whitespace-nowrap">
              Gekaufte Anteile / Mt.
            </p>
            <InfoTooltip
              title="Warum Depot im Plus, aber Marktpreis noch im Minus?"
              text="Im U-Bärenmarkt (z. B. Monat 60) kann der reine Marktpreis noch unter seinem alten Hoch liegen, während dein Depot inkl. Sparplan schon im Plus ist: Günstig im Crash gekaufte Anteile und laufende Einzahlungen heben deinen Depotwert deutlich früher wieder über das Startkapital."
            />
          </div>
          <p className="text-[14px] xl:text-[15px] font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
            {formatNumber(activePt.sharesBought, 1)}{' '}
            <span
              className={`text-[10px] font-semibold whitespace-nowrap ${
                currentDiscountPct > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/55'
              }`}
            >
              {currentDiscountPct > 0 ? `(+${currentDiscountPct}\u00a0% Rabatt)` : 'Basis'}
            </span>
          </p>
        </div>
        </div>
      </div>

      {/* ===== 7. RUHIGE 1-ZEILEN-STATUS-FUSSNOTE (Desktop ganz unten in der Player-Karte) ===== */}
      <div
        className={`order-6 lg:order-7 print:order-none flex min-h-[40px] lg:min-h-[34px] items-start lg:items-center gap-2 rounded-xl border px-3 py-2 lg:py-1.5 text-[11px] ${SURFACE_DATA} lg:bg-[#0e0c0b]/80 lg:border-[#e0937a]/[0.12] ${
          courageModalOpen ? 'hidden lg:flex' : ''
        }`}
      >
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider whitespace-nowrap ${tickerToneCls}`}>
          {ticker.badge}
        </span>
        <p className="text-[#efe7dd]/[0.78] leading-snug lg:truncate">{ticker.headline}</p>
      </div>

      {/* ===== INTERAKTIVES MUT-TEST IM TIEF PANEL ===== */}
      {courageModalOpen && (
        <div
          role="dialog"
          aria-label="Mut-Test im Tiefpunkt"
          className="order-5 lg:order-5 print:order-none rounded-2xl border border-[#c96a61]/55 bg-gradient-to-br from-[#231614] via-[#181211] to-[#131110] p-3 lg:p-4 space-y-2.5 shadow-[0_12px_36px_-12px_rgba(201,106,97,0.45)]"
        >
          <div className="space-y-0.5 lg:space-y-1">
            <p className="text-[10px] lg:text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#c96a61]">
              Mut-Test im Tiefpunkt · Monat {troughMonth}
            </p>
            <h4 className="font-serif-elegant text-base sm:text-lg lg:text-xl font-bold leading-snug text-[#efe7dd] tabular-nums">
              Dein Depot steht bei {formatEuroAbs(troughCapital)}{' '}
              <span className="font-sans text-[11px] lg:text-xs font-medium text-[#efe7dd]/70">
                (ohne Sparraten)
              </span>{' '}
              (−{formatEuroAbs(roundedLoss)} · −{formatPercent(effectiveDropPct, 1)}). Was tust du JETZT?
            </h4>
            <p className="text-[11px] lg:text-xs text-[#efe7dd]/70 leading-snug">
              Wähle eine Entscheidung – die Zeitmaschine spielt danach sofort weiter und zeigt dir dein Ergebnis am Ende.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 lg:gap-2.5">
            <button
              type="button"
              onClick={() => handleCourageChoice('panic')}
              className="flex min-h-[44px] lg:min-h-[54px] flex-col items-start justify-center rounded-xl border border-[#c96a61]/45 bg-[#1a1110] px-3 py-2 lg:px-3.5 lg:py-2.5 text-left hover:bg-[#c96a61]/15 transition cursor-pointer"
            >
              <span className="text-xs font-bold text-[#c96a61]">
                Aus Angst verkaufen
              </span>
              <span className="text-[10.5px] text-[#efe7dd]/65 leading-tight">
                Verlust festschreiben &amp; in 0-%-Cash gehen
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCourageChoice('hold')}
              className="flex min-h-[44px] lg:min-h-[54px] flex-col items-start justify-center rounded-xl border border-[#e0937a]/50 bg-[#1c1512] px-3 py-2 lg:px-3.5 lg:py-2.5 text-left hover:bg-[#e0937a]/[0.18] transition cursor-pointer"
            >
              <span className="text-xs font-bold text-[#e0937a]">
                Sparplan laufen lassen
              </span>
              <span className="text-[10.5px] text-[#efe7dd]/65 leading-tight">
                Ruhig bleiben &amp; günstig weiterkaufen
              </span>
            </button>

            <button
              type="button"
              disabled={reserveEuro <= 0}
              title={
                reserveEuro <= 0
                  ? 'Keine separate Investitions-Reserve hinterlegt – lege in Tab 01 „Kapitalverteilung“ eine Reserve an, um das Nachkaufen zu simulieren'
                  : undefined
              }
              onClick={() => handleCourageChoice('buy')}
              className={`flex min-h-[44px] lg:min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 lg:px-3.5 lg:py-2.5 text-left transition ${
                reserveEuro > 0
                  ? 'border-[#7ab093]/45 bg-[#121915] hover:bg-[#7ab093]/[0.18] cursor-pointer'
                  : 'border-white/10 bg-[#141313] opacity-55 cursor-not-allowed'
              }`}
            >
              <span className="text-xs font-bold text-[#7ab093]">
                Reserve nachkaufen
              </span>
              <span className="text-[10.5px] text-[#efe7dd]/65 tabular-nums leading-tight">
                {reserveEuro > 0
                  ? `Aus ${formatEuroAbs(reserveEuro)} Reserve (Notgroschen sicher)`
                  : 'Keine separate Reserve hinterlegt'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Ergebnis-Fazit nach Mut-Test */}
      {showCourageSummary && courageDecision && (
        <div
          className={`order-5 lg:order-5 print:order-none flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs tabular-nums ${
            courageDecision === 'panic'
              ? STATUS_CAUTION.box
              : courageDecision === 'buy'
                ? STATUS_POSITIVE.box
                : 'border-[#e0937a]/40 bg-[#e0937a]/[0.09] text-[#efe7dd]'
          }`}
        >
          <p className="leading-relaxed">
            {courageDecision === 'panic' && (
              <>
                <strong className={STATUS_CAUTION.text}>Dein Mut-Test-Fazit (Panik-Verkauf):</strong>{' '}
                Du hättest {formatEuroAbs(roundedPanicEnd)} am Ende gehabt —{' '}
                <strong>{formatEuroSigned(-Math.abs(roundedAdvantage))}</strong> weniger als mit
                Durchhalten ({formatEuroAbs(roundedHoldEnd)}).
              </>
            )}
            {courageDecision === 'hold' && (
              <>
                <strong className="text-[#e0937a]">Dein Mut-Test-Fazit (Durchhalten):</strong>{' '}
                Endwert <strong>{formatEuroAbs(roundedHoldEnd)}</strong> — genau{' '}
                <strong className={STATUS_POSITIVE.text}>
                  {formatEuroSigned(roundedAdvantage)}
                </strong>{' '}
                besser als ein Panik-Verkauf im Tief!
              </>
            )}
            {courageDecision === 'buy' && (
              <>
                <strong className={STATUS_POSITIVE.text}>Dein Mut-Test-Fazit (Reserve-Nachkauf):</strong>{' '}
                Endwert <strong>{formatEuroAbs(roundedReserveEnd)}</strong> —{' '}
                <strong>{formatEuroSigned(roundedReserveDelta)}</strong>{' '}
                {roundedReserveDelta >= 0 ? 'zusätzlich ggü.' : 'ggü.'} nur Sparplan (und{' '}
                {formatEuroSigned(roundedReserveEnd - roundedPanicEnd)} ggü. Panik).
              </>
            )}
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-white/15 bg-[#121010] px-3 text-[11px] font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/45 cursor-pointer"
          >
            Noch einmal testen
          </button>
        </div>
      )}

      {/* 2. Legend (Ansicht-spezifisch) — auf Desktop 1 ruhige Zeile direkt überm Chart */}
      <div className="order-7 lg:order-2 print:order-none hidden lg:block print:block">
      {chartView === 'value' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a] whitespace-nowrap">
            <span className="h-[2.5px] w-4 rounded-full bg-[#e0937a]" />
            Durchhalten + Sparplan ({formatEuroAbs(monthlySavings)}/Mt.)
          </span>
          {stressUseReserve && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#7ab093] whitespace-nowrap">
              <span className="h-[2.5px] w-4 rounded-full bg-[#7ab093]" />
              + Reserve-Nachkauf
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/[0.72] whitespace-nowrap">
            <span className="w-4 border-t-2 border-dashed border-[#efe7dd]/60" />
            Nur halten ({formatEuroAbs(holdOnlyEndEuro)})
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#c96a61] whitespace-nowrap">
            <span className="w-4 border-t-2 border-dotted border-[#c96a61]" />
            Panik + Cash (0{'\u00a0'}%)
          </span>
        </div>
      )}

      {chartView === 'drawdown' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
              <span className="h-2.5 w-3 rounded-sm bg-[#e0937a]/45 border border-[#e0937a]" />
              Mit Sparplan
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/[0.72]">
              <span className="w-4 border-t-2 border-dashed border-[#efe7dd]/60" />
              Ohne Sparplan
            </span>
          </div>
          <span className="text-[#efe7dd]/75 tabular-nums">
            Mit Sparplan: <strong className="text-[#e0937a]">{monthsUnderWaterWith} Monate</strong> unter Wasser — ohne Sparplan:{' '}
            <strong className="text-[#efe7dd]">{monthsUnderWaterWithout} Monate</strong>.
          </span>
        </div>
      )}

      {chartView === 'shares' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[#efe7dd]/[0.78]">
            <strong className="text-[#e0937a]">Im Crash bekommst du Rabatt:</strong> Für dieselben{' '}
            <strong className="tabular-nums">{formatEuroAbs(monthlySavings)}</strong> kaufst du am Tiefpunkt{' '}
            <strong className="text-[#7ab093] tabular-nums">
              {formatNumber(shareDiscountMultiplier, 2)}× so viele Anteile
            </strong>{' '}
            ({formatNumber(troughShares, 1)} statt {formatNumber(startShares, 1)} Anteile/Mt.).
          </span>
          <InfoTooltip
            title="Normierter Startkurs = 100 €"
            text="Zur Veranschaulichung startet 1 Anteil bei exakt 100 €. Sinkt der Kurs im Crash um 50 %, kostet 1 Anteil nur noch 50 € — du bekommst automatisch doppelt so viele Anteile für deine feste Sparrate."
          />
        </div>
      )}
      </div>

      {/* ===== 3. HAUPT-CHART (3 animierte SVG-Ansichten mit glatten HTML-Achsen) — mobil order-2, desktop lg:order-3 ===== */}
      <div className="order-2 lg:order-3 print:order-none space-y-1">
      <div className="flex items-stretch gap-2">
        {/* Glatte Y-Achse in HTML, exakt an SVG-Gridlines ausgerichtet */}
        <div className="relative w-12 sm:w-16 shrink-0 text-right text-[10px] sm:text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
          {chartView === 'value' &&
            valueGeom.ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
                style={{ top: `${valueGeom.toYPct(tick)}%` }}
              >
                {formatAxisEuro(tick)}
              </span>
            ))}
          {chartView === 'drawdown' &&
            drawdownGeom.ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
                style={{ top: `${drawdownGeom.toYPct(tick)}%` }}
              >
                {tick < 0 ? `−${Math.abs(tick)} %` : '0 %'}
              </span>
            ))}
          {chartView === 'shares' &&
            sharesGeom.ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
                style={{ top: `${sharesGeom.toYPct(tick)}%` }}
              >
                {Number.isInteger(tick) ? `${tick}` : formatNumber(tick, 1)}
              </span>
            ))}
        </div>

        {/* SVG Plot */}
        <div
          className={`relative flex-1 min-w-0 transition-[height] duration-200 ${
            courageModalOpen ? 'h-[168px] lg:h-[220px]' : 'h-[212px] sm:h-[228px] lg:h-[244px]'
          }`}
          onMouseLeave={() => setHoveredMonth(null)}
        >
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
            className="block h-full w-full overflow-visible"
            role="img"
            aria-label={
              chartView === 'value'
                ? 'Animierte Crash- und Erholungskurve'
                : chartView === 'drawdown'
                  ? 'Unter-Wasser Drawdown-Chart'
                  : 'Monatlich gekaufte Anteile durch Sparplan-Rabatt'
            }
          >
            <defs>
              <clipPath id={clipId}>
                <rect x={0} y={0} width={Math.max(2, playX)} height={svgH} />
              </clipPath>
              <linearGradient id="ddGradWith" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(224,147,122,0.08)" />
                <stop offset="100%" stopColor="rgba(224,147,122,0.34)" />
              </linearGradient>
            </defs>

            {/* Gridlines matching exact HTML Y-axis ticks */}
            {chartView === 'value' &&
              valueGeom.ticks.map((tick, idx) => (
                <line
                  key={tick}
                  x1={0}
                  x2={svgW}
                  y1={valueGeom.toY(tick)}
                  y2={valueGeom.toY(tick)}
                  stroke={idx === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.065)'}
                  strokeWidth={1}
                />
              ))}
            {chartView === 'drawdown' &&
              drawdownGeom.ticks.map((tick) => (
                <line
                  key={tick}
                  x1={0}
                  x2={svgW}
                  y1={drawdownGeom.toY(tick)}
                  y2={drawdownGeom.toY(tick)}
                  stroke={tick === 0 ? 'rgba(239,231,221,0.38)' : 'rgba(255,255,255,0.065)'}
                  strokeWidth={1}
                />
              ))}
            {chartView === 'shares' &&
              sharesGeom.ticks.map((tick) => (
                <line
                  key={tick}
                  x1={0}
                  x2={svgW}
                  y1={sharesGeom.toY(tick)}
                  y2={sharesGeom.toY(tick)}
                  stroke={tick === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.065)'}
                  strokeWidth={1}
                />
              ))}

            {/* VIEW 1: DEPOTWERT (€) */}
            {chartView === 'value' && (
              <>
                <line
                  x1={0}
                  x2={svgW}
                  y1={valueGeom.toY(startCapital)}
                  y2={valueGeom.toY(startCapital)}
                  stroke="rgba(239,231,221,0.38)"
                  strokeWidth={1.2}
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />

                {/* Dezente Vorschau-Kurven (opacity 0.2) */}
                <g opacity={0.2}>
                  <path
                    d={makePath((p) => p.panicCash, valueGeom.toY)}
                    fill="none"
                    stroke="#c96a61"
                    strokeWidth={1.6}
                    strokeDasharray="2 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={makePath((p) => p.withoutSavings, valueGeom.toY)}
                    fill="none"
                    stroke="rgba(239,231,221,0.75)"
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={makePath((p) => p.withSavings, valueGeom.toY)}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>

                {/* Live gezeichnete Kurven bis playMonth */}
                <g clipPath={`url(#${clipId})`}>
                  <path
                    d={makePath((p) => p.panicCash, valueGeom.toY)}
                    fill="none"
                    stroke="#c96a61"
                    strokeWidth={courageDecision === 'panic' ? 3 : 2.1}
                    strokeDasharray={courageDecision === 'panic' ? undefined : '2 4'}
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={makePath((p) => p.withoutSavings, valueGeom.toY)}
                    fill="none"
                    stroke="rgba(239,231,221,0.62)"
                    strokeWidth={1.9}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={makePath((p) => p.withSavings, valueGeom.toY)}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={courageDecision === 'panic' ? 1.9 : 2.8}
                    opacity={courageDecision === 'panic' ? 0.55 : 1}
                    vectorEffect="non-scaling-stroke"
                  />
                  {stressUseReserve && (
                    <path
                      d={makePath((p) => p.withReserve, valueGeom.toY)}
                      fill="none"
                      stroke="#7ab093"
                      strokeWidth={courageDecision === 'buy' ? 3 : 2.3}
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </g>
              </>
            )}

            {/* VIEW 2: UNTER WASSER (%) */}
            {chartView === 'drawdown' && (
              <>
                <g opacity={0.2}>
                  <path
                    d={makePath((p) => p.drawdownWithoutPct, drawdownGeom.toY)}
                    fill="none"
                    stroke="rgba(239,231,221,0.7)"
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={makePath((p) => p.drawdownWithPct, drawdownGeom.toY)}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
                <g clipPath={`url(#${clipId})`}>
                  <path
                    d={`${makePath((p) => p.drawdownWithPct, drawdownGeom.toY)} L ${svgW} ${drawdownGeom.toY(0).toFixed(1)} L 0 ${drawdownGeom.toY(0).toFixed(1)} Z`}
                    fill="url(#ddGradWith)"
                  />
                  <path
                    d={makePath((p) => p.drawdownWithoutPct, drawdownGeom.toY)}
                    fill="none"
                    stroke="rgba(239,231,221,0.68)"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={makePath((p) => p.drawdownWithPct, drawdownGeom.toY)}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2.6}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              </>
            )}

            {/* VIEW 3: GEKAUFTE ANTEILE (Sparplan-Rabatt) */}
            {chartView === 'shares' && (
              <>
                {series.map((p) => {
                  const barW = Math.max(2, (svgW / Math.max(1, series.length)) * 0.72);
                  const x = toX(p.month) - barW / 2;
                  const yTop = sharesGeom.toY(p.sharesBought);
                  const yBase = sharesGeom.toY(0);
                  const active = p.month <= playMonth + 0.01;
                  const isDiscount = p.sharePriceIdx < 0.96;
                  return (
                    <rect
                      key={p.month}
                      x={x}
                      y={yTop}
                      width={barW}
                      height={Math.max(1, yBase - yTop)}
                      rx={1.5}
                      fill={
                        p.month === troughMonth && active
                          ? '#7ab093'
                          : isDiscount
                            ? '#e0937a'
                            : 'rgba(239,231,221,0.45)'
                      }
                      opacity={active ? (p.month === troughMonth ? 1 : 0.85) : 0.16}
                    />
                  );
                })}
                {/* Baseline startShares */}
                <line
                  x1={0}
                  x2={svgW}
                  y1={sharesGeom.toY(startShares)}
                  y2={sharesGeom.toY(startShares)}
                  stroke="rgba(239,231,221,0.4)"
                  strokeWidth={1.2}
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}

            {/* Live playhead line */}
            {playMonth > 0 && playMonth < horizonMonths && (
              <line
                x1={playX}
                x2={playX}
                y1={padTop}
                y2={padTop + plotH}
                stroke="rgba(224,147,122,0.75)"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Hover hit columns */}
            {series.map((p) => {
              const slot = svgW / Math.max(1, series.length - 1);
              const cx = toX(p.month);
              return (
                <rect
                  key={p.month}
                  x={cx - slot / 2}
                  y={0}
                  width={slot}
                  height={svgH}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => {
                    if (!isPlaying) setHoveredMonth(p.month);
                  }}
                  onClick={() => handleScrub(p.month)}
                />
              );
            })}
          </svg>

          {/* Break-even HTML Label (View 1) — sauber abgesetzt mit ruhigem Espresso-Backdrop */}
          {chartView === 'value' && (
            <span
              className="pointer-events-none absolute right-2.5 -translate-y-full -mt-1 rounded border border-[#e0937a]/[0.14] bg-[#12100f]/90 px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider text-[#efe7dd]/[0.68] whitespace-nowrap tabular-nums"
              style={{ top: `${clamp(valueGeom.toYPct(startCapital), 12, 76)}%` }}
            >
              <span className="uppercase">Startkapital</span> ({formatAxisEuro(startCapital)})
            </span>
          )}

          {/* Non-clipped Tiefpunkt Badge (View 1) */}
          {chartView === 'value' && roundedLoss > 0 && playMonth >= troughMonth && (
            <div
              className="pointer-events-none absolute z-10"
              style={{ left: `${troughXPct}%`, top: `${troughYPct}%` }}
            >
              <span className="block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#efe7dd] bg-[#c96a61] shadow-[0_0_12px_rgba(201,106,97,0.7)]" />
              <span
                className={`mt-2 block ${troughBadgeAlignCls} whitespace-nowrap rounded-md border border-[#c96a61]/45 bg-[#151110]/95 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums shadow`}
              >
                Tief: −{formatPercent(effectiveDropPct, 0)} · −{formatEuroAbs(roundedLoss)}
              </span>
            </div>
          )}

          {/* Live animated head dot (View 1) */}
          {chartView === 'value' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#efe7dd] shadow-[0_0_14px_rgba(224,147,122,0.85)]"
              style={{
                backgroundColor: activeHeadColor,
                left: `${(displayMonthFloat / Math.max(1, horizonMonths)) * 100}%`,
                top: `${clamp(valueGeom.toYPct(activeHeadValue), 6, 86)}%`,
              }}
            />
          )}

          {/* Live animated head dot (View 2: Unter Wasser) */}
          {chartView === 'drawdown' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#efe7dd] bg-[#e0937a] shadow-[0_0_14px_rgba(224,147,122,0.85)]"
              style={{
                left: `${(displayMonthFloat / Math.max(1, horizonMonths)) * 100}%`,
                top: `${clamp(drawdownGeom.toYPct(activePt.drawdownWithPct), 4, 90)}%`,
              }}
            />
          )}

          {/* Crosshair on hover */}
          {hoveredMonth !== null && !isPlaying && (
            <div
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/50"
              style={{ left: `${(hoveredMonth / Math.max(1, horizonMonths)) * 100}%` }}
            />
          )}
        </div>
      </div>

      {/* X-Achse */}
      <div className="flex justify-between pl-14 sm:pl-[4.5rem] text-[10px] sm:text-[10.5px] text-[#efe7dd]/[0.62] tabular-nums">
        <span>Start</span>
        <span>Tief (Mt. {troughMonth})</span>
        <span>Mt. {Math.round(horizonMonths / 2)}</span>
        <span>Mt. {horizonMonths}</span>
      </div>
      </div>

      {/* Fokuszeile — NUR Mobil (< lg); auf Desktop durch die 4 Readouts + Legende ersetzt (0 Redundanz!) */}
      <div className="order-8 lg:hidden print:hidden flex min-h-[44px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-white/[0.09] bg-[#0c0b0b] px-3 py-2 sm:px-3.5 text-[11px] tabular-nums">
        <span className="font-semibold text-[#efe7dd] wb-print-ink">
          {activePt.month === 0 ? 'Start' : `Monat ${activePt.month}`}{' '}
          <span className="font-normal text-[#efe7dd]/55">· {activePt.phase}</span>
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-[#efe7dd]/75">
            Mit Sparplan: <strong className="text-[#e0937a]">{formatEuroAbs(activePt.withSavings)}</strong>
          </span>
          {stressUseReserve && (
            <span className="text-[#efe7dd]/75">
              + Nachkauf: <strong className="text-[#7ab093]">{formatEuroAbs(activePt.withReserve)}</strong>
            </span>
          )}
          <span className="text-[#efe7dd]/[0.68]">
            Nur halten: <strong className="text-[#efe7dd]">{formatEuroAbs(activePt.withoutSavings)}</strong>
          </span>
          <span className="text-[#c96a61]/90">
            Panik + Cash: <strong>{formatEuroAbs(activePt.panicCash)}</strong>
          </span>
          <span className="text-[#efe7dd]/75">
            Vorsprung vs. Panik:{' '}
            <strong
              className={
                Math.round(activePt.withSavings) - Math.round(activePt.panicCash) >= 0
                  ? STATUS_POSITIVE.text
                  : STATUS_CAUTION.text
              }
            >
              {formatEuroSigned(Math.round(activePt.withSavings) - Math.round(activePt.panicCash))}
            </strong>
          </span>
        </div>
      </div>

      {/* ===== PANIK VS. DURCHHALTEN (Mobile Akkordeon bleibt unverändert innen order-9) ===== */}
      <div className="order-9 lg:hidden print:hidden space-y-2.5 pt-0.5">
        <button
          type="button"
          aria-expanded={showDuelDetailsMobile}
          onClick={() => setShowDuelDetailsMobile((v) => !v)}
          className="wb-no-print flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#121010] px-3.5 py-2 text-left text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/40 transition cursor-pointer"
        >
          <span>Details: Panik vs. Durchhalten</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
              showDuelDetailsMobile ? 'rotate-180 text-[#e0937a]' : ''
            }`}
          />
        </button>

        {showDuelDetailsMobile && (
          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-xl border border-[#c96a61]/[0.28] bg-[#151110] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c96a61]">
                  Panik-Verkauf im Tief (Mt. {horizonMonths})
                </p>
                <InfoTooltip
                  title="Panik-Verkauf vs. Durchhalten"
                  text="Ein Buchverlust ist zunächst nur rot im Depot — echt verloren ist er erst, wenn du am Tiefpunkt verkaufst und den späteren Aufschwung verpasst."
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] tabular-nums">
                Endwert: {formatEuroAbs(roundedPanicEnd)}
              </p>
              <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/[0.72] tabular-nums">
                Annahme: Dein Depot wird am Tiefpunkt verkauft (
                <strong className="text-[#efe7dd]">{formatEuroAbs(troughCapital)}</strong>), und alle{' '}
                {horizonMonths} Sparraten (
                <strong className="text-[#efe7dd]">{formatEuroAbs(roundedDeposits)}</strong>) bleiben zu
                0 % auf dem Tagesgeld liegen. Verlust von{' '}
                <strong className="text-[#c96a61]">{formatEuroAbs(roundedLoss)}</strong> ist dauerhaft
                festgeschrieben.
              </p>
            </div>

            <div className="rounded-xl border border-[#e0937a]/40 bg-gradient-to-br from-[#1f1714] to-[#131110] p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  Durchhalten + Sparplan (Mt. {horizonMonths})
                </p>
                <InfoTooltip
                  title="Durchhalten + Sparplan"
                  text="Ein Buchverlust ist zunächst nur rot im Depot — echt verloren ist er erst, wenn du am Tiefpunkt verkaufst und den späteren Aufschwung verpasst."
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#e0937a] tabular-nums">
                Endwert: {formatEuroAbs(roundedHoldEnd)}
              </p>
              <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/[0.78] tabular-nums">
                Vorsprung gegenüber Panik:{' '}
                <strong className={STATUS_POSITIVE.text}>
                  {formatEuroSigned(roundedAdvantage)}
                </strong>{' '}
                (durch Erholung{' '}
                <strong className="text-[#efe7dd]">{formatEuroSigned(roundedRecoveryGain)}</strong> +
                Zinseszins auf neue Sparraten{' '}
                <strong className="text-[#efe7dd]">{formatEuroSigned(roundedDcaGain)}</strong>).
              </p>
            </div>

            {stressUseReserve && (
              <div className="rounded-xl border border-[#7ab093]/35 bg-[#121714] p-4 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7ab093]">
                  + Reserve-Nachkauf (Mt. {horizonMonths})
                </p>
                <p className="font-serif-elegant text-xl font-bold text-[#7ab093] tabular-nums">
                  Endwert: {formatEuroAbs(roundedReserveEnd)}
                </p>
                <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
                  Zusatz-Effekt ggü. nur Sparplan:{' '}
                  <strong
                    className={
                      roundedReserveDelta >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                    }
                  >
                    {formatEuroSigned(roundedReserveDelta)}
                  </strong>
                  . Umgeschichtet: {formatEuroAbs(totalDeployedEuro)} aus der Reserve – Notgroschen (
                  {formatEuroAbs(notgroschenEuro)}) bleibt 100 % unangetastet.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>

    {/* ===== DESKTOP (lg+) & PRINT: PANIK VS. DURCHHALTEN VERGLEICHSKARTEN (ruhig unter der Zeitmaschine) ===== */}
    <div
      className={`hidden lg:grid print:grid grid-cols-1 gap-3 ${
        stressUseReserve ? 'lg:grid-cols-3' : 'sm:grid-cols-2'
      }`}
    >
      <div className="wb-print-bg-soft rounded-xl border border-[#c96a61]/[0.28] bg-[#151110] p-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#c96a61] whitespace-nowrap">
            Panik-Verkauf im Tief · Stand Mt.{'\u00a0'}{horizonMonths}
          </p>
          <InfoTooltip
            title="Panik-Verkauf vs. Durchhalten"
            text="Ein Buchverlust ist zunächst nur rot im Depot — echt verloren ist er erst, wenn du am Tiefpunkt verkaufst und den späteren Aufschwung verpasst."
          />
        </div>
        <p className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-bold text-[#efe7dd] tabular-nums">
          Endwert: {formatEuroAbs(roundedPanicEnd)}
        </p>
        <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/[0.72] tabular-nums">
          Annahme: Dein Depot wird am Tiefpunkt verkauft (
          <strong className="text-[#efe7dd]">{formatEuroAbs(troughCapital)}</strong>), und alle{' '}
          {horizonMonths} Sparraten (
          <strong className="text-[#efe7dd]">{formatEuroAbs(roundedDeposits)}</strong>) bleiben zu
          0{'\u00a0'}% auf dem Tagesgeld liegen. Verlust von{' '}
          <strong className="text-[#c96a61]">{formatEuroAbs(roundedLoss)}</strong> ist dauerhaft
          festgeschrieben.
        </p>
      </div>

      <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/40 bg-gradient-to-br from-[#1f1714] to-[#131110] p-4 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
            Durchhalten + Sparplan · Stand Mt.{'\u00a0'}{horizonMonths}
          </p>
          <InfoTooltip
            title="Durchhalten + Sparplan"
            text="Ein Buchverlust ist zunächst nur rot im Depot — echt verloren ist er erst, wenn du am Tiefpunkt verkaufst und den späteren Aufschwung verpasst."
          />
        </div>
        <p className="wb-print-accent font-serif-elegant text-xl sm:text-2xl font-bold text-[#e0937a] tabular-nums">
          Endwert: {formatEuroAbs(roundedHoldEnd)}
        </p>
        <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/[0.78] tabular-nums">
          Vorsprung gegenüber Panik:{' '}
          <strong className={STATUS_POSITIVE.text}>
            {formatEuroSigned(roundedAdvantage)}
          </strong>{' '}
          (durch Erholung{' '}
          <strong className="text-[#efe7dd]">{formatEuroSigned(roundedRecoveryGain)}</strong> +
          Zinseszins auf neue Sparraten{' '}
          <strong className="text-[#efe7dd]">{formatEuroSigned(roundedDcaGain)}</strong>).
        </p>
        <p className="text-[11px] text-[#efe7dd]/55 tabular-nums">
          Nur halten (ohne Sparplan): <strong className="text-[#efe7dd]/80">{formatEuroAbs(holdOnlyEndEuro)}</strong>
        </p>
      </div>

      {stressUseReserve && (
        <div className="wb-print-bg-soft rounded-xl border border-[#7ab093]/35 bg-[#121714] p-4 space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#7ab093] whitespace-nowrap">
            + Reserve-Nachkauf · Stand Mt.{'\u00a0'}{horizonMonths}
          </p>
          <p className="font-serif-elegant text-xl sm:text-2xl font-bold text-[#7ab093] tabular-nums">
            Endwert: {formatEuroAbs(roundedReserveEnd)}
          </p>
          <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
            Zusatz-Effekt ggü. nur Sparplan:{' '}
            <strong
              className={
                roundedReserveDelta >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
              }
            >
              {formatEuroSigned(roundedReserveDelta)}
            </strong>
            . Umgeschichtet: {formatEuroAbs(totalDeployedEuro)} aus der Reserve – Notgroschen (
            {formatEuroAbs(notgroschenEuro)}) bleibt 100{'\u00a0'}% unangetastet.
          </p>
        </div>
      )}
    </div>
    </div>
  );
};

export default CrashReplayStage;
