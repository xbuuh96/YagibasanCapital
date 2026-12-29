import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  ArrowLeft,
  ArrowRight,
  LineChart,
  TrendingUp,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  ChevronDown,
  Camera,
} from 'lucide-react';

export interface EtfZinseszinsModalProps {
  /** Steuert die Sichtbarkeit des Modals */
  isOpen?: boolean;
  /** Callback zum Schließen des Modals */
  onClose?: () => void;
  /** Callback zum Wechseln ins 1:1 Mentoring-Audit */
  onOpenAudit?: () => void;
  /** Callback zum Scrollen zum kostenlosen Budgetplaner */
  onNavigateToBudget?: () => void;
  /** Optional vorbefüllte monatliche Sparrate aus Budget- oder Brutto-Netto-Rechner */
  prefilledMonthlySavings?: number | null;
  /** Zähler, damit eine erneute Übernahme desselben Betrags zuverlässig ausgelöst wird */
  prefillVersion?: number;
  /** Optionaler Hinweistext für das Übernahme-Badge */
  prefillSourceLabel?: string | null;
  /** Übergabe in den Freiheits-Rechner (Schritt 03 → 04) */
  onTransferToFreiheit?: (payload: {
    startCapital: number;
    monthlySavings: number;
  }) => void;
}

type SavingsInterval = 'monthly' | 'yearly';

interface YearlyDataPoint {
  year: number;
  totalBalance: number;
  contributions: number;
  gain: number;
}

const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';
const INFLATION_RATE = 0.02;

const RETURN_PRESETS = [
  { label: 'Konservativ', rate: 5 },
  { label: 'Welt-ETF', rate: 7 },
  { label: 'Wachstum', rate: 10 },
] as const;

const LIMITS = {
  startCapital: { min: 0, max: 100000, step: 500, defaultValue: 2000 },
  monthlySavings: { min: 25, max: 3000, step: 25, defaultValue: 300 },
  yearlySavings: { min: 300, max: 36000, step: 100, defaultValue: 3600 },
  years: { min: 5, max: 40, step: 1, defaultValue: 20 },
  annualReturn: { min: 1, max: 20, step: 0.5, defaultValue: 7 },
} as const;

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

/** Formatiert Beträge sauber im deutschen Währungsformat ohne Nachkommastellen */
const formatEuro = (value: number): string => {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
};

/** Kompakte Achsen-Beschriftung für den SVG-Chart (z. B. 150k € / 1,2 Mio. €) */
const formatAxisEuro = (value: number): string => {
  if (value >= 1_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 1,
    }).format(value / 1_000_000)} Mio.`;
  }
  if (value >= 1000) {
    return `${Math.round(value / 1000)}k €`;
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

const calculateCompoundWealth = (
  startCapital: number,
  savingsAmount: number,
  interval: SavingsInterval,
  years: number,
  annualReturnPercent: number,
  deductInflation: boolean
) => {
  const nominalRate = annualReturnPercent / 100;
  const effectiveAnnualRate = deductInflation
    ? (1 + nominalRate) / (1 + INFLATION_RATE) - 1
    : nominalRate;

  const monthlyRate = Math.pow(1 + effectiveAnnualRate, 1 / 12) - 1;
  const totalYears = Math.round(years);

  const yearlySeries: YearlyDataPoint[] = [];
  let runningBalance = startCapital;
  let runningContributions = startCapital;
  let crossoverYear: number | null = null;

  for (let y = 1; y <= totalYears; y += 1) {
    if (interval === 'monthly') {
      for (let m = 0; m < 12; m += 1) {
        runningBalance = runningBalance * (1 + monthlyRate) + savingsAmount;
      }
      runningContributions += savingsAmount * 12;
    } else {
      runningBalance = runningBalance * (1 + effectiveAnnualRate) + savingsAmount;
      runningContributions += savingsAmount;
    }

    const gain = runningBalance - runningContributions;
    if (crossoverYear === null && gain > 0 && gain >= runningContributions) {
      crossoverYear = y;
    }

    yearlySeries.push({
      year: y,
      totalBalance: runningBalance,
      contributions: runningContributions,
      gain,
    });
  }

  const endCapital = runningBalance;
  const totalContributions = runningContributions;
  const compoundGain = endCapital - totalContributions;

  const positiveGain = Math.max(0, compoundGain);
  const barDenominator =
    endCapital > 0 ? Math.max(endCapital, totalContributions) : 1;
  const contributionShare = clamp(
    (totalContributions / barDenominator) * 100,
    0,
    100
  );
  const gainShare =
    compoundGain > 0
      ? clamp((positiveGain / barDenominator) * 100, 0, 100 - contributionShare)
      : 0;

  return {
    effectiveAnnualRatePercent: effectiveAnnualRate * 100,
    endCapital,
    totalContributions,
    compoundGain,
    contributionShare,
    gainShare,
    yearlySeries,
    crossoverYear,
  };
};

export const EtfZinseszinsModal: React.FC<EtfZinseszinsModalProps> = ({
  isOpen = false,
  onClose,
  onOpenAudit,
  onNavigateToBudget,
  prefilledMonthlySavings = null,
  prefillVersion = 0,
  prefillSourceLabel = null,
  onTransferToFreiheit,
}) => {
  const [startCapital, setStartCapital] = useState<number>(
    LIMITS.startCapital.defaultValue
  );
  const [interval, setInterval] = useState<SavingsInterval>('monthly');
  const [savingsAmount, setSavingsAmount] = useState<number>(
    LIMITS.monthlySavings.defaultValue
  );
  const [years, setYears] = useState<number>(LIMITS.years.defaultValue);
  const [annualReturn, setAnnualReturn] = useState<number>(
    LIMITS.annualReturn.defaultValue
  );
  const [deductInflation, setDeductInflation] = useState<boolean>(false);
  const [wasPrefilledFromBudget, setWasPrefilledFromBudget] =
    useState<boolean>(false);

  const [startCapitalInput, setStartCapitalInput] = useState<string>(
    String(LIMITS.startCapital.defaultValue)
  );
  const [savingsInput, setSavingsInput] = useState<string>(
    String(LIMITS.monthlySavings.defaultValue)
  );
  const [yearsInput, setYearsInput] = useState<string>(
    String(LIMITS.years.defaultValue)
  );
  const [annualReturnInput, setAnnualReturnInput] = useState<string>(
    String(LIMITS.annualReturn.defaultValue)
  );

  // Interaktiver Tooltip-Zustand für das gestapelte Jahres-Balkendiagramm
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [isTableOpen, setIsTableOpen] = useState<boolean>(false);

  const [copied, setCopied] = useState<boolean>(false);
  const [headerLogoError, setHeaderLogoError] = useState<boolean>(false);
  const [isScreenshotMode, setIsScreenshotMode] = useState<boolean>(false);
  const [screenshotLogoError, setScreenshotLogoError] = useState<boolean>(false);

  const copyTimerRef = useRef<number | null>(null);
  const mouseDownOnBackdropRef = useRef<boolean>(false);

  const activeSavingsLimits =
    interval === 'monthly' ? LIMITS.monthlySavings : LIMITS.yearlySavings;

  // Übernimmt automatisch die 20-%-Sparrate aus dem 50/30/20-Budgetrechner
  useEffect(() => {
    if (prefilledMonthlySavings !== null && prefillVersion > 0) {
      const clamped = Math.round(
        clamp(
          prefilledMonthlySavings,
          LIMITS.monthlySavings.min,
          LIMITS.monthlySavings.max
        )
      );
      setInterval('monthly');
      setSavingsAmount(clamped);
      setSavingsInput(String(clamped));
      setWasPrefilledFromBudget(true);
      setSelectedYear(null);
      setHoveredYear(null);
    }
  }, [prefilledMonthlySavings, prefillVersion]);

  // Ausgewähltes Jahr im Chart begrenzen, falls Anlagedauer verkürzt wird
  useEffect(() => {
    if (selectedYear !== null && selectedYear > years) {
      setSelectedYear(null);
    }
    if (hoveredYear !== null && hoveredYear > years) {
      setHoveredYear(null);
    }
  }, [years, selectedYear, hoveredYear]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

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
      calculateCompoundWealth(
        startCapital,
        savingsAmount,
        interval,
        years,
        annualReturn,
        deductInflation
      ),
    [startCapital, savingsAmount, interval, years, annualReturn, deductInflation]
  );

  const maxChartValue = useMemo(() => {
    let maxVal = 1;
    for (const point of result.yearlySeries) {
      const stackedMax = Math.max(point.totalBalance, point.contributions);
      if (stackedMax > maxVal) maxVal = stackedMax;
    }
    return maxVal;
  }, [result.yearlySeries]);

  const activeTooltipYear = hoveredYear ?? selectedYear;
  const activePoint = useMemo(() => {
    if (activeTooltipYear === null) return null;
    return (
      result.yearlySeries.find((p) => p.year === activeTooltipYear) ?? null
    );
  }, [activeTooltipYear, result.yearlySeries]);

  const startCapitalFillPercent =
    ((startCapital - LIMITS.startCapital.min) /
      (LIMITS.startCapital.max - LIMITS.startCapital.min)) *
    100;
  const savingsFillPercent =
    ((savingsAmount - activeSavingsLimits.min) /
      (activeSavingsLimits.max - activeSavingsLimits.min)) *
    100;
  const yearsFillPercent =
    ((years - LIMITS.years.min) / (LIMITS.years.max - LIMITS.years.min)) * 100;
  const annualReturnFillPercent =
    ((annualReturn - LIMITS.annualReturn.min) /
      (LIMITS.annualReturn.max - LIMITS.annualReturn.min)) *
    100;

  if (!isOpen) {
    return null;
  }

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
    setStartCapitalInput(String(LIMITS.startCapital.defaultValue));
    setInterval('monthly');
    setSavingsAmount(LIMITS.monthlySavings.defaultValue);
    setSavingsInput(String(LIMITS.monthlySavings.defaultValue));
    setYears(LIMITS.years.defaultValue);
    setYearsInput(String(LIMITS.years.defaultValue));
    setAnnualReturn(LIMITS.annualReturn.defaultValue);
    setAnnualReturnInput(String(LIMITS.annualReturn.defaultValue));
    setDeductInflation(false);
    setWasPrefilledFromBudget(false);
    setHoveredYear(null);
    setSelectedYear(null);
    setIsTableOpen(false);
  };

  const handleIntervalSwitch = (nextInterval: SavingsInterval) => {
    if (nextInterval === interval) return;
    setInterval(nextInterval);
    setWasPrefilledFromBudget(false);

    if (nextInterval === 'yearly') {
      const converted = Math.round(
        clamp(
          savingsAmount * 12,
          LIMITS.yearlySavings.min,
          LIMITS.yearlySavings.max
        )
      );
      setSavingsAmount(converted);
      setSavingsInput(String(converted));
    } else {
      const converted = Math.round(
        clamp(
          savingsAmount / 12,
          LIMITS.monthlySavings.min,
          LIMITS.monthlySavings.max
        )
      );
      setSavingsAmount(converted);
      setSavingsInput(String(converted));
    }
  };

  const updateStartCapital = (val: number) => {
    const clamped = Math.round(
      clamp(val, LIMITS.startCapital.min, LIMITS.startCapital.max)
    );
    setStartCapital(clamped);
    setStartCapitalInput(String(clamped));
  };

  const updateSavingsAmount = (val: number) => {
    const clamped = Math.round(
      clamp(val, activeSavingsLimits.min, activeSavingsLimits.max)
    );
    setSavingsAmount(clamped);
    setSavingsInput(String(clamped));
    setWasPrefilledFromBudget(false);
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
    setAnnualReturnInput(String(clamped));
  };

  const handleStartCapitalText = (raw: string) => {
    setStartCapitalInput(raw);
    const parsed = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && !Number.isNaN(parsed)) {
      setStartCapital(
        Math.round(clamp(parsed, LIMITS.startCapital.min, LIMITS.startCapital.max))
      );
    }
  };

  const handleSavingsText = (raw: string) => {
    setSavingsInput(raw);
    setWasPrefilledFromBudget(false);
    const parsed = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && !Number.isNaN(parsed)) {
      setSavingsAmount(
        Math.round(clamp(parsed, activeSavingsLimits.min, activeSavingsLimits.max))
      );
    }
  };

  const handleYearsText = (raw: string) => {
    setYearsInput(raw);
    const parsed = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && !Number.isNaN(parsed)) {
      setYears(Math.round(clamp(parsed, LIMITS.years.min, LIMITS.years.max)));
    }
  };

  const handleAnnualReturnText = (raw: string) => {
    setAnnualReturnInput(raw);
    const parsed = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && !Number.isNaN(parsed)) {
      setAnnualReturn(
        Math.round(
          clamp(parsed, LIMITS.annualReturn.min, LIMITS.annualReturn.max) * 10
        ) / 10
      );
    }
  };

  const handleCopyResult = async () => {
    const intervalUnit = interval === 'monthly' ? 'Monat' : 'Jahr';
    const inflationNote = deductInflation
      ? 'inflationsbereinigt (2 % Inflation abgezogen)'
      : 'nominal (ohne Inflationsabzug)';
    const crossoverNote =
      result.crossoverYear !== null
        ? `Crossover (Zinseszins > Einzahlungen): ab Jahr ${result.crossoverYear}`
        : null;

    const lines = [
      `Yagibasan Zinseszins-Rechner (${inflationNote}):`,
      `Eingaben: ${formatEuro(startCapital)} Startkapital, ${formatEuro(
        savingsAmount
      )}/${intervalUnit} Sparrate, ${years} Jahre, ${formatPercent(
        annualReturn
      )} Rendite p.a.`,
      `Endkapital nach ${years} Jahren: ${formatEuro(result.endCapital)}`,
      `Eigene Einzahlungen: ${formatEuro(
        result.totalContributions
      )} (${formatPercent(result.contributionShare, 0)}) · Zinseszins-Gewinn: ${formatSignedEuro(
        result.compoundGain
      )} (${formatPercent(result.gainShare, 0)})`,
      ...(crossoverNote ? [crossoverNote] : []),
      `Werte für Generationen · yagibasan-capital.de`,
    ];

    const shareText = lines.join('\n');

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

  // SVG-Geometrie für das gestapelte Jahres-Balkendiagramm (Achsen als scharfe HTML-Overlays)
  const chartSvgWidth = 520;
  const chartSvgHeight = 168;
  const padLeft = 4;
  const padRight = 4;
  const padTop = 14;
  const padBottom = 2;
  const plotWidth = chartSvgWidth - padLeft - padRight;
  const plotHeight = chartSvgHeight - padTop - padBottom;
  const slotWidth = plotWidth / Math.max(1, result.yearlySeries.length);
  const barWidth = Math.max(3.5, Math.min(20, slotWidth * 0.68));
  const midChartYear = Math.max(2, Math.round(years / 2));
  const xLabelStep =
    years <= 10 ? 1 : years <= 20 ? 5 : years <= 30 ? 5 : 10;

  const isDefaultState =
    startCapital === LIMITS.startCapital.defaultValue &&
    interval === 'monthly' &&
    savingsAmount === LIMITS.monthlySavings.defaultValue &&
    years === LIMITS.years.defaultValue &&
    annualReturn === LIMITS.annualReturn.defaultValue &&
    !deductInflation &&
    !isTableOpen;

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center overflow-y-auto bg-[#0a0a0a]/[0.92] p-0 sm:p-6 backdrop-blur-md font-['Montserrat',sans-serif] text-[#efe7dd]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="etf-rechner-title"
    >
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

        .yagibasan-table-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(224, 147, 122, 0.35) #0d0d0d;
        }

        .yagibasan-table-scroll::-webkit-scrollbar {
          width: 5px;
          height: 0px;
        }

        .yagibasan-table-scroll::-webkit-scrollbar-track {
          background: #0d0d0d;
        }

        .yagibasan-table-scroll::-webkit-scrollbar-thumb {
          background: rgba(224, 147, 122, 0.35);
          border-radius: 9999px;
        }

        .yagibasan-table-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(224, 147, 122, 0.6);
        }
      `}</style>

      {/* Mobile: Fullscreen/Scroll-Sheet; Desktop: Zentriertes Dark-Luxury-Modal (max-w-2xl) */}
      {/* Screenshot-Modus: Kompakte Ergebnis-Karte für Smartphone-Screenshots */}
      {isScreenshotMode ? (() => {
        const scW = 320;
        const scH = 84;
        const scPadX = 6;
        const scPadTop = 18;
        const scPadBottom = 6;
        const scPlotW = scW - scPadX * 2;
        const scPlotH = scH - scPadTop - scPadBottom;
        const scPts = [
          {
            year: 0,
            totalBalance: startCapital,
            contributions: startCapital,
          },
          ...result.yearlySeries.map((p) => ({
            year: p.year,
            totalBalance: Math.max(0, p.totalBalance),
            contributions: Math.max(0, p.contributions),
          })),
        ];
        const scMaxVal = Math.max(
          1,
          ...scPts.map((p) => Math.max(p.totalBalance, p.contributions))
        );
        const scMaxYear = Math.max(1, years);
        const toX = (yr: number) => scPadX + (yr / scMaxYear) * scPlotW;
        const toY = (val: number) =>
          scPadTop + scPlotH - (Math.max(0, val) / scMaxVal) * scPlotH;
        const balancePath = scPts
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(
                p.totalBalance
              ).toFixed(1)}`
          )
          .join(' ');
        const contribPath = scPts
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(
                p.contributions
              ).toFixed(1)}`
          )
          .join(' ');
        const areaPath = `${balancePath} L ${toX(scMaxYear).toFixed(1)} ${(
          scPadTop + scPlotH
        ).toFixed(1)} L ${toX(0).toFixed(1)} ${(scPadTop + scPlotH).toFixed(
          1
        )} Z`;
        const crossPt =
          result.crossoverYear !== null
            ? scPts.find((p) => p.year === result.crossoverYear) ?? null
            : null;
        const crossPctX = crossPt ? (toX(crossPt.year) / scW) * 100 : 0;
        const crossPctY = crossPt ? (toY(crossPt.totalBalance) / scH) * 100 : 0;
        const crossBadgeLeft = Math.min(84, Math.max(16, crossPctX));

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
              <div className="relative z-10 flex flex-col space-y-3.5">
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
                      Zinseszins-Rechner
                    </span>
                    <span className="inline-flex items-center rounded-full border border-white/15 bg-[#0a0a0a]/80 px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/80 whitespace-nowrap">
                      {deductInflation ? 'Real · 2 % Inflation' : 'Nominal'}
                    </span>
                  </div>
                </div>

                {/* Großes Endkapital */}
                <div className="text-center">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                    Endkapital nach {years} Jahren
                  </p>
                  <p className="mt-0.5 font-serif-elegant text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                    <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                      {formatEuro(result.endCapital)}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-400 tabular-nums">
                    {formatEuro(startCapital)} Start · {formatEuro(savingsAmount)} /{' '}
                    {interval === 'monthly' ? 'Mt.' : 'Jahr'} ·{' '}
                    {formatPercent(annualReturn)} p.a.
                  </p>
                </div>

                {/* 2er-Aufteilung + kompakter zweifarbiger Balken */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[10px] text-neutral-400">
                        <span className="h-2 w-2 rounded-full bg-[#efe7dd]/60" />
                        <span>Einzahlungen</span>
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-[#efe7dd] tabular-nums">
                        {formatEuro(result.totalContributions)}
                      </p>
                      <p className="text-[10px] text-neutral-500 tabular-nums">
                        {formatPercent(result.contributionShare, 0)} Anteil
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/80 px-3 py-2">
                      <div className="flex items-center gap-1.5 text-[10px] text-[#e0937a]">
                        <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a]" />
                        <span>Zinseszins</span>
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-[#e0937a] tabular-nums">
                        {formatSignedEuro(result.compoundGain)}
                      </p>
                      <p className="text-[10px] text-neutral-400 tabular-nums">
                        {result.compoundGain >= 0
                          ? `${formatPercent(result.gainShare, 0)} Anteil`
                          : 'Kaufkraftverlust'}
                      </p>
                    </div>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
                    <div
                      className="h-full bg-[#efe7dd]/55"
                      style={{ width: `${result.contributionShare}%` }}
                    />
                    <div
                      className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a]"
                      style={{ width: `${result.gainShare}%` }}
                    />
                  </div>
                </div>

                {/* Kompakte Wachstumskurve mit Crossover-Marker */}
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                      Dein Wachstum
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                      {result.crossoverYear !== null ? (
                        <>
                          <Sparkles className="h-2.5 w-2.5 shrink-0" />
                          <span>Crossover J. {result.crossoverYear}</span>
                        </>
                      ) : (
                        <span>{years} Jahre</span>
                      )}
                    </span>
                  </div>

                  <div className="relative h-[84px] w-full">
                    <svg
                      viewBox={`0 0 ${scW} ${scH}`}
                      preserveAspectRatio="none"
                      className="block h-full w-full overflow-visible"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id="etfScArea"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#e0937a" stopOpacity="0.32" />
                          <stop offset="100%" stopColor="#e0937a" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      <path d={areaPath} fill="url(#etfScArea)" />
                      <path
                        d={contribPath}
                        fill="none"
                        stroke="rgba(239,231,221,0.45)"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                      <path
                        d={balancePath}
                        fill="none"
                        stroke="#e0937a"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                      {crossPt && (
                        <line
                          x1={toX(crossPt.year)}
                          y1={toY(crossPt.totalBalance)}
                          x2={toX(crossPt.year)}
                          y2={scPadTop + scPlotH}
                          stroke="rgba(224,147,122,0.55)"
                          strokeWidth="1.2"
                          strokeDasharray="2 2"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </svg>

                    {crossPt && (
                      <>
                        <span
                          aria-hidden="true"
                          style={{
                            left: `${crossPctX}%`,
                            top: `${crossPctY}%`,
                          }}
                          className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#efe7dd] bg-[#e0937a] shadow-[0_0_10px_rgba(224,147,122,0.9)]"
                        />
                        <span
                          style={{
                            left: `${crossBadgeLeft}%`,
                            top: `${Math.max(4, crossPctY - 26)}%`,
                          }}
                          className="pointer-events-none absolute -translate-x-1/2 rounded-full border border-[#e0937a]/55 bg-[#141414]/95 px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-[#f3c1ae] tabular-nums whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
                        >
                          Jahr {crossPt.year}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* 1-Zeilen-Klartext-Fazit */}
                <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/65 px-3.5 py-2 text-center text-[11px] leading-snug text-neutral-300 text-balance">
                  {result.crossoverYear !== null ? (
                    <>
                      Ab Jahr{' '}
                      <strong className="font-semibold text-[#e0937a] tabular-nums">
                        {result.crossoverYear}
                      </strong>{' '}
                      arbeitet dein Zinseszins stärker als deine eigenen
                      Einzahlungen.
                    </>
                  ) : (
                    <>
                      In{' '}
                      <strong className="font-semibold text-[#efe7dd] tabular-nums">
                        {years} Jahren
                      </strong>{' '}
                      wachsen deine{' '}
                      <strong className="font-semibold text-[#efe7dd] tabular-nums">
                        {formatEuro(result.totalContributions)}
                      </strong>{' '}
                      Einsatz um{' '}
                      <strong className="font-semibold text-[#e0937a] tabular-nums">
                        {formatSignedEuro(result.compoundGain)}
                      </strong>{' '}
                      Zinseszins.
                    </>
                  )}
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
              aria-label="Zinseszins-Rechner schließen"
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
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold tracking-[0.14em] text-[#e0937a]">
              <LineChart className="h-3 w-3" />
              <span>Zinseszins-Rechner</span>
            </span>
            <span className="text-[11px] font-medium text-[#e0937a]/80 tabular-nums whitespace-nowrap">
              Schritt 3 / 6
            </span>
          </div>

          <div className="mt-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0 flex-1 sm:pr-2">
              <h2
                id="etf-rechner-title"
                className="font-serif-elegant text-2xl sm:text-3xl font-semibold tracking-tight text-[#efe7dd]"
              >
                Zinseszins-Rechner
              </h2>
              <p className="mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-neutral-400">
                Sieh auf einen Blick, wie aus deiner Sparrate über die Jahre echtes
                Kapital durch den Zinseszinseffekt wächst.
              </p>
            </div>

            {/* Dezenter „Zurücksetzen“-Button im Header (auf Mobile sauber unter dem Titelblock) */}
            <button
              type="button"
              onClick={handleReset}
              disabled={isDefaultState}
              aria-label="Zinseszins-Rechner zurücksetzen"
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
            {/* Eingabe-Kopfzeile: Intervall-Toggle (Monatlich / Jährlich) */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3.5">
              <div
                role="group"
                aria-label="Sparintervall wählen"
                className="inline-flex items-center rounded-full border border-white/10 bg-[#0a0a0a] p-1"
              >
                <button
                  type="button"
                  onClick={() => handleIntervalSwitch('monthly')}
                  aria-pressed={interval === 'monthly'}
                  className={`min-h-[44px] sm:min-h-[30px] rounded-full px-3.5 py-1.5 sm:py-1 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    interval === 'monthly'
                      ? 'bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#0a0a0a] shadow-[0_2px_10px_rgba(224,147,122,0.3)]'
                      : 'text-neutral-400 hover:text-[#efe7dd]'
                  }`}
                >
                  Monatlich
                </button>
                <button
                  type="button"
                  onClick={() => handleIntervalSwitch('yearly')}
                  aria-pressed={interval === 'yearly'}
                  className={`min-h-[44px] sm:min-h-[30px] rounded-full px-3.5 py-1.5 sm:py-1 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    interval === 'yearly'
                      ? 'bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#0a0a0a] shadow-[0_2px_10px_rgba(224,147,122,0.3)]'
                      : 'text-neutral-400 hover:text-[#efe7dd]'
                  }`}
                >
                  Jährlich
                </button>
              </div>
            </div>

            {/* Startkapital */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="etf-start-capital-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Startkapital
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-3 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="etf-start-capital-input"
                    type="number"
                    min={LIMITS.startCapital.min}
                    max={LIMITS.startCapital.max}
                    step={LIMITS.startCapital.step}
                    value={startCapitalInput}
                    onChange={(e) => handleStartCapitalText(e.target.value)}
                    onBlur={() => updateStartCapital(startCapital)}
                    aria-label="Startkapital in Euro"
                    className="w-24 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="ml-1.5 text-xs sm:text-sm font-semibold text-neutral-400">
                    €
                  </span>
                </div>
              </div>
              <input
                id="etf-start-capital-slider"
                type="range"
                min={LIMITS.startCapital.min}
                max={LIMITS.startCapital.max}
                step={LIMITS.startCapital.step}
                value={startCapital}
                onChange={(e) => updateStartCapital(Number(e.target.value))}
                aria-label="Startkapital Schieberegler"
                aria-valuetext={formatEuro(startCapital)}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${startCapitalFillPercent}%, #0a0a0a ${startCapitalFillPercent}%, #0a0a0a 100%)`,
                }}
              />
              <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                <span className="absolute left-0 top-0 whitespace-nowrap">0 €</span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      25000,
                      LIMITS.startCapital.min,
                      LIMITS.startCapital.max
                    ),
                  }}
                >
                  25.000 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      50000,
                      LIMITS.startCapital.min,
                      LIMITS.startCapital.max
                    ),
                  }}
                >
                  50.000 €
                </span>
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  100.000 €
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Sparrate (Monatlich oder Jährlich) */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="etf-monthly-savings-input"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    {interval === 'monthly'
                      ? 'Monatliche Sparrate'
                      : 'Jährliche Sparrate'}
                  </label>
                  {wasPrefilledFromBudget && interval === 'monthly' && (
                    <span className="inline-flex items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap">
                      {prefillSourceLabel || 'Aus Budget-Rechner übernommen'}
                    </span>
                  )}
                </div>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-3 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="etf-monthly-savings-input"
                    type="number"
                    min={activeSavingsLimits.min}
                    max={activeSavingsLimits.max}
                    step={activeSavingsLimits.step}
                    value={savingsInput}
                    onChange={(e) => handleSavingsText(e.target.value)}
                    onBlur={() => updateSavingsAmount(savingsAmount)}
                    aria-label={
                      interval === 'monthly'
                        ? 'Monatliche Sparrate in Euro'
                        : 'Jährliche Sparrate in Euro'
                    }
                    className="w-20 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="ml-1.5 text-xs sm:text-sm font-medium text-neutral-400">
                    {interval === 'monthly' ? '€ / Monat' : '€ / Jahr'}
                  </span>
                </div>
              </div>
              <input
                id="etf-monthly-savings-slider"
                type="range"
                min={activeSavingsLimits.min}
                max={activeSavingsLimits.max}
                step={activeSavingsLimits.step}
                value={savingsAmount}
                onChange={(e) => updateSavingsAmount(Number(e.target.value))}
                aria-label="Sparrate Schieberegler"
                aria-valuetext={`${formatEuro(savingsAmount)} pro ${
                  interval === 'monthly' ? 'Monat' : 'Jahr'
                }`}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${savingsFillPercent}%, #0a0a0a ${savingsFillPercent}%, #0a0a0a 100%)`,
                }}
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-neutral-500">
                {interval === 'monthly' ? (
                  <>
                    <span>25 €</span>
                    <span>1.500 €</span>
                    <span>3.000 €</span>
                  </>
                ) : (
                  <>
                    <span>300 €</span>
                    <span>18.000 €</span>
                    <span>36.000 €</span>
                  </>
                )}
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Anlagedauer */}
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="etf-years-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Anlagedauer
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="etf-years-input"
                    type="number"
                    min={LIMITS.years.min}
                    max={LIMITS.years.max}
                    step={LIMITS.years.step}
                    value={yearsInput}
                    onChange={(e) => handleYearsText(e.target.value)}
                    onBlur={() => updateYears(years)}
                    aria-label="Anlagedauer in Jahren"
                    className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="ml-1.5 text-xs font-medium text-neutral-400">
                    Jahre
                  </span>
                </div>
              </div>
              <input
                id="etf-years-slider"
                type="range"
                min={LIMITS.years.min}
                max={LIMITS.years.max}
                step={LIMITS.years.step}
                value={years}
                onChange={(e) => updateYears(Number(e.target.value))}
                aria-label="Anlagedauer Schieberegler"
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
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  40 J.
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Erwartete Rendite p.a. inkl. Rendite-Profil-Presets */}
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="etf-return-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Erwartete Rendite p.a.
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="etf-return-input"
                    type="number"
                    min={LIMITS.annualReturn.min}
                    max={LIMITS.annualReturn.max}
                    step={LIMITS.annualReturn.step}
                    value={annualReturnInput}
                    onChange={(e) => handleAnnualReturnText(e.target.value)}
                    onBlur={() => updateAnnualReturn(annualReturn)}
                    aria-label="Erwartete Rendite pro Jahr in Prozent"
                    className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="ml-1 text-xs font-semibold text-neutral-400">
                    %
                  </span>
                </div>
              </div>

              {/* Kompakte Rendite-Profil-Presets */}
              <div
                role="group"
                aria-label="Rendite-Profil-Presets"
                className="mb-3 flex flex-wrap items-center gap-1.5 sm:gap-2"
              >
                {RETURN_PRESETS.map((preset) => {
                  const isActive = Math.abs(annualReturn - preset.rate) < 0.001;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => updateAnnualReturn(preset.rate)}
                      aria-pressed={isActive}
                      className={`inline-flex min-h-[44px] sm:min-h-[30px] items-center justify-center rounded-full border px-3 py-1.5 sm:py-1 text-[11px] sm:text-xs font-medium whitespace-nowrap tabular-nums transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd] shadow-[0_0_12px_rgba(224,147,122,0.18)]'
                          : 'border-white/10 bg-[#0a0a0a]/80 text-neutral-400 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span>{preset.label}</span>
                      <span className="mx-1.5 text-neutral-500">·</span>
                      <span
                        className={
                          isActive
                            ? 'font-semibold text-[#e0937a]'
                            : 'text-neutral-300'
                        }
                      >
                        {preset.rate} %
                      </span>
                    </button>
                  );
                })}
              </div>

              <input
                id="etf-return-slider"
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
              <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
                Modellannahmen ohne Steuer- oder TER-Abzug.
              </p>
            </div>
          </div>

          {/* 3. Ergebnisbereich */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/50 bg-gradient-to-b from-[#1a1a1a] via-[#111111] to-[#0a0a0a] p-5 sm:p-7 shadow-[0_16px_50px_rgba(0,0,0,0.65)]">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#e0937a]/[0.12] blur-3xl" />

            <div className="relative z-10 space-y-5">
              {/* Kopfzeile Ergebnis + Dezenter 2-%-Inflationsschalter */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#e0937a]">
                  <TrendingUp className="h-4 w-4" />
                  <span>Dein Endkapital nach {years} Jahren</span>
                </div>

                <div className="flex min-h-[44px] sm:min-h-0 items-center gap-2.5">
                  <label
                    htmlFor="etf-inflation-toggle"
                    onClick={() => setDeductInflation((prev) => !prev)}
                    className="text-xs font-medium text-neutral-300 cursor-pointer select-none"
                  >
                    2 % Inflation abziehen
                  </label>
                  <button
                    id="etf-inflation-toggle"
                    type="button"
                    role="switch"
                    aria-checked={deductInflation}
                    aria-label="2 % Inflation abziehen"
                    onClick={() => setDeductInflation((prev) => !prev)}
                    className={`relative flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 cursor-pointer ${
                      deductInflation
                        ? 'border-[#e0937a] bg-[#e0937a]/25'
                        : 'border-white/20 bg-[#111111]'
                    }`}
                  >
                    <span
                      className={`block h-4 w-4 rounded-full transition-transform duration-300 ${
                        deductInflation
                          ? 'translate-x-5 bg-[#e0937a] shadow-[0_0_8px_rgba(224,147,122,0.8)]'
                          : 'translate-x-0 bg-neutral-500'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Großes Endkapital in Kupfer */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                  {deductInflation
                    ? `Reale Kaufkraft (effektiv ca. ${formatPercent(
                        result.effectiveAnnualRatePercent
                      )} p.a.)`
                    : `Endkapital (bei ${formatPercent(annualReturn)} p.a.)`}
                </p>
                <div className="mt-1 font-serif-elegant text-4xl sm:text-5xl font-bold tracking-tight tabular-nums break-words">
                  <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                    {formatEuro(result.endCapital)}
                  </span>
                </div>
              </div>

              {/* Aufteilung: Eigene Einzahlungen vs. Zinseszins-Gewinn */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#efe7dd]/60" />
                    <span>Eigene Einzahlungen</span>
                  </div>
                  <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums break-words">
                    {formatEuro(result.totalContributions)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                    {formatPercent(result.contributionShare, 0)} Anteil am Endkapital
                  </p>
                </div>

                <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/80 p-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[#e0937a]">
                    <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a]" />
                    <span>Zinseszins-Gewinn</span>
                  </div>
                  <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums break-words">
                    {formatSignedEuro(result.compoundGain)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400 tabular-nums">
                    {result.compoundGain >= 0
                      ? `${formatPercent(result.gainShare, 0)} reiner Zinseszins-Anteil`
                      : 'Kaufkraftverlust bei Rendite unter 2 %'}
                  </p>
                </div>
              </div>

              {/* Zweifarbiger Balken in Creme und Kupfer */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3.5">
                <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
                  <div
                    className="h-full bg-[#efe7dd]/55 transition-all duration-300"
                    style={{ width: `${result.contributionShare}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                    style={{ width: `${result.gainShare}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#efe7dd]/60" />
                    Eigene Einzahlungen ({formatPercent(result.contributionShare, 0)})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                    <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                    Zinseszins-Gewinn ({formatPercent(result.gainShare, 0)})
                  </span>
                </div>
              </div>

              {/* 1-Zeilen-Zusammenfassung */}
              <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/60 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-300">
                Bei{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {formatEuro(savingsAmount)} /{' '}
                  {interval === 'monthly' ? 'Monat' : 'Jahr'}
                </span>{' '}
                über{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {years} Jahre
                </span>{' '}
                bei{' '}
                <span className="font-semibold text-[#e0937a] tabular-nums">
                  {formatPercent(annualReturn)} p.a.
                </span>
                {deductInflation
                  ? ' – inkl. 2 % Inflation real gerechnet.'
                  : ' – nominal ohne Inflationsabzug gerechnet.'}
              </p>

              {/* Gestapelter Jahres-Chart (Einzahlungen vs. Zinseszins-Gewinn) */}
              <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/85 p-3.5 sm:p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-300">
                    Jahresverlauf (Jahr 1 bis {years})
                  </span>
                  {result.crossoverYear !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      <span>
                        Crossover ab Jahr {result.crossoverYear}
                      </span>
                    </span>
                  )}
                </div>

                {/* Responsive SVG-Balkendiagramm mit scharfen HTML-Achsen-Overlays (ohne horizontales Scrollen) */}
                <div className="flex w-full items-stretch gap-2">
                  {/* HTML Y-Achse (auf 360px Smartphones gestochen scharf) */}
                  <div
                    aria-hidden="true"
                    className="flex w-[44px] sm:w-[52px] shrink-0 flex-col justify-between pb-[22px] pt-[6px] text-right text-[10px] sm:text-[11px] font-medium leading-none text-neutral-400 tabular-nums whitespace-nowrap"
                  >
                    <span>{formatAxisEuro(maxChartValue)}</span>
                    <span>{formatAxisEuro(maxChartValue * 0.5)}</span>
                    <span>0 €</span>
                  </div>

                  {/* SVG-Plot + HTML X-Achse */}
                  <div className="min-w-0 flex-1">
                    <svg
                      viewBox={`0 0 ${chartSvgWidth} ${chartSvgHeight}`}
                      className="block h-[160px] sm:h-[180px] w-full select-none"
                      preserveAspectRatio="none"
                      role="img"
                      aria-label={`Gestapeltes Jahres-Balkendiagramm über ${years} Jahre: Eigene Einzahlungen und Zinseszins-Gewinn`}
                      onMouseLeave={() => setHoveredYear(null)}
                    >
                      <defs>
                        <linearGradient
                          id="etfBarCopper"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#e0937a" />
                          <stop offset="100%" stopColor="#c07a63" />
                        </linearGradient>
                      </defs>

                      {/* Dezente horizontale Hilfslinien */}
                      {[0, 0.5, 1].map((fraction) => {
                        const yPos = padTop + plotHeight * (1 - fraction);
                        return (
                          <line
                            key={fraction}
                            x1={padLeft}
                            y1={yPos}
                            x2={chartSvgWidth - padRight}
                            y2={yPos}
                            stroke="rgba(255,255,255,0.08)"
                            strokeDasharray={fraction === 0 ? undefined : '3 3'}
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })}

                      {/* Gestapelte Balken pro Jahr */}
                      {result.yearlySeries.map((point, index) => {
                        const centerX = padLeft + (index + 0.5) * slotWidth;
                        const barX = centerX - barWidth / 2;
                        const baselineY = padTop + plotHeight;

                        const positiveGain = Math.max(0, point.gain);
                        const displayedContrib =
                          point.gain < 0
                            ? Math.max(0, point.totalBalance)
                            : point.contributions;

                        const contribHeight = Math.max(
                          0,
                          (displayedContrib / maxChartValue) * plotHeight
                        );
                        const gainHeight = Math.max(
                          0,
                          (positiveGain / maxChartValue) * plotHeight
                        );

                        const contribY = baselineY - contribHeight;
                        const gainY = contribY - gainHeight;

                        const isActive = activeTooltipYear === point.year;
                        const isCrossover = result.crossoverYear === point.year;

                        return (
                          <g
                            key={point.year}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredYear(point.year)}
                            onClick={() =>
                              setSelectedYear((prev) =>
                                prev === point.year ? null : point.year
                              )
                            }
                          >
                            {/* Spalten-Hitbox exakt im Balkenbereich für ruhiges Hover & Tap */}
                            <rect
                              x={padLeft + index * slotWidth}
                              y={padTop}
                              width={slotWidth}
                              height={plotHeight}
                              fill={
                                isActive
                                  ? 'rgba(224,147,122,0.08)'
                                  : 'transparent'
                              }
                            />

                            {/* Einzahlungen (Creme / gedecktes Grau) */}
                            {contribHeight > 0 && (
                              <rect
                                x={barX}
                                y={contribY}
                                width={barWidth}
                                height={contribHeight}
                                rx={gainHeight <= 0 ? 2 : 0}
                                fill={
                                  isActive
                                    ? 'rgba(239,231,221,0.78)'
                                    : 'rgba(239,231,221,0.45)'
                                }
                              />
                            )}

                            {/* Zinseszins-Gewinn (Kupfer) */}
                            {gainHeight > 0 && (
                              <rect
                                x={barX}
                                y={gainY}
                                width={barWidth}
                                height={gainHeight}
                                rx={2}
                                fill={
                                  isActive ? '#e8a58f' : 'url(#etfBarCopper)'
                                }
                              />
                            )}

                            {/* Dezenter Crossover-Punkt über dem Crossover-Jahr */}
                            {isCrossover && (
                              <circle
                                cx={centerX}
                                cy={Math.max(padTop - 5, gainY - 6)}
                                r={3.5}
                                fill="#efe7dd"
                                stroke="#e0937a"
                                strokeWidth={1.5}
                                vectorEffect="non-scaling-stroke"
                              />
                            )}
                          </g>
                        );
                      })}
                    </svg>

                    {/* Scharfe HTML X-Achse: Mobil Ankerpunkte (1J, Mitte, Ende), Desktop alle Schritte */}
                    <div
                      aria-hidden="true"
                      className="relative mt-1.5 h-[16px] w-full text-[10px] sm:text-[11px] font-medium leading-none text-neutral-400 tabular-nums"
                    >
                      {result.yearlySeries.map((point, index) => {
                        const isAnchorLabel =
                          point.year === 1 ||
                          point.year === midChartYear ||
                          point.year === years;
                        const showLabel =
                          isAnchorLabel || point.year % xLabelStep === 0;
                        if (!showLabel) return null;
                        const pct =
                          ((padLeft + (index + 0.5) * slotWidth) /
                            chartSvgWidth) *
                          100;
                        const isActive = activeTooltipYear === point.year;
                        const posClass =
                          point.year === 1
                            ? 'translate-x-0'
                            : point.year === years
                            ? '-translate-x-full'
                            : '-translate-x-1/2';
                        return (
                          <span
                            key={point.year}
                            style={{
                              left:
                                point.year === 1
                                  ? '0%'
                                  : point.year === years
                                  ? '100%'
                                  : `${pct}%`,
                            }}
                            className={`absolute top-0 whitespace-nowrap ${posClass} ${
                              isAnchorLabel ? 'inline' : 'hidden sm:inline'
                            } ${isActive ? 'font-semibold text-[#efe7dd]' : ''}`}
                          >
                            {point.year}J
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Hover/Tap-Tooltip unterhalb des Charts (stabile Höhe, kein Layout-Springen) */}
                <div
                  aria-live="polite"
                  className="mt-2.5 flex min-h-[72px] sm:min-h-[54px] items-center rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-[11px] sm:text-xs"
                >
                  {activePoint ? (
                    <div className="flex w-full flex-col gap-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="font-semibold text-[#efe7dd] tabular-nums">
                          Jahr {activePoint.year}:{' '}
                          <span className="text-[#e0937a]">
                            {formatEuro(activePoint.totalBalance)}
                          </span>
                        </span>
                        <span className="text-neutral-400 tabular-nums">
                          Einzahlungen {formatEuro(activePoint.contributions)} ·
                          Zinseszins{' '}
                          <span className="text-[#e0937a]">
                            {formatSignedEuro(activePoint.gain)}
                          </span>
                        </span>
                      </div>
                      {result.crossoverYear !== null &&
                        activePoint.year >= result.crossoverYear && (
                          <p className="text-[10px] sm:text-[11px] font-medium text-[#e0937a]">
                            {activePoint.year === result.crossoverYear
                              ? `Crossover erreicht: Ab Jahr ${result.crossoverYear} überholt der Zinseszins deine Einzahlungen.`
                              : `Zinseszins-Dominanz: Der Gewinn liegt über deinen gesamten Einzahlungen (Crossover ab Jahr ${result.crossoverYear}).`}
                          </p>
                        )}
                    </div>
                  ) : (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2 text-neutral-400">
                      <span>
                        Tippe oder fahre über einen Balken für Jahresdetails.
                      </span>
                      {result.crossoverYear !== null && (
                        <span className="text-[11px] text-[#e0937a]/90">
                          Zinseszins &gt; Einzahlungen ab Jahr{' '}
                          {result.crossoverYear}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Kompakte Chart-Legende */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] text-neutral-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-sm bg-[#efe7dd]/50" />
                      Einzahlungen
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                      <span className="h-2 w-2 rounded-sm bg-[#e0937a]" />
                      Zinseszins-Gewinn
                    </span>
                  </div>
                  {result.crossoverYear !== null && (
                    <span className="inline-flex items-center gap-1.5 text-neutral-300">
                      <span className="h-2 w-2 rounded-full border border-[#e0937a] bg-[#efe7dd]" />
                      Crossover (Jahr {result.crossoverYear})
                    </span>
                  )}
                </div>

                {/* Aufklappbare Jahrestabelle (standardmäßig eingeklappt) */}
                <div className="mt-3.5 border-t border-white/10 pt-3.5">
                  <button
                    type="button"
                    onClick={() => setIsTableOpen((prev) => !prev)}
                    aria-expanded={isTableOpen}
                    aria-controls="etf-yearly-table-panel"
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141414] px-3 sm:px-3.5 py-2.5 text-left text-xs font-semibold text-[#efe7dd] transition hover:border-[#e0937a]/50 hover:bg-[#1a1a1a] cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="whitespace-nowrap">
                        {isTableOpen
                          ? 'Jahrestabelle ausblenden'
                          : 'Jahrestabelle einblenden'}
                      </span>
                      <span className="rounded-full border border-white/10 bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-medium text-neutral-400 tabular-nums whitespace-nowrap">
                        1–{years} J.
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                        isTableOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isTableOpen && (
                    <div
                      id="etf-yearly-table-panel"
                      className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#0d0d0d]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-white/10 bg-[#141414]/80 px-2.5 py-2 sm:px-3.5 text-[10px] sm:text-[11px] text-neutral-400">
                        <span>
                          {deductInflation
                            ? 'Realwerte (inkl. 2 % Inflation p.a.)'
                            : 'Nominalwerte (ohne Inflation)'}
                        </span>
                        {result.crossoverYear !== null && (
                          <span className="text-[#e0937a] whitespace-nowrap">
                            Crossover: Jahr {result.crossoverYear}
                          </span>
                        )}
                      </div>
                      <div className="yagibasan-table-scroll max-h-[320px] overflow-y-auto overflow-x-hidden">
                        <table className="w-full table-fixed border-collapse text-right tabular-nums">
                          <thead className="sticky top-0 z-10 bg-[#141414] text-[9.5px] sm:text-[11px] font-semibold text-neutral-400">
                            <tr className="border-b border-white/10">
                              <th
                                scope="col"
                                className="w-[12%] px-1 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
                              >
                                Jahr
                              </th>
                              <th
                                scope="col"
                                className="w-[29%] px-1 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
                              >
                                Einzahlungen
                              </th>
                              <th
                                scope="col"
                                className="w-[28%] px-1 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
                              >
                                Depotwert
                              </th>
                              <th
                                scope="col"
                                className="w-[31%] pl-1 pr-2 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
                              >
                                Wertzuwachs
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 text-[10.5px] sm:text-xs">
                            {result.yearlySeries.map((point) => {
                              const isCrossoverRow =
                                result.crossoverYear === point.year;
                              const isFinalRow = point.year === years;
                              return (
                                <tr
                                  key={point.year}
                                  className={`transition-colors ${
                                    isCrossoverRow
                                      ? 'bg-[#e0937a]/[0.09]'
                                      : isFinalRow
                                        ? 'bg-white/[0.03]'
                                        : 'hover:bg-white/[0.025]'
                                  }`}
                                >
                                  <td className="px-1 py-2 sm:px-3 sm:py-2.5 text-right font-medium text-neutral-300 whitespace-nowrap">
                                    {isCrossoverRow && (
                                      <span
                                        title="Crossover-Jahr: Zinseszins überholt Einzahlungen"
                                        className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#e0937a] align-middle"
                                      />
                                    )}
                                    {point.year}
                                  </td>
                                  <td className="px-1 py-2 sm:px-3 sm:py-2.5 text-right text-neutral-300 whitespace-nowrap">
                                    {formatEuro(point.contributions)}
                                  </td>
                                  <td className="px-1 py-2 sm:px-3 sm:py-2.5 text-right font-semibold text-[#efe7dd] whitespace-nowrap">
                                    {formatEuro(point.totalBalance)}
                                  </td>
                                  <td
                                    className={`pl-1 pr-2 py-2 sm:px-3 sm:py-2.5 text-right font-medium whitespace-nowrap ${
                                      point.gain >= 0
                                        ? 'text-[#e0937a]'
                                        : 'text-neutral-400'
                                    }`}
                                  >
                                    {formatSignedEuro(point.gain)}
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

              {/* Schlichter Marken-Abschluss */}
              <div className="flex flex-col items-center border-t border-white/10 pt-3.5 text-center">
                <p className="font-serif-elegant text-[11px] sm:text-xs font-medium uppercase tracking-[0.32em] text-[#efe7dd]/90">
                  WERTE FÜR GENERATIONEN
                </p>
                <p className="mt-1 text-[10px] font-medium tracking-[0.22em] text-[#e0937a]/80">
                  yagibasan-capital.de
                </p>
              </div>
            </div>
          </div>

          {/* Einheitliche „Nächster Schritt“-Karte (03 → 04) */}
          {onTransferToFreiheit && (
            <div className="rounded-xl border border-[#e0937a]/25 bg-[#111] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e0937a]">
                    Nächster Schritt
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Prüfe mit{' '}
                    <span className="font-semibold text-[#efe7dd] tabular-nums">
                      {formatEuro(startCapital)}
                    </span>{' '}
                    Startkapital &amp;{' '}
                    <span className="font-semibold text-[#efe7dd] tabular-nums">
                      {formatEuro(
                        interval === 'monthly'
                          ? savingsAmount
                          : Math.round(savingsAmount / 12)
                      )}{' '}
                      / Mt.
                    </span>
                    , wann dein Kapital dein Leben trägt.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onTransferToFreiheit({
                      startCapital,
                      monthlySavings:
                        interval === 'monthly'
                          ? savingsAmount
                          : Math.round(savingsAmount / 12),
                    })
                  }
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/65 bg-[#e0937a]/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                >
                  <span>In Freiheits-Rechner</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* 4. Footer-Aktionen */}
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

          {/* 5. Rechtlicher Hinweis */}
          <p className="border-t border-white/10 pt-4 text-center text-[11px] leading-relaxed text-neutral-500">
            Hinweis: Keine Anlageberatung – allgemeine Finanzbildung.
          </p>
        </div>
      </div>
      )}
    </div>
  );
};

export default EtfZinseszinsModal;
