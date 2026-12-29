import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  Sparkles,
  Copy,
  Check,
  Calculator,
  RotateCcw,
  Camera,
} from 'lucide-react';

export interface GenerationenRechnerModalProps {
  /** Steuert die Sichtbarkeit des Modals */
  isOpen?: boolean;
  /** Callback zum Schließen des Modals */
  onClose?: () => void;
  /** Callback zum Wechseln ins 1:1 Mentoring-Audit */
  onOpenAudit?: () => void;
  /** Callback zum Scrollen zum kostenlosen Budgetplaner */
  onNavigateToBudget?: () => void;
  /** Optional vorbefülltes Startkapital (z. B. aus dem Freiheits-Rechner) */
  prefilledStartCapital?: number | null;
  /** Optional vorbefüllte monatliche Sparrate (z. B. aus dem Freiheits-Rechner) */
  prefilledMonthlySavings?: number | null;
  /** Zähler, damit eine erneute Übernahme zuverlässig ausgelöst wird */
  prefillVersion?: number;
}

interface GenerationChartPoint {
  year: number;
  balance: number;
  contributions: number;
  stage: 1 | 2 | 3;
}

const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';
const INFLATION_RATE = 0.02;
const GENERATION_EXTRA_YEARS = 30;

const LIMITS = {
  startCapital: { min: 0, max: 500000, step: 500, defaultValue: 5000 },
  monthlySavings: { min: 25, max: 5000, step: 25, defaultValue: 250 },
  years: { min: 5, max: 40, step: 1, defaultValue: 30 },
  annualReturn: { min: 1, max: 20, step: 0.5, defaultValue: 7 },
} as const;

/**
 * Gestaffelte Skala für den Startkapital-Schieberegler (0 € bis 500.000 €)
 * mit 5 gleich großen Segmenten à 50 Schritten (insgesamt 250 Schritte),
 * sodass 0 €, 25k, 50k, 100k, 250k und 500k exakt bei 0/20/40/60/80/100 % liegen:
 * - 0 € bis 25.000 € in 500-€-Schritten (0–20 %)
 * - 25.000 € bis 50.000 € in 500-€-Schritten (20–40 %)
 * - 50.000 € bis 100.000 € in 1.000-€-Schritten (40–60 %)
 * - 100.000 € bis 250.000 € in 3.000-€-Schritten (60–80 %)
 * - 250.000 € bis 500.000 € in 5.000-€-Schritten (80–100 %)
 */
const buildStartCapitalSteps = (): number[] => {
  const steps: number[] = [];
  for (let v = 0; v <= 50000; v += 500) steps.push(v);
  for (let v = 51000; v <= 100000; v += 1000) steps.push(v);
  for (let v = 103000; v <= 250000; v += 3000) steps.push(v);
  for (let v = 255000; v <= 500000; v += 5000) steps.push(v);
  return steps;
};

const START_CAPITAL_STEPS: readonly number[] = buildStartCapitalSteps();
const MAX_START_CAPITAL_INDEX = START_CAPITAL_STEPS.length - 1;

const findClosestStartCapitalIndex = (targetValue: number): number => {
  let closestIdx = 0;
  let smallestDiff = Math.abs(START_CAPITAL_STEPS[0] - targetValue);
  for (let i = 1; i < START_CAPITAL_STEPS.length; i += 1) {
    const diff = Math.abs(START_CAPITAL_STEPS[i] - targetValue);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      closestIdx = i;
    }
  }
  return closestIdx;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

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

/** Formatiert Ganzzahlen mit deutschem Tausenderpunkt für Eingabefelder (z. B. 5.000) */
const formatGermanInt = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(value)
  );

/** Formatiert Dezimalzahlen mit deutschem Komma für Rendite-Eingaben (z. B. 7 oder 7,5) */
const formatGermanDecimal = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);

/** Formatiert Beträge sauber im deutschen Währungsformat ohne Nachkommastellen */
const formatEuro = (value: number): string => {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
};

/** Kompakte Y-Achsen-Formatierung für den Generationen-Chart (inkl. Mio. & Mrd.) */
const formatAxisEuro = (value: number): string => {
  if (value >= 1_000_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    }).format(value / 1_000_000_000)} Mrd.`;
  }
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

/** Formatiert Beträge mit explizitem Vorzeichen für Erträge */
const formatSignedEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatEuro(rounded)}`;
  return formatEuro(rounded);
};

/** Formatiert Prozentwerte im deutschen Format */
const formatPercent = (value: number, maxDecimals = 1): string => {
  return `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value)} %`;
};

/** Formatiert den Gesamt-Multiplikator (z. B. Faktor 200,6x) */
const formatMultiplier = (factor: number): string => {
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.max(0, factor));
  return `Faktor ${formatted}x`;
};

/**
 * Berechnet alle 3 Stufen im 30-Jahres-Rhythmus inklusive komplettem Jahresverlauf:
 * - Stufe 1: Eigene Anlagedauer (Standard: 30 Jahre) mit monatlicher Sparrate
 * - Stufe 2: Weitere +30 Jahre ohne weitere Einzahlungen (nächste Generation)
 * - Stufe 3: Nochmal +30 Jahre ohne weitere Einzahlungen (übernächste Generation)
 * Bei aktivierter Inflation wird die exakte Realrendite (Fisher-Formel) verwendet.
 */
const calculateGenerationWealth = (
  startCapital: number,
  monthlySavings: number,
  years: number,
  annualReturnPercent: number,
  includeInflation: boolean
) => {
  const nominalRate = annualReturnPercent / 100;
  const effectiveAnnualRate = includeInflation
    ? (1 + nominalRate) / (1 + INFLATION_RATE) - 1
    : nominalRate;

  const monthlyRate = Math.pow(1 + effectiveAnnualRate, 1 / 12) - 1;
  const stage1Years = Math.round(years);
  const stage2TotalYears = stage1Years + GENERATION_EXTRA_YEARS;
  const stage3TotalYears = stage1Years + GENERATION_EXTRA_YEARS * 2;

  const yearlyPoints: GenerationChartPoint[] = [
    {
      year: 0,
      balance: startCapital,
      contributions: startCapital,
      stage: 1,
    },
  ];

  let runningBalance = startCapital;
  let runningContributions = startCapital;

  // Stufe 1 (Jahre 1 bis stage1Years)
  for (let y = 1; y <= stage1Years; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      runningBalance = runningBalance * (1 + monthlyRate) + monthlySavings;
    }
    runningContributions += monthlySavings * 12;
    yearlyPoints.push({
      year: y,
      balance: runningBalance,
      contributions: runningContributions,
      stage: 1,
    });
  }

  const stage1Balance = runningBalance;
  const totalContributions = runningContributions;
  const stage1Interest = stage1Balance - totalContributions;

  // Stufe 2 (+30 Jahre ohne weitere Einzahlungen)
  for (let y = stage1Years + 1; y <= stage2TotalYears; y += 1) {
    runningBalance *= 1 + effectiveAnnualRate;
    yearlyPoints.push({
      year: y,
      balance: runningBalance,
      contributions: totalContributions,
      stage: 2,
    });
  }
  const stage2Balance = runningBalance;
  const stage2ExtraInterest = stage2Balance - stage1Balance;
  const stage2TotalInterest = stage2Balance - totalContributions;

  // Stufe 3 (nochmal +30 Jahre ohne weitere Einzahlungen)
  for (let y = stage2TotalYears + 1; y <= stage3TotalYears; y += 1) {
    runningBalance *= 1 + effectiveAnnualRate;
    yearlyPoints.push({
      year: y,
      balance: runningBalance,
      contributions: totalContributions,
      stage: 3,
    });
  }
  const stage3Balance = runningBalance;
  const stage3ExtraInterest = stage3Balance - stage2Balance;
  const stage3TotalInterest = stage3Balance - totalContributions;

  // Prozentuale Anteile für den Balkenvergleich in Stufe 1
  const positiveInterest = Math.max(0, stage1Interest);
  const barDenominator =
    stage1Balance > 0 ? Math.max(stage1Balance, totalContributions) : 1;
  const contributionShare = clamp(
    (totalContributions / barDenominator) * 100,
    0,
    100
  );
  const interestShare =
    stage1Interest > 0
      ? clamp((positiveInterest / barDenominator) * 100, 0, 100 - contributionShare)
      : 0;

  const totalMultiplier =
    totalContributions > 0 ? stage3Balance / totalContributions : 0;

  return {
    effectiveAnnualRatePercent: effectiveAnnualRate * 100,
    totalContributions,
    stage1Balance,
    stage1Interest,
    stage2Balance,
    stage2ExtraInterest,
    stage2TotalInterest,
    stage3Balance,
    stage3ExtraInterest,
    stage3TotalInterest,
    contributionShare,
    interestShare,
    stage1Years,
    stage2TotalYears,
    stage3TotalYears,
    totalMultiplier,
    yearlyPoints,
  };
};

export const GenerationenRechnerModal: React.FC<GenerationenRechnerModalProps> = ({
  isOpen = false,
  onClose,
  onOpenAudit,
  onNavigateToBudget,
  prefilledStartCapital = null,
  prefilledMonthlySavings = null,
  prefillVersion = 0,
}) => {
  const [startCapital, setStartCapital] = useState<number>(
    LIMITS.startCapital.defaultValue
  );
  const [monthlySavings, setMonthlySavings] = useState<number>(
    LIMITS.monthlySavings.defaultValue
  );
  const [years, setYears] = useState<number>(LIMITS.years.defaultValue);
  const [annualReturn, setAnnualReturn] = useState<number>(
    LIMITS.annualReturn.defaultValue
  );
  const [includeInflation, setIncludeInflation] = useState<boolean>(false);

  // Formatierte Eingabestrings mit deutschem Tausenderpunkt (z. B. 5.000)
  const [startCapitalInput, setStartCapitalInput] = useState<string>(
    formatGermanInt(LIMITS.startCapital.defaultValue)
  );
  const [monthlySavingsInput, setMonthlySavingsInput] = useState<string>(
    formatGermanInt(LIMITS.monthlySavings.defaultValue)
  );
  const [yearsInput, setYearsInput] = useState<string>(
    String(LIMITS.years.defaultValue)
  );
  const [annualReturnInput, setAnnualReturnInput] = useState<string>(
    formatGermanDecimal(LIMITS.annualReturn.defaultValue)
  );

  // Interaktiver Hover-/Tap-Zustand für den einheitlichen Generationen-Chart
  const [hoveredCheckpointIdx, setHoveredCheckpointIdx] = useState<number | null>(
    null
  );
  const [selectedCheckpointIdx, setSelectedCheckpointIdx] = useState<
    number | null
  >(null);

  const [copied, setCopied] = useState<boolean>(false);
  const [headerLogoError, setHeaderLogoError] = useState<boolean>(false);
  const [isScreenshotMode, setIsScreenshotMode] = useState<boolean>(false);
  const [screenshotLogoError, setScreenshotLogoError] = useState<boolean>(false);

  const copyTimerRef = useRef<number | null>(null);
  const mouseDownOnBackdropRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Übernimmt Startkapital & Sparrate bei Übergabe aus dem Freiheits-Rechner
  useEffect(() => {
    if (prefillVersion <= 0) return;
    if (prefilledStartCapital !== null) {
      const clampedStart = Math.round(
        clamp(
          prefilledStartCapital,
          LIMITS.startCapital.min,
          LIMITS.startCapital.max
        )
      );
      setStartCapital(clampedStart);
      setStartCapitalInput(formatGermanInt(clampedStart));
    }
    if (prefilledMonthlySavings !== null) {
      const clampedSavings = Math.round(
        clamp(
          prefilledMonthlySavings,
          LIMITS.monthlySavings.min,
          LIMITS.monthlySavings.max
        )
      );
      setMonthlySavings(clampedSavings);
      setMonthlySavingsInput(formatGermanInt(clampedSavings));
    }
    setHoveredCheckpointIdx(null);
    setSelectedCheckpointIdx(null);
  }, [prefilledStartCapital, prefilledMonthlySavings, prefillVersion]);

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

  const result = useMemo(
    () =>
      calculateGenerationWealth(
        startCapital,
        monthlySavings,
        years,
        annualReturn,
        includeInflation
      ),
    [startCapital, monthlySavings, years, annualReturn, includeInflation]
  );

  const startCapitalSliderIndex = useMemo(
    () => findClosestStartCapitalIndex(startCapital),
    [startCapital]
  );

  // Kompakte interaktive Stützpunkte über alle 3 Stufen (immer inkl. Start, Ende Stufe 1, 2 & 3)
  const chartCheckpoints = useMemo(() => {
    const pts = result.yearlyPoints;
    const totalY = result.stage3TotalYears;
    const targetYears = new Set<number>([
      0,
      result.stage1Years,
      result.stage2TotalYears,
      totalY,
    ]);
    const desiredCount = 18;
    for (let i = 1; i < desiredCount; i += 1) {
      targetYears.add(Math.round((totalY * i) / desiredCount));
    }
    return Array.from(targetYears)
      .sort((a, b) => a - b)
      .map((y) => pts[y])
      .filter((p): p is GenerationChartPoint => Boolean(p));
  }, [
    result.yearlyPoints,
    result.stage1Years,
    result.stage2TotalYears,
    result.stage3TotalYears,
  ]);

  useEffect(() => {
    if (
      selectedCheckpointIdx !== null &&
      selectedCheckpointIdx >= chartCheckpoints.length
    ) {
      setSelectedCheckpointIdx(null);
    }
    if (
      hoveredCheckpointIdx !== null &&
      hoveredCheckpointIdx >= chartCheckpoints.length
    ) {
      setHoveredCheckpointIdx(null);
    }
  }, [chartCheckpoints.length, selectedCheckpointIdx, hoveredCheckpointIdx]);

  const activeCheckpointIdx = hoveredCheckpointIdx ?? selectedCheckpointIdx;
  const activeChartPoint =
    activeCheckpointIdx !== null
      ? chartCheckpoints[activeCheckpointIdx] ?? null
      : null;

  const isDefaultState =
    startCapital === LIMITS.startCapital.defaultValue &&
    monthlySavings === LIMITS.monthlySavings.defaultValue &&
    years === LIMITS.years.defaultValue &&
    annualReturn === LIMITS.annualReturn.defaultValue &&
    !includeInflation;

  if (!isOpen) {
    return null;
  }

  /**
   * Schließt das Modal ausschließlich bei einem echten Klick auf den dunklen Hintergrund
   * außerhalb der Dialog-Box (niemals beim Ziehen eines Sliders).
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
    setIsScreenshotMode(false);
    setStartCapital(LIMITS.startCapital.defaultValue);
    setStartCapitalInput(formatGermanInt(LIMITS.startCapital.defaultValue));
    setMonthlySavings(LIMITS.monthlySavings.defaultValue);
    setMonthlySavingsInput(formatGermanInt(LIMITS.monthlySavings.defaultValue));
    setYears(LIMITS.years.defaultValue);
    setYearsInput(String(LIMITS.years.defaultValue));
    setAnnualReturn(LIMITS.annualReturn.defaultValue);
    setAnnualReturnInput(formatGermanDecimal(LIMITS.annualReturn.defaultValue));
    setIncludeInflation(false);
    setHoveredCheckpointIdx(null);
    setSelectedCheckpointIdx(null);
  };

  // Sync-Helper für Slider + formatierte Zahlenfelder (mit Tausenderpunkt)
  const updateStartCapital = (val: number) => {
    const clamped = Math.round(
      clamp(val, LIMITS.startCapital.min, LIMITS.startCapital.max)
    );
    setStartCapital(clamped);
    setStartCapitalInput(formatGermanInt(clamped));
  };

  const updateMonthlySavings = (val: number) => {
    const clamped = Math.round(
      clamp(val, LIMITS.monthlySavings.min, LIMITS.monthlySavings.max)
    );
    setMonthlySavings(clamped);
    setMonthlySavingsInput(formatGermanInt(clamped));
  };

  const updateYears = (val: number) => {
    const clamped = Math.round(clamp(val, LIMITS.years.min, LIMITS.years.max));
    setYears(clamped);
    setYearsInput(String(clamped));
  };

  const updateAnnualReturn = (val: number) => {
    const clamped =
      Math.round(
        clamp(val, LIMITS.annualReturn.min, LIMITS.annualReturn.max) * 10
      ) / 10;
    setAnnualReturn(clamped);
    setAnnualReturnInput(formatGermanDecimal(clamped));
  };

  const handleStartCapitalText = (raw: string) => {
    setStartCapitalInput(raw);
    const cleaned = raw.replace(/\./g, '').replace(/\s/g, '').replace(',', '.');
    const parsed = Number(cleaned);
    if (cleaned !== '' && !Number.isNaN(parsed)) {
      setStartCapital(
        Math.round(clamp(parsed, LIMITS.startCapital.min, LIMITS.startCapital.max))
      );
    }
  };

  const handleMonthlySavingsText = (raw: string) => {
    setMonthlySavingsInput(raw);
    const cleaned = raw.replace(/\./g, '').replace(/\s/g, '').replace(',', '.');
    const parsed = Number(cleaned);
    if (cleaned !== '' && !Number.isNaN(parsed)) {
      setMonthlySavings(
        Math.round(
          clamp(parsed, LIMITS.monthlySavings.min, LIMITS.monthlySavings.max)
        )
      );
    }
  };

  const handleYearsText = (raw: string) => {
    setYearsInput(raw);
    const cleaned = raw.replace(/\./g, '').replace(/\s/g, '').replace(',', '.');
    const parsed = Number(cleaned);
    if (cleaned !== '' && !Number.isNaN(parsed)) {
      setYears(Math.round(clamp(parsed, LIMITS.years.min, LIMITS.years.max)));
    }
  };

  const handleAnnualReturnText = (raw: string) => {
    setAnnualReturnInput(raw);
    const cleaned = raw.replace(/\s/g, '').replace(',', '.');
    const parsed = Number(cleaned);
    if (cleaned !== '' && !Number.isNaN(parsed)) {
      setAnnualReturn(
        Math.round(
          clamp(parsed, LIMITS.annualReturn.min, LIMITS.annualReturn.max) * 10
        ) / 10
      );
    }
  };

  const handleCopyResult = async () => {
    const inflationNote = includeInflation
      ? 'inflationsbereinigt (2 % p.a. Kaufkraftverlust berücksichtigt)'
      : 'nominal (ohne Inflationsabzug)';

    const shareText = [
      `Yagibasan Generationen-Rechner (${inflationNote}):`,
      `Eingaben: ${formatEuro(startCapital)} Startkapital, ${formatEuro(
        monthlySavings
      )}/Monat Sparrate, ${years} Jahre Anlagedauer, ${formatPercent(
        annualReturn
      )} Rendite p.a.`,
      `Stufe 1 – Dein eigenes Vermögen (${years} Jahre): ${formatEuro(
        result.stage1Balance
      )} (Einzahlungen: ${formatEuro(
        result.totalContributions
      )}, Zinseszins: ${formatSignedEuro(result.stage1Interest)}).`,
      `Stufe 2 – Die nächste Generation (+30 Jahre ohne Einzahlung, gesamt ${
        result.stage2TotalYears
      } Jahre): ${formatEuro(
        result.stage2Balance
      )} (zusätzlicher Zinsgewinn: ${formatSignedEuro(
        result.stage2ExtraInterest
      )}).`,
      `Stufe 3 – Die übernächste Generation (nochmal +30 Jahre ohne Einzahlung, gesamt ${
        result.stage3TotalYears
      } Jahre): ${formatEuro(
        result.stage3Balance
      )} (${formatMultiplier(result.totalMultiplier)}).`,
      `Werte für Generationen · yagibasan-capital.de`,
    ].join('\n');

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
      setCopied(false);
    }
  };

  const startCapitalFillPercent =
    (startCapitalSliderIndex / MAX_START_CAPITAL_INDEX) * 100;
  const monthlySavingsFillPercent =
    ((monthlySavings - LIMITS.monthlySavings.min) /
      (LIMITS.monthlySavings.max - LIMITS.monthlySavings.min)) *
    100;
  const yearsFillPercent =
    ((years - LIMITS.years.min) / (LIMITS.years.max - LIMITS.years.min)) * 100;
  const annualReturnFillPercent =
    ((annualReturn - LIMITS.annualReturn.min) /
      (LIMITS.annualReturn.max - LIMITS.annualReturn.min)) *
    100;

  // Normalisierte Prozent-Geometrie (0..100) für den einheitlichen Generationen-Chart (ohne horizontales Scrollen)
  const chartMaxVal = Math.max(
    1,
    result.stage3Balance,
    result.stage2Balance,
    result.stage1Balance,
    result.totalContributions
  );
  const totalChartYears = Math.max(1, result.stage3TotalYears);
  const mapGenXPct = (yr: number) => (yr / totalChartYears) * 100;
  const mapGenYPct = (val: number) =>
    100 - (Math.max(0, val) / chartMaxVal) * 100;

  const stage1EndXPct = mapGenXPct(result.stage1Years);
  const stage2EndXPct = mapGenXPct(result.stage2TotalYears);

  const buildSegmentAreaPath = (pts: GenerationChartPoint[]) => {
    if (pts.length < 2) return '';
    const line = pts
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${mapGenXPct(p.year).toFixed(2)} ${mapGenYPct(
            p.balance
          ).toFixed(2)}`
      )
      .join(' ');
    const firstX = mapGenXPct(pts[0].year).toFixed(2);
    const lastX = mapGenXPct(pts[pts.length - 1].year).toFixed(2);
    return `${line} L ${lastX} 100 L ${firstX} 100 Z`;
  };

  const buildSegmentLinePath = (pts: GenerationChartPoint[]) => {
    if (pts.length < 2) return '';
    return pts
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${mapGenXPct(p.year).toFixed(2)} ${mapGenYPct(
            p.balance
          ).toFixed(2)}`
      )
      .join(' ');
  };

  const stage1Pts = result.yearlyPoints.slice(0, result.stage1Years + 1);
  const stage2Pts = result.yearlyPoints.slice(
    result.stage1Years,
    result.stage2TotalYears + 1
  );
  const stage3Pts = result.yearlyPoints.slice(result.stage2TotalYears);

  const stage1AreaPath = buildSegmentAreaPath(stage1Pts);
  const stage2AreaPath = buildSegmentAreaPath(stage2Pts);
  const stage3AreaPath = buildSegmentAreaPath(stage3Pts);

  const stage1LinePath = buildSegmentLinePath(stage1Pts);
  const stage2LinePath = buildSegmentLinePath(stage2Pts);
  const stage3LinePath = buildSegmentLinePath(stage3Pts);

  // Gestrichelte Linie für Eigene Einzahlungen (steigt in Stufe 1, danach konstant)
  const contribLinePath = `M 0 ${mapGenYPct(startCapital).toFixed(
    2
  )} L ${stage1EndXPct.toFixed(2)} ${mapGenYPct(
    result.totalContributions
  ).toFixed(2)} L 100 ${mapGenYPct(result.totalContributions).toFixed(2)}`;

  // Kollisionsfreie X-Anker-Positionen (Start, Ende Stufe 1, Ende Stufe 2, Ende Stufe 3)
  const showStage1XAnchor = stage1EndXPct >= 14;

  const getStageLabel = (stage: 1 | 2 | 3) => {
    if (stage === 1) return 'Stufe 1 · Eigenes Vermögen';
    if (stage === 2) return 'Stufe 2 · Nächste Generation (+30 J.)';
    return 'Stufe 3 · Übernächste Generation (+60 J.)';
  };

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center overflow-y-auto bg-[#0a0a0a]/[0.92] p-0 sm:p-6 backdrop-blur-md font-['Montserrat',sans-serif] text-[#efe7dd]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="generationen-rechner-title"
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

      {/* Screenshot-Modus: Kompakte Ergebnis-Karte für Smartphone-Screenshots */}
      {isScreenshotMode ? (() => {
        const scW = 320;
        const scH = 92;
        const scPadX = 6;
        const scPadTop = 10;
        const scPadBottom = 6;
        const scPlotW = scW - scPadX * 2;
        const scPlotH = scH - scPadTop - scPadBottom;
        const pts = result.yearlyPoints;
        const scMaxYear = Math.max(1, result.stage3TotalYears);
        const scMaxVal = Math.max(
          1,
          ...pts.map((p) => Math.max(p.balance, p.contributions))
        );
        const toX = (yr: number) => scPadX + (yr / scMaxYear) * scPlotW;
        const toY = (val: number) =>
          scPadTop + scPlotH - (Math.max(0, val) / scMaxVal) * scPlotH;
        const buildPath = (list: GenerationChartPoint[]) =>
          list
            .map(
              (p, idx) =>
                `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(
                  p.balance
                ).toFixed(1)}`
            )
            .join(' ');
        const s1Pts = pts.filter((p) => p.year <= result.stage1Years);
        const s2Pts = pts.filter(
          (p) => p.year >= result.stage1Years && p.year <= result.stage2TotalYears
        );
        const s3Pts = pts.filter((p) => p.year >= result.stage2TotalYears);
        const s1Path = buildPath(s1Pts);
        const s2Path = buildPath(s2Pts);
        const s3Path = buildPath(s3Pts);
        const contribPath = pts
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(
                p.contributions
              ).toFixed(1)}`
          )
          .join(' ');
        const fullBalancePath = buildPath(pts);
        const areaPath = `${fullBalancePath} L ${toX(scMaxYear).toFixed(1)} ${(
          scPadTop + scPlotH
        ).toFixed(1)} L ${toX(0).toFixed(1)} ${(scPadTop + scPlotH).toFixed(
          1
        )} Z`;
        const s1End = s1Pts[s1Pts.length - 1];
        const s2End = s2Pts[s2Pts.length - 1];
        const s3End = s3Pts[s3Pts.length - 1];

        return (
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto flex w-full max-w-md flex-col items-center justify-center px-3 py-4"
          >
            <div className="mb-3 flex items-center gap-2 rounded-full border border-[#e0937a]/30 bg-[#1a1a1a]/90 px-3.5 py-1.5 text-xs text-[#efe7dd]/80">
              <Camera className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Bereit für deinen Handy-Screenshot</span>
            </div>

            <div className="relative w-full overflow-hidden rounded-2xl border border-[#e0937a]/50 bg-gradient-to-b from-[#1a1a1a] via-[#111111] to-[#0a0a0a] p-4 sm:p-6 shadow-[0_24px_70px_rgba(0,0,0,0.88)]">
              <div className="pointer-events-none absolute -top-24 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[#e0937a]/[0.12] blur-3xl" />
              <div className="relative z-10 flex flex-col space-y-3">
                {/* Karten-Kopf */}
                <div className="flex flex-col items-center gap-2 border-b border-white/10 pb-3">
                  {!screenshotLogoError ? (
                    <img
                      src={LOGO_SRC}
                      alt="Yagibasan Capital Logo"
                      onError={() => setScreenshotLogoError(true)}
                      className="h-11 w-auto object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.22)]"
                    />
                  ) : (
                    <span className="font-serif-elegant text-lg font-semibold tracking-wider text-[#efe7dd]">
                      YAGIBASAN <span className="text-[#e0937a]">CAPITAL</span>
                    </span>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
                      Generationen-Rechner
                    </span>
                    <span className="inline-flex items-center rounded-full border border-white/15 bg-[#0a0a0a]/80 px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/80 whitespace-nowrap">
                      {includeInflation ? 'Real' : 'Nominal'}
                    </span>
                  </div>
                </div>

                {/* Hero-Endvermögen */}
                <div className="text-center">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                    Endvermögen nach {result.stage3TotalYears} Jahren
                  </p>
                  <p className="mt-0.5 font-serif-elegant text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-tight">
                    <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                      {formatEuro(result.stage3Balance)}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-400 tabular-nums">
                    {formatEuro(startCapital)} · {formatEuro(monthlySavings)}/Mt. ·{' '}
                    {years} J. · {formatPercent(annualReturn)} p.a.
                  </p>
                </div>

                {/* Exponentielle 3-Stufen-Kurve oberhalb der 3 Boxen */}
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                      Exponentieller Hebel
                    </span>
                    <span className="inline-flex items-center rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#f3c1ae] tabular-nums whitespace-nowrap">
                      {formatMultiplier(result.totalMultiplier)}
                    </span>
                  </div>

                  <div className="relative h-[92px] w-full">
                    <svg
                      viewBox={`0 0 ${scW} ${scH}`}
                      preserveAspectRatio="none"
                      className="block h-full w-full overflow-visible"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id="genScArea"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#e0937a" stopOpacity="0.34" />
                          <stop offset="100%" stopColor="#e0937a" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      <path d={areaPath} fill="url(#genScArea)" />
                      <path
                        d={contribPath}
                        fill="none"
                        stroke="rgba(239,231,221,0.38)"
                        strokeWidth="1.3"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                      {s1Path && (
                        <path
                          d={s1Path}
                          fill="none"
                          stroke="#efe7dd"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                      {s2Path && (
                        <path
                          d={s2Path}
                          fill="none"
                          stroke="#c07a63"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                      {s3Path && (
                        <path
                          d={s3Path}
                          fill="none"
                          stroke="#e0937a"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </svg>

                    {s1End && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${(toX(s1End.year) / scW) * 100}%`,
                          top: `${(toY(s1End.balance) / scH) * 100}%`,
                        }}
                        className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#0a0a0a] bg-[#efe7dd]"
                      />
                    )}
                    {s2End && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${(toX(s2End.year) / scW) * 100}%`,
                          top: `${(toY(s2End.balance) / scH) * 100}%`,
                        }}
                        className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#0a0a0a] bg-[#c07a63]"
                      />
                    )}
                    {s3End && (
                      <span
                        aria-hidden="true"
                        style={{
                          left: `${(toX(s3End.year) / scW) * 100}%`,
                          top: `${(toY(s3End.balance) / scH) * 100}%`,
                        }}
                        className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#efe7dd] bg-[#e0937a] shadow-[0_0_10px_rgba(224,147,122,0.95)]"
                      />
                    )}
                  </div>
                </div>

                {/* Kompakte 3 Stufen-Boxen */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0a0a0a]/80 px-3.5 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#efe7dd]" />
                      <div className="min-w-0">
                        <p className="truncate text-[10px] font-semibold uppercase tracking-[0.11em] text-neutral-300">
                          Stufe 1 · Eigenes Vermögen
                        </p>
                        <p className="text-[9.5px] text-neutral-500 tabular-nums">
                          Nach {result.stage1Years} Jahren
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-serif-elegant text-base font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                      {formatEuro(result.stage1Balance)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e0937a]/25 bg-[#0a0a0a]/80 px-3.5 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#c07a63]" />
                      <div className="min-w-0">
                        <p className="truncate text-[10px] font-semibold uppercase tracking-[0.11em] text-[#e0937a]/90">
                          Stufe 2 · Nächste Generation
                        </p>
                        <p className="text-[9.5px] text-neutral-500 tabular-nums">
                          +30 J. · 0 € Einzahlung
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-serif-elegant text-base font-semibold text-[#e9a892] tabular-nums whitespace-nowrap">
                      {formatEuro(result.stage2Balance)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e0937a]/50 bg-gradient-to-r from-[#1f1916] to-[#0a0a0a] px-3.5 py-2.5 shadow-[0_0_20px_rgba(224,147,122,0.12)]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#e0937a] shadow-[0_0_8px_rgba(224,147,122,0.85)]" />
                      <div className="min-w-0">
                        <p className="truncate text-[10px] font-semibold uppercase tracking-[0.11em] text-[#e0937a]">
                          Stufe 3 · Übernächste Gen.
                        </p>
                        <p className="text-[9.5px] text-neutral-400 tabular-nums">
                          +60 J. · 0 € Einzahlung
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-serif-elegant text-base font-bold text-[#f3c1ae] tabular-nums whitespace-nowrap">
                      {formatEuro(result.stage3Balance)}
                    </span>
                  </div>
                </div>

                {/* 1-Zeilen-Klartext-Fazit */}
                <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/65 px-3.5 py-2 text-center text-[11px] leading-snug text-neutral-300 text-balance">
                  Aus{' '}
                  <strong className="font-semibold text-[#efe7dd] tabular-nums">
                    {formatEuro(result.totalContributions)}
                  </strong>{' '}
                  Einzahlungen werden in{' '}
                  <strong className="font-semibold text-[#efe7dd] tabular-nums">
                    {result.stage3TotalYears} Jahren
                  </strong>{' '}
                  rund{' '}
                  <strong className="font-semibold text-[#e0937a] tabular-nums">
                    {formatEuro(result.stage3Balance)}
                  </strong>
                  .
                </p>

                {/* Marken-Footer */}
                <div className="flex flex-col items-center border-t border-white/10 pt-3 text-center">
                  <p className="font-serif-elegant text-[11px] font-medium uppercase tracking-[0.32em] text-[#efe7dd]/90">
                    WERTE FÜR GENERATIONEN
                  </p>
                  <p className="mt-1 text-[10px] font-medium tracking-[0.22em] text-[#e0937a]/80">
                    yagibasan-capital.de
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsScreenshotMode(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#1a1a1a] px-5 py-2.5 text-xs sm:text-sm font-medium text-[#efe7dd] transition hover:border-[#e0937a]/60 hover:bg-[#222222] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 text-[#e0937a]" />
                <span>Zurück zur Bearbeitung</span>
              </button>
              <span className="text-[11px] text-neutral-500">
                Oder ESC-Taste drücken zum Zurückkehren
              </span>
            </div>
          </div>
        );
      })() : (
      /* Mobile: Fullscreen/Scroll-Sheet; Desktop: Zentriertes Dark-Luxury-Modal (max-w-2xl) */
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
              aria-label="Generationen-Rechner schließen"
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
              <Calculator className="h-3 w-3 shrink-0" />
              <span>Generationen-Rechner</span>
            </span>
            <span className="text-[11px] font-medium text-[#e0937a]/80 tabular-nums whitespace-nowrap">
              Schritt 6 / 6
            </span>
          </div>

          <div className="mt-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0 flex-1 sm:pr-2">
              <h2
                id="generationen-rechner-title"
                className="font-serif-elegant text-2xl sm:text-3xl font-semibold tracking-tight text-[#efe7dd]"
              >
                Yagibasan Generationen-Rechner
              </h2>
              <p className="mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-neutral-400">
                Berechne deinen Vermögensaufbau – und erlebe, wie dein Kapital
                im 30-Jahres-Rhythmus über zwei weitere Generationen ohne
                weitere Einzahlungen weiterarbeitet.
              </p>
            </div>

            {/* Dezenter „Zurücksetzen“-Button im Header (auf Mobile sauber unter dem Titelblock) */}
            <button
              type="button"
              onClick={handleReset}
              disabled={isDefaultState}
              aria-label="Generationen-Rechner zurücksetzen"
              className={`inline-flex min-h-[44px] sm:min-h-[34px] w-fit shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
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
          {/* 2. Eingabebereich */}
          <div className="grid grid-cols-1 gap-5 rounded-xl border border-white/10 bg-[#1a1a1a]/55 p-4 sm:p-5">
            {/* 1. Startkapital */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="gen-start-capital-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Startkapital
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-3 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="gen-start-capital-input"
                    type="text"
                    inputMode="numeric"
                    value={startCapitalInput}
                    onChange={(e) => handleStartCapitalText(e.target.value)}
                    onBlur={() => updateStartCapital(startCapital)}
                    aria-label="Startkapital in Euro"
                    className="w-28 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 text-xs sm:text-sm font-semibold text-neutral-400">
                    €
                  </span>
                </div>
              </div>
              <input
                id="gen-start-capital-slider"
                type="range"
                min={0}
                max={MAX_START_CAPITAL_INDEX}
                step={1}
                value={startCapitalSliderIndex}
                onChange={(e) => {
                  const nextValue =
                    START_CAPITAL_STEPS[Number(e.target.value)] ?? 0;
                  updateStartCapital(nextValue);
                }}
                aria-label="Startkapital Schieberegler"
                aria-valuetext={formatEuro(startCapital)}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${startCapitalFillPercent}%, #0a0a0a ${startCapitalFillPercent}%, #0a0a0a 100%)`,
                }}
              />
              <div className="relative mt-2 h-4 text-[10px] sm:text-[11px] text-neutral-500">
                <span className="absolute left-0 top-0 whitespace-nowrap">
                  0 €
                </span>
                <span className="absolute left-[20%] top-0 -translate-x-1/2 whitespace-nowrap">
                  <span className="sm:hidden">25k</span>
                  <span className="hidden sm:inline">25.000 €</span>
                </span>
                <span className="absolute left-[40%] top-0 -translate-x-1/2 whitespace-nowrap">
                  <span className="sm:hidden">50k</span>
                  <span className="hidden sm:inline">50.000 €</span>
                </span>
                <span className="absolute left-[60%] top-0 -translate-x-1/2 whitespace-nowrap">
                  <span className="sm:hidden">100k</span>
                  <span className="hidden sm:inline">100.000 €</span>
                </span>
                <span className="absolute left-[80%] top-0 -translate-x-1/2 whitespace-nowrap">
                  <span className="sm:hidden">250k</span>
                  <span className="hidden sm:inline">250.000 €</span>
                </span>
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  <span className="sm:hidden">500k</span>
                  <span className="hidden sm:inline">500.000 €</span>
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* 2. Monatliche Sparrate */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="gen-monthly-savings-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Monatliche Sparrate
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-3 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="gen-monthly-savings-input"
                    type="text"
                    inputMode="numeric"
                    value={monthlySavingsInput}
                    onChange={(e) => handleMonthlySavingsText(e.target.value)}
                    onBlur={() => updateMonthlySavings(monthlySavings)}
                    aria-label="Monatliche Sparrate in Euro"
                    className="w-20 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 text-xs sm:text-sm font-medium text-neutral-400 whitespace-nowrap">
                    € / Monat
                  </span>
                </div>
              </div>
              <input
                id="gen-monthly-savings-slider"
                type="range"
                min={LIMITS.monthlySavings.min}
                max={LIMITS.monthlySavings.max}
                step={LIMITS.monthlySavings.step}
                value={monthlySavings}
                onChange={(e) => updateMonthlySavings(Number(e.target.value))}
                aria-label="Monatliche Sparrate Schieberegler"
                aria-valuetext={`${formatEuro(monthlySavings)} pro Monat`}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${monthlySavingsFillPercent}%, #0a0a0a ${monthlySavingsFillPercent}%, #0a0a0a 100%)`,
                }}
              />
              <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                <span className="absolute left-0 top-0 whitespace-nowrap">
                  25 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      2500,
                      LIMITS.monthlySavings.min,
                      LIMITS.monthlySavings.max
                    ),
                  }}
                >
                  2.500 €
                </span>
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  5.000 €
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* 3. Eigene Anlagedauer & 4. Erwartete Rendite p.a. */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* 3. Eigene Anlagedauer */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="gen-years-input"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Eigene Anlagedauer
                  </label>
                  <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                    <input
                      id="gen-years-input"
                      type="text"
                      inputMode="numeric"
                      value={yearsInput}
                      onChange={(e) => handleYearsText(e.target.value)}
                      onBlur={() => updateYears(years)}
                      aria-label="Eigene Anlagedauer in Jahren"
                      className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none"
                    />
                    <span className="ml-1.5 text-xs font-medium text-neutral-400">
                      Jahre
                    </span>
                  </div>
                </div>
                <input
                  id="gen-years-slider"
                  type="range"
                  min={LIMITS.years.min}
                  max={LIMITS.years.max}
                  step={LIMITS.years.step}
                  value={years}
                  onChange={(e) => updateYears(Number(e.target.value))}
                  aria-label="Eigene Anlagedauer Schieberegler"
                  aria-valuetext={`${years} Jahre`}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${yearsFillPercent}%, #0a0a0a ${yearsFillPercent}%, #0a0a0a 100%)`,
                  }}
                />
                <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                  <span className="absolute left-0 top-0 whitespace-nowrap">
                    5 J.
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        20,
                        LIMITS.years.min,
                        LIMITS.years.max
                      ),
                    }}
                  >
                    20 J.
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        30,
                        LIMITS.years.min,
                        LIMITS.years.max
                      ),
                    }}
                  >
                    30 J.
                  </span>
                  <span className="absolute right-0 top-0 whitespace-nowrap">
                    40 J.
                  </span>
                </div>
              </div>

              {/* 4. Erwartete Rendite p.a. */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="gen-return-input"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Erwartete Rendite p.a.
                  </label>
                  <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                    <input
                      id="gen-return-input"
                      type="text"
                      inputMode="decimal"
                      value={annualReturnInput}
                      onChange={(e) => handleAnnualReturnText(e.target.value)}
                      onBlur={() => updateAnnualReturn(annualReturn)}
                      aria-label="Erwartete Rendite pro Jahr in Prozent"
                      className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none"
                    />
                    <span className="ml-1 text-xs font-semibold text-neutral-400">
                      %
                    </span>
                  </div>
                </div>
                <input
                  id="gen-return-slider"
                  type="range"
                  min={LIMITS.annualReturn.min}
                  max={LIMITS.annualReturn.max}
                  step={LIMITS.annualReturn.step}
                  value={annualReturn}
                  onChange={(e) => updateAnnualReturn(Number(e.target.value))}
                  aria-label="Erwartete Rendite Schieberegler"
                  aria-valuetext={formatPercent(annualReturn)}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${annualReturnFillPercent}%, #0a0a0a ${annualReturnFillPercent}%, #0a0a0a 100%)`,
                  }}
                />
                <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                  <span className="absolute left-0 top-0 whitespace-nowrap">
                    1 %
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        7,
                        LIMITS.annualReturn.min,
                        LIMITS.annualReturn.max
                      ),
                    }}
                  >
                    7 %
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        15,
                        LIMITS.annualReturn.min,
                        LIMITS.annualReturn.max
                      ),
                    }}
                  >
                    15 %
                  </span>
                  <span className="absolute right-0 top-0 whitespace-nowrap">
                    20 %
                  </span>
                </div>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* 5. Zusatz-Schalter (Inflation Toggle) */}
            <div className="flex min-h-[44px] items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-4 py-3">
              <div className="min-w-0">
                <label
                  htmlFor="gen-inflation-toggle"
                  onClick={() => setIncludeInflation((prev) => !prev)}
                  className="block text-xs sm:text-sm font-medium text-[#efe7dd] cursor-pointer select-none"
                >
                  Inflation berücksichtigen (2 % p.a. Kaufkraftverlust abziehen)
                </label>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  {includeInflation
                    ? `Aktiv: Alle Ergebnisse in heutiger Kaufkraft (Realrendite ca. ${formatPercent(
                        result.effectiveAnnualRatePercent
                      )} p.a.)`
                    : 'Aus: Nominale Darstellung ohne Kaufkraftabzug.'}
                </p>
              </div>
              <button
                id="gen-inflation-toggle"
                type="button"
                role="switch"
                aria-checked={includeInflation}
                aria-label="Inflation berücksichtigen (2 % p.a. Kaufkraftverlust abziehen)"
                onClick={() => setIncludeInflation((prev) => !prev)}
                className={`relative flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 cursor-pointer ${
                  includeInflation
                    ? 'border-[#e0937a] bg-[#e0937a]/25'
                    : 'border-white/20 bg-[#111111]'
                }`}
              >
                <span
                  className={`block h-4 w-4 rounded-full transition-transform duration-300 ${
                    includeInflation
                      ? 'translate-x-5 bg-[#e0937a] shadow-[0_0_8px_rgba(224,147,122,0.8)]'
                      : 'translate-x-0 bg-neutral-500'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 3. Ergebnisbereich – Stufe 1: Dein eigenes Vermögen */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/45 bg-gradient-to-b from-[#1a1a1a] via-[#111111] to-[#0a0a0a] p-5 sm:p-7 shadow-[0_16px_50px_rgba(0,0,0,0.65)]">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#e0937a]/[0.12] blur-3xl" />

            <div className="relative z-10 space-y-5">
              {/* Kopfzeile Stufe 1 */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#e0937a]">
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span>Stufe 1 – Dein eigenes Vermögen</span>
                </div>
                <span className="inline-flex items-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
                  {includeInflation
                    ? `${years} JAHRE · REAL`
                    : `${years} JAHRE`}
                </span>
              </div>

              {/* Großes Endkapital */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Endkapital nach {years} Jahren
                </p>
                <div className="mt-1 font-serif-elegant text-3xl sm:text-5xl font-semibold tracking-tight text-[#efe7dd] tabular-nums break-words">
                  <span className="bg-gradient-to-r from-[#efe7dd] via-[#efe7dd] to-[#e0937a] bg-clip-text text-transparent">
                    {formatEuro(result.stage1Balance)}
                  </span>
                </div>
              </div>

              {/* Aufschlüsselung: Eigene Einzahlungen vs. Zinseszins-Ertrag */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#efe7dd]/50" />
                    <span>Eigene Einzahlungen</span>
                  </div>
                  <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums break-words">
                    {formatEuro(result.totalContributions)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                    {formatPercent(result.contributionShare, 0)} Anteil am
                    Endkapital
                  </p>
                </div>

                <div className="rounded-xl border border-[#e0937a]/30 bg-[#0a0a0a]/80 p-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[#e0937a]">
                    <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a]" />
                    <span>Zinseszins-Ertrag</span>
                  </div>
                  <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums break-words">
                    {formatSignedEuro(result.stage1Interest)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400 tabular-nums">
                    {result.stage1Interest >= 0
                      ? `${formatPercent(result.interestShare, 0)} reiner Rendite-Anteil`
                      : 'Kaufkraftverlust bei Rendite unter 2 %'}
                  </p>
                </div>
              </div>

              {/* Schlichter kupferfarbener Balkenvergleich */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3.5">
                <div className="flex h-3 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
                  <div
                    className="h-full bg-[#efe7dd]/45 transition-all duration-300"
                    style={{ width: `${result.contributionShare}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                    style={{ width: `${result.interestShare}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-[#efe7dd]/50" />
                    Einzahlungen ({formatPercent(result.contributionShare, 0)})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#e0937a] whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                    Zinseszins ({formatPercent(result.interestShare, 0)})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Ergebnisbereich – Stufe 2: Die nächste Generation (+30 Jahre) */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/70 bg-gradient-to-br from-[#231814] via-[#151110] to-[#0a0a0a] p-5 sm:p-7 shadow-[0_18px_55px_rgba(0,0,0,0.75),0_0_30px_rgba(224,147,122,0.14)]">
            <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#e0937a]/15 blur-3xl" />

            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Stufe 2 – Die nächste Generation</span>
                </div>
                <span className="inline-flex items-center rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd] whitespace-nowrap">
                  +30 JAHRE · 0 € EINZAHLUNG
                </span>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-neutral-300">
                Wenn dein aufgebautes Kapital nach{' '}
                <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                  {years} Jahren
                </span>{' '}
                ohne weitere eigene Einzahlungen einfach noch{' '}
                <span className="font-semibold text-[#e0937a] whitespace-nowrap">
                  30 Jahre für die nächste Generation
                </span>{' '}
                weiterarbeitet (gesamt{' '}
                <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                  {result.stage2TotalYears} Jahre
                </span>
                ):
              </p>

              <div className="rounded-xl border border-[#e0937a]/30 bg-[#0a0a0a]/80 p-4 sm:p-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Generationen-Vermögen nach {result.stage2TotalYears} Jahren
                </p>
                <div className="mt-1 font-serif-elegant text-3xl sm:text-5xl font-bold tracking-tight tabular-nums break-words">
                  <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                    {formatEuro(result.stage2Balance)}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] text-neutral-400">
                      Zusätzlicher Zinsgewinn (+30 Jahre)
                    </p>
                    <p className="mt-0.5 text-base sm:text-lg font-bold text-[#e0937a] tabular-nums break-words">
                      {formatSignedEuro(result.stage2ExtraInterest)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-neutral-400">
                      Gesamter Zinseszins ({result.stage2TotalYears} Jahre)
                    </p>
                    <p className="mt-0.5 text-base sm:text-lg font-semibold text-[#efe7dd] tabular-nums break-words">
                      {formatSignedEuro(result.stage2TotalInterest)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 5. Ergebnisbereich – Stufe 3: Die übernächste Generation (nochmal +30 Jahre) */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/85 bg-gradient-to-br from-[#291b16] via-[#171210] to-[#0a0a0a] p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.8),0_0_35px_rgba(224,147,122,0.18)]">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#e0937a]/20 blur-3xl" />

            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Stufe 3 – Die übernächste Generation</span>
                </div>
                <span className="inline-flex items-center rounded-full border border-[#e0937a]/50 bg-[#e0937a]/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd] whitespace-nowrap">
                  NOCHMAL +30 JAHRE · 0 € EINZAHLUNG
                </span>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-neutral-300">
                Wenn das Kapital nach Stufe 2 noch einmal{' '}
                <span className="font-semibold text-[#e0937a] whitespace-nowrap">
                  weitere 30 Jahre
                </span>{' '}
                ohne weitere Einzahlungen für die übernächste Generation
                weiterarbeitet (gesamt{' '}
                <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                  {result.stage3TotalYears} Jahre
                </span>
                ):
              </p>

              <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/80 p-4 sm:p-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  Generationen-Vermögen nach {result.stage3TotalYears} Jahren
                </p>
                <div className="mt-1 font-serif-elegant text-3xl sm:text-5xl font-bold tracking-tight tabular-nums break-words">
                  <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                    {formatEuro(result.stage3Balance)}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] text-neutral-400">
                      Zusätzlicher Zinsgewinn (weitere +30 Jahre)
                    </p>
                    <p className="mt-0.5 text-base sm:text-lg font-bold text-[#e0937a] tabular-nums break-words">
                      {formatSignedEuro(result.stage3ExtraInterest)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-neutral-400">
                      Gesamter Zinseszins ({result.stage3TotalYears} Jahre)
                    </p>
                    <p className="mt-0.5 text-base sm:text-lg font-semibold text-[#efe7dd] tabular-nums break-words">
                      {formatSignedEuro(result.stage3TotalInterest)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 6. Einheitlicher Generationen-Chart über alle 3 Stufen (kein horizontales Scrollen) */}
          <div className="rounded-2xl border border-white/10 bg-[#0a0a0a]/90 px-3 py-4 sm:p-5 shadow-[0_14px_45px_rgba(0,0,0,0.6)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-300">
                Generationen-Verlauf (0 bis {result.stage3TotalYears} Jahre)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#e0937a]/50 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                {formatMultiplier(result.totalMultiplier)}
              </span>
            </div>

            {/* Chart-Hauptbereich: Scharfe HTML-Y-Achse + responsive SVG-Kurve über alle 3 Stufen */}
            <div className="flex items-stretch">
              <div className="relative w-12 sm:w-16 shrink-0 pr-2 text-right text-[10px] sm:text-xs tabular-nums whitespace-nowrap select-none">
                <span className="absolute right-2 top-0 -translate-y-1/2 font-medium text-[#e0937a]">
                  {formatAxisEuro(chartMaxVal)}
                </span>
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500">
                  {formatAxisEuro(chartMaxVal / 2)}
                </span>
                <span className="absolute right-2 bottom-0 translate-y-1/2 text-neutral-500">
                  0 €
                </span>
              </div>

              <div
                className="relative min-h-[200px] sm:min-h-[230px] flex-1 select-none"
                onMouseLeave={() => setHoveredCheckpointIdx(null)}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 block h-full w-full overflow-visible"
                  role="img"
                  aria-label={`Generationen-Verlauf über ${result.stage3TotalYears} Jahre in drei Stufen bis ${formatEuro(
                    result.stage3Balance
                  )}`}
                >
                  <defs>
                    <linearGradient
                      id="genStage1Fill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#efe7dd"
                        stopOpacity="0.28"
                      />
                      <stop
                        offset="100%"
                        stopColor="#efe7dd"
                        stopOpacity="0.03"
                      />
                    </linearGradient>
                    <linearGradient
                      id="genStage2Fill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#c07a63"
                        stopOpacity="0.34"
                      />
                      <stop
                        offset="100%"
                        stopColor="#c07a63"
                        stopOpacity="0.04"
                      />
                    </linearGradient>
                    <linearGradient
                      id="genStage3Fill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#e0937a"
                        stopOpacity="0.45"
                      />
                      <stop
                        offset="100%"
                        stopColor="#e0937a"
                        stopOpacity="0.05"
                      />
                    </linearGradient>
                  </defs>

                  {/* Horizontale Hilfslinien */}
                  {[0, 50, 100].map((yPos) => (
                    <line
                      key={yPos}
                      x1={0}
                      y1={yPos}
                      x2={100}
                      y2={yPos}
                      stroke={
                        yPos === 100
                          ? 'rgba(255,255,255,0.14)'
                          : 'rgba(255,255,255,0.08)'
                      }
                      strokeWidth={1}
                      strokeDasharray={yPos === 100 ? undefined : '3 3'}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}

                  {/* Vertikale Stufen-Trennlinien (Ende Stufe 1 & Ende Stufe 2) */}
                  <line
                    x1={stage1EndXPct}
                    y1={0}
                    x2={stage1EndXPct}
                    y2={100}
                    stroke="rgba(239,231,221,0.22)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1={stage2EndXPct}
                    y1={0}
                    x2={stage2EndXPct}
                    y2={100}
                    stroke="rgba(224,147,122,0.32)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    vectorEffect="non-scaling-stroke"
                  />

                  {/* Farblich abgestufte Flächen je Generation */}
                  <path d={stage1AreaPath} fill="url(#genStage1Fill)" />
                  <path d={stage2AreaPath} fill="url(#genStage2Fill)" />
                  <path d={stage3AreaPath} fill="url(#genStage3Fill)" />

                  {/* Gestrichelte Referenzlinie für Eigene Einzahlungen */}
                  <path
                    d={contribLinePath}
                    fill="none"
                    stroke="rgba(239,231,221,0.45)"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    vectorEffect="non-scaling-stroke"
                  />

                  {/* Kurvenlinien der 3 Stufen */}
                  <path
                    d={stage1LinePath}
                    fill="none"
                    stroke="#efe7dd"
                    strokeOpacity={0.85}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={stage2LinePath}
                    fill="none"
                    stroke="#c07a63"
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={stage3LinePath}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                {/* Runde HTML-Meilensteinpunkte für Ende Stufe 1, 2 & 3 */}
                <span
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border border-[#111111] bg-[#efe7dd]"
                  style={{
                    left: `${stage1EndXPct.toFixed(2)}%`,
                    top: `${mapGenYPct(result.stage1Balance).toFixed(2)}%`,
                  }}
                />
                <span
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border border-[#efe7dd] bg-[#c07a63]"
                  style={{
                    left: `${stage2EndXPct.toFixed(2)}%`,
                    top: `${mapGenYPct(result.stage2Balance).toFixed(2)}%`,
                  }}
                />
                <span
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-[#efe7dd] bg-[#e0937a] shadow-[0_0_10px_rgba(224,147,122,0.9)]"
                  style={{
                    left: '100%',
                    top: `${mapGenYPct(result.stage3Balance).toFixed(2)}%`,
                  }}
                />

                {/* Aktiver Hover-/Tap-Indikator */}
                {activeChartPoint && (
                  <>
                    <span
                      className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 border-l border-dashed border-[#e0937a]/65"
                      style={{
                        left: `${mapGenXPct(activeChartPoint.year).toFixed(2)}%`,
                      }}
                    />
                    <span
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-3 w-3 rounded-full border-2 border-[#efe7dd] bg-[#e0937a]"
                      style={{
                        left: `${mapGenXPct(activeChartPoint.year).toFixed(2)}%`,
                        top: `${mapGenYPct(activeChartPoint.balance).toFixed(
                          2
                        )}%`,
                      }}
                    />
                  </>
                )}

                {/* Interaktive Touch-/Hover-Spalten über die gesamte Breite */}
                <div className="absolute inset-0 flex">
                  {chartCheckpoints.map((pt, idx) => (
                    <button
                      key={pt.year}
                      type="button"
                      aria-label={`Jahr ${pt.year} Vermögensstand anzeigen`}
                      onMouseEnter={() => setHoveredCheckpointIdx(idx)}
                      onClick={() =>
                        setSelectedCheckpointIdx((prev) =>
                          prev === idx ? null : idx
                        )
                      }
                      className="h-full flex-1 cursor-pointer bg-transparent border-0 p-0 focus:outline-none"
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Scharfe HTML-X-Achsen-Ankerpunkte (Start, Ende Stufe 1, Ende Stufe 2, Ende Stufe 3) */}
            <div className="relative mt-2.5 ml-12 sm:ml-16 h-4 text-[10px] sm:text-xs text-neutral-400 tabular-nums">
              <span className="absolute left-0 top-0 whitespace-nowrap">
                Start
              </span>
              {showStage1XAnchor && (
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[#efe7dd]/80"
                  style={{ left: `${stage1EndXPct.toFixed(2)}%` }}
                >
                  {result.stage1Years} J.
                </span>
              )}
              <span
                className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[#c07a63]"
                style={{ left: `${stage2EndXPct.toFixed(2)}%` }}
              >
                {result.stage2TotalYears} J.
              </span>
              <span className="absolute right-0 top-0 whitespace-nowrap font-medium text-[#e0937a]">
                {result.stage3TotalYears} J.
              </span>
            </div>

            {/* Hover-/Tap-Detailbox unterhalb des Charts (stabile Höhe, 0 px Springen) */}
            <div
              aria-live="polite"
              className="mt-3 flex min-h-[68px] sm:min-h-[54px] items-center rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-[11px] sm:text-xs"
            >
              {activeChartPoint ? (
                <div className="flex w-full flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                    <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                      Jahr {activeChartPoint.year}:{' '}
                      <span className="text-[#e0937a]">
                        {formatEuro(activeChartPoint.balance)}
                      </span>
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-medium text-[#e0937a] whitespace-nowrap">
                      {getStageLabel(activeChartPoint.stage)}
                    </span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-neutral-400 tabular-nums">
                    Einzahlungen: {formatEuro(activeChartPoint.contributions)} ·
                    Zinseszins:{' '}
                    <span className="text-[#efe7dd]">
                      {formatSignedEuro(
                        activeChartPoint.balance -
                          activeChartPoint.contributions
                      )}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="w-full text-neutral-400">
                  Tippe oder fahre über den Verlauf, um einzelne Jahre und
                  Generationen-Stufen im Detail zu sehen.
                </p>
              )}
            </div>

            {/* Dauerhaft sichtbare 4-Punkte-Farblegende (2x2 auf Mobile, einzeilig auf Desktop) */}
            <div className="mt-2.5 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-4 gap-y-2 text-[10px] sm:text-xs text-neutral-300">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#efe7dd]/45" />
                <span>Einzahlungen</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#efe7dd]" />
                <span>Stufe 1 ({result.stage1Years} J.)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#c07a63]" />
                <span>Stufe 2 (+30 J.)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#e0937a] whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                <span>Stufe 3 (+60 J.)</span>
              </span>
            </div>
          </div>

          {/* 7. Ruhiger, schlanker Einzeiler direkt unter dem Generationen-Chart */}
          <p className="rounded-r-xl border-l-2 border-[#e0937a]/75 bg-[#0a0a0a]/75 px-4 py-3.5 text-xs sm:text-sm leading-relaxed text-[#efe7dd]/90">
            „Was du heute aus Disziplin aufbaust, kann morgen für Menschen
            arbeiten, deren Namen du noch nicht kennst – aus{' '}
            <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
              {formatEuro(result.totalContributions)}
            </span>{' '}
            werden so{' '}
            <span className="font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
              {formatEuro(result.stage3Balance)}
            </span>
            .“
          </p>

          {/* Schlichter Marken-Abschluss */}
          <div className="flex flex-col items-center border-t border-white/10 pt-3.5 text-center">
            <p className="font-serif-elegant text-[11px] sm:text-xs font-medium uppercase tracking-[0.32em] text-[#efe7dd]/90">
              WERTE FÜR GENERATIONEN
            </p>
            <p className="mt-1 text-[10px] font-medium tracking-[0.22em] text-[#e0937a]/80">
              yagibasan-capital.de
            </p>
          </div>

          {/* Abschluss-Hinweis (Schritt 6 / 6) */}
          <div className="rounded-xl border border-[#e0937a]/25 bg-[#111] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e0937a]">
              Abschluss · Schritt 6 / 6
            </p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-300">
              Du kennst jetzt alle deine Kennzahlen – vom Netto bis zum
              Generationen-Hebel. Im kostenlosen 1:1 Mentoring-Audit setzen wir
              daraus deinen persönlichen Umsetzungsplan auf.
            </p>
          </div>

          {/* 8. Footer-Aktionen */}
          <div className="flex flex-col gap-3 pt-1">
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

          {/* 9. Rechtlicher Hinweis ganz unten im Modal */}
          <p className="border-t border-white/10 pt-4 text-center text-[11px] leading-relaxed text-neutral-500">
            Hinweis: Dieser Rechner dient ausschließlich der allgemeinen
            Finanzbildung und stellt keine Anlageberatung dar.
          </p>
        </div>
      </div>
      )}
    </div>
  );
};

export default GenerationenRechnerModal;
