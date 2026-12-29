import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  ArrowLeft,
  ArrowRight,
  Compass,
  Target,
  ShieldCheck,
  TrendingDown,
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  Sparkles,
  TrendingUp,
  Camera,
} from 'lucide-react';

export interface FreiheitsRechnerModalProps {
  /** Steuert die Sichtbarkeit des Modals */
  isOpen?: boolean;
  /** Callback zum Schließen des Modals */
  onClose?: () => void;
  /** Callback zum Wechseln ins 1:1 Mentoring-Audit */
  onOpenAudit?: () => void;
  /** Callback zum Scrollen zum kostenlosen Budgetplaner */
  onNavigateToBudget?: () => void;
  /** Übergabe an den Generationen-Rechner mit aktuellem Vermögen & Sparrate */
  onTransferToGenerationen?: (payload: {
    startCapital: number;
    monthlySavings: number;
  }) => void;
  /** Übergabe an den Vermögens-Check (Schritt 04 → 05) */
  onTransferToWealthRank?: (payload: {
    wealth: number;
    age: number;
    monthlySavings: number;
  }) => void;
  /** Optional vorbefülltes Startkapital aus dem Zinseszins-Rechner */
  prefilledStartCapital?: number | null;
  /** Optional vorbefüllte monatliche Sparrate aus dem Zinseszins-Rechner */
  prefilledMonthlySavings?: number | null;
  /** Zähler, damit eine erneute Übernahme zuverlässig ausgelöst wird */
  prefillVersion?: number;
}

type CalculatorTab = 'forward' | 'targetAge';
type WithdrawalMode = 'perpetual' | 'depletion';

interface FreedomYearPoint {
  year: number;
  age: number;
  contributions: number;
  totalBalance: number;
  gain: number;
  progressPercent: number;
}

const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';

// Modellannahmen Entnahme & Steuern (reine Orientierung, keine Anlage- oder Steuerberatung)
const WITHDRAWAL_RATE_PRESETS = [3.0, 3.5, 4.0] as const;
const DEPLETION_RETURN_RATE = 0.04; // Konservative Renditeannahme in der Entnahmephase
const DEPLETION_END_AGE = 90; // Zielalter für planmäßigen Kapitalverzehr
const MIN_DEPLETION_YEARS = 15;
const MAX_SIMULATION_YEARS = 60;
// Deutsche Abgeltungssteuer inkl. Soli (26,375 %) abzgl. 30 % Aktien-ETF-Teilfreistellung ≈ 18,4625 %
const EFFECTIVE_ETF_TAX_RATE = 0.26375 * 0.7;

const LIMITS = {
  age: { min: 16, max: 70, step: 1, defaultValue: 28 },
  targetAge: { max: 85, step: 1, defaultValue: 40 },
  currentWealth: { min: 0, max: 1000000, defaultValue: 15000 },
  monthlySavings: { min: 0, max: 5000, step: 25, defaultValue: 600 },
  annualReturn: { min: 1, max: 20, step: 0.5, defaultValue: 7 },
  monthlyExpenses: { min: 500, max: 10000, step: 50, defaultValue: 2500 },
  withdrawalRate: { min: 1, max: 10, step: 0.1, defaultValue: 4.0 },
} as const;

/**
 * Gestaffelte 250-Schritte-Skala für aktuelles Vermögen (0 € bis 1.000.000 €),
 * sodass 0 €, 25k, 100k, 250k, 500k und 1 Mio. exakt auf 0/20/40/60/80/100 % liegen.
 */
const buildWealthSteps = (): number[] => {
  const steps: number[] = [];
  for (let v = 0; v <= 25000; v += 500) steps.push(v); // 0..50
  for (let v = 26500; v <= 100000; v += 1500) steps.push(v); // 51..100
  for (let v = 103000; v <= 250000; v += 3000) steps.push(v); // 101..150
  for (let v = 255000; v <= 500000; v += 5000) steps.push(v); // 151..200
  for (let v = 510000; v <= 1000000; v += 10000) steps.push(v); // 201..250
  return steps;
};

const WEALTH_STEPS: readonly number[] = buildWealthSteps();
const MAX_WEALTH_INDEX = WEALTH_STEPS.length - 1;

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

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Berechnet die exakte horizontale Mitte des 22px-Slider-Thumbs für Skalen-Labels */
const sliderThumbCenterLeft = (
  value: number,
  min: number,
  max: number
): string => {
  if (max <= min) return '50%';
  const ratio = (value - min) / (max - min);
  const pct = ratio * 100;
  const thumbOffsetPx = (0.5 - ratio) * 22;
  return `calc(${pct.toFixed(4)}% + ${thumbOffsetPx.toFixed(2)}px)`;
};

const formatGermanInt = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(value)
  );

const formatGermanDecimal = (value: number, minDecimals = 0): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: 1,
  }).format(value);

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatSignedEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatEuro(rounded)}`;
  return formatEuro(rounded);
};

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
      maximumFractionDigits: 0,
    }).format(value / 1000)}k €`;
  }
  return `${Math.round(value)} €`;
};

const formatPercent = (
  value: number,
  maxDecimals = 1,
  minDecimals = 0
): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(value)} %`;

const formatMultiplier = (factor: number): string => {
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.max(0, factor));
  return `${formatted}x`;
};

const formatDurationLabel = (
  totalMonths: number | null,
  alreadyReached: boolean
): string => {
  if (alreadyReached) return 'Bereits erreicht';
  if (totalMonths === null) return `Über ${MAX_SIMULATION_YEARS} Jahre`;
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years === 0) {
    return `${months} ${months === 1 ? 'Monat' : 'Monate'}`;
  }
  if (months === 0) {
    return `${years} ${years === 1 ? 'Jahr' : 'Jahre'}`;
  }
  return `${years} J. · ${months} Mt.`;
};

const formatDurationLong = (
  totalMonths: number | null,
  alreadyReached: boolean
): string => {
  if (alreadyReached) return 'bereits heute';
  if (totalMonths === null)
    return `erst nach mehr als ${MAX_SIMULATION_YEARS} Jahren`;
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const yPart = `${years} ${years === 1 ? 'Jahr' : 'Jahren'}`;
  const mPart = `${months} ${months === 1 ? 'Monat' : 'Monaten'}`;
  if (years === 0) return `in ${mPart}`;
  if (months === 0) return `in ${yPart}`;
  return `in ${yPart} und ${mPart}`;
};

/**
 * Barwert-Faktor (Monate) für eine konstante monatliche Entnahme über `payoutYears`
 * bei effektivem Jahreszins `annualRate` (Kapitalverzehr auf 0 € am Laufzeitende).
 */
const annuityMonthsFactor = (
  payoutYears: number,
  annualRate: number
): number => {
  const months = Math.max(12, Math.round(payoutYears * 12));
  if (annualRate <= 0) return months;
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  return (1 - Math.pow(1 + monthlyRate, -months)) / monthlyRate;
};

/**
 * Vorwärts-Berechnung („Wann bin ich frei?“):
 * Zielvermögen, Dauer bis zur Unabhängigkeit, Zielalter, passives Netto-Einkommen, Multiplikator & Jahresverlauf.
 */
const calculateForwardPlan = (params: {
  age: number;
  currentWealth: number;
  monthlySavings: number;
  annualReturnPercent: number;
  monthlyExpenses: number;
  withdrawalMode: WithdrawalMode;
  withdrawalRatePercent: number;
  includeTaxes: boolean;
}) => {
  const {
    age,
    currentWealth,
    monthlySavings,
    annualReturnPercent,
    monthlyExpenses,
    withdrawalMode,
    withdrawalRatePercent,
    includeTaxes,
  } = params;

  const nominalAnnualRate = annualReturnPercent / 100;
  const monthlyAccRate = Math.pow(1 + nominalAnnualRate, 1 / 12) - 1;
  const withdrawalRateDecimal = Math.max(0.01, withdrawalRatePercent / 100);
  const netYieldMultiplier = includeTaxes ? 1 - EFFECTIVE_ETF_TAX_RATE : 1;

  const computeMonthsToTarget = (targetCapital: number): number | null => {
    if (currentWealth >= targetCapital) return 0;
    let balance = currentWealth;
    const maxMonths = MAX_SIMULATION_YEARS * 12;
    for (let m = 1; m <= maxMonths; m += 1) {
      balance = balance * (1 + monthlyAccRate) + monthlySavings;
      if (balance >= targetCapital) {
        return m;
      }
    }
    return null;
  };

  let targetWealth = 0;
  let depletionYears = Math.max(MIN_DEPLETION_YEARS, DEPLETION_END_AGE - age);

  if (withdrawalMode === 'perpetual') {
    const effectiveNetWithdrawalRate =
      withdrawalRateDecimal * netYieldMultiplier;
    targetWealth = (monthlyExpenses * 12) / effectiveNetWithdrawalRate;
  } else {
    const withdrawalAnnualRate = DEPLETION_RETURN_RATE * netYieldMultiplier;
    let estimatedTargetAge = clamp(
      age + 20,
      age,
      DEPLETION_END_AGE - MIN_DEPLETION_YEARS
    );

    for (let iter = 0; iter < 5; iter += 1) {
      depletionYears = Math.max(
        MIN_DEPLETION_YEARS,
        Math.round(DEPLETION_END_AGE - estimatedTargetAge)
      );
      const pvFactor = annuityMonthsFactor(
        depletionYears,
        withdrawalAnnualRate
      );
      const effectiveDepletionTax = includeTaxes
        ? EFFECTIVE_ETF_TAX_RATE * 0.5
        : 0;
      const requiredGrossMonthly =
        monthlyExpenses / (1 - effectiveDepletionTax);
      targetWealth = requiredGrossMonthly * pvFactor;

      const mToTarget = computeMonthsToTarget(targetWealth);
      if (mToTarget === null) {
        estimatedTargetAge = age + MAX_SIMULATION_YEARS;
        break;
      }
      estimatedTargetAge = age + mToTarget / 12;
    }
    depletionYears = Math.max(
      MIN_DEPLETION_YEARS,
      Math.round(DEPLETION_END_AGE - estimatedTargetAge)
    );
  }

  const alreadyReached = currentWealth >= targetWealth;
  const monthsToGoal = computeMonthsToTarget(targetWealth);
  const reachedWithinHorizon = monthsToGoal !== null;

  const targetAgeExact =
    monthsToGoal !== null ? age + monthsToGoal / 12 : null;
  const targetAgeRounded =
    targetAgeExact !== null ? Math.floor(targetAgeExact) : null;

  let passiveMonthlyNet = monthlyExpenses;
  if (alreadyReached) {
    if (withdrawalMode === 'perpetual') {
      passiveMonthlyNet =
        (currentWealth * withdrawalRateDecimal * netYieldMultiplier) / 12;
    } else {
      const withdrawalAnnualRate = DEPLETION_RETURN_RATE * netYieldMultiplier;
      const pvFactor = annuityMonthsFactor(
        depletionYears,
        withdrawalAnnualRate
      );
      const effectiveDepletionTax = includeTaxes
        ? EFFECTIVE_ETF_TAX_RATE * 0.5
        : 0;
      passiveMonthlyNet =
        (currentWealth / pvFactor) * (1 - effectiveDepletionTax);
    }
  }

  const progressPercent =
    targetWealth > 0 ? clamp((currentWealth / targetWealth) * 100, 0, 100) : 100;
  const remainingToGoal = Math.max(0, targetWealth - currentWealth);

  const goalYearCeil =
    monthsToGoal !== null ? Math.ceil(monthsToGoal / 12) : MAX_SIMULATION_YEARS;
  const chartYears = alreadyReached
    ? 10
    : clamp(goalYearCeil, 5, MAX_SIMULATION_YEARS);

  const yearlySeries: FreedomYearPoint[] = [];
  let runningBalance = currentWealth;
  let runningContributions = currentWealth;

  for (let y = 1; y <= chartYears; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      runningBalance = runningBalance * (1 + monthlyAccRate) + monthlySavings;
    }
    runningContributions += monthlySavings * 12;
    const gain = runningBalance - runningContributions;
    yearlySeries.push({
      year: y,
      age: age + y,
      contributions: runningContributions,
      totalBalance: runningBalance,
      gain,
      progressPercent:
        targetWealth > 0
          ? Math.min(999, (runningBalance / targetWealth) * 100)
          : 100,
    });
  }

  let totalContributionsAtGoal = currentWealth;
  let balanceAtGoal = currentWealth;

  if (!alreadyReached && monthsToGoal !== null) {
    let b = currentWealth;
    for (let m = 1; m <= monthsToGoal; m += 1) {
      b = b * (1 + monthlyAccRate) + monthlySavings;
    }
    balanceAtGoal = b;
    totalContributionsAtGoal = currentWealth + monthlySavings * monthsToGoal;
  } else if (!reachedWithinHorizon && yearlySeries.length > 0) {
    const last = yearlySeries[yearlySeries.length - 1];
    balanceAtGoal = last.totalBalance;
    totalContributionsAtGoal = last.contributions;
  }

  const multiplier =
    totalContributionsAtGoal > 0
      ? balanceAtGoal / totalContributionsAtGoal
      : 1;

  const goalHitYear = alreadyReached
    ? 1
    : yearlySeries.find((p) => p.totalBalance >= targetWealth)?.year ?? null;

  return {
    targetWealth,
    depletionYears,
    alreadyReached,
    reachedWithinHorizon,
    monthsToGoal,
    targetAgeRounded,
    passiveMonthlyNet,
    progressPercent,
    remainingToGoal,
    multiplier,
    totalContributionsAtGoal,
    balanceAtGoal,
    chartYears,
    goalHitYear,
    yearlySeries,
  };
};

/**
 * Rückwärts-Berechnung („Zielalter-Check“):
 * Berechnet benötigtes Kapital zum Zielalter, projiziertes Vermögen mit aktueller Sparrate,
 * Lücke/Puffer und erforderliche monatliche Sparrate.
 */
const calculateTargetAgePlan = (params: {
  age: number;
  targetAge: number;
  currentWealth: number;
  monthlySavings: number;
  annualReturnPercent: number;
  monthlyExpenses: number;
  withdrawalMode: WithdrawalMode;
  withdrawalRatePercent: number;
  includeTaxes: boolean;
}) => {
  const {
    age,
    targetAge,
    currentWealth,
    monthlySavings,
    annualReturnPercent,
    monthlyExpenses,
    withdrawalMode,
    withdrawalRatePercent,
    includeTaxes,
  } = params;

  const safeTargetAge = Math.max(age + 1, targetAge);
  const horizonYears = safeTargetAge - age;
  const horizonMonths = horizonYears * 12;

  const nominalAnnualRate = annualReturnPercent / 100;
  const monthlyAccRate = Math.pow(1 + nominalAnnualRate, 1 / 12) - 1;
  const withdrawalRateDecimal = Math.max(0.01, withdrawalRatePercent / 100);
  const netYieldMultiplier = includeTaxes ? 1 - EFFECTIVE_ETF_TAX_RATE : 1;

  const depletionYears = Math.max(
    MIN_DEPLETION_YEARS,
    Math.round(DEPLETION_END_AGE - safeTargetAge)
  );

  let targetWealth = 0;
  if (withdrawalMode === 'perpetual') {
    const effectiveNetWithdrawalRate =
      withdrawalRateDecimal * netYieldMultiplier;
    targetWealth = (monthlyExpenses * 12) / effectiveNetWithdrawalRate;
  } else {
    const withdrawalAnnualRate = DEPLETION_RETURN_RATE * netYieldMultiplier;
    const pvFactor = annuityMonthsFactor(depletionYears, withdrawalAnnualRate);
    const effectiveDepletionTax = includeTaxes
      ? EFFECTIVE_ETF_TAX_RATE * 0.5
      : 0;
    const requiredGrossMonthly = monthlyExpenses / (1 - effectiveDepletionTax);
    targetWealth = requiredGrossMonthly * pvFactor;
  }

  // Jahresverlauf bis exakt zum Zielalter mit aktueller Sparrate
  const yearlySeries: FreedomYearPoint[] = [];
  let runningBalance = currentWealth;
  let runningContributions = currentWealth;

  for (let y = 1; y <= horizonYears; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      runningBalance = runningBalance * (1 + monthlyAccRate) + monthlySavings;
    }
    runningContributions += monthlySavings * 12;
    const gain = runningBalance - runningContributions;
    yearlySeries.push({
      year: y,
      age: age + y,
      contributions: runningContributions,
      totalBalance: runningBalance,
      gain,
      progressPercent:
        targetWealth > 0
          ? Math.min(999, (runningBalance / targetWealth) * 100)
          : 100,
    });
  }

  const projectedWealth = runningBalance;
  const gapOrBuffer = projectedWealth - targetWealth;
  const isGoalMet = gapOrBuffer >= 0;

  // Rückwärts-Auflösung für die erforderliche monatliche Sparrate
  const growthFactor = Math.pow(1 + monthlyAccRate, horizonMonths);
  const fvCurrentWealth = currentWealth * growthFactor;
  const neededFromSavings = targetWealth - fvCurrentWealth;

  let requiredMonthlySavings = 0;
  if (neededFromSavings > 0) {
    const fvAnnuityFactor =
      monthlyAccRate > 0
        ? (growthFactor - 1) / monthlyAccRate
        : horizonMonths;
    requiredMonthlySavings = neededFromSavings / fvAnnuityFactor;
  }

  const savingsDelta = requiredMonthlySavings - monthlySavings;
  const coveragePercent =
    targetWealth > 0
      ? clamp((projectedWealth / targetWealth) * 100, 0, 100)
      : 100;

  return {
    safeTargetAge,
    horizonYears,
    depletionYears,
    targetWealth,
    projectedWealth,
    gapOrBuffer,
    isGoalMet,
    requiredMonthlySavings,
    savingsDelta,
    coveragePercent,
    chartYears: horizonYears,
    yearlySeries,
  };
};

export const FreiheitsRechnerModal: React.FC<FreiheitsRechnerModalProps> = ({
  isOpen = false,
  onClose,
  onOpenAudit,
  onNavigateToBudget,
  onTransferToGenerationen,
  onTransferToWealthRank,
  prefilledStartCapital = null,
  prefilledMonthlySavings = null,
  prefillVersion = 0,
}) => {
  const [calcTab, setCalcTab] = useState<CalculatorTab>('forward');
  const [age, setAge] = useState<number>(LIMITS.age.defaultValue);
  const [targetAge, setTargetAge] = useState<number>(
    LIMITS.targetAge.defaultValue
  );
  const [currentWealth, setCurrentWealth] = useState<number>(
    LIMITS.currentWealth.defaultValue
  );
  const [monthlySavings, setMonthlySavings] = useState<number>(
    LIMITS.monthlySavings.defaultValue
  );
  const [annualReturn, setAnnualReturn] = useState<number>(
    LIMITS.annualReturn.defaultValue
  );
  const [monthlyExpenses, setMonthlyExpenses] = useState<number>(
    LIMITS.monthlyExpenses.defaultValue
  );
  const [withdrawalMode, setWithdrawalMode] =
    useState<WithdrawalMode>('perpetual');
  const [withdrawalRate, setWithdrawalRate] = useState<number>(
    LIMITS.withdrawalRate.defaultValue
  );
  const [includeTaxes, setIncludeTaxes] = useState<boolean>(false);

  // Formatierte Eingabetexte mit deutschem Tausenderpunkt / Dezimalkomma
  const [ageInput, setAgeInput] = useState<string>(
    String(LIMITS.age.defaultValue)
  );
  const [targetAgeInput, setTargetAgeInput] = useState<string>(
    String(LIMITS.targetAge.defaultValue)
  );
  const [wealthInput, setWealthInput] = useState<string>(
    formatGermanInt(LIMITS.currentWealth.defaultValue)
  );
  const [savingsInput, setSavingsInput] = useState<string>(
    formatGermanInt(LIMITS.monthlySavings.defaultValue)
  );
  const [returnInput, setReturnInput] = useState<string>(
    formatGermanDecimal(LIMITS.annualReturn.defaultValue)
  );
  const [expensesInput, setExpensesInput] = useState<string>(
    formatGermanInt(LIMITS.monthlyExpenses.defaultValue)
  );
  const [customWithdrawalInput, setCustomWithdrawalInput] =
    useState<string>('');

  // Chart-Interaktion & aufklappbare Jahrestabelle (alle Hooks vor dem Early-Return)
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [isTableOpen, setIsTableOpen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [headerLogoError, setHeaderLogoError] = useState<boolean>(false);
  const [isScreenshotMode, setIsScreenshotMode] = useState<boolean>(false);
  const [screenshotLogoError, setScreenshotLogoError] = useState<boolean>(false);

  const copyTimerRef = useRef<number | null>(null);
  const mouseDownOnBackdropRef = useRef<boolean>(false);

  const minTargetAge = Math.min(LIMITS.targetAge.max, age + 1);

  // Sicherstellen, dass Zielalter stets > aktuelles Alter bleibt
  useEffect(() => {
    if (targetAge <= age) {
      const next = Math.min(LIMITS.targetAge.max, age + 1);
      setTargetAge(next);
      setTargetAgeInput(String(next));
    }
  }, [age, targetAge]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Übernimmt Startkapital & Sparrate aus dem Zinseszins-Rechner (Schritt 03 → 04)
  useEffect(() => {
    if (prefillVersion <= 0) return;
    if (prefilledStartCapital !== null) {
      const clampedWealth = Math.round(
        clamp(
          prefilledStartCapital,
          LIMITS.currentWealth.min,
          LIMITS.currentWealth.max
        )
      );
      setCurrentWealth(clampedWealth);
      setWealthInput(formatGermanInt(clampedWealth));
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
      setSavingsInput(formatGermanInt(clampedSavings));
    }
    setHoveredYear(null);
    setSelectedYear(null);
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

  const forwardResult = useMemo(
    () =>
      calculateForwardPlan({
        age,
        currentWealth,
        monthlySavings,
        annualReturnPercent: annualReturn,
        monthlyExpenses,
        withdrawalMode,
        withdrawalRatePercent: withdrawalRate,
        includeTaxes,
      }),
    [
      age,
      currentWealth,
      monthlySavings,
      annualReturn,
      monthlyExpenses,
      withdrawalMode,
      withdrawalRate,
      includeTaxes,
    ]
  );

  const targetAgeResult = useMemo(
    () =>
      calculateTargetAgePlan({
        age,
        targetAge,
        currentWealth,
        monthlySavings,
        annualReturnPercent: annualReturn,
        monthlyExpenses,
        withdrawalMode,
        withdrawalRatePercent: withdrawalRate,
        includeTaxes,
      }),
    [
      age,
      targetAge,
      currentWealth,
      monthlySavings,
      annualReturn,
      monthlyExpenses,
      withdrawalMode,
      withdrawalRate,
      includeTaxes,
    ]
  );

  const activeSeries =
    calcTab === 'forward'
      ? forwardResult.yearlySeries
      : targetAgeResult.yearlySeries;
  const activeChartYears =
    calcTab === 'forward'
      ? forwardResult.chartYears
      : targetAgeResult.chartYears;
  const activeTargetWealth =
    calcTab === 'forward'
      ? forwardResult.targetWealth
      : targetAgeResult.targetWealth;
  const activeDepletionYears =
    calcTab === 'forward'
      ? forwardResult.depletionYears
      : targetAgeResult.depletionYears;

  // Auswahl im Chart zurücksetzen, falls sich die Laufzeit verkürzt oder der Tab wechselt
  useEffect(() => {
    if (selectedYear !== null && selectedYear > activeChartYears) {
      setSelectedYear(null);
    }
    if (hoveredYear !== null && hoveredYear > activeChartYears) {
      setHoveredYear(null);
    }
  }, [activeChartYears, selectedYear, hoveredYear]);

  const wealthSliderIndex = useMemo(
    () => findClosestWealthIndex(currentWealth),
    [currentWealth]
  );

  const maxChartValue = useMemo(() => {
    let maxVal = Math.max(1, activeTargetWealth);
    for (const point of activeSeries) {
      const candidate = Math.max(point.totalBalance, point.contributions);
      if (candidate > maxVal) maxVal = candidate;
    }
    // Ausgewogener Puffer (20 %) über dem größeren Wert aus Zielkapital und Endvermögen,
    // für saubere Kopffreiheit der gestrichelten Ziellinie und des Ziel-Labels.
    return maxVal * 1.2;
  }, [activeSeries, activeTargetWealth]);

  const activeTooltipYear = hoveredYear ?? selectedYear;
  const activePoint = useMemo(() => {
    if (activeTooltipYear === null) return null;
    return activeSeries.find((p) => p.year === activeTooltipYear) ?? null;
  }, [activeTooltipYear, activeSeries]);

  const ageFillPercent =
    ((age - LIMITS.age.min) / (LIMITS.age.max - LIMITS.age.min)) * 100;
  const targetAgeFillPercent =
    LIMITS.targetAge.max > minTargetAge
      ? ((targetAge - minTargetAge) / (LIMITS.targetAge.max - minTargetAge)) *
        100
      : 100;
  const wealthFillPercent = (wealthSliderIndex / MAX_WEALTH_INDEX) * 100;
  const savingsFillPercent =
    ((monthlySavings - LIMITS.monthlySavings.min) /
      (LIMITS.monthlySavings.max - LIMITS.monthlySavings.min)) *
    100;
  const returnFillPercent =
    ((annualReturn - LIMITS.annualReturn.min) /
      (LIMITS.annualReturn.max - LIMITS.annualReturn.min)) *
    100;
  const expensesFillPercent =
    ((monthlyExpenses - LIMITS.monthlyExpenses.min) /
      (LIMITS.monthlyExpenses.max - LIMITS.monthlyExpenses.min)) *
    100;

  const isDefaultState =
    calcTab === 'forward' &&
    age === LIMITS.age.defaultValue &&
    targetAge === LIMITS.targetAge.defaultValue &&
    currentWealth === LIMITS.currentWealth.defaultValue &&
    monthlySavings === LIMITS.monthlySavings.defaultValue &&
    annualReturn === LIMITS.annualReturn.defaultValue &&
    monthlyExpenses === LIMITS.monthlyExpenses.defaultValue &&
    withdrawalMode === 'perpetual' &&
    Math.abs(withdrawalRate - LIMITS.withdrawalRate.defaultValue) < 0.001 &&
    !includeTaxes &&
    !isTableOpen;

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

  const handleTabSwitch = (nextTab: CalculatorTab) => {
    if (nextTab === calcTab) return;
    setCalcTab(nextTab);
    setHoveredYear(null);
    setSelectedYear(null);
  };

  const handleReset = () => {
    setIsScreenshotMode(false);
    setCalcTab('forward');
    setAge(LIMITS.age.defaultValue);
    setAgeInput(String(LIMITS.age.defaultValue));
    setTargetAge(LIMITS.targetAge.defaultValue);
    setTargetAgeInput(String(LIMITS.targetAge.defaultValue));
    setCurrentWealth(LIMITS.currentWealth.defaultValue);
    setWealthInput(formatGermanInt(LIMITS.currentWealth.defaultValue));
    setMonthlySavings(LIMITS.monthlySavings.defaultValue);
    setSavingsInput(formatGermanInt(LIMITS.monthlySavings.defaultValue));
    setAnnualReturn(LIMITS.annualReturn.defaultValue);
    setReturnInput(formatGermanDecimal(LIMITS.annualReturn.defaultValue));
    setMonthlyExpenses(LIMITS.monthlyExpenses.defaultValue);
    setExpensesInput(formatGermanInt(LIMITS.monthlyExpenses.defaultValue));
    setWithdrawalMode('perpetual');
    setWithdrawalRate(LIMITS.withdrawalRate.defaultValue);
    setCustomWithdrawalInput('');
    setIncludeTaxes(false);
    setHoveredYear(null);
    setSelectedYear(null);
    setIsTableOpen(false);
  };

  // Eingabe-Handler
  const updateAge = (val: number) => {
    const clamped = Math.round(clamp(val, LIMITS.age.min, LIMITS.age.max));
    setAge(clamped);
    setAgeInput(String(clamped));
  };

  const handleAgeText = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    setAgeInput(cleaned);
    if (cleaned === '') return;
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed)) {
      setAge(Math.round(clamp(parsed, LIMITS.age.min, LIMITS.age.max)));
    }
  };

  const updateTargetAge = (val: number) => {
    const clamped = Math.round(
      clamp(val, minTargetAge, LIMITS.targetAge.max)
    );
    setTargetAge(clamped);
    setTargetAgeInput(String(clamped));
  };

  const handleTargetAgeText = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    setTargetAgeInput(cleaned);
    if (cleaned === '') return;
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed) && parsed > age) {
      setTargetAge(
        Math.round(clamp(parsed, minTargetAge, LIMITS.targetAge.max))
      );
    }
  };

  const updateWealth = (val: number) => {
    const clamped = Math.round(
      clamp(val, LIMITS.currentWealth.min, LIMITS.currentWealth.max)
    );
    setCurrentWealth(clamped);
    setWealthInput(formatGermanInt(clamped));
  };

  const handleWealthText = (raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (digitsOnly === '') {
      setWealthInput('');
      return;
    }
    const parsed = Number(digitsOnly);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.round(
        clamp(parsed, LIMITS.currentWealth.min, LIMITS.currentWealth.max)
      );
      setCurrentWealth(clamped);
      setWealthInput(formatGermanInt(clamped));
    }
  };

  const updateSavings = (val: number) => {
    const clamped = Math.round(
      clamp(val, LIMITS.monthlySavings.min, LIMITS.monthlySavings.max)
    );
    setMonthlySavings(clamped);
    setSavingsInput(formatGermanInt(clamped));
  };

  const handleSavingsText = (raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (digitsOnly === '') {
      setSavingsInput('');
      return;
    }
    const parsed = Number(digitsOnly);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.round(
        clamp(parsed, LIMITS.monthlySavings.min, LIMITS.monthlySavings.max)
      );
      setMonthlySavings(clamped);
      setSavingsInput(formatGermanInt(clamped));
    }
  };

  const updateReturn = (val: number) => {
    const clamped =
      Math.round(
        clamp(val, LIMITS.annualReturn.min, LIMITS.annualReturn.max) * 10
      ) / 10;
    setAnnualReturn(clamped);
    setReturnInput(formatGermanDecimal(clamped));
  };

  const handleReturnText = (raw: string) => {
    const cleaned = raw.replace(/[^\d.,]/g, '');
    setReturnInput(cleaned);
    if (cleaned === '') return;
    const parsed = Number(cleaned.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      setAnnualReturn(
        Math.round(
          clamp(parsed, LIMITS.annualReturn.min, LIMITS.annualReturn.max) * 10
        ) / 10
      );
    }
  };

  const updateExpenses = (val: number) => {
    const clamped = Math.round(
      clamp(val, LIMITS.monthlyExpenses.min, LIMITS.monthlyExpenses.max)
    );
    setMonthlyExpenses(clamped);
    setExpensesInput(formatGermanInt(clamped));
  };

  const handleExpensesText = (raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    if (digitsOnly === '') {
      setExpensesInput('');
      return;
    }
    const parsed = Number(digitsOnly);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.round(
        clamp(parsed, LIMITS.monthlyExpenses.min, LIMITS.monthlyExpenses.max)
      );
      setMonthlyExpenses(clamped);
      setExpensesInput(formatGermanInt(clamped));
    }
  };

  const isPresetWithdrawalRate = (val: number): boolean =>
    WITHDRAWAL_RATE_PRESETS.some((preset) => Math.abs(preset - val) < 0.001);

  const selectWithdrawalPreset = (rate: number) => {
    setWithdrawalRate(rate);
    setCustomWithdrawalInput('');
  };

  const handleCustomWithdrawalBlur = () => {
    const trimmed = customWithdrawalInput.trim();
    if (trimmed === '') {
      setCustomWithdrawalInput('');
      return;
    }
    const parsed = Number(trimmed.replace(',', '.'));
    if (Number.isNaN(parsed)) {
      setCustomWithdrawalInput(
        isPresetWithdrawalRate(withdrawalRate)
          ? ''
          : formatGermanDecimal(withdrawalRate, 1)
      );
      return;
    }
    const clamped =
      Math.round(
        clamp(parsed, LIMITS.withdrawalRate.min, LIMITS.withdrawalRate.max) * 10
      ) / 10;
    setWithdrawalRate(clamped);
    setCustomWithdrawalInput(
      isPresetWithdrawalRate(clamped) ? '' : formatGermanDecimal(clamped, 1)
    );
  };

  const handleWithdrawalRateText = (raw: string) => {
    const cleaned = raw.replace(/[^\d.,]/g, '');
    setCustomWithdrawalInput(cleaned);
    if (cleaned === '') return;
    const parsed = Number(cleaned.replace(',', '.'));
    if (!Number.isNaN(parsed)) {
      setWithdrawalRate(
        Math.round(
          clamp(parsed, LIMITS.withdrawalRate.min, LIMITS.withdrawalRate.max) *
            10
        ) / 10
      );
    }
  };

  const isCustomWithdrawalActive = !isPresetWithdrawalRate(withdrawalRate);
  const withdrawalRateLabel = formatPercent(withdrawalRate, 1, 1);
  const modeLabel =
    withdrawalMode === 'perpetual'
      ? `Kapitalerhalt (${withdrawalRateLabel})`
      : `Kapitalverzehr (bis Alter ${DEPLETION_END_AGE})`;

  // Einheitlich gerundete Werte für Karten, Fazit, Export & Übergabe (keine 1-€-Rundungsabweichung)
  const roundedCurrentWealth = Math.round(currentWealth);
  const roundedCurrentSavings = Math.round(monthlySavings);

  const fwdTargetWealth = Math.round(forwardResult.targetWealth);
  const fwdPassiveMonthlyNet = Math.round(forwardResult.passiveMonthlyNet);
  const fwdContributions = Math.round(forwardResult.totalContributionsAtGoal);
  const fwdRemaining = Math.max(0, fwdTargetWealth - roundedCurrentWealth);

  const taTargetWealth = Math.round(targetAgeResult.targetWealth);
  const taProjectedWealth = Math.round(targetAgeResult.projectedWealth);
  const taGapOrBuffer = taProjectedWealth - taTargetWealth;
  const taIsGoalMet = taGapOrBuffer >= 0;
  const taRequiredSavings = Math.round(targetAgeResult.requiredMonthlySavings);
  const taSavingsDelta = taRequiredSavings - roundedCurrentSavings;

  // Klare Vergleichs-Texte ohne doppelte Vorzeichen
  const taHeadlineComparisonText =
    taRequiredSavings <= 0
      ? `Aktuell: ${formatEuro(roundedCurrentSavings)} / Mt. · aktuelles Kapital reicht allein aus`
      : taSavingsDelta > 0
        ? `Aktuell: ${formatEuro(roundedCurrentSavings)} / Mt. · +${formatEuro(taSavingsDelta)} / Mt. nötig`
        : taSavingsDelta < 0
          ? `Aktuell: ${formatEuro(roundedCurrentSavings)} / Mt. · ${formatEuro(Math.abs(taSavingsDelta))} / Mt. Spielraum`
          : `Aktuell: ${formatEuro(roundedCurrentSavings)} / Mt. · exakt im Plan`;

  const taCardDeltaText =
    taRequiredSavings <= 0
      ? `Aktuell: ${formatEuro(roundedCurrentSavings)} / Mt. (Kapital reicht aus)`
      : taSavingsDelta > 0
        ? `+${formatEuro(taSavingsDelta)} / Mt. mehr als aktuell (${formatEuro(roundedCurrentSavings)})`
        : taSavingsDelta < 0
          ? `${formatEuro(Math.abs(taSavingsDelta))} / Mt. unter aktueller Rate (${formatEuro(roundedCurrentSavings)})`
          : `Exakt deine aktuelle Sparrate (${formatEuro(roundedCurrentSavings)})`;

  const activeTargetWealthRounded =
    calcTab === 'forward' ? fwdTargetWealth : taTargetWealth;

  // Übergabewerte für den Generationen-Rechner (konsistent zu den angezeigten gerundeten Werten)
  const transferStartCapital = Math.round(
    clamp(roundedCurrentWealth, 0, 500000)
  );
  const usesRequiredSavingsForTransfer =
    calcTab === 'targetAge' && taRequiredSavings > 0;
  const rawTransferMonthly = usesRequiredSavingsForTransfer
    ? taRequiredSavings
    : roundedCurrentSavings;
  const transferMonthlySavings = Math.round(
    clamp(rawTransferMonthly > 0 ? rawTransferMonthly : 250, 25, 5000)
  );
  const isTransferSavingsCapped =
    usesRequiredSavingsForTransfer && taRequiredSavings > 5000;
  const isTransferSavingsDefaulted = rawTransferMonthly <= 0;

  const handleCopyResult = async () => {
    const summaryLines =
      calcTab === 'forward'
        ? [
            'Yagibasan Capital – Freiheits-Rechner (Wann bin ich frei?)',
            `Alter: ${age} Jahre | Vermögen: ${formatEuro(roundedCurrentWealth)} | Aktuelle Sparrate: ${formatEuro(roundedCurrentSavings)}/Mt.`,
            `Rendite: ${formatPercent(annualReturn)} p.a. | Wunsch-Ausgaben: ${formatEuro(monthlyExpenses)}/Mt.`,
            `Modus: ${modeLabel} | Steuern: ${includeTaxes ? 'Modellannahme (~18,5 %) aktiv' : 'ohne Steuerabzug'}`,
            `Zielvermögen: ${formatEuro(fwdTargetWealth)}`,
            `Dauer bis zum Ziel: ${formatDurationLabel(forwardResult.monthsToGoal, forwardResult.alreadyReached)} (Zielalter: ${forwardResult.targetAgeRounded !== null ? `${forwardResult.targetAgeRounded} Jahre` : `> ${age + MAX_SIMULATION_YEARS} Jahre`})`,
            `Passives Netto-Einkommen: ${formatEuro(fwdPassiveMonthlyNet)}/Mt. | Multiplikator: ${formatMultiplier(forwardResult.multiplier)}`,
          ]
        : [
            `Yagibasan Capital – Freiheits-Rechner (Zielalter-Check: Alter ${targetAgeResult.safeTargetAge})`,
            `Alter: ${age} → Zielalter: ${targetAgeResult.safeTargetAge} Jahre (${targetAgeResult.horizonYears} Jahre Zeit)`,
            `Aktuelles Vermögen: ${formatEuro(roundedCurrentWealth)} | Aktuelle Sparrate: ${formatEuro(roundedCurrentSavings)}/Mt. | Rendite: ${formatPercent(annualReturn)} p.a.`,
            `Wunsch-Ausgaben: ${formatEuro(monthlyExpenses)}/Mt. | Modus: ${modeLabel} | Steuern: ${includeTaxes ? 'Modellannahme (~18,5 %) aktiv' : 'ohne Steuerabzug'}`,
            `Benötigtes Kapital (Alter ${targetAgeResult.safeTargetAge}): ${formatEuro(taTargetWealth)}`,
            `Projiziertes Vermögen (Alter ${targetAgeResult.safeTargetAge}): ${formatEuro(taProjectedWealth)}`,
            `${taIsGoalMet ? 'Puffer' : 'Lücke'}: ${formatSignedEuro(taGapOrBuffer)}`,
            `Benötigte Soll-Sparrate: ${formatEuro(taRequiredSavings)}/Mt. (${taHeadlineComparisonText})`,
          ];

    const summary = summaryLines.join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = summary;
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

  // Responsive Plot-Geometrie für den großzügigen Chart (HTML-Achsen + non-scaling SVG-Plot)
  const plotSvgWidth = 400;
  const plotSvgHeight = 240;
  const slotWidth = plotSvgWidth / Math.max(1, activeSeries.length);
  const barWidth = Math.max(3, Math.min(22, slotWidth * 0.68));
  const midChartYear = Math.max(2, Math.round(activeChartYears / 2));

  // Position der gestrichelten Ziel-Linie (in % von oben)
  const targetLineTopPct = clamp(
    (1 - activeTargetWealth / maxChartValue) * 100,
    14,
    96
  );
  const targetLineSvgY = (targetLineTopPct / 100) * plotSvgHeight;

  // Markiertes Jahr im Chart (Vorwärts: Jahr der Zielerreichung; Zielalter-Check: Zielalter-Punkt)
  const highlightedChartYear =
    calcTab === 'forward'
      ? forwardResult.goalHitYear
      : targetAgeResult.horizonYears;
  const highlightedIndex =
    highlightedChartYear !== null
      ? activeSeries.findIndex((p) => p.year === highlightedChartYear)
      : -1;
  const highlightedPoint =
    highlightedIndex >= 0 ? activeSeries[highlightedIndex] : null;
  const markerLeftPct =
    highlightedIndex >= 0
      ? ((highlightedIndex + 0.5) / Math.max(1, activeSeries.length)) * 100
      : null;
  const markerTopPct = highlightedPoint
    ? clamp(
        (1 - Math.max(0, highlightedPoint.totalBalance) / maxChartValue) * 100,
        4,
        96
      )
    : null;

  // Mittel-Tick für den Zielalter-Slider
  const midTargetAgeTick = Math.round((minTargetAge + LIMITS.targetAge.max) / 2);

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center overflow-y-auto bg-[#0a0a0a]/[0.92] p-0 sm:p-6 backdrop-blur-md font-['Montserrat',sans-serif] text-[#efe7dd]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="freiheits-rechner-title"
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
          { year: 0, totalBalance: Math.max(0, currentWealth) },
          ...activeSeries.map((p) => ({
            year: p.year,
            totalBalance: Math.max(0, p.totalBalance),
          })),
        ];
        const scMaxVal =
          Math.max(
            1,
            activeTargetWealth,
            currentWealth,
            ...scPts.map((p) => p.totalBalance)
          ) * 1.15;
        const scMaxYear = Math.max(1, activeChartYears);
        const toX = (yr: number) => scPadX + (yr / scMaxYear) * scPlotW;
        const toY = (val: number) =>
          scPadTop + scPlotH - (Math.max(0, val) / scMaxVal) * scPlotH;
        const curvePath = scPts
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(
                p.totalBalance
              ).toFixed(1)}`
          )
          .join(' ');
        const areaPath = `${curvePath} L ${toX(scMaxYear).toFixed(1)} ${(
          scPadTop + scPlotH
        ).toFixed(1)} L ${toX(0).toFixed(1)} ${(scPadTop + scPlotH).toFixed(
          1
        )} Z`;
        const targetLineY = toY(activeTargetWealth);
        const endPt = scPts[scPts.length - 1];
        const endPctX = (toX(endPt.year) / scW) * 100;
        const endPctY = (toY(endPt.totalBalance) / scH) * 100;
        const endBadgeLabel =
          calcTab === 'forward'
            ? forwardResult.alreadyReached
              ? 'Erreicht'
              : forwardResult.targetAgeRounded !== null
              ? `Frei ab ${forwardResult.targetAgeRounded}`
              : `>${age + MAX_SIMULATION_YEARS} J.`
            : `Alter ${targetAgeResult.safeTargetAge}`;
        const activeTargetWealthRounded = Math.round(activeTargetWealth);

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
                  <span className="inline-flex items-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
                    {calcTab === 'forward'
                      ? 'Wann bin ich frei?'
                      : 'Zielalter-Check'}
                  </span>
                </div>

                {calcTab === 'forward' ? (
                  <>
                    {/* Hauptkennzahl: Dauer bis zur Freiheit */}
                    <div className="text-center">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                        Zeit bis zur Unabhängigkeit
                      </p>
                      <p className="mt-0.5 font-serif-elegant text-3xl font-bold tracking-tight tabular-nums">
                        <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                          {formatDurationLabel(
                            forwardResult.monthsToGoal,
                            forwardResult.alreadyReached
                          )}
                        </span>
                      </p>
                      <div className="mt-1.5 flex justify-center">
                        <span className="inline-flex items-center rounded-full border border-[#e0937a]/35 bg-[#0a0a0a]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#efe7dd] tabular-nums whitespace-nowrap">
                          {forwardResult.alreadyReached
                            ? `Ziel bereits mit ${age} J. erreicht`
                            : forwardResult.targetAgeRounded !== null
                            ? `Zielalter: ${forwardResult.targetAgeRounded} Jahre`
                            : `Über ${age + MAX_SIMULATION_YEARS} Jahre`}
                        </span>
                      </div>
                    </div>

                    {/* 2er-KPIs + schlanker Fortschrittsbalken */}
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 px-3 py-2">
                          <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-400">
                            Zielvermögen
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[#efe7dd] tabular-nums">
                            {formatEuro(forwardResult.targetWealth)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/80 px-3 py-2">
                          <p className="text-[10px] uppercase tracking-[0.1em] text-[#e0937a]">
                            Passives Netto / Mt.
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[#e0937a] tabular-nums">
                            {formatEuro(forwardResult.passiveMonthlyNet)}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] tabular-nums text-neutral-400">
                          <span>
                            Fortschritt:{' '}
                            <strong className="text-[#efe7dd]">
                              {formatPercent(forwardResult.progressPercent, 0)}
                            </strong>
                          </span>
                          <span className="font-semibold text-[#e0937a]">
                            Faktor {formatMultiplier(forwardResult.multiplier)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a]"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, forwardResult.progressPercent)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Hauptkennzahl: Benötigte Soll-Sparrate */}
                    <div className="text-center">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">
                        Benötigte Soll-Sparrate (Zielalter{' '}
                        {targetAgeResult.safeTargetAge})
                      </p>
                      <p className="mt-0.5 font-serif-elegant text-3xl font-bold tracking-tight tabular-nums">
                        <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                          {formatEuro(targetAgeResult.requiredMonthlySavings)} /
                          Mt.
                        </span>
                      </p>
                      <div className="mt-1.5 flex justify-center">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums whitespace-nowrap ${
                            targetAgeResult.isGoalMet
                              ? 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#f3c1ae]'
                              : 'border-white/20 bg-[#0a0a0a]/80 text-[#efe7dd]'
                          }`}
                        >
                          {targetAgeResult.isGoalMet
                            ? `Puffer: +${formatEuro(
                                Math.abs(targetAgeResult.gapOrBuffer)
                              )}`
                            : `Lücke: -${formatEuro(
                                Math.abs(targetAgeResult.gapOrBuffer)
                              )}`}
                        </span>
                      </div>
                    </div>

                    {/* 2er-KPIs + schlanker Zieldeckungs-Balken */}
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 px-3 py-2">
                          <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-400">
                            Benötigtes Kapital
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[#efe7dd] tabular-nums">
                            {formatEuro(targetAgeResult.targetWealth)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/80 px-3 py-2">
                          <p className="text-[10px] uppercase tracking-[0.1em] text-[#e0937a]">
                            Projiziertes Verm.
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[#e0937a] tabular-nums">
                            {formatEuro(targetAgeResult.projectedWealth)}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] tabular-nums text-neutral-400">
                          <span>Zieldeckung</span>
                          <span className="font-semibold text-[#e0937a]">
                            {formatPercent(targetAgeResult.coveragePercent, 0)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a]"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, targetAgeResult.coveragePercent)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* Kompakte Freiheits-Pfad-Grafik */}
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                      Dein Weg zur Freiheit
                    </span>
                    <span className="inline-flex items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                      Ziel: {formatAxisEuro(activeTargetWealthRounded)}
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
                          id="freiheitScArea"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor="#e0937a" stopOpacity="0.34" />
                          <stop offset="100%" stopColor="#e0937a" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      <line
                        x1={scPadX}
                        y1={targetLineY}
                        x2={scW - scPadX}
                        y2={targetLineY}
                        stroke="rgba(239,231,221,0.42)"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                        vectorEffect="non-scaling-stroke"
                      />
                      <path d={areaPath} fill="url(#freiheitScArea)" />
                      <path
                        d={curvePath}
                        fill="none"
                        stroke="#e0937a"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>

                    <span
                      aria-hidden="true"
                      style={{
                        left: `${endPctX}%`,
                        top: `${endPctY}%`,
                      }}
                      className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#efe7dd] bg-[#e0937a] shadow-[0_0_10px_rgba(224,147,122,0.9)]"
                    />
                    <span
                      style={{
                        right: '0%',
                        top: `${
                          endPctY > 42
                            ? Math.max(4, endPctY - 26)
                            : Math.min(72, endPctY + 12)
                        }%`,
                      }}
                      className="pointer-events-none absolute rounded-full border border-[#e0937a]/55 bg-[#141414]/95 px-2 py-0.5 text-[9.5px] font-semibold leading-none text-[#f3c1ae] tabular-nums whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
                    >
                      {endBadgeLabel}
                    </span>
                  </div>
                </div>

                {/* 1-Zeilen-Klartext-Fazit */}
                <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/65 px-3.5 py-2 text-center text-[11px] leading-snug text-neutral-300 text-balance">
                  {calcTab === 'forward' ? (
                    forwardResult.alreadyReached ? (
                      <>
                        Dein Kapital trägt deine{' '}
                        <strong className="font-semibold text-[#e0937a] tabular-nums">
                          {formatEuro(monthlyExpenses)}/Mt.
                        </strong>{' '}
                        bereits heute komplett allein.
                      </>
                    ) : forwardResult.targetAgeRounded !== null ? (
                      <>
                        Mit{' '}
                        <strong className="font-semibold text-[#efe7dd] tabular-nums">
                          {formatEuro(monthlySavings)}/Mt.
                        </strong>{' '}
                        trägt dein Kapital ab{' '}
                        <strong className="font-semibold text-[#e0937a] tabular-nums">
                          Alter {forwardResult.targetAgeRounded}
                        </strong>{' '}
                        deine{' '}
                        <strong className="font-semibold text-[#efe7dd] tabular-nums">
                          {formatEuro(monthlyExpenses)}/Mt.
                        </strong>{' '}
                        komplett allein.
                      </>
                    ) : (
                      <>
                        Mit{' '}
                        <strong className="font-semibold text-[#efe7dd] tabular-nums">
                          {formatEuro(monthlySavings)}/Mt.
                        </strong>{' '}
                        reicht der Zeitraum von {MAX_SIMULATION_YEARS} J. noch
                        nicht für{' '}
                        <strong className="font-semibold text-[#e0937a] tabular-nums">
                          {formatEuro(monthlyExpenses)}/Mt.
                        </strong>
                      </>
                    )
                  ) : (
                    <>
                      Für{' '}
                      <strong className="font-semibold text-[#efe7dd] tabular-nums">
                        Alter {targetAgeResult.safeTargetAge}
                      </strong>{' '}
                      brauchst du{' '}
                      <strong className="font-semibold text-[#e0937a] tabular-nums">
                        {formatEuro(targetAgeResult.requiredMonthlySavings)}/Mt.
                      </strong>{' '}
                      Sparrate (aktuell:{' '}
                      <strong className="font-semibold text-[#efe7dd] tabular-nums">
                        {targetAgeResult.isGoalMet
                          ? `Puffer +${formatEuro(
                              Math.abs(targetAgeResult.gapOrBuffer)
                            )}`
                          : `Lücke -${formatEuro(
                              Math.abs(targetAgeResult.gapOrBuffer)
                            )}`}
                      </strong>
                      ).
                    </>
                  )}
                </p>

                {/* Kompakte Basiszeile (kein abgerissenes „4,0 %“) */}
                <p className="text-center text-[10.5px] leading-relaxed text-neutral-400 tabular-nums text-balance">
                  {age} J. · {formatEuro(currentWealth)} ·{' '}
                  {formatEuro(monthlySavings)}/Mt. ·{' '}
                  {formatEuro(monthlyExpenses)}/Mt. Wunsch ·{' '}
                  <span className="whitespace-nowrap">
                    {withdrawalMode === 'perpetual'
                      ? `Kapitalerhalt ${formatPercent(withdrawalRate, 1, 1)}`
                      : 'Kapitalverzehr'}
                  </span>
                  {includeTaxes && (
                    <>
                      {' '}
                      · <span className="whitespace-nowrap">inkl. Steuer</span>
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

        {/* 1. Header (auf Mobile sauber gestapelt, kein Umbruch-Chaos) */}
        <div className="relative border-b border-white/10 bg-[#1a1a1a]/65 px-4 py-4 sm:px-8 sm:py-6">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Freiheits-Rechner schließen"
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
              <Compass className="h-3 w-3 shrink-0" />
              <span>Freiheits-Rechner</span>
            </span>
            <span className="text-[11px] font-medium text-[#e0937a]/80 tabular-nums whitespace-nowrap">
              Schritt 4 / 6
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2
                id="freiheits-rechner-title"
                className="font-serif-elegant text-2xl sm:text-3xl font-semibold leading-tight tracking-tight text-[#efe7dd]"
              >
                Wann trägt dein Kapital dein Leben?
              </h2>
              <p className="mt-1.5 max-w-xl text-xs sm:text-sm leading-relaxed text-neutral-400">
                Berechne Zielvermögen, Zeit bis zur Unabhängigkeit und
                Entnahme-Szenarien.
              </p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={isDefaultState}
              className={`inline-flex min-h-[44px] sm:min-h-[34px] shrink-0 self-start items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                isDefaultState
                  ? 'border-white/5 bg-[#0a0a0a]/40 text-neutral-600 cursor-default'
                  : 'border-white/15 bg-[#0a0a0a]/80 text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd]'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Zurücksetzen</span>
            </button>
          </div>
        </div>

        <div className="space-y-6 p-4 pb-8 sm:p-8">
          {/* Modus-Umschalter direkt unter dem Header inkl. dynamischer Kurz-Erklärung */}
          <div>
            <div
              role="tablist"
              aria-label="Berechnungsmodus wählen"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0a0a0a] p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={calcTab === 'forward'}
                onClick={() => handleTabSwitch('forward')}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  calcTab === 'forward'
                    ? 'bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#0a0a0a] shadow-[0_4px_16px_rgba(224,147,122,0.28)]'
                    : 'text-neutral-400 hover:text-[#efe7dd] hover:bg-white/[0.04]'
                }`}
              >
                <Compass className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>Wann bin ich frei?</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={calcTab === 'targetAge'}
                onClick={() => handleTabSwitch('targetAge')}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  calcTab === 'targetAge'
                    ? 'bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#0a0a0a] shadow-[0_4px_16px_rgba(224,147,122,0.28)]'
                    : 'text-neutral-400 hover:text-[#efe7dd] hover:bg-white/[0.04]'
                }`}
              >
                <Target className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>Zielalter-Check</span>
              </button>
            </div>
            <p className="mt-2.5 px-1 text-xs leading-relaxed text-[#efe7dd]/70">
              {calcTab === 'forward'
                ? 'Berechnet aus deinem aktuellen Vermögen, deiner Sparrate und Wunsch-Ausgaben, wann dein Kapital dich trägt.'
                : 'Prüft, ob du dein Wunsch-Zielalter erreichst – und zeigt dir Lücke bzw. Puffer sowie die benötigte Soll-Sparrate.'}
            </p>
          </div>

          {/* 2. Eingabebereich */}
          <div className="grid grid-cols-1 gap-5 rounded-xl border border-white/10 bg-[#1a1a1a]/55 p-4 sm:p-5">
            {/* Zielalter-Eingabe (nur im Zielalter-Check sichtbar, prominent oben) */}
            {calcTab === 'targetAge' && (
              <>
                <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/65 p-3.5 sm:p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="freiheit-target-age-input"
                        className="text-xs sm:text-sm font-semibold text-[#efe7dd]"
                      >
                        Gewünschtes Zielalter
                      </label>
                      <span className="rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                        in {targetAgeResult.horizonYears}{' '}
                        {targetAgeResult.horizonYears === 1 ? 'Jahr' : 'Jahren'}
                      </span>
                    </div>
                    <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-[#e0937a]/45 bg-[#111111] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                      <input
                        id="freiheit-target-age-input"
                        type="text"
                        inputMode="numeric"
                        value={targetAgeInput}
                        onChange={(e) => handleTargetAgeText(e.target.value)}
                        onBlur={() => updateTargetAge(targetAge)}
                        aria-label="Gewünschtes Zielalter in Jahren"
                        className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none"
                      />
                      <span className="ml-1.5 text-xs font-medium text-neutral-400">
                        Jahre
                      </span>
                    </div>
                  </div>
                  <input
                    id="freiheit-target-age-slider"
                    type="range"
                    min={minTargetAge}
                    max={LIMITS.targetAge.max}
                    step={LIMITS.targetAge.step}
                    value={targetAge}
                    onChange={(e) => updateTargetAge(Number(e.target.value))}
                    aria-label="Zielalter Schieberegler"
                    aria-valuetext={`${targetAge} Jahre`}
                    className="yagibasan-slider"
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${targetAgeFillPercent}%, #1a1a1a ${targetAgeFillPercent}%, #1a1a1a 100%)`,
                    }}
                  />
                  <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500 tabular-nums">
                    <span className="absolute left-0 top-0 whitespace-nowrap">
                      {minTargetAge} J.
                    </span>
                    {LIMITS.targetAge.max - minTargetAge >= 8 && (
                      <span
                        className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                        style={{
                          left: sliderThumbCenterLeft(
                            midTargetAgeTick,
                            minTargetAge,
                            LIMITS.targetAge.max
                          ),
                        }}
                      >
                        {midTargetAgeTick} J.
                      </span>
                    )}
                    <span className="absolute right-0 top-0 whitespace-nowrap">
                      {LIMITS.targetAge.max} J.
                    </span>
                  </div>
                </div>
              </>
            )}

            {/* Gewünschte monatliche Netto-Ausgaben */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="freiheit-expenses-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Gewünschte monatliche Netto-Ausgaben
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="freiheit-expenses-input"
                    type="text"
                    inputMode="numeric"
                    value={expensesInput}
                    onChange={(e) => handleExpensesText(e.target.value)}
                    onBlur={() => updateExpenses(monthlyExpenses)}
                    aria-label="Gewünschte monatliche Netto-Ausgaben in Euro"
                    className="w-20 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 text-xs font-semibold text-neutral-400">
                    €/Mt.
                  </span>
                </div>
              </div>
              <input
                id="freiheit-expenses-slider"
                type="range"
                min={LIMITS.monthlyExpenses.min}
                max={LIMITS.monthlyExpenses.max}
                step={LIMITS.monthlyExpenses.step}
                value={monthlyExpenses}
                onChange={(e) => updateExpenses(Number(e.target.value))}
                aria-label="Monatliche Netto-Ausgaben Schieberegler"
                aria-valuetext={`${formatEuro(monthlyExpenses)} pro Monat`}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${expensesFillPercent}%, #0a0a0a ${expensesFillPercent}%, #0a0a0a 100%)`,
                }}
              />
              <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                <span className="absolute left-0 top-0 whitespace-nowrap">
                  500 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      2500,
                      LIMITS.monthlyExpenses.min,
                      LIMITS.monthlyExpenses.max
                    ),
                  }}
                >
                  2.500 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(
                      5000,
                      LIMITS.monthlyExpenses.min,
                      LIMITS.monthlyExpenses.max
                    ),
                  }}
                >
                  5.000 €
                </span>
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  10.000 €
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Aktuelles Vermögen (gestaffelte 250-Schritte-Skala) */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="freiheit-wealth-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Aktuelles Vermögen
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="freiheit-wealth-input"
                    type="text"
                    inputMode="numeric"
                    value={wealthInput}
                    onChange={(e) => handleWealthText(e.target.value)}
                    onBlur={() => updateWealth(currentWealth)}
                    aria-label="Aktuelles Vermögen in Euro"
                    className="w-24 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 text-xs font-semibold text-neutral-400">
                    €
                  </span>
                </div>
              </div>
              <input
                id="freiheit-wealth-slider"
                type="range"
                min={0}
                max={MAX_WEALTH_INDEX}
                step={1}
                value={wealthSliderIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  updateWealth(WEALTH_STEPS[idx] ?? 0);
                }}
                aria-label="Aktuelles Vermögen Schieberegler"
                aria-valuetext={formatEuro(currentWealth)}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${wealthFillPercent}%, #0a0a0a ${wealthFillPercent}%, #0a0a0a 100%)`,
                }}
              />
              <div className="relative mt-1.5 h-4 text-[10px] sm:text-[11px] text-neutral-500">
                <span className="absolute left-0 top-0 whitespace-nowrap">
                  0 €
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(50, 0, MAX_WEALTH_INDEX),
                  }}
                >
                  25k
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(100, 0, MAX_WEALTH_INDEX),
                  }}
                >
                  100k
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(150, 0, MAX_WEALTH_INDEX),
                  }}
                >
                  250k
                </span>
                <span
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                  style={{
                    left: sliderThumbCenterLeft(200, 0, MAX_WEALTH_INDEX),
                  }}
                >
                  500k
                </span>
                <span className="absolute right-0 top-0 whitespace-nowrap">
                  1 Mio.
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Monatliche Sparrate */}
            <div>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="freiheit-savings-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  {calcTab === 'targetAge'
                    ? 'Aktuelle monatliche Sparrate'
                    : 'Monatliche Sparrate'}
                </label>
                <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                  <input
                    id="freiheit-savings-input"
                    type="text"
                    inputMode="numeric"
                    value={savingsInput}
                    onChange={(e) => handleSavingsText(e.target.value)}
                    onBlur={() => updateSavings(monthlySavings)}
                    aria-label="Monatliche Sparrate in Euro"
                    className="w-20 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 text-xs font-semibold text-neutral-400">
                    €/Mt.
                  </span>
                </div>
              </div>
              <input
                id="freiheit-savings-slider"
                type="range"
                min={LIMITS.monthlySavings.min}
                max={LIMITS.monthlySavings.max}
                step={LIMITS.monthlySavings.step}
                value={monthlySavings}
                onChange={(e) => updateSavings(Number(e.target.value))}
                aria-label="Monatliche Sparrate Schieberegler"
                aria-valuetext={`${formatEuro(monthlySavings)} pro Monat`}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${savingsFillPercent}%, #0a0a0a ${savingsFillPercent}%, #0a0a0a 100%)`,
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
                      1000,
                      LIMITS.monthlySavings.min,
                      LIMITS.monthlySavings.max
                    ),
                  }}
                >
                  1.000 €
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

            {/* Alter & Erwartete Rendite p.a. */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Alter */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="freiheit-age-input"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Aktuelles Alter
                  </label>
                  <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                    <input
                      id="freiheit-age-input"
                      type="text"
                      inputMode="numeric"
                      value={ageInput}
                      onChange={(e) => handleAgeText(e.target.value)}
                      onBlur={() => updateAge(age)}
                      aria-label="Aktuelles Alter in Jahren"
                      className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#efe7dd] tabular-nums outline-none"
                    />
                    <span className="ml-1.5 text-xs font-medium text-neutral-400">
                      Jahre
                    </span>
                  </div>
                </div>
                <input
                  id="freiheit-age-slider"
                  type="range"
                  min={LIMITS.age.min}
                  max={LIMITS.age.max}
                  step={LIMITS.age.step}
                  value={age}
                  onChange={(e) => updateAge(Number(e.target.value))}
                  aria-label="Aktuelles Alter Schieberegler"
                  aria-valuetext={`${age} Jahre`}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${ageFillPercent}%, #0a0a0a ${ageFillPercent}%, #0a0a0a 100%)`,
                  }}
                />
                <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500">
                  <span className="absolute left-0 top-0 whitespace-nowrap">
                    16 J.
                  </span>
                  <span
                    className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                    style={{
                      left: sliderThumbCenterLeft(
                        35,
                        LIMITS.age.min,
                        LIMITS.age.max
                      ),
                    }}
                  >
                    35 J.
                  </span>
                  <span className="absolute right-0 top-0 whitespace-nowrap">
                    70 J.
                  </span>
                </div>
              </div>

              {/* Erwartete Rendite p.a. */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="freiheit-return-input"
                    className="text-xs sm:text-sm font-medium text-neutral-200"
                  >
                    Erwartete Rendite p.a.
                  </label>
                  <div className="flex min-h-[44px] sm:min-h-0 items-center rounded-lg border border-white/15 bg-[#0a0a0a] px-2.5 py-1.5 focus-within:border-[#e0937a]">
                    <input
                      id="freiheit-return-input"
                      type="text"
                      inputMode="decimal"
                      value={returnInput}
                      onChange={(e) => handleReturnText(e.target.value)}
                      onBlur={() => updateReturn(annualReturn)}
                      aria-label="Erwartete Rendite pro Jahr in Prozent"
                      className="w-12 bg-transparent text-right text-base sm:text-lg font-bold text-[#e0937a] tabular-nums outline-none"
                    />
                    <span className="ml-1 text-xs font-semibold text-neutral-400">
                      %
                    </span>
                  </div>
                </div>
                <input
                  id="freiheit-return-slider"
                  type="range"
                  min={LIMITS.annualReturn.min}
                  max={LIMITS.annualReturn.max}
                  step={LIMITS.annualReturn.step}
                  value={annualReturn}
                  onChange={(e) => updateReturn(Number(e.target.value))}
                  aria-label="Erwartete Rendite Schieberegler"
                  aria-valuetext={formatPercent(annualReturn)}
                  className="yagibasan-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${returnFillPercent}%, #0a0a0a ${returnFillPercent}%, #0a0a0a 100%)`,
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

            {/* Entnahme-Modus: 2 saubere Auswahl-Karten + wählbare Entnahmequote im Kapitalerhalt-Modus */}
            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-medium text-neutral-200">
                Entnahme-Modus
              </p>
              <div
                role="radiogroup"
                aria-label="Entnahme-Modus wählen"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={withdrawalMode === 'perpetual'}
                  onClick={() => setWithdrawalMode('perpetual')}
                  className={`flex min-h-[44px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-all duration-200 cursor-pointer ${
                    withdrawalMode === 'perpetual'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.12] shadow-[0_0_20px_rgba(224,147,122,0.14)]'
                      : 'border-white/10 bg-[#0a0a0a]/75 hover:border-[#e0937a]/45'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#efe7dd]">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-[#e0937a]" />
                      <span>Kapitalerhalt</span>
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums ${
                        withdrawalMode === 'perpetual'
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/20 text-[#e0937a]'
                          : 'border-white/10 bg-white/5 text-neutral-400'
                      }`}
                    >
                      {withdrawalRateLabel}-Regel
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
                    Dein Grundkapital bleibt langfristig erhalten – du lebst von
                    der laufenden Entnahme ({withdrawalRateLabel} p.a.).
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={withdrawalMode === 'depletion'}
                  onClick={() => setWithdrawalMode('depletion')}
                  className={`flex min-h-[44px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-all duration-200 cursor-pointer ${
                    withdrawalMode === 'depletion'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.12] shadow-[0_0_20px_rgba(224,147,122,0.14)]'
                      : 'border-white/10 bg-[#0a0a0a]/75 hover:border-[#e0937a]/45'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#efe7dd]">
                      <TrendingDown className="h-4 w-4 shrink-0 text-[#e0937a]" />
                      <span>Kapitalverzehr</span>
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums ${
                        withdrawalMode === 'depletion'
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/20 text-[#e0937a]'
                          : 'border-white/10 bg-white/5 text-neutral-400'
                      }`}
                    >
                      bis Alter {DEPLETION_END_AGE}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-400">
                    Dein Kapital wird über ca. {activeDepletionYears} Jahre
                    planmäßig verbraucht – geringeres Zielvermögen nötig.
                  </p>
                </button>
              </div>

              {/* Wählbare Entnahmequote im Kapitalerhalt-Modus */}
              {withdrawalMode === 'perpetual' && (
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3 sm:p-3.5">
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <label
                        htmlFor="freiheit-withdrawal-rate-input"
                        className="text-xs font-medium text-neutral-200"
                      >
                        Entnahmequote p.a.
                      </label>
                      <p className="text-[11px] text-neutral-500">
                        Zielkapital = Jahresausgaben ÷ Entnahmequote
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Entnahmequote Schnellwahl"
                      className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2"
                    >
                      {WITHDRAWAL_RATE_PRESETS.map((rate) => {
                        const isActive =
                          Math.abs(withdrawalRate - rate) < 0.001;
                        return (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => selectWithdrawalPreset(rate)}
                            aria-pressed={isActive}
                            className={`inline-flex min-h-[44px] sm:min-h-[38px] w-full items-center justify-center rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap tabular-nums transition cursor-pointer ${
                              isActive
                                ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] shadow-[0_0_12px_rgba(224,147,122,0.18)]'
                                : 'border-white/10 bg-[#141414] text-neutral-400 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                            }`}
                          >
                            {formatPercent(rate, 1, 1)}
                          </button>
                        );
                      })}

                      <div
                        className={`flex min-h-[44px] sm:min-h-[38px] w-full items-center justify-between rounded-lg border px-2.5 transition focus-within:border-[#e0937a] ${
                          isCustomWithdrawalActive
                            ? 'border-[#e0937a] bg-[#e0937a]/15 shadow-[0_0_12px_rgba(224,147,122,0.18)]'
                            : 'border-white/15 bg-[#111111]'
                        }`}
                      >
                        <span className="text-[11px] font-medium text-neutral-400 whitespace-nowrap">
                          Eigene
                        </span>
                        <div className="flex items-center">
                          <input
                            id="freiheit-withdrawal-rate-input"
                            type="text"
                            inputMode="decimal"
                            placeholder="3,2"
                            value={customWithdrawalInput}
                            onChange={(e) =>
                              handleWithdrawalRateText(e.target.value)
                            }
                            onBlur={handleCustomWithdrawalBlur}
                            aria-label="Eigene Entnahmequote pro Jahr in Prozent"
                            className="w-10 bg-transparent text-right text-xs sm:text-sm font-bold text-[#e0937a] placeholder:font-normal placeholder:text-neutral-600 tabular-nums outline-none"
                          />
                          <span className="ml-0.5 text-xs font-semibold text-neutral-400">
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Optionaler Toggle: Steuern einrechnen */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-3.5 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-medium text-[#efe7dd]">
                    Steuern einrechnen
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-neutral-400 whitespace-nowrap">
                    Modellannahme
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">
                  Berücksichtigt ca. 18,5 % effektive ETF-Abgeltungssteuer (inkl.
                  Soli &amp; 30 % Teilfreistellung) als grobe Orientierung.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeTaxes}
                aria-label="Steuern als Modellannahme einrechnen"
                onClick={() => setIncludeTaxes((prev) => !prev)}
                className="flex min-h-[44px] min-w-[48px] shrink-0 items-center justify-center cursor-pointer"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-200 ${
                    includeTaxes
                      ? 'border-[#e0937a] bg-[#e0937a]/25'
                      : 'border-white/20 bg-[#141414]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform duration-200 ${
                      includeTaxes
                        ? 'translate-x-5 bg-[#e0937a]'
                        : 'translate-x-1 bg-neutral-400'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* 3. Ergebnisbereich */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/50 bg-gradient-to-b from-[#1a1a1a] via-[#111111] to-[#0a0a0a] p-5 sm:p-7 shadow-[0_16px_50px_rgba(0,0,0,0.65)]">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#e0937a]/[0.12] blur-3xl" />

            <div className="relative z-10 space-y-5">
              {calcTab === 'forward' ? (
                <>
                  {/* Vorwärts-Ansicht: Kopfzeile Ergebnis */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-[#e0937a]">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>Zeit bis zur finanziellen Freiheit</span>
                      </span>
                      <div className="mt-1.5 font-serif-elegant text-3xl sm:text-5xl font-bold tracking-tight text-[#efe7dd] tabular-nums">
                        {formatDurationLabel(
                          forwardResult.monthsToGoal,
                          forwardResult.alreadyReached
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 py-1 text-xs font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                        <span>Zielalter:</span>
                        <span className="text-[#efe7dd]">
                          {forwardResult.targetAgeRounded !== null
                            ? `${forwardResult.targetAgeRounded} Jahre`
                            : `> ${age + MAX_SIMULATION_YEARS} J.`}
                        </span>
                      </span>
                      <span className="inline-flex items-center rounded-full border border-white/10 bg-[#0a0a0a]/80 px-2.5 py-1 text-[11px] font-medium text-neutral-300 tabular-nums whitespace-nowrap">
                        Faktor {formatMultiplier(forwardResult.multiplier)}
                      </span>
                    </div>
                  </div>

                  {/* 3 Kernkennzahlen-Kacheln */}
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-2.5">
                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-3.5 py-2.5 sm:p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        Zielvermögen
                      </p>
                      <p className="mt-0.5 sm:mt-1 text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {formatEuro(fwdTargetWealth)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-500">
                        {withdrawalMode === 'perpetual'
                          ? `${withdrawalRateLabel}-Regel`
                          : `Verzehr (${forwardResult.depletionYears} J.)`}
                        {includeTaxes ? ' · inkl. Steuer' : ''}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-3.5 py-2.5 sm:p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        Passives Netto / Mt.
                      </p>
                      <p className="mt-0.5 sm:mt-1 text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                        {formatEuro(fwdPassiveMonthlyNet)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-500 tabular-nums">
                        {formatEuro(fwdPassiveMonthlyNet * 12)} / Jahr
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-3.5 py-2.5 sm:p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        Multiplikator
                      </p>
                      <p className="mt-0.5 sm:mt-1 text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                        {formatMultiplier(forwardResult.multiplier)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-500 tabular-nums">
                        auf {formatEuro(fwdContributions)} Einsatz
                      </p>
                    </div>
                  </div>

                  {/* Fortschrittsbalken zum Zielvermögen */}
                  <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/70 p-3.5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-neutral-300">
                        Fortschritt zum Zielvermögen
                      </span>
                      <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {formatPercent(forwardResult.progressPercent, 1)}{' '}
                        erreicht
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                        style={{
                          width: `${Math.max(forwardResult.progressPercent > 0 ? 2 : 0, forwardResult.progressPercent)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400 tabular-nums">
                      <span>Heute: {formatEuro(roundedCurrentWealth)}</span>
                      <span>
                        {forwardResult.alreadyReached
                          ? 'Freiheitsziel bereits übertroffen'
                          : `Noch ${formatEuro(fwdRemaining)} bis zum Ziel`}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Zielalter-Check (Rückwärts-Ansicht): Klare KPI-Hierarchie (Soll vs. Ist) */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-[#e0937a]">
                        <Target className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Benötigte Soll-Sparrate bis Alter{' '}
                          {targetAgeResult.safeTargetAge}
                        </span>
                      </span>
                      <div className="mt-1.5 font-serif-elegant text-3xl sm:text-5xl font-bold tracking-tight text-[#efe7dd] tabular-nums">
                        {formatEuro(taRequiredSavings)}
                        <span className="ml-1.5 font-['Montserrat',sans-serif] text-base sm:text-xl font-semibold text-neutral-400">
                          / Mt.
                        </span>
                      </div>
                      <p className="mt-2 inline-flex flex-wrap items-center gap-x-1.5 rounded-lg border border-white/10 bg-[#0a0a0a]/80 px-2.5 py-1 text-[11px] sm:text-xs font-medium text-neutral-300 tabular-nums">
                        <span>{taHeadlineComparisonText}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums whitespace-nowrap ${
                          taIsGoalMet
                            ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#e0937a]'
                            : 'border-white/15 bg-[#0a0a0a]/85 text-[#efe7dd]'
                        }`}
                      >
                        <span>{taIsGoalMet ? 'Puffer:' : 'Lücke:'}</span>
                        <span
                          className={
                            taIsGoalMet ? 'text-[#efe7dd]' : 'text-[#e0937a]'
                          }
                        >
                          {formatSignedEuro(taGapOrBuffer)}
                        </span>
                      </span>
                      <span className="inline-flex items-center rounded-full border border-white/10 bg-[#0a0a0a]/80 px-2.5 py-1 text-[11px] font-medium text-neutral-300 tabular-nums whitespace-nowrap">
                        {targetAgeResult.horizonYears}{' '}
                        {targetAgeResult.horizonYears === 1 ? 'Jahr' : 'Jahre'}
                      </span>
                    </div>
                  </div>

                  {/* 4 Ergebnis-Karten für Zielalter-Check (konsistente gerundete Werte) */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        Benötigtes Kapital (Alter{' '}
                        {targetAgeResult.safeTargetAge})
                      </p>
                      <p className="mt-1 text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {formatEuro(taTargetWealth)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-500">
                        {withdrawalMode === 'perpetual'
                          ? `${withdrawalRateLabel}-Regel`
                          : `Verzehr (${targetAgeResult.depletionYears} J.)`}
                        {includeTaxes ? ' · inkl. Steuer' : ''}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        Projiziertes Vermögen (Alter{' '}
                        {targetAgeResult.safeTargetAge})
                      </p>
                      <p className="mt-1 text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                        {formatEuro(taProjectedWealth)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-500 tabular-nums">
                        mit aktueller Rate ({formatEuro(roundedCurrentSavings)}
                        /Mt.) bei {formatPercent(annualReturn)} p.a.
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        {taIsGoalMet
                          ? 'Puffer zum Zielalter'
                          : 'Lücke zum Zielalter'}
                      </p>
                      <p
                        className={`mt-1 text-lg sm:text-xl font-bold tabular-nums whitespace-nowrap ${
                          taIsGoalMet ? 'text-[#e0937a]' : 'text-[#efe7dd]'
                        }`}
                      >
                        {formatSignedEuro(taGapOrBuffer)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-500">
                        {taIsGoalMet
                          ? 'Zielvermögen übertroffen'
                          : 'Fehlendes Kapital mit aktueller Sparrate'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#e0937a]/35 bg-[#0a0a0a]/85 p-3.5">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        Benötigte Soll-Sparrate / Mt.
                      </p>
                      <p className="mt-1 text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {formatEuro(taRequiredSavings)}
                      </p>
                      <p className="mt-0.5 text-[10px] sm:text-[11px] text-neutral-400 tabular-nums">
                        {taCardDeltaText}
                      </p>
                    </div>
                  </div>

                  {/* Fortschrittsbalken Zieldeckung zum Zielalter */}
                  <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/70 p-3.5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-neutral-300">
                        Projizierte Zieldeckung mit Alter{' '}
                        {targetAgeResult.safeTargetAge}
                      </span>
                      <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {formatPercent(targetAgeResult.coveragePercent, 1)}{' '}
                        gedeckt
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                        style={{
                          width: `${Math.max(targetAgeResult.coveragePercent > 0 ? 2 : 0, targetAgeResult.coveragePercent)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400 tabular-nums">
                      <span>Projiziert: {formatEuro(taProjectedWealth)}</span>
                      <span>Ziel: {formatEuro(taTargetWealth)}</span>
                    </div>
                  </div>
                </>
              )}

              {/* Großer, lesbarer Responsiv-Chart (HTML-Achsen 11–12px + non-scaling SVG-Plot) */}
              <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3 sm:p-4">
                <div className="mb-3">
                  <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.16em] text-[#efe7dd]">
                    {calcTab === 'forward'
                      ? `Kapitalverlauf (Jahr 1 bis ${activeChartYears})`
                      : `Verlauf bis Zielalter ${targetAgeResult.safeTargetAge} (${activeChartYears} J.)`}
                  </h3>
                </div>

                {/* Plot-Bereich mit echter h-60 / sm:h-72 Höhe & klaren 11–12px Y-Achsen-Labels */}
                <div className="flex h-60 sm:h-72 items-stretch gap-2 sm:gap-2.5">
                  <div className="flex w-12 sm:w-14 shrink-0 flex-col justify-between py-0.5 text-right text-[11px] sm:text-xs font-medium text-neutral-400 tabular-nums select-none">
                    <span className="whitespace-nowrap leading-none">
                      {formatAxisEuro(maxChartValue)}
                    </span>
                    <span className="whitespace-nowrap leading-none">
                      {formatAxisEuro(maxChartValue * 0.5)}
                    </span>
                    <span className="whitespace-nowrap leading-none">0 €</span>
                  </div>

                  <div
                    className="relative flex-1 min-w-0 h-full"
                    onMouseLeave={() => setHoveredYear(null)}
                  >
                    <svg
                      viewBox={`0 0 ${plotSvgWidth} ${plotSvgHeight}`}
                      preserveAspectRatio="none"
                      className="block h-full w-full select-none"
                      role="img"
                      aria-label={`Gestapelter Kapitalverlauf über ${activeChartYears} Jahre mit Zielvermögen von ${formatEuro(activeTargetWealthRounded)}`}
                    >
                      {/* Dezente horizontale Hilfslinien */}
                      {[0, 0.5, 1].map((fraction) => {
                        const y = plotSvgHeight * (1 - fraction);
                        return (
                          <line
                            key={fraction}
                            x1={0}
                            x2={plotSvgWidth}
                            y1={y}
                            y2={y}
                            stroke="rgba(255,255,255,0.09)"
                            strokeWidth={1}
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })}

                      {/* Gestapelte Balken: Einzahlungen (Creme/Grau) + Wertzuwachs (Kupfer) */}
                      {activeSeries.map((point, index) => {
                        const slotX = index * slotWidth;
                        const barX = slotX + (slotWidth - barWidth) / 2;

                        const contribHeight =
                          (Math.max(0, point.contributions) / maxChartValue) *
                          plotSvgHeight;
                        const positiveGain = Math.max(0, point.gain);
                        const gainHeight =
                          (positiveGain / maxChartValue) * plotSvgHeight;
                        const totalHeight = Math.min(
                          plotSvgHeight,
                          contribHeight + gainHeight
                        );

                        const contribY = plotSvgHeight - contribHeight;
                        const gainY = plotSvgHeight - totalHeight;

                        const isActive = activeTooltipYear === point.year;
                        const isHighlightedPoint =
                          highlightedChartYear === point.year;

                        return (
                          <g key={point.year}>
                            {contribHeight > 0 && (
                              <rect
                                x={barX}
                                y={contribY}
                                width={barWidth}
                                height={contribHeight}
                                fill={
                                  isActive
                                    ? 'rgba(239, 231, 221, 0.8)'
                                    : 'rgba(239, 231, 221, 0.42)'
                                }
                              />
                            )}

                            {gainHeight > 0 && (
                              <rect
                                x={barX}
                                y={gainY}
                                width={barWidth}
                                height={Math.max(0, contribY - gainY)}
                                fill={isActive ? '#f0a68d' : '#e0937a'}
                              />
                            )}

                            {/* Dezente vertikale Verbindungslinie zwischen Zielalter-Balken & Ziellinie */}
                            {calcTab === 'targetAge' && isHighlightedPoint && (
                              <line
                                x1={barX + barWidth / 2}
                                x2={barX + barWidth / 2}
                                y1={Math.min(targetLineSvgY, gainY)}
                                y2={Math.max(targetLineSvgY, gainY)}
                                stroke="#e0937a"
                                strokeWidth={1.5}
                                strokeDasharray="3 3"
                                opacity={0.85}
                                vectorEffect="non-scaling-stroke"
                                pointerEvents="none"
                              />
                            )}

                            {/* Vollflächige Hitbox für stabiles Hover/Tap ohne Flackern */}
                            <rect
                              x={slotX}
                              y={0}
                              width={slotWidth}
                              height={plotSvgHeight}
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredYear(point.year)}
                              onClick={() =>
                                setSelectedYear((prev) =>
                                  prev === point.year ? null : point.year
                                )
                              }
                            />
                          </g>
                        );
                      })}

                      {/* Gestrichelte Ziel-Linie */}
                      <line
                        x1={0}
                        x2={plotSvgWidth}
                        y1={targetLineSvgY}
                        y2={targetLineSvgY}
                        stroke="#efe7dd"
                        strokeWidth={1.5}
                        strokeDasharray="5 4"
                        opacity={0.88}
                        vectorEffect="non-scaling-stroke"
                        pointerEvents="none"
                      />
                    </svg>

                    {/* Scharfes HTML-Label für die gestrichelte Ziellinie (mit Puffer nach oben) */}
                    <div
                      className="pointer-events-none absolute left-1.5 -translate-y-full pb-1.5"
                      style={{ top: `${targetLineTopPct}%` }}
                    >
                      <span className="inline-flex items-center rounded-md border border-[#e0937a]/55 bg-[#111111]/95 px-2 py-0.5 text-[11px] sm:text-xs font-semibold text-[#efe7dd] shadow-[0_2px_10px_rgba(0,0,0,0.65)] tabular-nums whitespace-nowrap">
                        Ziel: {formatAxisEuro(activeTargetWealthRounded)}
                      </span>
                    </div>

                    {/* Runder Ziel- bzw. Zielalter-Marker (nicht verzerrt) */}
                    {markerLeftPct !== null && markerTopPct !== null && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#e0937a] bg-[#efe7dd] shadow-[0_0_10px_rgba(224,147,122,0.75)]"
                        style={{
                          left: `${markerLeftPct}%`,
                          top: `${markerTopPct}%`,
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* Klare, lesbare HTML-X-Achse (Mobile: 3 Marken Start / Mitte / Zielalter; Web: 3–4 Marken) */}
                <div className="mt-2 flex items-center justify-between pl-14 sm:pl-16 text-[11px] sm:text-xs font-medium text-neutral-400 tabular-nums select-none">
                  <span className="whitespace-nowrap">1 J.</span>
                  {activeChartYears >= 12 && (
                    <span className="hidden sm:inline whitespace-nowrap">
                      {Math.max(2, Math.round(activeChartYears * 0.33))} J.
                    </span>
                  )}
                  <span className="whitespace-nowrap">
                    {activeChartYears >= 12 ? (
                      <>
                        <span className="sm:hidden">{midChartYear} J.</span>
                        <span className="hidden sm:inline">
                          {Math.min(
                            activeChartYears - 1,
                            Math.round(activeChartYears * 0.67)
                          )}{' '}
                          J.
                        </span>
                      </>
                    ) : (
                      `${midChartYear} J.`
                    )}
                  </span>
                  <span
                    className={`whitespace-nowrap ${
                      calcTab === 'targetAge'
                        ? 'font-semibold text-[#e0937a]'
                        : 'text-neutral-300'
                    }`}
                  >
                    {calcTab === 'targetAge'
                      ? `Alter ${targetAgeResult.safeTargetAge}`
                      : `${activeChartYears} J.`}
                  </span>
                </div>

                {/* Live Hover-/Tap-Detailzeile unterhalb des Charts (stabil ohne Layout-Springen) */}
                <div
                  aria-live="polite"
                  className="mt-3 flex min-h-[68px] sm:min-h-[52px] items-center rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-[11px] sm:text-xs"
                >
                  {activePoint ? (
                    <div className="flex w-full flex-col gap-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="font-semibold text-[#efe7dd] tabular-nums">
                          Jahr {activePoint.year} (Alter {activePoint.age}):{' '}
                          <span className="text-[#e0937a]">
                            {formatEuro(activePoint.totalBalance)}
                          </span>
                        </span>
                        <span className="text-neutral-400 tabular-nums">
                          {formatPercent(
                            Math.min(999, activePoint.progressPercent),
                            0
                          )}{' '}
                          vom Ziel
                        </span>
                      </div>
                      <div className="text-neutral-400 tabular-nums">
                        Einzahlungen {formatEuro(activePoint.contributions)} ·
                        Wertzuwachs{' '}
                        <span className="text-[#e0937a]">
                          {formatSignedEuro(activePoint.gain)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2 text-neutral-400">
                      <span>
                        Tippe oder fahre über einen Balken für Jahresdetails.
                      </span>
                      {calcTab === 'forward' ? (
                        forwardResult.goalHitYear !== null && (
                          <span className="text-[11px] text-[#e0937a]/90 tabular-nums">
                            Ziel erreicht in Jahr {forwardResult.goalHitYear}
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] text-[#e0937a]/90 tabular-nums">
                          Zielalter {targetAgeResult.safeTargetAge} (Jahr{' '}
                          {targetAgeResult.horizonYears})
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Kompakte Chart-Legende */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#efe7dd]/50" />
                      Einzahlungen
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a]" />
                      Wertzuwachs
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-neutral-300">
                      <span className="inline-block w-3.5 border-t border-dashed border-[#efe7dd]" />
                      Zielkapital
                    </span>
                    {calcTab === 'targetAge' && (
                      <span className="inline-flex items-center gap-1.5 text-neutral-300 tabular-nums">
                        <span className="h-2.5 w-2.5 rounded-full border border-[#e0937a] bg-[#efe7dd]" />
                        Zielalter {targetAgeResult.safeTargetAge}
                      </span>
                    )}
                  </div>
                </div>

                {/* Aufklappbare Jahrestabelle (standardmäßig eingeklappt) */}
                <div className="mt-3.5 border-t border-white/10 pt-3.5">
                  <button
                    type="button"
                    onClick={() => setIsTableOpen((prev) => !prev)}
                    aria-expanded={isTableOpen}
                    aria-controls="freiheit-yearly-table-panel"
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141414] px-3 sm:px-3.5 py-2.5 text-left text-xs font-semibold text-[#efe7dd] transition hover:border-[#e0937a]/50 hover:bg-[#1a1a1a] cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="whitespace-nowrap">
                        {isTableOpen
                          ? 'Jahrestabelle ausblenden'
                          : 'Jahrestabelle einblenden'}
                      </span>
                      <span className="rounded-full border border-white/10 bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-medium text-neutral-400 tabular-nums whitespace-nowrap">
                        1–{activeChartYears} J.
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
                      id="freiheit-yearly-table-panel"
                      className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#0d0d0d]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-white/10 bg-[#141414]/80 px-2.5 py-2 sm:px-3.5 text-[10px] sm:text-[11px] text-neutral-400">
                        <span>{modeLabel}</span>
                        <span className="text-[#e0937a] tabular-nums whitespace-nowrap">
                          Ziel: {formatEuro(activeTargetWealthRounded)}
                        </span>
                      </div>
                      <div className="yagibasan-table-scroll max-h-[320px] overflow-y-auto overflow-x-hidden">
                        <table className="w-full table-fixed border-collapse text-right tabular-nums">
                          <thead className="sticky top-0 z-10 bg-[#141414] text-[9.5px] sm:text-[11px] font-semibold text-neutral-400">
                            <tr className="border-b border-white/10">
                              <th
                                scope="col"
                                className="w-[14%] px-1 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
                              >
                                Jahr
                              </th>
                              <th
                                scope="col"
                                className="w-[28%] px-1 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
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
                                className="w-[30%] pl-1 pr-2 py-2 sm:px-3 sm:py-2.5 text-right font-semibold"
                              >
                                Wertzuwachs
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 text-[10.5px] sm:text-xs">
                            {activeSeries.map((point) => {
                              const isHighlightedRow =
                                highlightedChartYear === point.year;
                              return (
                                <tr
                                  key={point.year}
                                  className={`transition-colors ${
                                    isHighlightedRow
                                      ? 'bg-[#e0937a]/[0.1]'
                                      : 'hover:bg-white/[0.025]'
                                  }`}
                                >
                                  <td className="px-1 py-2 sm:px-3 sm:py-2.5 text-right font-medium text-neutral-300 whitespace-nowrap">
                                    {isHighlightedRow && (
                                      <span
                                        title={
                                          calcTab === 'targetAge'
                                            ? `Zielalter ${point.age}`
                                            : 'Zielvermögen erreicht'
                                        }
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

          {/* 1-Zeilen-Fazit unter der Ergebniskarte (exakt dieselben gerundeten Werte) */}
          <div className="rounded-xl border border-white/10 bg-[#1a1a1a]/65 px-4 py-3 text-xs sm:text-sm leading-relaxed text-neutral-300">
            {calcTab === 'forward' ? (
              forwardResult.alreadyReached ? (
                <>
                  Dein aktuelles Vermögen von{' '}
                  <span className="font-semibold text-[#efe7dd] tabular-nums">
                    {formatEuro(roundedCurrentWealth)}
                  </span>{' '}
                  trägt bereits heute rund{' '}
                  <span className="font-semibold text-[#e0937a] tabular-nums">
                    {formatEuro(fwdPassiveMonthlyNet)} / Monat
                  </span>{' '}
                  im Modus {modeLabel}
                  {includeTaxes ? ' (inkl. Steuer-Modellannahme)' : ''}.
                </>
              ) : forwardResult.reachedWithinHorizon &&
                forwardResult.targetAgeRounded !== null ? (
                <>
                  Mit{' '}
                  <span className="font-semibold text-[#efe7dd] tabular-nums">
                    {formatEuro(roundedCurrentSavings)} / Mt.
                  </span>{' '}
                  bei{' '}
                  <span className="font-semibold text-[#efe7dd] tabular-nums">
                    {formatPercent(annualReturn)} p.a.
                  </span>{' '}
                  erreichst du{' '}
                  <span className="font-semibold text-[#e0937a] tabular-nums">
                    {formatEuro(fwdTargetWealth)}
                  </span>{' '}
                  {formatDurationLong(forwardResult.monthsToGoal, false)} (mit{' '}
                  <span className="font-semibold text-[#efe7dd] tabular-nums">
                    {forwardResult.targetAgeRounded} Jahren
                  </span>
                  ){includeTaxes ? ' – inkl. Steuer-Modellannahme.' : '.'}
                </>
              ) : (
                <>
                  Mit den aktuellen Werten liegt dein Ziel von{' '}
                  <span className="font-semibold text-[#e0937a] tabular-nums">
                    {formatEuro(fwdTargetWealth)}
                  </span>{' '}
                  über {MAX_SIMULATION_YEARS} Jahre entfernt – erhöhe Sparrate
                  oder Rendite oder prüfe den Modus Kapitalverzehr.
                </>
              )
            ) : taIsGoalMet ? (
              <>
                Mit deiner aktuellen Sparrate (
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {formatEuro(roundedCurrentSavings)} / Mt.
                </span>
                ) erreichst du Alter{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {targetAgeResult.safeTargetAge}
                </span>{' '}
                mit einem Puffer von{' '}
                <span className="font-semibold text-[#e0937a] tabular-nums">
                  {formatSignedEuro(taGapOrBuffer)}
                </span>{' '}
                (Soll-Sparrate:{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {formatEuro(taRequiredSavings)} / Mt.
                </span>
                ).
              </>
            ) : (
              <>
                Für Alter{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {targetAgeResult.safeTargetAge}
                </span>{' '}
                ({formatEuro(taTargetWealth)}) liegt deine benötigte
                Soll-Sparrate bei{' '}
                <span className="font-semibold text-[#e0937a] tabular-nums">
                  {formatEuro(taRequiredSavings)} / Mt.
                </span>{' '}
                (aktuell: {formatEuro(roundedCurrentSavings)} / Mt., Lücke:{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums">
                  {formatEuro(Math.abs(taGapOrBuffer))}
                </span>
                ).
              </>
            )}
          </div>

          {/* Einheitliche „Nächster Schritt“-Karte (04 → 05 Vermögens-Check + optional direkt zu 06) */}
          {(onTransferToWealthRank || onTransferToGenerationen) && (
            <div className="rounded-xl border border-[#e0937a]/25 bg-[#111] p-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e0937a]">
                      Nächster Schritt
                    </p>
                    {usesRequiredSavingsForTransfer && (
                      <span className="rounded-full border border-white/10 bg-[#0a0a0a]/80 px-2 py-0.5 text-[10px] font-medium text-neutral-300 whitespace-nowrap">
                        Zielalter-Check aktiv
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Vergleiche dein aktuelles Kapital von{' '}
                    <span className="font-semibold text-[#efe7dd] tabular-nums">
                      {formatEuro(roundedCurrentWealth)}
                    </span>{' '}
                    mit deiner Altersgruppe im Vermögens-Check.
                  </p>
                </div>
                {onTransferToWealthRank ? (
                  <button
                    type="button"
                    onClick={() =>
                      onTransferToWealthRank({
                        wealth: roundedCurrentWealth,
                        age,
                        monthlySavings: transferMonthlySavings,
                      })
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/65 bg-[#e0937a]/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                  >
                    <span>In Vermögens-Check</span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                ) : (
                  onTransferToGenerationen && (
                    <button
                      type="button"
                      onClick={() =>
                        onTransferToGenerationen({
                          startCapital: transferStartCapital,
                          monthlySavings: transferMonthlySavings,
                        })
                      }
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/65 bg-[#e0937a]/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                    >
                      <span>In Generationen-Rechner</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                  )
                )}
              </div>

              {onTransferToWealthRank && onTransferToGenerationen && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-neutral-400">
                  <span className="tabular-nums">
                    Generationen-Übergabe:{' '}
                    {usesRequiredSavingsForTransfer
                      ? 'Soll-Sparrate '
                      : 'aktuelle Sparrate '}
                    {formatEuro(transferMonthlySavings)} / Mt.
                    {isTransferSavingsCapped ? ' (max. 5.000 €)' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onTransferToGenerationen({
                        startCapital: transferStartCapital,
                        monthlySavings: transferMonthlySavings,
                      })
                    }
                    className="inline-flex items-center gap-1 font-medium text-[#e0937a] hover:text-[#efe7dd] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                    <span>Direkt in Generationen-Rechner</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 4. Bestands-CTAs & Ergebnis kopieren */}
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
                className="inline-flex min-h-[44px] md:col-span-2 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0a0a0a]/80 px-4 py-3 text-xs sm:text-sm font-medium text-[#efe7dd] transition hover:border-[#e0937a]/60 hover:text-[#e0937a] cursor-pointer"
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

            <p className="pt-1 text-center text-[11px] leading-relaxed text-[#efe7dd]/55">
              Hinweis: Dieser Rechner dient ausschließlich der allgemeinen
              Finanzbildung und Orientierung. Modellannahmen (u. a.
              Entnahmequote, Kapitalverzehr &amp; Steuern) stellen keine Anlage-
              oder Steuerberatung dar.
            </p>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};

export default FreiheitsRechnerModal;
