import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  Check,
  ChevronDown,
  X,
  Home,
  ArrowRight,
} from 'lucide-react';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_TOOL,
  STATUS_CAUTION,
  STATUS_POSITIVE,
  STATUS_HINT,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader, splitZoneLabel } from './ZoneHeading';
import { QuietSelect } from './QuietSelect';
import {
  MobileCollapsibleSection,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const LEBENSPLAN_MOBILE_ZONES = [
  { id: 'lebensplan-zone-1', num: '01', label: 'Ereignisse' },
  { id: 'lebensplan-zone-2', num: '02', label: 'Sparziele & Töpfe' },
  { id: 'lebensplan-zone-3', num: '03', label: 'Auszeit & Teilzeit' },
] as const;
import type { GermanStateCode, KfwProgramId } from './germanRealEstateData';
import type { RvbReturnBasis } from './RentVsBuyCard';
import { LifeGoalsCard, DEFAULT_LIFE_GOALS } from './LifeGoalsCard';
import type { LifeGoal, GoalFundingMode, GoalSortBy } from './LifeGoalsCard';
import { SabbaticalCard } from './SabbaticalCard';
import type {
  SabInsuranceMode,
  PtFundingSplitMode,
  AuszeitConfigPatch,
} from './SabbaticalCard';
import {
  INFLATION_RATE,
  MONTH_NAMES_SHORT,
  clamp,
  formatEuro,
  formatIntegerDE,
  formatAxisEuro,
  formatPercent,
  formatYearsMonths,
  formatAgeWithMonths,
  formatAgeShort,
  niceScaleMax,
  eventStartMonthOffset,
  eventCalendarLabel,
  sortEventsChronologically,
  ReturnBasisSegmented,
  LebensplanCheckCard,
  LifeChapterTimeline,
} from './LebensplanParts';

export type LifeEventType = 'savingsDelta' | 'pause' | 'lumpSum';

export interface LifeEvent {
  id: string;
  title: string;
  type: LifeEventType;
  startAge: number;
  startMonth?: number; // 0..11
  durationMonths: number; // 0 = dauerhaft bei savingsDelta, sonst Monate
  amount: number;
  enabled: boolean;
  note?: string;
  category?: string;
}

export interface RvbTaxMix {
  etfPct: number;
  mixedFundPct: number;
  stockPct: number;
  cryptoTaxFreePct: number;
  metalTaxFreePct: number;
  churchTaxPct?: 0 | 8 | 9;
}

export interface RentVsBuyConfig {
  horizonYears: number;
  purchasePrice: number;
  closingCostsPct: number;
  equity: number;
  interestRatePct: number;
  repaymentRatePct: number;
  maintenanceMonthly: number;
  appreciationPct: number;
  monthlyRent: number;
  rentIncreasePct: number;
  etfReturnPct: number;
  rvbState?: GermanStateCode;
  rvbIncludeBroker?: boolean;
  rvbFixedYears?: number; // 10 | 15 | 20 | 0 (Fest)
  rvbFollowupRate?: number;
  rvbExtraRepaymentPct?: number;
  rvbIncludeTaxes?: boolean;
  rvbSellingCostPct?: number;
  rvbAreaSqm?: number;
  rvbMonthlyMaintenanceMode?: 'manual' | 'sqm' | 'pct';
  rvbReturnBasis?: RvbReturnBasis;
  rvbShowRealValue?: boolean;
  rvbIncludeLandlordCosts?: boolean;
  rvbFromDepot?: boolean;
  rvbDepotGainSharePct?: number;
  rvbFreeTaxAllowance?: number;
  rvbTaxMix?: RvbTaxMix;
  rvbEnableGrannyFlat?: boolean;
  rvbElwAreaSqm?: number;
  rvbElwTotalAreaSqm?: number;
  rvbElwRentMonthly?: number;
  rvbElwVacancyPct?: number;
  rvbElwBuildingSharePct?: number;
  rvbElwAfaPct?: number;
  rvbElwPersonalTaxPct?: number;
  rvbMatrixStepPct?: 1 | 2;
  rvbRenovationBudget?: number;
  rvbPropertyTaxMonthly?: number;
  rvbWegAdminMonthly?: number;
  rvbEnableKfw?: boolean;
  rvbKfwProgram?: KfwProgramId;
  rvbKfwAmount?: number;
  rvbKfwRate?: number;
  rvbKfwFixedYears?: number;
  rvbLoanType?: 'fullPayoff' | 'constant';
}

export interface LebensplanTabProps {
  age: number;
  targetAge: number;
  startCapital: number;
  grossAssets?: number;
  investedAssets?: number;
  emergencyTargetEuro?: number;
  currentNotgroschenEuro?: number;
  monthlyNet?: number;
  monthlyFixed?: number;
  monthlySavings: number;
  targetCapital: number;
  weightedPlanReturn: number;
  investedReturn?: number;
  fundamentTaxMix?: RvbTaxMix;
  onOpenSteuernTab?: () => void;
  onOpenImmobilieTab?: () => void;
  adjustInflation: boolean;
  lifeShowRealValue?: boolean;
  onChangeLifeShowRealValue?: (next: boolean) => void;
  lifeSavingsDynamicPct?: number;
  onChangeLifeSavingsDynamicPct?: (next: number) => void;
  lifeChartZoom?: '10y' | 'full';
  onChangeLifeChartZoom?: (next: '10y' | 'full') => void;
  lifeEvents: LifeEvent[];
  onChangeLifeEvents: (next: LifeEvent[]) => void;
  lifeGoals?: LifeGoal[];
  onChangeLifeGoals?: (next: LifeGoal[]) => void;
  goalFundingMode?: GoalFundingMode;
  onChangeGoalFundingMode?: (next: GoalFundingMode) => void;
  goalSortBy?: GoalSortBy;
  onChangeGoalSortBy?: (next: GoalSortBy) => void;
  goalLinkedEventIds?: Record<string, string>;
  onChangeGoalLinkedEventIds?: (next: Record<string, string>) => void;
  sabbaticalMonthlyNeed?: number;
  sabbaticalMonths?: number;
  sabbaticalExtraInsurance?: number;
  sabbaticalBufferPct?: number;
  sabLivingMonthly?: number;
  sabOneTimeTravel?: number;
  sabInsuranceMode?: SabInsuranceMode;
  sabInsuranceMonthly?: number;
  sabInsuranceAllMonths?: boolean;
  sabExistingSavings?: number;
  sabMonthlyIncomeOffset?: number;
  sabReturnRate?: number;
  sabStartInYears?: number;
  partTimeMonthlyNet?: number;
  partTimeReductionPct?: number;
  partTimeExtraSaveLoss?: number;
  ptTargetPct?: number;
  ptNetLossPct?: number;
  ptStartAge?: number;
  ptDurationYears?: number;
  ptFundingSplitMode?: PtFundingSplitMode;
  ptCustomHoursWeek?: number;
  onChangeAuszeit?: (patch: AuszeitConfigPatch) => void;
  rentVsBuy: RentVsBuyConfig;
  onChangeRentVsBuy: (next: RentVsBuyConfig) => void;
}

const EVENT_TYPE_LABEL: Record<LifeEventType, string> = {
  savingsDelta: 'Sparraten-Änderung',
  pause: 'Sparpause',
  lumpSum: 'Einmal-Ereignis',
};

const QUICK_EVENT_TEMPLATES: readonly {
  id: string;
  label: string;
  title: string;
  type: LifeEventType;
  ageOffset: number;
  durationMonths: number;
  amount: number;
  category: string;
  note?: string;
}[] = [
  {
    id: 'salary',
    label: 'Gehaltssprung (+250 €/Mt. · dauerhaft)',
    title: 'Gehaltssprung',
    type: 'savingsDelta',
    ageOffset: 4,
    durationMonths: 0,
    amount: 250,
    category: 'Einkommen',
  },
  {
    id: 'sabbatical',
    label: 'Sabbatical (12 Mt. Pause)',
    title: 'Sabbatical',
    type: 'pause',
    ageOffset: 6,
    durationMonths: 12,
    amount: 0,
    category: 'Auszeit',
  },
  {
    id: 'child',
    label: 'Kind / Elternzeit (−400 €/Mt. · 14 Mt.)',
    title: 'Kind / Elternzeit',
    type: 'savingsDelta',
    ageOffset: 5,
    durationMonths: 14,
    amount: -400,
    category: 'Familie',
    note: 'Richtwert 2026: Kindergeld 259 €/Mt.; Elterngeld-Grenze 175.000 € zvE, Basiselterngeld max. 1.800 €/Mt.',
  },
  {
    id: 'car',
    label: 'Auto / Anschaffung (−25.000\u00a0€)',
    title: 'Auto / Anschaffung',
    type: 'lumpSum',
    ageOffset: 5,
    durationMonths: 1,
    amount: -25000,
    category: 'Anschaffung',
  },
  {
    id: 'inheritance',
    label: 'Erbe / Abfindung (+50.000\u00a0€)',
    title: 'Erbe / Abfindung',
    type: 'lumpSum',
    ageOffset: 10,
    durationMonths: 1,
    amount: 50000,
    category: 'Zufluss',
  },
  {
    id: 'parttime',
    label: 'Teilzeit-Phase (−300 €/Mt. · 3 J.)',
    title: 'Teilzeit-Phase',
    type: 'savingsDelta',
    ageOffset: 7,
    durationMonths: 36,
    amount: -300,
    category: 'Arbeit',
  },
  {
    id: 'wedding',
    label: 'Hochzeit / Umzug (−15.000\u00a0€)',
    title: 'Hochzeit / Umzug',
    type: 'lumpSum',
    ageOffset: 4,
    durationMonths: 1,
    amount: -15000,
    category: 'Familie',
  },
  {
    id: 'education',
    label: 'Weiterbildung / Meister (−200 €/Mt. · 2 J.)',
    title: 'Weiterbildung / Meister',
    type: 'savingsDelta',
    ageOffset: 3,
    durationMonths: 24,
    amount: -200,
    category: 'Karriere',
  },
  {
    id: 'bonus',
    label: 'Bonus / Steuerrückzahlung (+5.000\u00a0€)',
    title: 'Bonus / Steuerrückzahlung',
    type: 'lumpSum',
    ageOffset: 2,
    durationMonths: 1,
    amount: 5000,
    category: 'Zufluss',
  },
  {
    id: 'childDepot',
    label: 'Depot für Kind (−100 €/Mt. · 18 J.)',
    title: 'Depot für Kind',
    type: 'savingsDelta',
    ageOffset: 5,
    durationMonths: 216,
    amount: -100,
    category: 'Familie',
    note: 'Befristete Sparraten-Umschichtung ins eigene Kinderdepot.',
  },
];

type ChartViewMode = 'wealth' | 'diff' | 'savings';

interface SimParams {
  age: number;
  horizonYears: number;
  startCapital: number;
  monthlySavings: number;
  targetCapital: number;
  activeReturnPct: number;
  showReal: boolean;
  dynPct: number;
  events: LifeEvent[];
}

interface SimPoint {
  year: number;
  age: number;
  base: number;
  withEvents: number;
  diff: number;
  baseMonthly: number;
  eventMonthly: number;
}

const buildNiceSignedDiffTicks = (rawMin: number, rawMax: number): {
  min: number;
  max: number;
  ticks: number[];
} => {
  const bound = Math.max(10_000, Math.abs(rawMin), Math.abs(rawMax)) * 1.12;
  const candidates = [5_000, 10_000, 20_000, 25_000, 50_000, 100_000, 200_000, 250_000, 500_000];
  let step = 50_000;
  for (const c of candidates) {
    if (bound <= c * 2.1) {
      step = c;
      break;
    }
  }
  const min = rawMin < -500 ? Math.floor((rawMin * 1.1) / step) * step : 0;
  const max = rawMax > 500 ? Math.ceil((rawMax * 1.1) / step) * step : step;
  const ticks: number[] = [];
  let guard = 0;
  let safeStep = step;
  while (Math.round((max - min) / safeStep) + 1 > 6 && guard < 4) {
    safeStep *= 2;
    guard += 1;
  }
  const adjMin = rawMin < -500 ? Math.floor((rawMin * 1.1) / safeStep) * safeStep : 0;
  const adjMax = rawMax > 500 ? Math.ceil((rawMax * 1.1) / safeStep) * safeStep : safeStep;
  for (let v = adjMax; v >= adjMin - 1; v -= safeStep) {
    ticks.push(Math.abs(v) < 1 ? 0 : v);
  }
  return { min: adjMin, max: adjMax, ticks };
};

const simulateLifePath = (params: SimParams) => {
  const {
    age,
    horizonYears,
    startCapital,
    monthlySavings,
    targetCapital,
    activeReturnPct,
    showReal,
    dynPct,
    events,
  } = params;
  const nominal = activeReturnPct / 100;
  const effAnnual = showReal ? (1 + nominal) / (1 + INFLATION_RATE) - 1 : nominal;
  const monthlyRate = Math.pow(1 + Math.max(-0.5, effAnnual), 1 / 12) - 1;
  const totalMonths = horizonYears * 12;
  const maxSimMonths = Math.max(totalMonths, Math.max(1, 85 - age) * 12);

  let balBase = startCapital;
  let balEvents = startCapital;
  let baseHitMonth: number | null = balBase >= targetCapital ? 0 : null;
  let eventHitMonth: number | null = balEvents >= targetCapital ? 0 : null;
  let lowestBalanceEuro = balEvents;
  let lowestBalanceAge = age;
  let minDiffEuro = 0;
  let minDiffMonth = 0;
  let baseContribTotal = 0;
  let eventContribTotal = 0;
  let dippedBelowBase = false;
  let crossoverMonth: number | null = null;

  const pts: SimPoint[] = [
    {
      year: 0,
      age,
      base: balBase,
      withEvents: balEvents,
      diff: 0,
      baseMonthly: monthlySavings,
      eventMonthly: monthlySavings,
    },
  ];
  const monthlyEventBalances: number[] = [balEvents];
  const monthlySavingsSeries: { month: number; base: number; withEvents: number }[] = [
    { month: 0, base: monthlySavings, withEvents: monthlySavings },
  ];

  for (let m = 1; m <= maxSimMonths; m += 1) {
    const yearIdx = Math.floor((m - 1) / 12);
    const baseMonthlyThisMonth = monthlySavings * Math.pow(1 + dynPct / 100, yearIdx);

    balBase = balBase * (1 + monthlyRate) + baseMonthlyThisMonth;
    if (baseHitMonth === null && balBase >= targetCapital) baseHitMonth = m;

    let effMonthly = baseMonthlyThisMonth;
    let isPaused = false;
    for (const ev of events) {
      const startM = Math.max(1, eventStartMonthOffset(ev, age) + 1);
      if (ev.type === 'savingsDelta') {
        const isPerm = !ev.durationMonths || ev.durationMonths <= 0;
        const endM = isPerm ? Infinity : startM + ev.durationMonths - 1;
        if (m >= startM && m <= endM) {
          effMonthly += ev.amount;
        }
      } else if (ev.type === 'pause') {
        const endM = startM + Math.max(1, ev.durationMonths || 12) - 1;
        if (m >= startM && m <= endM) isPaused = true;
      } else if (ev.type === 'lumpSum' && m === startM) {
        balEvents += ev.amount;
      }
    }
    if (isPaused) effMonthly = 0;
    effMonthly = Math.max(0, effMonthly);
    balEvents = balEvents * (1 + monthlyRate) + effMonthly;

    if (m <= totalMonths && balEvents < lowestBalanceEuro) {
      lowestBalanceEuro = balEvents;
      lowestBalanceAge = age + m / 12;
    }
    balEvents = Math.max(0, balEvents);
    if (eventHitMonth === null && balEvents >= targetCapital) eventHitMonth = m;

    const diffNow = balEvents - balBase;
    if (m <= totalMonths) {
      baseContribTotal += baseMonthlyThisMonth;
      eventContribTotal += effMonthly;
      if (diffNow < minDiffEuro) {
        minDiffEuro = diffNow;
        minDiffMonth = m;
      }
      if (diffNow < -500) dippedBelowBase = true;
      if (dippedBelowBase && crossoverMonth === null && diffNow >= 0) {
        crossoverMonth = m;
      }
      monthlyEventBalances.push(balEvents);
      monthlySavingsSeries.push({
        month: m,
        base: baseMonthlyThisMonth,
        withEvents: effMonthly,
      });
      if (m % 12 === 0) {
        pts.push({
          year: m / 12,
          age: Math.round(age + m / 12),
          base: balBase,
          withEvents: balEvents,
          diff: Math.round(balEvents) - Math.round(balBase),
          baseMonthly: baseMonthlyThisMonth,
          eventMonthly: effMonthly,
        });
      }
    }
  }

  const last = pts[pts.length - 1];
  // Exakte Rundungs-Hygiene: KPI 2 - KPI 1 === Abweichung!
  const baseEndRounded = Math.round(last.base);
  const eventsEndRounded = Math.round(last.withEvents);
  const deltaEnd = eventsEndRounded - baseEndRounded;
  const deltaMonths =
    baseHitMonth !== null && eventHitMonth !== null
      ? eventHitMonth - baseHitMonth
      : null;

  return {
    pts,
    last,
    baseEndRounded,
    eventsEndRounded,
    deltaEnd,
    baseHitMonth,
    eventHitMonth,
    deltaMonths,
    lowestBalanceEuro,
    lowestBalanceAge,
    minDiffEuro: Math.round(minDiffEuro),
    minDiffMonth,
    baseContribTotal: Math.round(baseContribTotal),
    eventContribTotal: Math.round(eventContribTotal),
    monthlyEventBalances,
    monthlySavingsSeries,
    crossoverMonth,
  };
};

const ZoneDivider: React.FC<{ label: string; id?: string }> = ({ label, id }) => {
  const { num, title } = splitZoneLabel(label);
  return <ZoneHeader id={id} num={num} title={title} className="scroll-mt-24 pt-1" />;
};

export const LebensplanTab: React.FC<LebensplanTabProps> = ({
  age,
  targetAge,
  startCapital,
  grossAssets,
  emergencyTargetEuro = 9000,
  currentNotgroschenEuro = 0,
  monthlyNet = 3000,
  monthlyFixed = 1500,
  monthlySavings,
  targetCapital,
  weightedPlanReturn,
  investedReturn,
  adjustInflation,
  onOpenImmobilieTab,
  lifeShowRealValue,
  onChangeLifeShowRealValue,
  lifeSavingsDynamicPct,
  onChangeLifeSavingsDynamicPct,
  lifeChartZoom,
  onChangeLifeChartZoom,
  lifeEvents,
  onChangeLifeEvents,
  lifeGoals,
  onChangeLifeGoals,
  goalFundingMode = 'budget',
  onChangeGoalFundingMode,
  goalSortBy = 'priority',
  onChangeGoalSortBy,
  goalLinkedEventIds,
  onChangeGoalLinkedEventIds,
  sabbaticalMonthlyNeed,
  sabbaticalMonths,
  sabbaticalBufferPct,
  sabLivingMonthly,
  sabOneTimeTravel,
  sabInsuranceMode,
  sabInsuranceMonthly,
  sabInsuranceAllMonths,
  sabExistingSavings,
  sabMonthlyIncomeOffset,
  sabReturnRate,
  sabStartInYears,
  partTimeMonthlyNet,
  ptTargetPct,
  ptNetLossPct,
  ptStartAge,
  ptDurationYears,
  ptFundingSplitMode,
  ptCustomHoursWeek,
  onChangeAuszeit,
  rentVsBuy,
}) => {
  const baseYear = new Date().getFullYear();
  const horizonYears = clamp(Math.max(1, targetAge - age), 1, 60);
  const safeGrossAssets = grossAssets ?? startCapital;
  const safeTotalReturn = Math.max(0.1, weightedPlanReturn);
  const safeInvestedReturn = Math.max(0.1, investedReturn ?? weightedPlanReturn);

  // Lokale Fallbacks falls optionale Props noch nicht gesetzt sind
  const [localShowReal, setLocalShowReal] = useState<boolean>(adjustInflation);
  const [localDynPct, setLocalDynPct] = useState<number>(0);
  const showReal = lifeShowRealValue ?? localShowReal;
  const setShowReal = onChangeLifeShowRealValue ?? setLocalShowReal;
  const dynPct = lifeSavingsDynamicPct ?? localDynPct;
  const setDynPct = onChangeLifeSavingsDynamicPct ?? setLocalDynPct;

  const [useInvestedReturn, setUseInvestedReturn] = useState<boolean>(false);
  const activeReturnPct = useInvestedReturn ? safeInvestedReturn : safeTotalReturn;

  // Formular für neues Ereignis
  const [showAllTemplates, setShowAllTemplates] = useState<boolean>(false);
  const [showCustomEventFormMobile, setShowCustomEventFormMobile] = useState<boolean>(false);
  const [showAssumptionsMobile, setShowAssumptionsMobile] = useState<boolean>(false);
  const [showChartGuideMobile, setShowChartGuideMobile] = useState<boolean>(false);
  const [showFazitDetailsMobile, setShowFazitDetailsMobile] = useState<boolean>(false);
  const [showRankingMobile, setShowRankingMobile] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newType, setNewType] = useState<LifeEventType>('lumpSum');
  const [newDirection, setNewDirection] = useState<'minus' | 'plus'>('minus');
  const [newStartAge, setNewStartAge] = useState<number>(age + 4);
  useEffect(() => {
    setNewStartAge((prev) =>
      prev < age ? clamp(age + 2, age, Math.max(age, targetAge)) : prev
    );
  }, [age, targetAge]);
  const [newStartMonth, setNewStartMonth] = useState<number>(0);
  const [newAmountAbs, setNewAmountAbs] = useState<number>(15000);
  const [newIsPermanent, setNewIsPermanent] = useState<boolean>(true);
  const [newDuration, setNewDuration] = useState<number>(12);
  const [newNote, setNewNote] = useState<string>('');

  // Inline-Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    type: LifeEventType;
    direction: 'minus' | 'plus';
    startAge: number;
    startMonth: number;
    amountAbs: number;
    isPermanent: boolean;
    durationMonths: number;
    note: string;
  } | null>(null);

  const [hoveredLifeYear, setHoveredLifeYear] = useState<number | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<ChartViewMode>('wealth');
  const [localZoom, setLocalZoom] = useState<'10y' | 'full'>('full');
  const [localGoals, setLocalGoals] = useState<LifeGoal[]>(DEFAULT_LIFE_GOALS);
  const [scenarioBackup, setScenarioBackup] = useState<LifeEvent[] | null>(null);
  const [activeScenarioId, setActiveScenarioId] = useState<'current' | 'parttime40' | 'family'>('current');
  const effGoals = lifeGoals ?? localGoals;
  const setEffGoals = onChangeLifeGoals ?? setLocalGoals;
  const chartZoom = lifeChartZoom ?? localZoom;
  const setChartZoom = onChangeLifeChartZoom ?? setLocalZoom;

  const zoomYears = chartZoom === '10y' ? Math.min(10, horizonYears) : horizonYears;
  const zoomMonths = zoomYears * 12;

  const jumpToZone = (zoneId: string) => {
    scrollToZoneWithOffset(zoneId);
  };

  // Streng chronologisch sortierte Events
  const sortedEvents = useMemo(
    () => sortEventsChronologically(lifeEvents, age),
    [lifeEvents, age]
  );

  // --- 1. Lebensereignisse Haupt-Simulation ---
  const lifeSim = useMemo(() => {
    const activeEvents = sortedEvents.filter((e) => e.enabled);
    const totalMonths = horizonYears * 12;
    const sim = simulateLifePath({
      age,
      horizonYears,
      startCapital,
      monthlySavings,
      targetCapital,
      activeReturnPct,
      showReal,
      dynPct,
      events: activeEvents,
    });

    const maxVal = niceScaleMax(
      Math.max(1000, ...sim.pts.map((p) => Math.max(p.base, p.withEvents)))
    );

    const diffMin = Math.min(0, ...sim.pts.map((p) => p.diff));
    const diffMax = Math.max(0, ...sim.pts.map((p) => p.diff));
    const diffScale = buildNiceSignedDiffTicks(diffMin, diffMax);

    const savMaxRaw = Math.max(
      100,
      ...sim.monthlySavingsSeries.map((s) => Math.max(s.base, s.withEvents))
    );
    const savMax = Math.ceil((savMaxRaw * 1.15) / 100) * 100;

    // Gezoomte Daten für "Nächste 10 J." vs. "Gesamt"
    const zoomPts = sim.pts.filter((p) => p.year <= zoomYears);
    const zoomMaxVal = niceScaleMax(
      Math.max(1000, ...zoomPts.map((p) => Math.max(p.base, p.withEvents)))
    );
    const zDiffMin = Math.min(0, ...zoomPts.map((p) => p.diff));
    const zDiffMax = Math.max(0, ...zoomPts.map((p) => p.diff));
    const zoomDiffScale = buildNiceSignedDiffTicks(zDiffMin, zDiffMax);
    const zoomSavingsSeries = sim.monthlySavingsSeries.filter((s) => s.month <= zoomMonths);
    const zSavRaw = Math.max(
      100,
      ...zoomSavingsSeries.map((s) => Math.max(s.base, s.withEvents))
    );
    const zoomSavMax = Math.ceil((zSavRaw * 1.15) / 100) * 100;

    const stepTick = zoomYears <= 12 ? 2 : zoomYears <= 20 ? 4 : 5;
    const zoomTicks: number[] = [];
    for (let y = 0; y < zoomYears; y += stepTick) zoomTicks.push(y);
    if (zoomTicks.length === 0 || zoomYears - zoomTicks[zoomTicks.length - 1] >= Math.max(2, stepTick * 0.45)) {
      zoomTicks.push(zoomYears);
    } else {
      zoomTicks[zoomTicks.length - 1] = zoomYears;
    }

    const markers = activeEvents
      .map((ev) => {
        const mOff = clamp(eventStartMonthOffset(ev, age), 0, totalMonths);
        const yVal = sim.monthlyEventBalances[mOff] ?? sim.last.withEvents;
        const diffVal = sim.pts[Math.round(mOff / 12)]?.diff ?? sim.last.diff;
        return {
          ev,
          mOff,
          leftPct: (mOff / Math.max(1, zoomMonths)) * 100,
          inZoom: mOff <= zoomMonths,
          bottomPct: clamp((yVal / zoomMaxVal) * 100, 0, 100),
          diffVal,
          valueAtEvent: yVal,
        };
      });

    return {
      ...sim,
      maxVal,
      diffScale,
      savMax,
      zoomPts,
      zoomMaxVal,
      zoomDiffScale,
      zoomSavingsSeries,
      zoomSavMax,
      zoomTicks,
      activeEvents,
      markers,
    };
  }, [
    age,
    horizonYears,
    zoomYears,
    zoomMonths,
    startCapital,
    monthlySavings,
    targetCapital,
    activeReturnPct,
    showReal,
    dynPct,
    sortedEvents,
  ]);

  // --- 2. Isolierte Einzel-Wirkung pro Event (inkl. Zinseszins bis targetAge) ---
  const eventImpacts = useMemo(() => {
    const map: Record<string, { deltaEnd: number; deltaMonths: number | null }> = {};
    for (const ev of sortedEvents) {
      const solo = simulateLifePath({
        age,
        horizonYears,
        startCapital,
        monthlySavings,
        targetCapital,
        activeReturnPct,
        showReal,
        dynPct,
        events: [{ ...ev, enabled: true }],
      });
      map[ev.id] = { deltaEnd: solo.deltaEnd, deltaMonths: solo.deltaMonths };
    }
    return map;
  }, [
    sortedEvents,
    age,
    horizonYears,
    startCapital,
    monthlySavings,
    targetCapital,
    activeReturnPct,
    showReal,
    dynPct,
  ]);

  const rankedImpacts = useMemo(() => {
    return sortedEvents
      .map((ev) => ({
        ev,
        deltaEnd: eventImpacts[ev.id]?.deltaEnd ?? 0,
        deltaMonths: eventImpacts[ev.id]?.deltaMonths ?? null,
      }))
      .sort((a, b) => Math.abs(b.deltaEnd) - Math.abs(a.deltaEnd));
  }, [sortedEvents, eventImpacts]);

  const maxAbsImpact = useMemo(
    () => Math.max(1000, ...rankedImpacts.map((r) => Math.abs(r.deltaEnd))),
    [rankedImpacts]
  );

  // --- 3. Live-Effekt-Vorschau im "Eigenes Ereignis"-Formular ---
  const draftPreview = useMemo(() => {
    if (newType !== 'pause' && newAmountAbs <= 0) return null;
    const signedAmt =
      newType === 'pause'
        ? 0
        : newDirection === 'minus'
          ? -Math.abs(Math.round(newAmountAbs))
          : Math.abs(Math.round(newAmountAbs));
    const draftEv: LifeEvent = {
      id: 'draft-preview',
      title: newTitle.trim() || 'Vorschau',
      type: newType,
      startAge: clamp(Math.round(newStartAge), age, age + horizonYears),
      startMonth: clamp(newStartMonth, 0, 11),
      durationMonths:
        newType === 'pause'
          ? clamp(Math.round(newDuration), 1, 60)
          : newType === 'savingsDelta'
            ? newIsPermanent
              ? 0
              : clamp(Math.round(newDuration), 1, 360)
            : 1,
      amount: signedAmt,
      enabled: true,
    };
    return simulateLifePath({
      age,
      horizonYears,
      startCapital,
      monthlySavings,
      targetCapital,
      activeReturnPct,
      showReal,
      dynPct,
      events: [draftEv],
    });
  }, [
    newType,
    newDirection,
    newAmountAbs,
    newTitle,
    newStartAge,
    newStartMonth,
    newIsPermanent,
    newDuration,
    age,
    horizonYears,
    startCapital,
    monthlySavings,
    targetCapital,
    activeReturnPct,
    showReal,
    dynPct,
  ]);

  const activeLifePoint =
    (hoveredLifeYear !== null
      ? lifeSim.pts.find((p) => p.year === hoveredLifeYear)
      : undefined) ?? lifeSim.last;

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const signedAmt =
      newType === 'pause'
        ? 0
        : newDirection === 'minus'
          ? -Math.abs(Math.round(newAmountAbs))
          : Math.abs(Math.round(newAmountAbs));
    const ev: LifeEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      type: newType,
      startAge: clamp(Math.round(newStartAge), age, age + horizonYears),
      startMonth: clamp(newStartMonth, 0, 11),
      durationMonths:
        newType === 'pause'
          ? clamp(Math.round(newDuration), 1, 60)
          : newType === 'savingsDelta'
            ? newIsPermanent
              ? 0
              : clamp(Math.round(newDuration), 1, 360)
            : 1,
      amount: signedAmt,
      enabled: true,
      note: newNote.trim() || undefined,
    };
    onChangeLifeEvents([...lifeEvents, ev]);
    setNewTitle('');
    setNewNote('');
  };

  const handleAddTemplate = (tpl: (typeof QUICK_EVENT_TEMPLATES)[number]) => {
    const ev: LifeEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: tpl.title,
      type: tpl.type,
      startAge: clamp(age + tpl.ageOffset, age, age + horizonYears),
      startMonth: 0,
      durationMonths: tpl.durationMonths,
      amount: tpl.amount,
      enabled: true,
      category: tpl.category,
      note: tpl.note,
    };
    onChangeLifeEvents([...lifeEvents, ev]);
  };

  const handleStartEdit = (ev: LifeEvent) => {
    setEditingId(ev.id);
    setHighlightedEventId(ev.id);
    setEditDraft({
      title: ev.title,
      type: ev.type,
      direction: ev.amount < 0 ? 'minus' : 'plus',
      startAge: ev.startAge,
      startMonth: ev.startMonth ?? 0,
      amountAbs: Math.abs(ev.amount),
      isPermanent: ev.type === 'savingsDelta' && (!ev.durationMonths || ev.durationMonths <= 0),
      durationMonths: ev.durationMonths && ev.durationMonths > 0 ? ev.durationMonths : 12,
      note: ev.note ?? '',
    });
  };

  const handleSaveEdit = () => {
    if (!editingId || !editDraft || !editDraft.title.trim()) return;
    const signedAmt =
      editDraft.type === 'pause'
        ? 0
        : editDraft.direction === 'minus'
          ? -Math.abs(Math.round(editDraft.amountAbs))
          : Math.abs(Math.round(editDraft.amountAbs));
    onChangeLifeEvents(
      lifeEvents.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: editDraft.title.trim(),
              type: editDraft.type,
              startAge: clamp(Math.round(editDraft.startAge), age, age + horizonYears),
              startMonth: clamp(editDraft.startMonth, 0, 11),
              durationMonths:
                editDraft.type === 'pause'
                  ? clamp(Math.round(editDraft.durationMonths), 1, 60)
                  : editDraft.type === 'savingsDelta'
                    ? editDraft.isPermanent
                      ? 0
                      : clamp(Math.round(editDraft.durationMonths), 1, 360)
                    : 1,
              amount: signedAmt,
              note: editDraft.note.trim() || undefined,
            }
          : item
      )
    );
    setEditingId(null);
    setEditDraft(null);
  };

  const handleFocusEvent = (ev: LifeEvent) => {
    handleStartEdit(ev);
    const el = document.getElementById(`life-ev-${ev.id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleUpsertEventInZone1 = (ev: LifeEvent) => {
    const exists = lifeEvents.some((item) => item.id === ev.id);
    const next = exists
      ? lifeEvents.map((item) => (item.id === ev.id ? ev : item))
      : [...lifeEvents, ev];
    onChangeLifeEvents(next);
    setHighlightedEventId(ev.id);
    window.requestAnimationFrame(() => {
      jumpToZone('lebensplan-zone-1');
    });
  };

  const handleJumpToExistingEvent = (eventId: string) => {
    setHighlightedEventId(eventId);
    window.requestAnimationFrame(() => {
      jumpToZone('lebensplan-zone-1');
      const el = document.getElementById(`life-ev-${eventId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const applyQuickScenario = (id: 'current' | 'parttime40' | 'family') => {
    if (id === 'current') {
      if (scenarioBackup) {
        onChangeLifeEvents(scenarioBackup);
        setScenarioBackup(null);
      }
      setActiveScenarioId('current');
      return;
    }
    if (!scenarioBackup) setScenarioBackup(lifeEvents);
    setActiveScenarioId(id);
    if (id === 'parttime40') {
      onChangeLifeEvents([
        {
          id: 'sc-salary',
          title: 'Gehaltssprung',
          type: 'savingsDelta',
          startAge: clamp(age + 4, age, targetAge),
          startMonth: 0,
          durationMonths: 0,
          amount: 250,
          enabled: true,
        },
        {
          id: 'sc-pt40',
          title: '4-Tage-Woche (80 %)',
          type: 'savingsDelta',
          startAge: clamp(Math.max(age + 2, 40), age, targetAge),
          startMonth: 0,
          durationMonths: 0,
          amount: -220,
          enabled: true,
          note: 'Schnell-Szenario: Steuerprogression berücksichtigt.',
        },
      ]);
      return;
    }
    onChangeLifeEvents([
      {
        id: 'sc-fam-parental',
        title: 'Kind / Elternzeit',
        type: 'savingsDelta',
        startAge: clamp(age + 4, age, targetAge),
        startMonth: 0,
        durationMonths: 14,
        amount: -400,
        enabled: true,
        note: 'Richtwert 2026: Kindergeld 259 €/Mt.',
      },
      {
        id: 'sc-fam-house',
        title: 'Eigenheim-Eigenkapital',
        type: 'lumpSum',
        startAge: clamp(age + 6, age, targetAge),
        startMonth: 0,
        durationMonths: 1,
        amount: -60000,
        enabled: true,
      },
      {
        id: 'sc-fam-salary',
        title: 'Gehaltssprung',
        type: 'savingsDelta',
        startAge: clamp(age + 5, age, targetAge),
        startMonth: 0,
        durationMonths: 0,
        amount: 350,
        enabled: true,
      },
    ]);
  };

  return (
    <MobileZoneProvider tabKey="lebensplan" zones={LEBENSPLAN_MOBILE_ZONES}>
    <div className="space-y-6">
      <MobileZoneJumpBar
        ariaLabel="Abschnitte im Bereich Lebensplan"
        zones={LEBENSPLAN_MOBILE_ZONES}
      />

      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          05 · Lebensplan – Lebensereignisse, Ziele &amp; Auszeit
        </h2>
      </div>

      {/* 3 kompakte KPI-Karten (SURFACE_DATA) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4 tabular-nums">
        <div className={`wb-card ${SURFACE_DATA} p-2.5 sm:p-5`}>
          <p className="wb-print-muted flex items-center gap-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#efe7dd]/65 leading-tight">
            <span className="sm:hidden">Basis (A.{targetAge})</span>
            <span className="hidden sm:inline">Endwert Basis-Plan (Alter {targetAge})</span>
            <InfoTooltip
              title="Basis-Plan"
              text="Dein Vermögenspfad ohne zusätzliche Lebensereignisse – gerechnet mit der aktuell gewählten Rendite-Basis und Sparraten-Dynamik."
            />
          </p>
          <p className="wb-print-ink mt-1 sm:mt-2 font-serif-elegant text-[16px] sm:text-2xl font-bold text-[#efe7dd] whitespace-nowrap">
            {formatEuro(lifeSim.baseEndRounded)}
          </p>
          <p className="wb-print-muted mt-0.5 sm:mt-1 text-[10px] sm:text-[11px] text-[#efe7dd]/60 leading-snug">
            in {horizonYears} J. · bei {formatPercent(activeReturnPct, 2, 2)} p.&nbsp;a.
            {showReal ? ' real' : ''}
            {dynPct > 0 ? ` · inkl. +${formatPercent(dynPct, 1, 0)} Spar-Dynamik` : ''}
          </p>
        </div>

        <div className={`wb-card ${SURFACE_DATA} p-2.5 sm:p-5`}>
          <p className="wb-print-muted text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#e0937a] leading-tight">
            <span className="sm:hidden">Mit Ereign. (A.{targetAge})</span>
            <span className="hidden sm:inline">Mit Ereignissen (Alter {targetAge})</span>
          </p>
          <p className="wb-print-accent mt-1 sm:mt-2 font-serif-elegant text-[16px] sm:text-2xl font-bold text-[#efe7dd] whitespace-nowrap">
            {formatEuro(lifeSim.eventsEndRounded)}
          </p>
          <p
            className={`mt-0.5 sm:mt-1 text-[10px] sm:text-[11px] font-medium leading-snug whitespace-nowrap ${
              lifeSim.deltaEnd >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
            }`}
          >
            {lifeSim.deltaEnd >= 0 ? '+' : ''}
            {formatEuro(lifeSim.deltaEnd)}
          </p>
        </div>

        <div className={`wb-card ${SURFACE_DATA} col-span-2 sm:col-span-1 flex items-center justify-between gap-2 sm:block p-2.5 sm:p-5`}>
          <div className="min-w-0">
            <p className="wb-print-muted text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-[#efe7dd]/65 leading-tight">
              Zielkapital-Effekt
            </p>
            <p className="wb-print-muted mt-0.5 sm:hidden text-[10px] text-[#efe7dd]/60 whitespace-nowrap">
              {formatAgeShort(age, lifeSim.baseHitMonth)} →{' '}
              {formatAgeShort(age, lifeSim.eventHitMonth)}
            </p>
          </div>
          <p
            className={`wb-print-ink sm:mt-2 font-serif-elegant text-[16px] sm:text-2xl font-bold whitespace-nowrap ${
              lifeSim.deltaMonths === null || lifeSim.deltaMonths === 0
                ? 'text-[#efe7dd]'
                : lifeSim.deltaMonths < 0
                  ? STATUS_POSITIVE.text
                  : STATUS_HINT.text
            }`}
          >
            {lifeSim.deltaMonths === null
              ? 'n. b.'
              : lifeSim.deltaMonths === 0
                ? 'Unverändert'
                : lifeSim.deltaMonths < 0
                  ? `${formatYearsMonths(lifeSim.deltaMonths)} früher`
                  : `${formatYearsMonths(lifeSim.deltaMonths)} später`}
          </p>
          <p className="wb-print-muted hidden sm:block mt-1 text-[11px] text-[#efe7dd]/60">
            {formatAgeShort(age, lifeSim.baseHitMonth)} →{' '}
            {formatAgeShort(age, lifeSim.eventHitMonth)}
          </p>
        </div>
      </div>

      {/* Neuer kompakter Lebensplan-Check (4 Live-Ampeln) */}
      <LebensplanCheckCard
        currentAge={age}
        lowestBalanceEuro={lifeSim.lowestBalanceEuro}
        lowestBalanceAge={lifeSim.lowestBalanceAge}
        emergencyTargetEuro={emergencyTargetEuro}
        deltaMonths={lifeSim.deltaMonths}
        savingsDynamicPct={dynPct}
        grossAssets={safeGrossAssets}
        rentVsBuy={rentVsBuy}
        onJumpToZone={jumpToZone}
        onOpenImmobilieTab={onOpenImmobilieTab}
      />

      <MobileZonePanel zoneId="lebensplan-zone-1" className="space-y-6">
      {/* ======================== ZONE 01 · LEBENSEREIGNISSE & FAZIT ======================== */}
      <ZoneDivider id="lebensplan-zone-1" label="01 · Lebensereignisse & Fazit" />

      {/* Ruhiger 1-Klick-Szenario-Umschalter */}
      <div className="wb-no-print rounded-xl border border-white/[0.07] bg-[#0e0c0c]/80 px-3 py-2.5 lg:px-3.5 lg:py-2 space-y-2 lg:space-y-0 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-2">
        <div className="flex flex-col gap-1.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/50">
            Entwurf testen
          </span>
          <div className="grid grid-cols-3 gap-1.5 lg:flex lg:flex-wrap lg:items-center lg:gap-2">
            {(
              [
                { id: 'current' as const, label: 'Mein aktueller Plan', mobileLabel: 'Aktuell' },
                { id: 'parttime40' as const, label: '4-Tage-Woche ab 40', mobileLabel: '4-Tage' },
                { id: 'family' as const, label: 'Familien- & Haus-Phase', mobileLabel: 'Familie' },
              ]
            ).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => applyQuickScenario(sc.id)}
                className={`min-h-[44px] lg:min-h-[34px] rounded-lg lg:rounded-full border px-2 lg:px-3 text-[11.5px] lg:text-[11px] font-medium transition cursor-pointer whitespace-nowrap text-center ${
                  activeScenarioId === sc.id
                    ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#f3c1ae]'
                    : 'border-white/10 bg-[#141312] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                }`}
              >
                <span className="lg:hidden">{sc.mobileLabel}</span>
                <span className="hidden lg:inline">{sc.label}</span>
              </button>
            ))}
          </div>
        </div>
        {scenarioBackup && (
          <button
            type="button"
            onClick={() => applyQuickScenario('current')}
            className="min-h-[36px] lg:min-h-0 text-[11px] font-semibold text-[#e0937a] underline underline-offset-2 hover:text-[#f3c1ae] cursor-pointer"
          >
            Eigene Events wiederherstellen
          </button>
        )}
      </div>

      <div className={`wb-card ${SURFACE_STAGE} p-3.5 sm:p-5 lg:p-6 space-y-3.5 lg:space-y-5`}>
        {/* Kopf & Rendite-Control */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-2.5 lg:gap-3 border-b border-white/[0.08] pb-3 lg:pb-3.5">
          <div>
            <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              Interaktive Lebensereignisse
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
              Teste Gehaltssprung, Sabbatical, Elternzeit oder Anschaffungen live gegen deinen Basis-Plan ({horizonYears} J.).
            </p>
          </div>
          <div className="hidden lg:block">
            <ReturnBasisSegmented
              useInvested={useInvestedReturn}
              totalReturn={safeTotalReturn}
              investedReturn={safeInvestedReturn}
              onChange={setUseInvestedReturn}
            />
          </div>
        </div>

        {/* Chart-Steuerung: Annahmen (auf < lg standardmäßig eingeklappt!) */}
        <div className="wb-no-print rounded-xl border border-white/[0.08] bg-[#0e0c0c]/90 overflow-hidden lg:overflow-visible lg:px-3.5 lg:py-2.5">
          <button
            type="button"
            aria-expanded={showAssumptionsMobile}
            onClick={() => setShowAssumptionsMobile((v) => !v)}
            className="lg:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11.5px] font-medium text-[#efe7dd]/85 hover:bg-white/[0.03] transition cursor-pointer tabular-nums"
          >
            <span className="min-w-0 truncate">
              <strong className="font-semibold text-[#efe7dd]">Annahmen</strong> · {formatPercent(activeReturnPct, 2, 2)} · {dynPct} % Dyn. · {showReal ? 'Real' : 'Nominal'}
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                showAssumptionsMobile ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className={`${showAssumptionsMobile ? 'block border-t border-white/[0.07] px-3 py-3 space-y-3' : 'hidden'} lg:block lg:border-0 lg:p-0 lg:space-y-2`}>
            {/* Mobil: Rechnen mit im Annahmen-Accordion */}
            <div className="lg:hidden">
              <ReturnBasisSegmented
                useInvested={useInvestedReturn}
                totalReturn={safeTotalReturn}
                investedReturn={safeInvestedReturn}
                onChange={setUseInvestedReturn}
              />
            </div>

            <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-3 border-t border-white/[0.07] pt-3 lg:border-0 lg:pt-0">
              <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-1.5 lg:gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                  <span>
                    Sparraten-Dynamik<span className="lg:hidden"> (p.&nbsp;a.)</span>
                  </span>
                  <InfoTooltip
                    title="Sparraten-Dynamik"
                    text="Simuliert, ob deine monatliche Sparrate jedes Jahr um 1–3 % mit Gehaltsentwicklung oder Inflation mitwächst."
                  />
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/[0.08] bg-[#141312] p-0.5 lg:border-0 lg:bg-transparent lg:p-0 lg:flex lg:flex-wrap lg:gap-2">
                  {[0, 1, 2, 3].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDynPct(p)}
                      className={`min-h-[42px] lg:min-h-[36px] rounded-md lg:rounded-full border px-2 lg:px-3 text-[11px] font-medium transition cursor-pointer tabular-nums whitespace-nowrap ${
                        dynPct === p
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#e0937a]'
                          : 'border-transparent lg:border-white/10 lg:bg-[#141312] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span className="lg:hidden">{p} %</span>
                      <span className="hidden lg:inline">{p} % p. a.</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobil: ruhige 1-Zeilen-Switch-Zeile */}
              <button
                type="button"
                role="switch"
                aria-checked={showReal}
                onClick={() => setShowReal(!showReal)}
                className="lg:hidden flex min-h-[44px] w-full items-center justify-between gap-3 border-t border-white/[0.07] pt-2.5 text-left text-xs font-medium text-[#efe7dd]/80 cursor-pointer"
              >
                <span>Kaufkraft (ca. 2 % Inflation)</span>
                <span
                  className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full border transition ${
                    showReal
                      ? 'border-[#e0937a] bg-[#e0937a]/25'
                      : 'border-white/15 bg-[#181818]'
                  }`}
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full transition-transform ${
                      showReal ? 'translate-x-5 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                    }`}
                  />
                </span>
              </button>

              {/* Desktop (lg+): unverändert */}
              <button
                type="button"
                onClick={() => setShowReal(!showReal)}
                aria-pressed={showReal}
                className={`hidden lg:inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                  showReal
                    ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#e0937a]'
                    : 'border-white/[0.12] bg-[#141312] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    showReal ? 'bg-[#e0937a]' : 'bg-[#efe7dd]/35'
                  }`}
                />
                <span>Kaufkraft (ca. 2 % Inflation)</span>
              </button>
            </div>
            {dynPct > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5 text-[10.5px] text-[#d8a47f]">
                <span>
                  Erhöht Basis- &amp; Event-Sparrate jährlich um {formatPercent(dynPct, 1, 0)}.
                </span>
                <button
                  type="button"
                  onClick={() => setDynPct(0)}
                  className="font-semibold underline underline-offset-2 hover:text-[#f3c1ae] transition cursor-pointer"
                >
                  Auf 0 %
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Großer lesbarer Lebenskapitel-Zeitstrahl */}
        <LifeChapterTimeline
          age={age}
          horizonYears={horizonYears}
          events={lifeEvents}
          highlightedEventId={highlightedEventId}
          baseHitMonth={lifeSim.baseHitMonth}
          eventHitMonth={lifeSim.eventHitMonth}
          onSelectEvent={handleFocusEvent}
        />

        {/* 3-Tab Chart-Umschalter + Zoom-Schalter (Nächste 10 J. | Gesamt) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="wb-no-print flex flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label="Chart-Ansicht"
                className="inline-flex rounded-xl border border-white/[0.09] bg-[#0e0c0c] p-1 text-[11px]"
              >
                {(
                  [
                    { id: 'wealth' as const, label: 'Vermögen' },
                    { id: 'diff' as const, label: 'Unterschied (€)' },
                    { id: 'savings' as const, label: 'Sparrate / Mt.' },
                  ]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={chartMode === tab.id}
                    onClick={() => setChartMode(tab.id)}
                    className={`min-h-[38px] rounded-lg px-3 font-medium transition cursor-pointer whitespace-nowrap ${
                      chartMode === tab.id
                        ? 'bg-[#e0937a]/[0.18] border border-[#e0937a]/50 text-[#f3c1ae]'
                        : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {horizonYears > 10 && (
                <div
                  role="group"
                  aria-label="Zeitraum-Zoom"
                  className="inline-flex rounded-xl border border-white/[0.09] bg-[#0e0c0c] p-1 text-[10.5px] tabular-nums"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setChartZoom('10y');
                      setHoveredLifeYear(null);
                    }}
                    className={`min-h-[38px] rounded-lg px-2.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      chartZoom === '10y'
                        ? 'bg-[#e0937a]/[0.18] border border-[#e0937a]/50 text-[#f3c1ae]'
                        : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Nächste 10 J.
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChartZoom('full');
                      setHoveredLifeYear(null);
                    }}
                    className={`min-h-[38px] rounded-lg px-2.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      chartZoom === 'full'
                        ? 'bg-[#e0937a]/[0.18] border border-[#e0937a]/50 text-[#f3c1ae]'
                        : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Gesamt ({horizonYears} J.)
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              {chartMode === 'wealth' && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                    <span className="h-0.5 w-4 bg-[#e0937a]" /> Mit Events
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
                    <span className="w-4 border-t border-dashed border-[#efe7dd]/60" /> Basis-Plan
                  </span>
                </>
              )}
              {chartMode === 'diff' && (
                <>
                  <span className={`inline-flex items-center gap-1.5 ${STATUS_POSITIVE.text}`}>
                    <span className="h-2 w-2 rounded-full bg-[#7ab093]" /> Vorsprung
                  </span>
                  <span className={`inline-flex items-center gap-1.5 ${STATUS_CAUTION.text}`}>
                    <span className="h-2 w-2 rounded-full bg-[#c96a61]" /> Rückstand
                  </span>
                </>
              )}
              {chartMode === 'savings' && (
                <>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                    <span className="h-0.5 w-4 bg-[#e0937a]" /> Sparrate mit Events
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/65">
                    <span className="w-4 border-t border-dashed border-[#efe7dd]/55" /> Basis-Sparrate
                  </span>
                </>
              )}
              <span className="text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                {lifeSim.activeEvents.length} aktiv
              </span>
            </div>
          </div>

          {/* CHART 1 · Vermögen */}
          {chartMode === 'wealth' && (
            <div className="flex items-stretch gap-2">
              <div className="flex w-12 sm:w-14 shrink-0 flex-col justify-between text-right text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums py-0.5">
                <span>{formatAxisEuro(lifeSim.zoomMaxVal)}</span>
                <span>{formatAxisEuro(lifeSim.zoomMaxVal * 0.5)}</span>
                <span>0 €</span>
              </div>
              <div
                className="relative flex-1 h-56 sm:h-64 min-w-0"
                onMouseLeave={() => setHoveredLifeYear(null)}
              >
                <svg
                  viewBox="0 0 600 210"
                  preserveAspectRatio="none"
                  className="block h-full w-full"
                  role="img"
                  aria-label="Vermögenskurve mit und ohne Lebensereignisse"
                >
                  <line x1={0} x2={600} y1={0} y2={0} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
                  <line x1={0} x2={600} y1={52.5} y2={52.5} stroke="rgba(255,255,255,0.035)" strokeWidth={1} />
                  <line x1={0} x2={600} y1={105} y2={105} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                  <line x1={0} x2={600} y1={157.5} y2={157.5} stroke="rgba(255,255,255,0.035)" strokeWidth={1} />
                  <line x1={0} x2={600} y1={210} y2={210} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />
                  {lifeSim.zoomTicks.map((yr) => {
                    const x = (yr / Math.max(1, zoomYears)) * 600;
                    return (
                      <line key={yr} x1={x} x2={x} y1={0} y2={210} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
                    );
                  })}

                  {targetCapital > 0 && targetCapital <= lifeSim.zoomMaxVal && (
                    <line
                      x1={0}
                      x2={600}
                      y1={210 - (targetCapital / lifeSim.zoomMaxVal) * 210}
                      y2={210 - (targetCapital / lifeSim.zoomMaxVal) * 210}
                      stroke="rgba(216,164,127,0.5)"
                      strokeWidth={1.1}
                      strokeDasharray="4 4"
                    />
                  )}

                  <path
                    d={lifeSim.zoomPts
                      .map((p, i) => {
                        const x = (p.year / Math.max(1, zoomYears)) * 600;
                        const y = 210 - clamp(p.base / lifeSim.zoomMaxVal, 0, 1) * 210;
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="rgba(239,231,221,0.58)"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={lifeSim.zoomPts
                      .map((p, i) => {
                        const x = (p.year / Math.max(1, zoomYears)) * 600;
                        const y = 210 - clamp(p.withEvents / lifeSim.zoomMaxVal, 0, 1) * 210;
                        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2.7}
                    vectorEffect="non-scaling-stroke"
                  />
                  {lifeSim.zoomPts.map((p) => {
                    const slot = 600 / Math.max(1, lifeSim.zoomPts.length - 1);
                    const cx = (p.year / Math.max(1, zoomYears)) * 600;
                    return (
                      <rect
                        key={p.year}
                        x={cx - slot / 2}
                        y={0}
                        width={slot}
                        height={210}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredLifeYear(p.year)}
                        onClick={() => setHoveredLifeYear(p.year)}
                      />
                    );
                  })}
                </svg>

                {targetCapital > 0 && targetCapital <= lifeSim.zoomMaxVal && (
                  <span
                    className="pointer-events-none absolute right-2 -mt-1 -translate-y-full rounded bg-[#0d0c0c]/90 px-1.5 py-0.5 text-[9.5px] font-medium text-[#d8a47f] tabular-nums whitespace-nowrap"
                    style={{ top: `${(1 - targetCapital / lifeSim.zoomMaxVal) * 100}%` }}
                  >
                    Ziel: {formatEuro(targetCapital)}
                  </span>
                )}

                {lifeSim.markers.filter((m) => m.inZoom).map((mk) => {
                  const isHl = highlightedEventId === mk.ev.id;
                  const dotColor =
                    mk.ev.type === 'pause'
                      ? 'bg-[#d8a47f]'
                      : mk.ev.amount >= 0
                        ? 'bg-[#7ab093]'
                        : 'bg-[#c96a61]';
                  return (
                    <div
                      key={mk.ev.id}
                      className="pointer-events-none absolute inset-y-0"
                      style={{ left: `${mk.leftPct}%` }}
                    >
                      <div
                        className={`absolute inset-y-0 w-px border-l border-dashed transition-opacity ${
                          isHl
                            ? 'border-[#f3c1ae]/85 opacity-100'
                            : 'border-[#e0937a]/35 opacity-50'
                        }`}
                      />
                      <button
                        type="button"
                        title={`${mk.ev.title} · Alter ${mk.ev.startAge} (${eventCalendarLabel(mk.ev, age)})`}
                        onMouseEnter={() => setHighlightedEventId(mk.ev.id)}
                        onMouseLeave={() => setHighlightedEventId(null)}
                        onClick={() => handleFocusEvent(mk.ev)}
                        className={`pointer-events-auto absolute h-3.5 w-3.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-[#121010] shadow transition-transform cursor-pointer ${dotColor} ${
                          isHl ? 'scale-125 ring-2 ring-[#f3c1ae]/80 z-10' : 'hover:scale-125'
                        }`}
                        style={{ bottom: `${mk.bottomPct}%` }}
                      />
                    </div>
                  );
                })}

                {hoveredLifeYear !== null && hoveredLifeYear <= zoomYears && (
                  <div
                    className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/55"
                    style={{ left: `${(hoveredLifeYear / Math.max(1, zoomYears)) * 100}%` }}
                  />
                )}
              </div>
            </div>
          )}

          {/* CHART 2 · Unterschied (€) — Mit Events − Basis */}
          {chartMode === 'diff' && (() => {
            const ds = lifeSim.zoomDiffScale;
            const span = Math.max(1, ds.max - ds.min);
            const zeroPct = clamp(((ds.max - 0) / span) * 100, 0, 100);
            const zeroY = (zeroPct / 100) * 210;
            const linePath = lifeSim.zoomPts
              .map((p, i) => {
                const x = (p.year / Math.max(1, zoomYears)) * 600;
                const y = (1 - (p.diff - ds.min) / span) * 210;
                return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
              })
              .join(' ');
            const areaPath = `${linePath} L 600 ${zeroY.toFixed(1)} L 0 ${zeroY.toFixed(1)} Z`;

            return (
              <div className="space-y-2">
                <div className="flex items-stretch gap-2">
                  <div className="flex w-14 sm:w-16 shrink-0 flex-col justify-between text-right text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums py-0.5">
                    {ds.ticks.map((t) => (
                      <span
                        key={t}
                        className={t === 0 ? 'font-semibold text-[#efe7dd]' : ''}
                      >
                        {t === 0 ? '0 €' : `${t > 0 ? '+' : ''}${formatAxisEuro(t)}`}
                      </span>
                    ))}
                  </div>
                  <div
                    className="relative flex-1 h-56 sm:h-64 min-w-0"
                    onMouseLeave={() => setHoveredLifeYear(null)}
                  >
                    <svg
                      viewBox="0 0 600 210"
                      preserveAspectRatio="none"
                      className="block h-full w-full"
                      role="img"
                      aria-label="Unterschied zwischen Lebensereignissen und Basis-Plan in Euro"
                    >
                      <defs>
                        <linearGradient id="lp-diff-grad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset={`${zeroPct}%`} stopColor="#7ab093" stopOpacity="0.32" />
                          <stop offset={`${zeroPct}%`} stopColor="#c96a61" stopOpacity="0.32" />
                        </linearGradient>
                        <linearGradient id="lp-diff-stroke" x1="0" y1="0" x2="0" y2="1">
                          <stop offset={`${zeroPct}%`} stopColor="#7ab093" />
                          <stop offset={`${zeroPct}%`} stopColor="#c96a61" />
                        </linearGradient>
                      </defs>

                      {ds.ticks.map((t) => {
                        const y = (1 - (t - ds.min) / span) * 210;
                        const isZero = t === 0;
                        return (
                          <line
                            key={t}
                            x1={0}
                            x2={600}
                            y1={y}
                            y2={y}
                            stroke={isZero ? 'rgba(239,231,221,0.38)' : 'rgba(255,255,255,0.06)'}
                            strokeWidth={isZero ? 1.3 : 1}
                            strokeDasharray={isZero ? '4 4' : undefined}
                          />
                        );
                      })}
                      {lifeSim.zoomTicks.map((yr) => {
                        const x = (yr / Math.max(1, zoomYears)) * 600;
                        return (
                          <line key={yr} x1={x} x2={x} y1={0} y2={210} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
                        );
                      })}

                      <path d={areaPath} fill="url(#lp-diff-grad)" />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="url(#lp-diff-stroke)"
                        strokeWidth={2.5}
                        vectorEffect="non-scaling-stroke"
                      />

                      {lifeSim.zoomPts.map((p) => {
                        const slot = 600 / Math.max(1, lifeSim.zoomPts.length - 1);
                        const cx = (p.year / Math.max(1, zoomYears)) * 600;
                        return (
                          <rect
                            key={p.year}
                            x={cx - slot / 2}
                            y={0}
                            width={slot}
                            height={210}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredLifeYear(p.year)}
                            onClick={() => setHoveredLifeYear(p.year)}
                          />
                        );
                      })}
                    </svg>

                    {lifeSim.markers.filter((m) => m.inZoom).map((mk) => (
                      <div
                        key={mk.ev.id}
                        className={`pointer-events-none absolute inset-y-0 border-l border-dashed ${
                          highlightedEventId === mk.ev.id
                            ? 'border-[#f3c1ae]/85'
                            : 'border-[#e0937a]/25'
                        }`}
                        style={{ left: `${mk.leftPct}%` }}
                      />
                    ))}

                    {lifeSim.crossoverMonth !== null && lifeSim.crossoverMonth <= zoomMonths && (
                      <div
                        className="pointer-events-none absolute -translate-x-1/2 flex flex-col items-center"
                        style={{
                          left: `${clamp((lifeSim.crossoverMonth / Math.max(1, zoomMonths)) * 100, 14, 86)}%`,
                          top: `${clamp(zeroPct - 14, 6, 80)}%`,
                        }}
                      >
                        <span className="rounded border border-[#7ab093]/55 bg-[#0e1511]/95 px-2 py-0.5 text-[9.5px] font-semibold text-[#b4d9c4] whitespace-nowrap tabular-nums">
                          Überholpunkt: {formatAgeWithMonths(age, lifeSim.crossoverMonth)}
                        </span>
                      </div>
                    )}

                    {hoveredLifeYear !== null && hoveredLifeYear <= zoomYears && (
                      <div
                        className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/55"
                        style={{ left: `${(hoveredLifeYear / Math.max(1, zoomYears)) * 100}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* CHART 3 · Sparrate / Mt. (echte Stufen-Kurve!) */}
          {chartMode === 'savings' && (() => {
            const totalM = Math.max(1, zoomMonths);
            const series = lifeSim.zoomSavingsSeries;
            const stepPath = (key: 'base' | 'withEvents') =>
              series
                .map((s, i) => {
                  const x = (s.month / totalM) * 600;
                  const y = 210 - clamp(s[key] / lifeSim.zoomSavMax, 0, 1) * 210;
                  if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
                  const prevY =
                    210 - clamp(series[i - 1][key] / lifeSim.zoomSavMax, 0, 1) * 210;
                  return `L ${x.toFixed(1)} ${prevY.toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`;
                })
                .join(' ');

            return (
              <div className="flex items-stretch gap-2">
                <div className="flex w-14 sm:w-16 shrink-0 flex-col justify-between text-right text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums py-0.5">
                  <span>{formatEuro(lifeSim.zoomSavMax)}</span>
                  <span>{formatEuro(lifeSim.zoomSavMax * 0.5)}</span>
                  <span>0 €</span>
                </div>
                <div
                  className="relative flex-1 h-56 sm:h-64 min-w-0"
                  onMouseLeave={() => setHoveredLifeYear(null)}
                >
                  <svg
                    viewBox="0 0 600 210"
                    preserveAspectRatio="none"
                    className="block h-full w-full"
                    role="img"
                    aria-label="Monatliche Sparrate über die Jahre"
                  >
                    <line x1={0} x2={600} y1={0} y2={0} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                    <line x1={0} x2={600} y1={105} y2={105} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                    <line x1={0} x2={600} y1={210} y2={210} stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
                    {lifeSim.zoomTicks.map((yr) => {
                      const x = (yr / Math.max(1, zoomYears)) * 600;
                      return (
                        <line key={yr} x1={x} x2={x} y1={0} y2={210} stroke="rgba(255,255,255,0.03)" strokeWidth={1} />
                      );
                    })}

                    <path
                      d={stepPath('base')}
                      fill="none"
                      stroke="rgba(239,231,221,0.55)"
                      strokeWidth={1.8}
                      strokeDasharray="5 4"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={stepPath('withEvents')}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth={2.5}
                      vectorEffect="non-scaling-stroke"
                    />

                    {lifeSim.zoomPts.map((p) => {
                      const slot = 600 / Math.max(1, lifeSim.zoomPts.length - 1);
                      const cx = (p.year / Math.max(1, zoomYears)) * 600;
                      return (
                        <rect
                          key={p.year}
                          x={cx - slot / 2}
                          y={0}
                          width={slot}
                          height={210}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredLifeYear(p.year)}
                          onClick={() => setHoveredLifeYear(p.year)}
                        />
                      );
                    })}
                  </svg>

                  {lifeSim.markers.filter((m) => m.inZoom).map((mk) => (
                    <div
                      key={mk.ev.id}
                      className={`pointer-events-none absolute inset-y-0 border-l border-dashed ${
                        highlightedEventId === mk.ev.id
                          ? 'border-[#f3c1ae]/85'
                          : 'border-[#e0937a]/25'
                      }`}
                      style={{ left: `${mk.leftPct}%` }}
                    />
                  ))}

                  {hoveredLifeYear !== null && hoveredLifeYear <= zoomYears && (
                    <div
                      className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/55"
                      style={{ left: `${(hoveredLifeYear / Math.max(1, zoomYears)) * 100}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })()}

          {/* Dichtere X-Achse (5–6 Ticks auf Desktop, 3–4 auf Mobile) */}
          <div className="relative h-5 ml-14 sm:ml-16 text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums">
            {lifeSim.zoomTicks.map((yr, idx) => {
              const pct = (yr / Math.max(1, zoomYears)) * 100;
              const alignCls =
                idx === 0
                  ? 'left-0 translate-x-0 text-left'
                  : idx === lifeSim.zoomTicks.length - 1
                    ? 'right-0 translate-x-0 text-right'
                    : '-translate-x-1/2 text-center';
              const showMobile =
                idx === 0 ||
                idx === lifeSim.zoomTicks.length - 1 ||
                idx === Math.floor(lifeSim.zoomTicks.length / 2);
              return (
                <span
                  key={yr}
                  className={`absolute top-0 whitespace-nowrap ${alignCls} ${
                    showMobile ? 'inline' : 'hidden sm:inline'
                  }`}
                  style={
                    idx > 0 && idx < lifeSim.zoomTicks.length - 1
                      ? { left: `${pct}%` }
                      : undefined
                  }
                >
                  Alter {age + yr}
                </span>
              );
            })}
          </div>

          {/* Chronologische Event-Badges unter der Achse */}
          {lifeSim.activeEvents.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pl-0 sm:pl-16">
              {lifeSim.activeEvents.map((ev) => {
                const isHl = highlightedEventId === ev.id;
                const dotColor =
                  ev.type === 'pause'
                    ? 'bg-[#d8a47f]'
                    : ev.amount >= 0
                      ? 'bg-[#7ab093]'
                      : 'bg-[#c96a61]';
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onMouseEnter={() => setHighlightedEventId(ev.id)}
                    onMouseLeave={() => setHighlightedEventId(null)}
                    onClick={() => handleFocusEvent(ev)}
                    className={`inline-flex min-h-[30px] max-w-full items-center gap-1.5 rounded-full border px-2 lg:px-2.5 py-0.5 text-[10.5px] font-medium tabular-nums transition cursor-pointer ${
                      isHl
                        ? 'border-[#e0937a]/70 bg-[#e0937a]/20 text-[#f3c1ae]'
                        : 'border-[#e0937a]/25 bg-[#e0937a]/[0.07] text-[#efe7dd]/85 hover:border-[#e0937a]/55'
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
                    <span className="lg:hidden truncate">
                      {ev.title} · A.{ev.startAge}
                    </span>
                    <span className="hidden lg:inline">
                      {ev.title} · Alter {ev.startAge} · {eventCalendarLabel(ev, age)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Hover-Detailzeile passend zum aktiven Chart-Modus */}
          <div className="wb-print-bg-soft min-h-[44px] flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0b0a0a] px-3.5 py-2 text-[11px] tabular-nums">
            <span className="font-semibold text-[#efe7dd] wb-print-ink">
              Alter {activeLifePoint.age} · {baseYear + activeLifePoint.year} (J{activeLifePoint.year})
            </span>
            {chartMode === 'savings' ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span className="text-[#efe7dd]/70">
                  Basis-Rate: <strong className="text-[#efe7dd]">{formatEuro(activeLifePoint.baseMonthly)}/Mt.</strong>
                </span>
                <span className="text-[#e0937a]">
                  Mit Events: <strong>{formatEuro(activeLifePoint.eventMonthly)}/Mt.</strong>
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span className="text-[#efe7dd]/70">
                  Basis: <strong className="text-[#efe7dd]">{formatEuro(activeLifePoint.base)}</strong>
                </span>
                <span className="text-[#e0937a]">
                  Mit Events: <strong>{formatEuro(activeLifePoint.withEvents)}</strong>
                </span>
                <span
                  className={
                    activeLifePoint.diff >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                  }
                >
                  Unterschied:{' '}
                  <strong>
                    {activeLifePoint.diff >= 0 ? '+' : ''}
                    {formatEuro(Math.round(activeLifePoint.diff))}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Dynamische Klartext-Erklärung DIREKT pro Chart (auf < lg eingeklappt!) */}
          {(() => {
            const active = lifeSim.activeEvents;
            const outflows = active.filter((e) => e.type === 'lumpSum' && e.amount < 0);
            const pauses = active.filter((e) => e.type === 'pause');
            const largestOut = outflows.sort((a, b) => a.amount - b.amount)[0];
            const firstPause = pauses[0];
            const minAgeLabel = formatAgeShort(age, lifeSim.minDiffMonth);
            const brakesAtLow = active
              .filter(
                (e) =>
                  (e.type === 'pause' || e.amount < 0) &&
                  eventStartMonthOffset(e, age) <= lifeSim.minDiffMonth
              )
              .map((e) => e.title);

            const content =
              chartMode === 'wealth' ? (
                <>
                  <strong className="hidden lg:inline text-[#efe7dd]">So liest du diesen Chart:</strong>{' '}
                  Die gestrichelte Linie zeigt dein Vermögen <strong>ohne</strong> Lebensereignisse.
                  {largestOut
                    ? ` Jeder frühe Knick (z. B. ${largestOut.title} bei Alter ${largestOut.startAge}) wirkt über ${horizonYears} Jahre zunächst klein — `
                    : ` Über ${horizonYears} Jahre glättet der Zinseszins frühe Sprünge — `}
                  nutze <strong className="text-[#f3c1ae]">„Nächste 10 J.“</strong>, um die echten Bewegungen groß zu sehen.
                </>
              ) : chartMode === 'diff' ? (
                <>
                  <strong className="hidden lg:inline text-[#efe7dd]">So liest du diesen Chart:</strong>{' '}
                  Die <strong>0 €-Linie</strong> bedeutet „exakt gleichauf mit dem Basis-Plan“.
                  {lifeSim.minDiffEuro < -500 && (
                    <>
                      {' '}Unter 0 € liegst du zurück (tiefster Punkt:{' '}
                      <strong className={STATUS_CAUTION.text}>{formatEuro(lifeSim.minDiffEuro)}</strong> bei Alter{' '}
                      <strong>{minAgeLabel}</strong>
                      {brakesAtLow.length > 0 ? ` durch ${brakesAtLow.join(', ')}` : ''}).
                    </>
                  )}{' '}
                  {lifeSim.crossoverMonth !== null ? (
                    <>
                      Ab <strong className={STATUS_POSITIVE.text}>{formatAgeWithMonths(age, lifeSim.crossoverMonth)}</strong> überholt dein Plan mit Ereignissen den Basis-Plan dauerhaft.
                    </>
                  ) : lifeSim.deltaEnd < 0 ? (
                    <>
                      Im gewählten Zeitraum bleibt der Plan um{' '}
                      <strong className={STATUS_CAUTION.text}>{formatEuro(Math.abs(lifeSim.deltaEnd))}</strong> hinter dem Basis-Plan.
                    </>
                  ) : (
                    <>Dein Plan liegt durchweg auf oder über dem Basis-Plan.</>
                  )}
                </>
              ) : (
                <>
                  <strong className="hidden lg:inline text-[#efe7dd]">So liest du diesen Chart:</strong>{' '}
                  Hier siehst du deine echte monatliche Einzahlung.
                  {firstPause && (
                    <>
                      {' '}Das Tal bis 0 € bei Alter <strong>{firstPause.startAge}</strong> ist deine Sparpause (<em>{firstPause.title}</em>).
                    </>
                  )}{' '}
                  Ohne Ereignisse zahlst du bis Alter {targetAge} insgesamt{' '}
                  <strong className="text-[#efe7dd]">{formatEuro(lifeSim.baseContribTotal)}</strong> ein — mit Ereignissen{' '}
                  <strong className="text-[#f3c1ae]">{formatEuro(lifeSim.eventContribTotal)}</strong> (inkl. {formatPercent(dynPct, 1, 0)} Spar-Dynamik).
                </>
              );

            return (
              <div className="rounded-lg border border-white/[0.07] bg-[#0e0c0c] overflow-hidden lg:overflow-visible">
                <button
                  type="button"
                  aria-expanded={showChartGuideMobile}
                  onClick={() => setShowChartGuideMobile((v) => !v)}
                  className="wb-no-print lg:hidden print:hidden flex min-h-[40px] w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[11px] font-medium text-[#efe7dd]/75 hover:bg-white/[0.03] transition cursor-pointer"
                >
                  <span>So liest du diesen Chart</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
                      showChartGuideMobile ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <p
                  className={`${
                    showChartGuideMobile ? 'block border-t border-white/[0.06]' : 'hidden'
                  } lg:block lg:border-0 print:block px-3.5 py-2.5 text-xs leading-relaxed text-[#efe7dd]/75 tabular-nums`}
                >
                  {content}
                </p>
              </div>
            );
          })()}
        </div>

        {/* Intelligenter Lebensplan-Fazit-Generator */}
        {(() => {
          const active = lifeSim.activeEvents;
          if (active.length === 0) return null;
          const posEvs = active.filter((e) => e.type !== 'pause' && e.amount > 0);
          const outEvs = active.filter((e) => e.type === 'lumpSum' && e.amount < 0);
          const pauseEvs = active.filter((e) => e.type === 'pause' || (e.type === 'savingsDelta' && e.amount < 0));
          const sumList = (list: LifeEvent[]) =>
            list.reduce((s, ev) => s + (eventImpacts[ev.id]?.deltaEnd ?? 0), 0);
          const posSum = sumList(posEvs);
          const outSum = sumList(outEvs);
          const pauseSum = sumList(pauseEvs);
          const brakeNames = [...outEvs, ...pauseEvs].map((e) => e.title);
          const topLever = [...posEvs].sort(
            (a, b) => (eventImpacts[b.id]?.deltaEnd ?? 0) - (eventImpacts[a.id]?.deltaEnd ?? 0)
          )[0];
          const pillCount =
            (posEvs.length > 0 ? 1 : 0) +
            (outEvs.length > 0 ? 1 : 0) +
            (pauseEvs.length > 0 ? 1 : 0);

          return (
            <div className={`wb-print-bg-soft ${SURFACE_TOOL} border-[#e0937a]/35 border-t-2 border-t-[#e0937a]/70 p-3.5 sm:p-5 space-y-2.5 lg:space-y-3`}>
              <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  Dein Lebensplan-Fazit
                </p>
                <div
                  className={`grid gap-1.5 text-[10px] lg:text-[10.5px] tabular-nums lg:flex lg:flex-wrap ${
                    pillCount === 3 ? 'grid-cols-3' : pillCount === 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {posEvs.length > 0 && (
                    <span className={`rounded-lg lg:rounded-full border px-2 lg:px-2.5 py-1 lg:py-0.5 text-center font-semibold ${STATUS_POSITIVE.pill}`}>
                      <span className="lg:hidden block text-[9.5px] opacity-80 leading-tight">{posEvs.length} Hebel</span>
                      <span className="lg:hidden block whitespace-nowrap">+{formatEuro(posSum)}</span>
                      <span className="hidden lg:inline">{posEvs.length} Hebel: +{formatEuro(posSum)}</span>
                    </span>
                  )}
                  {outEvs.length > 0 && (
                    <span className={`rounded-lg lg:rounded-full border px-2 lg:px-2.5 py-1 lg:py-0.5 text-center font-semibold ${STATUS_CAUTION.pill}`}>
                      <span className="lg:hidden block text-[9.5px] opacity-80 leading-tight">{outEvs.length} Abfluss</span>
                      <span className="lg:hidden block whitespace-nowrap">{formatEuro(outSum)}</span>
                      <span className="hidden lg:inline">{outEvs.length} Abfluss: {formatEuro(outSum)}</span>
                    </span>
                  )}
                  {pauseEvs.length > 0 && (
                    <span className={`rounded-lg lg:rounded-full border px-2 lg:px-2.5 py-1 lg:py-0.5 text-center font-semibold ${STATUS_HINT.pill}`}>
                      <span className="lg:hidden block text-[9.5px] opacity-80 leading-tight">{pauseEvs.length} Pause/Red.</span>
                      <span className="lg:hidden block whitespace-nowrap">{formatEuro(pauseSum)}</span>
                      <span className="hidden lg:inline">{pauseEvs.length} Pause/Red.: {formatEuro(pauseSum)}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Mobil: kompakte Kurzfassung + Details-Toggle */}
              <div className="lg:hidden space-y-1.5 tabular-nums">
                {!showFazitDetailsMobile && (
                  <p className="text-[11.5px] leading-snug text-[#efe7dd]/85">
                    {lifeSim.minDiffEuro < -500 && (
                      <>
                        Tiefpunkt:{' '}
                        <strong className={STATUS_CAUTION.text}>{formatEuro(lifeSim.minDiffEuro)}</strong>{' '}
                        (A.{formatAgeShort(age, lifeSim.minDiffMonth).replace(' J.', '')}) ·{' '}
                      </>
                    )}
                    {lifeSim.crossoverMonth !== null && (
                      <>
                        Aufhol: <strong>{formatAgeShort(age, lifeSim.crossoverMonth)}</strong> ·{' '}
                      </>
                    )}
                    Ziel (A.{targetAge}):{' '}
                    <strong className={lifeSim.deltaEnd >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                      {lifeSim.deltaEnd >= 0 ? '+' : ''}{formatEuro(lifeSim.deltaEnd)}
                    </strong>
                  </p>
                )}
                <button
                  type="button"
                  aria-expanded={showFazitDetailsMobile}
                  onClick={() => setShowFazitDetailsMobile((v) => !v)}
                  className="wb-no-print inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#f3c1ae] transition cursor-pointer"
                >
                  <span>{showFazitDetailsMobile ? 'Weniger ▴' : 'Details ▾'}</span>
                </button>
              </div>

              <p className={`${showFazitDetailsMobile ? 'block' : 'hidden'} lg:block print:block text-xs leading-relaxed text-[#efe7dd]/85 tabular-nums`}>
                {brakeNames.length > 0 && lifeSim.minDiffEuro < -500 && (
                  <>
                    Deine <strong>Ausgaben und Pausen</strong> (<em>{brakeNames.join(', ')}</em>) bremsen deinen Plan zunächst aus (Tiefpunkt:{' '}
                    <strong className={STATUS_CAUTION.text}>{formatEuro(lifeSim.minDiffEuro)}</strong> bei Alter {formatAgeShort(age, lifeSim.minDiffMonth)}).{' '}
                  </>
                )}
                {topLever && (
                  <>
                    Durch <strong>{topLever.title}</strong> ({topLever.amount >= 0 ? '+' : ''}{formatEuro(topLever.amount)}
                    {topLever.type === 'savingsDelta' ? (topLever.durationMonths > 0 ? `/Mt. · ${topLever.durationMonths} Mt.` : '/Mt. dauerhaft') : ''}){' '}
                    {lifeSim.crossoverMonth !== null
                      ? <>holst du diesen Rückstand bis <strong>{formatAgeShort(age, lifeSim.crossoverMonth)}</strong> vollständig wieder auf und </>
                      : 'wirkst du aktiv dagegen und '}
                  </>
                )}
                landest am Zielalter {targetAge} ca.{' '}
                <strong className={lifeSim.deltaEnd >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                  {lifeSim.deltaEnd >= 0 ? '+' : ''}{formatEuro(lifeSim.deltaEnd)}
                </strong>{' '}
                {lifeSim.deltaEnd >= 0 ? 'über' : 'unter'} dem Basis-Plan
                {lifeSim.deltaMonths !== null && lifeSim.deltaMonths !== 0
                  ? ` (Ziel ca. ${formatYearsMonths(lifeSim.deltaMonths)} ${lifeSim.deltaMonths < 0 ? 'früher' : 'später'} erreicht).`
                  : '.'}
              </p>
            </div>
          );
        })()}

        {/* Chronologisch sortierte Liste mit Inline-Editing */}
        <div className="divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#141110]/70 overflow-hidden lg:divide-y-0 lg:border-0 lg:bg-transparent lg:rounded-none lg:overflow-visible lg:space-y-2">
          {sortedEvents.map((ev) => {
            const isHl = highlightedEventId === ev.id;
            const isEditing = editingId === ev.id && editDraft !== null;

            if (isEditing && editDraft) {
              return (
                <div
                  key={ev.id}
                  id={`life-ev-${ev.id}`}
                  className="wb-no-print rounded-xl border border-[#e0937a]/55 bg-[#171311] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    <input
                      type="text"
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      aria-label="Ereignistitel bearbeiten"
                      className="min-h-[42px] lg:col-span-2 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                    <QuietSelect
                      ariaLabel="Ereignis-Typ bearbeiten"
                      sheetTitle="Ereignis-Typ"
                      value={editDraft.type}
                      onChange={(val) =>
                        setEditDraft({ ...editDraft, type: val as LifeEventType })
                      }
                      options={[
                        { value: 'lumpSum', label: 'Einmal-Ereignis' },
                        { value: 'savingsDelta', label: 'Sparraten-Änderung' },
                        { value: 'pause', label: 'Sparpause' },
                      ]}
                      triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                    />
                    <input
                      type="number"
                      min={age}
                      max={age + horizonYears}
                      value={editDraft.startAge}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, startAge: Number(e.target.value) || age })
                      }
                      aria-label="Startalter bearbeiten"
                      className="min-h-[42px] rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                    <QuietSelect
                      ariaLabel="Start-Monat bearbeiten"
                      sheetTitle="Start-Monat"
                      value={String(editDraft.startMonth)}
                      onChange={(val) =>
                        setEditDraft({ ...editDraft, startMonth: Number(val) })
                      }
                      options={MONTH_NAMES_SHORT.map((m, idx) => ({
                        value: String(idx),
                        label: `${m} ${baseYear + Math.round(editDraft.startAge - age)}`,
                      }))}
                      triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                    />
                    {editDraft.type !== 'pause' ? (
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerDE(editDraft.amountAbs)}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/[^\d]/g, '');
                            setEditDraft({
                              ...editDraft,
                              amountAbs: digits === '' ? 0 : Number(digits),
                            });
                          }}
                          className="min-h-[42px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2.5 pr-6 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[10.5px] text-[#efe7dd]/55">
                          €
                        </span>
                      </div>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={editDraft.durationMonths}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            durationMonths: Number(e.target.value) || 12,
                          })
                        }
                        aria-label="Pausendauer in Monaten"
                        className="min-h-[42px] rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {editDraft.type !== 'pause' && (
                        <div className="inline-flex rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setEditDraft({ ...editDraft, direction: 'minus' })}
                            className={`min-h-[34px] rounded-md px-2.5 font-medium transition cursor-pointer ${
                              editDraft.direction === 'minus'
                                ? 'bg-[#c96a61]/20 text-[#c96a61]'
                                : 'text-[#efe7dd]/55'
                            }`}
                          >
                            Abfluss (−)
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditDraft({ ...editDraft, direction: 'plus' })}
                            className={`min-h-[34px] rounded-md px-2.5 font-medium transition cursor-pointer ${
                              editDraft.direction === 'plus'
                                ? 'bg-[#7ab093]/20 text-[#7ab093]'
                                : 'text-[#efe7dd]/55'
                            }`}
                          >
                            Zufluss (+)
                          </button>
                        </div>
                      )}
                      {editDraft.type === 'savingsDelta' && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <label className="inline-flex items-center gap-1.5 text-[#efe7dd]/75 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editDraft.isPermanent}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, isPermanent: e.target.checked })
                              }
                            />
                            <span>dauerhaft</span>
                          </label>
                          {!editDraft.isPermanent && (
                            <input
                              type="number"
                              min={1}
                              max={360}
                              value={editDraft.durationMonths}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  durationMonths: Number(e.target.value) || 12,
                                })
                              }
                              className="min-h-[34px] w-20 rounded-md border border-white/15 bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums"
                            />
                          )}
                          {!editDraft.isPermanent && <span className="text-[#efe7dd]/55">Mt.</span>}
                        </div>
                      )}
                      <input
                        type="text"
                        placeholder="Notiz (optional, z. B. Beförderung Teamleitung)"
                        value={editDraft.note}
                        onChange={(e) => setEditDraft({ ...editDraft, note: e.target.value })}
                        className="min-h-[34px] min-w-[210px] flex-1 rounded-md border border-white/[0.12] bg-[#0b0b0b] px-2.5 text-[11px] text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[#e0937a] px-3.5 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Speichern</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft(null);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs font-medium text-[#efe7dd]/70 hover:text-[#efe7dd] transition cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Abbrechen</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            const soloDelta = eventImpacts[ev.id]?.deltaEnd ?? 0;
            const isPos = soloDelta >= 0;
            const mobileMeta =
              ev.type === 'pause'
                ? `A.${ev.startAge} (${eventCalendarLabel(ev, age)}) · ${ev.durationMonths}\u00a0Mt. Pause`
                : ev.type === 'savingsDelta'
                  ? `A.${ev.startAge} (${eventCalendarLabel(ev, age)}) · ${ev.amount >= 0 ? '+' : '\u2212'}${formatIntegerDE(Math.abs(ev.amount))}\u00a0€/Mt.${ev.durationMonths > 0 ? ` (${ev.durationMonths}\u00a0Mt.)` : ' dauerh.'}`
                  : `A.${ev.startAge} (${eventCalendarLabel(ev, age)}) · ${ev.amount >= 0 ? '+' : '\u2212'}${formatEuro(Math.abs(ev.amount))}`;

            return (
              <div
                key={ev.id}
                id={`life-ev-${ev.id}`}
                onMouseEnter={() => setHighlightedEventId(ev.id)}
                onMouseLeave={() => setHighlightedEventId(null)}
                className={`wb-print-bg-soft transition ${
                  ev.enabled
                    ? isHl
                      ? 'bg-[#181412] lg:border-[#e0937a]/65'
                      : 'lg:border-[#e0937a]/25 lg:bg-[#141110]'
                    : 'bg-[#0b0b0b]/60 opacity-60 lg:opacity-65 lg:border-white/[0.08] lg:bg-[#0b0b0b]'
                } lg:flex lg:flex-row lg:items-center lg:justify-between lg:gap-3 lg:rounded-xl lg:border lg:p-3.5`}
              >
                {/* Mobil (< lg): streng 2 enge Zeilen */}
                <div className="lg:hidden px-3 py-2 space-y-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={ev.enabled}
                      aria-label={`${ev.title} ${ev.enabled ? 'deaktivieren' : 'aktivieren'}`}
                      onClick={() =>
                        onChangeLifeEvents(
                          lifeEvents.map((item) =>
                            item.id === ev.id ? { ...item, enabled: !item.enabled } : item
                          )
                        )
                      }
                      className="flex min-h-[36px] shrink-0 items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`relative inline-flex h-5 w-9 items-center rounded-full border transition ${
                          ev.enabled
                            ? 'border-[#e0937a] bg-[#e0937a]/25'
                            : 'border-white/15 bg-[#181818]'
                        }`}
                      >
                        <span
                          className={`h-3 w-3 rounded-full transition-transform ${
                            ev.enabled ? 'translate-x-4 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                          }`}
                        />
                      </span>
                    </button>
                    <p className="wb-print-ink min-w-0 flex-1 truncate text-xs font-semibold text-[#efe7dd]">
                      {ev.title}
                    </p>
                    <span
                      className={`shrink-0 text-xs font-semibold tabular-nums whitespace-nowrap ${
                        !ev.enabled
                          ? 'text-[#efe7dd]/45'
                          : isPos
                            ? STATUS_POSITIVE.text
                            : STATUS_CAUTION.text
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {formatEuro(soloDelta)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pl-0.5 min-w-0">
                    <p className="wb-print-muted min-w-0 flex-1 truncate text-[10.5px] text-[#efe7dd]/60 tabular-nums">
                      {mobileMeta}
                    </p>
                    <div className="wb-no-print flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`${ev.title} bearbeiten`}
                        onClick={() => handleStartEdit(ev)}
                        className="inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-lg text-[#efe7dd]/55 hover:text-[#e0937a] transition cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${ev.title} löschen`}
                        onClick={() =>
                          onChangeLifeEvents(lifeEvents.filter((item) => item.id !== ev.id))
                        }
                        className="inline-flex min-w-[36px] min-h-[36px] items-center justify-center rounded-lg text-[#efe7dd]/45 hover:text-[#c96a61] transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Desktop (lg+): unverändert */}
                <div className="hidden lg:flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ev.enabled}
                    aria-label={`${ev.title} ${ev.enabled ? 'deaktivieren' : 'aktivieren'}`}
                    onClick={() =>
                      onChangeLifeEvents(
                        lifeEvents.map((item) =>
                          item.id === ev.id ? { ...item, enabled: !item.enabled } : item
                        )
                      )
                    }
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`relative inline-flex h-5 w-10 items-center rounded-full border transition ${
                        ev.enabled
                          ? 'border-[#e0937a] bg-[#e0937a]/25'
                          : 'border-white/[0.12] bg-[#181818]'
                      }`}
                    >
                      <span
                        className={`h-3.5 w-3.5 rounded-full transition-transform ${
                          ev.enabled ? 'translate-x-5 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                        }`}
                      />
                    </span>
                  </button>
                  <div className="min-w-0">
                    <p className="wb-print-ink text-sm font-semibold text-[#efe7dd] truncate">
                      {ev.title}
                    </p>
                    <p className="wb-print-muted text-[11px] text-[#efe7dd]/65 tabular-nums">
                      {EVENT_TYPE_LABEL[ev.type]} · Alter {ev.startAge} ({eventCalendarLabel(ev, age)})
                      {ev.type === 'pause' && ` · ${ev.durationMonths} Mt. Pause`}
                      {ev.type === 'savingsDelta' &&
                        ` · ${ev.amount >= 0 ? '+' : ''}${formatEuro(ev.amount)}/Mt.${
                          ev.durationMonths > 0 ? ` (${ev.durationMonths} Mt.)` : ' (dauerhaft)'
                        }`}
                      {ev.type === 'lumpSum' &&
                        ` · ${ev.amount >= 0 ? '+' : ''}${formatEuro(ev.amount)}`}
                    </p>
                    {ev.note && (
                      <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/50">{ev.note}</p>
                    )}
                  </div>
                </div>

                <div className="hidden lg:flex items-center justify-end gap-2.5 shrink-0">
                  <div className="inline-flex items-center gap-1">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                        !ev.enabled
                          ? 'border-white/10 bg-white/[0.03] text-[#efe7dd]/45'
                          : isPos
                            ? STATUS_POSITIVE.pill
                            : STATUS_CAUTION.pill
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {formatEuro(soloDelta)}
                    </span>
                  </div>

                  <div className="wb-no-print flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`${ev.title} bearbeiten`}
                      onClick={() => handleStartEdit(ev)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0b0b0b] text-[#efe7dd]/60 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${ev.title} löschen`}
                      onClick={() =>
                        onChangeLifeEvents(lifeEvents.filter((item) => item.id !== ev.id))
                      }
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#c96a61]/50 hover:text-[#c96a61] transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Kompakte Auswirkungs-Rangliste (auf < lg standardmäßig eingeklappt!) */}
        {rankedImpacts.length > 0 && (() => {
          const activeIds = new Set(lifeSim.activeEvents.map((e) => e.id));
          const sumIsolated = rankedImpacts
            .filter((r) => activeIds.has(r.ev.id))
            .reduce((s, r) => s + r.deltaEnd, 0);
          const interactionGap = lifeSim.deltaEnd - sumIsolated;
          const hasGap = Math.abs(interactionGap) > 500;
          return (
          <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0d0c0c] overflow-hidden lg:overflow-visible lg:p-4 lg:space-y-2.5">
            <button
              type="button"
              aria-expanded={showRankingMobile}
              onClick={() => setShowRankingMobile((v) => !v)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[11.5px] font-semibold text-[#efe7dd] hover:bg-white/[0.03] transition cursor-pointer tabular-nums"
            >
              <span className="min-w-0 truncate">
                {hasGap
                  ? `Rangliste & Wechselwirkung (${interactionGap >= 0 ? '+' : ''}${formatEuro(interactionGap)})`
                  : `Rangliste bis Alter ${targetAge}`}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                  showRankingMobile ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={`${showRankingMobile ? 'block border-t border-white/[0.07] p-3.5' : 'hidden'} lg:block lg:border-0 lg:p-0 print:block space-y-2.5`}>
            <div className="hidden lg:flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                <span>Auswirkungs-Rangliste bis Alter {targetAge}</span>
                <InfoTooltip
                  title="Isolierte Einzel-Wirkung"
                  text={`Zeigt den isolierten Effekt dieses einen Ereignisses inkl. Zinseszins bis Alter ${targetAge}. Die Summe weicht bei Kombinationen leicht ab, weil Effekte ineinandergreifen.`}
                />
              </span>
              <span className="text-[10px] text-[#efe7dd]/45">
                Größter Hebel &amp; größter Bremser auf 1 Blick
              </span>
            </div>

            <div className="space-y-1.5">
              {rankedImpacts.map(({ ev, deltaEnd }) => {
                const pct = clamp((Math.abs(deltaEnd) / maxAbsImpact) * 100, 4, 100);
                const isPos = deltaEnd >= 0;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => handleFocusEvent(ev)}
                    className={`w-full rounded-lg border border-white/[0.05] bg-[#121010]/80 px-3 py-2 text-left transition hover:border-[#e0937a]/40 cursor-pointer ${
                      ev.enabled ? '' : 'opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                      <span className="truncate font-medium text-[#efe7dd]/85">
                        {ev.title}
                        {!ev.enabled ? ' (pausiert)' : ''}
                      </span>
                      <span
                        className={`font-semibold whitespace-nowrap ${
                          isPos ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                        }`}
                      >
                        {isPos ? '+' : ''}
                        {formatEuro(deltaEnd)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isPos ? 'bg-[#7ab093]' : 'bg-[#c96a61]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Transparente Wechselwirkungs-Erklärung unter der Rangliste */}
            <div className="border-t border-white/[0.06] pt-2.5 space-y-1 text-[11px] tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[#efe7dd]/70">
                <span>
                  Summe der Einzeleffekte:{' '}
                  <strong className="text-[#efe7dd]">
                    {sumIsolated >= 0 ? '+' : ''}{formatEuro(sumIsolated)}
                  </strong>
                  <span className="mx-2 text-white/20">·</span>
                  Kombiniert im Plan:{' '}
                  <strong className={lifeSim.deltaEnd >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                    {lifeSim.deltaEnd >= 0 ? '+' : ''}{formatEuro(lifeSim.deltaEnd)}
                  </strong>
                </span>
                {hasGap && (
                  <span className={`inline-flex items-center gap-1.5 font-semibold ${STATUS_HINT.text}`}>
                    <span>
                      Wechselwirkung: {interactionGap >= 0 ? '+' : ''}{formatEuro(interactionGap)}
                    </span>
                    <InfoTooltip
                      title="Warum weicht die Summe ab?"
                      text="Während einer Sparpause werden auch bereits laufende Gehaltssprünge vorübergehend mitpausiert — deshalb weicht die Kombination etwas von der bloßen Summe der Einzelwerte ab."
                    />
                  </span>
                )}
              </div>
              {hasGap && (
                <p className="text-[10.5px] text-[#efe7dd]/50">
                  Während einer Sparpause werden auch bereits laufende Gehaltssprünge vorübergehend mitpausiert — deshalb weicht die Kombination etwas von der bloßen Summe der Einzelwerte ab.
                </p>
              )}
            </div>
            </div>
          </div>
          );
        })()}

        {/* 10 kompakte 1-Klick-Vorlagen-Chips + Eigenes Ereignis hinzufügen */}
        <form
          onSubmit={handleAddEvent}
          className={`wb-no-print ${SURFACE_CONTROL} p-4 sm:p-5 space-y-4`}
        >
          <div className="space-y-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#efe7dd]/55">
              1-Klick-Vorlagen (Stand 2026)
            </p>
            <div className="flex flex-col divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#0d0c0c] sm:border-0 sm:bg-transparent sm:rounded-none sm:divide-y-0 sm:flex-row sm:flex-wrap sm:gap-2">
              {(showAllTemplates ? QUICK_EVENT_TEMPLATES : QUICK_EVENT_TEMPLATES.slice(0, 3)).map((tpl) => {
                const dotColor =
                  tpl.type === 'pause' || (tpl.type === 'savingsDelta' && tpl.amount < 0)
                    ? 'bg-[#d8a47f]'
                    : tpl.amount >= 0
                      ? 'bg-[#7ab093]'
                      : 'bg-[#c96a61]';
                const badgeText =
                  tpl.type === 'pause'
                    ? `${tpl.durationMonths}\u00a0Mt. Pause`
                    : tpl.type === 'savingsDelta'
                      ? `${tpl.amount >= 0 ? '+' : '\u2212'}${formatIntegerDE(Math.abs(tpl.amount))}\u00a0€/Mt.`
                      : `${tpl.amount >= 0 ? '+' : '\u2212'}${formatIntegerDE(Math.abs(tpl.amount))}\u00a0€`;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleAddTemplate(tpl)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs font-medium text-[#efe7dd]/85 hover:bg-[#e0937a]/[0.06] sm:inline-flex sm:w-auto sm:min-h-[38px] sm:justify-start sm:gap-2 sm:rounded-full sm:border sm:border-white/[0.12] sm:bg-[#0d0c0c] sm:px-3 sm:py-1.5 sm:text-[#efe7dd]/80 sm:hover:border-[#e0937a]/55 sm:hover:text-[#f3c1ae] transition cursor-pointer tabular-nums"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`} />
                      <span className="leading-snug sm:hidden">{tpl.title}</span>
                      <span className="hidden sm:inline">{tpl.label.replace(/ €/g, '\u00a0€').replace(/ Mt\./g, '\u00a0Mt.')}</span>
                    </span>
                    <span className="sm:hidden shrink-0 font-semibold text-[#efe7dd] whitespace-nowrap">
                      {badgeText}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={showAllTemplates}
                onClick={() => setShowAllTemplates((prev) => !prev)}
                className="inline-flex min-h-[44px] lg:min-h-[32px] items-center gap-1 rounded-full border border-white/[0.12] bg-[#141211] px-3 text-[11px] font-semibold text-[#e0937a] hover:border-[#e0937a]/50 transition cursor-pointer whitespace-nowrap"
              >
                <span>
                  {showAllTemplates
                    ? 'Weniger Vorlagen anzeigen ▴'
                    : `Alle ${QUICK_EVENT_TEMPLATES.length} Vorlagen anzeigen ▾`}
                </span>
              </button>
            </div>
            <p className={`${showAllTemplates ? 'block' : 'hidden lg:block'} text-[10.5px] leading-relaxed text-[#efe7dd]/50`}>
              Hinweis Kind / Elternzeit (Stand 2026): Kindergeld 259&nbsp;€/Mt.; Elterngeld-Einkommensgrenze 175.000&nbsp;€ zvE, Basiselterngeld max. 1.800&nbsp;€/Mt.
            </p>
          </div>

          <div className="border-t border-white/[0.07] pt-3.5 space-y-3">
            <button
              type="button"
              aria-expanded={showCustomEventFormMobile}
              onClick={() => setShowCustomEventFormMobile((v) => !v)}
              className="lg:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#141211] px-3.5 py-2 text-left text-[11.5px] font-semibold text-[#e0937a] cursor-pointer"
            >
              <span>+ Eigenes Ereignis anlegen</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${showCustomEventFormMobile ? 'rotate-180' : ''}`}
              />
            </button>
            <p className="hidden lg:block text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Eigenes Ereignis hinzufügen
            </p>
            <div className={`${showCustomEventFormMobile ? 'space-y-3' : 'hidden lg:block lg:space-y-3'}`}>
            <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
              <label className="block col-span-2 lg:col-span-4 min-w-0">
                <span className="block text-[10.5px] text-[#efe7dd]/65">Titel</span>
                <input
                  type="text"
                  placeholder="z. B. Auto, Erbe, Beförderung"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]"
                />
              </label>

              <div className="block col-span-2 lg:col-span-3 min-w-0">
                <span className="block text-[10.5px] text-[#efe7dd]/65 mb-1">Ereignis-Typ</span>
                <QuietSelect
                  ariaLabel="Ereignis-Typ"
                  sheetTitle="Ereignis-Typ"
                  value={newType}
                  onChange={(val) => setNewType(val as LifeEventType)}
                  options={[
                    { value: 'lumpSum', label: 'Einmal-Betrag (€)' },
                    { value: 'savingsDelta', label: 'Sparraten-Änderung (€/Mt.)' },
                    { value: 'pause', label: 'Sparpause (Monate)' },
                  ]}
                  triggerClassName="bg-[#0b0b0b] text-xs"
                />
              </div>

              <label className="block col-span-1 lg:col-span-2 min-w-0">
                <span className="block text-[10.5px] text-[#efe7dd]/65">Start-Alter</span>
                <input
                  type="number"
                  min={age}
                  max={age + horizonYears}
                  value={newStartAge}
                  onChange={(e) => setNewStartAge(Number(e.target.value) || age)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              <div className="block col-span-1 lg:col-span-3 min-w-0">
                <span className="block text-[10.5px] text-[#efe7dd]/65 mb-1">Start-Monat / Jahr</span>
                <QuietSelect
                  ariaLabel="Start-Monat / Jahr"
                  sheetTitle="Start-Monat / Jahr"
                  value={String(newStartMonth)}
                  onChange={(val) => setNewStartMonth(Number(val))}
                  options={MONTH_NAMES_SHORT.map((m, idx) => ({
                    value: String(idx),
                    label: `${m} ${baseYear + Math.round(newStartAge - age)}`,
                  }))}
                  triggerClassName="bg-[#0b0b0b] text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-end gap-2.5">
                {newType !== 'pause' ? (
                  <>
                    <div className="space-y-1">
                      <span className="block text-[10.5px] text-[#efe7dd]/65">Richtung</span>
                      <div className="inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setNewDirection('minus')}
                          className={`min-h-[44px] lg:min-h-[40px] rounded-lg px-3 font-medium transition cursor-pointer ${
                            newDirection === 'minus'
                              ? 'bg-[#c96a61]/20 text-[#c96a61]'
                              : 'text-[#efe7dd]/60'
                          }`}
                        >
                          Abfluss (−)
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewDirection('plus')}
                          className={`min-h-[44px] lg:min-h-[40px] rounded-lg px-3 font-medium transition cursor-pointer ${
                            newDirection === 'plus'
                              ? 'bg-[#7ab093]/20 text-[#7ab093]'
                              : 'text-[#efe7dd]/60'
                          }`}
                        >
                          Zufluss (+)
                        </button>
                      </div>
                    </div>

                    <label className="block w-36">
                      <span className="block text-[10.5px] text-[#efe7dd]/65">
                        Betrag ({newType === 'lumpSum' ? '€ einmalig' : '€/Mt.'})
                      </span>
                      <div className="relative mt-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerDE(newAmountAbs)}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/[^\d]/g, '');
                            setNewAmountAbs(digits === '' ? 0 : Number(digits));
                          }}
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-[#efe7dd]/55">
                          €
                        </span>
                      </div>
                    </label>
                  </>
                ) : (
                  <label className="block w-36">
                    <span className="block text-[10.5px] text-[#efe7dd]/65">
                      Dauer (Monate)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={newDuration}
                      onChange={(e) => setNewDuration(Number(e.target.value) || 12)}
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                )}

                {newType === 'savingsDelta' && (
                  <div className="flex items-center gap-2 min-h-[44px] text-xs">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={newIsPermanent}
                      onClick={() => setNewIsPermanent((v) => !v)}
                      className="inline-flex min-h-[44px] items-center gap-2 text-[#efe7dd]/80 cursor-pointer"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                          newIsPermanent
                            ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                            : 'border-[#e0937a]/40 bg-[#0b0b0b]'
                        }`}
                      >
                        {newIsPermanent && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                      <span>dauerhaft</span>
                    </button>
                    {!newIsPermanent && (
                      <>
                        <input
                          type="number"
                          min={1}
                          max={360}
                          value={newDuration}
                          onChange={(e) => setNewDuration(Number(e.target.value) || 12)}
                          className="min-h-[44px] lg:min-h-[40px] w-20 rounded-lg border border-white/15 bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums"
                        />
                        <span className="text-[11px] text-[#efe7dd]/55">Mt.</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 w-full sm:w-auto ml-auto">
                {draftPreview && (
                  <span className="text-[11px] tabular-nums text-[#efe7dd]/70">
                    Vorschau bis Alter {targetAge}:{' '}
                    <strong
                      className={
                        draftPreview.deltaEnd >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                      }
                    >
                      ca. {draftPreview.deltaEnd >= 0 ? '+' : ''}
                      {formatEuro(draftPreview.deltaEnd)}
                    </strong>
                    {draftPreview.deltaMonths !== null && draftPreview.deltaMonths !== 0 && (
                      <>
                        {' · Ziel ca. '}
                        <strong>
                          {formatYearsMonths(draftPreview.deltaMonths)}{' '}
                          {draftPreview.deltaMonths < 0 ? 'früher' : 'später'}
                        </strong>
                      </>
                    )}
                  </span>
                )}

                {!newTitle.trim() && (
                  <span className="text-[11px] text-[#efe7dd]/45 whitespace-nowrap">
                    Titel eingeben
                  </span>
                )}

                <button
                  type="submit"
                  disabled={!newTitle.trim()}
                  title={
                    !newTitle.trim()
                      ? 'Bitte zuerst oben eine Bezeichnung für das Lebensereignis eingeben'
                      : 'Lebensereignis in deine Zeitachse aufnehmen'
                  }
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-5 text-xs font-bold transition whitespace-nowrap ${
                    newTitle.trim()
                      ? 'border-[#e0937a]/40 bg-[#e0937a]/15 text-[#f3c1ae] hover:bg-[#e0937a]/25 cursor-pointer'
                      : 'border-white/10 bg-white/[0.04] text-[#efe7dd]/35 cursor-not-allowed'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                  <span>Hinzufügen</span>
                </button>
              </div>
            </div>
            </div>
          </div>
        </form>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="lebensplan-zone-2" className="space-y-6">
      {/* ======================== ZONE 02 · SPARZIELE & TÖPFE ======================== */}
      <ZoneDivider id="lebensplan-zone-2" label="02 · Sparziele & Töpfe" />

      <MobileCollapsibleSection
        eyebrow="02 · SPARZIELE & TÖPFE"
        title="Konkrete Sparziele & Fristen-Töpfe"
        summary={`${effGoals.filter((g) => g.enabled).length} aktive Ziele · Kurz- bis Langfrist`}
      >
        <LifeGoalsCard
          age={age}
          targetAge={targetAge}
          monthlyNet={monthlyNet}
          monthlyFixed={monthlyFixed}
          monthlySavings={monthlySavings}
          lifeEvents={lifeEvents}
          lifeGoals={effGoals}
          onChangeLifeGoals={setEffGoals}
          goalFundingMode={goalFundingMode}
          onChangeGoalFundingMode={onChangeGoalFundingMode}
          goalSortBy={goalSortBy}
          onChangeGoalSortBy={onChangeGoalSortBy}
          goalLinkedEventIds={goalLinkedEventIds}
          onChangeGoalLinkedEventIds={onChangeGoalLinkedEventIds}
          onUpsertEventInZone1={handleUpsertEventInZone1}
          onJumpToEventInZone1={handleJumpToExistingEvent}
        />
      </MobileCollapsibleSection>
      </MobileZonePanel>

      <MobileZonePanel zoneId="lebensplan-zone-3" className="space-y-6">
      <MobileCollapsibleSection
        id="lebensplan-zone-3"
        eyebrow="03 · AUSZEIT & TEILZEIT"
        title="Auszeit-, Sabbatical- & Teilzeit-Rechner"
        summary={`${sabbaticalMonths} Mt. Auszeit · Teilzeit ${ptTargetPct} % testen`}
      >
        <SabbaticalCard
          age={age}
          targetAge={targetAge}
          startCapital={startCapital}
          monthlyNet={monthlyNet}
          monthlyFixed={monthlyFixed}
          monthlySavings={monthlySavings}
          emergencyTargetEuro={emergencyTargetEuro}
          currentNotgroschenEuro={currentNotgroschenEuro}
          investedReturn={safeInvestedReturn}
          sabbaticalMonthlyNeed={sabbaticalMonthlyNeed}
          sabbaticalMonths={sabbaticalMonths}
          sabbaticalBufferPct={sabbaticalBufferPct}
          sabLivingMonthly={sabLivingMonthly}
          sabOneTimeTravel={sabOneTimeTravel}
          sabInsuranceMode={sabInsuranceMode}
          sabInsuranceMonthly={sabInsuranceMonthly}
          sabInsuranceAllMonths={sabInsuranceAllMonths}
          sabExistingSavings={sabExistingSavings}
          sabMonthlyIncomeOffset={sabMonthlyIncomeOffset}
          sabReturnRate={sabReturnRate}
          sabStartInYears={sabStartInYears}
          partTimeMonthlyNet={partTimeMonthlyNet}
          ptTargetPct={ptTargetPct}
          ptNetLossPct={ptNetLossPct}
          ptStartAge={ptStartAge}
          ptDurationYears={ptDurationYears}
          ptFundingSplitMode={ptFundingSplitMode}
          ptCustomHoursWeek={ptCustomHoursWeek}
          onChangeAuszeit={onChangeAuszeit ?? (() => {})}
          onUpsertEventInZone1={handleUpsertEventInZone1}
          onAddGoalFromSabbatical={(goal) => setEffGoals([...effGoals, goal])}
        />
      </MobileCollapsibleSection>
      </MobileZonePanel>

      {/* Ruhige Brücke zum eigenen Tab 06 · Immobilie */}
      {/* Mobil (< lg): schlanke 1-Zeilen-Link-Leiste */}
      {onOpenImmobilieTab ? (
        <button
          type="button"
          onClick={onOpenImmobilieTab}
          className="wb-no-print lg:hidden flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-white/[0.09] bg-[#161514] px-3.5 py-2 text-left transition hover:border-[#e0937a]/45 cursor-pointer"
        >
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <Home className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <span className="truncate text-xs font-semibold text-[#efe7dd]">
              Immobilienkauf geplant?
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#e0937a] whitespace-nowrap">
            <span>Vergleich</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>
      ) : (
        <div className="wb-no-print lg:hidden flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-white/[0.09] bg-[#161514] px-3.5 py-2">
          <span className="inline-flex min-w-0 items-center gap-2.5">
            <Home className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <span className="truncate text-xs font-semibold text-[#efe7dd]">
              Immobilienkauf geplant?
            </span>
          </span>
        </div>
      )}

      {/* Desktop (lg+): unverändert */}
      <div className={`wb-no-print hidden lg:flex ${SURFACE_DATA} p-6 flex-row items-center justify-between gap-4`}>
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]">
            <Home className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Immobilienkauf geplant?
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[#efe7dd]/65 max-w-xl">
              Vergleiche Kauf vs. Mieten + Investieren inkl. 16 Bundesländern, Depot-Steuermix, Einliegerwohnung und 9-Szenarien-Matrix im eigenen Bereich.
            </p>
          </div>
        </div>
        {onOpenImmobilieTab && (
          <button
            type="button"
            onClick={onOpenImmobilieTab}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/50 bg-[#e0937a]/[0.12] px-4 text-xs font-semibold text-[#f3c1ae] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
          >
            <span>Zu Immobilie (Mieten vs. Kaufen)</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <MobileZoneFooterNav tabTitle="Lebensplan" />
    </div>
    </MobileZoneProvider>
  );
};

export default LebensplanTab;
