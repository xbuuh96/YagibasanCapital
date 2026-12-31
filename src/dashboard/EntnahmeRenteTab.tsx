import React, { useMemo, useState } from 'react';
import {
  Flame,
  Info,
  ChevronDown,
  ArrowRight,
  Check,
  Calendar,
  HeartPulse,
  Landmark,
  TrendingUp,
  Minus,
  Plus,
  AlertTriangle,
  Wallet,
  Activity,
  Scale,
  HeartHandshake,
  Layers,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { BucketStrategyCard } from './BucketStrategyCard';
import type { BucketRefillRule } from './BucketStrategyCard';
import {
  WithdrawalLabCard,
  buildControlledCrashSeries,
  runWithdrawalSimulation,
} from './WithdrawalLabCard';
import type {
  WdCapitalSource,
  WdReturnSource,
  WdDurationYears,
  WdStrategy,
  WdChartView,
} from './WithdrawalLabCard';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_TOOL,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  MobileCollapsibleCheckCard,
  MobileCollapsibleSection,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  getCheckStatusMeta,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const ENTNAHME_MOBILE_ZONES = [
  { id: 'entnahme-zone-01', num: '01', label: 'Freiheits-Stufen' },
  { id: 'entnahme-rentenluecke', num: '02', label: 'Rentenlücke' },
  { id: 'entnahme-zone-02', num: '03', label: '3-Töpfe & Labor' },
] as const;

export type RetirePlanMode = 'preserve' | 'deplete';

export interface RetireStateFields {
  retireSpendingToday: number;
  retireBaristaIncome: number;
  retireSwrPct: number;
  retireUseInflation: boolean;
  retireInflationPct: number;
  retireIncludeHealthInsurance: boolean;
  retireHealthInsuranceMonthly: number;
  retireExitAge: number;
  retirePensionAge: number;
  retirePensionNetToday: number;
  retireOtherIncomeToday: number;
  retirePlanMode: RetirePlanMode;
  retireEndAge: number;
  retireCreditPensionInFire: boolean;
  // Zone 02: 3-Töpfe-Puffer & Entnahme-Labor
  bucketCashYears: number;
  bucketReserveYears: number;
  bucketRefillRule: BucketRefillRule;
  wdCapitalSource: WdCapitalSource;
  wdReturnSource: WdReturnSource;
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
}

export interface RetirementConfig {
  desiredMonthlyExpenses: number;
  baristaIncome: number;
  swrPct: 3.0 | 3.5 | 4.0;
  statutoryPensionToday: number;
  retirementAge: number;
  inflationPct: number;
  bucket1Years: number;
  bucket2Years: number;
}

export interface EntnahmeRenteTabProps extends RetireStateFields {
  age: number;
  monthlyNet: number;
  monthlyFixed: number;
  startCapital: number;
  totalDebtsEuro?: number;
  nonMortgageDebtsEuro?: number;
  immobilieEuro?: number;
  netWorthEuro?: number;
  monthlySavings: number;
  targetCapital: number;
  weightedPlanReturn: number;
  onPatchRetireState: (patch: Partial<RetireStateFields>) => void;
  config: RetirementConfig;
  onChangeConfig: (next: RetirementConfig) => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  trackerDividendBridge?: {
    annualDividendEuro: number;
    monthlyDividendEuro: number;
  } | null;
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

const formatCompactK = (value: number): string => {
  const abs = Math.abs(value);
  const sign = value < 0 ? '\u2212' : '';
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)}\u00a0Mio.\u00a0€`;
  }
  if (abs >= 1000) {
    return `${sign}${Math.round(abs / 1000).toLocaleString('de-DE')}k\u00a0€`;
  }
  return `${sign}${Math.round(abs)}\u00a0€`;
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string => {
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  const sign = value < 0 ? '\u2212' : '';
  return `${sign}${absFormatted}\u00a0%`;
};

/** Barwert-Faktor einer nachschüssigen Rente über n Jahre bei Zinssatz r (stetig gegen r -> 0). */
const pvAnnuityFactor = (r: number, nYears: number): number => {
  const n = Math.max(0, nYears);
  if (n === 0) return 0;
  if (Math.abs(r) < 1e-6) return n;
  return (1 - Math.pow(1 + r, -n)) / r;
};

interface FormattedEuroInputProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
  ariaLabel: string;
  disabled?: boolean;
  id?: string;
}

const FormattedEuroInput: React.FC<FormattedEuroInputProps> = ({
  value,
  onChange,
  min = 0,
  max = 100_000,
  suffix = '€/Mt.',
  ariaLabel,
  disabled = false,
  id,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const handleFocus = () => {
    setIsFocused(true);
    setDraft(formatIntDE(Math.max(0, value)));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/[^\d]/g, '');
    if (digits === '') {
      setDraft('');
      if (min <= 0) onChange(0);
      return;
    }
    const raw = Math.min(max, Number(digits));
    setDraft(formatIntDE(raw));
    if (raw >= min) {
      onChange(clamp(raw, min, max));
    }
  };

  const commit = () => {
    setIsFocused(false);
    const digits = draft.replace(/[^\d]/g, '');
    if (digits === '') {
      onChange(clamp(min <= 0 ? 0 : value, min, max));
      return;
    }
    const committed = clamp(Number(digits), min, max);
    onChange(committed);
  };

  return (
    <div
      className={`relative flex items-center ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      }`}
    >
      <input
        id={id}
        type="text"
        inputMode="numeric"
        disabled={disabled}
        aria-label={ariaLabel}
        value={isFocused ? draft : formatIntDE(Math.max(0, value))}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-2.5 pr-12 sm:pl-3.5 sm:pr-14 text-sm font-semibold text-[#efe7dd] tabular-nums outline-none transition focus:border-[#e0937a]"
      />
      <span className="pointer-events-none absolute right-2.5 sm:right-3 text-[10px] sm:text-[11px] font-medium text-[#efe7dd]/55 tabular-nums">
        {suffix}
      </span>
    </div>
  );
};

type CheckLevel = 'positive' | 'hint' | 'caution';

interface EntnahmeCheckItem {
  id: string;
  label: string;
  value: string;
  level: CheckLevel;
  detail: string;
}

export const EntnahmeRenteTab: React.FC<EntnahmeRenteTabProps> = ({
  age,
  monthlyNet,
  monthlyFixed,
  startCapital,
  totalDebtsEuro = 0,
  nonMortgageDebtsEuro = 0,
  immobilieEuro = 0,
  netWorthEuro,
  monthlySavings,
  targetCapital,
  weightedPlanReturn,
  retireSpendingToday,
  retireBaristaIncome,
  retireSwrPct,
  retireUseInflation,
  retireInflationPct,
  retireIncludeHealthInsurance,
  retireHealthInsuranceMonthly,
  retireExitAge,
  retirePensionAge,
  retirePensionNetToday,
  retireOtherIncomeToday,
  retirePlanMode,
  retireEndAge,
  retireCreditPensionInFire,
  bucketCashYears,
  bucketReserveYears,
  bucketRefillRule,
  wdCapitalSource,
  wdReturnSource,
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
  onPatchRetireState,
  onNavigateTab,
  trackerDividendBridge = null,
  ownerName,
}) => {
  const [openCheckId, setOpenCheckId] = useState<string | null>(null);
  const [isMatrixOpen, setIsMatrixOpen] = useState<boolean>(false);
  const [isRealityOpenMobile, setIsRealityOpenMobile] = useState<boolean>(false);
  const [isRetireSecondaryOpenMobile, setIsRetireSecondaryOpenMobile] =
    useState<boolean>(false);
  const [openFireCardIds, setOpenFireCardIds] = useState<Record<string, boolean>>({});
  const [isZone1NotesOpenMobile, setIsZone1NotesOpenMobile] = useState<boolean>(false);
  const [isDepleteHintOpenMobile, setIsDepleteHintOpenMobile] = useState<boolean>(false);
  const [isZ02MethodOpenMobile, setIsZ02MethodOpenMobile] = useState<boolean>(false);

  const currentYear = new Date().getFullYear();

  // --- Abgeleitete Fundament-Referenzwerte für Quick-Pills ---
  const fundamentSpending = useMemo(() => {
    const diff = Math.round(monthlyNet - monthlySavings);
    return diff >= 500 ? diff : 2500;
  }, [monthlyNet, monthlySavings]);

  const minimalSpending = useMemo(() => {
    if (monthlyFixed >= 500) return Math.round(monthlyFixed);
    return Math.max(500, Math.round(fundamentSpending * 0.65));
  }, [monthlyFixed, fundamentSpending]);

  const komfortSpending = useMemo(
    () => Math.round(fundamentSpending * 1.2),
    [fundamentSpending]
  );

  // --- Sichere Alters- & Rendite-Grenzen ---
  const safePensionAge = clamp(Math.round(retirePensionAge), 63, 69);
  const minExitAge = Math.min(
    safePensionAge,
    age + 10 <= safePensionAge ? age + 10 : Math.max(age + 1, safePensionAge - 5)
  );
  const safeExitAge = clamp(
    Math.round(retireExitAge),
    Math.min(age + 1, safePensionAge),
    safePensionAge
  );
  const safeEndAge = Math.max(
    safePensionAge + 5,
    clamp(Math.round(retireEndAge), 85, 100)
  );

  const yearsToExit = Math.max(0, safeExitAge - age);
  const yearsToPension = Math.max(0, safePensionAge - age);
  const bridgeYears = Math.max(0, safePensionAge - safeExitAge);
  const pensionYears = Math.max(1, safeEndAge - safePensionAge);

  const effectiveNominalReturnPct =
    weightedPlanReturn > 0.5 ? weightedPlanReturn : 5.5;
  const rNom = effectiveNominalReturnPct / 100;
  const safeInflationPct = clamp(retireInflationPct, 0, 6);
  const infl = safeInflationPct / 100;
  const rReal = (1 + rNom) / (1 + infl) - 1;
  const realReturnPct = rReal * 100;

  const safeSwrPct = clamp(Math.round(retireSwrPct * 10) / 10, 2.5, 5.0);
  const swr = safeSwrPct / 100;

  const kvMonthlyActive = retireIncludeHealthInsurance
    ? Math.max(0, Math.round(retireHealthInsuranceMonthly))
    : 0;

  // --- 1. Die 3 Freiheits-Stufen (Coast / Barista / Full FIRE) ---
  const fireMetrics = useMemo(() => {
    const spending = Math.max(0, Math.round(retireSpendingToday));
    const barista = Math.max(0, Math.round(retireBaristaIncome));
    const pension = Math.max(0, Math.round(retirePensionNetToday));
    const otherInc = Math.max(0, Math.round(retireOtherIncomeToday));

    const fullMonthlyPrePension = spending + kvMonthlyActive;
    const postPensionGapMonthly = Math.max(0, spending - pension - otherInc);

    const fullWithoutPension = (fullMonthlyPrePension * 12) / swr;
    const fullWithPension =
      (fullMonthlyPrePension * 12) * pvAnnuityFactor(swr, bridgeYears) +
      ((postPensionGapMonthly * 12) / swr) / Math.pow(1 + swr, bridgeYears);

    const fullTarget = retireCreditPensionInFire
      ? fullWithPension
      : fullWithoutPension;
    const pensionFireRelief = Math.max(
      0,
      Math.round(fullWithoutPension) - Math.round(fullWithPension)
    );

    const baristaKv = barista > 0 ? 0 : kvMonthlyActive;
    const baristaGapPrePension = Math.max(0, spending + baristaKv - barista);
    const baristaWithoutPension = (baristaGapPrePension * 12) / swr;
    const postPensionForBarista = Math.min(
      baristaGapPrePension,
      postPensionGapMonthly
    );
    const baristaWithPension =
      (baristaGapPrePension * 12) * pvAnnuityFactor(swr, bridgeYears) +
      ((postPensionForBarista * 12) / swr) / Math.pow(1 + swr, bridgeYears);

    const baristaTarget = retireCreditPensionInFire
      ? baristaWithPension
      : baristaWithoutPension;

    const coastRealNow = fullTarget / Math.pow(1 + rReal, yearsToExit);
    const coastNominalNow = fullTarget / Math.pow(1 + rNom, yearsToExit);
    const coastTarget = retireUseInflation ? coastRealNow : coastNominalNow;

    const accumAnnual = retireUseInflation ? rReal : rNom;
    const accumMonthly = Math.pow(1 + accumAnnual, 1 / 12) - 1;
    const startRounded = Math.round(startCapital);

    const calcHitYearsFixed = (goal: number): number | null => {
      const goalRounded = Math.round(goal);
      if (startRounded >= goalRounded) return 0;
      let bal = startCapital;
      for (let m = 1; m <= 60 * 12; m += 1) {
        bal = bal * (1 + accumMonthly) + monthlySavings;
        if (bal >= goal) return Math.max(1, Math.round(m / 12));
      }
      return null;
    };

    const calcHitYearsCoast = (): number | null => {
      if (startRounded >= Math.round(coastTarget)) return 0;
      let bal = startCapital;
      for (let m = 1; m <= 60 * 12; m += 1) {
        bal = bal * (1 + accumMonthly) + monthlySavings;
        const remYears = Math.max(0, yearsToExit - m / 12);
        const neededAtM = fullTarget / Math.pow(1 + accumAnnual, remYears);
        if (bal >= neededAtM) return Math.max(1, Math.round(m / 12));
      }
      return null;
    };

    return {
      coastTarget,
      coastRealNow,
      coastNominalNow,
      baristaTarget,
      baristaGapPrePension,
      fullTarget,
      fullWithoutPension,
      pensionFireRelief,
      coastHitYears: calcHitYearsCoast(),
      baristaHitYears: calcHitYearsFixed(baristaTarget),
      fullHitYears: calcHitYearsFixed(fullTarget),
    };
  }, [
    retireSpendingToday,
    retireBaristaIncome,
    retirePensionNetToday,
    retireOtherIncomeToday,
    kvMonthlyActive,
    swr,
    bridgeYears,
    retireCreditPensionInFire,
    rReal,
    rNom,
    yearsToExit,
    retireUseInflation,
    startCapital,
    monthlySavings,
  ]);

  // --- 2. Zwei-Phasen-Rentenlücken-Rechner (inkl. Weitere Einnahmen netto heute) ---
  const pensionCalc = useMemo(() => {
    const spendingToday = Math.max(0, Math.round(retireSpendingToday));
    const pensionToday = Math.max(0, Math.round(retirePensionNetToday));
    const otherIncomeToday = Math.max(0, Math.round(retireOtherIncomeToday));

    const pensionCoveredToday = Math.min(spendingToday, pensionToday);
    const remAfterPensionToday = Math.max(
      0,
      spendingToday - pensionCoveredToday
    );
    const otherCoveredToday = Math.min(remAfterPensionToday, otherIncomeToday);
    const gapToday = Math.max(0, remAfterPensionToday - otherCoveredToday);
    const pensionSurplusToday = Math.max(
      0,
      pensionToday + otherIncomeToday - spendingToday
    );

    const inflToExit = Math.pow(1 + infl, yearsToExit);
    const inflToPension = Math.pow(1 + infl, yearsToPension);

    const pensionAtStartRounded = Math.round(pensionToday * inflToPension);
    const otherAtStartRounded = Math.round(otherIncomeToday * inflToPension);
    const gapAtStartRounded = Math.round(gapToday * inflToPension);

    let spendingAtStartDisplay: number;
    let pensionCoveredAtStart: number;
    let otherCoveredAtStart: number;

    if (gapToday > 0) {
      pensionCoveredAtStart = pensionAtStartRounded;
      otherCoveredAtStart = otherAtStartRounded;
      spendingAtStartDisplay =
        pensionCoveredAtStart + otherCoveredAtStart + gapAtStartRounded;
    } else {
      spendingAtStartDisplay = Math.round(spendingToday * inflToPension);
      pensionCoveredAtStart = Math.min(
        spendingAtStartDisplay,
        pensionAtStartRounded
      );
      otherCoveredAtStart = Math.min(
        Math.max(0, spendingAtStartDisplay - pensionCoveredAtStart),
        otherAtStartRounded
      );
    }

    // Phase 1: Brücken-Phase (Alter exitAge -> pensionAge, vor Rentenstart)
    const bridgeMonthlyToday = spendingToday + kvMonthlyActive;
    const bridgeMonthlyAtExitRounded = Math.round(bridgeMonthlyToday * inflToExit);
    const bridgePvFactor = pvAnnuityFactor(rReal, bridgeYears);
    const bridgeCapitalTodayRounded =
      bridgeYears > 0 ? Math.round(bridgeMonthlyToday * 12 * bridgePvFactor) : 0;
    const bridgeCapitalAtExitRounded =
      bridgeYears > 0
        ? Math.round(bridgeMonthlyToday * inflToExit * 12 * bridgePvFactor)
        : 0;

    // Phase 2: Renten-Phase (Alter pensionAge -> endAge)
    const gapAnnualAtPension = gapToday * inflToPension * 12;
    const phase2PreserveAtPension = gapAnnualAtPension / swr;
    const depletePvFactor = pvAnnuityFactor(rReal, pensionYears);
    const phase2DepleteAtPension = gapAnnualAtPension * depletePvFactor;
    const impliedDepleteSwrPct =
      depletePvFactor > 0 ? (1 / depletePvFactor) * 100 : safeSwrPct;

    const discountBridgeNominal = Math.pow(1 + rNom, bridgeYears);
    const phase2PreserveSeedRounded = Math.round(
      phase2PreserveAtPension / discountBridgeNominal
    );
    const phase2DepleteSeedRounded = Math.round(
      phase2DepleteAtPension / discountBridgeNominal
    );

    const totalPreserveRounded =
      bridgeCapitalAtExitRounded + phase2PreserveSeedRounded;
    const totalDepleteRounded =
      bridgeCapitalAtExitRounded + phase2DepleteSeedRounded;

    const savedByDepleteRounded = Math.max(
      0,
      totalPreserveRounded - totalDepleteRounded
    );

    const activeRequiredRounded =
      retirePlanMode === 'deplete' ? totalDepleteRounded : totalPreserveRounded;
    const activePhase2SeedRounded =
      retirePlanMode === 'deplete'
        ? phase2DepleteSeedRounded
        : phase2PreserveSeedRounded;
    const activePhase2AtPensionRounded =
      retirePlanMode === 'deplete'
        ? Math.round(phase2DepleteAtPension)
        : Math.round(phase2PreserveAtPension);

    const monthlyRateNom = Math.pow(1 + rNom, 1 / 12) - 1;
    let projectedAtExit = startCapital;
    for (let m = 0; m < yearsToExit * 12; m += 1) {
      projectedAtExit = projectedAtExit * (1 + monthlyRateNom) + monthlySavings;
    }
    const projectedAtExitRounded = Math.round(projectedAtExit);

    const coveragePct =
      activeRequiredRounded > 0
        ? (projectedAtExitRounded / activeRequiredRounded) * 100
        : 100;
    const isCovered = projectedAtExitRounded >= activeRequiredRounded;
    const capitalDiffRounded = projectedAtExitRounded - activeRequiredRounded;

    const shortfallRatio =
      activeRequiredRounded > 0
        ? clamp(
            (activeRequiredRounded - projectedAtExitRounded) /
              activeRequiredRounded,
            0,
            1
          )
        : 0;
    const baseMonthlyNeedRef =
      bridgeYears > 0 && gapToday === 0
        ? bridgeMonthlyToday
        : Math.max(gapToday, bridgeYears > 0 ? bridgeMonthlyToday : 0);
    const uncoveredMonthlyToday = isCovered
      ? 0
      : Math.max(
          1,
          Math.round(
            (gapToday > 0 ? gapToday : baseMonthlyNeedRef) * shortfallRatio
          )
        );

    return {
      spendingToday,
      pensionToday,
      otherIncomeToday,
      gapToday,
      pensionCoveredToday,
      otherCoveredToday,
      pensionSurplusToday,
      pensionAtStartRounded,
      otherAtStartRounded,
      gapAtStartRounded,
      spendingAtStartDisplay,
      pensionCoveredAtStart,
      otherCoveredAtStart,
      bridgeMonthlyToday,
      bridgeMonthlyAtExitRounded,
      bridgeCapitalTodayRounded,
      bridgeCapitalAtExitRounded,
      phase2PreserveAtPensionRounded: Math.round(phase2PreserveAtPension),
      phase2DepleteAtPensionRounded: Math.round(phase2DepleteAtPension),
      impliedDepleteSwrPct,
      activePhase2SeedRounded,
      activePhase2AtPensionRounded,
      totalPreserveRounded,
      totalDepleteRounded,
      savedByDepleteRounded,
      activeRequiredRounded,
      projectedAtExitRounded,
      coveragePct,
      isCovered,
      capitalDiffRounded,
      uncoveredMonthlyToday,
    };
  }, [
    retireSpendingToday,
    retirePensionNetToday,
    retireOtherIncomeToday,
    infl,
    yearsToExit,
    yearsToPension,
    kvMonthlyActive,
    rReal,
    bridgeYears,
    swr,
    safeSwrPct,
    pensionYears,
    rNom,
    retirePlanMode,
    startCapital,
    monthlySavings,
  ]);

  // --- 3. 5 Live-Ampeln für den Entnahme-Check (OHNE truncate!) ---
  const checkItems: EntnahmeCheckItem[] = useMemo(() => {
    const swrLevel: CheckLevel =
      safeSwrPct <= 3.5 ? 'positive' : safeSwrPct <= 4.0 ? 'hint' : 'caution';
    const swrValue =
      safeSwrPct <= 3.5
        ? `${formatPercent(safeSwrPct, 1, 1)} · stark`
        : safeSwrPct <= 4.0
          ? `${formatPercent(safeSwrPct, 1, 1)} · 30-J.-Regel`
          : `${formatPercent(safeSwrPct, 1, 1)} · Risiko`;

    const modeLabel =
      retirePlanMode === 'deplete'
        ? `Kapitalverzehr bis ${safeEndAge}`
        : 'Kapitalerhalt';

    const gapLevel: CheckLevel = pensionCalc.isCovered
      ? 'positive'
      : pensionCalc.coveragePct >= 70
        ? 'hint'
        : 'caution';
    const gapValue = pensionCalc.isCovered
      ? `Gedeckt ✓ (${retirePlanMode === 'deplete' ? 'Verzehr' : 'Erhalt'})`
      : `Rest-Lücke: ${formatEuro(pensionCalc.uncoveredMonthlyToday)}/Mt.`;

    const kvLevel: CheckLevel =
      retireIncludeHealthInsurance && kvMonthlyActive > 0 ? 'positive' : 'hint';
    const kvValue =
      retireIncludeHealthInsurance && kvMonthlyActive > 0
        ? `Eingeplant (${formatEuro(kvMonthlyActive)}/Mt.)`
        : 'Noch 0 € (prüfen!)';

    const inflLevel: CheckLevel = retireUseInflation ? 'positive' : 'hint';
    const inflValue = retireUseInflation
      ? `Real (${formatPercent(safeInflationPct, 1, 1)} Infl.)`
      : 'Nominal (ohne Infl.!)';

    const bridgeLevel: CheckLevel =
      bridgeYears === 0
        ? 'positive'
        : pensionCalc.isCovered && kvMonthlyActive > 0
          ? 'positive'
          : 'hint';
    const bridgeValue =
      bridgeYears > 0
        ? `Früh-Ausstieg (${bridgeYears} J.)`
        : 'Ab Rentenstart';

    return [
      {
        id: 'swr',
        label: 'Entnahmequote',
        value: swrValue,
        level: swrLevel,
        detail:
          safeSwrPct <= 3.5
            ? `Mit ${formatPercent(safeSwrPct, 1, 1)} planst du konservativ und robust – ideal für lange Ruhestands-Horizonte von 35 bis 50 Jahren (vor Kapitalertragsteuer).`
            : safeSwrPct <= 4.0
              ? `${formatPercent(safeSwrPct, 1, 1)} entspricht der klassischen 30-Jahres-Orientierung aus historischen US-Studien vor Steuern. Bei frühem Ausstieg vor 55 lohnt oft ein Test mit 3,0–3,5\u00a0%.`
              : `Über 4,0\u00a0% (${formatPercent(safeSwrPct, 1, 1)}) steigt das Reihenfolge-Risiko bei frühen Börsenrücksetzern spürbar an – besonders bei langem Ruhestand.`,
      },
      {
        id: 'gap',
        label: `Rentenlücke (${safePensionAge})`,
        value: gapValue,
        level: gapLevel,
        detail: pensionCalc.isCovered
          ? `Aktiv: ${modeLabel}. Dein projiziertes Depot bis Alter ${safeExitAge} (ca. ${formatEuro(pensionCalc.projectedAtExitRounded)}) deckt das benötigte Kapital (${formatEuro(pensionCalc.activeRequiredRounded)}) rechnerisch zu ${formatPercent(pensionCalc.coveragePct, 0)} ab.`
          : `Aktiv: ${modeLabel}. Was nach deinem projizierten Depot bei Alter ${safeExitAge} in heutiger Kaufkraft noch offen bleibt: ca. ${formatEuro(pensionCalc.uncoveredMonthlyToday)}/Mt. (bei ${formatEuro(pensionCalc.gapToday)}/Mt. Lücke gesamt; Kapital-Fehlbetrag bei Alter ${safeExitAge}: ${formatEuro(Math.abs(pensionCalc.capitalDiffRounded))}).`,
      },
      {
        id: 'kv',
        label: 'Krankenvers.',
        value: kvValue,
        level: kvLevel,
        detail:
          retireIncludeHealthInsurance && kvMonthlyActive > 0
            ? `Du hast ${formatEuro(kvMonthlyActive)}/Mt. für freiwillige Kranken- & Pflegeversicherung im Frühruhestand ohne Job eingeplant. Bei Barista-Teilzeit oder ab Rentenbeginn greift regulär die Sozialversicherung.`
            : 'Aktuell sind 0 €/Mt. für freiwillige Kranken- & Pflegeversicherung hinterlegt. Falls du vor Rentenstart ganz ohne sozialversicherungspflichtigen Job (Privatier) lebst, prüfe den Schalter im Steuerpult.',
      },
      {
        id: 'inflation',
        label: 'Kaufkraft-Modus',
        value: inflValue,
        level: inflLevel,
        detail: retireUseInflation
          ? `Ehrliche Kaufkraft-Rechnung aktiv: Coast FIRE nutzt die reale Rendite von ca. ${formatPercent(realReturnPct, 2, 2)} p. a. (nach ${formatPercent(safeInflationPct, 1, 1)} Inflation, Stand 2026) statt der nominalen ${formatPercent(effectiveNominalReturnPct, 2, 2)} p. a.`
          : `Achtung: Ohne Inflationsabzug wirkt Coast FIRE (${formatEuro(fireMetrics.coastNominalNow)}) optisch viel kleiner als in echter heutiger Kaufkraft (${formatEuro(fireMetrics.coastRealNow)} bei ${formatPercent(safeInflationPct, 1, 1)} Inflation).`,
      },
      {
        id: 'bridge',
        label: 'Brücken-Phase',
        value: bridgeValue,
        level: bridgeLevel,
        detail:
          bridgeYears > 0
            ? `Zwischen Alter ${safeExitAge} und dem gesetzlichen Rentenstart mit ${safePensionAge} überbrückt dein Depot ${bridgeYears} Jahre ohne Rente zu 100\u00a0% allein (Zusatzbedarf bei Alter ${safeExitAge}: ca. ${formatEuro(pensionCalc.bridgeCapitalAtExitRounded)}).`
            : `Dein gewählter Ausstieg liegt direkt beim gesetzlichen Rentenstart (Alter ${safePensionAge}) – es entsteht keine rentenfreie Brücken-Phase. Für Frühruhestand kannst du das Ausstiegsalter unten z.\u00a0B. auf 55 setzen.`,
      },
    ];
  }, [
    safeSwrPct,
    retirePlanMode,
    safeEndAge,
    pensionCalc,
    retireIncludeHealthInsurance,
    kvMonthlyActive,
    retireUseInflation,
    safeInflationPct,
    bridgeYears,
    safePensionAge,
    safeExitAge,
    realReturnPct,
    effectiveNominalReturnPct,
    fireMetrics.coastNominalNow,
    fireMetrics.coastRealNow,
  ]);

  const okCheckCount = checkItems.filter((c) => c.level === 'positive').length;
  const restCheckCount = checkItems.length - okCheckCount;

  // --- 4. Einheitliche Kapital- & Rendite-Quelle für Zone 02 ---
  const targetCapRounded = Math.max(10_000, Math.round(targetCapital));
  const fullFireCapRounded = Math.max(10_000, Math.round(fireMetrics.fullTarget));
  const gapCapRawRounded = Math.round(pensionCalc.activeRequiredRounded);
  const gapCapRounded =
    gapCapRawRounded >= 10_000 ? gapCapRawRounded : targetCapRounded;

  const gapCapTodayEquiv = Math.round(
    gapCapRounded / Math.pow(1 + infl, yearsToPension)
  );

  const activeZone2Capital =
    wdCapitalSource === 'fullFire'
      ? fullFireCapRounded
      : wdCapitalSource === 'gapCapital'
        ? gapCapRounded
        : targetCapRounded;

  const activeZone2CapitalLabel =
    wdCapitalSource === 'fullFire'
      ? 'Full-FIRE-Kapital'
      : wdCapitalSource === 'gapCapital'
        ? 'Rentenlücken-Kapital'
        : 'Fundament';

  const safeWdSwrPct = clamp(Math.round(wdSwrPct * 10) / 10, 2.5, 6.0);
  const activeZone2AnnualWd = Math.round(
    activeZone2Capital * (safeWdSwrPct / 100)
  );
  const activeZone2MonthlyWd = Math.round(activeZone2AnnualWd / 12);

  const activeZone2ReturnPct =
    wdReturnSource === 'world7'
      ? 7.0
      : wdReturnSource === 'cautious5'
        ? 5.0
        : effectiveNominalReturnPct;

  const activeZone2ReturnLabel =
    wdReturnSource === 'world7'
      ? 'ETF-Referenz'
      : wdReturnSource === 'cautious5'
        ? 'Vorsichtig'
        : 'Fundament-Mix';

  // Live Crash-Schutz-Effekt für den Zwei-Seiten-Vergleich in BucketStrategyCard
  const safeLabCrashYear = clamp(
    Math.round(wdCrashYear),
    1,
    Math.max(1, wdDurationYears - 2)
  );
  const safeLabDropPct =
    wdCrashDropPct === 20 || wdCrashDropPct === 40 ? wdCrashDropPct : 30;

  const liveBucketCrashBenefitEuro = useMemo(() => {
    const { series } = buildControlledCrashSeries(
      wdDurationYears,
      activeZone2ReturnPct,
      safeLabCrashYear,
      safeLabDropPct
    );
    const common = {
      startCapital: activeZone2Capital,
      initialSwrPct: safeWdSwrPct,
      returns: series,
      strategy: wdStrategy,
      useInflation: wdUseInflation,
      baseInflationPct: safeInflationPct,
      spendingSmile: wdSpendingSmile,
      bucketCashYears,
      bucketReserveYears,
      bucketRefillRule,
    };
    const withoutB = runWithdrawalSimulation({ ...common, useBuckets: false });
    const withB = runWithdrawalSimulation({ ...common, useBuckets: true });
    const diff = wdShowReal
      ? withB.endBalanceReal - withoutB.endBalanceReal
      : withB.endBalance - withoutB.endBalance;
    return Math.round(diff);
  }, [
    wdDurationYears,
    activeZone2ReturnPct,
    safeLabCrashYear,
    safeLabDropPct,
    activeZone2Capital,
    safeWdSwrPct,
    wdStrategy,
    wdUseInflation,
    safeInflationPct,
    wdSpendingSmile,
    bucketCashYears,
    bucketReserveYears,
    bucketRefillRule,
    wdShowReal,
  ]);

  // Quick-Pills für Ausstiegsalter (ALLE relevanten Stufen inkl. Alter 67!)
  const exitAgeQuickPills = useMemo(() => {
    const candidates = [minExitAge, 50, 55, 60, 63, safePensionAge];
    const uniqueSorted = Array.from(new Set(candidates))
      .filter((a) => a >= minExitAge && a <= safePensionAge)
      .sort((a, b) => a - b);
    return uniqueSorted;
  }, [minExitAge, safePensionAge]);

  const startRounded = Math.round(startCapital);

  // Ehrliche Coast-FIRE-Meilenstein-Logik (kein paradoxes "Alter 73" unter "bis Alter 67"!)
  const coastCrossesBeforeExit =
    fireMetrics.coastHitYears !== null &&
    (fireMetrics.coastHitYears === 0 ||
      age + fireMetrics.coastHitYears < safeExitAge);

  const formatStandardMilestone = (hitYears: number | null): string => {
    if (hitYears === 0) return 'Schon erreicht ✓';
    if (hitYears === null) return 'Über 60 Jahre bei aktuellem Tempo';
    return `Erreicht ca. Jahr ${hitYears} (${currentYear + hitYears} · Alter ${age + hitYears})`;
  };

  const coastMilestoneLabel =
    fireMetrics.coastHitYears === 0
      ? 'Schon erreicht ✓'
      : coastCrossesBeforeExit && fireMetrics.coastHitYears !== null
        ? `Erreicht ca. Jahr ${fireMetrics.coastHitYears} (${currentYear + fireMetrics.coastHitYears} · Alter ${age + fireMetrics.coastHitYears})`
        : `Mit ${formatEuro(monthlySavings)}/Mt. erst ab Alter ${safeExitAge}+`;

  const coastMilestoneShort =
    fireMetrics.coastHitYears === 0
      ? 'Erreicht ✓'
      : coastCrossesBeforeExit && fireMetrics.coastHitYears !== null
        ? `ca. J${fireMetrics.coastHitYears} · A${age + fireMetrics.coastHitYears}`
        : `ab A${safeExitAge}+`;

  const formatShortMilestone = (hitYears: number | null): string => {
    if (hitYears === 0) return 'Erreicht ✓';
    if (hitYears === null) return '60+ J.';
    return `ca. J${hitYears} · A${age + hitYears}`;
  };

  const fireCards = [
    {
      id: 'coast' as const,
      eyebrow: '01 · Coast FIRE',
      tooltipTitle: 'Coast FIRE („Durchrollen lassen“)',
      tooltipText: `Der Betrag, der heute schon im Depot liegen müsste, damit allein das Wachstum bis Alter ${safeExitAge} dein Full-FIRE-Ziel erreicht – selbst wenn du ab sofort 0 € monatlich sparst.`,
      targetRounded: Math.round(fireMetrics.coastTarget),
      amountSubLabel: `Ziel-Wert heute (Alter ${age})`,
      milestoneText: coastMilestoneLabel,
      shortMilestoneText: coastMilestoneShort,
      isCoastDelayed:
        fireMetrics.coastHitYears !== 0 && !coastCrossesBeforeExit,
      isReachedNow: fireMetrics.coastHitYears === 0,
      badgeSuffix: 'heute erreicht',
      footer: retireUseInflation
        ? `Ehrlich mit ca. ${formatPercent(realReturnPct, 1, 1)} realer Rendite bis Alter ${safeExitAge}`
        : `Nominal mit ${formatPercent(effectiveNominalReturnPct, 1, 1)} ohne Inflationsabzug bis Alter ${safeExitAge}`,
      highlight: false,
    },
    {
      id: 'barista' as const,
      eyebrow: '02 · Barista FIRE',
      tooltipTitle: 'Barista FIRE (Teilzeit-Freiheit)',
      tooltipText:
        'Du wechselst früher in einen entspannten Teilzeit- oder Wunschjob: Das laufende Einkommen deckt den Großteil der Sozialversicherung und senkt dein benötigtes Depotkapital deutlich.',
      targetRounded: Math.round(fireMetrics.baristaTarget),
      amountSubLabel: 'Ziel-Kapital zum Ausstieg (heutige Kaufkraft)',
      milestoneText: formatStandardMilestone(fireMetrics.baristaHitYears),
      shortMilestoneText: formatShortMilestone(fireMetrics.baristaHitYears),
      isCoastDelayed: false,
      isReachedNow: fireMetrics.baristaHitYears === 0,
      badgeSuffix: 'erreicht',
      footer:
        retireBaristaIncome > 0
          ? `Mit ${formatEuro(retireBaristaIncome)}/Mt. Teilzeit + Sozialversicherung`
          : 'Bei 0 €/Mt. Teilzeit identisch mit Full FIRE',
      highlight: false,
    },
    {
      id: 'full' as const,
      eyebrow: '03 · Full FIRE',
      tooltipTitle: 'Full FIRE (100 % finanzielle Unabhängigkeit)',
      tooltipText:
        'Dein Depot trägt deine gesamten Lebenshaltungskosten eigenständig über die gewählte Entnahmequote – unverbindliche Modellrechnung vor Kapitalertragsteuer.',
      targetRounded: Math.round(fireMetrics.fullTarget),
      amountSubLabel: 'Ziel-Kapital zum Ausstieg (heutige Kaufkraft)',
      milestoneText: formatStandardMilestone(fireMetrics.fullHitYears),
      shortMilestoneText: formatShortMilestone(fireMetrics.fullHitYears),
      isCoastDelayed: false,
      isReachedNow: fireMetrics.fullHitYears === 0,
      badgeSuffix: 'erreicht',
      footer: `100\u00a0% aus dem Depot (${formatPercent(safeSwrPct, 1, 1)} · vor Kapitalertragsteuer)${
        kvMonthlyActive > 0 ? ` · inkl. ${formatEuro(kvMonthlyActive)} KV` : ''
      }${retireCreditPensionInFire ? ` · Rente ab ${safePensionAge}` : ''}`,
      highlight: true,
    },
  ];

  const roundCleanPct = (raw: number): number => Math.round(Math.round(raw * 10) / 10);
  const coastPctNow =
    fireCards[0].targetRounded > 0
      ? clamp(roundCleanPct((startRounded / fireCards[0].targetRounded) * 100), 0, 100)
      : 100;
  const baristaPctNow =
    fireCards[1].targetRounded > 0
      ? clamp(roundCleanPct((startRounded / fireCards[1].targetRounded) * 100), 0, 100)
      : 100;
  const fullPctNow =
    fireCards[2].targetRounded > 0
      ? clamp(roundCleanPct((startRounded / fireCards[2].targetRounded) * 100), 0, 100)
      : 100;

  return (
    <MobileZoneProvider tabKey="entnahme" zones={ENTNAHME_MOBILE_ZONES}>
    <div className="space-y-6">
      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          10 · Entnahme &amp; Rente – Freiheits-Stufen, Rentenlücke &amp;
          Reihenfolge-Risiko
        </h2>
      </div>

      <MobileZoneJumpBar
        ariaLabel="Abschnitte in Entnahme und Rente"
        zones={ENTNAHME_MOBILE_ZONES}
      />

      {/* ======================== ENTNAHME-CHECK (5 LIVE-AMPELN OHNE TRUNCATE) ======================== */}
      {(() => {
        const entnahmeCheckStatus = getCheckStatusMeta(okCheckCount, checkItems.length);
        return (
      <MobileCollapsibleCheckCard
        title="Entnahme-Check"
        passedCount={okCheckCount}
        totalCount={checkItems.length}
      >
      <div
        className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-5 space-y-3.5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a] wb-print-accent">
              Live-Diagnose · Vor Kapitalertragsteuer
            </p>
            <h3 className="wb-print-ink mt-0.5 font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Entnahme-Check
            </h3>
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap ${entnahmeCheckStatus.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${entnahmeCheckStatus.dotClass}`} />
              <span>{entnahmeCheckStatus.label}</span>
            </span>
            {restCheckCount > 0 && (
              <span className="text-[11px] text-[#efe7dd]/55 whitespace-nowrap">
                {restCheckCount}{'\u00a0'}{restCheckCount === 1 ? 'Hinweis' : 'Hinweise'}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-start">
          {checkItems.map((item) => {
            const isOpen = openCheckId === item.id;
            const palette =
              item.level === 'positive'
                ? STATUS_POSITIVE
                : item.level === 'caution'
                  ? STATUS_CAUTION
                  : STATUS_HINT;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  isOpen
                    ? `${palette.border} bg-[#141211]`
                    : 'border-white/[0.08] bg-[#121110]/90 hover:border-[#e0937a]/35'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenCheckId((prev) => (prev === item.id ? null : item.id))
                  }
                  className="flex min-h-[58px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${palette.dot}`}
                      />
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider leading-tight text-[#efe7dd]/[0.68]">
                        {item.label}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-xs font-bold leading-snug tabular-nums ${palette.text}`}
                    >
                      {item.value}
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/50 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#e0937a]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/[0.07] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#efe7dd]/[0.78] tabular-nums">
                    {item.detail}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </MobileCollapsibleCheckCard>
        );
      })()}

      {/* ======================== ZONE 01 · FREIHEITS-STUFEN & RENTENLÜCKE ======================== */}
      <MobileZonePanel zoneId="entnahme-zone-01" className="space-y-6">
      <ZoneHeader id="entnahme-zone-01" num="01" title="Freiheits-Stufen" className="scroll-mt-24 pt-1" />

      {/* A) STEUERPULT + B) 3 FREIHEITS-STUFEN-KARTEN + VERGLEICHS-MATRIX */}
      <div className={`wb-card ${SURFACE_STAGE} p-4 sm:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Gemeinsame Lebenshaltungs-Basis · Stand {currentYear}
            </p>
            <h3 className="wb-print-ink mt-1 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              Die 3 Freiheits-Stufen (Coast · Barista · Full FIRE)
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/[0.68] tabular-nums">
              Ausgehend von{' '}
              <span className="yc-privacy-masked">{formatEuro(startCapital)}</span> Startkapital,{' '}
              <span className="yc-privacy-masked">{formatEuro(monthlySavings)}</span>/Mt. Sparrate und{' '}
              {formatPercent(effectiveNominalReturnPct, 2, 2)} p.&nbsp;a.
              Modell-Rendite (unverbindliche Modellrechnung).
            </p>
            {(totalDebtsEuro > 0 || immobilieEuro > 0) && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#efe7dd]/60 tabular-nums">
                {nonMortgageDebtsEuro > 0 ? (
                  <>
                    Hinweis: Bestehende Verbindlichkeiten von{' '}
                    <span className="yc-privacy-masked">{formatEuro(nonMortgageDebtsEuro)}</span>{' '}
                    sind abgezogen
                    {typeof netWorthEuro === 'number' && (
                      <>
                        {' '}· Nettovermögen:{' '}
                        <span className="yc-privacy-masked">{formatEuro(netWorthEuro)}</span>
                      </>
                    )}
                    .
                  </>
                ) : (
                  <>
                    Hinweis: Sync-Immobilie (
                    <span className="yc-privacy-masked">{formatEuro(immobilieEuro)}</span>
                    ) und zugehörige Restschuld (
                    <span className="yc-privacy-masked">{formatEuro(totalDebtsEuro)}</span>
                    ) sind in der Finanz-Entnahme separat ausgeklammert.
                  </>
                )}
              </p>
            )}
          </div>
          <span className="self-start sm:self-auto rounded-full border border-[#e0937a]/30 bg-[#e0937a]/[0.08] px-3 py-1 text-[11px] font-medium text-[#e0937a] tabular-nums whitespace-nowrap">
            Ziel-Ausstieg: Alter {safeExitAge} ({currentYear + yearsToExit})
          </span>
        </div>

        {/* Transparente Depot-Tracker-Info (kein stilles Überschreiben!) */}
        {trackerDividendBridge && (
          <div className="wb-no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#161312] px-3.5 py-2.5 text-xs text-[#efe7dd]/85 tabular-nums">
            <span>
              Aktuelle erw. Ausschüttungen aus Depot-Tracker:{' '}
              <strong className="text-[#e0937a]">
                ca. {formatEuro(trackerDividendBridge.annualDividendEuro)}/J.
              </strong>{' '}
              (ca. {formatEuro(trackerDividendBridge.monthlyDividendEuro)}/Mt. vor
              Steuern).
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('depot')}
              className="min-h-[44px] sm:min-h-[32px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 cursor-pointer bg-transparent border-0 whitespace-nowrap"
            >
              Im Depot-Tracker ansehen →
            </button>
          </div>
        )}

        {/* Steuerpult (SURFACE_CONTROL auf lg+; auf < lg flache Haarlinie statt Box-in-Box-Tiefe 3) */}
        <div className="border-t border-white/[0.08] pt-4 lg:bg-[#181615] lg:bg-gradient-to-b lg:from-white/[0.025] lg:to-transparent lg:border lg:border-white/[0.11] lg:rounded-2xl lg:p-5 space-y-5">
          {/* Entnahmequote */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                <span>Jährliche Entnahmequote</span>
                <InfoTooltip
                  title="Entnahmequote (4-%-Regel vs. Frühruhestand)"
                  text="Die oft zitierte 4-%-Regel stammt aus US-Studien für 30 Jahre vor Steuern. Wer schon mit 45–55 aufhört, plant oft vorsichtiger mit 3,0–3,5 %."
                />
              </span>
              <strong className="text-xs font-bold text-[#e0937a] tabular-nums">
                {formatPercent(safeSwrPct, 1, 1)} p.&nbsp;a.
              </strong>
            </div>

            <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
              {(
                [
                  { rate: 3.0, hint: 'sehr sicher · 40+ J.', shortHint: '40+ J.' },
                  { rate: 3.5, hint: 'FIRE-Standard', shortHint: 'Standard' },
                  { rate: 4.0, hint: 'klassisch · 30 J.', shortHint: '30 J.' },
                ] as const
              ).map((opt) => {
                const active = Math.abs(safeSwrPct - opt.rate) < 0.04;
                return (
                  <button
                    key={opt.rate}
                    type="button"
                    onClick={() =>
                      onPatchRetireState({
                        retireSwrPct: opt.rate,
                        wdSwrPct: opt.rate,
                      })
                    }
                    className={`flex min-h-[48px] lg:min-h-[44px] flex-col lg:flex-row items-center justify-center lg:justify-between gap-0.5 lg:gap-2 rounded-xl border px-2 lg:px-3.5 py-1.5 lg:py-2 text-center lg:text-left transition cursor-pointer tabular-nums ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold text-[#efe7dd] whitespace-nowrap">
                      {formatPercent(opt.rate, 1, 1)}
                    </span>
                    <span
                      className={`text-[10px] lg:text-[10.5px] leading-tight whitespace-nowrap ${
                        active
                          ? 'text-[#e0937a] font-semibold'
                          : 'text-[#efe7dd]/55'
                      }`}
                    >
                      <span className="lg:hidden">{opt.shortHint}</span>
                      <span className="hidden lg:inline">{opt.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-0.5">
              <input
                type="range"
                min={2.5}
                max={5.0}
                step={0.1}
                aria-label="Feinregler Entnahmequote in Prozent"
                value={safeSwrPct}
                onChange={(e) => {
                  const nextRate = Math.round(Number(e.target.value) * 10) / 10;
                  onPatchRetireState({
                    retireSwrPct: nextRate,
                    wdSwrPct: nextRate,
                  });
                }}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    ((safeSwrPct - 2.5) / 2.5) * 100
                  }%, #252322 ${((safeSwrPct - 2.5) / 2.5) * 100}%, #252322 100%)`,
                }}
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#efe7dd]/[0.48] tabular-nums">
                <span>2,5&nbsp;% konservativ</span>
                <span>3,5&nbsp;% Richtwert</span>
                <span>5,0&nbsp;% offensiv</span>
              </div>
            </div>
          </div>

          {/* Ausgaben heute & Barista-Teilzeit-Einkommen */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1 border-t border-white/[0.08]">
            {/* Gemeinsames Feld: Ausgaben heute */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="retire-spending-today-input"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]"
                >
                  <span>Ausgaben heute (Wunsch-Budget)</span>
                  <InfoTooltip
                    title="Eine gemeinsame Quelle für FIRE & Rente"
                    text="Dein monatlicher Lebensstandard in heutiger Kaufkraft. Diese Zahl steuert synchron sowohl alle 3 Freiheits-Stufen als auch den Zwei-Phasen-Rentenlücken-Rechner in Zone 02 · Rentenlücke."
                  />
                </label>
                <span className="text-[11px] text-[#e0937a] font-semibold tabular-nums">
                  {formatEuro(retireSpendingToday * 12)} / Jahr
                </span>
              </div>

              <FormattedEuroInput
                id="retire-spending-today-input"
                value={retireSpendingToday}
                min={500}
                max={25000}
                ariaLabel="Gewünschte monatliche Ausgaben heute in Euro"
                onChange={(next) =>
                  onPatchRetireState({ retireSpendingToday: next })
                }
              />

              <input
                type="range"
                min={1000}
                max={8000}
                step={50}
                aria-label="Schieberegler Ausgaben heute"
                value={clamp(retireSpendingToday, 1000, 8000)}
                onChange={(e) =>
                  onPatchRetireState({
                    retireSpendingToday: Number(e.target.value),
                  })
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    ((clamp(retireSpendingToday, 1000, 8000) - 1000) / 7000) *
                    100
                  }%, #252322 ${
                    ((clamp(retireSpendingToday, 1000, 8000) - 1000) / 7000) *
                    100
                  }%, #252322 100%)`,
                }}
              />

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: 'min',
                      label: 'Minimal: Fixkosten',
                      shortLabel: 'Minimal',
                      val: minimalSpending,
                    },
                    {
                      id: 'cur',
                      label: 'Aktuell (Fundament)',
                      shortLabel: 'Aktuell',
                      val: fundamentSpending,
                    },
                    {
                      id: 'com',
                      label: 'Komfort: +20 %',
                      shortLabel: 'Komfort',
                      val: komfortSpending,
                    },
                  ] as const
                ).map((pill) => {
                  const isActive = Math.round(retireSpendingToday) === pill.val;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() =>
                        onPatchRetireState({ retireSpendingToday: pill.val })
                      }
                      className={`flex min-h-[48px] lg:min-h-[44px] flex-col items-center lg:items-start justify-center rounded-xl border px-2 lg:px-2.5 py-1.5 text-center lg:text-left transition cursor-pointer tabular-nums ${
                        isActive
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.14] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span className="text-[10.5px] font-semibold leading-tight">
                        <span className="lg:hidden">{pill.shortLabel}</span>
                        <span className="hidden lg:inline">{pill.label}</span>
                      </span>
                      <span className="mt-0.5 text-[11px] font-bold text-[#e0937a] whitespace-nowrap">
                        {formatEuro(pill.val)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Barista-Teilzeit-Einkommen */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="retire-barista-income-input"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]"
                >
                  <span>Barista-Teilzeit-Einkommen (netto)</span>
                  <InfoTooltip
                    title="Barista FIRE & Deutschland-Vorteil"
                    text="Deutschland-Vorteil: Schon ein sozialversicherungspflichtiger Teilzeitjob/Midijob übernimmt oft einen Großteil deiner Krankenversicherung und sammelt weiter Rentenpunkte – deutlich entspannter als 0 € Einkommen!"
                  />
                </label>
                <span className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                  Depot-Lücke: {formatEuro(fireMetrics.baristaGapPrePension)}/Mt.
                </span>
              </div>

              <FormattedEuroInput
                id="retire-barista-income-input"
                value={retireBaristaIncome}
                min={0}
                max={10000}
                ariaLabel="Monatliches Barista-Teilzeit-Einkommen netto in Euro"
                onChange={(next) =>
                  onPatchRetireState({ retireBaristaIncome: next })
                }
              />

              <input
                type="range"
                min={0}
                max={3000}
                step={50}
                aria-label="Schieberegler Barista-Teilzeit-Einkommen"
                value={clamp(retireBaristaIncome, 0, 3000)}
                onChange={(e) =>
                  onPatchRetireState({
                    retireBaristaIncome: Number(e.target.value),
                  })
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    (clamp(retireBaristaIncome, 0, 3000) / 3000) * 100
                  }%, #252322 ${
                    (clamp(retireBaristaIncome, 0, 3000) / 3000) * 100
                  }%, #252322 100%)`,
                }}
              />

              <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#efe7dd]/50 tabular-nums pt-0.5">
                <span className="whitespace-nowrap">0&nbsp;€</span>
                <span className="text-center">
                  ca. 600–1.500&nbsp;€ Midijob / Teilzeit
                </span>
                <span className="whitespace-nowrap">3.000&nbsp;€</span>
              </div>
            </div>
          </div>

          {/* 3 Realitäts-Schalter nebeneinander (auf < md einklappbar mit 1-Zeilen-Vorschau, Desktop offen) */}
          <div className="space-y-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              aria-expanded={isRealityOpenMobile}
              onClick={() => setIsRealityOpenMobile((prev) => !prev)}
              className="wb-no-print md:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <span className="block text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/65">
                  Realitäts-Schalter
                </span>
                <span className="block text-[11.5px] text-[#efe7dd]/80 tabular-nums leading-snug">
                  {retireUseInflation ? 'Real' : 'Nominal'} · KV{' '}
                  {retireIncludeHealthInsurance
                    ? `+${formatEuro(retireHealthInsuranceMonthly)}`
                    : 'aus'}{' '}
                  · Rente {retireCreditPensionInFire ? `ab ${safePensionAge}` : 'aus'}
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
                <span>{isRealityOpenMobile ? 'Weniger' : 'Anpassen'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    isRealityOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>
            <p className="hidden md:block text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/55">
              Realitäts-Schalter für ehrliche Zielwerte
            </p>

            <div
              className={`${
                isRealityOpenMobile ? 'grid' : 'hidden md:grid wb-print-block'
              } grid-cols-1 md:grid-cols-3 divide-y divide-white/[0.07] lg:divide-y-0 lg:gap-3 items-stretch`}
            >
              {/* Toggle 1: Kaufkraft / real rechnen */}
              <div
                className={`flex flex-col justify-between py-3 lg:p-3.5 lg:rounded-xl lg:border transition ${
                  retireUseInflation
                    ? 'lg:border-[#e0937a]/45 lg:bg-[#161311]'
                    : 'lg:border-white/10 lg:bg-[#100f0e]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                      <span className="text-xs font-semibold text-[#efe7dd]">
                        Kaufkraft / real rechnen
                      </span>
                      <InfoTooltip
                        title="Reale vs. nominale Coast-FIRE-Rendite"
                        text={`Rechnet Coast FIRE ehrlich mit realer Rendite (${formatPercent(realReturnPct, 2, 2)} p. a. nach ${formatPercent(safeInflationPct, 1, 1)} Inflation) statt trügerischer Nominal-Rendite (${formatPercent(effectiveNominalReturnPct, 2, 2)} p. a.). Direktvergleich heute: real ca. ${formatEuro(fireMetrics.coastRealNow)} gegenüber nominal ca. ${formatEuro(fireMetrics.coastNominalNow)}.`}
                      />
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums">
                      {retireUseInflation
                        ? `Aktiv: reale Rendite ca. ${formatPercent(realReturnPct, 2, 2)} p.\u00a0a. (nach ${formatPercent(safeInflationPct, 1, 1)} Inflation)`
                        : `Aus: nominale ${formatPercent(effectiveNominalReturnPct, 2, 2)} p.\u00a0a. (ohne Inflation)`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={retireUseInflation}
                  onClick={() =>
                    onPatchRetireState({
                      retireUseInflation: !retireUseInflation,
                    })
                  }
                  className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer tabular-nums ${
                    retireUseInflation
                      ? 'border-[#7ab093]/40 bg-[#7ab093]/[0.12] text-[#7ab093]'
                      : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/35'
                  }`}
                >
                  <span>
                    {retireUseInflation
                      ? 'Aktiv (empfohlen)'
                      : 'Inaktiv (nominal)'}
                  </span>
                  <span
                    className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                      retireUseInflation ? 'bg-[#7ab093]' : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-[#111111] transition-transform ${
                        retireUseInflation ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Toggle 2: Kranken- & Pflegeversicherung (Frühruhestand) */}
              <div
                className={`flex flex-col justify-between py-3 lg:p-3.5 lg:rounded-xl lg:border transition ${
                  retireIncludeHealthInsurance
                    ? 'lg:border-[#e0937a]/45 lg:bg-[#161311]'
                    : 'lg:border-white/10 lg:bg-[#100f0e]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <HeartPulse className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span className="text-xs font-semibold text-[#efe7dd]">
                      Kranken- &amp; Pflegevers. (Frühruhestand)
                    </span>
                    <InfoTooltip
                      title="Freiwillige GKV/PV als Privatier"
                      text="Als Privatier ohne Job zahlst du freiwillige GKV/PV in der Regel selbst (je nach Einkommen & Krankenkasse oft ca. 220–280 € Mindestorientierung im Monat, bei höheren Kapitaleinkünften mehr — bitte aktuellen Kassenbeitrag prüfen!)."
                    />
                  </div>

                  <div
                    className="space-y-1"
                    title={
                      !retireIncludeHealthInsurance
                        ? 'Inaktiv – schalte den Schalter „Kranken- & Pflegevers.“ direkt darunter ein, um den Monatsbeitrag zu ändern'
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between text-[10.5px] text-[#efe7dd]/60 tabular-nums">
                      <span>Monatsbeitrag ohne Job/Rente</span>
                      {!retireIncludeHealthInsurance && (
                        <span className="text-[#efe7dd]/45">Inaktiv (unten einschalten)</span>
                      )}
                    </div>
                    <FormattedEuroInput
                      value={retireHealthInsuranceMonthly}
                      min={0}
                      max={2500}
                      disabled={!retireIncludeHealthInsurance}
                      ariaLabel="Monatlicher Beitrag Kranken- und Pflegeversicherung im Frühruhestand"
                      onChange={(next) =>
                        onPatchRetireState({
                          retireHealthInsuranceMonthly: next,
                        })
                      }
                    />
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={retireIncludeHealthInsurance}
                  onClick={() =>
                    onPatchRetireState({
                      retireIncludeHealthInsurance:
                        !retireIncludeHealthInsurance,
                    })
                  }
                  className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer tabular-nums ${
                    retireIncludeHealthInsurance
                      ? 'border-[#7ab093]/40 bg-[#7ab093]/[0.12] text-[#7ab093]'
                      : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/35'
                  }`}
                >
                  <span>
                    {retireIncludeHealthInsurance
                      ? `+ ${formatEuro(retireHealthInsuranceMonthly)}/Mt. aktiv`
                      : 'Aus (0 €/Mt.)'}
                  </span>
                  <span
                    className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                      retireIncludeHealthInsurance
                        ? 'bg-[#7ab093]'
                        : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-[#111111] transition-transform ${
                        retireIncludeHealthInsurance
                          ? 'translate-x-4'
                          : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Toggle 3: Gesetzl. Rente ab {pensionAge} anrechnen */}
              <div
                className={`flex flex-col justify-between py-3 lg:p-3.5 lg:rounded-xl lg:border transition ${
                  retireCreditPensionInFire
                    ? 'lg:border-[#e0937a]/45 lg:bg-[#161311]'
                    : 'lg:border-white/10 lg:bg-[#100f0e]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <Landmark className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span className="text-xs font-semibold text-[#efe7dd]">
                      Gesetzl. Rente ab {safePensionAge} anrechnen
                    </span>
                    <InfoTooltip
                      title="Spätere Rente in FIRE berücksichtigen"
                      text={`Ohne Anrechnung plant Full FIRE so, als würdest du niemals gesetzliche Rente erhalten. Mit Anrechnung entlastet deine geschätzte Nettorente (${formatEuro(retirePensionNetToday)}/Mt. ab Alter ${safePensionAge}) dein nötiges Full-FIRE-Kapital um ca. ${formatEuro(fireMetrics.pensionFireRelief)}.`}
                    />
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums">
                    {retireCreditPensionInFire
                      ? `Aktiv: senkt Full FIRE um ca. ${formatEuro(fireMetrics.pensionFireRelief)} (${formatEuro(retirePensionNetToday)}/Mt. ab ${safePensionAge})`
                      : `Aus: rechnet konservativ 100\u00a0% aus dem Depot (Entlastung wäre ca. ${formatEuro(fireMetrics.pensionFireRelief)})`}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={retireCreditPensionInFire}
                  onClick={() =>
                    onPatchRetireState({
                      retireCreditPensionInFire: !retireCreditPensionInFire,
                    })
                  }
                  className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer tabular-nums ${
                    retireCreditPensionInFire
                      ? 'border-[#7ab093]/40 bg-[#7ab093]/[0.12] text-[#7ab093]'
                      : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/35'
                  }`}
                >
                  <span>
                    {retireCreditPensionInFire
                      ? `Angerechnet ab ${safePensionAge}`
                      : 'Nicht angerechnet'}
                  </span>
                  <span
                    className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                      retireCreditPensionInFire ? 'bg-[#7ab093]' : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-[#111111] transition-transform ${
                        retireCreditPensionInFire
                          ? 'translate-x-4'
                          : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* B) Die 3 Freiheits-Stufen-Karten (SURFACE_DATA) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 lg:gap-3.5 tabular-nums">
          {fireCards.map((card) => {
            const pct =
              card.targetRounded > 0
                ? clamp(roundCleanPct((startRounded / card.targetRounded) * 100), 0, 100)
                : 100;
            const reached = startRounded >= card.targetRounded;
            const gapRounded = Math.max(0, card.targetRounded - startRounded);
            const isMobileDetailOpen = Boolean(openFireCardIds[card.id]);

            return (
              <div
                key={card.id}
                className={`wb-print-bg-soft ${SURFACE_DATA} p-3.5 lg:p-5 flex flex-col justify-between lg:space-y-3 ${
                  card.highlight ? 'border-[#e0937a]/[0.38]' : ''
                }`}
              >
                {/* Mobile (< lg): kompakte 3-Zeilen-Karte + Details ▾ */}
                <div className="lg:hidden print:hidden space-y-2">
                  {/* Zeile 1: Eyebrow (i) links · Pill % rechts */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#e0937a] whitespace-nowrap">
                      <Flame className="h-3.5 w-3.5 shrink-0" />
                      <span className="whitespace-nowrap">{card.eyebrow}</span>
                      <InfoTooltip
                        title={card.tooltipTitle}
                        text={card.tooltipText}
                      />
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                        reached
                          ? STATUS_POSITIVE.pill
                          : 'border-white/15 bg-white/[0.04] text-[#efe7dd]/80'
                      }`}
                    >
                      {reached ? 'Erreicht ✓' : formatPercent(pct, 0)}
                    </span>
                  </div>

                  {/* Zeile 2: Kapital links · Ziel-Alter rechts */}
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-serif-elegant text-xl font-bold text-[#efe7dd]">
                      {formatEuro(card.targetRounded)}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                        card.isReachedNow
                          ? STATUS_POSITIVE.text
                          : card.isCoastDelayed
                            ? STATUS_HINT.text
                            : 'text-[#e0937a]'
                      }`}
                    >
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span>{card.shortMilestoneText}</span>
                    </span>
                  </div>

                  {/* Zeile 3: dünner Balken + Offen / Details ▾ */}
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          reached
                            ? 'bg-[#7ab093]'
                            : 'bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae]'
                        }`}
                        style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#efe7dd]/80 font-medium truncate">
                        {reached
                          ? `Puffer: +${formatEuro(startRounded - card.targetRounded)}`
                          : `Noch ${formatEuro(gapRounded)} offen`}
                      </span>
                      <button
                        type="button"
                        aria-expanded={isMobileDetailOpen}
                        onClick={() =>
                          setOpenFireCardIds((prev) => ({
                            ...prev,
                            [card.id]: !prev[card.id],
                          }))
                        }
                        className="inline-flex min-h-[28px] shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
                      >
                        <span>{isMobileDetailOpen ? 'Weniger' : 'Details'}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            isMobileDetailOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {isMobileDetailOpen && (
                    <div className="border-t border-white/[0.07] pt-2 space-y-1.5 text-[11px] leading-snug text-[#efe7dd]/70">
                      <p className="text-[#efe7dd]/55">{card.amountSubLabel}</p>
                      <p className="text-[#efe7dd]/85 font-medium">{card.milestoneText}</p>
                      {card.isCoastDelayed && (
                        <p className="rounded-lg border border-[#d8a47f]/20 bg-[#d8a47f]/[0.06] px-2.5 py-1.5 text-[10.5px] text-[#efe7dd]/[0.78]">
                          Schalte <strong>Gesetzl. Rente anrechnen</strong> ein
                          oder wähle <strong>Barista FIRE</strong>, um dein
                          realistisches Zwischenziel zu sehen.
                        </p>
                      )}
                      <p className="text-[#efe7dd]/65">{card.footer}</p>
                    </div>
                  )}
                </div>

                {/* Desktop (lg+) & Print: unverändertes Original-Layout */}
                <div className="hidden lg:flex print:flex flex-col justify-between flex-1 space-y-3">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#e0937a] whitespace-nowrap">
                        <Flame className="h-3.5 w-3.5 shrink-0" />
                        <span className="whitespace-nowrap">{card.eyebrow}</span>
                        <InfoTooltip
                          title={card.tooltipTitle}
                          text={card.tooltipText}
                        />
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                          reached
                            ? STATUS_POSITIVE.pill
                            : 'border-white/15 bg-white/[0.04] text-[#efe7dd]/80'
                        }`}
                      >
                        {reached
                          ? 'Schon erreicht ✓'
                          : `${formatPercent(pct, 0)} ${card.badgeSuffix}`}
                      </span>
                    </div>

                    <div>
                      <p className="font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd] wb-print-ink">
                        {formatEuro(card.targetRounded)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] font-medium text-[#efe7dd]/55">
                        {card.amountSubLabel}
                      </p>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          reached
                            ? 'bg-[#7ab093]'
                            : 'bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae]'
                        }`}
                        style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }}
                      />
                    </div>

                    <div className="space-y-1.5 pt-0.5 text-xs">
                      <p className="font-semibold text-[#efe7dd]/90">
                        {reached
                          ? `Schon erreicht ✓ (Puffer: +${formatEuro(startRounded - card.targetRounded)})`
                          : `Noch ${formatEuro(gapRounded)} offen`}
                      </p>
                      <p
                        className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold ${
                          card.isReachedNow
                            ? STATUS_POSITIVE.text
                            : card.isCoastDelayed
                              ? STATUS_HINT.text
                              : 'text-[#e0937a]'
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span>{card.milestoneText}</span>
                      </p>
                      {card.isCoastDelayed && (
                        <p className="border-t border-[#d8a47f]/20 pt-2 lg:rounded-lg lg:border lg:border-[#d8a47f]/20 lg:bg-[#d8a47f]/[0.06] lg:px-2.5 lg:py-1.5 text-[10.5px] leading-snug text-[#efe7dd]/[0.78]">
                          Schalte <strong>Gesetzl. Rente anrechnen</strong> ein
                          oder wähle <strong>Barista FIRE</strong>, um dein
                          realistisches Zwischenziel zu sehen.
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="border-t border-white/[0.07] pt-2.5 text-[11px] leading-snug text-[#efe7dd]/65">
                    {card.footer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* NEU: Kompakte / aufklappbare Vergleichs-Matrix der 3 Stufen (auf < md standardmäßig zu, Desktop offen) */}
        <div className="border-t border-white/[0.08] pt-2 lg:pt-0 lg:rounded-2xl lg:border lg:border-white/[0.08] lg:bg-[#141312] overflow-hidden">
          <button
            type="button"
            aria-expanded={isMatrixOpen}
            onClick={() => setIsMatrixOpen((prev) => !prev)}
            className="flex min-h-[48px] w-full items-center justify-between gap-3 px-0 py-2.5 text-left cursor-pointer hover:bg-white/[0.02] transition md:hidden"
          >
            <div className="min-w-0 flex-1 flex items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-[#efe7dd] leading-snug">
                  Vergleichs-Matrix der 3 Stufen
                </span>
                {!isMatrixOpen && (
                  <span className="block text-[11px] text-[#efe7dd]/60 tabular-nums leading-snug">
                    Coast {formatPercent(coastPctNow, 0)} · Barista {formatPercent(baristaPctNow, 0)} · Full {formatPercent(fullPctNow, 0)}
                  </span>
                )}
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                isMatrixOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          <div className="hidden md:flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <span className="text-xs sm:text-sm font-semibold text-[#efe7dd]">
                Vergleichs-Matrix der 3 Stufen (Treppe 01 → 02 → 03 im Alltag)
              </span>
            </div>
          </div>

          <div
            className={`${
              isMatrixOpen ? 'grid' : 'hidden md:grid wb-print-block'
            } border-t border-white/[0.07] py-3 lg:p-4 grid-cols-1 md:grid-cols-3 divide-y divide-white/[0.07] md:divide-y-0 md:gap-3 tabular-nums`}
          >
              {(
                [
                  {
                    step: 'Stufe 01 · Coast FIRE',
                    everyday:
                      'Du arbeitest nur noch für deine laufenden Kosten — das Sparen fürs Alter ist erledigt!',
                    saveMore: 'Nein (0 €/Mt. nötig)',
                    health: 'Über deinen normalen Job',
                    status: `${formatPercent(coastPctNow, 0)} heute · ${coastMilestoneLabel}`,
                    accent: 'border-white/10',
                  },
                  {
                    step: 'Stufe 02 · Barista FIRE',
                    everyday:
                      retireBaristaIncome > 0
                        ? `Du wechselst in entspannte Teilzeit (${formatEuro(retireBaristaIncome)}/Mt.) — die restliche Lücke trägt dein Depot.`
                        : 'Mit Teilzeit- oder Wunschjob reduzierst du deine Arbeitszeit deutlich vor dem Voll-Ruhestand.',
                    saveMore: 'Wenig bis 0 €',
                    health: 'Meist über Midijob / Teilzeit',
                    status: `${formatPercent(baristaPctNow, 0)} erreicht · ${formatStandardMilestone(fireMetrics.baristaHitYears)}`,
                    accent: 'border-white/10',
                  },
                  {
                    step: 'Stufe 03 · Full FIRE',
                    everyday:
                      'Volle Zeit-Souveränität: Dein Depot bezahlt deinen gesamten Lebensstandard ohne Erwerbsarbeit.',
                    saveMore: 'Nein (0 €)',
                    health: 'Selbst zahlen (GKV/PV prüfen!)',
                    status: `${formatPercent(fullPctNow, 0)} erreicht · ${formatStandardMilestone(fireMetrics.fullHitYears)}`,
                    accent: 'border-[#e0937a]/30',
                  },
                ] as const
              ).map((col) => (
                <div
                  key={col.step}
                  className={`py-3 md:rounded-xl md:border ${
                    col.accent === 'border-[#e0937a]/30'
                      ? 'md:border-[#e0937a]/30'
                      : 'md:border-white/10'
                  } md:bg-[#100f0e] md:p-3.5 space-y-2.5 text-xs`}
                >
                  <p className="font-bold text-[#e0937a]">{col.step}</p>
                  <div className="space-y-2 text-[11px] leading-snug">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
                        Was heißt das im Alltag?
                      </span>
                      <p className="mt-0.5 text-[#efe7dd]/85">{col.everyday}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/[0.06]">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
                          Weiter sparen?
                        </span>
                        <strong className="mt-0.5 block text-[#efe7dd]">
                          {col.saveMore}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
                          Krankenvers.
                        </span>
                        <strong className="mt-0.5 block text-[#efe7dd]">
                          {col.health}
                        </strong>
                      </div>
                    </div>
                    <div className="pt-1.5 border-t border-white/[0.06]">
                      <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/50">
                        Dein Status
                      </span>
                      <strong className="mt-0.5 block text-[#e0937a]">
                        {col.status}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Pflicht-Hinweis zu Tab 07 (Projektion) & Steuern — auf < lg hinter 1-Zeilen-Accordion */}
        <div className="rounded-xl border border-white/[0.08] bg-[#141312] overflow-hidden tabular-nums">
          <button
            type="button"
            aria-expanded={isZone1NotesOpenMobile}
            onClick={() => setIsZone1NotesOpenMobile((v) => !v)}
            className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[12px] font-semibold text-[#efe7dd]/85 cursor-pointer bg-transparent border-0"
          >
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <Info className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="truncate">Hinweise zu Tab 07 &amp; Steuern</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                isZone1NotesOpenMobile ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div
            className={`${
              isZone1NotesOpenMobile
                ? 'block border-t border-white/[0.07]'
                : 'hidden lg:block print:block'
            } space-y-2 px-4 py-3 text-xs leading-relaxed text-[#efe7dd]/75`}
          >
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
              <Info className="hidden lg:inline h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>
                <strong className="text-[#efe7dd]">
                  Hinweis zu Tab 07 (Projektion):
                </strong>{' '}
                Dort rechnet Coast FIRE auf dein festes Zielkapital{' '}
                <span className="whitespace-nowrap">
                  (<strong className="text-[#efe7dd]">{formatEuro(targetCapital)}</strong>)
                </span>{' '}
                — hier dagegen auf deine{' '}
                <strong className="text-[#e0937a]">
                  echten Lebenshaltungskosten
                </strong>{' '}
                <span className="whitespace-nowrap">
                  (
                  <strong className="text-[#e0937a]">
                    {formatEuro(Math.round(fireMetrics.fullTarget))}
                  </strong>
                  ).
                </span>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('projektion')}
                className="wb-no-print inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#e0937a]/25 bg-[#e0937a]/[0.06] px-3 py-1.5 text-[11.5px] font-semibold text-[#e0937a] hover:border-[#e0937a]/55 hover:bg-[#e0937a]/[0.14] transition cursor-pointer whitespace-nowrap"
              >
                <span>Zu Projektion</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </p>
            <div className="border-t border-white/[0.06] pt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#efe7dd]/[0.68]">
              <span>
                Alle Beträge vor Kapitalertragsteuer (Abgeltungssteuer,
                Teilfreistellung &amp; Günstigerprüfung).
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('steuern')}
                className="wb-no-print inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/[0.08] px-3 py-1.5 text-[11.5px] font-semibold text-[#e0937a] hover:border-[#e0937a]/55 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
              >
                <span>Steuern &amp; FIFO</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="entnahme-rentenluecke" className="space-y-6">
      <ZoneHeader num="02" title="Rentenlücke" className="pt-1" />
      {/* ======================== ZWEI-PHASEN-RENTENLÜCKEN-RECHNER ======================== */}
      <div id="entnahme-rentenluecke" className={`scroll-mt-24 wb-card ${SURFACE_STAGE} p-4 sm:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/10 pb-3.5">
          <div>
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Ruhestands-Architektur · Alter {safeExitAge} bis {safeEndAge}
            </p>
            <h3 className="wb-print-ink mt-1 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              Zwei-Phasen-Rentenlücken-Rechner
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/[0.68] tabular-nums">
              Plant sowohl eine mögliche Brücken-Phase vor Rentenstart als auch
              deine lebenslange Rentenlücke danach – wahlweise mit Kapitalerhalt
              oder Kapitalverzehr.
            </p>
          </div>
          <div className="self-start sm:self-auto rounded-xl border border-white/10 bg-[#141312] px-3 py-2 text-[11px] text-[#efe7dd]/80 tabular-nums">
            Wunsch-Ausgaben heute:{' '}
            <strong className="text-[#e0937a]">
              {formatEuro(pensionCalc.spendingToday)}/Mt.
            </strong>{' '}
            <span className="text-[#efe7dd]/50">
              <span className="lg:hidden">(synchron mit Z01)</span>
              <span className="hidden lg:inline">(synchron mit Zone 01)</span>
            </span>
          </div>
        </div>

        {/* Eingabefelder des Rentenlücken-Rechners (SURFACE_CONTROL) */}
        <div className={`${SURFACE_CONTROL} p-4 sm:p-5 space-y-5`}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* 1. Gesetzliche Rente & Weitere Einnahmen — auf < lg nebeneinander */}
            <div className="grid grid-cols-2 gap-2.5 md:col-span-12 md:gap-4 items-start">
              {/* Gesetzliche Rente netto heute */}
              <div className="space-y-1.5 lg:space-y-2 min-w-0">
                <label
                  htmlFor="retire-pension-net-input"
                  className="inline-flex items-center gap-1 text-[11.5px] sm:text-xs font-semibold text-[#efe7dd] leading-tight"
                >
                  <span className="sm:hidden">Rente netto heute</span>
                  <span className="hidden sm:inline">Gesetzl. Rente netto heute</span>
                  <InfoTooltip
                    title="Netto-Rente in heutiger Kaufkraft (Stand 2026)"
                    text="Steht in deiner jährlichen Renteninformation bzw. Digitalen Rentenübersicht — denke an Abzüge für Steuern & KV/PV! Für Rentenjahrgänge ab 2058 sind 100 % der Bruttorente grundsätzlich steuerpflichtig (nachgelagerte Besteuerung)."
                  />
                </label>
                <FormattedEuroInput
                  id="retire-pension-net-input"
                  value={retirePensionNetToday}
                  min={0}
                  max={15000}
                  ariaLabel="Geschätzte gesetzliche Rente netto heute in Euro pro Monat"
                  onChange={(next) =>
                    onPatchRetireState({ retirePensionNetToday: next })
                  }
                />
                <p className="text-[10px] sm:text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-snug">
                  <span className="lg:hidden print:hidden whitespace-nowrap">
                    A{safePensionAge}: ca. {formatEuro(pensionCalc.pensionAtStartRounded)} nom.
                  </span>
                  <span className="hidden lg:inline print:inline">
                    Ab {safePensionAge} · ca.{' '}
                    {formatEuro(pensionCalc.pensionAtStartRounded)}/Mt. nom.
                  </span>
                </p>
              </div>

              {/* Weitere Einnahmen netto heute */}
              <div className="space-y-1.5 lg:space-y-2 min-w-0">
                <label
                  htmlFor="retire-other-income-input"
                  className="inline-flex items-center gap-1 text-[11.5px] sm:text-xs font-semibold text-[#efe7dd] leading-tight"
                >
                  <span className="sm:hidden">Weitere Einn.</span>
                  <span className="hidden sm:inline">Weitere Einnahmen netto heute</span>
                  <InfoTooltip
                    title="Zusatz-Einkünfte im Ruhestand"
                    text="Regelmäßige monatliche Netto-Zuflüsse im Alter in heutiger Kaufkraft – z. B. Betriebsrente (bAV), Vermietung, Riester-/Rürup-Rente oder private Rentenpolicen nach Steuern."
                  />
                </label>
                <FormattedEuroInput
                  id="retire-other-income-input"
                  value={retireOtherIncomeToday}
                  min={0}
                  max={15000}
                  ariaLabel="Weitere monatliche Einnahmen im Ruhestand netto heute in Euro"
                  onChange={(next) =>
                    onPatchRetireState({ retireOtherIncomeToday: next })
                  }
                />
                <p className="text-[10px] sm:text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-snug">
                  z.&nbsp;B. bAV, Miete, Rürup
                </p>
              </div>
            </div>

            {/* 2. Gewünschter Ausstieg (Alter) inkl. 3 + 3 Pills */}
            <div className="md:col-span-7 space-y-2">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                  <span>Gewünschter Ausstieg</span>
                  <InfoTooltip
                    title="Ausstiegsalter & Brücken-Phase"
                    text={`Hörst du vor dem gesetzlichen Rentenstart (${safePensionAge}) auf zu arbeiten, entsteht eine Brücken-Phase ohne gesetzliche Rente, die dein Depot zu 100 % trägt.`}
                  />
                </span>
                <strong className="text-xs font-bold text-[#e0937a]">
                  Alter {safeExitAge} ({currentYear + yearsToExit})
                </strong>
              </div>

              <input
                type="range"
                min={minExitAge}
                max={safePensionAge}
                step={1}
                aria-label="Gewünschtes Ausstiegsalter"
                value={safeExitAge}
                onChange={(e) =>
                  onPatchRetireState({ retireExitAge: Number(e.target.value) })
                }
                className="wb-slider"
                style={{
                  background:
                    safePensionAge > minExitAge
                      ? `linear-gradient(to right, #e0937a 0%, #e0937a ${
                          ((safeExitAge - minExitAge) /
                            (safePensionAge - minExitAge)) *
                          100
                        }%, #252322 ${
                          ((safeExitAge - minExitAge) /
                            (safePensionAge - minExitAge)) *
                          100
                        }%, #252322 100%)`
                      : '#e0937a',
                }}
              />

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-0.5">
                {exitAgeQuickPills.map((pillAge) => {
                  const active = safeExitAge === pillAge;
                  return (
                    <button
                      key={pillAge}
                      type="button"
                      onClick={() =>
                        onPatchRetireState({ retireExitAge: pillAge })
                      }
                      className={`min-h-[40px] py-1.5 lg:min-h-[44px] lg:py-0 rounded-xl border px-1.5 text-xs font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      {pillAge} J.
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Gesetzl. Rentenstart (63-69) inkl. Abschlags-/Zuschlags-Hinweis */}
            <div className="md:col-span-5 space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                <span>Rentenstart (63–69 J.)</span>
                <InfoTooltip
                  title="Regelaltersgrenze (63–69 Jahre)"
                  text="Die reguläre Altersgrenze liegt in Deutschland aktuell bei 67 Jahren (Stand 2026). Für Frührente mit Abschlägen oder späteren Beginn kannst du 63 bis 69 Jahre testen."
                />
              </span>
              <div className="flex items-center justify-between gap-1 rounded-xl border border-white/15 bg-[#0b0b0b] p-1 tabular-nums">
                <button
                  type="button"
                  aria-label="Gesetzliches Rentenalter senken"
                  disabled={safePensionAge <= 63}
                  title={
                    safePensionAge <= 63
                      ? 'Minimum erreicht (63 Jahre)'
                      : 'Rentenalter um 1 Jahr senken'
                  }
                  onClick={() => {
                    const nextP = Math.max(63, safePensionAge - 1);
                    onPatchRetireState({
                      retirePensionAge: nextP,
                      retireExitAge: Math.min(safeExitAge, nextP),
                    });
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-bold text-[#efe7dd] whitespace-nowrap">
                  {safePensionAge} J.
                </span>
                <button
                  type="button"
                  aria-label="Gesetzliches Rentenalter erhöhen"
                  disabled={safePensionAge >= 69}
                  title={
                    safePensionAge >= 69
                      ? 'Maximum erreicht (69 Jahre)'
                      : 'Rentenalter um 1 Jahr erhöhen'
                  }
                  onClick={() => {
                    const nextP = Math.min(69, safePensionAge + 1);
                    onPatchRetireState({
                      retirePensionAge: nextP,
                      retireExitAge:
                        safeExitAge === safePensionAge ? nextP : safeExitAge,
                    });
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd] hover:border-[#e0937a]/45 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-[10.5px] leading-snug tabular-nums">
                <span
                  className={
                    safePensionAge < 67
                      ? STATUS_HINT.text
                      : safePensionAge > 67
                        ? STATUS_POSITIVE.text
                        : 'text-[#efe7dd]/65'
                  }
                >
                  {safePensionAge < 67
                    ? `Hinweis: ca. ${formatPercent(-(67 - safePensionAge) * 12 * 0.3, 1, 1)} Abschlag (\u22120,3\u00a0%/Mt., Sonderfälle ausgenommen)`
                    : safePensionAge === 67
                      ? 'Regelaltersgrenze (0\u00a0% Abschlag)'
                      : `ca. +${formatPercent((safePensionAge - 67) * 12 * 0.5, 1, 1)} Zuschlag (+0,5\u00a0%/Mt.)`}
                </span>
                <InfoTooltip
                  title="Renten-Abschlag & Zuschlag (Orientierung)"
                  text="In der gesetzlichen Rentenversicherung (Stand 2026) gilt in der Regel −0,3 % pro Monat vor 67 und +0,5 % pro Monat nach 67 (Sonderfälle wie langjährig Versicherte ausgenommen). Deine eingetragene Netto-Rente wird dadurch nicht automatisch verändert."
                />
              </div>
            </div>
          </div>

          {/* Zeile 2: Inflation & Planungs-Endalter (auf < md einklappbar, Desktop offen) */}
          <div className="pt-3 border-t border-white/[0.08] space-y-3">
            <button
              type="button"
              aria-expanded={isRetireSecondaryOpenMobile}
              onClick={() => setIsRetireSecondaryOpenMobile((prev) => !prev)}
              className="wb-no-print md:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <span className="block text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/65">
                  Weitere Parameter
                </span>
                <span className="block text-[11.5px] text-[#efe7dd]/80 tabular-nums leading-snug">
                  Inflation {formatPercent(safeInflationPct, 1, 1)} · Bis Alter {safeEndAge} ({pensionYears} J.)
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
                <span>{isRetireSecondaryOpenMobile ? 'Weniger' : 'Anpassen'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    isRetireSecondaryOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>
            <div
              className={`${
                isRetireSecondaryOpenMobile
                  ? 'grid'
                  : 'hidden md:grid wb-print-block'
              } grid-cols-1 md:grid-cols-2 gap-4`}
            >
            {/* Inflation */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                  <span>Inflation (% p.&nbsp;a.)</span>
                  <InfoTooltip
                    title="Inflation bis und im Ruhestand"
                    text="Bestimmt, wie stark deine Lebenshaltungskosten bis zum Ausstieg nominal steigen und welche reale Rendite im Kaufkraft-Modus übrig bleibt (EZB-Zielwert: ca. 2,0 % p. a.)."
                  />
                </span>
                <strong className="text-xs font-bold text-[#e0937a]">
                  {formatPercent(safeInflationPct, 1, 1)} p.&nbsp;a.
                </strong>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([2.0, 2.6, 3.3] as const).map((rate) => {
                  const active = Math.abs(safeInflationPct - rate) < 0.05;
                  return (
                    <button
                      key={rate}
                      type="button"
                      onClick={() =>
                        onPatchRetireState({ retireInflationPct: rate })
                      }
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      {formatPercent(rate, 1, 1)}
                    </button>
                  );
                })}
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={0.1}
                aria-label="Inflation in Prozent pro Jahr"
                value={clamp(safeInflationPct, 0, 5)}
                onChange={(e) =>
                  onPatchRetireState({
                    retireInflationPct:
                      Math.round(Number(e.target.value) * 10) / 10,
                  })
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    (clamp(safeInflationPct, 0, 5) / 5) * 100
                  }%, #252322 ${
                    (clamp(safeInflationPct, 0, 5) / 5) * 100
                  }%, #252322 100%)`,
                }}
              />
            </div>

            {/* Planungs-Endalter */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                  <span>Planungs-Endalter</span>
                  <InfoTooltip
                    title="Langlebigkeits-Horizont"
                    text="Legt fest, bis zu welchem Lebensalter dein Depot beim Kapitalverzehr inflationsgeschützt ausreichen soll. Ein Horizont bis 95 oder 100 Jahre baut einen ruhigen Sicherheitspuffer ein."
                  />
                </span>
                <strong className="text-xs font-bold text-[#efe7dd]">
                  Bis Alter {safeEndAge} ({pensionYears} Rentenjahre)
                </strong>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {([85, 90, 95, 100] as const).map((endOpt) => {
                  const active = safeEndAge === endOpt;
                  return (
                    <button
                      key={endOpt}
                      type="button"
                      onClick={() =>
                        onPatchRetireState({ retireEndAge: endOpt })
                      }
                      className={`min-h-[44px] rounded-xl border px-2 text-xs font-bold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      {endOpt} J.
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                Gesamter Ruhestands-Horizont: {safeEndAge - safeExitAge} Jahre
                (Alter {safeExitAge} bis {safeEndAge})
              </p>
            </div>
            </div>
          </div>

          {/* Killer-Toggle: Kapitalerhalt vs. Kapitalverzehr (inkl. ehrlicher Glatt-Rendite-Warnung!) */}
          <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
                <span>Entnahme-Ziel für dein Deckungskapital</span>
                <InfoTooltip
                  title="Kapitalerhalt vs. Kapitalverzehr (Barwert-Formel)"
                  text={`Kapitalerhalt rechnet mit deiner ewigen Entnahmequote (${formatPercent(safeSwrPct, 1, 1)}), sodass das Grundvermögen für Erben bestehen bleibt. Kapitalverzehr berechnet den exakten Barwert einer inflationsgeschützten Entnahme-Rente bis Alter ${safeEndAge} (bei ca. ${formatPercent(realReturnPct, 2, 2)} realer Rendite im Ruhestand).`}
                />
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 lg:gap-2.5 tabular-nums">
              <button
                type="button"
                onClick={() => onPatchRetireState({ retirePlanMode: 'preserve' })}
                className={`flex min-h-[68px] lg:min-h-[58px] flex-col lg:flex-row items-start lg:items-center justify-center lg:justify-between gap-0.5 lg:gap-3 rounded-xl border px-2.5 py-2 lg:px-4 lg:py-2.5 text-left transition cursor-pointer ${
                  retirePlanMode === 'preserve'
                    ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#efe7dd]'
                    : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35'
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-xs sm:text-sm font-bold text-[#efe7dd] leading-tight">
                    <span className="lg:hidden">Kapitalerhalt</span>
                    <span className="hidden lg:inline">Kapitalerhalt (ewig behalten)</span>
                  </span>
                  <span className="mt-0.5 block lg:hidden text-[13px] font-bold text-[#e0937a] whitespace-nowrap">
                    {formatEuro(pensionCalc.totalPreserveRounded)}
                  </span>
                  <span className="mt-0.5 block text-[10px] lg:text-[11px] text-[#efe7dd]/60 leading-tight">
                    <span className="lg:hidden">{formatPercent(safeSwrPct, 1, 1)} · ewig</span>
                    <span className="hidden lg:inline">
                      Substanz bleibt erhalten ({formatPercent(safeSwrPct, 1, 1)}-Regel)
                    </span>
                  </span>
                </div>
                <span className="hidden lg:inline text-xs sm:text-sm font-bold text-[#e0937a] whitespace-nowrap">
                  {formatEuro(pensionCalc.totalPreserveRounded)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onPatchRetireState({ retirePlanMode: 'deplete' })}
                className={`flex min-h-[68px] lg:min-h-[58px] flex-col lg:flex-row items-start lg:items-center justify-center lg:justify-between gap-0.5 lg:gap-3 rounded-xl border px-2.5 py-2 lg:px-4 lg:py-2.5 text-left transition cursor-pointer ${
                  retirePlanMode === 'deplete'
                    ? 'border-[#7ab093]/55 bg-[#7ab093]/[0.14] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/35'
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-xs sm:text-sm font-bold text-[#efe7dd] leading-tight">
                    <span className="lg:hidden">Kapitalverzehr</span>
                    <span className="hidden lg:inline">Kapitalverzehr (bis Alter {safeEndAge} aufbrauchen)</span>
                  </span>
                  <span className="mt-0.5 block lg:hidden text-[13px] font-bold text-[#7ab093] whitespace-nowrap">
                    {formatEuro(pensionCalc.totalDepleteRounded)}
                  </span>
                  <span className="mt-0.5 block text-[10px] lg:text-[11px] text-[#efe7dd]/60 leading-tight">
                    <span className="lg:hidden">
                      ca. {formatPercent(pensionCalc.impliedDepleteSwrPct, 1, 1)} · bis A{safeEndAge}
                    </span>
                    <span className="hidden lg:inline">
                      Inflationsgeschützte Rente über {pensionYears} J. (ca.{' '}
                      {formatPercent(pensionCalc.impliedDepleteSwrPct, 1, 1)} Start-Rate)
                    </span>
                  </span>
                </div>
                <span className="hidden lg:inline text-xs sm:text-sm font-bold text-[#7ab093] whitespace-nowrap">
                  {formatEuro(pensionCalc.totalDepleteRounded)}
                </span>
              </button>
            </div>

            {/* Mobile (< lg): 1 ruhige Ersparnis-Zeile + Hinweis ▾ */}
            <div className="lg:hidden print:hidden rounded-xl border border-[#e0937a]/25 bg-[#151210] px-3 py-2 text-[11px] text-[#efe7dd]/[0.82] tabular-nums space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 min-w-0 leading-snug">
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#7ab093]" />
                  <span className="min-w-0">
                    {pensionCalc.savedByDepleteRounded > 0 ? (
                      <>
                        Verzehr spart{' '}
                        <strong className="text-[#7ab093] whitespace-nowrap">
                          {formatEuro(pensionCalc.savedByDepleteRounded)}
                        </strong>
                      </>
                    ) : (
                      <>
                        Mind. {formatEuro(pensionCalc.totalDepleteRounded)} nötig
                      </>
                    )}
                    {retirePlanMode === 'preserve' && (
                      <>
                        {' · Erben? '}
                        <button
                          type="button"
                          onClick={() => onNavigateTab('vermaechtnis')}
                          className="inline font-semibold text-[#e0937a] underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
                        >
                          → Vermächtnis
                        </button>
                      </>
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  aria-expanded={isDepleteHintOpenMobile}
                  onClick={() => setIsDepleteHintOpenMobile((v) => !v)}
                  className="inline-flex min-h-[28px] shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#d8a47f] bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
                >
                  <span>Hinweis</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      isDepleteHintOpenMobile ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
              {isDepleteHintOpenMobile && (
                <p className="border-t border-white/[0.06] pt-2 text-[11px] text-[#d8a47f] leading-relaxed">
                  <strong>Hinweis zu Kapitalverzehr:</strong> Rechnet mit glatter
                  Durchschnittsrendite (
                  <strong>
                    ca. {formatPercent(pensionCalc.impliedDepleteSwrPct, 1, 1)}{' '}
                    Start-Entnahme
                  </strong>
                  ) — plane bei Börsenschwankungen besser einen Sicherheits-Puffer
                  ein (siehe Entnahme-Labor in Z03).
                </p>
              )}
            </div>

            {/* Desktop (lg+) & Print: unveränderter Block */}
            <div className="hidden lg:block print:block space-y-2 rounded-xl border border-[#e0937a]/25 bg-[#151210] px-3.5 py-2.5 text-xs text-[#efe7dd]/[0.82] tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#7ab093]" />
                  {pensionCalc.savedByDepleteRounded > 0 ? (
                    <span>
                      Kapitalverzehr bis Alter {safeEndAge} spart dir ca.{' '}
                      <strong className="text-[#7ab093]">
                        {formatEuro(pensionCalc.savedByDepleteRounded)}
                      </strong>{' '}
                      nötiges Kapital gegenüber Kapitalerhalt (
                      {formatEuro(pensionCalc.totalDepleteRounded)} statt{' '}
                      {formatEuro(pensionCalc.totalPreserveRounded)}).
                    </span>
                  ) : (
                    <span>
                      Bei sehr niedriger realer Rendite (
                      {formatPercent(realReturnPct, 1, 1)}) benötigt eine
                      garantierte Entnahme bis Alter {safeEndAge} mindestens{' '}
                      {formatEuro(pensionCalc.totalDepleteRounded)}.
                    </span>
                  )}
                </p>

                {retirePlanMode === 'preserve' && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('vermaechtnis')}
                    className="wb-no-print inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/[0.08] px-3 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:border-[#e0937a]/55 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
                  >
                    <span>Kapital für Erben · Vermächtnis</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <p className="border-t border-white/[0.06] pt-2 text-[11px] text-[#d8a47f] leading-relaxed">
                <strong>Hinweis zu Kapitalverzehr:</strong> Rechnet mit glatter
                Durchschnittsrendite (
                <strong>
                  entspricht ca.{' '}
                  {formatPercent(pensionCalc.impliedDepleteSwrPct, 1, 1)}{' '}
                  Start-Entnahme
                </strong>
                ) — plane bei Börsenschwankungen besser einen Sicherheits-Puffer
                ein (siehe Entnahme-Labor in Z03)!
              </p>
            </div>
          </div>
        </div>

        {/* 3. Visueller 2-Phasen-Zeitstrahl */}
        {bridgeYears > 0 ? (
          <div
            className={`${SURFACE_DATA} border-[#e0937a]/35 p-4 sm:p-5 space-y-3.5 tabular-nums`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#e0937a]">
                Zwei-Phasen-Zeitstrahl · Früh-Ausstieg mit Alter {safeExitAge}
              </p>
              <span className="text-[11px] text-[#efe7dd]/65">
                Gesamtdauer: {bridgeYears + pensionYears} Jahre ({bridgeYears} J.
                Brücke + {pensionYears} J. Rente)
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06] gap-0.5">
                <div
                  className="h-full bg-gradient-to-r from-[#d8a47f] to-[#e0937a] transition-all duration-300"
                  style={{
                    width: `${
                      (bridgeYears / (bridgeYears + pensionYears)) * 100
                    }%`,
                  }}
                />
                <div
                  className="h-full bg-gradient-to-r from-[#7ab093] to-[#5d8f74] transition-all duration-300"
                  style={{
                    width: `${
                      (pensionYears / (bridgeYears + pensionYears)) * 100
                    }%`,
                  }}
                />
              </div>
              <div className="flex justify-between text-[10.5px] text-[#efe7dd]/60">
                <span>
                  Ausstieg: Alter {safeExitAge} ({currentYear + yearsToExit})
                </span>
                <span>
                  Rentenstart: Alter {safePensionAge} (
                  {currentYear + yearsToPension})
                </span>
                <span>Planungsende: Alter {safeEndAge}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Phase 1: Brücken-Phase */}
              <div className="rounded-xl border border-[#d8a47f]/35 bg-[#d8a47f]/[0.06] p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#d8a47f]">
                    Phase 1 — Brücken-Phase (Alter {safeExitAge} →{' '}
                    {safePensionAge})
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_HINT.pill}`}
                  >
                    100&nbsp;% vom Depot
                  </span>
                </div>
                <p className="text-xs text-[#efe7dd]/[0.88] leading-relaxed">
                  <strong>
                    {formatEuro(pensionCalc.bridgeMonthlyToday)}/Mt. heute
                  </strong>
                  {kvMonthlyActive > 0
                    ? ` (inkl. ${formatEuro(kvMonthlyActive)} KV)`
                    : ''}{' '}
                  · {formatEuro(pensionCalc.bridgeMonthlyAtExitRounded)}/Mt. bei
                  Ausstieg →{' '}
                  <strong className="text-[#e0937a]">
                    ca. {formatEuro(pensionCalc.bridgeCapitalAtExitRounded)}{' '}
                    zusätzlich nötig
                  </strong>{' '}
                  <span className="text-[#efe7dd]/60">
                    ({bridgeYears} J. ohne Rente · ca.{' '}
                    {formatEuro(pensionCalc.bridgeCapitalTodayRounded)} Kaufkraft
                    heute)
                  </span>
                </p>
              </div>

              {/* Phase 2: Renten-Phase */}
              <div className="rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.06] p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#7ab093]">
                    Phase 2 — Renten-Phase (Alter {safePensionAge} → {safeEndAge}
                    )
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_POSITIVE.pill}`}
                  >
                    Rente + Depot-Entnahme
                  </span>
                </div>
                <p className="text-xs text-[#efe7dd]/[0.88] leading-relaxed">
                  <strong>
                    {formatEuro(pensionCalc.gapToday)}/Mt. Lücke heute
                  </strong>{' '}
                  →{' '}
                  <strong className="text-[#efe7dd]">
                    {formatEuro(pensionCalc.gapAtStartRounded)}/Mt.
                  </strong>{' '}
                  zum Rentenstart · Rücklage bei Alter {safeExitAge}:{' '}
                  <strong className="text-[#7ab093]">
                    ca. {formatEuro(pensionCalc.activePhase2SeedRounded)}
                  </strong>{' '}
                  <span className="text-[#efe7dd]/60">
                    (wächst bis {safePensionAge} auf{' '}
                    {formatEuro(pensionCalc.activePhase2AtPensionRounded)})
                  </span>
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="lg:hidden print:hidden flex items-center gap-2.5 rounded-xl border border-[#7ab093]/25 bg-[#7ab093]/[0.06] px-3 py-2 text-[11.5px] leading-snug tabular-nums">
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-[#7ab093]"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold text-[#7ab093]">
                  1-Phasen-Ruhestand ({safePensionAge}–{safeEndAge}&nbsp;J.)
                </p>
                <p className="text-[11px] text-[#efe7dd]/65">
                  Für Brücke: Ausstieg &lt;&nbsp;{safePensionAge}&nbsp;J. wählen
                </p>
              </div>
            </div>
            <div
              className={`hidden lg:flex print:flex ${SURFACE_DATA} px-4 py-3.5 flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs tabular-nums`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${STATUS_POSITIVE.pill}`}
                >
                  1-Phasen-Ruhestand
                </span>
                <span className="text-[#efe7dd]/85">
                  <strong>
                    Renten-Phase (Alter {safePensionAge} → {safeEndAge}):
                  </strong>{' '}
                  Rente + Depot-Entnahme ({formatEuro(pensionCalc.gapToday)}/Mt.
                  Lücke heute → {formatEuro(pensionCalc.gapAtStartRounded)}/Mt. zum
                  Rentenstart)
                </span>
              </div>
              <span className="text-[11px] text-[#efe7dd]/55">
                Für Brücken-Phase Ausstieg &lt; {safePensionAge} wählen (z.&nbsp;B.
                55)
              </span>
            </div>
          </>
        )}

        {/* 4. Visueller Einkommens-Balken (inkl. Weitere Einnahmen in #8f96a3) */}
        <div className={`${SURFACE_DATA} p-4 sm:p-5 space-y-4 tabular-nums`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
              Einkommen im Alter (ab Alter {safePensionAge})
            </h4>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#7ab093] font-medium whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#7ab093]" />
                <span className="lg:hidden print:hidden">Rente</span>
                <span className="hidden lg:inline print:inline">Gesetzliche Rente</span>
              </span>
              {pensionCalc.otherIncomeToday > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#8f96a3] font-medium whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8f96a3]" />
                  <span className="lg:hidden print:hidden">Zusatz</span>
                  <span className="hidden lg:inline print:inline">Weitere Einnahmen</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-[#e0937a] font-medium whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-full bg-[#e0937a]" />
                <span className="lg:hidden print:hidden">Depot-Entnahme</span>
                <span className="hidden lg:inline print:inline">Benötigte Depot-Entnahme</span>
              </span>
            </div>
          </div>

          {(() => {
            const totalToday = Math.max(1, pensionCalc.spendingToday);
            const pensionPctToday = clamp(
              (pensionCalc.pensionCoveredToday / totalToday) * 100,
              0,
              100
            );
            const otherPctToday = clamp(
              (pensionCalc.otherCoveredToday / totalToday) * 100,
              0,
              100 - pensionPctToday
            );
            const gapPctToday = Math.max(
              0,
              100 - pensionPctToday - otherPctToday
            );

            const totalStart = Math.max(1, pensionCalc.spendingAtStartDisplay);
            const pensionPctStart = clamp(
              (pensionCalc.pensionCoveredAtStart / totalStart) * 100,
              0,
              100
            );
            const otherPctStart = clamp(
              (pensionCalc.otherCoveredAtStart / totalStart) * 100,
              0,
              100 - pensionPctStart
            );
            const gapPctStart = Math.max(
              0,
              100 - pensionPctStart - otherPctStart
            );

            return (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#efe7dd]/80">
                      1. In heutiger Kaufkraft
                    </span>
                    <span className="text-[#efe7dd]/75">
                      <span className="text-[#7ab093] font-semibold">
                        {formatEuro(pensionCalc.pensionCoveredToday)} Rente
                      </span>
                      {pensionCalc.otherCoveredToday > 0 && (
                        <>
                          {' '}
                          +{' '}
                          <span className="text-[#8f96a3] font-semibold">
                            {formatEuro(pensionCalc.otherCoveredToday)} Zusatz
                          </span>
                        </>
                      )}{' '}
                      +{' '}
                      <span className="text-[#e0937a] font-semibold">
                        {formatEuro(pensionCalc.gapToday)} Depot
                      </span>{' '}
                      ={' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(pensionCalc.spendingToday)}/Mt.
                        Wunsch-Ausgaben
                      </strong>
                    </span>
                  </div>
                  <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    {pensionPctToday > 0 && (
                      <div
                        className="h-full bg-[#7ab093] transition-all duration-300"
                        style={{ width: `${pensionPctToday}%` }}
                      />
                    )}
                    {otherPctToday > 0 && (
                      <div
                        className="h-full bg-[#8f96a3] transition-all duration-300"
                        style={{ width: `${otherPctToday}%` }}
                      />
                    )}
                    {gapPctToday > 0 && (
                      <div
                        className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                        style={{ width: `${gapPctToday}%` }}
                      />
                    )}
                  </div>
                </div>

                {/* Balken 2: Nominal zum Rentenstart */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#efe7dd]/80">
                      2. Zum Rentenstart (Alter {safePensionAge} ·{' '}
                      {currentYear + yearsToPension} ·{' '}
                      {formatPercent(safeInflationPct, 1, 1)} Infl.)
                    </span>
                    <span className="text-[#efe7dd]/75">
                      <span className="text-[#7ab093] font-semibold">
                        {formatEuro(pensionCalc.pensionCoveredAtStart)} Rente
                      </span>
                      {pensionCalc.otherCoveredAtStart > 0 && (
                        <>
                          {' '}
                          +{' '}
                          <span className="text-[#8f96a3] font-semibold">
                            {formatEuro(pensionCalc.otherCoveredAtStart)} Zusatz
                          </span>
                        </>
                      )}{' '}
                      +{' '}
                      <span className="text-[#e0937a] font-semibold">
                        {formatEuro(pensionCalc.gapAtStartRounded)} Depot
                      </span>{' '}
                      ={' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(pensionCalc.spendingAtStartDisplay)}/Mt.
                        Wunsch-Ausgaben
                      </strong>
                    </span>
                  </div>
                  <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    {pensionPctStart > 0 && (
                      <div
                        className="h-full bg-[#7ab093] transition-all duration-300"
                        style={{ width: `${pensionPctStart}%` }}
                      />
                    )}
                    {otherPctStart > 0 && (
                      <div
                        className="h-full bg-[#8f96a3] transition-all duration-300"
                        style={{ width: `${otherPctStart}%` }}
                      />
                    )}
                    {gapPctStart > 0 && (
                      <div
                        className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                        style={{ width: `${gapPctStart}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* 3 Ergebnis-Karten (SURFACE_DATA) + Brutto-Steuer-Hinweis */}
        <div className="space-y-3 tabular-nums">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-3.5">
            {/* KPI 1 */}
            <div
              className={`wb-print-bg-soft ${SURFACE_DATA} p-2.5 lg:p-5 space-y-0.5 lg:space-y-1.5 min-w-0`}
            >
              <p className="text-[9.5px] lg:text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60 leading-snug">
                Lücke heutige Kaufkraft
              </p>
              <p className="font-serif-elegant text-lg sm:text-2xl lg:text-3xl font-bold text-[#efe7dd] wb-print-ink whitespace-nowrap">
                {formatEuro(pensionCalc.gapToday)}
                <span className="text-xs lg:text-xl font-semibold text-[#efe7dd]/70"> / Mt.</span>
              </p>
              <p
                className={`${
                  pensionCalc.pensionSurplusToday > 0
                    ? ''
                    : 'hidden lg:block print:block'
                } text-[10px] lg:text-[11px] text-[#efe7dd]/65 leading-snug`}
              >
                {pensionCalc.pensionSurplusToday > 0
                  ? `Budget gedeckt (+${formatEuro(pensionCalc.pensionSurplusToday)}/Mt.)`
                  : `${formatEuro(pensionCalc.spendingToday)} \u2212 ${formatEuro(pensionCalc.pensionToday)}${
                      pensionCalc.otherIncomeToday > 0
                        ? ` \u2212 ${formatEuro(pensionCalc.otherIncomeToday)}`
                        : ''
                    }`}
              </p>
            </div>

            {/* KPI 2 */}
            <div
              className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/[0.32] p-2.5 lg:p-5 space-y-0.5 lg:space-y-1.5 min-w-0`}
            >
              <p className="text-[9.5px] lg:text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a] leading-snug">
                Lücke bei Alter {safePensionAge} (nominal)
              </p>
              <p className="font-serif-elegant text-lg sm:text-2xl lg:text-3xl font-bold text-[#e0937a] wb-print-accent whitespace-nowrap">
                {formatEuro(pensionCalc.gapAtStartRounded)}
                <span className="text-xs lg:text-xl font-semibold text-[#e0937a]/80"> / Mt.</span>
              </p>
              <p className="hidden lg:block print:block text-[10px] lg:text-[11px] text-[#efe7dd]/65 leading-snug">
                In {yearsToPension} J. ({currentYear + yearsToPension}) ·{' '}
                {formatPercent(safeInflationPct, 1, 1)} Infl.
              </p>
            </div>

            {/* KPI 3 */}
            <div
              className={`col-span-2 lg:col-span-1 wb-print-bg-soft ${SURFACE_DATA} p-3.5 lg:p-5 space-y-2 lg:space-y-2.5`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
                  Benötigtes Deckungskapital
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold text-[#efe7dd]/75 whitespace-nowrap">
                    nom. A{safePensionAge}
                  </span>
                  <span className="rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-bold text-[#e0937a] whitespace-nowrap">
                    {retirePlanMode === 'deplete'
                      ? `Verzehr bis ${safeEndAge}`
                      : `bei ${formatPercent(safeSwrPct, 1, 1)}`}
                  </span>
                </div>
              </div>

              <p className="font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd] wb-print-ink">
                {formatEuro(pensionCalc.activeRequiredRounded)}
              </p>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#efe7dd]/80">
                    Deckungsgrad: {formatPercent(pensionCalc.coveragePct, 0)}
                  </span>
                  <div className="text-right">
                    <span
                      className={`font-semibold ${
                        pensionCalc.isCovered
                          ? STATUS_POSITIVE.text
                          : STATUS_HINT.text
                      }`}
                    >
                      {pensionCalc.isCovered
                        ? `Gedeckt (+${formatEuro(pensionCalc.capitalDiffRounded)})`
                        : `Fehlt: ${formatEuro(Math.abs(pensionCalc.capitalDiffRounded))}`}
                    </span>
                    {!pensionCalc.isCovered && (
                      <span className="block text-[10px] text-[#d8a47f]/90">
                        (≈ {formatEuro(pensionCalc.uncoveredMonthlyToday)}/Mt. heute)
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      pensionCalc.isCovered
                        ? 'bg-[#7ab093]'
                        : 'bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae]'
                    }`}
                    style={{
                      width: `${clamp(
                        pensionCalc.coveragePct > 0
                          ? Math.max(3, pensionCalc.coveragePct)
                          : 0,
                        0,
                        100
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-[10.5px] leading-snug text-[#efe7dd]/60">
                  Projiziertes Depot bis Alter {safeExitAge}: ca.{' '}
                  {formatEuro(pensionCalc.projectedAtExitRounded)} (vor Steuern,
                  konstante Sparrate {formatEuro(monthlySavings)}/Mt.).
                </p>
                <div className="lg:hidden print:hidden border-t border-white/[0.06] pt-1">
                  <button
                    type="button"
                    aria-expanded={isZ02MethodOpenMobile}
                    onClick={() => setIsZ02MethodOpenMobile((v) => !v)}
                    className="flex min-h-[36px] w-full items-center justify-between gap-2 bg-transparent border-0 p-0 text-left text-[10.5px] font-semibold text-[#efe7dd]/60 hover:text-[#e0937a] transition cursor-pointer"
                  >
                    <span>Methodik (Z01 vs. Z02)</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        isZ02MethodOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                      }`}
                    />
                  </button>
                  {isZ02MethodOpenMobile && (
                    <p className="pb-1 pt-1 text-[10.5px] leading-relaxed text-[#efe7dd]/55">
                      FIRE-Stufen (Z01) rechnen im Kaufkraft-Modus mit
                      inflationsangepasster Sparrate; der Rentenlücken-Vergleich
                      hier mit konstanter nominaler Sparrate.
                    </p>
                  )}
                </div>
                <p className="hidden lg:block print:block text-[10px] leading-snug text-[#efe7dd]/[0.48]">
                  FIRE-Stufen{' '}
                  <span className="lg:hidden">(Z01)</span>
                  <span className="hidden lg:inline">in Zone 01</span>{' '}
                  rechnen im Kaufkraft-Modus mit
                  inflationsangepasster Sparrate; der Rentenlücken-Vergleich
                  hier mit konstanter nominaler Sparrate.
                </p>
              </div>
            </div>
          </div>

          {/* 1-Zeilen-Hinweis Netto-Wunsch vs. Brutto-Entnahme auf Gewinnanteil */}
          {pensionCalc.gapToday > 0 && (
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.07] bg-[#141312] px-3 py-2 lg:px-3.5 text-[11px] lg:text-[11.5px] text-[#efe7dd]/[0.72] leading-snug">
              <span className="min-w-0">
                <span className="lg:hidden">
                  Netto <strong className="text-[#efe7dd]">{formatEuro(pensionCalc.gapToday)}/Mt.</strong> erfordert wegen Steuer auf Gewinne ggf. mehr brutto.
                </span>
                <span className="hidden lg:inline">
                  Willst du im Alter{' '}
                  <strong className="text-[#efe7dd]">
                    {formatEuro(pensionCalc.gapToday)}/Mt. netto
                  </strong>{' '}
                  (heutige Kaufkraft) nutzen, musst du für Kapitalertragsteuer auf
                  den <strong className="text-[#e0937a]">Gewinnanteil</strong>{' '}
                  ggf. etwas mehr brutto entnehmen.
                </span>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('steuern')}
                className="wb-no-print inline-flex min-h-[36px] lg:min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/[0.08] px-2.5 lg:px-3 py-1 lg:py-1.5 text-[11px] font-semibold text-[#e0937a] hover:border-[#e0937a]/55 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
              >
                <span className="lg:hidden">Steuern</span>
                <span className="hidden lg:inline">Steuern &amp; FIFO</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="entnahme-zone-02" className="space-y-6">
      {/* ======================== ZONE 02 · 3-TÖPFE-PUFFER & ENTNAHME-LABOR ======================== */}
      <ZoneHeader id="entnahme-zone-02" num="03" title="3-Töpfe-Puffer & Entnahme-Labor" className="scroll-mt-24 pt-2" />

      {/* 1. Einheitliches Quellen-Steuerband (SURFACE_CONTROL, ohne truncate!) */}
      <div
        className={`wb-card ${SURFACE_CONTROL} p-4 sm:p-5 space-y-4 tabular-nums`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Gemeinsame Datenquelle für Puffer &amp; Labor
            </p>
            <h3 className="mt-0.5 font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Kapital-, Entnahme- &amp; Rendite-Basis
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                safeWdSwrPct > 4.5
                  ? STATUS_CAUTION.box
                  : 'border-[#e0937a]/35 bg-[#141211] text-[#efe7dd]'
              }`}
            >
              {safeWdSwrPct > 4.5 ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#c96a61]" />
              ) : (
                <Wallet className="h-4 w-4 shrink-0 text-[#e0937a]" />
              )}
              <span className="flex flex-col leading-tight lg:hidden print:hidden">
                <span className="text-[11.5px]">
                  <span className="font-medium text-[#efe7dd]/65">Start-Entnahme:</span>{' '}
                  <strong>{formatEuro(activeZone2AnnualWd)}/J.</strong> ·{' '}
                  <strong
                    className={
                      safeWdSwrPct > 4.5 ? STATUS_CAUTION.text : 'text-[#e0937a]'
                    }
                  >
                    {formatPercent(safeWdSwrPct, 1, 1)}
                  </strong>
                </span>
                <span className="mt-0.5 text-[10.5px] font-normal text-[#efe7dd]/65">
                  entspricht {formatEuro(activeZone2MonthlyWd)}/Mt.
                </span>
              </span>
              <span className="hidden lg:inline print:inline">
                Start-Entnahme:{' '}
                <strong>{formatEuro(activeZone2AnnualWd)}/J.</strong> (
                {formatEuro(activeZone2MonthlyWd)}/Mt.) ·{' '}
                <strong
                  className={
                    safeWdSwrPct > 4.5 ? STATUS_CAUTION.text : 'text-[#e0937a]'
                  }
                >
                  {formatPercent(safeWdSwrPct, 1, 1)}
                </strong>
              </span>
            </div>

            {Math.abs(safeWdSwrPct - safeSwrPct) >= 0.05 && (
              <button
                type="button"
                onClick={() => onPatchRetireState({ wdSwrPct: safeSwrPct })}
                className="wb-no-print min-h-[44px] rounded-xl border border-white/[0.12] bg-[#0d0c0c] px-3 py-2 text-[11px] font-semibold text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
              >
                Auf Zone 01 ({formatPercent(safeSwrPct, 1, 1)}) setzen
              </button>
            )}
          </div>
        </div>

        {safeWdSwrPct > 4.5 && (
          <CompactWarningBanner
            tone="caution"
            summary={`Erhöhtes Entnahme-Risiko: ${formatPercent(safeWdSwrPct, 1, 1)} Start-Entnahme (> 4,5\u00a0%)`}
          >
            Mit {formatPercent(safeWdSwrPct, 1, 1)} Start-Entnahme (
            {formatEuro(activeZone2AnnualWd)}/Jahr auf{' '}
            {formatEuro(activeZone2Capital)}) steigt die Gefahr einer
            vorzeitigen Depot-Erschöpfung bei frühen Marktrücksetzern
            deutlich. Prüfe unten Grenzen, VPW oder den 3-Töpfe-Puffer.
          </CompactWarningBanner>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Startkapital-Wahl */}
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
              <span>Startkapital zum Ruhestands-Beginn</span>
              <InfoTooltip
                title="Welches Kapital soll getestet werden?"
                text={`Speist synchron 3-Töpfe-Puffer und Labor: „Zielkapital“ stammt aus Fundament, „Full-FIRE“ (real · Z01) ist in heutiger Kaufkraft gerechnet und „Rentenlücke“ (nom. A${safePensionAge} · Z02${
                  gapCapRawRounded >= 10_000
                    ? `, entspricht heute ca. ${formatCompactK(gapCapTodayEquiv)} Kaufkraft`
                    : ''
                }) nominal zum Rentenstart in ${yearsToPension} Jahren.`}
              />
            </span>
            <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
              {(
                [
                  {
                    id: 'target' as const,
                    label: 'Zielkapital',
                    shortLabel: 'Zielkapital',
                    sub: 'aus Fundament',
                    shortSub: 'Fundament',
                    val: targetCapRounded,
                    tip: null as null | { title: string; text: string },
                  },
                  {
                    id: 'fullFire' as const,
                    label: 'Full-FIRE-Kapital',
                    shortLabel: 'Full-FIRE',
                    sub: 'real · Z01',
                    shortSub: 'real · Z01',
                    val: fullFireCapRounded,
                    tip: null as null | { title: string; text: string },
                  },
                  {
                    id: 'gapCapital' as const,
                    label: 'Rentenlücken-Kapital',
                    shortLabel: 'Lücke',
                    sub:
                      gapCapRawRounded >= 10_000
                        ? `nom. A${safePensionAge} · Z02`
                        : 'Fallback Ziel',
                    shortSub:
                      gapCapRawRounded >= 10_000
                        ? 'nom. · Z02'
                        : 'Fallback',
                    val: gapCapRounded,
                    tip:
                      gapCapRawRounded >= 10_000
                        ? {
                            title: `Nominales Kapital bei Alter ${safePensionAge}`,
                            text: `Das Rentenlücken-Kapital (${formatEuro(gapCapRounded)}) ist nominal zum Rentenstart in ${yearsToPension} Jahren gerechnet. Bei ${formatPercent(safeInflationPct, 1, 1)} Inflation entspricht das heute ca. ${formatCompactK(gapCapTodayEquiv)} Kaufkraft (bei ${formatPercent(safeSwrPct, 1, 1)} Entnahme).`,
                          }
                        : null,
                  },
                ]
              ).map((opt) => {
                const active = wdCapitalSource === opt.id;
                return (
                  <div
                    key={opt.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onPatchRetireState({ wdCapitalSource: opt.id })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPatchRetireState({ wdCapitalSource: opt.id });
                      }
                    }}
                    className={`flex min-h-[56px] lg:min-h-[58px] flex-col items-center lg:items-start justify-center rounded-xl border px-1.5 lg:px-3 py-1.5 lg:py-2 text-center lg:text-left transition cursor-pointer min-w-0 ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="text-[10.5px] lg:text-[11px] font-semibold leading-snug truncate max-w-full">
                      <span className="lg:hidden">{opt.shortLabel}</span>
                      <span className="hidden lg:inline">{opt.label}</span>
                    </span>
                    <span className="mt-0.5 text-[11.5px] lg:text-xs font-bold text-[#e0937a] whitespace-nowrap">
                      <span className="lg:hidden">{formatCompactK(opt.val)}</span>
                      <span className="hidden lg:inline">{formatEuro(opt.val)}</span>
                    </span>
                    <span className="inline-flex items-center justify-center lg:justify-start gap-1 text-[9.5px] text-[#efe7dd]/55 whitespace-nowrap">
                      <span className="lg:hidden">{opt.shortSub}</span>
                      <span className="hidden lg:inline">{opt.sub}</span>
                      {opt.tip && (
                        <span
                          className="hidden lg:inline-flex print:inline-flex shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <InfoTooltip title={opt.tip.title} text={opt.tip.text} />
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rendite-Quelle (Fundament-Mix ohne truncate!) */}
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
              <span>Rendite-Quelle (Wachstums-Kern / Depot)</span>
              <InfoTooltip
                title="Transparente Rendite-Annahme"
                text="Bestimmt die erwartete Jahresrendite des Wachstums-Kerns (Topf 3 bzw. reines Depot) – sowohl für den Cash-Drag-Vergleich als auch als exakte geometrische Durchschnittsrendite im Entnahme-Labor."
              />
            </span>
            <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
              {(
                [
                  {
                    id: 'fundament' as const,
                    label: 'Fundament-Mix',
                    shortLabel: 'Plan',
                    rateText: `${formatPercent(effectiveNominalReturnPct, 2, 2)} p. a.`,
                    shortRateText: formatPercent(effectiveNominalReturnPct, 2, 2),
                    tipTitle: 'Fundament-Mix (deine Vermögensstruktur)',
                    tipText: `Übernimmt automatisch die gewichtete Modell-Rendite deiner aktuellen Vermögensstruktur aus Tab 01 Fundament (${formatPercent(effectiveNominalReturnPct, 2, 2)} p. a. vor Steuern, inkl. dortiger Cash-Reserve).`,
                  },
                  {
                    id: 'world7' as const,
                    label: 'ETF-Referenz',
                    shortLabel: 'ETF',
                    rateText: '7,00\u00a0% p. a.',
                    shortRateText: '7,00\u00a0%',
                    tipTitle: 'ETF-Referenz (7,00 % p. a.)',
                    tipText:
                      'Langfristiger historischer Orientierungswert eines reinen globalen Aktien-ETFs in nominalen Euro vor Steuern und Produktkosten (Stand 2026).',
                  },
                  {
                    id: 'cautious5' as const,
                    label: 'Vorsichtig',
                    shortLabel: 'Vorsichtig',
                    rateText: '5,00\u00a0% p. a.',
                    shortRateText: '5,00\u00a0%',
                    tipTitle: 'Vorsichtige Planung (5,00 % p. a.)',
                    tipText:
                      'Defensivere Rendite-Annahme für gemischte Ruhestands-Depots oder zurückhaltende Kapitalmarkt-Erwartungen.',
                  },
                ]
              ).map((opt) => {
                const active = wdReturnSource === opt.id;
                return (
                  <div
                    key={opt.id}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onPatchRetireState({ wdReturnSource: opt.id })
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPatchRetireState({ wdReturnSource: opt.id });
                      }
                    }}
                    className={`flex min-h-[50px] lg:min-h-[58px] flex-col items-center lg:items-start justify-center rounded-xl border px-2 lg:px-3 py-1.5 lg:py-2 text-center lg:text-left transition cursor-pointer min-w-0 ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-center lg:justify-between gap-1.5">
                      <span className="text-[11px] font-semibold leading-snug">
                        <span className="lg:hidden">{opt.shortLabel}</span>
                        <span className="hidden lg:inline">{opt.label}</span>
                      </span>
                      <span
                        className="hidden lg:inline-flex"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <InfoTooltip title={opt.tipTitle} text={opt.tipText} />
                      </span>
                    </div>
                    <span className="mt-0.5 text-[11.5px] lg:text-xs font-bold text-[#e0937a] whitespace-nowrap">
                      <span className="lg:hidden">{opt.shortRateText}</span>
                      <span className="hidden lg:inline">{opt.rateText}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2. 3-Töpfe-Entnahme-Puffer 2.0 */}
      <MobileCollapsibleSection
        id="entnahme-buckets-mobile"
        eyebrow="Zone 03 · Liquiditäts-Puffer"
        title="3-Töpfe-Entnahme-Puffer (Cash · Reserve · Wachstumskern)"
        summary={`${formatCompactK(activeZone2Capital)} · ${formatEuro(activeZone2MonthlyWd)}/Mt.`}
        defaultOpenMobile
      >
      <BucketStrategyCard
        capitalEuro={activeZone2Capital}
        capitalSourceLabel={activeZone2CapitalLabel}
        annualWithdrawalEuro={activeZone2AnnualWd}
        withdrawalRatePct={safeWdSwrPct}
        equityReturnPct={activeZone2ReturnPct}
        returnSourceId={wdReturnSource}
        durationYears={wdDurationYears}
        useInflation={wdUseInflation}
        inflationPct={safeInflationPct}
        bucketCashYears={bucketCashYears}
        bucketReserveYears={bucketReserveYears}
        bucketRefillRule={bucketRefillRule}
        crashYear={safeLabCrashYear}
        crashBenefitEuro={liveBucketCrashBenefitEuro}
        isRealView={wdShowReal}
        isBucketsActiveInLab={wdUseBuckets}
        onActivateBucketsInLab={() => {
          onPatchRetireState({
            wdUseBuckets: true,
            wdChartView: 'timing',
          });
          window.dispatchEvent(
            new CustomEvent('yc:expand-mobile-zone', {
              detail: { targetId: 'entnahme-lab-mobile' },
            })
          );
          window.dispatchEvent(
            new CustomEvent('yc:expand-mobile-zone', {
              detail: { targetId: 'withdrawal-lab-chart' },
            })
          );
          requestAnimationFrame(() => {
            scrollToZoneWithOffset('withdrawal-lab-chart');
          });
        }}
        onChangeCashYears={(years) =>
          onPatchRetireState({ bucketCashYears: years })
        }
        onChangeReserveYears={(years) =>
          onPatchRetireState({ bucketReserveYears: years })
        }
        onChangeRefillRule={(rule) =>
          onPatchRetireState({ bucketRefillRule: rule })
        }
      />
      </MobileCollapsibleSection>

      {/* 3. & 4. Reihenfolge-Risiko- & Entnahme-Strategien-Labor + Jahr-für-Jahr-Tabelle */}
      <MobileCollapsibleSection
        id="entnahme-lab-mobile"
        eyebrow="Zone 03 · Labor"
        title="Entnahme-Strategien-Labor & Jahr-für-Jahr-Verlauf"
        summary={`Ab ${safeExitAge} J. · ${wdDurationYears} J. Simulation`}
      >
      <WithdrawalLabCard
        startAge={safeExitAge}
        capitalEuro={activeZone2Capital}
        capitalSourceLabel={activeZone2CapitalLabel}
        equityReturnPct={activeZone2ReturnPct}
        returnSourceLabel={activeZone2ReturnLabel}
        inflationPct={safeInflationPct}
        wdSwrPct={safeWdSwrPct}
        wdDurationYears={wdDurationYears}
        wdStrategy={wdStrategy}
        wdUseBuckets={wdUseBuckets}
        wdUseInflation={wdUseInflation}
        wdSpendingSmile={wdSpendingSmile}
        wdCrashYear={wdCrashYear}
        wdCrashDropPct={wdCrashDropPct}
        wdChartView={wdChartView}
        wdShowReal={wdShowReal}
        bucketCashYears={bucketCashYears}
        bucketReserveYears={bucketReserveYears}
        bucketRefillRule={bucketRefillRule}
        onChangeSwrPct={(next) => onPatchRetireState({ wdSwrPct: next })}
        onChangeDurationYears={(next) =>
          onPatchRetireState({ wdDurationYears: next })
        }
        onChangeStrategy={(next) => onPatchRetireState({ wdStrategy: next })}
        onChangeUseBuckets={(next) =>
          onPatchRetireState({ wdUseBuckets: next })
        }
        onChangeUseInflation={(next) =>
          onPatchRetireState({ wdUseInflation: next })
        }
        onChangeSpendingSmile={(next) =>
          onPatchRetireState({ wdSpendingSmile: next })
        }
        onChangeCrashYear={(next) => onPatchRetireState({ wdCrashYear: next })}
        onChangeCrashDropPct={(next) =>
          onPatchRetireState({ wdCrashDropPct: next })
        }
        onChangeChartView={(next) => onPatchRetireState({ wdChartView: next })}
        onChangeShowReal={(next) => onPatchRetireState({ wdShowReal: next })}
        ownerName={ownerName}
      />
      </MobileCollapsibleSection>

      {/* ======================== ABSCHLUSS-BAND: VERTIEFEND WEITERRECHNEN (OHNE TRUNCATE) ======================== */}
      <div className="wb-no-print hidden lg:block print:block space-y-3 pt-2">
        <ZoneHeader title="Vertiefend weiterrechnen" className="pt-0" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
          {(
            [
              {
                tab: 'projektion' as DashboardTabId,
                title: 'Projektion',
                sub: 'Anspar-Korridor & 500 Läufe',
                Icon: TrendingUp,
              },
              {
                tab: 'stresstest' as DashboardTabId,
                title: 'Stresstest',
                sub: 'Crash-Zeitmaschine im Aufbau',
                Icon: Activity,
              },
              {
                tab: 'steuern' as DashboardTabId,
                title: 'Steuern & FIFO',
                sub: 'Abgeltungssteuer, Vorabpauschale & FIFO',
                Icon: Scale,
              },
              {
                tab: 'vermaechtnis' as DashboardTabId,
                title: 'Vermächtnis',
                sub: 'Erben, Schenken & Freibeträge',
                Icon: HeartHandshake,
              },
            ] as const
          ).map(({ tab, title, sub, Icon }) => (
            <button
              key={tab}
              type="button"
              onClick={() => onNavigateTab(tab)}
              className={`group flex min-h-[76px] items-center justify-between gap-3 ${SURFACE_DATA} px-4 py-3 text-left hover:border-[#e0937a]/45 transition cursor-pointer`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs sm:text-sm font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors">
                    {title}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-[#efe7dd]/65">
                    {sub}
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#efe7dd]/40 group-hover:translate-x-0.5 group-hover:text-[#e0937a] transition-all" />
            </button>
          ))}
        </div>
      </div>
      </MobileZonePanel>
      <MobileZoneFooterNav tabTitle="Entnahme & Rente" />
    </div>
    </MobileZoneProvider>
  );
};

export default EntnahmeRenteTab;
