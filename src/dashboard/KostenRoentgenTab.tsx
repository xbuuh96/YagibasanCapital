import React, { useMemo, useState, useEffect } from 'react';
import {
  Clock,
  TrendingDown,
  Sparkles,
  Check,
  RotateCcw,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_TOOL,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader, splitZoneLabel } from './ZoneHeading';
import {
  MobileCollapsibleSection,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  OptimisticReturnHint,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const KOSTEN_MOBILE_ZONES = [
  { id: 'kosten-zone-1', num: '01', label: 'Lebenszeit' },
  { id: 'kosten-zone-2', num: '02', label: 'Produkt-Gebühren' },
  { id: 'kosten-zone-3', num: '03', label: 'Verträge & Challenge' },
] as const;
import type { DashboardTabId } from './dashboardConfig';
import type { WealthItem } from './WealthAllocationCard';
import {
  INFLATION_RATE,
  clamp,
  formatEuro,
  formatIntegerDE,
  formatAxisEuro,
  formatPercent,
  formatYearsMonths,
  formatAgeWithMonths,
  niceScaleMax,
  calcMonthsToTarget,
  calcFutureValue,
  solveRiyAnnualPct,
  ReturnBreakdownBox,
  KostenCheckCard,
  BigThreeComparisonCard,
} from './KostenRoentgenParts';
import { VertraegeCockpit, monthlyEquivalent } from './VertraegeCockpit';
import { FundSwitchCalculator } from './FundSwitchCalculator';
import type {
  SubscriptionItem,
  SubscriptionRhythm,
  SubscriptionCategory,
  SubscriptionStatus,
} from './VertraegeCockpit';

export type {
  SubscriptionItem,
  SubscriptionRhythm,
  SubscriptionCategory,
  SubscriptionStatus,
};

export type CostReturnBasis = 'invested' | 'world7' | 'total' | 'manual';
export type CostCompareMode =
  | 'bank-fonds'
  | 'rentenpolice'
  | 'vermoegensverwaltung'
  | 'direktbank';
export type CostStartMode = 'invested' | 'total' | 'custom';
export type CostFeeUnit = 'euro' | 'percent';

export interface KostenChallengeItem {
  id: 'abos' | 'telecom' | 'versicherungen' | 'alltag';
  enabled: boolean;
  amount: number;
}

export interface KostenRoentgenTabProps {
  startCapital: number;
  grossAssets: number;
  investedAssets: number;
  wealthItems: WealthItem[];
  currentAge: number;
  monthlyFixed: number;
  monthlySavings: number;
  monthlyNet: number;
  targetCapital: number;
  weightedPlanReturn: number;
  investedReturn: number;
  defaultHorizonYears: number;
  adjustInflation: boolean;
  costPresets: string;
  onChangeCostPresets: (next: string) => void;
  costReturnBasis: CostReturnBasis;
  onChangeCostReturnBasis: (next: CostReturnBasis) => void;
  costCompareMode: CostCompareMode;
  onChangeCostCompareMode: (next: CostCompareMode) => void;
  costStartMode: CostStartMode;
  onChangeCostStartMode: (next: CostStartMode) => void;
  costShowReal: boolean;
  onChangeCostShowReal: (next: boolean) => void;
  costShowTdDetails: boolean;
  onChangeCostShowTdDetails: (next: boolean) => void;
  costFeeUnit: CostFeeUnit;
  onChangeCostFeeUnit: (next: CostFeeUnit) => void;
  costSpreadPercent: number;
  onChangeCostSpreadPercent: (next: number) => void;
  costOrderFeeEuro: number;
  onChangeCostOrderFeeEuro: (next: number) => void;
  costTrackingDiff: number;
  onChangeCostTrackingDiff: (next: number) => void;
  costDepotFeeAnnual: number;
  onChangeCostDepotFeeAnnual: (next: number) => void;
  costOrderFeePercent: number;
  onChangeCostOrderFeePercent: (next: number) => void;
  subscriptionsList: SubscriptionItem[];
  onChangeSubscriptionsList: (next: SubscriptionItem[]) => void;
  challengeEnabled: boolean;
  onChangeChallengeEnabled: (next: boolean) => void;
  challengeItems: KostenChallengeItem[];
  onChangeChallengeItems: (next: KostenChallengeItem[]) => void;
  challengeSourceLabel: 'beispiel' | 'inventar' | 'manuell';
  onChangeChallengeSourceLabel: (next: 'beispiel' | 'inventar' | 'manuell') => void;
  isUnlocked?: boolean;
  switchCurrentValue: number;
  onChangeSwitchCurrentValue: (next: number) => void;
  switchUnrealizedGain: number;
  onChangeSwitchUnrealizedGain: (next: number) => void;
  switchOldFee: number;
  onChangeSwitchOldFee: (next: number) => void;
  switchNewFee: number;
  onChangeSwitchNewFee: (next: number) => void;
  switchExpectedReturn: number;
  onChangeSwitchExpectedReturn: (next: number) => void;
  switchFreeAllowance: number;
  onChangeSwitchFreeAllowance: (next: number) => void;
  switchHorizon: number;
  onChangeSwitchHorizon: (next: number) => void;
  oppMode: 'monthly' | 'once';
  onChangeOppMode: (next: 'monthly' | 'once') => void;
  oppOnceAmount: number;
  onChangeOppOnceAmount: (next: number) => void;
  previousMonthlySavings: number | null;
  onApplyExtraSavings: (extraMonthly: number) => void;
  onUndoExtraSavings: () => void;
  onDismissUndoBanner: () => void;
  onNavigateTab?: (tab: DashboardTabId) => void;
  onOpenAudit?: () => void;
  trackerEtfBridge?: {
    weightedEtfTerPct: number;
    weightedEtfTdPct: number | null;
  } | null;
}

const HABIT_PRESETS = [
  { id: 'streaming', label: 'Streaming & Abos', mobileLabel: 'Streaming & Abos', amount: 35 },
  { id: 'togo', label: 'To-Go & Snacks', mobileLabel: 'To-Go & Snacks', amount: 90 },
  { id: 'auswaerts', label: 'Auswärts & Lieferdienst', mobileLabel: 'Auswärts & Essen', amount: 150 },
  { id: 'auto', label: 'Auto / Leasing-Aufpreis', mobileLabel: 'Auto / Leasing', amount: 250 },
] as const;

const ONCE_PRESETS = [
  { id: 'urlaub', label: 'Urlaub / Technik', amount: 2500 },
  { id: 'luxus', label: 'Luxus / Uhr', amount: 5000 },
  { id: 'kueche', label: 'Küche / Möbel', amount: 10000 },
  { id: 'auto_once', label: 'Auto-Upgrade', amount: 20000 },
] as const;

interface ComparePresetMeta {
  id: CostCompareMode;
  label: string;
  shortLabel: string;
  rightTitle: string;
  rightCostLabel: string;
  defaultTer: number;
  defaultFrontLoad: number;
  defaultOrderFeePct: number;
  defaultOrderFeeEuro: number;
  defaultFeeUnit: CostFeeUnit;
  defaultDepotFee: number;
  note: string;
}

const COMPARE_PRESETS: readonly ComparePresetMeta[] = [
  {
    id: 'bank-fonds',
    label: 'ETF vs. Bank-Fonds',
    shortLabel: 'Bank-Fonds',
    rightTitle: 'Klassischer Bank-Fonds',
    rightCostLabel: 'Lfd. Kosten p. a.',
    defaultTer: 1.7,
    defaultFrontLoad: 5.0,
    defaultOrderFeePct: 0,
    defaultOrderFeeEuro: 0,
    defaultFeeUnit: 'percent',
    defaultDepotFee: 0,
    note: 'Richtwert aktiver Aktienfonds inkl. Vertriebsprovision',
  },
  {
    id: 'rentenpolice',
    label: 'ETF vs. Rentenpolice',
    shortLabel: 'Rentenpolice',
    rightTitle: 'Fondsgebundene Rentenpolice',
    rightCostLabel: 'Effektivkosten p. a.',
    defaultTer: 2.2,
    defaultFrontLoad: 0,
    defaultOrderFeePct: 0,
    defaultOrderFeeEuro: 0,
    defaultFeeUnit: 'percent',
    defaultDepotFee: 0,
    note: 'Reduction in Yield lt. Produktinformationsblatt (Abschluss inkl.)',
  },
  {
    id: 'vermoegensverwaltung',
    label: 'ETF vs. Vermögensverwaltung',
    shortLabel: 'Vermögensverw.',
    rightTitle: 'Vermögensverwaltung',
    rightCostLabel: 'All-in + Fonds p. a.',
    defaultTer: 1.2,
    defaultFrontLoad: 0,
    defaultOrderFeePct: 0,
    defaultOrderFeeEuro: 0,
    defaultFeeUnit: 'percent',
    defaultDepotFee: 0,
    note: '1,00 % Honorar + 0,20 % Produktkosten',
  },
  {
    id: 'direktbank',
    label: 'Sparplan vs. Direktbank-Order',
    shortLabel: 'Direktbank',
    rightTitle: 'Direktbank (Ordergebühr)',
    rightCostLabel: 'TER p. a.',
    defaultTer: 0.2,
    defaultFrontLoad: 0,
    defaultOrderFeePct: 1.5,
    defaultOrderFeeEuro: 1.5,
    defaultFeeUnit: 'euro',
    defaultDepotFee: 0,
    note: '0 € Sparplan vs. Ordergebühr (€ pauschal oder % je Kauf)',
  },
];

const CHALLENGE_META: Record<
  KostenChallengeItem['id'],
  { label: string; hint: string; tip: string; max: number }
> = {
  abos: {
    label: 'Abos & Streaming',
    hint: 'z. B. Doppel-Streaming, inaktive Apps',
    tip: 'Typische Quick-Wins: ungenutzte Streaming-Dienste, Cloud-Speicher, Zweit-Abos und vergessene App-Käufe.',
    max: 100,
  },
  telecom: {
    label: 'Handy, Strom & Internet',
    hint: 'z. B. Tarif-Wechsel, Bestandskunden-Check',
    tip: 'Viele Mobilfunk-, Internet- und Stromverträge sind nach Mindestlaufzeit monatlich kündbar – jährlicher Vergleich spart oft 20–50 €/Mt.',
    max: 100,
  },
  versicherungen: {
    label: 'Versicherungen & Verträge',
    hint: 'z. B. Alt-Haftpflicht, Handy-Tarif, Zusatzpakete',
    tip: 'Prüfe Doppelungen, überteuerte Alt-Policen, Girokonto-Gebühren und ungenutzte Zusatzpakete.',
    max: 150,
  },
  alltag: {
    label: 'Alltag & Spontankäufe',
    hint: 'z. B. Lieferdienst- & Impuls-Regeln',
    tip: 'Schon 1–2 bewusste Entscheidungen pro Woche senken laufende Alltagsausgaben spürbar ohne Lebensqualität zu verlieren.',
    max: 150,
  },
};

interface FormattedEuroInputProps {
  label?: string;
  unit?: string;
  value: number;
  min?: number;
  max?: number;
  accent?: boolean;
  tooltip?: { title: string; text: string };
  ariaLabel?: string;
  onChange: (val: number) => void;
  compact?: boolean;
}

const FormattedEuroInput: React.FC<FormattedEuroInputProps> = ({
  label,
  unit = '€',
  value,
  min = 0,
  max = 10_000_000,
  accent = false,
  tooltip,
  ariaLabel,
  onChange,
  compact = false,
}) => {
  const input = (
    <div className={`relative ${label ? 'mt-1.5' : ''}`}>
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel ?? label}
        value={formatIntegerDE(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d]/g, '');
          const num = digits === '' ? 0 : Number(digits);
          if (Number.isFinite(num)) {
            onChange(clamp(num, 0, max));
          }
        }}
        onBlur={() => {
          if (value < min) onChange(min);
        }}
        className={`wb-unit-input min-h-[44px] w-full border border-white/15 bg-[#0b0b0b] pl-3 ${
          unit.length > 2 ? 'pr-12' : 'pr-8'
        } text-sm tabular-nums outline-none transition-colors hover:border-white/25 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/20 ${
          accent ? 'font-semibold text-[#e0937a]' : 'font-medium text-[#efe7dd]'
        } ${compact ? 'rounded-lg' : 'rounded-xl'}`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-medium text-[#efe7dd]/60"
      >
        {unit}
      </span>
    </div>
  );

  if (!label) return input;
  return (
    <label className="block min-w-0">
      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
        <span className="truncate">{label}</span>
        {tooltip && <InfoTooltip title={tooltip.title} text={tooltip.text} />}
      </span>
      {input}
    </label>
  );
};

interface ZoneDividerProps {
  label: string;
  id?: string;
}

const ZoneDivider: React.FC<ZoneDividerProps> = ({ label, id }) => {
  const { num, title } = splitZoneLabel(label);
  return <ZoneHeader id={id} num={num} title={title} className="scroll-mt-24 pt-1" />;
};

export const KostenRoentgenTab: React.FC<KostenRoentgenTabProps> = ({
  startCapital,
  grossAssets,
  investedAssets,
  wealthItems,
  currentAge,
  monthlyFixed,
  monthlySavings,
  monthlyNet,
  targetCapital,
  weightedPlanReturn,
  investedReturn,
  defaultHorizonYears,
  adjustInflation,
  costPresets,
  onChangeCostPresets,
  costReturnBasis,
  onChangeCostReturnBasis,
  costCompareMode,
  onChangeCostCompareMode,
  costStartMode,
  onChangeCostStartMode,
  costShowReal,
  onChangeCostShowReal,
  costShowTdDetails,
  onChangeCostShowTdDetails,
  costFeeUnit,
  onChangeCostFeeUnit,
  costSpreadPercent,
  onChangeCostSpreadPercent,
  costOrderFeeEuro,
  onChangeCostOrderFeeEuro,
  costTrackingDiff,
  onChangeCostTrackingDiff,
  costDepotFeeAnnual,
  onChangeCostDepotFeeAnnual,
  costOrderFeePercent,
  onChangeCostOrderFeePercent,
  subscriptionsList,
  onChangeSubscriptionsList,
  challengeEnabled,
  onChangeChallengeEnabled,
  challengeItems,
  onChangeChallengeItems,
  challengeSourceLabel,
  onChangeChallengeSourceLabel,
  isUnlocked = false,
  switchCurrentValue,
  onChangeSwitchCurrentValue,
  switchUnrealizedGain,
  onChangeSwitchUnrealizedGain,
  switchOldFee,
  onChangeSwitchOldFee,
  switchNewFee,
  onChangeSwitchNewFee,
  switchExpectedReturn,
  onChangeSwitchExpectedReturn,
  switchFreeAllowance,
  onChangeSwitchFreeAllowance,
  switchHorizon,
  onChangeSwitchHorizon,
  oppMode,
  onChangeOppMode,
  oppOnceAmount,
  onChangeOppOnceAmount,
  previousMonthlySavings,
  onApplyExtraSavings,
  onUndoExtraSavings,
  onDismissUndoBanner,
  onNavigateTab,
  onOpenAudit,
  trackerEtfBridge,
}) => {
  const [terAdoptedToast, setTerAdoptedToast] = useState<boolean>(false);
  const [showFeeProfilesMobile, setShowFeeProfilesMobile] = useState<boolean>(false);
  const [showLossBreakdownMobile, setShowLossBreakdownMobile] = useState<boolean>(false);
  const [showSwitchCalcMobile, setShowSwitchCalcMobile] = useState<boolean>(false);
  const currentYear = new Date().getFullYear();

  const jumpToZone = (zoneId: string) => {
    scrollToZoneWithOffset(zoneId);
  };

  // --- Zone 01: Lebenszeit & Opportunität ---
  const [habitMonthly, setHabitMonthly] = useState<number>(() => {
    const preset = HABIT_PRESETS.find((p) => p.id === costPresets);
    return preset ? preset.amount : 150;
  });
  const [hourlyWage, setHourlyWage] = useState<number>(() =>
    Math.max(10, Math.round(monthlyNet / 160))
  );
  const [wageTouched, setWageTouched] = useState<boolean>(false);
  const [habitUseInvestedReturn, setHabitUseInvestedReturn] = useState<boolean>(false);

  useEffect(() => {
    if (!wageTouched) {
      setHourlyWage(Math.max(10, Math.round(monthlyNet / 160)));
    }
  }, [monthlyNet, wageTouched]);

  // --- Zone 02: Produkt- & Gebühren-Röntgen ---
  const activePreset = useMemo(
    () =>
      COMPARE_PRESETS.find((p) => p.id === costCompareMode) ?? COMPARE_PRESETS[0],
    [costCompareMode]
  );

  const [customFeeStart, setCustomFeeStart] = useState<number>(
    investedAssets > 0 ? investedAssets : startCapital
  );
  const feeStart =
    costStartMode === 'invested'
      ? investedAssets
      : costStartMode === 'total'
        ? grossAssets
        : customFeeStart;

  const [feeMonthly, setFeeMonthly] = useState<number>(monthlySavings);
  const [feeYears, setFeeYears] = useState<number>(clamp(defaultHorizonYears, 5, 40));
  const [manualGrossReturn, setManualGrossReturn] = useState<number>(
    clamp(
      Math.round(Math.max(3, investedReturn > 0 ? investedReturn : 7) * 100) / 100,
      3,
      10
    )
  );
  const [feeDirty, setFeeDirty] = useState({ monthly: false, years: false });

  useEffect(() => {
    if (!feeDirty.monthly) setFeeMonthly(monthlySavings);
  }, [monthlySavings, feeDirty.monthly]);
  useEffect(() => {
    if (!feeDirty.years) setFeeYears(clamp(defaultHorizonYears, 5, 40));
  }, [defaultHorizonYears, feeDirty.years]);

  // Profil links (Günstiger Welt-ETF — KEIN Ausgabeaufschlag!)
  const [etfTer, setEtfTer] = useState<number>(0.2);
  const [etfOrderFeePct, setEtfOrderFeePct] = useState<number>(0);
  const [etfOrderFeeEuro, setEtfOrderFeeEuro] = useState<number>(0);
  const [etfDepotFee, setEtfDepotFee] = useState<number>(0);

  // Profil rechts (Vergleichsprodukt)
  const [cmpTer, setCmpTer] = useState<number>(activePreset.defaultTer);
  const [cmpFrontLoad, setCmpFrontLoad] = useState<number>(activePreset.defaultFrontLoad);
  const [cmpOrderFeePct, setCmpOrderFeePct] = useState<number>(
    costOrderFeePercent > 0 ? costOrderFeePercent : activePreset.defaultOrderFeePct
  );
  const [cmpOrderFeeEuro, setCmpOrderFeeEuro] = useState<number>(
    costOrderFeeEuro > 0 ? costOrderFeeEuro : activePreset.defaultOrderFeeEuro
  );
  const [cmpDepotFee, setCmpDepotFee] = useState<number>(
    costDepotFeeAnnual > 0 ? costDepotFeeAnnual : activePreset.defaultDepotFee
  );

  const handleSelectCompareMode = (mode: CostCompareMode) => {
    onChangeCostCompareMode(mode);
    const meta = COMPARE_PRESETS.find((p) => p.id === mode);
    if (meta) {
      setCmpTer(meta.defaultTer);
      setCmpFrontLoad(meta.defaultFrontLoad);
      setCmpOrderFeePct(meta.defaultOrderFeePct);
      setCmpOrderFeeEuro(meta.defaultOrderFeeEuro);
      setCmpDepotFee(meta.defaultDepotFee);
      onChangeCostOrderFeePercent(meta.defaultOrderFeePct);
      onChangeCostOrderFeeEuro(meta.defaultOrderFeeEuro);
      onChangeCostDepotFeeAnnual(meta.defaultDepotFee);
      onChangeCostFeeUnit(meta.defaultFeeUnit);
    }
    setHoveredYear(null);
  };

  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  // Rendite-Werte
  const safeInvestedReturn = Math.max(0.5, investedReturn || 7.0);
  const safeTotalReturn = Math.max(0.5, weightedPlanReturn);
  const effectiveGrossReturn = useMemo(() => {
    if (costReturnBasis === 'invested') return safeInvestedReturn;
    if (costReturnBasis === 'world7') return 7.0;
    if (costReturnBasis === 'total') return safeTotalReturn;
    return manualGrossReturn;
  }, [costReturnBasis, safeInvestedReturn, safeTotalReturn, manualGrossReturn]);

  // EINHEITLICHE Rendite-Basis für KPI 3 UND 100-€-Challenge (kein Rechen-Widerspruch!)
  const challengeCalcRate = safeTotalReturn;
  const challengeReal = adjustInflation;

  // Rendite für Zone 01 (Lebenszeit)
  const safeHorizon = clamp(defaultHorizonYears, 5, 40);
  const habitReturnRate = habitUseInvestedReturn ? safeInvestedReturn : safeTotalReturn;
  const effectiveHabitReal = adjustInflation || costShowReal;

  // --- Berechnungen: Zone 01 (Lebenszeit & Opportunität) ---
  const safeWage = Math.max(1, hourlyWage);
  const hoursPerYear = (habitMonthly * 12) / safeWage;
  const workWeeksPerYear = hoursPerYear / 40;
  const habitPaidTotal = habitMonthly * 12 * safeHorizon;
  const opportunityCost = useMemo(
    () =>
      calcFutureValue(0, habitMonthly, safeHorizon, habitReturnRate, effectiveHabitReal),
    [habitMonthly, safeHorizon, habitReturnRate, effectiveHabitReal]
  );
  const habitLostCompound = Math.max(0, opportunityCost - habitPaidTotal);
  const habitPaidShare =
    opportunityCost > 0 ? clamp((habitPaidTotal / opportunityCost) * 100, 0, 100) : 100;

  const monthsBaseTarget = useMemo(
    () =>
      calcMonthsToTarget(
        startCapital,
        monthlySavings,
        targetCapital,
        habitReturnRate,
        effectiveHabitReal
      ),
    [startCapital, monthlySavings, targetCapital, habitReturnRate, effectiveHabitReal]
  );
  const monthsWithHabitTarget = useMemo(
    () =>
      calcMonthsToTarget(
        startCapital,
        monthlySavings + habitMonthly,
        targetCapital,
        habitReturnRate,
        effectiveHabitReal
      ),
    [
      startCapital,
      monthlySavings,
      habitMonthly,
      targetCapital,
      habitReturnRate,
      effectiveHabitReal,
    ]
  );
  const delayMonths =
    monthsBaseTarget === 0
      ? 0
      : monthsBaseTarget !== null && monthsWithHabitTarget !== null
        ? Math.max(0, monthsBaseTarget - monthsWithHabitTarget)
        : null;
  const targetAgeBaseMonths = monthsBaseTarget;
  const targetAgeEarlierMonths =
    monthsBaseTarget === 0 ? 0 : monthsWithHabitTarget;

  // --- Berechnungen: Zone 02 (Produkt- & Gebühren-Röntgen + exakte RIY & 3-Teile-Zerlegung) ---
  const effectiveEtfAnnualCost = Math.max(-0.5, etfTer + costTrackingDiff);

  const feeSimulation = useMemo(() => {
    const effAnnual = (rPct: number) => {
      const nom = rPct / 100;
      return costShowReal ? (1 + nom) / (1 + INFLATION_RATE) - 1 : nom;
    };
    const mRate = (rPct: number) =>
      Math.pow(1 + Math.max(-0.5, effAnnual(rPct)), 1 / 12) - 1;

    const mGross = mRate(effectiveGrossReturn);
    const mEtf = mRate(effectiveGrossReturn - effectiveEtfAnnualCost);
    const mCmp = mRate(effectiveGrossReturn - cmpTer);

    // ETF: Spread + optionale Ordergebühr (KEIN Ausgabeaufschlag!)
    const etfPctBuyCost =
      clamp(costSpreadPercent + (costFeeUnit === 'percent' ? etfOrderFeePct : 0), 0, 10) /
      100;
    const etfFlatPerOrder = costFeeUnit === 'euro' ? Math.max(0, etfOrderFeeEuro) : 0;

    // Vergleichsprodukt: Ausgabeaufschlag + Ordergebühr (% oder €)
    const cmpPctBuyCost =
      clamp(cmpFrontLoad + (costFeeUnit === 'percent' ? cmpOrderFeePct : 0), 0, 12) /
      100;
    const cmpFlatPerOrder = costFeeUnit === 'euro' ? Math.max(0, cmpOrderFeeEuro) : 0;

    const startEtfFlat = feeStart > 0 ? Math.min(feeStart, etfFlatPerOrder) : 0;
    const startCmpFlat = feeStart > 0 ? Math.min(feeStart, cmpFlatPerOrder) : 0;

    let bGross = feeStart;
    let bEtf = Math.max(0, feeStart * (1 - etfPctBuyCost) - startEtfFlat);
    let bCmp = Math.max(0, feeStart * (1 - cmpPctBuyCost) - startCmpFlat);

    let deflatedContributions = feeStart;
    let directCostEtf = feeStart * etfPctBuyCost + startEtfFlat;
    let directCostCmp = feeStart * cmpPctBuyCost + startCmpFlat;
    let runningCostEtf = 0;
    let runningCostCmp = 0;

    const pts = [
      {
        year: 0,
        calendarYear: currentYear,
        etf: bEtf,
        cmp: bCmp,
        loss: Math.max(0, bEtf - bCmp),
      },
    ];

    for (let y = 1; y <= feeYears; y += 1) {
      for (let m = 0; m < 12; m += 1) {
        const monthIdx = (y - 1) * 12 + m + 1;
        const deflator = costShowReal ? Math.pow(1 + INFLATION_RATE, -monthIdx / 12) : 1;

        const monthlyContribReal = feeMonthly * deflator;
        deflatedContributions += monthlyContribReal;

        bGross = bGross * (1 + mGross) + monthlyContribReal;

        const etfGrossStep = bEtf * (1 + mGross);
        const etfNetStep = bEtf * (1 + mEtf);
        runningCostEtf += Math.max(0, etfGrossStep - etfNetStep);

        const cmpGrossStep = bCmp * (1 + mGross);
        const cmpNetStep = bCmp * (1 + mCmp);
        runningCostCmp += Math.max(0, cmpGrossStep - cmpNetStep);

        const etfOrderFlatReal = feeMonthly > 0 ? etfFlatPerOrder * deflator : 0;
        const cmpOrderFlatReal = feeMonthly > 0 ? cmpFlatPerOrder * deflator : 0;
        const etfBuyEuro = monthlyContribReal * etfPctBuyCost + etfOrderFlatReal;
        const cmpBuyEuro = monthlyContribReal * cmpPctBuyCost + cmpOrderFlatReal;
        const etfDepotEuro = (etfDepotFee / 12) * deflator;
        const cmpDepotEuro = (cmpDepotFee / 12) * deflator;

        directCostEtf += etfBuyEuro + etfDepotEuro;
        directCostCmp += cmpBuyEuro + cmpDepotEuro;

        bEtf = Math.max(
          0,
          etfNetStep + monthlyContribReal - etfBuyEuro - etfDepotEuro
        );
        bCmp = Math.max(
          0,
          cmpNetStep + monthlyContribReal - cmpBuyEuro - cmpDepotEuro
        );
      }

      pts.push({
        year: y,
        calendarYear: currentYear + y,
        etf: bEtf,
        cmp: bCmp,
        loss: Math.max(0, bEtf - bCmp),
      });
    }

    const last = pts[pts.length - 1];
    const totalLoss = last.loss;
    const rawDirectDiff = Math.max(0, directCostCmp - directCostEtf);
    const rawRunningDiff = Math.max(0, runningCostCmp - runningCostEtf);

    let directPart = rawDirectDiff;
    let runningPart = rawRunningDiff;
    let compoundPart = 0;

    if (totalLoss <= 0) {
      directPart = 0;
      runningPart = 0;
      compoundPart = 0;
    } else if (directPart + runningPart <= totalLoss) {
      compoundPart = totalLoss - directPart - runningPart;
    } else {
      const sum = directPart + runningPart;
      const scale = sum > 0 ? totalLoss / sum : 0;
      directPart *= scale;
      runningPart *= scale;
      compoundPart = 0;
    }

    const grossGain = Math.max(0, bGross - deflatedContributions);
    const shareOfGrossGainPct =
      grossGain > 0 ? clamp((totalLoss / grossGain) * 100, 0, 100) : 0;

    // Numerische RIY (Effektivkosten % p. a.) für beide Profile
    const etfRiyPct = solveRiyAnnualPct(
      feeStart,
      feeMonthly,
      feeYears,
      effectiveGrossReturn,
      costShowReal,
      last.etf
    );
    const cmpRiyPct = solveRiyAnnualPct(
      feeStart,
      feeMonthly,
      feeYears,
      effectiveGrossReturn,
      costShowReal,
      last.cmp
    );

    // Laufender Gebühren-Abfluss auf aktuellem Startkapital (pro Jahr)
    const annualDragNow = Math.max(
      0,
      feeStart * ((cmpTer - effectiveEtfAnnualCost) / 100) + (cmpDepotFee - etfDepotFee)
    );
    const etfDragEuro = Math.max(0, bGross - last.etf);

    return {
      pts,
      last,
      deflatedContributions,
      grossEnd: bGross,
      grossGain,
      shareOfGrossGainPct,
      directPart,
      runningPart,
      compoundPart,
      etfRiyPct,
      cmpRiyPct,
      annualDragNow,
      etfDragEuro,
    };
  }, [
    feeStart,
    feeMonthly,
    feeYears,
    effectiveGrossReturn,
    effectiveEtfAnnualCost,
    costSpreadPercent,
    costFeeUnit,
    etfOrderFeePct,
    etfOrderFeeEuro,
    etfDepotFee,
    cmpTer,
    cmpFrontLoad,
    cmpOrderFeePct,
    cmpOrderFeeEuro,
    cmpDepotFee,
    costShowReal,
    currentYear,
  ]);

  const feeSeries = feeSimulation.pts;
  const feeLast = feeSimulation.last;
  const feeMaxVal = niceScaleMax(
    Math.max(1000, ...feeSeries.map((p) => Math.max(p.etf, p.cmp)))
  );
  const activeFeePoint =
    (hoveredYear !== null ? feeSeries.find((p) => p.year === hoveredYear) : undefined) ??
    feeLast;

  const directShare =
    feeLast.loss > 0 ? (feeSimulation.directPart / feeLast.loss) * 100 : 0;
  const runningShare =
    feeLast.loss > 0 ? (feeSimulation.runningPart / feeLast.loss) * 100 : 0;
  const compoundShare =
    feeLast.loss > 0 ? Math.max(0, 100 - directShare - runningShare) : 0;

  // Entgangene Monatsrente (3,5 % – 4,0 % Entnahme p. a. auf den Gebührenverlust)
  const lostMonthlyPensionLow = (feeLast.loss * 0.035) / 12;
  const lostMonthlyPensionHigh = (feeLast.loss * 0.04) / 12;

  const roundedBridgeTer = trackerEtfBridge
    ? clamp(Math.round(trackerEtfBridge.weightedEtfTerPct * 100) / 100, 0, 3)
    : null;
  const isBridgeTerActive =
    roundedBridgeTer !== null && Math.abs(etfTer - roundedBridgeTer) < 0.005;

  // --- Zone 03A: Abo- & Vertrags-Inventar (Mapping in Challenge) ---
  const subTotals = useMemo(() => {
    const reviewMonthly = subscriptionsList.reduce(
      (acc, it) => acc + (it.status === 'review' ? monthlyEquivalent(it) : 0),
      0
    );
    return { reviewMonthly };
  }, [subscriptionsList]);

  const handleImportReviewToChallenge = () => {
    const sums: Record<KostenChallengeItem['id'], number> = {
      abos: 0,
      telecom: 0,
      versicherungen: 0,
      alltag: 0,
    };
    for (const it of subscriptionsList) {
      if (it.status !== 'review') continue;
      const m = Math.round(monthlyEquivalent(it));
      if (it.category === 'Abos') sums.abos += m;
      else if (it.category === 'Handy/Internet' || it.category === 'Wohnen/Strom') {
        sums.telecom += m;
      } else if (it.category === 'Versicherung' || it.category === 'Konto/Bank') {
        sums.versicherungen += m;
      } else {
        sums.alltag += m;
      }
    }
    const next = challengeItems.map((ci) => {
      const val = clamp(sums[ci.id], 0, CHALLENGE_META[ci.id].max);
      return { ...ci, enabled: val > 0, amount: val };
    });
    onChangeChallengeEnabled(true);
    onChangeChallengeItems(next);
    onChangeChallengeSourceLabel('inventar');
  };

  // --- Zone 03B: 100-€-Challenge (100 % EINHEITLICHE Rendite-Basis mit KPI 3!) ---
  // Bonus-Fix: Freigeschaltet + noch unberührte 'beispiel'-Quelle startet sauber bei 0 €
  const showEmptyUnlockedChallenge = isUnlocked && challengeSourceLabel === 'beispiel';
  const effectiveChallengeItems = useMemo(
    () =>
      showEmptyUnlockedChallenge
        ? challengeItems.map((it) => ({ ...it, enabled: false, amount: 0 }))
        : challengeItems,
    [showEmptyUnlockedChallenge, challengeItems]
  );
  const challengeMonthlyTotal = challengeEnabled
    ? effectiveChallengeItems.reduce((sum, item) => sum + (item.enabled ? item.amount : 0), 0)
    : 0;
  const kpiPotentialMonthly =
    challengeMonthlyTotal > 0 ? challengeMonthlyTotal : Math.round(subTotals.reviewMonthly);
  const kpiPotentialSource =
    challengeMonthlyTotal > 0
      ? 'aus Challenge-Konfigurator'
      : subTotals.reviewMonthly > 0
        ? 'aus Prüf-Verträgen'
        : 'noch kein Potenzial aktiv';

  const challengeExtraEndValue = useMemo(
    () =>
      calcFutureValue(0, challengeMonthlyTotal, safeHorizon, challengeCalcRate, challengeReal),
    [challengeMonthlyTotal, safeHorizon, challengeCalcRate, challengeReal]
  );

  const monthsBaseShared = useMemo(
    () =>
      calcMonthsToTarget(
        startCapital,
        monthlySavings,
        targetCapital,
        challengeCalcRate,
        challengeReal
      ),
    [startCapital, monthlySavings, targetCapital, challengeCalcRate, challengeReal]
  );
  const monthsWithPotentialShared = useMemo(
    () =>
      calcMonthsToTarget(
        startCapital,
        monthlySavings + kpiPotentialMonthly,
        targetCapital,
        challengeCalcRate,
        challengeReal
      ),
    [
      startCapital,
      monthlySavings,
      kpiPotentialMonthly,
      targetCapital,
      challengeCalcRate,
      challengeReal,
    ]
  );
  const potentialMonthsSaved =
    monthsBaseShared === 0
      ? 0
      : monthsBaseShared !== null && monthsWithPotentialShared !== null
        ? Math.max(0, monthsBaseShared - monthsWithPotentialShared)
        : null;

  const monthsWithChallengeShared = useMemo(
    () =>
      calcMonthsToTarget(
        startCapital,
        monthlySavings + challengeMonthlyTotal,
        targetCapital,
        challengeCalcRate,
        challengeReal
      ),
    [
      startCapital,
      monthlySavings,
      challengeMonthlyTotal,
      targetCapital,
      challengeCalcRate,
      challengeReal,
    ]
  );
  const challengeMonthsSaved =
    monthsBaseShared === 0
      ? 0
      : monthsBaseShared !== null && monthsWithChallengeShared !== null
        ? Math.max(0, monthsBaseShared - monthsWithChallengeShared)
        : null;

  const handleLoadChallengeExamples = () => {
    const defaults: Record<KostenChallengeItem['id'], { enabled: boolean; amount: number }> = {
      abos: { enabled: true, amount: 25 },
      telecom: { enabled: true, amount: 35 },
      versicherungen: { enabled: true, amount: 40 },
      alltag: { enabled: false, amount: 0 },
    };
    onChangeChallengeEnabled(true);
    onChangeChallengeSourceLabel('manuell');
    onChangeChallengeItems(
      challengeItems.map((it) => ({ ...it, ...defaults[it.id] }))
    );
  };

  const updateChallengeItem = (
    id: KostenChallengeItem['id'],
    patch: Partial<KostenChallengeItem>
  ) => {
    onChangeChallengeEnabled(true);
    onChangeChallengeSourceLabel('manuell');
    onChangeChallengeItems(
      effectiveChallengeItems.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  };

  return (
    <MobileZoneProvider tabKey="kosten" zones={KOSTEN_MOBILE_ZONES}>
    <div className="space-y-6">
      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          04 · Kosten-Röntgen – Lebenszeit, Gebühren &amp; Verträge
        </h2>
      </div>

      {/* Seitenkopf */}
      <div className="space-y-1">
        <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
          04 · Kosten-Röntgen
        </p>
        <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
          Was dich Gewohnheiten &amp; Gebühren wirklich kosten
        </h2>
        <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
          Rechne laufende Ausgaben in echte Lebenszeit um, durchleuchte Produktkosten inkl. Effektivkosten (RIY) und verwalte deine Verträge lokal.
        </p>
      </div>

      <MobileZoneJumpBar
        ariaLabel="Abschnitte im Bereich Kosten-Röntgen"
        zones={KOSTEN_MOBILE_ZONES}
      />

      {/* 3 kompakte KPI-Karten (SURFACE_DATA) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
        {/* KPI 1: Verzögerung Zielkapital */}
        <div className={`wb-card ${SURFACE_DATA} p-2.5 sm:p-5`}>
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <p className="wb-print-muted flex items-center gap-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#efe7dd]/70 leading-tight">
              <span className="sm:hidden">Ziel früher</span>
              <span className="hidden sm:inline">Verzögerung Zielkapital</span>
              <InfoTooltip
                title="Verzögerung Zielkapital"
                text="Zeigt exakt in Jahren und Monaten, wie viel früher dein Zielkapital erreicht wird, wenn dieser Betrag statt laufend ausgegeben zu werden zusätzlich investiert wird (also Sparrate + Ausgabe)."
              />
            </p>
            <span className="wb-no-print hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="wb-print-ink mt-1 sm:mt-2 font-serif-elegant text-[16px] sm:text-2xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
            {monthsBaseTarget === 0
              ? 'Ziel erreicht'
              : delayMonths !== null && delayMonths > 0
                ? formatYearsMonths(delayMonths)
                : '0 Mt.'}
          </p>
          <p className="wb-print-muted mt-0.5 sm:mt-1 text-[10px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug lg:whitespace-nowrap">
            ohne {formatEuro(habitMonthly)}/Mt. Ausgabe (investiert)
          </p>
        </div>

        {/* KPI 2: Gebühren-Verlust */}
        <div className={`wb-card ${SURFACE_DATA} p-2.5 sm:p-5`}>
          <div className="flex items-start justify-between gap-1.5 sm:gap-2">
            <p className="wb-print-muted flex items-center gap-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#efe7dd]/70 leading-tight">
              <span className="sm:hidden">Gebühren ({feeYears} J.)</span>
              <span className="hidden sm:inline">Gebühren-Verlust ({feeYears} J.)</span>
              <InfoTooltip
                title="Gebühren-Verlust inkl. Zinseszins"
                text={`Gesamter Endwert-Unterschied zwischen günstigem ETF und ${activePreset.rightTitle} inkl. direkter Kauf-/Depotkosten, laufender Gebühren und entgangenem Zinseszins.`}
              />
            </p>
            <span
              className={`wb-no-print hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${STATUS_CAUTION.border} ${STATUS_CAUTION.bg} ${STATUS_CAUTION.text}`}
            >
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`wb-print-accent mt-1 sm:mt-2 font-serif-elegant text-[16px] sm:text-2xl font-bold tabular-nums whitespace-nowrap ${STATUS_CAUTION.text}`}
          >
            {feeLast.loss > 0 ? `\u2212${formatEuro(feeLast.loss)}` : '0 €'}
          </p>
          <p className="wb-print-muted mt-0.5 sm:mt-1 text-[10px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
            frisst {formatPercent(feeSimulation.shareOfGrossGainPct, 0, 0)} deiner Brutto-Erträge
          </p>
        </div>

        {/* KPI 3: Freigeschaufeltes Potenzial (exakt synchron mit Challenge!) */}
        <div className={`wb-card ${SURFACE_DATA} col-span-2 sm:col-span-1 flex items-center justify-between gap-2 sm:block p-2.5 sm:p-5`}>
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="wb-print-muted text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#efe7dd]/70 leading-tight">
                Freigeschaufeltes Potenzial
              </p>
              <span
                className={`wb-no-print hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg} ${STATUS_POSITIVE.text}`}
              >
                <Sparkles className="h-4 w-4" />
              </span>
            </div>
            <p className="wb-print-muted mt-0.5 sm:hidden text-[10px] text-[#efe7dd]/65 tabular-nums truncate">
              {kpiPotentialMonthly <= 0
                ? kpiPotentialSource
                : monthsBaseShared === 0
                  ? 'Zielkapital bereits erreicht'
                  : `ca. ${formatYearsMonths(potentialMonthsSaved)} früher`}
            </p>
          </div>
          <p
            className={`wb-print-ink sm:mt-2 font-serif-elegant text-[16px] sm:text-2xl font-bold tabular-nums whitespace-nowrap ${STATUS_POSITIVE.text}`}
          >
            +{formatEuro(kpiPotentialMonthly)} / Mt.
          </p>
          <p className="wb-print-muted hidden sm:block mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums">
            {kpiPotentialMonthly <= 0
              ? kpiPotentialSource
              : monthsBaseShared === 0
                ? 'Zielkapital bereits erreicht'
                : `Ziel ca. ${formatYearsMonths(potentialMonthsSaved)} früher · bei ${formatPercent(challengeCalcRate, 2, 2)}`}
          </p>
        </div>
      </div>

      {/* Kompakter Kosten-Check (5 Live-Ampeln) */}
      <KostenCheckCard
        monthlyNet={monthlyNet}
        monthlyFixed={monthlyFixed}
        monthlySavings={monthlySavings}
        subscriptionsList={subscriptionsList}
        shareOfGrossGainPct={feeSimulation.shareOfGrossGainPct}
        compareLabel={activePreset.label}
        potentialMonthly={kpiPotentialMonthly}
        onJumpToZone={jumpToZone}
      />

      <MobileZonePanel zoneId="kosten-zone-1" className="space-y-6">
      {/* ======================== ZONE 01 · LEBENSZEIT & OPPORTUNITÄT ======================== */}
      <ZoneDivider id="kosten-zone-1" label="01 · Lebenszeit & Opportunität" />

      <div className={`wb-card ${SURFACE_CONTROL} p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="space-y-1">
            <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              Was kostet dich das wirklich?
            </h3>
            <p className="wb-print-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#efe7dd]/65">
              <span>Lebenszeit-Währung &amp; Opportunitätskosten</span>
              <InfoTooltip
                title="Opportunitätskosten"
                text="Der Betrag, den du über den Zeitraum inklusive Zinseszins aufgebaut hättest, wenn das Geld angelegt statt laufend ausgegeben worden wäre."
              />
              <span>
                über {safeHorizon} Jahre bei{' '}
                <strong className="text-[#efe7dd]/90 tabular-nums">
                  {formatPercent(habitReturnRate, 2, 2)} p. a.
                </strong>
                {effectiveHabitReal ? ' (real, ca. 2 % Inflation)' : ''}.
              </span>
            </p>
          </div>
          <div className="wb-no-print flex flex-col items-stretch sm:items-end gap-1 w-full sm:w-auto shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#efe7dd]/55">
              <span>Rechnen mit:</span>
              <InfoTooltip
                title="Rendite-Basis wählen"
                text="‚Gesamtvermögen‘ berücksichtigt auch deinen Notgroschen und Reserve. ‚Nur Depot‘ rechnet ausschließlich mit deinem investierten Kapital."
              />
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#111010] p-1 border border-white/[0.1] w-full sm:w-auto sm:min-w-[290px]">
              <button
                type="button"
                onClick={() => setHabitUseInvestedReturn(false)}
                aria-pressed={!habitUseInvestedReturn}
                className={`min-h-[44px] sm:min-h-[48px] rounded-lg px-2.5 sm:px-3 py-1 text-center transition cursor-pointer ${
                  !habitUseInvestedReturn
                    ? 'bg-gradient-to-b from-[#e0937a]/[0.22] to-[#c47a63]/[0.14] border border-[#e0937a]/55 text-[#f3c1ae] shadow-[0_0_16px_-6px_rgba(224,147,122,0.45)]'
                    : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd] hover:bg-white/[0.04]'
                }`}
              >
                <span className="block text-[11.5px] sm:text-xs font-medium leading-tight whitespace-nowrap">
                  Gesamtvermögen
                </span>
                <span className="mt-0.5 block text-[10px] sm:text-[11px] tabular-nums opacity-85 whitespace-nowrap">
                  {formatPercent(safeTotalReturn, 2, 2)} p.&nbsp;a.
                </span>
              </button>
              <button
                type="button"
                onClick={() => setHabitUseInvestedReturn(true)}
                aria-pressed={habitUseInvestedReturn}
                className={`min-h-[44px] sm:min-h-[48px] rounded-lg px-2.5 sm:px-3 py-1 text-center transition cursor-pointer ${
                  habitUseInvestedReturn
                    ? 'bg-gradient-to-b from-[#e0937a]/[0.22] to-[#c47a63]/[0.14] border border-[#e0937a]/55 text-[#f3c1ae] shadow-[0_0_16px_-6px_rgba(224,147,122,0.45)]'
                    : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd] hover:bg-white/[0.04]'
                }`}
              >
                <span className="block text-[11.5px] sm:text-xs font-medium leading-tight whitespace-nowrap">
                  Nur Depot
                </span>
                <span className="mt-0.5 block text-[10px] sm:text-[11px] tabular-nums opacity-85 whitespace-nowrap">
                  {formatPercent(safeInvestedReturn, 2, 2)} p.&nbsp;a.
                </span>
              </button>
            </div>
            <div className="lg:hidden pt-1">
              <ReturnBreakdownBox
                wealthItems={wealthItems}
                grossAssets={grossAssets}
                investedAssets={investedAssets}
                totalReturn={safeTotalReturn}
                investedReturn={safeInvestedReturn}
              />
            </div>
          </div>
        </div>

        {/* Kompakter Monatlich | Einmalig Umschalter + Herleitung */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="wb-no-print grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl border border-white/[0.1] bg-[#111010] p-1 text-xs">
            {(
              [
                { id: 'monthly' as const, label: 'Monatlich' },
                { id: 'once' as const, label: 'Einmalig' },
              ]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeOppMode(m.id)}
                aria-pressed={oppMode === m.id}
                className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-3 sm:px-4 font-medium transition cursor-pointer whitespace-nowrap ${
                  oppMode === m.id
                    ? 'bg-[#e0937a]/[0.18] border border-[#e0937a]/50 text-[#f3c1ae]'
                    : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="hidden lg:block">
            <ReturnBreakdownBox
              wealthItems={wealthItems}
              grossAssets={grossAssets}
              investedAssets={investedAssets}
              totalReturn={safeTotalReturn}
              investedReturn={safeInvestedReturn}
            />
          </div>
        </div>

        {/* Presets & Berechnung je nach Modus */}
        {oppMode === 'monthly' ? (
          <>
            <div className="wb-no-print grid grid-cols-2 lg:grid-cols-4 gap-2">
              {HABIT_PRESETS.map((sc) => {
                const active = costPresets === sc.id && habitMonthly === sc.amount;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onChangeCostPresets(sc.id);
                      setHabitMonthly(sc.amount);
                    }}
                    className={`min-h-[54px] lg:min-h-[48px] rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.12] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0c0b0b] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                    }`}
                  >
                    <span className="block text-[11px] font-semibold leading-snug">
                      <span className="lg:hidden">{sc.mobileLabel}</span>
                      <span className="hidden lg:inline">{sc.label}</span>
                    </span>
                    <span className="block text-[10.5px] font-semibold text-[#e0937a] tabular-nums">
                      {sc.amount} € / Mt.
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div id="kosten-habit-input" className="scroll-mt-24 lg:col-span-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <FormattedEuroInput
                    label="Laufende Ausgabe"
                    unit="€/Mt."
                    value={habitMonthly}
                    min={0}
                    max={5000}
                    accent
                    onChange={(v) => {
                      setHabitMonthly(v);
                      onChangeCostPresets('custom');
                    }}
                  />
                  <FormattedEuroInput
                    label="Netto-Stundenlohn"
                    unit="€/h"
                    value={hourlyWage}
                    min={1}
                    max={500}
                    tooltip={{
                      title: 'Netto-Stundenlohn',
                      text: 'Geschätzt aus deinem Monatsnetto ÷ 160 Std. – einfach deinen echten Netto-Stundenlohn eintragen.',
                    }}
                    onChange={(v) => {
                      setWageTouched(true);
                      setHourlyWage(Math.max(1, v));
                    }}
                  />
                </div>

                <div>
                  <input
                    type="range"
                    min={20}
                    max={1000}
                    step={10}
                    aria-label="Monatlicher Betrag für die Lebenszeit-Rechnung"
                    value={clamp(habitMonthly, 20, 1000)}
                    onChange={(e) => {
                      setHabitMonthly(Number(e.target.value));
                      onChangeCostPresets('custom');
                    }}
                    className="wb-slider"
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                        ((clamp(habitMonthly, 20, 1000) - 20) / 980) * 100
                      }%, #262321 ${
                        ((clamp(habitMonthly, 20, 1000) - 20) / 980) * 100
                      }%, #262321 100%)`,
                    }}
                  />
                  <div className="mt-1.5 flex justify-between text-[10px] text-[#efe7dd]/55 tabular-nums">
                    <span>20 €</span>
                    <span>250 €</span>
                    <span>500 €</span>
                    <span>1.000 €</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-3">
                {/* Mobile (< lg): kompaktes 1 + 2 KPI-Raster mit integriertem Split-Balken */}
                <div className="lg:hidden space-y-2.5">
                  <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.05] p-3.5 space-y-2.5">
                    <div>
                      <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                        Entgangenes Vermögen ({safeHorizon} J.)
                      </p>
                      <p className="wb-print-accent mt-1 font-serif-elegant text-2xl font-bold text-[#e0937a] tabular-nums">
                        {formatEuro(opportunityCost)}
                      </p>
                    </div>
                    <div className="space-y-1.5 border-t border-[#e0937a]/20 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] tabular-nums">
                        <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80">
                          <span className="h-2 w-2 shrink-0 rounded-sm bg-[#efe7dd]/60" />
                          <span>
                            Selbst ausgegeben:{' '}
                            <strong className="text-[#efe7dd]">{formatEuro(habitPaidTotal)}</strong>{' '}
                            <span className="text-[#efe7dd]/55">
                              ({Math.round(habitPaidShare)}{'\u00a0'}%)
                            </span>
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                          <span className="h-2 w-2 shrink-0 rounded-sm bg-gradient-to-r from-[#c07a63] to-[#f3c1ae]" />
                          <span>
                            Entgangener Zinseszins:{' '}
                            <strong>+{formatEuro(habitLostCompound)}</strong>{' '}
                            <span className="text-[#e0937a]/75">
                              ({Math.round(100 - habitPaidShare)}{'\u00a0'}%)
                            </span>
                          </span>
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full bg-[#efe7dd]/60 transition-all duration-300"
                          style={{ width: `${habitPaidShare}%` }}
                        />
                        <div
                          className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                          style={{ width: `${Math.max(0, 100 - habitPaidShare)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-3.5">
                      <p className="wb-print-muted flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                        <span>Arbeitszeit / J.</span>
                        <InfoTooltip
                          title="Arbeitszeit pro Jahr"
                          text="Jahresausgabe ÷ Netto-Stundenlohn. Die Arbeitswochen basieren auf einer klassischen 40-Stunden-Woche."
                        />
                      </p>
                      <p className="wb-print-ink mt-1 font-serif-elegant text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                        {Math.round(hoursPerYear)} Std.
                      </p>
                      <p className="wb-print-muted mt-0.5 text-[11px] text-[#efe7dd]/65 tabular-nums">
                        ca. {workWeeksPerYear.toFixed(1).replace('.', ',')} Wo.
                      </p>
                    </div>

                    <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-3.5">
                      <p className="wb-print-muted flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                        <span>Zielkapital-Effekt</span>
                        <InfoTooltip
                          title="Zielkapital-Effekt (Zielalter)"
                          text={
                            monthsBaseTarget === 0
                              ? 'Dein Zielkapital ist bereits gedeckt.'
                              : targetAgeBaseMonths !== null && targetAgeEarlierMonths !== null
                                ? `Mit Sparrate + Ausgabe stattdessen investiert: ${formatAgeWithMonths(currentAge, targetAgeBaseMonths)} → ${formatAgeWithMonths(currentAge, targetAgeEarlierMonths)}.`
                                : 'Zeigt dein Zielalter ohne vs. mit dieser laufenden Ausgabe stattdessen investiert.'
                          }
                        />
                      </p>
                      <p className="wb-print-ink mt-1 font-serif-elegant text-xl font-bold text-[#efe7dd] tabular-nums leading-tight whitespace-nowrap">
                        {monthsBaseTarget === 0
                          ? 'Erreicht'
                          : targetAgeBaseMonths !== null && targetAgeEarlierMonths !== null
                            ? `${Math.floor((currentAge * 12 + targetAgeBaseMonths) / 12)} → ${Math.floor((currentAge * 12 + targetAgeEarlierMonths) / 12)} J.`
                            : '> 40 J.'}
                      </p>
                      <p className="wb-print-muted mt-0.5 text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
                        {monthsBaseTarget === 0
                          ? 'Bereits gedeckt'
                          : delayMonths !== null && delayMonths > 0
                            ? `${formatYearsMonths(delayMonths).replace(' · ', ' ')} früher`
                            : '0 Mt. früher'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Desktop (lg+): unverändertes 3-Spalten-Raster (mit Logik-Fix) */}
                <div className="hidden lg:grid grid-cols-3 gap-3">
                  <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-4">
                    <p className="wb-print-muted flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                      <span>Arbeitszeit / Jahr</span>
                      <InfoTooltip
                        title="Arbeitszeit pro Jahr"
                        text="Jahresausgabe ÷ Netto-Stundenlohn. Die Arbeitswochen basieren auf einer klassischen 40-Stunden-Woche."
                      />
                    </p>
                    <p className="wb-print-ink mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd] tabular-nums">
                      {Math.round(hoursPerYear)} Std.
                    </p>
                    <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums">
                      ca. {workWeeksPerYear.toFixed(1).replace('.', ',')} Arbeitswochen
                    </p>
                  </div>

                  <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.05] p-4">
                    <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                      Entgangenes Vermögen ({safeHorizon} J.)
                    </p>
                    <p className="wb-print-accent mt-1.5 font-serif-elegant text-2xl font-bold text-[#e0937a] tabular-nums">
                      {formatEuro(opportunityCost)}
                    </p>
                    <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums">
                      {formatEuro(habitMonthly * 12)} / Jahr stattdessen angelegt
                    </p>
                  </div>

                  <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-4">
                    <p className="wb-print-muted flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                      <span>Zielkapital-Effekt</span>
                      <InfoTooltip
                        title="Zielkapital-Effekt (Zielalter)"
                        text="Zeigt dein Zielalter heute vs. wenn dieser Betrag zusätzlich investiert wird (Sparrate + Ausgabe) – übersetzt abstrakte Euros in echte Lebensjahre."
                      />
                    </p>
                    <p className="wb-print-ink mt-1.5 font-serif-elegant text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums leading-tight">
                      {monthsBaseTarget === 0
                        ? 'Schon erreicht'
                        : targetAgeBaseMonths !== null && targetAgeEarlierMonths !== null
                          ? `Alter ${Math.floor((currentAge * 12 + targetAgeBaseMonths) / 12)} → ${Math.floor((currentAge * 12 + targetAgeEarlierMonths) / 12)}`
                          : '> 40 J.'}
                    </p>
                    <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
                      {monthsBaseTarget === 0
                        ? 'Dein Zielkapital ist bereits gedeckt.'
                        : targetAgeBaseMonths !== null && targetAgeEarlierMonths !== null
                          ? (
                            <>
                              <span className="whitespace-nowrap">
                                {formatAgeWithMonths(currentAge, targetAgeBaseMonths)} → {formatAgeWithMonths(currentAge, targetAgeEarlierMonths)}
                              </span>
                              {delayMonths !== null && delayMonths > 0 && (
                                <span className="block whitespace-nowrap text-[#e0937a]/85">
                                  {formatYearsMonths(delayMonths).replace(' · ', ' ')} früher
                                </span>
                              )}
                            </>
                          )
                          : 'Außerhalb des 40-J.-Horizonts'}
                    </p>
                  </div>
                </div>

                <div className="hidden lg:block wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#efe7dd]/60" />
                      Selbst ausgegeben:{' '}
                      <strong className="text-[#efe7dd]">{formatEuro(habitPaidTotal)}</strong>{' '}
                      <span className="text-[#efe7dd]/50">
                        ({Math.round(habitPaidShare)}{'\u00a0'}%)
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                      <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-r from-[#c07a63] to-[#f3c1ae]" />
                      Entgangener Zinseszins:{' '}
                      <strong>+{formatEuro(habitLostCompound)}</strong>{' '}
                      <span className="text-[#e0937a]/75">
                        ({Math.round(100 - habitPaidShare)}{'\u00a0'}%)
                      </span>
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full bg-[#efe7dd]/60 transition-all duration-300"
                      style={{ width: `${habitPaidShare}%` }}
                    />
                    <div
                      className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                      style={{ width: `${Math.max(0, 100 - habitPaidShare)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          (() => {
            const onceHours = oppOnceAmount / safeWage;
            const onceWeeks = onceHours / 40;
            const onceFuture = calcFutureValue(
              oppOnceAmount,
              0,
              safeHorizon,
              habitReturnRate,
              effectiveHabitReal
            );
            const onceCompound = Math.max(0, onceFuture - oppOnceAmount);
            const oncePaidShare =
              onceFuture > 0 ? clamp((oppOnceAmount / onceFuture) * 100, 0, 100) : 100;
            const monthsWithOnce = calcMonthsToTarget(
              startCapital + oppOnceAmount,
              monthlySavings,
              targetCapital,
              habitReturnRate,
              effectiveHabitReal
            );
            const onceDelayMonths =
              monthsBaseTarget === 0
                ? 0
                : monthsBaseTarget !== null && monthsWithOnce !== null
                  ? Math.max(0, monthsBaseTarget - monthsWithOnce)
                  : null;
            return (
              <>
                <div className="wb-no-print grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {ONCE_PRESETS.map((sc) => {
                    const active = oppOnceAmount === sc.amount;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onChangeOppOnceAmount(sc.amount)}
                        className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                          active
                            ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.12] text-[#efe7dd]'
                            : 'border-white/10 bg-[#0c0b0b] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                        }`}
                      >
                        <span className="block text-[11px] font-semibold leading-snug">
                          {sc.label}
                        </span>
                        <span className="block text-[10.5px] font-semibold text-[#e0937a] tabular-nums">
                          {formatEuro(sc.amount)} einmalig
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-5 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <FormattedEuroInput
                        label="Einmalige Ausgabe"
                        unit="€"
                        value={oppOnceAmount}
                        min={500}
                        max={250_000}
                        accent
                        onChange={(v) => onChangeOppOnceAmount(clamp(v, 0, 250_000))}
                      />
                      <FormattedEuroInput
                        label="Netto-Stundenlohn"
                        unit="€/h"
                        value={hourlyWage}
                        min={1}
                        max={500}
                        tooltip={{
                          title: 'Netto-Stundenlohn',
                          text: 'Geschätzt aus deinem Monatsnetto ÷ 160 Std. – einfach deinen echten Netto-Stundenlohn eintragen.',
                        }}
                        onChange={(v) => {
                          setWageTouched(true);
                          setHourlyWage(Math.max(1, v));
                        }}
                      />
                    </div>
                    <div>
                      <input
                        type="range"
                        min={500}
                        max={50000}
                        step={500}
                        aria-label="Einmaliger Betrag für die Lebenszeit-Rechnung"
                        value={clamp(oppOnceAmount, 500, 50000)}
                        onChange={(e) => onChangeOppOnceAmount(Number(e.target.value))}
                        className="wb-slider"
                        style={{
                          background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                            ((clamp(oppOnceAmount, 500, 50000) - 500) / 49500) * 100
                          }%, #262321 ${
                            ((clamp(oppOnceAmount, 500, 50000) - 500) / 49500) * 100
                          }%, #262321 100%)`,
                        }}
                      />
                      <div className="mt-1.5 flex justify-between text-[10px] text-[#efe7dd]/55 tabular-nums">
                        <span>500 €</span>
                        <span>10.000 €</span>
                        <span>25.000 €</span>
                        <span>50.000 €</span>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-3">
                    {/* Mobile (< lg): kompaktes 1 + 2 KPI-Raster mit integriertem Split-Balken */}
                    <div className="lg:hidden space-y-2.5">
                      <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.05] p-3.5 space-y-2.5">
                        <div>
                          <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                            Entgangenes Vermögen ({safeHorizon} J.)
                          </p>
                          <p className="wb-print-accent mt-1 font-serif-elegant text-2xl font-bold text-[#e0937a] tabular-nums">
                            {formatEuro(onceFuture)}
                          </p>
                        </div>
                        <div className="space-y-1.5 border-t border-[#e0937a]/20 pt-2">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] tabular-nums">
                            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80">
                              <span className="h-2 w-2 shrink-0 rounded-sm bg-[#efe7dd]/60" />
                              <span>
                                Kaufpreis:{' '}
                                <strong className="text-[#efe7dd]">{formatEuro(oppOnceAmount)}</strong>{' '}
                                <span className="text-[#efe7dd]/55">
                                  ({Math.round(oncePaidShare)}{'\u00a0'}%)
                                </span>
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                              <span className="h-2 w-2 shrink-0 rounded-sm bg-gradient-to-r from-[#c07a63] to-[#f3c1ae]" />
                              <span>
                                Verlorener Zinseszins:{' '}
                                <strong>+{formatEuro(onceCompound)}</strong>{' '}
                                <span className="text-[#e0937a]/75">
                                  ({Math.round(100 - oncePaidShare)}{'\u00a0'}%)
                                </span>
                              </span>
                            </span>
                          </div>
                          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full bg-[#efe7dd]/60 transition-all duration-300"
                              style={{ width: `${oncePaidShare}%` }}
                            />
                            <div
                              className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                              style={{ width: `${Math.max(0, 100 - oncePaidShare)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-3.5">
                          <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                            Arbeitszeit
                          </p>
                          <p className="wb-print-ink mt-1 font-serif-elegant text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                            {Math.round(onceHours)} Std.
                          </p>
                          <p className="wb-print-muted mt-0.5 text-[11px] text-[#efe7dd]/65 tabular-nums">
                            ca. {onceWeeks.toFixed(1).replace('.', ',')} Wo.
                          </p>
                        </div>
                        <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-3.5">
                          <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                            Zielkapital-Effekt
                          </p>
                          <p className="wb-print-ink mt-1 font-serif-elegant text-xl font-bold text-[#efe7dd] tabular-nums leading-tight whitespace-nowrap">
                            {monthsBaseTarget === 0
                              ? 'Erreicht'
                              : onceDelayMonths !== null
                                ? formatYearsMonths(onceDelayMonths)
                                : '> 40 J.'}
                          </p>
                          <p className="wb-print-muted mt-0.5 text-[11px] text-[#efe7dd]/65 leading-snug">
                            {monthsBaseTarget === 0 ? 'Bereits gedeckt' : 'früher erreicht'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Desktop (lg+): unverändertes 3-Spalten-Raster */}
                    <div className="hidden lg:grid grid-cols-3 gap-3">
                      <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-4">
                        <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                          Arbeitszeit (einmalig)
                        </p>
                        <p className="wb-print-ink mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd] tabular-nums">
                          {Math.round(onceHours)} Std.
                        </p>
                        <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums">
                          ca. {onceWeeks.toFixed(1).replace('.', ',')} Arbeitswochen
                        </p>
                      </div>
                      <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.05] p-4">
                        <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                          Entgangenes Vermögen ({safeHorizon} J.)
                        </p>
                        <p className="wb-print-accent mt-1.5 font-serif-elegant text-2xl font-bold text-[#e0937a] tabular-nums">
                          {formatEuro(onceFuture)}
                        </p>
                        <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums">
                          {formatEuro(oppOnceAmount)} stattdessen angelegt
                        </p>
                      </div>
                      <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-4">
                        <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                          Zielkapital-Effekt
                        </p>
                        <p className="wb-print-ink mt-1.5 font-serif-elegant text-xl sm:text-2xl font-bold text-[#efe7dd] tabular-nums leading-tight">
                          {monthsBaseTarget === 0
                            ? 'Schon erreicht'
                            : onceDelayMonths !== null
                              ? `+${formatYearsMonths(onceDelayMonths)}`
                              : '> 40 J.'}
                        </p>
                        <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 leading-snug">
                          {monthsBaseTarget === 0
                            ? 'Dein Zielkapital ist bereits gedeckt.'
                            : 'später erreicht durch diesen Kauf.'}
                        </p>
                      </div>
                    </div>

                    <div className="hidden lg:block wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] p-3.5 sm:p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[#efe7dd]/60" />
                          Kaufpreis:{' '}
                          <strong className="text-[#efe7dd]">{formatEuro(oppOnceAmount)}</strong>{' '}
                          <span className="text-[#efe7dd]/50">
                            ({Math.round(oncePaidShare)}{'\u00a0'}%)
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                          <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-r from-[#c07a63] to-[#f3c1ae]" />
                          Verlorener Zinseszins:{' '}
                          <strong>+{formatEuro(onceCompound)}</strong>{' '}
                          <span className="text-[#e0937a]/75">
                            ({Math.round(100 - oncePaidShare)}{'\u00a0'}%)
                          </span>
                        </span>
                      </div>
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full bg-[#efe7dd]/60 transition-all duration-300"
                          style={{ width: `${oncePaidShare}%` }}
                        />
                        <div
                          className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                          style={{ width: `${Math.max(0, 100 - oncePaidShare)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            );
          })()
        )}

        {/* Große Hebel vs. Kleinkram (klickbar + streng konsistente Restlaufzeit) */}
        <BigThreeComparisonCard
          horizonYears={safeHorizon}
          annualReturnPct={habitReturnRate}
          realAdjusted={effectiveHabitReal}
          hourlyWage={safeWage}
          startCapital={startCapital}
          monthlySavings={monthlySavings}
          targetCapital={targetCapital}
          liveProductFeeLossEuro={feeLast.loss}
          liveProductFeeCmpEnd={feeLast.cmp}
          liveProductFeeLabel={activePreset.shortLabel}
          selectedMonthlyAmount={oppMode === 'monthly' ? habitMonthly : undefined}
          onSelectHabitAmount={(amt, presetId) => {
            onChangeOppMode('monthly');
            setHabitMonthly(amt);
            onChangeCostPresets(presetId || 'custom');
            requestAnimationFrame(() => {
              const target = document.getElementById('kosten-habit-input');
              if (!target) return;
              const rect = target.getBoundingClientRect();
              const offset = window.innerWidth < 1024 ? 84 : 96;
              if (rect.top < offset || rect.top > window.innerHeight * 0.6) {
                const y = Math.max(0, Math.round(rect.top + window.scrollY - offset));
                window.scrollTo({ top: y, behavior: 'smooth' });
              }
            });
          }}
          onJumpToZone2={() => jumpToZone('kosten-zone-2')}
        />
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="kosten-zone-2" className="space-y-6">
      {/* ======================== ZONE 02 · PRODUKT- & GEBÜHREN-RÖNTGEN ======================== */}
      <ZoneDivider id="kosten-zone-2" label="02 · Produkt- & Gebühren-Röntgen" />

      <div className={`wb-card ${SURFACE_STAGE} p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              {activePreset.label}
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
              Richtwerte Stand 2026 · echte Kosten stets aus dem eigenen Basis- / Produktinformationsblatt übernehmen.
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#efe7dd]/70 tabular-nums whitespace-nowrap">
            Brutto-Basis: {formatPercent(effectiveGrossReturn, 2, 2)} p. a.
            {costShowReal ? ' (Kaufkraft heute)' : ''}
          </span>
        </div>

        {/* Transparente Depot-Tracker-Brücke (kein stilles Überschreiben!) */}
        {trackerEtfBridge && (
          <div className="wb-no-print flex items-center justify-between gap-2.5 rounded-xl border border-[#e0937a]/30 bg-[#171312] px-3 py-2 lg:px-3.5 lg:py-2.5 text-xs tabular-nums">
            <span className="min-w-0 text-[#efe7dd]/85 leading-snug lg:leading-relaxed">
              <span className="lg:hidden">
                Depot-TER:{' '}
                <strong className="text-[#e0937a] whitespace-nowrap">
                  ca. {formatPercent(trackerEtfBridge.weightedEtfTerPct, 2, 2)} p.&nbsp;a.
                </strong>
              </span>
              <span className="hidden lg:inline">
                Aus deinem Depot-Tracker: gewichtete ETF-TER{' '}
                <strong className="text-[#e0937a]">
                  ca. {formatPercent(trackerEtfBridge.weightedEtfTerPct, 2, 2)} p. a.
                </strong>
                {trackerEtfBridge.weightedEtfTdPct !== null && (
                  <>
                    {' '}
                    (TD ca. {formatPercent(trackerEtfBridge.weightedEtfTdPct, 2, 2)})
                  </>
                )}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                const roundedTer = clamp(
                  Math.round(trackerEtfBridge.weightedEtfTerPct * 100) / 100,
                  0,
                  3
                );
                setEtfTer(roundedTer);
                onChangeSwitchNewFee(roundedTer);
                if (trackerEtfBridge.weightedEtfTdPct !== null) {
                  const roundedTd = clamp(
                    Math.round(trackerEtfBridge.weightedEtfTdPct * 100) / 100,
                    -2,
                    3
                  );
                  onChangeCostTrackingDiff(roundedTd);
                }
                setTerAdoptedToast(true);
                window.setTimeout(() => setTerAdoptedToast(false), 2400);
              }}
              className={`inline-flex min-h-[44px] lg:min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-3 lg:px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                isBridgeTerActive || terAdoptedToast
                  ? 'border-[#7ab093]/40 bg-[#7ab093]/10 text-[#7ab093]'
                  : 'border-[#e0937a]/50 bg-[#e0937a]/10 text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414]'
              }`}
            >
              {isBridgeTerActive || terAdoptedToast ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>Aktiv</span>
                </>
              ) : (
                <>
                  <span className="lg:hidden">Übernehmen</span>
                  <span className="hidden lg:inline">Als Vergleichs-TER übernehmen</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </>
              )}
            </button>
          </div>
        )}

        {/* 4 echte Vergleichs-Presets */}
        <div className="wb-no-print grid grid-cols-2 xl:grid-cols-4 gap-2">
          {COMPARE_PRESETS.map((preset) => {
            const active = costCompareMode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.label}
                aria-label={preset.label}
                onClick={() => handleSelectCompareMode(preset.id)}
                className={`min-h-[50px] min-w-0 rounded-xl border px-2.5 lg:px-3 py-2 text-left transition cursor-pointer ${
                  active
                    ? 'border-[#e0937a]/70 bg-[#e0937a]/[0.14] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0c0b0b] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                }`}
              >
                <span className="block text-[11px] font-semibold leading-snug lg:whitespace-nowrap">
                  <span className="lg:hidden">
                    {preset.id === 'vermoegensverwaltung'
                      ? 'ETF vs. Vermögensverw.'
                      : preset.label}
                  </span>
                  <span className="hidden lg:inline">{preset.label}</span>
                </span>
                <span className="mt-0.5 block text-[10px] text-[#efe7dd]/55 tabular-nums">
                  {preset.id === 'direktbank'
                    ? `0 € vs. ${formatPercent(preset.defaultOrderFeePct, 1, 1)} / ${preset.defaultOrderFeeEuro.toFixed(2).replace('.', ',')} €`
                    : `${formatPercent(preset.defaultTer, 2, 2)} p. a.${
                        preset.defaultFrontLoad > 0
                          ? ` + ${formatPercent(preset.defaultFrontLoad, 1, 0)} AA`
                          : ''
                      }`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Steuer- & Basis-Leiste inkl. ehrlicher Startkapital-Wahl */}
        <div className="wb-print-bg-soft border-t border-white/[0.07] pt-3.5 space-y-4 lg:rounded-xl lg:border lg:border-white/[0.08] lg:bg-[#0e0d0d] lg:p-4">
          {/* Mobile (< lg): Toggle oben, darunter Startkapital & Sparrate nebeneinander */}
          <div className="lg:hidden space-y-3">
            <div className="wb-no-print grid grid-cols-3 rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px] tabular-nums">
              {(
                [
                  { id: 'invested' as const, label: 'Investiert' },
                  { id: 'total' as const, label: 'Gesamt' },
                  { id: 'custom' as const, label: 'Frei' },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    if (m.id === 'custom' && costStartMode !== 'custom') {
                      setCustomFeeStart(feeStart);
                    }
                    onChangeCostStartMode(m.id);
                  }}
                  className={`min-h-[44px] rounded-lg px-2 font-medium transition cursor-pointer whitespace-nowrap ${
                    costStartMode === m.id
                      ? 'bg-[#e0937a]/20 text-[#e0937a]'
                      : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <FormattedEuroInput
                label="Startkapital"
                unit="€"
                value={feeStart}
                max={50_000_000}
                ariaLabel="Startkapital für Gebühren-Vergleich"
                onChange={(v) => {
                  onChangeCostStartMode('custom');
                  setCustomFeeStart(v);
                }}
              />
              <FormattedEuroInput
                label="Monatl. Sparrate"
                unit="€"
                value={feeMonthly}
                max={250_000}
                ariaLabel="Monatliche Sparrate für Gebühren-Vergleich"
                onChange={(v) => {
                  setFeeDirty((p) => ({ ...p, monthly: true }));
                  setFeeMonthly(v);
                }}
              />
            </div>

            <label className="block min-w-0">
              <span className="wb-print-muted flex items-center justify-between text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                <span>Horizont</span>
                <strong className="text-[#efe7dd]">{feeYears} J.</strong>
              </span>
              <div className="mt-1.5 flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#0b0b0b] px-3">
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  aria-label="Gebühren-Vergleich Horizont in Jahren"
                  value={feeYears}
                  onChange={(e) => {
                    setFeeDirty((p) => ({ ...p, years: true }));
                    setFeeYears(Number(e.target.value));
                  }}
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                      ((feeYears - 5) / 35) * 100
                    }%, #262321 ${((feeYears - 5) / 35) * 100}%, #262321 100%)`,
                  }}
                />
              </div>
            </label>
          </div>

          {/* Desktop (lg+): unverändertes 3-Spalten-Raster */}
          <div className="hidden lg:grid grid-cols-3 gap-3 items-start">
            <div className="min-w-0">
              <div className="flex flex-row min-h-[26px] items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#efe7dd]/75">
                  Startkapital
                </span>
                <div className="wb-no-print inline-flex rounded-md border border-white/10 bg-[#0b0b0b] p-0.5 text-[9.5px] tabular-nums">
                  {(
                    [
                      { id: 'invested' as const, label: `Investiert` },
                      { id: 'total' as const, label: `Gesamt` },
                      { id: 'custom' as const, label: `Frei` },
                    ]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (m.id === 'custom' && costStartMode !== 'custom') {
                          setCustomFeeStart(feeStart);
                        }
                        onChangeCostStartMode(m.id);
                      }}
                      className={`min-h-[22px] rounded px-1.5 font-medium transition cursor-pointer whitespace-nowrap ${
                        costStartMode === m.id
                          ? 'bg-[#e0937a]/20 text-[#e0937a]'
                          : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-1.5">
                <FormattedEuroInput
                  unit="€"
                  value={feeStart}
                  max={50_000_000}
                  ariaLabel="Startkapital für Gebühren-Vergleich"
                  onChange={(v) => {
                    onChangeCostStartMode('custom');
                    setCustomFeeStart(v);
                  }}
                />
              </div>
            </div>

            <div className="min-w-0">
              <div className="min-h-[26px] flex items-center">
                <span className="text-[11px] font-medium text-[#efe7dd]/75">
                  Monatl. Sparrate
                </span>
              </div>
              <div className="mt-1.5">
                <FormattedEuroInput
                  unit="€"
                  value={feeMonthly}
                  max={250_000}
                  ariaLabel="Monatliche Sparrate für Gebühren-Vergleich"
                  onChange={(v) => {
                    setFeeDirty((p) => ({ ...p, monthly: true }));
                    setFeeMonthly(v);
                  }}
                />
              </div>
            </div>

            <label className="block min-w-0">
              <span className="wb-print-muted min-h-[26px] flex items-center justify-between text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                <span>Horizont</span>
                <strong className="text-[#efe7dd]">{feeYears} J.</strong>
              </span>
              <div className="mt-1.5 flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#0b0b0b] px-3">
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  aria-label="Gebühren-Vergleich Horizont in Jahren"
                  value={feeYears}
                  onChange={(e) => {
                    setFeeDirty((p) => ({ ...p, years: true }));
                    setFeeYears(Number(e.target.value));
                  }}
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                      ((feeYears - 5) / 35) * 100
                    }%, #262321 ${((feeYears - 5) / 35) * 100}%, #262321 100%)`,
                  }}
                />
              </div>
            </label>
          </div>

          {/* Mobile (< lg): RENDITE-BASIS als sauberes 2x2-Raster + Kaufkraft-Switch */}
          <div className="lg:hidden space-y-3 border-t border-white/[0.07] pt-3.5">
            <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              <span>Rendite-Basis</span>
              <InfoTooltip
                title="Warum Nur Depot vs. Gesamtvermögen?"
                text={`Nur Depot (${formatPercent(safeInvestedReturn, 2, 2)}): gewichtete Rendite deiner Wertpapiere (${formatEuro(investedAssets)}). Gesamt (${formatPercent(safeTotalReturn, 2, 2)}): inkl. Notgroschen & Reserve (${formatEuro(grossAssets)}).`}
              />
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'invested' as const,
                    title: 'Nur Depot',
                    sub: `${formatPercent(safeInvestedReturn, 2, 2)} p.\u00a0a.`,
                  },
                  {
                    id: 'world7' as const,
                    title: 'Richtwert',
                    sub: '7,00\u00a0% p.\u00a0a.',
                  },
                  {
                    id: 'total' as const,
                    title: 'Gesamt',
                    sub: `${formatPercent(safeTotalReturn, 2, 2)} p.\u00a0a.`,
                  },
                  {
                    id: 'manual' as const,
                    title: 'Eigene',
                    sub:
                      costReturnBasis === 'manual'
                        ? `${formatPercent(manualGrossReturn, 2, 2)} p.\u00a0a.`
                        : 'anpassen',
                  },
                ]
              ).map((pill) => {
                const active = costReturnBasis === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => onChangeCostReturnBasis(pill.id)}
                    aria-pressed={active}
                    className={`min-h-[48px] rounded-xl border px-3 py-1.5 text-left transition cursor-pointer tabular-nums ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#efe7dd]'
                        : 'border-white/10 bg-[#0c0b0b] text-[#efe7dd]/75 hover:border-[#e0937a]/40'
                    }`}
                  >
                    <span className={`block text-[11.5px] font-semibold leading-tight ${active ? 'text-[#f3c1ae]' : ''}`}>
                      {pill.title}
                    </span>
                    <span className={`mt-0.5 block text-[10.5px] leading-tight ${active ? 'text-[#e0937a]/90' : 'text-[#efe7dd]/55'}`}>
                      {pill.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={costShowReal}
              onClick={() => onChangeCostShowReal(!costShowReal)}
              className="wb-no-print flex min-h-[44px] w-full items-center justify-between gap-3 border-t border-white/[0.07] pt-3 text-left text-xs text-[#efe7dd]/80 cursor-pointer bg-transparent"
            >
              <span>Kaufkraft (ca. 2 % Inflation)</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                  costShowReal
                    ? 'border-[#e0937a]/70 bg-[#e0937a]/30'
                    : 'border-white/15 bg-white/[0.08]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform ${
                    costShowReal
                      ? 'translate-x-6 bg-[#e0937a]'
                      : 'translate-x-1 bg-[#efe7dd]/60'
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Desktop (lg+): unveränderte Pill-Reihe */}
          <div className="hidden lg:flex flex-row items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 flex items-center gap-1.5">
                Rendite-Basis
                <InfoTooltip
                  title="Warum Investiertes Depot vs. Gesamtvermögen?"
                  text={`Investiert (${formatPercent(safeInvestedReturn, 2, 2)}): gewichtete Rendite deiner Wertpapiere (${formatEuro(investedAssets)}). Gesamt (${formatPercent(safeTotalReturn, 2, 2)}): inkl. Notgroschen & Reserve (${formatEuro(grossAssets)}).`}
                />
              </span>
              {(
                [
                  {
                    id: 'invested' as const,
                    label: `Investiertes Depot (${formatPercent(safeInvestedReturn, 2, 2)})`,
                  },
                  { id: 'world7' as const, label: '7,00 % ETF-Richtwert' },
                  {
                    id: 'total' as const,
                    label: `Gesamtvermögen (${formatPercent(safeTotalReturn, 2, 2)})`,
                  },
                  {
                    id: 'manual' as const,
                    label: 'Eigene Rendite',
                  },
                ]
              ).map((pill) => {
                const active = costReturnBasis === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => onChangeCostReturnBasis(pill.id)}
                    className={`min-h-[36px] rounded-full border px-3 text-[11px] font-medium transition cursor-pointer tabular-nums whitespace-nowrap ${
                      active
                        ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#e0937a]'
                        : 'border-white/10 bg-[#141312] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onChangeCostShowReal(!costShowReal)}
              aria-pressed={costShowReal}
              className={`wb-no-print inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                costShowReal
                  ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#e0937a]'
                  : 'border-white/[0.12] bg-[#141312] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  costShowReal ? 'bg-[#e0937a]' : 'bg-[#efe7dd]/35'
                }`}
              />
              <span>Kaufkraft (ca. 2 % Inflation)</span>
            </button>
          </div>

          {costReturnBasis === 'manual' && (
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="range"
                    min={0}
                    max={15}
                    step={0.1}
                    aria-label="Eigene Brutto-Rendite p. a."
                    value={clamp(manualGrossReturn, 0, 15)}
                    onChange={(e) => setManualGrossReturn(Number(e.target.value))}
                    className="wb-slider"
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                        (clamp(manualGrossReturn, 0, 15) / 15) * 100
                      }%, #262321 ${(clamp(manualGrossReturn, 0, 15) / 15) * 100}%, #262321 100%)`,
                    }}
                  />
                </div>
                <div className="relative w-24 shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={999}
                    step={0.1}
                    aria-label="Eigene Brutto-Rendite Zahlenfeld"
                    value={manualGrossReturn}
                    onChange={(e) =>
                      setManualGrossReturn(clamp(Number(e.target.value) || 0, 0, 999))
                    }
                    className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-right text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </div>
              <OptimisticReturnHint ratePct={manualGrossReturn} />
            </div>
          )}
        </div>

        {/* 2 Vergleichs-Profilkarten mit ehrlicher RIY-Anzeige (mobil standardmäßig eingeklappt) */}
        <button
          type="button"
          aria-expanded={showFeeProfilesMobile}
          onClick={() => setShowFeeProfilesMobile((v) => !v)}
          className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#161211] px-3.5 py-2.5 text-left transition hover:border-[#e0937a]/55 cursor-pointer"
        >
          <span className="min-w-0">
            <span className="block text-[12px] font-semibold text-[#efe7dd]">
              ETF- &amp; Fonds-Parameter anpassen
            </span>
            <span className="block text-[10.5px] text-[#efe7dd]/60 tabular-nums">
              ETF eff. {formatPercent(feeSimulation.etfRiyPct, 2, 2)} vs. Vergleich eff. {formatPercent(feeSimulation.cmpRiyPct, 2, 2)} p.&nbsp;a.
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
              showFeeProfilesMobile ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div className={`${showFeeProfilesMobile ? 'grid' : 'hidden lg:grid print:grid'} grid-cols-1 md:grid-cols-2 gap-3.5`}>
          {/* Links: Günstiger Welt-ETF (KEIN Ausgabeaufschlag!) */}
          <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/35 bg-[#161211] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                Günstiger ETF
              </p>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#e0937a] tabular-nums">
                <span>Effektiv: {formatPercent(feeSimulation.etfRiyPct, 2, 2)} p. a.</span>
                <InfoTooltip
                  title="Effektivkosten (RIY)"
                  text="Reduction in Yield: Zeigt die echte jährliche Rendite-Minderung inkl. TER, TD, Spread sowie optionaler Order- und Depotgebühren."
                />
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <label className="block min-w-0">
                <span className="flex min-h-[20px] items-center text-[10px] text-[#efe7dd]/70">
                  TER (% p.&nbsp;a.)
                </span>
                <div className="relative mt-1">
                  <input
                    type="number"
                    min={0}
                    max={3}
                    step={0.05}
                    value={etfTer}
                    onChange={(e) => setEtfTer(clamp(Number(e.target.value) || 0, 0, 3))}
                    className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </label>

              <label className="block min-w-0">
                <span className="flex min-h-[20px] items-center gap-1 text-[10px] text-[#efe7dd]/70">
                  <span>TD (%)</span>
                  <InfoTooltip
                    title="Tracking Difference (TD)"
                    text="Die TD zeigt die echte Abweichung vom Index — teils sogar leicht günstiger als die TER (negativer Wert = besser)."
                  />
                </span>
                <div className="relative mt-1">
                  <input
                    type="number"
                    min={-0.5}
                    max={0.8}
                    step={0.05}
                    value={costTrackingDiff}
                    onChange={(e) =>
                      onChangeCostTrackingDiff(
                        clamp(Number(e.target.value) || 0, -0.5, 0.8)
                      )
                    }
                    className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </label>

              <label className="block min-w-0 col-span-2 sm:col-span-1">
                <span className="flex min-h-[20px] items-center text-[10px] text-[#efe7dd]/70 whitespace-nowrap">
                  Spread / Kauf
                </span>
                <div className="relative mt-1">
                  <input
                    type="number"
                    min={0}
                    max={2}
                    step={0.05}
                    value={costSpreadPercent}
                    onChange={(e) =>
                      onChangeCostSpreadPercent(clamp(Number(e.target.value) || 0, 0, 2))
                    }
                    className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </label>
            </div>

            {/* Symmetrische Order-/Depotgebühr für Welt-ETF */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end pt-0.5">
              <div className="space-y-1.5 sm:col-span-1">
                <span className="block text-[10px] text-[#efe7dd]/65 truncate">
                  Order-Einheit (ETF)
                </span>
                <div className="wb-no-print inline-flex w-full rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => onChangeCostFeeUnit('euro')}
                    className={`min-h-[44px] lg:min-h-[38px] flex-1 rounded-md px-1.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      costFeeUnit === 'euro'
                        ? 'bg-[#e0937a]/[0.18] text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    €/Ausf.
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCostFeeUnit('percent')}
                    className={`min-h-[44px] lg:min-h-[38px] flex-1 rounded-md px-1.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      costFeeUnit === 'percent'
                        ? 'bg-[#e0937a]/[0.18] text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    %/Kauf
                  </button>
                </div>
              </div>
              {costFeeUnit === 'euro' ? (
                <label className="block min-w-0">
                  <span className="block text-[10px] text-[#efe7dd]/70 truncate">
                    Order-Gebühr (€)
                  </span>
                  <div className="relative mt-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={etfOrderFeeEuro}
                      onChange={(e) =>
                        setEtfOrderFeeEuro(clamp(Number(e.target.value) || 0, 0, 100))
                      }
                      className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                      €
                    </span>
                  </div>
                </label>
              ) : (
                <label className="block min-w-0">
                  <span className="block text-[10px] text-[#efe7dd]/70 truncate">
                    Order-Gebühr (%)
                  </span>
                  <div className="relative mt-1">
                    <input
                      type="number"
                      min={0}
                      max={5}
                      step={0.1}
                      value={etfOrderFeePct}
                      onChange={(e) =>
                        setEtfOrderFeePct(clamp(Number(e.target.value) || 0, 0, 5))
                      }
                      className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                      %
                    </span>
                  </div>
                </label>
              )}
              <FormattedEuroInput
                label="Depotgebühr / Jahr"
                unit="€/J."
                compact
                value={etfDepotFee}
                max={5000}
                onChange={setEtfDepotFee}
              />
            </div>

            <p className="text-[10.5px] leading-snug text-[#efe7dd]/55">
              Bei ETFs fällt beim Kauf über die Börse typischerweise kein Ausgabeaufschlag an — entscheidend sind TER/TD, Spread und ggf. Ordergebühren.
            </p>
          </div>

          {/* Rechts: Vergleichsprodukt mit €/% Umschalter & ehrlichem RIY */}
          <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0d0d] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/75">
                {activePreset.rightTitle}
              </p>
              <span className={`text-[10.5px] font-semibold tabular-nums whitespace-nowrap ${STATUS_CAUTION.text}`}>
                Effektiv: ca. {formatPercent(feeSimulation.cmpRiyPct, 2, 2)} p. a.
                {cmpFrontLoad > 0 ? ` (inkl. ${formatPercent(cmpFrontLoad, 1, 0)} AA)` : ''}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block min-w-0">
                <span className="flex min-h-[20px] items-center text-[10px] text-[#efe7dd]/70">
                  {activePreset.rightCostLabel}
                </span>
                <div className="relative mt-1">
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.05}
                    value={cmpTer}
                    onChange={(e) => setCmpTer(clamp(Number(e.target.value) || 0, 0, 5))}
                    className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </label>

              <label className="block min-w-0">
                <span className="flex min-h-[20px] items-center text-[10px] text-[#efe7dd]/70">
                  Ausgabeaufschlag
                </span>
                <div className="relative mt-1">
                  <input
                    type="number"
                    min={0}
                    max={7}
                    step={0.5}
                    value={cmpFrontLoad}
                    onChange={(e) =>
                      setCmpFrontLoad(clamp(Number(e.target.value) || 0, 0, 7))
                    }
                    className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                    %
                  </span>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end pt-0.5">
              <div className="space-y-1.5 sm:col-span-1">
                <span className="block text-[10px] text-[#efe7dd]/65">
                  Order-Einheit
                </span>
                <div className="wb-no-print inline-flex w-full rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => onChangeCostFeeUnit('euro')}
                    className={`min-h-[44px] lg:min-h-[38px] flex-1 rounded-md px-1.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      costFeeUnit === 'euro'
                        ? 'bg-[#e0937a]/[0.18] text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    €/Ausf.
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCostFeeUnit('percent')}
                    className={`min-h-[44px] lg:min-h-[38px] flex-1 rounded-md px-1.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      costFeeUnit === 'percent'
                        ? 'bg-[#e0937a]/[0.18] text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    %/Kauf
                  </button>
                </div>
              </div>

              <label className="block min-w-0">
                <span className="block text-[10px] text-[#efe7dd]/70">
                  Order-Gebühr ({costFeeUnit === 'euro' ? '€' : '%'})
                </span>
                <div className="relative mt-1">
                  {costFeeUnit === 'euro' ? (
                    <>
                      <input
                        type="number"
                        min={0}
                        max={250}
                        step={0.5}
                        value={cmpOrderFeeEuro}
                        onChange={(e) => {
                          const val = clamp(Number(e.target.value) || 0, 0, 250);
                          setCmpOrderFeeEuro(val);
                          onChangeCostOrderFeeEuro(val);
                        }}
                        className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                        €
                      </span>
                    </>
                  ) : (
                    <>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        step={0.1}
                        value={cmpOrderFeePct}
                        onChange={(e) => {
                          const val = clamp(Number(e.target.value) || 0, 0, 5);
                          setCmpOrderFeePct(val);
                          onChangeCostOrderFeePercent(val);
                        }}
                        className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/60">
                        %
                      </span>
                    </>
                  )}
                </div>
              </label>

              <FormattedEuroInput
                label="Depotgebühr / Jahr"
                unit="€/J."
                compact
                value={cmpDepotFee}
                max={5000}
                onChange={(v) => {
                  setCmpDepotFee(v);
                  onChangeCostDepotFeeAnnual(v);
                }}
              />
            </div>

            <p className="text-[10.5px] leading-snug text-[#efe7dd]/55">
              {activePreset.note}
            </p>
          </div>
        </div>

        {/* Großer Vergleichs-Chart (SVG + HTML-Achsen, smart gerundete Y-Achse) */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                <span className="h-0.5 w-4 bg-[#e0937a]" /> ETF (eff.{' '}
                {formatPercent(feeSimulation.etfRiyPct, 2, 2)})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
                <span className="w-4 border-t border-dashed border-[#efe7dd]/60" />{' '}
                {activePreset.shortLabel} (eff.{' '}
                {formatPercent(feeSimulation.cmpRiyPct, 2, 2)})
              </span>
              <span className={`inline-flex items-center gap-1.5 ${STATUS_CAUTION.text}`}>
                <span className="h-2.5 w-2.5 rounded-sm bg-[#c96a61]/25 border border-[#c96a61]/40" />{' '}
                Gebühren-Verlust
              </span>
            </div>
          </div>

          <div className="flex items-stretch gap-2">
            <div className="flex w-12 sm:w-14 shrink-0 flex-col justify-between text-right text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums py-0.5">
              <span>{formatAxisEuro(feeMaxVal)}</span>
              <span>{formatAxisEuro(feeMaxVal * 0.5)}</span>
              <span>0 €</span>
            </div>
            <div
              className="relative flex-1 h-56 sm:h-64 min-w-0"
              onMouseLeave={() => setHoveredYear(null)}
            >
              <svg
                viewBox="0 0 600 220"
                preserveAspectRatio="none"
                className="block h-full w-full"
                role="img"
                aria-label={`Vergleich ETF gegen ${activePreset.rightTitle}`}
              >
                <line x1={0} x2={600} y1={0} y2={0} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
                <line x1={0} x2={600} y1={55} y2={55} stroke="rgba(255,255,255,0.035)" strokeWidth={1} />
                <line x1={0} x2={600} y1={110} y2={110} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                <line x1={0} x2={600} y1={165} y2={165} stroke="rgba(255,255,255,0.035)" strokeWidth={1} />
                <line x1={0} x2={600} y1={220} y2={220} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />

                <path
                  d={`${feeSeries
                    .map((p, idx) => {
                      const x = (p.year / Math.max(1, feeYears)) * 600;
                      const y = 220 - clamp(p.etf / feeMaxVal, 0, 1) * 220;
                      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')} ${[...feeSeries]
                    .reverse()
                    .map((p) => {
                      const x = (p.year / Math.max(1, feeYears)) * 600;
                      const y = 220 - clamp(p.cmp / feeMaxVal, 0, 1) * 220;
                      return `L ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')} Z`}
                  fill="rgba(201,106,97,0.18)"
                  stroke="none"
                />

                <path
                  d={feeSeries
                    .map((p, idx) => {
                      const x = (p.year / Math.max(1, feeYears)) * 600;
                      const y = 220 - clamp(p.cmp / feeMaxVal, 0, 1) * 220;
                      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="rgba(239,231,221,0.58)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                />

                <path
                  d={feeSeries
                    .map((p, idx) => {
                      const x = (p.year / Math.max(1, feeYears)) * 600;
                      const y = 220 - clamp(p.etf / feeMaxVal, 0, 1) * 220;
                      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#e0937a"
                  strokeWidth={2.7}
                  vectorEffect="non-scaling-stroke"
                />

                {feeSeries.map((p) => {
                  const slot = 600 / Math.max(1, feeSeries.length - 1);
                  const cx = (p.year / Math.max(1, feeYears)) * 600;
                  return (
                    <rect
                      key={p.year}
                      x={cx - slot / 2}
                      y={0}
                      width={slot}
                      height={220}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredYear(p.year)}
                      onClick={() => setHoveredYear(p.year)}
                    />
                  );
                })}
              </svg>

              {hoveredYear !== null && (
                <div
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/55"
                  style={{ left: `${(hoveredYear / Math.max(1, feeYears)) * 100}%` }}
                >
                  <span
                    className="block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#efe7dd] bg-[#e0937a] absolute"
                    style={{
                      top: `${clamp(100 - (activeFeePoint.etf / feeMaxVal) * 100, 2, 98)}%`,
                    }}
                  />
                  <span
                    className="block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#1a1a1a] bg-[#efe7dd]/80 absolute"
                    style={{
                      top: `${clamp(100 - (activeFeePoint.cmp / feeMaxVal) * 100, 2, 98)}%`,
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-between pl-14 sm:pl-16 text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums">
            <span>{currentYear}</span>
            <span>
              {currentYear + Math.round(feeYears / 2)} (J{Math.round(feeYears / 2)})
            </span>
            <span>
              {currentYear + feeYears} (J{feeYears})
            </span>
          </div>

          <div className="wb-print-bg-soft min-h-[64px] rounded-xl border border-white/[0.09] bg-[#0b0a0a] px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                Jahr / Kalenderjahr
              </span>
              <strong className="text-[#efe7dd] wb-print-ink">
                {activeFeePoint.year === 0
                  ? `${activeFeePoint.calendarYear} (Start)`
                  : `${activeFeePoint.calendarYear} (J${activeFeePoint.year})`}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#e0937a]">
                ETF
              </span>
              <strong className="text-[#e0937a] wb-print-accent">
                {formatEuro(activeFeePoint.etf)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                {activePreset.shortLabel}
              </span>
              <strong className="text-[#efe7dd]/85 wb-print-ink">
                {formatEuro(activeFeePoint.cmp)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                Verlust
              </span>
              <strong className={STATUS_CAUTION.text}>
                {activeFeePoint.loss > 0
                  ? `\u2212${formatEuro(activeFeePoint.loss)}`
                  : '0 €'}
              </strong>
            </div>
          </div>
        </div>

        {/* Transparente 3-Teile-Kosten-Zerlegung + 1-Zeilen-Herleitung */}
        <div
          className={`wb-print-bg-soft rounded-xl border ${STATUS_CAUTION.border} bg-[#141010] p-4 sm:p-5 space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <p
                className={`text-[10px] font-bold uppercase tracking-[0.2em] ${STATUS_CAUTION.text}`}
              >
                Woraus besteht der Verlust?
              </p>
              <p className="wb-print-muted text-[11.5px] text-[#efe7dd]/70 tabular-nums">
                Einzahlungen:{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuro(feeSimulation.deflatedContributions)}
                </strong>{' '}
                · Brutto-Ertrag ohne Gebühren:{' '}
                <strong className="text-[#efe7dd]">
                  ca. {formatEuro(feeSimulation.grossGain)}
                </strong>{' '}
                · davon fressen die Mehrkosten{' '}
                <strong className={STATUS_CAUTION.text}>
                  {formatPercent(feeSimulation.shareOfGrossGainPct, 0, 0)}
                </strong>
              </p>
              <p className="text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                (Eigene ETF-Kosten vs. 0 %-Modell: ca. {formatEuro(feeSimulation.etfDragEuro)})
              </p>
            </div>
            <p
              className={`font-serif-elegant text-2xl font-bold tabular-nums whitespace-nowrap ${STATUS_CAUTION.text}`}
            >
              {feeLast.loss > 0 ? `\u2212${formatEuro(feeLast.loss)}` : '0 €'}
            </p>
          </div>

          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full bg-[#efe7dd]/65 transition-all duration-300"
              style={{ width: `${directShare}%` }}
            />
            <div
              className="h-full bg-[#e0937a] transition-all duration-300"
              style={{ width: `${runningShare}%` }}
            />
            <div
              className="h-full bg-[#c96a61] transition-all duration-300"
              style={{ width: `${compoundShare}%` }}
            />
          </div>

          <button
            type="button"
            aria-expanded={showLossBreakdownMobile}
            onClick={() => setShowLossBreakdownMobile((v) => !v)}
            className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-left text-[11.5px] font-semibold text-[#e0937a] cursor-pointer bg-transparent"
          >
            <span>Zerlegung in 3 Teile</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform ${
                showLossBreakdownMobile ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div
            className={`${
              showLossBreakdownMobile ? 'grid' : 'hidden lg:grid print:grid'
            } grid-cols-2 sm:grid-cols-3 gap-2.5 lg:gap-3 tabular-nums`}
          >
            <div className="min-w-0 col-span-2 sm:col-span-1 rounded-lg border border-white/[0.08] bg-[#0b0a0a]/80 p-3">
              <p className="flex items-start justify-between gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                <span className="flex min-w-0 items-start gap-1.5">
                  <span className="mt-1 h-2 w-2 rounded-full bg-[#efe7dd]/65 shrink-0" />
                  <span className="min-w-0 leading-tight">Direkte Kauf-/Depotkosten</span>
                </span>
                <span className="shrink-0">
                  <InfoTooltip
                    title="Direkte Kauf-/Depotkosten"
                    text="Mehrkosten durch Ausgabeaufschlag, Order-/Sparplangebühren und laufende Depotgebühren im Vergleich zum günstigen ETF."
                  />
                </span>
              </p>
              <p className="mt-1 font-serif-elegant text-lg font-bold text-[#efe7dd] wb-print-ink">
                {feeSimulation.directPart > 0
                  ? `\u2212${formatEuro(feeSimulation.directPart)}`
                  : '0 €'}
              </p>
              <p className="text-[10.5px] text-[#efe7dd]/55">
                AA, Order &amp; Depot ({Math.round(directShare)}{'\u00a0'}%)
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-white/[0.08] bg-[#0b0a0a]/80 p-3">
              <p className="flex items-start justify-between gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                <span className="flex min-w-0 items-start gap-1.5">
                  <span className="mt-1 h-2 w-2 rounded-full bg-[#e0937a] shrink-0" />
                  <span className="min-w-0 leading-tight">
                    <span className="lg:hidden">Laufende Kosten</span>
                    <span className="hidden lg:inline">Laufende Produktkosten</span>
                  </span>
                </span>
                <span className="shrink-0">
                  <InfoTooltip
                    title="Laufende Produktkosten"
                    text="Direkt aus dem Depotvermögen entnommene Mehrgebühren durch höhere TER oder Effektivkosten über die Laufzeit."
                  />
                </span>
              </p>
              <p className="mt-1 font-serif-elegant text-lg font-bold text-[#e0937a] wb-print-accent">
                {feeSimulation.runningPart > 0
                  ? `\u2212${formatEuro(feeSimulation.runningPart)}`
                  : '0 €'}
              </p>
              <p className="text-[10.5px] text-[#efe7dd]/55">
                TER-/Effektivkosten-Abzug ({Math.round(runningShare)}{'\u00a0'}%)
              </p>
            </div>

            <div className={`min-w-0 rounded-lg border ${STATUS_CAUTION.border} bg-[#0b0a0a]/80 p-3`}>
              <p
                className={`flex items-start justify-between gap-1.5 text-[10px] font-semibold uppercase tracking-wider ${STATUS_CAUTION.text}`}
              >
                <span className="flex min-w-0 items-start gap-1.5">
                  <span className="mt-1 h-2 w-2 rounded-full bg-[#c96a61] shrink-0" />
                  <span className="min-w-0 leading-tight">
                    <span className="lg:hidden">Zinseszins</span>
                    <span className="hidden lg:inline">Verlorener Zinseszins</span>
                  </span>
                </span>
                <span className="shrink-0">
                  <InfoTooltip
                    title="Verlorener Zinseszins"
                    text="Rendite, die du nie erhalten hast, weil jeder abgezogene Gebühren-Euro nicht weiter für dich arbeiten konnte."
                  />
                </span>
              </p>
              <p className={`mt-1 font-serif-elegant text-lg font-bold ${STATUS_CAUTION.text}`}>
                {feeSimulation.compoundPart > 0
                  ? `\u2212${formatEuro(feeSimulation.compoundPart)}`
                  : '0 €'}
              </p>
              <p className="text-[10.5px] text-[#efe7dd]/55">
                Entgangener Ertrag ({Math.round(compoundShare)}{'\u00a0'}%)
              </p>
            </div>
          </div>
        </div>

        {/* Was dir dieser Verlust im Alter kostet + Gebühren-Uhr */}
        <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.04] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Was dir dieser Verlust im Alter kostet
            </p>
            <p className="text-xs text-[#efe7dd]/75 tabular-nums">
              Entgangene Monatsrente bei 3,5 % – 4,0 % Entnahme p. a. (vor Steuern).
            </p>
            {feeSimulation.annualDragNow > 0 && (
              <p className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                <strong className="text-[#e0937a]/90">Gebühren-Uhr:</strong> Heute bereits{' '}
                <strong className="text-[#efe7dd]">
                  ca. {formatEuro(feeSimulation.annualDragNow)} / Jahr
                </strong>{' '}
                · ca. {formatEuro(feeSimulation.annualDragNow / 12)} / Mt. · ca.{' '}
                {(feeSimulation.annualDragNow / 365).toFixed(2).replace('.', ',')} € / Tag
              </p>
            )}
          </div>
          <p className={`font-serif-elegant text-xl sm:text-2xl font-bold tabular-nums whitespace-nowrap ${STATUS_CAUTION.text}`}>
            {feeLast.loss > 0
              ? `ca. ${formatIntegerDE(lostMonthlyPensionLow)} – ${formatIntegerDE(lostMonthlyPensionHigh)} € / Mt.`
              : '0 € / Mt.'}
          </p>
        </div>

        {/* Sauber inline ausgerichteter Hinweis inkl. echtem Link zu trackingdifferences.com & Steuern & FIFO */}
        <p className="wb-print-muted text-[11px] leading-relaxed text-[#efe7dd]/60">
          Echte ETF-Kosten über die Tracking Difference prüfen (z. B.{' '}
          <a
            href="https://www.trackingdifferences.com"
            target="_blank"
            rel="noreferrer noopener"
            className="text-[#e0937a]/90 hover:text-[#f3c1ae] underline underline-offset-2 decoration-[#e0937a]/35"
          >
            trackingdifferences.com
          </a>
          ) · Effektivkosten stehen im Produktinformationsblatt. Reine Modellrechnung vor Steuern — Details zur Steuerplanung unter{' '}
          {onNavigateTab ? (
            <button
              type="button"
              onClick={() => onNavigateTab('steuern')}
              className="inline-flex items-center gap-0.5 font-semibold text-[#e0937a] hover:text-[#f3c1ae] underline underline-offset-2 decoration-[#e0937a]/40 cursor-pointer align-baseline"
            >
              <span>Steuern &amp; FIFO</span>
              <ArrowRight className="h-3 w-3 shrink-0" />
            </button>
          ) : (
            <span className="font-semibold text-[#e0937a]">Steuern &amp; FIFO →</span>
          )}
          {onOpenAudit && (
            <>
              {' · '}
              <span className="wb-no-print">
                Auf Wunsch prüfen wir deine Kostenstruktur gemeinsam:{' '}
                <button
                  type="button"
                  onClick={onOpenAudit}
                  className="inline-flex items-center gap-0.5 font-semibold text-[#e0937a] hover:text-[#f3c1ae] underline underline-offset-2 decoration-[#e0937a]/40 cursor-pointer bg-transparent border-0 p-0 align-baseline"
                >
                  <span>Kostenloses Erstgespräch</span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </button>
              </span>
            </>
          )}
        </p>
      </div>

      {/* NEU: Umschichtungs-Check (Alt-Fonds behalten vs. jetzt in ETF wechseln; < lg standardmäßig eingeklappt) */}
      <div className="space-y-3">
        <button
          type="button"
          aria-expanded={showSwitchCalcMobile}
          onClick={() => setShowSwitchCalcMobile((prev) => !prev)}
          className={`wb-no-print lg:hidden print:hidden flex min-h-[54px] w-full items-center justify-between gap-3 ${SURFACE_DATA} border-[#e0937a]/25 px-4 py-3 text-left hover:border-[#e0937a]/50 transition cursor-pointer`}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
              ALT-FONDS-WECHSEL
            </span>
            <span className="block text-sm font-semibold text-[#efe7dd] leading-snug">
              Depot- &amp; Fonds-Umschichtungs-Check
            </span>
            <span className="block text-[11.5px] text-[#efe7dd]/65 tabular-nums truncate">
              {`${formatEuro(switchCurrentValue)} Bestand · Alt ${formatPercent(switchOldFee, 2, 2)} vs. ETF ${formatPercent(switchNewFee, 2, 2)} p. a.`}
            </span>
          </div>
          <span className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
            <span>{showSwitchCalcMobile ? 'Einklappen' : 'Öffnen'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showSwitchCalcMobile ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        <div className={showSwitchCalcMobile ? 'block' : 'hidden lg:block wb-print-block'}>
          <FundSwitchCalculator
            currentValue={switchCurrentValue}
            onChangeCurrentValue={onChangeSwitchCurrentValue}
            unrealizedGain={switchUnrealizedGain}
            onChangeUnrealizedGain={onChangeSwitchUnrealizedGain}
            oldFeePct={switchOldFee}
            onChangeOldFeePct={onChangeSwitchOldFee}
            newFeePct={switchNewFee}
            onChangeNewFeePct={onChangeSwitchNewFee}
            expectedReturnPct={switchExpectedReturn}
            onChangeExpectedReturnPct={onChangeSwitchExpectedReturn}
            freeAllowance={switchFreeAllowance}
            onChangeFreeAllowance={onChangeSwitchFreeAllowance}
            horizonYears={switchHorizon}
            onChangeHorizonYears={onChangeSwitchHorizon}
          />
        </div>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="kosten-zone-3" className="space-y-6">
      {/* ======================== ZONE 03 · VERTRÄGE & EINSPAR-POTENZIAL ======================== */}
      <ZoneDivider id="kosten-zone-3" label="03 · Verträge & Einspar-Potenzial" />

      {/* A) Offline-Vertrags- & Abo-Cockpit (SURFACE_LEDGER) */}
      <MobileCollapsibleSection
        eyebrow="03A · VERTRAGS- & ABO-INVENTAR"
        title="Laufende Verträge & Fixkosten verwalten"
        summary={`${subscriptionsList.length} ${subscriptionsList.length === 1 ? 'Vertrag' : 'Verträge'} lokal hinterlegt`}
      >
        <VertraegeCockpit
          subscriptionsList={subscriptionsList}
          onChangeSubscriptionsList={onChangeSubscriptionsList}
          monthlyFixed={monthlyFixed}
          monthlyNet={monthlyNet}
          onImportReviewToChallenge={handleImportReviewToChallenge}
          onJumpToFundament={onNavigateTab ? () => onNavigateTab('fundament') : undefined}
        />
      </MobileCollapsibleSection>

      {/* B) 100-€-Challenge-Konfigurator 2.0 (SURFACE_TOOL — exakt gleiche Rendite wie KPI 3!) */}
      <div id="kosten-challenge" className={`scroll-mt-24 wb-card ${SURFACE_TOOL} border-[#e0937a]/35 p-4 sm:p-5 lg:p-6 space-y-4 lg:space-y-5`}>
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 lg:gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Quick-Wins im Alltag
            </p>
            <h3 className="wb-print-ink mt-1 font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              100-€-Challenge-Konfigurator
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/70">
              Beispiel-Potenziale — passe die Regler an deine echten Verträge an oder übernimm oben dein Inventar.
            </p>
          </div>
          {/* Mobile (< lg): sauberer Status als Textzeile + Button-Paar in grid-cols-2 */}
          <div className="lg:hidden flex flex-col gap-2.5 tabular-nums">
            <div className="flex items-baseline justify-between gap-2">
              <p
                className={`font-serif-elegant text-2xl font-bold wb-print-accent ${
                  challengeMonthlyTotal > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/50'
                }`}
              >
                +{formatEuro(challengeMonthlyTotal)} / Mt.
              </p>
              <p className="text-[11px] text-[#efe7dd]/65 whitespace-nowrap">
                {formatEuro(challengeMonthlyTotal * 12)} / Jahr frei
              </p>
            </div>
            <div className="wb-no-print space-y-1">
              {(challengeSourceLabel === 'inventar' || challengeSourceLabel === 'manuell' || !showEmptyUnlockedChallenge) && (
                <p className="text-[10.5px] font-medium text-[#efe7dd]/55">
                  Modus:{' '}
                  {challengeSourceLabel === 'inventar'
                    ? 'Aus Inventar'
                    : challengeSourceLabel === 'manuell'
                      ? 'Angepasst'
                      : 'Beispielwerte'}
                </p>
              )}
              <div className={showEmptyUnlockedChallenge ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1'}>
                {showEmptyUnlockedChallenge && (
                  <button
                    type="button"
                    onClick={handleLoadChallengeExamples}
                    className="min-h-[44px] w-full rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
                  >
                    Beispielwerte laden
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onChangeChallengeSourceLabel('manuell');
                    onChangeChallengeItems(
                      challengeItems.map((it) => ({ ...it, enabled: false, amount: 0 }))
                    );
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#0b0b0b] px-3 text-[11px] font-medium text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                >
                  Auf 0 €
                </button>
              </div>
            </div>
          </div>

          {/* Desktop (lg+): unverändert */}
          <div className="hidden lg:flex flex-col items-end gap-1 tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              {(challengeSourceLabel === 'inventar' || challengeSourceLabel === 'manuell' || !showEmptyUnlockedChallenge) && (
                <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/65 whitespace-nowrap">
                  {challengeSourceLabel === 'inventar'
                    ? 'Aus Inventar'
                    : challengeSourceLabel === 'manuell'
                      ? 'Angepasst'
                      : 'Beispielwerte'}
                </span>
              )}
              {showEmptyUnlockedChallenge && (
                <button
                  type="button"
                  onClick={handleLoadChallengeExamples}
                  className="wb-no-print min-h-[28px] rounded-md border border-[#e0937a]/40 bg-[#e0937a]/10 px-2.5 text-[10px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
                >
                  Beispielwerte laden
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onChangeChallengeSourceLabel('manuell');
                  onChangeChallengeItems(
                    challengeItems.map((it) => ({ ...it, enabled: false, amount: 0 }))
                  );
                }}
                className="wb-no-print min-h-[28px] rounded-md border border-white/10 bg-[#0b0b0b] px-2 text-[10px] font-medium text-[#efe7dd]/60 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
              >
                Auf 0 €
              </button>
              <p
                className={`font-serif-elegant text-2xl font-bold wb-print-accent ${
                  challengeMonthlyTotal > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/50'
                }`}
              >
                +{formatEuro(challengeMonthlyTotal)} / Mt.
              </p>
            </div>
            <p className="text-[11px] text-[#efe7dd]/65">
              {formatEuro(challengeMonthlyTotal * 12)} / Jahr frei
            </p>
          </div>
        </div>

        {/* Live-Sparquoten-Upgrade (Ohne vs. Mit Challenge) */}
        {(() => {
          const safeNet = Math.max(1, monthlyNet);
          const baseRate = monthlyNet > 0 ? (monthlySavings / safeNet) * 100 : 0;
          const newSavings = monthlySavings + challengeMonthlyTotal;
          const newRate = monthlyNet > 0 ? (newSavings / safeNet) * 100 : 0;
          const diffRate = Math.max(0, newRate - baseRate);
          const barMax = Math.max(40, Math.ceil((newRate + 5) / 10) * 10);
          return (
            <div className="wb-print-bg-soft border-t border-white/[0.07] pt-3 lg:rounded-xl lg:border lg:border-white/[0.08] lg:bg-[#0e0c0b]/90 lg:p-4 space-y-2.5 tabular-nums">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#efe7dd]/45">
                <span>Sparquoten-Vergleich</span>
                <span>Skala: 0–{barMax} %</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[#efe7dd]/65">
                      Ohne Challenge:{' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(monthlySavings)} / Mt.
                      </strong>
                    </span>
                    <span className="font-semibold text-[#efe7dd]/80">
                      {formatPercent(baseRate, 1, 1)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-[#efe7dd]/45 transition-all duration-300"
                      style={{ width: `${clamp((baseRate / barMax) * 100, 0, 100)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[#efe7dd]/80">
                      Mit Challenge:{' '}
                      <strong className={STATUS_POSITIVE.text}>
                        {formatEuro(newSavings)} / Mt.
                      </strong>
                    </span>
                    <span className={`font-bold ${STATUS_POSITIVE.text}`}>
                      {formatPercent(newRate, 1, 1)}
                      {diffRate > 0 && (
                        <span className="ml-1 text-[10.5px] font-medium">
                          (+{formatPercent(diffRate, 1, 1)}-Pkt.)
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-[#7ab093] transition-all duration-300"
                      style={{ width: `${clamp((newRate / barMax) * 100, 0, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        <div className="rounded-xl border border-white/[0.08] bg-[#121010]/75 divide-y divide-white/[0.07] overflow-hidden lg:grid lg:grid-cols-2 lg:gap-3.5 lg:divide-y-0 lg:border-0 lg:bg-transparent lg:rounded-none lg:overflow-visible">
          {effectiveChallengeItems.map((item) => {
            const meta = CHALLENGE_META[item.id];
            const pct = clamp((item.amount / meta.max) * 100, 0, 100);
            const active = challengeEnabled && item.enabled;
            return (
              <div
                key={item.id}
                className={`wb-print-bg-soft px-3 py-2 space-y-1 lg:rounded-xl lg:border lg:p-4 lg:space-y-3 transition-colors ${
                  active
                    ? 'bg-[#171311]/90 lg:border-[#e0937a]/40 lg:bg-[#171311]'
                    : 'opacity-80 lg:border-white/[0.08] lg:bg-[#121010]/75'
                }`}
              >
                <div className="flex items-center lg:items-start justify-between gap-2 lg:gap-3">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => updateChallengeItem(item.id, { enabled: !item.enabled })}
                        aria-label={`${meta.label} aktivieren oder deaktivieren`}
                        aria-pressed={active}
                        className="inline-flex min-h-[44px] lg:min-h-[36px] items-center gap-2 lg:gap-2.5 text-left cursor-pointer min-w-0"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                            active
                              ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                              : 'border-[#e0937a]/35 bg-[#0e0d0d]'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                        <span className="truncate text-xs sm:text-sm font-semibold text-[#efe7dd] wb-print-ink">
                          {meta.label}
                        </span>
                      </button>
                      <span className="inline-flex items-center shrink-0">
                        <InfoTooltip title={meta.label} text={`${meta.tip} (${meta.hint})`} />
                      </span>
                    </div>
                    <p className="hidden lg:block pl-7 text-[11px] text-[#efe7dd]/60 wb-print-muted">
                      {meta.hint}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-bold tabular-nums lg:pt-2 whitespace-nowrap ${
                      active ? 'text-[#e0937a]' : 'text-[#efe7dd]/45'
                    }`}
                  >
                    {item.amount} €/Mt.
                  </span>
                </div>
                <div className="pb-1 lg:pb-0">
                  <input
                    type="range"
                    min={0}
                    max={meta.max}
                    step={5}
                    disabled={!item.enabled}
                    title={
                      !item.enabled
                        ? 'Inaktiv – aktiviere oben das Häkchen dieser Kategorie, um den Betrag anzupassen'
                        : undefined
                    }
                    aria-label={`Einsparpotenzial ${meta.label}`}
                    value={clamp(item.amount, 0, meta.max)}
                    onChange={(e) =>
                      updateChallengeItem(item.id, { amount: Number(e.target.value) })
                    }
                    className={`wb-slider ${!active ? 'opacity-45 cursor-not-allowed' : ''}`}
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${pct}%, #262321 ${pct}%, #262321 100%)`,
                    }}
                  />
                  <div className="mt-1.5 hidden sm:flex justify-between text-[10px] text-[#efe7dd]/45 tabular-nums">
                    <span>0 €</span>
                    <span>{meta.max} €</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4 rounded-xl border border-[#e0937a]/25 bg-[#0e0c0b] p-3.5 lg:p-4">
          <div className="space-y-1.5 lg:space-y-0">
            <div className="grid grid-cols-3 gap-2 lg:gap-4 tabular-nums">
              <div className="min-w-0">
                <span className="block text-[9.5px] lg:text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight">
                  <span className="lg:hidden">Summe / J.</span>
                  <span className="hidden lg:inline">Summe / Jahr</span>
                </span>
                <strong className="mt-0.5 block text-[13px] sm:text-base text-[#efe7dd] wb-print-ink whitespace-nowrap">
                  +{formatEuro(challengeMonthlyTotal * 12)}
                </strong>
              </div>
              <div className="min-w-0">
                <span className="block text-[9.5px] lg:text-[10px] uppercase tracking-wider text-[#e0937a] leading-tight">
                  <span className="lg:hidden">Zusatz ({safeHorizon} J.)</span>
                  <span className="hidden lg:inline">Zusatzkapital ({safeHorizon} J.)</span>
                </span>
                <strong className="mt-0.5 block text-[13px] sm:text-base text-[#e0937a] wb-print-accent whitespace-nowrap">
                  +{formatEuro(challengeExtraEndValue)}
                </strong>
                <span className="hidden lg:block text-[10px] text-[#efe7dd]/50">
                  bei {formatPercent(challengeCalcRate, 2, 2)} p. a.
                  {challengeReal ? ' real' : ''}
                </span>
              </div>
              <div className="min-w-0">
                <span className="block text-[9.5px] lg:text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight">
                  <span className="lg:hidden">Ziel früher</span>
                  <span className="hidden lg:inline">Zielkapital früher</span>
                </span>
                <strong className={`mt-0.5 block text-[13px] sm:text-base whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                  {monthsBaseShared === 0
                    ? 'Ziel erreicht'
                    : challengeMonthsSaved && challengeMonthsSaved > 0
                      ? formatYearsMonths(challengeMonthsSaved)
                      : '0 Mt.'}
                </strong>
                <span className="hidden lg:block text-[10px] text-[#efe7dd]/50">
                  bei {formatPercent(challengeCalcRate, 2, 2)} p. a.
                </span>
              </div>
            </div>
            <p className="lg:hidden text-[10px] text-[#efe7dd]/50 tabular-nums">
              Basis: {formatPercent(challengeCalcRate, 2, 2)} p. a.{challengeReal ? ' real' : ''}
            </p>
          </div>

          <div className="wb-no-print flex flex-col items-stretch lg:items-end gap-1.5 shrink-0">
            <button
              type="button"
              disabled={challengeMonthlyTotal <= 0}
              title={
                challengeMonthlyTotal <= 0
                  ? 'Wähle oben mindestens eine Einsparung größer 0 €/Mt. aus'
                  : 'Einsparung testweise auf deine monatliche Sparrate aufschlagen'
              }
              onClick={() => onApplyExtraSavings(challengeMonthlyTotal)}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-sm px-5 py-2.5 text-xs sm:text-sm font-bold transition whitespace-nowrap ${
                challengeMonthlyTotal > 0
                  ? 'bg-[#e0937a] text-[#141414] hover:bg-[#efe7dd] cursor-pointer shadow-[0_6px_20px_rgba(224,147,122,0.28)]'
                  : 'border border-white/10 bg-white/[0.06] text-[#efe7dd]/40 opacity-60 cursor-not-allowed'
              }`}
            >
              <span>Als Extra-Sparrate testen</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            {challengeMonthlyTotal <= 0 && (
              <span className="text-center lg:text-right text-[10.5px] text-[#efe7dd]/45">
                Erst Regler oder Beispielwerte wählen
              </span>
            )}
          </div>
        </div>

        {previousMonthlySavings !== null && (
          <div
            className={`wb-no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${STATUS_POSITIVE.box}`}
          >
            <span className="tabular-nums text-[#efe7dd]">
              Sparrate von{' '}
              <strong>{formatEuro(previousMonthlySavings)}</strong> auf{' '}
              <strong className={STATUS_POSITIVE.text}>
                {formatEuro(monthlySavings)}
              </strong>{' '}
              geändert.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onUndoExtraSavings}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e0937a]/50 bg-[#141110] px-3.5 py-1.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Rückgängig</span>
              </button>
              <button
                type="button"
                onClick={onDismissUndoBanner}
                aria-label="Hinweis schließen"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#141110] text-[#efe7dd]/60 hover:text-[#efe7dd] transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
      </MobileZonePanel>
      <MobileZoneFooterNav tabTitle="Kosten-Röntgen" />
    </div>
    </MobileZoneProvider>
  );
};

export default KostenRoentgenTab;
