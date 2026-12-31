import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import {
  MobileStickyResultBar,
  MobileZonePanel,
  activateMobileZone,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { DashboardTabId } from './dashboardConfig';
import type { PositiveWealthGroup, WealthItem } from './WealthAllocationCard';
import { migrateLegacyWealthGroup } from './WealthAllocationCard';
import {
  ALLOC_BLOCK_ORDER,
  CRASH_SPECS_SYNC,
  EfficiencyCurveCard,
  ImplementationZoneCard,
  PainLimitCard,
  calcCrashBreakdown30,
  formatAxisK,
  formatEuro,
  formatPercent,
  formatSignedEuro,
  getNiceAxis,
  roundAbsLoss,
} from './AllocationLabParts';
import type {
  AllocBlockSpec,
  AllocImplementMode,
  AllocMap,
  EfficiencyPoint,
} from './AllocationLabParts';

export interface StellschraubenTabProps {
  age: number;
  monthlyNet: number;
  startCapital: number;
  monthlySavings: number;
  targetCapital: number;
  emergencyTargetEuro: number;
  horizonYears: number;
  adjustInflation: boolean;
  onChangeAdjustInflation: (next: boolean) => void;
  inflationRate: number;
  savingsEscalationPct: number;
  exactFundamentReturn?: number;
  baseReturnOverride?: number | null;
  wealthItems: WealthItem[];
  blocks: readonly AllocBlockSpec[];
  presets: Record<
    'konservativ' | 'etfs' | 'wachstum',
    { label: string; desc: string; alloc: AllocMap }
  >;
  planAlloc: AllocMap;
  customAlloc: AllocMap;
  lockedBlocks: Record<PositiveWealthGroup, boolean>;
  allocSnapshotA: AllocMap | null;
  allocMaxPainPct: number;
  allocImplementMode: AllocImplementMode;
  canUndoApplyPlan: boolean;
  applyPlanMessage: string | null;
  onChangeCustomAlloc: (next: AllocMap) => void;
  onChangeLockedBlocks: (next: Record<PositiveWealthGroup, boolean>) => void;
  onSaveSnapshotA: (alloc: AllocMap) => void;
  onClearSnapshotA: () => void;
  onChangeMaxPainPct: (next: number) => void;
  onChangeImplementMode: (next: AllocImplementMode) => void;
  onApplyPlanToFundament: () => void;
  onUndoApplyPlan: () => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  renderLockedSection: (children: React.ReactNode) => React.ReactNode;
}

const MINUS = '\u2212';
const BASE_YEAR = new Date().getFullYear();

const BENCHMARK_STRATEGIES: readonly {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  alloc: AllocMap;
}[] = [
  {
    id: 'bench-cash',
    label: '100 % Tagesgeld',
    shortLabel: 'Tagesgeld',
    color: '#8f96a3',
    alloc: { notgroschen: 100, reserve: 0, etfs: 0, einzelaktien: 0, krypto: 0 },
  },
  {
    id: 'bench-safe',
    label: 'Sicherheitsfokus',
    shortLabel: 'Sicherheit',
    color: '#7ab093',
    alloc: { notgroschen: 25, reserve: 25, etfs: 45, einzelaktien: 5, krypto: 0 },
  },
  {
    id: 'bench-balanced',
    label: 'Ausgewogen',
    shortLabel: 'Ausgewogen',
    color: '#9dbca8',
    alloc: { notgroschen: 15, reserve: 20, etfs: 55, einzelaktien: 10, krypto: 0 },
  },
  {
    id: 'bench-etf100',
    label: '100 % ETF',
    shortLabel: '100 % ETF',
    color: '#8aa0b8',
    alloc: { notgroschen: 0, reserve: 0, etfs: 100, einzelaktien: 0, krypto: 0 },
  },
  {
    id: 'bench-growth',
    label: 'Wachstum',
    shortLabel: 'Wachstum',
    color: '#d8a47f',
    alloc: { notgroschen: 5, reserve: 5, etfs: 65, einzelaktien: 15, krypto: 10 },
  },
  {
    id: 'bench-offensive',
    label: 'Sehr offensiv',
    shortLabel: 'Offensiv',
    color: '#c96a61',
    alloc: { notgroschen: 0, reserve: 0, etfs: 55, einzelaktien: 25, krypto: 20 },
  },
];

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const isAllocEqual = (a: AllocMap, b: AllocMap): boolean =>
  ALLOC_BLOCK_ORDER.every((id) => Math.round(a[id] ?? 0) === Math.round(b[id] ?? 0));

const rebalanceAllocLocal = (
  current: AllocMap,
  changedId: PositiveWealthGroup,
  newValue: number,
  locked: Record<PositiveWealthGroup, boolean>
): AllocMap => {
  const clampedNew = clamp(Math.round(newValue), 0, 100);
  const next: AllocMap = { ...current, [changedId]: clampedNew };

  const lockedSum = ALLOC_BLOCK_ORDER.reduce((acc, id) => {
    if (id === changedId) return acc + clampedNew;
    return locked[id] ? acc + (current[id] ?? 0) : acc;
  }, 0);

  const adjustable = ALLOC_BLOCK_ORDER.filter((id) => id !== changedId && !locked[id]);
  if (adjustable.length === 0) return next;

  const remainingTarget = 100 - lockedSum;
  if (remainingTarget <= 0) {
    for (const id of adjustable) next[id] = 0;
    return next;
  }

  const adjustableSum = adjustable.reduce((acc, id) => acc + (current[id] ?? 0), 0);
  let distributed = 0;

  adjustable.forEach((id, idx) => {
    if (idx === adjustable.length - 1) {
      next[id] = Math.max(0, remainingTarget - distributed);
    } else {
      const share =
        adjustableSum > 0
          ? Math.round(((current[id] ?? 0) / adjustableSum) * remainingTarget)
          : Math.round(remainingTarget / adjustable.length);
      next[id] = Math.max(0, share);
      distributed += next[id];
    }
  });

  return next;
};

const toEffMonthlyRateLocal = (
  annualRatePct: number,
  adjustInflation: boolean,
  inflationRate: number
): number => {
  const nominal = annualRatePct / 100;
  const infl = adjustInflation ? Math.max(0, inflationRate) : 0;
  const effAnnual = (1 + nominal) / (1 + infl) - 1;
  return Math.pow(Math.max(0.05, 1 + effAnnual), 1 / 12) - 1;
};

const calcFutureValueLocal = (
  start: number,
  monthly: number,
  years: number,
  annualRatePct: number,
  adjustInflation: boolean,
  inflationRate: number,
  escalationPct: number
): number => {
  const mr = toEffMonthlyRateLocal(annualRatePct, adjustInflation, inflationRate);
  const esc = Math.max(0, escalationPct) / 100;
  let bal = start;
  for (let y = 0; y < years; y += 1) {
    const curM = monthly * Math.pow(1 + esc, y);
    for (let m = 0; m < 12; m += 1) {
      bal = Math.min(1e15, bal * (1 + mr) + curM);
    }
  }
  return bal;
};

const calcYearsToTargetLocal = (
  start: number,
  monthly: number,
  target: number,
  annualRatePct: number,
  adjustInflation: boolean,
  inflationRate: number,
  escalationPct: number
): number | null => {
  if (target <= 0 || start >= target) return 0;
  const mr = toEffMonthlyRateLocal(annualRatePct, adjustInflation, inflationRate);
  const esc = Math.max(0, escalationPct) / 100;
  let bal = start;
  for (let m = 1; m <= 60 * 12; m += 1) {
    const yIdx = Math.floor((m - 1) / 12);
    const curM = monthly * Math.pow(1 + esc, yIdx);
    bal = Math.min(1e15, bal * (1 + mr) + curM);
    if (bal >= target) return m / 12;
  }
  return null;
};

const DiffCell: React.FC<{
  text: string;
  tone?: 'pos' | 'neg' | 'neutral';
}> = ({ text, tone = 'neutral' }) => {
  if (tone === 'neutral') {
    return <span className="font-medium tabular-nums whitespace-nowrap text-[#efe7dd]/40">—</span>;
  }
  const pillCls = tone === 'pos' ? STATUS_POSITIVE.pill : STATUS_CAUTION.pill;
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${pillCls}`}>
      {text}
    </span>
  );
};

const computeFitAllocation = (
  current: AllocMap,
  startCapital: number,
  limitPct: number
): { next: AllocMap; moved: Partial<Record<PositiveWealthGroup, number>>; totalMoved: number } => {
  const safeLimit = clamp(Math.round(limitPct), 10, 45);
  const next: AllocMap = { ...current };
  const moved: Partial<Record<PositiveWealthGroup, number>> = {};
  let totalMoved = 0;
  const shiftOrder: PositiveWealthGroup[] = ['krypto', 'einzelaktien', 'etfs'];
  let safety = 0;
  while (
    calcCrashBreakdown30(startCapital, next, 30).totalDropPct > safeLimit + 0.05 &&
    safety < 120
  ) {
    safety += 1;
    const source = shiftOrder.find((id) => (next[id] ?? 0) > 0);
    if (!source) break;
    next[source] = Math.max(0, (next[source] ?? 0) - 1);
    next.reserve = (next.reserve ?? 0) + 1;
    moved[source] = (moved[source] ?? 0) + 1;
    totalMoved += 1;
  }
  return { next, moved, totalMoved };
};

export const StellschraubenTab: React.FC<StellschraubenTabProps> = ({
  age,
  monthlyNet,
  startCapital,
  monthlySavings,
  targetCapital,
  emergencyTargetEuro,
  horizonYears,
  adjustInflation,
  onChangeAdjustInflation,
  inflationRate,
  savingsEscalationPct,
  exactFundamentReturn,
  baseReturnOverride = null,
  wealthItems,
  blocks,
  presets,
  planAlloc,
  customAlloc,
  lockedBlocks,
  allocSnapshotA,
  allocMaxPainPct,
  allocImplementMode,
  canUndoApplyPlan,
  applyPlanMessage,
  onChangeCustomAlloc,
  onChangeLockedBlocks,
  onSaveSnapshotA,
  onClearSnapshotA,
  onChangeMaxPainPct,
  onChangeImplementMode,
  onApplyPlanToFundament,
  onUndoApplyPlan,
  onNavigateTab,
  renderLockedSection,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [showAllocSlidersMobile, setShowAllocSlidersMobile] = useState<boolean>(false);
  const [showAllCompareMobile, setShowAllCompareMobile] = useState<boolean>(false);

  const edelmetalleEuro = useMemo(
    () =>
      Math.round(
        wealthItems
          .filter((it) => it.group === 'edelmetalle')
          .reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0)
      ),
    [wealthItems]
  );

  const bucketReturns = useMemo(() => {
    const sums: Record<PositiveWealthGroup, number> = {
      notgroschen: 0,
      reserve: 0,
      etfs: 0,
      einzelaktien: 0,
      krypto: 0,
    };
    const retW: Record<PositiveWealthGroup, number> = {
      notgroschen: 0,
      reserve: 0,
      etfs: 0,
      einzelaktien: 0,
      krypto: 0,
    };
    for (const it of wealthItems) {
      if (it.group === 'schuld' || it.group === 'immobilie') continue;
      const grp = migrateLegacyWealthGroup(it.group) as PositiveWealthGroup;
      const amt = Math.max(0, it.amount || 0);
      const r = Number.isFinite(it.expectedReturn) ? it.expectedReturn : 0;
      sums[grp] += amt;
      retW[grp] += amt * r;
    }
    const res = {} as Record<PositiveWealthGroup, number>;
    for (const b of blocks) {
      res[b.id] = sums[b.id] > 0 ? retW[b.id] / sums[b.id] : b.expectedReturn;
    }
    return res;
  }, [wealthItems, blocks]);

  const calcWeightedReturn = (alloc: AllocMap): number => {
    let sumPct = 0;
    let weighted = 0;
    for (const b of blocks) {
      const pct = Math.max(0, alloc[b.id] ?? 0);
      sumPct += pct;
      weighted += pct * (bucketReturns[b.id] ?? b.expectedReturn);
    }
    return sumPct > 0 ? weighted / sumPct : 0;
  };

  const customTotalPct = useMemo(
    () => blocks.reduce((s, b) => s + (customAlloc[b.id] ?? 0), 0),
    [blocks, customAlloc]
  );
  const planTotalPct = useMemo(
    () => blocks.reduce((s, b) => s + (planAlloc[b.id] ?? 0), 0),
    [blocks, planAlloc]
  );
  const hasDiff = useMemo(
    () => !isAllocEqual(customAlloc, planAlloc),
    [customAlloc, planAlloc]
  );

  // Synced crash breakdown (exact match to Tab 07 Stresstest)
  const planCrash = useMemo(
    () => calcCrashBreakdown30(startCapital, planAlloc, 30),
    [startCapital, planAlloc]
  );
  const customCrash = useMemo(
    () => calcCrashBreakdown30(startCapital, customAlloc, 30),
    [startCapital, customAlloc]
  );
  const snapACrash = useMemo(
    () => (allocSnapshotA ? calcCrashBreakdown30(startCapital, allocSnapshotA, 30) : null),
    [startCapital, allocSnapshotA]
  );
  const safeBenchCrash = useMemo(
    () => calcCrashBreakdown30(startCapital, BENCHMARK_STRATEGIES[1].alloc, 30),
    [startCapital]
  );
  const etf100BenchCrash = useMemo(
    () => calcCrashBreakdown30(startCapital, BENCHMARK_STRATEGIES[3].alloc, 30),
    [startCapital]
  );

  const rawPlanReturn = calcWeightedReturn(planAlloc);
  const planReturn =
    typeof baseReturnOverride === 'number' && Number.isFinite(baseReturnOverride)
      ? clamp(baseReturnOverride, 0, 999)
      : typeof exactFundamentReturn === 'number' && exactFundamentReturn > 0
        ? exactFundamentReturn
        : rawPlanReturn;
  const exactReturnOffset = planReturn - rawPlanReturn;
  const customReturn = !hasDiff
    ? planReturn
    : Math.max(0, calcWeightedReturn(customAlloc) + exactReturnOffset);
  const snapAReturn = allocSnapshotA
    ? isAllocEqual(allocSnapshotA, planAlloc)
      ? planReturn
      : Math.max(0, calcWeightedReturn(allocSnapshotA) + exactReturnOffset)
    : null;

  const planInvestShare = blocks
    .filter((b) => b.isGrowth)
    .reduce((s, b) => s + (planAlloc[b.id] ?? 0), 0);
  const customInvestShare = blocks
    .filter((b) => b.isGrowth)
    .reduce((s, b) => s + (customAlloc[b.id] ?? 0), 0);
  const snapAInvestShare = allocSnapshotA
    ? blocks.filter((b) => b.isGrowth).reduce((s, b) => s + (allocSnapshotA[b.id] ?? 0), 0)
    : null;

  const planReserveShare = blocks
    .filter((b) => b.isLiquid)
    .reduce((s, b) => s + (planAlloc[b.id] ?? 0), 0);
  const customReserveShare = blocks
    .filter((b) => b.isLiquid)
    .reduce((s, b) => s + (customAlloc[b.id] ?? 0), 0);

  const planEinzelaktien = planAlloc.einzelaktien ?? 0;
  const customEinzelaktien = customAlloc.einzelaktien ?? 0;
  const planKrypto = planAlloc.krypto ?? 0;
  const customKrypto = customAlloc.krypto ?? 0;
  const planSatellites = planEinzelaktien + planKrypto;
  const customSatellites = customEinzelaktien + customKrypto;

  const customNotgroschenEuro =
    (startCapital * (customAlloc.notgroschen ?? 0)) / Math.max(1, customTotalPct);

  const planEnd = calcFutureValueLocal(
    startCapital,
    monthlySavings,
    horizonYears,
    planReturn,
    adjustInflation,
    inflationRate,
    savingsEscalationPct
  );
  const customEnd = calcFutureValueLocal(
    startCapital,
    monthlySavings,
    horizonYears,
    customReturn,
    adjustInflation,
    inflationRate,
    savingsEscalationPct
  );
  const snapAEnd =
    snapAReturn !== null
      ? calcFutureValueLocal(
          startCapital,
          monthlySavings,
          horizonYears,
          snapAReturn,
          adjustInflation,
          inflationRate,
          savingsEscalationPct
        )
      : null;

  // Investor KPIs
  const planTargetCrashEuro = roundAbsLoss(targetCapital * (planCrash.totalDropPct / 100));
  const customTargetCrashEuro = roundAbsLoss(targetCapital * (customCrash.totalDropPct / 100));
  const snapATargetCrashEuro = snapACrash
    ? roundAbsLoss(targetCapital * (snapACrash.totalDropPct / 100))
    : null;

  const planEfficiency = planCrash.totalDropPct > 0.1 ? planReturn / planCrash.totalDropPct : 0;
  const customEfficiency =
    customCrash.totalDropPct > 0.1 ? customReturn / customCrash.totalDropPct : 0;
  const snapAEfficiency =
    snapAReturn !== null && snapACrash && snapACrash.totalDropPct > 0.1
      ? snapAReturn / snapACrash.totalDropPct
      : null;

  const planWithdrawMonthly = (planEnd * 0.04) / 12;
  const customWithdrawMonthly = (customEnd * 0.04) / 12;
  const snapAWithdrawMonthly = snapAEnd !== null ? (snapAEnd * 0.04) / 12 : null;

  const planDoubling = planReturn > 0 ? Math.log(2) / Math.log(1 + planReturn / 100) : 0;
  const customDoubling = customReturn > 0 ? Math.log(2) / Math.log(1 + customReturn / 100) : 0;
  const snapADoubling =
    snapAReturn !== null && snapAReturn > 0
      ? Math.log(2) / Math.log(1 + snapAReturn / 100)
      : null;

  const planGoalY = calcYearsToTargetLocal(
    startCapital,
    monthlySavings,
    targetCapital,
    planReturn,
    adjustInflation,
    inflationRate,
    savingsEscalationPct
  );
  const customGoalY = calcYearsToTargetLocal(
    startCapital,
    monthlySavings,
    targetCapital,
    customReturn,
    adjustInflation,
    inflationRate,
    savingsEscalationPct
  );
  const snapAGoalY =
    snapAReturn !== null
      ? calcYearsToTargetLocal(
          startCapital,
          monthlySavings,
          targetCapital,
          snapAReturn,
          adjustInflation,
          inflationRate,
          savingsEscalationPct
        )
      : null;

  // Deltas
  const dReturn = customReturn - planReturn;
  const dStartYield =
    Math.round((startCapital * customReturn) / 100) -
    Math.round((startCapital * planReturn) / 100);
  const dInvest = customInvestShare - planInvestShare;
  const dStressEuro = customCrash.totalDropEuro - planCrash.totalDropEuro;
  const dStressPct = customCrash.totalDropPct - planCrash.totalDropPct;
  const dTargetCrash = customTargetCrashEuro - planTargetCrashEuro;
  const dEfficiency = customEfficiency - planEfficiency;
  const dEnd = Math.round(customEnd) - Math.round(planEnd);
  const dWithdraw = Math.round(customWithdrawMonthly) - Math.round(planWithdrawMonthly);
  const dGoal =
    planGoalY !== null && customGoalY !== null ? customGoalY - planGoalY : null;
  const dDouble = customDoubling - planDoubling;

  // Risk contribution Aha-Fazit (picks asset with strongest risk/money leverage > 1)
  const riskAha = useMemo(() => {
    const candidates = blocks
      .map((b) => {
        const moneyPct = ((customAlloc[b.id] ?? 0) / Math.max(1, customTotalPct)) * 100;
        const lossPct = customCrash.byId[b.id]?.shareOfLossPct ?? 0;
        const ratio = moneyPct > 0.5 ? lossPct / moneyPct : 0;
        return { block: b, moneyPct, lossPct, ratio };
      })
      .filter((c) => c.moneyPct >= 1 && c.lossPct > c.moneyPct)
      .sort((a, b) => b.ratio - a.ratio);
    return candidates[0] ?? null;
  }, [blocks, customAlloc, customTotalPct, customCrash]);

  // 8-Strategy Efficiency Curve points
  const efficiencyPoints = useMemo<EfficiencyPoint[]>(() => {
    const pts: EfficiencyPoint[] = BENCHMARK_STRATEGIES.map((s) => {
      const r = calcWeightedReturn(s.alloc);
      const c = calcCrashBreakdown30(startCapital, s.alloc, 30);
      const ev = calcFutureValueLocal(
        startCapital,
        monthlySavings,
        horizonYears,
        r,
        adjustInflation,
        inflationRate,
        savingsEscalationPct
      );
      return {
        id: s.id,
        label: s.label,
        shortLabel: s.shortLabel,
        alloc: s.alloc,
        dropPct: c.totalDropPct,
        dropEuro: c.totalDropEuro,
        endValue: ev,
        returnPct: r,
        color: s.color,
        kind: 'bench',
        isHull: true,
      };
    });

    if (allocSnapshotA && snapAReturn !== null && snapACrash && snapAEnd !== null) {
      pts.push({
        id: 'snapshotA',
        label: 'Vergleich A',
        shortLabel: 'Vergleich A',
        alloc: allocSnapshotA,
        dropPct: snapACrash.totalDropPct,
        dropEuro: snapACrash.totalDropEuro,
        endValue: snapAEnd,
        returnPct: snapAReturn,
        color: '#7ab093',
        kind: 'snapshotA',
      });
    }

    pts.push({
      id: 'plan',
      label: 'Aktueller Plan',
      shortLabel: 'Plan',
      alloc: planAlloc,
      dropPct: planCrash.totalDropPct,
      dropEuro: planCrash.totalDropEuro,
      endValue: planEnd,
      returnPct: planReturn,
      color: '#efe7dd',
      kind: 'plan',
    });

    pts.push({
      id: 'custom',
      label: 'Deine Anpassung',
      shortLabel: 'Anpassung',
      alloc: customAlloc,
      dropPct: customCrash.totalDropPct,
      dropEuro: customCrash.totalDropEuro,
      endValue: customEnd,
      returnPct: customReturn,
      color: '#e0937a',
      kind: 'custom',
    });

    return pts;
  }, [
    startCapital,
    monthlySavings,
    horizonYears,
    adjustInflation,
    inflationRate,
    savingsEscalationPct,
    allocSnapshotA,
    snapAReturn,
    snapACrash,
    snapAEnd,
    planAlloc,
    planCrash,
    planEnd,
    planReturn,
    customAlloc,
    customCrash,
    customEnd,
    customReturn,
    bucketReturns,
  ]);

  // Pain Limit preview
  const fitPlan = useMemo(
    () => computeFitAllocation(customAlloc, startCapital, allocMaxPainPct),
    [customAlloc, startCapital, allocMaxPainPct]
  );

  const fitPreviewText = useMemo(() => {
    if (fitPlan.totalMoved <= 0) return null;
    const labelById: Record<PositiveWealthGroup, string> = {
      notgroschen: 'Notgroschen',
      reserve: 'Investitions-Reserve',
      etfs: 'ETFs',
      einzelaktien: 'Einzelaktien',
      krypto: 'Krypto',
    };
    const parts = (Object.keys(fitPlan.moved) as PositiveWealthGroup[]).map(
      (id) => `${labelById[id]} ${MINUS}${fitPlan.moved[id]}\u00a0%`
    );
    return `${parts.join(', ')} → Investitions-Reserve +${fitPlan.totalMoved}\u00a0% (Notgroschen bleibt unberührt).`;
  }, [fitPlan]);

  const handleFitToLimit = () => {
    if (fitPlan.totalMoved > 0) {
      onChangeCustomAlloc(fitPlan.next);
    }
  };

  const applyStrategy = (alloc: AllocMap) => {
    onChangeCustomAlloc({ ...alloc });
    onChangeLockedBlocks({
      notgroschen: false,
      reserve: false,
      etfs: false,
      einzelaktien: false,
      krypto: false,
    });
  };

  // Dual-Line Chart Series (exakt identische Monats-Zinseszins-Formel zu Tab 06 Projektion)
  const compareSeries = useMemo(() => {
    const mPlan = toEffMonthlyRateLocal(planReturn, adjustInflation, inflationRate);
    const mCustom = toEffMonthlyRateLocal(customReturn, adjustInflation, inflationRate);
    const esc = Math.max(0, savingsEscalationPct) / 100;
    let bPlan = startCapital;
    let bCustom = startCapital;
    const pts = [{ year: 0, plan: bPlan, custom: bCustom }];
    for (let y = 1; y <= horizonYears; y += 1) {
      const curM = monthlySavings * Math.pow(1 + esc, y - 1);
      for (let m = 0; m < 12; m += 1) {
        bPlan = Math.min(1e15, bPlan * (1 + mPlan) + curM);
        bCustom = Math.min(1e15, bCustom * (1 + mCustom) + curM);
      }
      pts.push({ year: y, plan: bPlan, custom: bCustom });
    }
    return pts;
  }, [
    startCapital,
    monthlySavings,
    horizonYears,
    planReturn,
    customReturn,
    adjustInflation,
    inflationRate,
    savingsEscalationPct,
  ]);

  const seriesMax = Math.max(
    1000,
    ...compareSeries.map((p) => Math.max(p.plan, p.custom))
  );
  const showTargetLine =
    targetCapital > 0 && targetCapital <= seriesMax * 1.15 && targetCapital >= startCapital;
  const compareMax = showTargetLine ? Math.max(seriesMax, targetCapital * 1.04) : seriesMax;
  const compareYAxis = useMemo(() => getNiceAxis(0, compareMax, 4), [compareMax]);

  const cmpW = 640;
  const cmpH = 230;
  const cmpPadL = 12;
  const cmpPadR = 12;
  const cmpPadT = 14;
  const cmpPadB = 14;
  const toCmpX = (yr: number) =>
    cmpPadL + (yr / Math.max(1, horizonYears)) * (cmpW - cmpPadL - cmpPadR);
  const toCmpY = (val: number) => {
    const span = Math.max(1, compareYAxis.max - compareYAxis.min);
    return (
      cmpPadT +
      (cmpH - cmpPadT - cmpPadB) * (1 - clamp(val - compareYAxis.min, 0, span) / span)
    );
  };

  const buildCmpPath = (getVal: (p: { year: number; plan: number; custom: number }) => number) =>
    compareSeries
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toCmpX(p.year).toFixed(1)} ${toCmpY(getVal(p)).toFixed(1)}`)
      .join(' ');

  const xTicksYears = useMemo(() => {
    const count = 5;
    const raw: number[] = [];
    for (let i = 0; i <= count; i += 1) {
      const y = Math.round((horizonYears * i) / count);
      if (raw[raw.length - 1] !== y) raw.push(y);
    }
    return raw;
  }, [horizonYears]);

  const activePoint =
    hoverIdx !== null && compareSeries[hoverIdx]
      ? compareSeries[hoverIdx]
      : compareSeries[compareSeries.length - 1];
  const activeDelta = Math.round(activePoint.custom) - Math.round(activePoint.plan);

  const handleChartPointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = clamp(e.clientX - rect.left, 0, rect.width);
    const svgX = (relX / rect.width) * cmpW;
    const ratio = clamp((svgX - cmpPadL) / Math.max(1, cmpW - cmpPadL - cmpPadR), 0, 1);
    setHoverIdx(Math.round(ratio * horizonYears));
  };

  const presetButtonSpecs: {
    key: 'konservativ' | 'etfs' | 'wachstum';
    label: string;
    mobileLabel: string;
    summary: string;
    mobileSummary: string;
  }[] = [
    {
      key: 'konservativ',
      label: 'Sicherheitsfokus',
      mobileLabel: 'Sicherheit',
      summary: `${presets.konservativ.alloc.etfs + presets.konservativ.alloc.einzelaktien + presets.konservativ.alloc.krypto}\u00a0% Inv. / ${presets.konservativ.alloc.notgroschen + presets.konservativ.alloc.reserve}\u00a0% Cash`,
      mobileSummary: `${presets.konservativ.alloc.etfs + presets.konservativ.alloc.einzelaktien + presets.konservativ.alloc.krypto}/${presets.konservativ.alloc.notgroschen + presets.konservativ.alloc.reserve}`,
    },
    {
      key: 'etfs',
      label: 'ETF-Kern',
      mobileLabel: 'ETF-Kern',
      summary: `${presets.etfs.alloc.etfs + presets.etfs.alloc.einzelaktien + presets.etfs.alloc.krypto}\u00a0% Inv. / ${presets.etfs.alloc.notgroschen + presets.etfs.alloc.reserve}\u00a0% Cash`,
      mobileSummary: `${presets.etfs.alloc.etfs + presets.etfs.alloc.einzelaktien + presets.etfs.alloc.krypto}/${presets.etfs.alloc.notgroschen + presets.etfs.alloc.reserve}`,
    },
    {
      key: 'wachstum',
      label: 'Wachstum',
      mobileLabel: 'Wachstum',
      summary: `${presets.wachstum.alloc.etfs + presets.wachstum.alloc.einzelaktien + presets.wachstum.alloc.krypto}\u00a0% Inv. / ${presets.wachstum.alloc.notgroschen + presets.wachstum.alloc.reserve}\u00a0% Cash`,
      mobileSummary: `${presets.wachstum.alloc.etfs + presets.wachstum.alloc.einzelaktien + presets.wachstum.alloc.krypto}/${presets.wachstum.alloc.notgroschen + presets.wachstum.alloc.reserve}`,
    },
  ];

  const isSnapshotAEqualCustom =
    allocSnapshotA !== null && isAllocEqual(allocSnapshotA, customAlloc);

  const doublingNote =
    planDoubling > 0
      ? `Exakt nach Zinseszinsformel (ln 2 ÷ ln(1 + r)). Die schnelle 72er-Faustregel in Projektion liefert grob ${(
          72 / Math.max(0.1, planReturn)
        )
          .toFixed(1)
          .replace('.', ',')} J.`
      : 'Exakt nach Zinseszinsformel (ln 2 ÷ ln(1 + r)).';

  const formatGoalText = (goalY: number | null) => {
    if (goalY === null) return 'Über 60 Jahre';
    if (goalY === 0) return 'Bereits erreicht ✓';
    const yrs = Math.ceil(goalY);
    return `ca. ${yrs} J. · A${age + yrs} (${BASE_YEAR + yrs})`;
  };

  return (
    <div className="space-y-6">
      <MobileZonePanel zoneId="stellschrauben-zone-02" className="space-y-6 pb-6 lg:pb-0 print:pb-0">
      {/* ===== ZONE 02 · DEPOT-AUFTEILUNG & RISIKO-OPTIMIERER ===== */}
      <div className={`wb-card wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-6 space-y-4 lg:space-y-5`}>
        {/* Header */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              Eigene Aufteilung testen
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`hidden lg:inline-flex rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
                  customTotalPct === 100
                    ? 'border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]'
                    : `${STATUS_CAUTION.border} ${STATUS_CAUTION.bg} ${STATUS_CAUTION.text}`
                }`}
              >
                {customTotalPct === 100 ? 'Summe: 100 %' : `Achtung: Summe ${customTotalPct} %`}
              </span>
              {hasDiff && (
                <button
                  type="button"
                  onClick={() => applyStrategy(planAlloc)}
                  className="wb-no-print lg:hidden print:hidden inline-flex min-h-[32px] items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-2.5 text-[11px] font-semibold text-[#e0937a] cursor-pointer whitespace-nowrap"
                >
                  ↺ Plan
                </button>
              )}
            </div>
          </div>
          <p className="text-xs text-[#efe7dd]/65">
            Jeder Regler zeigt Anteil, Euro-Wert, Fundament-Rendite und seinen Anteil am Crash-Schmerz ({MINUS}30&nbsp;% Markt).
          </p>
        </div>

        {/* Presets + Reset + Snapshot A */}
        <div className="wb-no-print space-y-2 lg:space-y-2.5">
          {/* Mobile (< lg): schlankes grid-cols-3 */}
          <div className="lg:hidden grid grid-cols-3 gap-1.5">
            {presetButtonSpecs.map((spec) => {
              const matchesCustom = isAllocEqual(customAlloc, presets[spec.key].alloc);
              const matchesPlan = isAllocEqual(planAlloc, presets[spec.key].alloc);
              return (
                <button
                  key={`m-${spec.key}`}
                  type="button"
                  onClick={() => applyStrategy(presets[spec.key].alloc)}
                  aria-pressed={matchesCustom}
                  className={`min-h-[48px] rounded-xl border px-2 py-1.5 text-center transition cursor-pointer ${
                    matchesCustom
                      ? 'border-[#e0937a]/55 bg-[#e0937a]/10 text-[#efe7dd]'
                      : 'border-white/[0.10] bg-[#100f0f] text-[#efe7dd] hover:border-[#e0937a]/40'
                  }`}
                >
                  <span className="block text-[11.5px] font-semibold leading-tight truncate">
                    {spec.mobileLabel}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-[#efe7dd]/60 tabular-nums leading-tight">
                    {spec.mobileSummary}{matchesPlan ? ' ★' : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Desktop (lg+): 4-Spalten inkl. Reset-Kachel */}
          <div className="hidden lg:grid grid-cols-4 gap-2.5">
            {presetButtonSpecs.map((spec) => {
              const matchesCustom = isAllocEqual(customAlloc, presets[spec.key].alloc);
              const matchesPlan = isAllocEqual(planAlloc, presets[spec.key].alloc);
              return (
                <button
                  key={spec.key}
                  type="button"
                  onClick={() => applyStrategy(presets[spec.key].alloc)}
                  aria-pressed={matchesCustom}
                  className={`min-h-[54px] rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                    matchesCustom
                      ? 'border-[#e0937a]/55 bg-[#e0937a]/10 text-[#efe7dd]'
                      : 'border-white/[0.10] bg-[#100f0f] text-[#efe7dd] hover:border-[#e0937a]/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-semibold">{spec.label}</span>
                    {matchesPlan && (
                      <span className="rounded-full border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#efe7dd]/75 whitespace-nowrap">
                        = Dein Plan
                      </span>
                    )}
                  </div>
                  <span className="mt-0.5 block text-[10px] text-[#efe7dd]/60 tabular-nums">
                    {spec.summary}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              disabled={!hasDiff}
              title={
                hasDiff
                  ? 'Änderungen verwerfen und auf die Aufteilung aus Tab 01 zurücksetzen'
                  : 'Deine aktuelle Einstellung entspricht bereits deinem Plan aus Tab 01'
              }
              onClick={() => applyStrategy(planAlloc)}
              className={`min-h-[54px] rounded-xl border px-3.5 py-2.5 text-left transition ${
                hasDiff
                  ? 'border-[#e0937a]/40 bg-[#e0937a]/[0.12] text-[#e0937a] hover:bg-[#e0937a]/20 cursor-pointer'
                  : 'border-white/[0.08] bg-[#111010] text-[#efe7dd]/45 opacity-60 cursor-default'
              }`}
            >
              <span className="block text-xs font-semibold">Auf Plan zurücksetzen</span>
              <span className="mt-0.5 block text-[10px] opacity-80">
                {hasDiff ? 'Änderungen verwerfen' : 'Entspricht Tab 01'}
              </span>
            </button>
          </div>

          {/* Snapshot A Toolbar — Desktop (lg+); auf Mobil (< lg) unter Asset-Regler verschoben */}
          <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#111010] px-3 py-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#efe7dd]/70">
              <Bookmark className="h-3.5 w-3.5 text-[#7ab093] shrink-0" />
              {allocSnapshotA ? (
                <span>
                  <strong className={STATUS_POSITIVE.text}>Vergleich A gemerkt</strong>{' '}
                  <span className="tabular-nums text-[#efe7dd]/60">
                    (Rendite {formatPercent(snapAReturn ?? 0, 2, 2)} · Crash{' '}
                    {MINUS}{formatPercent(snapACrash?.totalDropPct ?? 0, 1, 1)})
                  </span>
                </span>
              ) : (
                <span>Merke dir eine erste Wunsch-Variante, um zwei Alternativen gegeneinander zu testen.</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={customTotalPct !== 100 || isSnapshotAEqualCustom}
                title={
                  customTotalPct !== 100
                    ? 'Erst aktiv, wenn die Summe deiner Zielquoten exakt 100 % ergibt'
                    : isSnapshotAEqualCustom
                      ? 'Diese Variante ist bereits als Vergleich A gespeichert'
                      : 'Aktuelle Aufteilung als Vergleich A merken'
                }
                onClick={() => onSaveSnapshotA({ ...customAlloc })}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition ${
                  customTotalPct === 100 && !isSnapshotAEqualCustom
                    ? 'border-[#7ab093]/35 bg-[#7ab093]/10 text-[#7ab093] hover:bg-[#7ab093]/20 cursor-pointer'
                    : 'border-white/[0.08] bg-[#151413] text-[#efe7dd]/40 opacity-50 cursor-default'
                }`}
              >
                <Bookmark className="h-3 w-3" />
                <span>{isSnapshotAEqualCustom ? 'Als A gespeichert' : 'Als Vergleich A merken'}</span>
              </button>
              {allocSnapshotA && (
                <button
                  type="button"
                  onClick={onClearSnapshotA}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-white/10 bg-[#141312] px-2.5 text-[11px] text-[#efe7dd]/65 hover:border-[#c96a61]/40 hover:text-[#c96a61] transition cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>A löschen</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Slider-Kopf (auf Mobil < lg innen in Asset-Regler verschoben) */}
        <div className="hidden lg:flex print:flex items-center justify-between gap-2 text-[11px] text-[#efe7dd]/60">
          <span>Asset-Gewichtung anpassen (automatisch auf 100&nbsp;% ausgeglichen)</span>
          <span className="wb-no-print inline-flex items-center gap-1.5 shrink-0">
            <Lock className="h-3 w-3 text-[#e0937a]" />
            <span>Schloss-Regel</span>
            <InfoTooltip
              title="Schloss-Funktion"
              text="Schloss sperrt dieses Asset — die übrigen freien Regler gleichen die Summe automatisch wieder auf 100 % aus."
            />
          </span>
        </div>

        {/* 5 Enhanced Sliders mit Vorher -> Nachher (mobil < lg einklappbar als kompakter divide-y-Block) */}
        <button
          type="button"
          aria-expanded={showAllocSlidersMobile}
          onClick={() => setShowAllocSlidersMobile((v) => !v)}
          className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#121010] px-3.5 py-2 text-left text-[12px] font-semibold text-[#efe7dd] cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="whitespace-nowrap">Asset-Regler (5)</span>
            <span
              className={`tabular-nums whitespace-nowrap ${
                customTotalPct === 100
                  ? 'text-[11px] font-normal text-[#efe7dd]/55'
                  : `rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${STATUS_CAUTION.pill}`
              }`}
            >
              {customTotalPct === 100 ? 'Summe: 100 %' : `Summe: ${customTotalPct} %`}
            </span>
            {hasDiff && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#e0937a]" aria-label="Aktiv geändert" />
            )}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
            <span>{showAllocSlidersMobile ? 'Einklappen' : 'Öffnen'}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showAllocSlidersMobile ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {/* Mobile (< lg): 1 gemeinsamer divide-y-Block (~50 % kürzer, kein führender ·) */}
        {showAllocSlidersMobile && (
          <div className="lg:hidden print:hidden rounded-xl border border-white/[0.09] bg-[#100f0f] divide-y divide-white/[0.07] overflow-hidden">
            <div className="flex items-center justify-between gap-2 bg-[#141211] px-3 py-2 text-[10.5px] text-[#efe7dd]/60">
              <span className="min-w-0 truncate">Gewichtung (auf 100&nbsp;% ausgeglichen)</span>
              <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                <Lock className="h-3 w-3 text-[#e0937a]" />
                <span>Schloss-Regel</span>
                <InfoTooltip
                  title="Schloss-Funktion"
                  text="Schloss sperrt dieses Asset — die übrigen freien Regler gleichen die Summe automatisch wieder auf 100 % aus."
                />
              </span>
            </div>
            {blocks.map((b) => {
              const val = customAlloc[b.id] ?? 0;
              const planVal = planAlloc[b.id] ?? 0;
              const changed = Math.round(val) !== Math.round(planVal);
              const locked = lockedBlocks[b.id] ?? false;
              const euroToday = (startCapital * val) / Math.max(1, customTotalPct);
              const retPct = bucketReturns[b.id] ?? b.expectedReturn;
              const crashItem = customCrash.byId[b.id];
              const lossShare = crashItem?.shareOfLossPct ?? 0;
              const beta = CRASH_SPECS_SYNC[b.id].beta;
              const shortLabel = b.id === 'reserve' ? 'Inv.-Reserve' : b.shortName;
              const crashBadgeCls =
                lossShare >= 30
                  ? STATUS_CAUTION.pill
                  : lossShare >= 15
                    ? STATUS_HINT.pill
                    : 'border-white/[0.08] bg-white/[0.03] text-[#efe7dd]/55';

              return (
                <div key={`m-sl-${b.id}`} className="px-3 py-2 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: b.color }}
                      />
                      <span className="truncate text-[12px] font-semibold text-[#efe7dd]">
                        {shortLabel}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold tabular-nums whitespace-nowrap leading-none ${crashBadgeCls}`}
                      >
                        {beta === 0 ? '0 % Risiko' : `${formatPercent(lossShare, 1, 1)} Risiko`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[12.5px] font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {changed ? (
                          <>
                            <span className="font-normal text-[#efe7dd]/45">{planVal}→</span>{val}&nbsp;%
                          </>
                        ) : (
                          `${val}\u00a0%`
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeLockedBlocks({
                            ...lockedBlocks,
                            [b.id]: !locked,
                          })
                        }
                        aria-label={`${b.name} ${locked ? 'entsperren' : 'fixieren'}`}
                        className={`wb-no-print flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border transition cursor-pointer ${
                          locked
                            ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#e0937a]'
                            : 'border-white/10 bg-[#161514] text-[#efe7dd]/60'
                        }`}
                      >
                        {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    disabled={locked}
                    value={val}
                    aria-label={`${b.name} Anteil in Prozent (Mobil)`}
                    onChange={(e) => {
                      onChangeCustomAlloc(
                        rebalanceAllocLocal(customAlloc, b.id, Number(e.target.value), lockedBlocks)
                      );
                    }}
                    className={`wb-slider ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${val}%, #252220 ${val}%, #252220 100%)`,
                    }}
                  />

                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                    <span>
                      {formatEuro(euroToday)} · {formatPercent(retPct, 1, 1)} p. a.
                    </span>
                    {locked && <span className="text-[#e0937a]/80">Fixiert</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Snapshot A Toolbar — Mobile (< lg): schlanke 1-Zeilen-Leiste unter Asset-Regler */}
        <div className="wb-no-print lg:hidden print:hidden flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#111010] px-3 py-1.5">
          <button
            type="button"
            disabled={customTotalPct !== 100 || isSnapshotAEqualCustom}
            onClick={() => onSaveSnapshotA({ ...customAlloc })}
            className={`flex min-h-[34px] min-w-0 flex-1 items-center gap-2 text-left text-[11.5px] font-semibold transition ${
              customTotalPct === 100 && !isSnapshotAEqualCustom
                ? 'text-[#7ab093] cursor-pointer'
                : 'text-[#efe7dd]/50 cursor-default'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5 text-[#7ab093] shrink-0" />
            <span className="truncate tabular-nums">
              {isSnapshotAEqualCustom
                ? `A gemerkt · ${formatPercent(snapAReturn ?? 0, 1, 1)}`
                : allocSnapshotA
                  ? 'Vergleich A überschreiben'
                  : 'Vergleich A merken'}
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1.5">
            {allocSnapshotA && (
              <button
                type="button"
                aria-label="Vergleich A löschen"
                onClick={onClearSnapshotA}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#151413] text-[#efe7dd]/65 hover:border-[#c96a61]/40 hover:text-[#c96a61] transition cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <InfoTooltip
              title="Vergleich A merken"
              text="Merke dir eine erste Wunsch-Variante, um zwei Alternativen direkt gegeneinander in Kurve und Tabelle zu testen."
            />
          </div>
        </div>

        <div className="hidden lg:block print:block space-y-3">
          {blocks.map((b) => {
            const val = customAlloc[b.id] ?? 0;
            const planVal = planAlloc[b.id] ?? 0;
            const changed = Math.round(val) !== Math.round(planVal);
            const locked = lockedBlocks[b.id] ?? false;
            const euroPlan = (startCapital * planVal) / Math.max(1, planTotalPct);
            const euroToday = (startCapital * val) / Math.max(1, customTotalPct);
            const retPct = bucketReturns[b.id] ?? b.expectedReturn;
            const crashItem = customCrash.byId[b.id];
            const lossShare = crashItem?.shareOfLossPct ?? 0;
            const beta = CRASH_SPECS_SYNC[b.id].beta;

            const crashBadgeCls =
              lossShare >= 30
                ? `${STATUS_CAUTION.pill}`
                : lossShare >= 15
                  ? `${STATUS_HINT.pill}`
                  : 'border-white/[0.08] bg-white/[0.03] text-[#efe7dd]/55';

            return (
              <div
                key={b.id}
                className="wb-print-bg-soft rounded-xl border border-white/[0.09] bg-[#100f0f] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: b.color }}
                    />
                    <span className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">
                      {b.name}
                    </span>
                    <span className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                      {changed ? (
                        <>
                          <span className="text-[#efe7dd]/45">{formatEuro(euroPlan)}</span> →{' '}
                          <strong className="text-[#efe7dd]">{formatEuro(euroToday)}</strong>
                        </>
                      ) : (
                        formatEuro(euroToday)
                      )}
                    </span>
                    {b.id === 'etfs' && edelmetalleEuro > 0 && (
                      <span className="rounded-full border border-[#d4b37e]/35 bg-[#d4b37e]/10 px-2 py-0.5 text-[10px] font-medium text-[#d4b37e] tabular-nums whitespace-nowrap">
                        inkl. {formatEuro(edelmetalleEuro)} Edelmetalle
                      </span>
                    )}
                    <span className="text-[11px] text-[#efe7dd]/50 tabular-nums">
                      · {formatPercent(retPct, 1, 1)} p. a.
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums whitespace-nowrap ${crashBadgeCls}`}
                    >
                      {beta === 0
                        ? '0 % Crash-Anteil'
                        : `${formatPercent(lossShare, 1, 1)} Crash-Anteil`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="wb-print-accent text-xs sm:text-sm font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                      {changed ? (
                        <>
                          <span className="font-normal text-[#efe7dd]/45">{planVal}&nbsp;%</span> → {val}&nbsp;%
                        </>
                      ) : (
                        `${val}\u00a0%`
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeLockedBlocks({
                          ...lockedBlocks,
                          [b.id]: !locked,
                        })
                      }
                      title="Schloss sperrt dieses Asset — die übrigen freien Regler gleichen die Summe automatisch wieder auf 100 % aus."
                      aria-label={`${b.name} ${locked ? 'entsperren' : 'fixieren'}`}
                      className={`wb-no-print flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border transition cursor-pointer ${
                        locked
                          ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#e0937a]'
                          : 'border-white/10 bg-[#161514] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={locked}
                  title={
                    locked
                      ? 'Fixiert (Schloss aktiv) – klicke rechts auf das Schloss-Symbol zum Anpassen'
                      : undefined
                  }
                  value={val}
                  aria-label={`${b.name} Anteil in Prozent`}
                  onChange={(e) => {
                    onChangeCustomAlloc(
                      rebalanceAllocLocal(customAlloc, b.id, Number(e.target.value), lockedBlocks)
                    );
                  }}
                  className={`wb-slider ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${val}%, #252220 ${val}%, #252220 100%)`,
                  }}
                />
                {locked && (
                  <p className="text-[10.5px] text-[#efe7dd]/50">
                    Fixiert – über das Schloss-Symbol rechts entsperren.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {edelmetalleEuro > 0 && (
          <p className="rounded-xl border border-white/[0.08] bg-[#121110] px-3.5 py-2 text-[11px] text-[#efe7dd]/65 leading-relaxed tabular-nums">
            Hinweis Sachwerte: {formatEuro(edelmetalleEuro)} Edelmetalle sind im
            5-Blöcke-Rebalancing konsistent dem Sachwert-/ETF-Kern zugeordnet
            (inkl. {formatEuro(edelmetalleEuro)} Edelmetalle).
          </p>
        )}

        {/* NEU: Dual-Balken-Vergleich „Kapital-Anteil vs. Crash-Risiko-Anteil“ */}
        <div className={`${SURFACE_RULE} border p-3 lg:p-4 space-y-2.5 lg:space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                Kapital-Anteil vs. Crash-Risiko-Anteil
              </h4>
              <InfoTooltip
                title="Warum 10 % Krypto nicht 10 % Risiko sind"
                text="Tagesgeld und Investitions-Reserve verlieren im Börsencrash 0 %. Deshalb konzentriert sich der gesamte Verlust auf ETFs, Einzelaktien und besonders stark auf Krypto."
              />
            </div>
            <span className="text-[11px] text-[#efe7dd]/[0.58] tabular-nums">
              Basis: {MINUS}30-%-Aktienmarkt-Crash ({MINUS}{formatEuro(customCrash.totalDropEuro)})
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between text-[#efe7dd]/80">
                <span>So teilst du dein <strong>Geld</strong> auf</span>
                <span className="tabular-nums text-[#efe7dd]/55">100&nbsp;%</span>
              </div>
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/[0.06]">
                {blocks.map((b) => {
                  const pct = ((customAlloc[b.id] ?? 0) / Math.max(1, customTotalPct)) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={`money-${b.id}`}
                      title={`${b.name}: ${formatPercent(pct, 1)} Geld`}
                      style={{ width: `${pct}%`, backgroundColor: b.color }}
                      className="h-full transition-all duration-300 border-r border-[#0e0d0d]/50 last:border-r-0"
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[#efe7dd]/80">
                <span>So verteilt sich dein <strong>Crash-Verlust</strong> bei {MINUS}30&nbsp;% Markt</span>
                <span className="tabular-nums text-[#efe7dd]/55">100&nbsp;%</span>
              </div>
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-white/[0.06]">
                {customCrash.totalDropEuro > 0 ? (
                  blocks.map((b) => {
                    const lossPct = customCrash.byId[b.id]?.shareOfLossPct ?? 0;
                    if (lossPct <= 0) return null;
                    return (
                      <div
                        key={`risk-${b.id}`}
                        title={`${b.name}: ${formatPercent(lossPct, 1, 1)} vom Crash-Verlust`}
                        style={{ width: `${lossPct}%`, backgroundColor: b.color }}
                        className="h-full transition-all duration-300 border-r border-[#0e0d0d]/50 last:border-r-0"
                      />
                    );
                  })
                ) : (
                  <div className="flex w-full items-center justify-center text-[10px] text-[#7ab093] font-semibold">
                    0 € Crash-Verlust (100 % Cash)
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile (< lg): kompakte 3-Spalten-Mini-Tabelle (Asset | Geld | Risiko) */}
          <table className="lg:hidden w-full border-collapse text-[11.5px] tabular-nums">
            <thead>
              <tr className="border-b border-white/[0.08] text-[9.5px] uppercase tracking-[0.14em] text-[#efe7dd]/50">
                <th className="pb-1.5 text-left font-semibold">Asset</th>
                <th className="pb-1.5 text-right font-semibold">Geld</th>
                <th className="pb-1.5 text-right font-semibold">Risiko</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {blocks.map((b) => {
                const mPct = ((customAlloc[b.id] ?? 0) / Math.max(1, customTotalPct)) * 100;
                const rPct = customCrash.byId[b.id]?.shareOfLossPct ?? 0;
                if (mPct <= 0 && rPct <= 0) return null;
                const isRiskDriver = riskAha && riskAha.block.id === b.id;
                return (
                  <tr key={`mtbl-${b.id}`}>
                    <td className="py-1.5 pr-2 text-[#efe7dd]/85">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: b.color }} />
                        <span>{b.id === 'reserve' ? 'Inv.-Reserve' : b.shortName}</span>
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-right text-[#efe7dd]/75 whitespace-nowrap">
                      {formatPercent(mPct, 0)}
                    </td>
                    <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                      <strong className={rPct > mPct + 3 ? STATUS_HINT.text : 'text-[#efe7dd]/90'}>
                        {formatPercent(rPct, 1, 1)}
                      </strong>
                      {isRiskDriver && (
                        <span className={`ml-1 text-[10px] font-medium ${STATUS_HINT.text}`}>
                          ({riskAha.ratio.toFixed(1).replace('.', ',')}×)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Desktop (lg+): bisherige Inline-Legende & Aha-Satz */}
          <div className="hidden lg:flex lg:flex-wrap lg:gap-x-3.5 lg:gap-y-1 text-[10.5px] text-[#efe7dd]/[0.68] tabular-nums">
            {blocks.map((b) => {
              const mPct = ((customAlloc[b.id] ?? 0) / Math.max(1, customTotalPct)) * 100;
              const rPct = customCrash.byId[b.id]?.shareOfLossPct ?? 0;
              if (mPct <= 0 && rPct <= 0) return null;
              return (
                <span key={`leg-${b.id}`} className="inline-flex items-center gap-1.5 leading-snug">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: b.color }} />
                  {b.shortName}: {formatPercent(mPct, 0)} →{' '}
                  <strong className={rPct > mPct + 3 ? STATUS_HINT.text : 'text-[#efe7dd]/90'}>
                    {formatPercent(rPct, 1, 1)} Risiko
                  </strong>
                </span>
              );
            })}
          </div>

          {riskAha && (
            <p className="hidden lg:block border-t border-white/[0.06] pt-2 text-[11.5px] leading-relaxed text-[#efe7dd]/80 tabular-nums">
              Beispiel <strong className={STATUS_HINT.text}>{riskAha.block.shortName}</strong>: macht nur{' '}
              <strong>{formatPercent(riskAha.moneyPct, 0)}</strong> deines Geldes aus, erzeugt aber{' '}
              <strong className={STATUS_HINT.text}>{formatPercent(riskAha.lossPct, 1, 1)}</strong> deines
              gesamten Crash-Verlustes (
              {riskAha.ratio >= 1.8 && riskAha.ratio <= 2.15
                ? 'fast doppelt so stark gewichtet'
                : `${riskAha.ratio.toFixed(1).replace('.', ',')}× stärker gewichtet`}
              ).
            </p>
          )}
        </div>
      </div>

      {/* ===== 8-STRATEGIEN EFFIZIENZKURVE & SCHMERZ-LIMIT ===== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7">
          <EfficiencyCurveCard
            points={efficiencyPoints}
            horizonYears={horizonYears}
            maxPainPct={allocMaxPainPct}
            planPresetLabel={
              isAllocEqual(planAlloc, presets.etfs.alloc)
                ? 'ETF-Kern'
                : isAllocEqual(planAlloc, presets.konservativ.alloc)
                  ? 'Sicherheitsfokus'
                  : isAllocEqual(planAlloc, presets.wachstum.alloc)
                    ? 'Wachstum'
                    : null
            }
            onLoadStrategy={applyStrategy}
          />
        </div>
        <div className="xl:col-span-5">
          <PainLimitCard
            maxPainPct={allocMaxPainPct}
            onChangeMaxPainPct={onChangeMaxPainPct}
            startCapital={startCapital}
            targetCapital={targetCapital}
            monthlyNet={monthlyNet}
            safeDropPct={safeBenchCrash.totalDropPct}
            planDropPct={planCrash.totalDropPct}
            customDropPct={customCrash.totalDropPct}
            etf100DropPct={etf100BenchCrash.totalDropPct}
            fitPreviewText={fitPreviewText}
            onFitToLimit={handleFitToLimit}
          />
        </div>
      </div>

      {/* Ruhiger 1-Zeilen-Sprunglink auf Mobil (< lg) zu Zone 03 */}
      <button
        type="button"
        onClick={() => {
          activateMobileZone('stellschrauben-zone-03', { tabKey: 'stellschrauben' });
          window.requestAnimationFrame(() => scrollToZoneWithOffset('stellschrauben-zone-03'));
        }}
        className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/25 bg-[#161413] px-3.5 py-2 text-[12px] font-semibold text-[#e0937a] transition hover:border-[#e0937a]/45 cursor-pointer"
      >
        <span>Detailvergleich &amp; Umsetzung</span>
        <ArrowRight className="h-4 w-4 shrink-0" />
      </button>

      <MobileStickyResultBar
        visibleInZoneId="stellschrauben-zone-02"
        hidden={!hasDiff || Math.abs(Math.round(customEnd) - Math.round(planEnd)) < 1}
        hideWhenVisibleOrPassedSelector="#stellschrauben-compare-table"
        eyebrow="Deine Anpassung"
        value={`${formatEuro(customEnd)} (${Math.round(customEnd) - Math.round(planEnd) > 0 ? '+' : '\u2212'}${formatEuro(Math.abs(Math.round(customEnd) - Math.round(planEnd)))})`}
        tone={
          Math.round(customEnd) - Math.round(planEnd) > 0
            ? 'positive'
            : 'caution'
        }
        actionLabel="Vergleich ↓"
        onAction={() => scrollToZoneWithOffset('stellschrauben-compare-table')}
      />
      </MobileZonePanel>

      <MobileZonePanel zoneId="stellschrauben-zone-03" id="stellschrauben-zone-03" className="scroll-mt-28 space-y-6">
      <ZoneHeader num="03" title="Vergleich & Umsetzung" className="pt-2" />
      {/* ===== VERGLEICHSTABELLE (10 KENNZAHLEN) + VERLAUFSVERGLEICH + 4 KARTEN ===== */}
      <div id="stellschrauben-compare-table" className={`scroll-mt-28 wb-card overflow-hidden ${SURFACE_LEDGER}`}>
        <div className="border-b border-white/[0.09] px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="wb-print-ink font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Aktueller Plan vs. Deine Anpassung
            </h3>
            {allocSnapshotA && (
              <span className={`text-[11px] font-semibold ${STATUS_POSITIVE.text}`}>
                inkl. „Vergleich A“
              </span>
            )}
          </div>

          {/* 1-Klick-Schnelltest-Leiste + Nominal/Kaufkraft-Toggle */}
          <div className="wb-no-print flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/50">
              Schnell testen:
            </span>
            <div className="grid grid-cols-3 lg:inline-flex gap-1.5 lg:gap-2">
              {([
                {
                  alloc: BENCHMARK_STRATEGIES[1].alloc,
                  mobileLabel: 'Sicherheit',
                  desktopLabel: 'Sicherheitsfokus',
                  hoverCls: 'hover:border-[#7ab093]/45 hover:text-[#7ab093]',
                },
                {
                  alloc: BENCHMARK_STRATEGIES[3].alloc,
                  mobileLabel: '100 % ETF',
                  desktopLabel: '100 % ETF',
                  hoverCls: 'hover:border-[#8aa0b8]/55 hover:text-[#8aa0b8]',
                },
                {
                  alloc: BENCHMARK_STRATEGIES[4].alloc,
                  mobileLabel: 'Wachstum',
                  desktopLabel: 'Wachstum',
                  hoverCls: 'hover:border-[#d8a47f]/55 hover:text-[#d8a47f]',
                },
              ] as const).map((btn) => {
                const isActive = isAllocEqual(customAlloc, btn.alloc);
                return (
                  <button
                    key={btn.desktopLabel}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => applyStrategy(btn.alloc)}
                    className={`min-h-[38px] lg:min-h-[32px] rounded-lg border px-2 lg:px-2.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-[#e0937a]/55 bg-[#e0937a]/10 text-[#efe7dd]'
                        : `border-white/10 bg-[#151413] text-[#efe7dd]/80 ${btn.hoverCls}`
                    }`}
                  >
                    <span className="lg:hidden">{btn.mobileLabel}</span>
                    <span className="hidden lg:inline">{btn.desktopLabel}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="grid grid-cols-2 flex-1 lg:inline-flex rounded-lg border border-white/10 bg-[#0d0c0c] p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeAdjustInflation(false)}
                  className={`min-h-[36px] lg:min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    !adjustInflation ? 'bg-[#e0937a]/20 text-[#e0937a]' : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                  }`}
                >
                  Nominal
                </button>
                <button
                  type="button"
                  onClick={() => onChangeAdjustInflation(true)}
                  className={`min-h-[36px] lg:min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    adjustInflation ? 'bg-[#e0937a]/20 text-[#e0937a]' : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                  }`}
                >
                  Kaufkraft ({(inflationRate * 100).toFixed(1).replace('.', ',').replace(',0', '')}&nbsp;%)
                </button>
              </div>
              <InfoTooltip
                title="Kaufkraft (Inflation)"
                text="Rechnet alle nominalen Werte bei gleichbleibender Sparrate mit 2 % Inflation p. a. auf heutige Kaufkraft herunter."
              />
            </div>
          </div>
        </div>

        {/* Info-Zeile wenn Plan & Anpassung exakt gleich sind */}
        {!hasDiff && (
          <div className="border-b border-white/[0.06] bg-[#141211]/70 px-4 sm:px-5 py-2.5 text-xs text-[#efe7dd]/[0.68]">
            Regler verschieben oder „100&nbsp;% ETF“ antippen, um gegen deinen Plan zu vergleichen.
          </div>
        )}

        {/* OFFENER OBERER TEIL (Rendite & Risiko · Zeilen 1–3) */}
        {/* Mobile (< sm): kompakte divide-y-Zeilen (Kernzeile 1 + optional Details) */}
        <div className="sm:hidden divide-y divide-white/[0.06] border-t border-white/[0.06] tabular-nums">
          <div className="bg-[#141211] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/85">
            Rendite &amp; Risiko
          </div>
          {[
            {
              key: 'ret',
              label: 'Rendite p. a.',
              core: true,
              plan: formatPercent(planReturn, 2, 2),
              snapA: allocSnapshotA ? formatPercent(snapAReturn ?? 0, 2, 2) : null,
              custom: formatPercent(customReturn, 2, 2),
              diffText:
                Math.abs(dReturn) < 0.005
                  ? '—'
                  : `${dReturn > 0 ? '+' : MINUS}${Math.abs(dReturn).toFixed(2).replace('.', ',')}\u00a0%`,
              tone: dReturn > 0.005 ? ('pos' as const) : dReturn < -0.005 ? ('neg' as const) : ('neutral' as const),
            },
            {
              key: 'yield',
              label: 'Start-Ertrag / Jahr',
              core: false,
              plan: formatEuro((startCapital * planReturn) / 100),
              snapA: allocSnapshotA ? formatEuro((startCapital * (snapAReturn ?? 0)) / 100) : null,
              custom: formatEuro((startCapital * customReturn) / 100),
              diffText: Math.abs(dStartYield) < 1 ? '—' : formatSignedEuro(dStartYield),
              tone: dStartYield > 0 ? ('pos' as const) : dStartYield < 0 ? ('neg' as const) : ('neutral' as const),
            },
            {
              key: 'inv',
              label: 'Investitionsquote',
              core: false,
              plan: `${planInvestShare}\u00a0%`,
              snapA: allocSnapshotA ? `${snapAInvestShare}\u00a0%` : null,
              custom: `${customInvestShare}\u00a0%`,
              diffText: dInvest === 0 ? '—' : `${dInvest > 0 ? '+' : MINUS}${Math.abs(dInvest)}\u00a0%`,
              tone: dInvest > 0 ? ('pos' as const) : dInvest < 0 ? ('neg' as const) : ('neutral' as const),
            },
          ]
            .filter((row) => row.core || showAllCompareMobile)
            .map((row) => (
              <div key={row.key} className="px-3.5 py-2 space-y-0.5">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="font-medium text-[#efe7dd]/[0.88] truncate">{row.label}</span>
                  <DiffCell text={row.diffText} tone={row.tone} />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#efe7dd]/60">
                    Plan: <strong className="text-[#efe7dd]/90">{row.plan}</strong>
                  </span>
                  {row.snapA && (
                    <span className={STATUS_POSITIVE.text}>
                      A: <strong>{row.snapA}</strong>
                    </span>
                  )}
                  <span className="text-[#efe7dd]/60">
                    Neu:{' '}
                    <strong className={row.diffText === '—' ? 'text-[#efe7dd]/65' : 'text-[#e0937a]'}>
                      {row.custom}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
            <colgroup>
              <col className="w-[44%]" />
              <col />
              {allocSnapshotA && <col />}
              <col />
              <col className="w-[15%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-white/[0.09] bg-[#100f0f] text-left text-[11px] uppercase tracking-wider text-[#efe7dd]/60">
                <th className="px-4 py-3 font-semibold">Kennzahl</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Plan</th>
                {allocSnapshotA && (
                  <th className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                    Vergleich A
                  </th>
                )}
                <th className="px-4 py-3 text-right font-semibold text-[#e0937a] wb-print-accent whitespace-nowrap">
                  Anpassung
                </th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Differenz</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              <tr className="bg-[#141211]">
                <td
                  colSpan={allocSnapshotA ? 5 : 4}
                  className="px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/85"
                >
                  Rendite &amp; Risiko
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                  <span className="inline-flex items-center gap-1.5">
                    <span>Erwartete Rendite p. a.</span>
                    <InfoTooltip
                      title="Erwartete Rendite p. a."
                      text="Gewichteter Durchschnitt der nominalen Rendite-Annahmen deiner Bausteine aus Fundament (vor Steuern und Gebühren)."
                    />
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">{formatPercent(planReturn, 2, 2)}</td>
                {allocSnapshotA && (
                  <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                    {formatPercent(snapAReturn ?? 0, 2, 2)}
                  </td>
                )}
                <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                  {formatPercent(customReturn, 2, 2)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <DiffCell
                    text={
                      Math.abs(dReturn) < 0.005
                        ? '—'
                        : `${dReturn > 0 ? '+' : MINUS}${Math.abs(dReturn).toFixed(2).replace('.', ',')}\u00a0%`
                    }
                    tone={dReturn > 0.005 ? 'pos' : dReturn < -0.005 ? 'neg' : 'neutral'}
                  />
                </td>
              </tr>

              <tr className="bg-[#161514]/70">
                <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                  <span className="inline-flex items-center gap-1.5">
                    <span>Jährl. Durchschnittsertrag (Start)</span>
                    <InfoTooltip
                      title="Start-Ertrag pro Jahr"
                      text="Was dein heutiges Startkapital rein rechnerisch in einem Durchschnittsjahr erwirtschaften würde — vor Zinseszins."
                    />
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  {formatEuro((startCapital * planReturn) / 100)}
                </td>
                {allocSnapshotA && (
                  <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                    {formatEuro((startCapital * (snapAReturn ?? 0)) / 100)}
                  </td>
                )}
                <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                  {formatEuro((startCapital * customReturn) / 100)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <DiffCell
                    text={Math.abs(dStartYield) < 1 ? '—' : formatSignedEuro(dStartYield)}
                    tone={dStartYield > 0 ? 'pos' : dStartYield < 0 ? 'neg' : 'neutral'}
                  />
                </td>
              </tr>

              <tr>
                <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                  <span className="inline-flex items-center gap-1.5">
                    <span>Investitionsquote</span>
                    <InfoTooltip
                      title="Investitionsquote"
                      text="Anteil deines Depots, der langfristig in Wachstums-Anlagen arbeitet (ETFs, Einzelaktien und Krypto)."
                    />
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">{planInvestShare}&nbsp;%</td>
                {allocSnapshotA && (
                  <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                    {snapAInvestShare}&nbsp;%
                  </td>
                )}
                <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                  {customInvestShare}&nbsp;%
                </td>
                <td className="px-4 py-2.5 text-right">
                  <DiffCell
                    text={dInvest === 0 ? '—' : `${dInvest > 0 ? '+' : MINUS}${Math.abs(dInvest)}\u00a0%`}
                    tone={dInvest > 0 ? 'pos' : dInvest < 0 ? 'neg' : 'neutral'}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* GESPERRTER UNTERER TEIL (7 weitere Investor-Kennzahlen + Chart + 4 Karten + Ampel) */}
        {renderLockedSection(
          <>
            {/* Mobile (< sm): 3 weitere Kernzeilen direkt sichtbar + Rest hinter „Alle 10 Kennzahlen anzeigen“ */}
            <div className="sm:hidden border-t border-white/[0.06] tabular-nums">
              <div className="divide-y divide-white/[0.06]">
                {[
                  {
                    kind: 'row' as const,
                    key: 'stress',
                    core: true,
                    label: `Rückgang (${MINUS}30\u00a0% Markt)`,
                    plan: `${MINUS}${formatPercent(planCrash.totalDropPct, 1, 1)}`,
                    snapA: allocSnapshotA && snapACrash ? `${MINUS}${formatPercent(snapACrash.totalDropPct, 1, 1)}` : null,
                    custom: `${MINUS}${formatPercent(customCrash.totalDropPct, 1, 1)}`,
                    diffText:
                      Math.abs(dStressPct) < 0.05
                        ? '—'
                        : `${dStressPct > 0 ? '+' : MINUS}${Math.abs(dStressPct).toFixed(1).replace('.', ',')}\u00a0Pkt.`,
                    tone: dStressPct < -0.05 ? ('pos' as const) : dStressPct > 0.05 ? ('neg' as const) : ('neutral' as const),
                  },
                  {
                    kind: 'row' as const,
                    key: 'targetCrash',
                    core: false,
                    label: `Crash-Schmerz (${formatAxisK(targetCapital)})`,
                    plan: `${MINUS}${formatEuro(planTargetCrashEuro)}`,
                    snapA: allocSnapshotA && snapATargetCrashEuro !== null ? `${MINUS}${formatEuro(snapATargetCrashEuro)}` : null,
                    custom: `${MINUS}${formatEuro(customTargetCrashEuro)}`,
                    diffText: dTargetCrash === 0 ? '—' : formatSignedEuro(dTargetCrash),
                    tone: dTargetCrash < 0 ? ('pos' as const) : dTargetCrash > 0 ? ('neg' as const) : ('neutral' as const),
                  },
                  {
                    kind: 'row' as const,
                    key: 'eff',
                    core: false,
                    label: 'Rendite / 1\u00a0% Risiko',
                    plan: `${planEfficiency.toFixed(2).replace('.', ',')} %`,
                    snapA: allocSnapshotA && snapAEfficiency !== null ? `${snapAEfficiency.toFixed(2).replace('.', ',')} %` : null,
                    custom: `${customEfficiency.toFixed(2).replace('.', ',')} %`,
                    diffText:
                      Math.abs(dEfficiency) < 0.005
                        ? '—'
                        : `${dEfficiency > 0 ? '+' : MINUS}${Math.abs(dEfficiency).toFixed(2).replace('.', ',')}`,
                    tone: dEfficiency > 0.005 ? ('pos' as const) : dEfficiency < -0.005 ? ('neg' as const) : ('neutral' as const),
                  },
                  { kind: 'header' as const, key: 'h-wealth', core: true, label: 'Vermögen & Ziel' },
                  {
                    kind: 'row' as const,
                    key: 'end',
                    core: true,
                    label: `Endwert (${horizonYears} J.)`,
                    plan: formatEuro(planEnd),
                    snapA: allocSnapshotA && snapAEnd !== null ? formatEuro(snapAEnd) : null,
                    custom: formatEuro(customEnd),
                    diffText: Math.abs(dEnd) < 1 ? '—' : formatSignedEuro(dEnd),
                    tone: dEnd > 0 ? ('pos' as const) : dEnd < 0 ? ('neg' as const) : ('neutral' as const),
                  },
                  {
                    kind: 'row' as const,
                    key: 'goal',
                    core: true,
                    label: `Zielkapital (${formatAxisK(targetCapital)})`,
                    plan: formatGoalText(planGoalY),
                    snapA: allocSnapshotA ? formatGoalText(snapAGoalY) : null,
                    custom: formatGoalText(customGoalY),
                    diffText:
                      dGoal === null || Math.abs(dGoal) < 0.05
                        ? '—'
                        : `${dGoal > 0 ? '+' : MINUS}${Math.abs(dGoal).toFixed(1).replace('.', ',')}\u00a0J.`,
                    tone:
                      dGoal !== null && dGoal < -0.05
                        ? ('pos' as const)
                        : dGoal !== null && dGoal > 0.05
                          ? ('neg' as const)
                          : ('neutral' as const),
                  },
                  {
                    kind: 'row' as const,
                    key: 'double',
                    core: false,
                    label: 'Verdopplungszeit',
                    plan: `${planDoubling.toFixed(1).replace('.', ',')} J.`,
                    snapA: allocSnapshotA && snapADoubling !== null ? `${snapADoubling.toFixed(1).replace('.', ',')} J.` : null,
                    custom: `${customDoubling.toFixed(1).replace('.', ',')} J.`,
                    diffText:
                      Math.abs(dDouble) < 0.05
                        ? '—'
                        : `${dDouble > 0 ? '+' : MINUS}${Math.abs(dDouble).toFixed(1).replace('.', ',')}\u00a0J.`,
                    tone: dDouble < -0.05 ? ('pos' as const) : dDouble > 0.05 ? ('neg' as const) : ('neutral' as const),
                  },
                  { kind: 'header' as const, key: 'h-withdraw', core: false, label: 'Entnahme' },
                  {
                    kind: 'row' as const,
                    key: 'withdraw',
                    core: false,
                    label: '4-%-Entnahme (vor St.)',
                    plan: `${formatEuro(planWithdrawMonthly)}/Mt.`,
                    snapA: allocSnapshotA && snapAWithdrawMonthly !== null ? `${formatEuro(snapAWithdrawMonthly)}/Mt.` : null,
                    custom: `${formatEuro(customWithdrawMonthly)}/Mt.`,
                    diffText: Math.abs(dWithdraw) < 1 ? '—' : formatSignedEuro(dWithdraw),
                    tone: dWithdraw > 0 ? ('pos' as const) : dWithdraw < 0 ? ('neg' as const) : ('neutral' as const),
                  },
                ]
                  .filter((item) => item.core || showAllCompareMobile)
                  .map((item) =>
                    item.kind === 'header' ? (
                      <div
                        key={item.key}
                        className="bg-[#141211] px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/85"
                      >
                        {item.label}
                      </div>
                    ) : (
                      <div key={item.key} className="px-3.5 py-2 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="font-medium text-[#efe7dd]/[0.88] truncate">{item.label}</span>
                          <DiffCell text={item.diffText} tone={item.tone} />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#efe7dd]/60 truncate">
                            Plan: <strong className="text-[#efe7dd]/90">{item.plan}</strong>
                          </span>
                          {item.snapA && (
                            <span className={`${STATUS_POSITIVE.text} shrink-0`}>
                              A: <strong>{item.snapA}</strong>
                            </span>
                          )}
                          <span className="text-[#efe7dd]/60 truncate">
                            Neu:{' '}
                            <strong className={item.diffText === '—' ? 'text-[#efe7dd]/65' : 'text-[#e0937a]'}>
                              {item.custom}
                            </strong>
                          </span>
                        </div>
                      </div>
                    )
                  )}
              </div>

              <button
                type="button"
                aria-expanded={showAllCompareMobile}
                onClick={() => setShowAllCompareMobile((v) => !v)}
                className="wb-no-print flex min-h-[42px] w-full items-center justify-center gap-1.5 border-t border-white/[0.08] bg-[#121010] px-3 text-[11.5px] font-semibold text-[#e0937a] cursor-pointer"
              >
                <span>{showAllCompareMobile ? 'Weniger Kennzahlen anzeigen' : 'Alle 10 Kennzahlen anzeigen'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    showAllCompareMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
                <colgroup>
                  <col className="w-[44%]" />
                  <col />
                  {allocSnapshotA && <col />}
                  <col />
                  <col className="w-[15%]" />
                </colgroup>
                <tbody className="divide-y divide-white/[0.06]">
                  <tr className="bg-[#161514]/70">
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Rückgang im Stresstest ({MINUS}30&nbsp;% Markt)</span>
                        <InfoTooltip
                          title="Exakt synchron zu Tab 08 Stresstest"
                          text="Notgroschen & Investitions-Reserve 0,00×, ETFs 1,00×, Einzelaktien 1,15× und Krypto 1,60× — auf den Euro identisch zu Tab 08."
                        />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {MINUS}{formatPercent(planCrash.totalDropPct, 1, 1)} / {MINUS}{formatEuro(planCrash.totalDropEuro)}
                    </td>
                    {allocSnapshotA && snapACrash && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {MINUS}{formatPercent(snapACrash.totalDropPct, 1, 1)} / {MINUS}{formatEuro(snapACrash.totalDropEuro)}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {MINUS}{formatPercent(customCrash.totalDropPct, 1, 1)} / {MINUS}{formatEuro(customCrash.totalDropEuro)}
                    </td>
                    <td className="px-4 py-2.5 text-right" title={dStressEuro === 0 ? undefined : `${formatEuro(Math.abs(dStressEuro))} ${dStressEuro < 0 ? 'weniger Verlust' : 'mehr Verlust'}`}>
                      <DiffCell
                        text={
                          Math.abs(dStressPct) < 0.05
                            ? '—'
                            : `${dStressPct > 0 ? '+' : MINUS}${Math.abs(dStressPct).toFixed(1).replace('.', ',')}\u00a0Pkt.`
                        }
                        tone={dStressPct < -0.05 ? 'pos' : dStressPct > 0.05 ? 'neg' : 'neutral'}
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Crash-Schmerz auf Zielkapital ({formatEuro(targetCapital)})</span>
                        <InfoTooltip
                          title="Buchverlust am großen Depot"
                          text="Zeigt ehrlich, wie groß ein −30-%-Aktienmarkt-Crash in Euro ausfällt, sobald du dein Zielkapital erreicht hast."
                        />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {MINUS}{formatEuro(planTargetCrashEuro)}
                    </td>
                    {allocSnapshotA && snapATargetCrashEuro !== null && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {MINUS}{formatEuro(snapATargetCrashEuro)}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {MINUS}{formatEuro(customTargetCrashEuro)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <DiffCell
                        text={dTargetCrash === 0 ? '—' : formatSignedEuro(dTargetCrash)}
                        tone={dTargetCrash < 0 ? 'pos' : dTargetCrash > 0 ? 'neg' : 'neutral'}
                      />
                    </td>
                  </tr>

                  <tr className="bg-[#161514]/70">
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Rendite pro 1&nbsp;% Crash-Risiko</span>
                        <InfoTooltip
                          title="Einfache Effizienz-Kennzahl"
                          text="Erwartete Jahresrendite geteilt durch den prozentualen Rückgang im −30-%-Crash. Höher heißt: mehr erwarteter Ertrag je Prozent Schmerz."
                        />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {planEfficiency.toFixed(2).replace('.', ',')} % p. a.
                    </td>
                    {allocSnapshotA && snapAEfficiency !== null && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {snapAEfficiency.toFixed(2).replace('.', ',')} % p. a.
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {customEfficiency.toFixed(2).replace('.', ',')} % p. a.
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <DiffCell
                        text={
                          Math.abs(dEfficiency) < 0.005
                            ? '—'
                            : `${dEfficiency > 0 ? '+' : MINUS}${Math.abs(dEfficiency).toFixed(2).replace('.', ',')}`
                        }
                        tone={dEfficiency > 0.005 ? 'pos' : dEfficiency < -0.005 ? 'neg' : 'neutral'}
                      />
                    </td>
                  </tr>

                  <tr className="bg-[#141211]">
                    <td
                      colSpan={allocSnapshotA ? 5 : 4}
                      className="px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/85"
                    >
                      Vermögen &amp; Ziel
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>
                          Endwert nach {horizonYears} J. ({adjustInflation ? 'real' : 'nominal'})
                        </span>
                        <InfoTooltip
                          title="Endwert vor Steuern"
                          text={
                            adjustInflation
                              ? 'Bereinigt um die gewählte Inflation — zeigt die heutige Kaufkraft.'
                              : 'Nominaler Betrag ohne Inflationsabzug — vor Abgeltungssteuer.'
                          }
                        />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">{formatEuro(planEnd)}</td>
                    {allocSnapshotA && snapAEnd !== null && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {formatEuro(snapAEnd)}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {formatEuro(customEnd)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <DiffCell
                        text={Math.abs(dEnd) < 1 ? '—' : formatSignedEuro(dEnd)}
                        tone={dEnd > 0 ? 'pos' : dEnd < 0 ? 'neg' : 'neutral'}
                      />
                    </td>
                  </tr>

                  <tr className="bg-[#161514]/70">
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Zielkapital ({formatEuro(targetCapital)}) erreicht in</span>
                        <InfoTooltip
                          title="Zeitpunkt des Zielkapitals"
                          text="Monatlich simuliert mit deinem Startdepot, deiner aktuellen Sparrate, Spar-Dynamik und dem jeweiligen Rendite-Mix."
                        />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">{formatGoalText(planGoalY)}</td>
                    {allocSnapshotA && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {formatGoalText(snapAGoalY)}
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {formatGoalText(customGoalY)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <DiffCell
                        text={
                          dGoal === null || Math.abs(dGoal) < 0.05
                            ? '—'
                            : `${dGoal > 0 ? '+' : MINUS}${Math.abs(dGoal).toFixed(1).replace('.', ',')}\u00a0J.`
                        }
                        tone={
                          dGoal !== null && dGoal < -0.05
                            ? 'pos'
                            : dGoal !== null && dGoal > 0.05
                              ? 'neg'
                              : 'neutral'
                        }
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Verdopplungszeit (ohne Sparrate)</span>
                        <InfoTooltip title="Exakt vs. 72er-Regel" text={doublingNote} />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {planDoubling.toFixed(1).replace('.', ',')} Jahre (exakt)
                    </td>
                    {allocSnapshotA && snapADoubling !== null && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {snapADoubling.toFixed(1).replace('.', ',')} Jahre (exakt)
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {customDoubling.toFixed(1).replace('.', ',')} Jahre (exakt)
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <DiffCell
                        text={
                          Math.abs(dDouble) < 0.05
                            ? '—'
                            : `${dDouble > 0 ? '+' : MINUS}${Math.abs(dDouble).toFixed(1).replace('.', ',')}\u00a0J.`
                        }
                        tone={dDouble < -0.05 ? 'pos' : dDouble > 0.05 ? 'neg' : 'neutral'}
                      />
                    </td>
                  </tr>

                  <tr className="bg-[#141211]">
                    <td
                      colSpan={allocSnapshotA ? 5 : 4}
                      className="px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/85"
                    >
                      Entnahme
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-2.5 text-[#efe7dd]/[0.82]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>Geschätzte 4-%-Entnahme (vor St.)</span>
                        <InfoTooltip
                          title="Grobe 4-%-Faustregel (vor Steuern)"
                          text="Teilt 4 % des erwarteten Endwerts durch 12 Monate. Für exakte Entnahmeplanung inkl. Rentenlücke nutze Tab 10 „Entnahme & Rente“."
                        />
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {formatEuro(planWithdrawMonthly)}/Mt.
                    </td>
                    {allocSnapshotA && snapAWithdrawMonthly !== null && (
                      <td className={`px-4 py-2.5 text-right whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                        {formatEuro(snapAWithdrawMonthly)}/Mt.
                      </td>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                      {formatEuro(customWithdrawMonthly)}/Mt.
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <DiffCell
                        text={Math.abs(dWithdraw) < 1 ? '—' : formatSignedEuro(dWithdraw)}
                        tone={dWithdraw > 0 ? 'pos' : dWithdraw < 0 ? 'neg' : 'neutral'}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Dual-Line SVG VERLAUFSVERGLEICH inkl. Zielkapital-Linie */}
            <div className="border-t border-white/[0.09] bg-[#100f0f] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-white/[0.07] text-[11px]">
                <h4 className="font-bold uppercase tracking-[0.16em] text-[#efe7dd]/80 leading-snug">
                  Verlaufsvergleich ({horizonYears} Jahre · {adjustInflation ? 'real' : 'nominal'})
                </h4>
                <div className="flex flex-wrap items-center gap-3.5">
                  <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75">
                    <span className="w-4 border-t-2 border-dashed border-[#efe7dd]/65" /> Plan
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                    <span className="h-0.5 w-4 bg-[#e0937a]" /> Anpassung
                  </span>
                  {showTargetLine && (
                    <span className={`inline-flex items-center gap-1.5 ${STATUS_POSITIVE.text}`}>
                      <span className="w-4 border-t border-dashed border-[#7ab093]" /> Ziel {formatAxisK(targetCapital)}
                    </span>
                  )}
                  {!hasDiff && (
                    <span className="rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/70 whitespace-nowrap">
                      Plan = Anpassung
                    </span>
                  )}
                </div>
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11.5px] tabular-nums ${SURFACE_RULE}`}>
                <span className="font-semibold text-[#efe7dd]">
                  {BASE_YEAR + activePoint.year} · Alter {age + activePoint.year}
                  {activePoint.year === 0 ? ' (Heute)' : ` (Jahr ${activePoint.year})`}
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[#efe7dd]/80">
                  <span>Plan: <strong>{formatEuro(activePoint.plan)}</strong></span>
                  <span>
                    Anpassung: <strong className="text-[#e0937a]">{formatEuro(activePoint.custom)}</strong>
                  </span>
                  <span>
                    Unterschied:{' '}
                    <strong
                      className={
                        activeDelta > 0
                          ? STATUS_POSITIVE.text
                          : activeDelta < 0
                            ? STATUS_CAUTION.text
                            : 'text-[#efe7dd]/65'
                      }
                    >
                      {activeDelta === 0 ? '±0 €' : formatSignedEuro(activeDelta)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-[3.6rem_1fr] sm:grid-cols-[4.2rem_1fr] gap-2">
                <div className="relative text-right text-[10px] text-[#b8afa6] tabular-nums select-none">
                  {compareYAxis.ticks.map((t) => (
                    <span
                      key={t}
                      style={{ top: `${(toCmpY(t) / cmpH) * 100}%` }}
                      className="absolute right-0 -translate-y-1/2 leading-none whitespace-nowrap"
                    >
                      {formatAxisK(t)}
                    </span>
                  ))}
                </div>

                <div className="min-w-0">
                  <svg
                    viewBox={`0 0 ${cmpW} ${cmpH}`}
                    className="block h-auto w-full select-none cursor-crosshair overflow-visible"
                    role="img"
                    aria-label="Vergleich Aktueller Plan gegen Deine Anpassung"
                    onMouseMove={handleChartPointerMove}
                    onMouseLeave={() => setHoverIdx(null)}
                    onTouchMove={(e) => {
                      const t = e.touches[0];
                      if (!t) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const relX = clamp(t.clientX - rect.left, 0, rect.width);
                      const svgX = (relX / rect.width) * cmpW;
                      const ratio = clamp((svgX - cmpPadL) / Math.max(1, cmpW - cmpPadL - cmpPadR), 0, 1);
                      setHoverIdx(Math.round(ratio * horizonYears));
                    }}
                  >
                    {compareYAxis.ticks.map((v) => (
                      <line
                        key={v}
                        x1={cmpPadL}
                        x2={cmpW - cmpPadR}
                        y1={toCmpY(v)}
                        y2={toCmpY(v)}
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth={1}
                      />
                    ))}

                    {showTargetLine && (
                      <line
                        x1={cmpPadL}
                        x2={cmpW - cmpPadR}
                        y1={toCmpY(targetCapital)}
                        y2={toCmpY(targetCapital)}
                        stroke="rgba(122,176,147,0.6)"
                        strokeWidth={1.3}
                        strokeDasharray="5 4"
                      />
                    )}

                    {Math.abs(dReturn) >= 0.005 &&
                      compareSeries.slice(0, -1).map((p0, idx) => {
                        const p1 = compareSeries[idx + 1];
                        const ahead = p1.custom - p1.plan + (p0.custom - p0.plan) >= 0;
                        const d = `M ${toCmpX(p0.year).toFixed(1)} ${toCmpY(p0.plan).toFixed(1)} L ${toCmpX(p1.year).toFixed(1)} ${toCmpY(p1.plan).toFixed(1)} L ${toCmpX(p1.year).toFixed(1)} ${toCmpY(p1.custom).toFixed(1)} L ${toCmpX(p0.year).toFixed(1)} ${toCmpY(p0.custom).toFixed(1)} Z`;
                        return (
                          <path
                            key={`diff-${p0.year}`}
                            d={d}
                            fill={ahead ? 'rgba(122,176,147,0.20)' : 'rgba(201,106,97,0.20)'}
                            stroke="none"
                          />
                        );
                      })}

                    <path
                      d={buildCmpPath((p) => p.plan)}
                      fill="none"
                      stroke="rgba(239,231,221,0.6)"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                    />
                    <path
                      d={buildCmpPath((p) => p.custom)}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth={2.6}
                    />

                    {hoverIdx !== null && compareSeries[hoverIdx] && (
                      <g>
                        <line
                          x1={toCmpX(activePoint.year)}
                          x2={toCmpX(activePoint.year)}
                          y1={cmpPadT}
                          y2={cmpH - cmpPadB}
                          stroke="rgba(239,231,221,0.3)"
                          strokeWidth={1.2}
                          strokeDasharray="3 3"
                        />
                        <circle cx={toCmpX(activePoint.year)} cy={toCmpY(activePoint.plan)} r={4} fill="#efe7dd" stroke="#121010" strokeWidth={1.5} />
                        <circle cx={toCmpX(activePoint.year)} cy={toCmpY(activePoint.custom)} r={4.5} fill="#e0937a" stroke="#121010" strokeWidth={1.5} />
                      </g>
                    )}
                  </svg>
                </div>

                <div aria-hidden="true" />
                <div className="relative h-8 text-[10px] text-[#b8afa6] tabular-nums select-none">
                  {xTicksYears.map((yr, idx) => {
                    const pct = (toCmpX(yr) / cmpW) * 100;
                    const isFirst = idx === 0;
                    const isLast = idx === xTicksYears.length - 1;
                    const isMid = idx === Math.floor(xTicksYears.length / 2);
                    const alignCls = isFirst
                      ? 'translate-x-0 text-left'
                      : isLast
                        ? '-translate-x-full text-right'
                        : '-translate-x-1/2 text-center';
                    const mobileCls = isFirst || isLast || isMid ? 'block' : 'hidden sm:block';
                    return (
                      <div
                        key={yr}
                        style={{ left: `${pct}%` }}
                        className={`absolute top-0 leading-tight whitespace-nowrap ${alignCls} ${mobileCls}`}
                      >
                        <span className="block font-medium text-[#efe7dd]/80">{BASE_YEAR + yr}</span>
                        <span className="block text-[9.5px] text-[#efe7dd]/50">Alter {age + yr}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4 Kombi-Karten — mobil kompakt 2×2, ALLE mit InfoTooltip + % UND € */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-2.5 pt-2 border-t border-white/[0.08] text-[10.5px] lg:text-[11px] tabular-nums">
                <div className={`${SURFACE_DATA} rounded-xl px-2.5 py-2 lg:px-3 lg:py-2.5 space-y-1 min-w-0`}>
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-[9.5px] lg:text-[10px] uppercase tracking-wider leading-tight text-[#efe7dd]/[0.58]">
                      Einzelaktien-Anteil
                    </span>
                    <span className="shrink-0">
                      <InfoTooltip
                        title="Einzelaktien-Anteil"
                        text="Direkte Beteiligungen an einzelnen Firmen. Höheres Einzelrisiko als ein breiter ETF."
                      />
                    </span>
                  </div>
                  <div className="text-[#efe7dd]/[0.68] leading-snug">
                    Plan: {planEinzelaktien}&nbsp;% ({formatEuro((startCapital * planEinzelaktien) / Math.max(1, planTotalPct))})
                  </div>
                  <strong className={`block leading-snug ${customEinzelaktien === planEinzelaktien ? 'text-[#efe7dd]/65' : 'text-[#e0937a]'}`}>
                    Neu: {customEinzelaktien}&nbsp;% ({formatEuro((startCapital * customEinzelaktien) / Math.max(1, customTotalPct))})
                  </strong>
                </div>

                <div className={`${SURFACE_DATA} rounded-xl px-2.5 py-2 lg:px-3 lg:py-2.5 space-y-1 min-w-0`}>
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-[9.5px] lg:text-[10px] uppercase tracking-wider leading-tight text-[#efe7dd]/[0.58]">
                      Krypto &amp; Einzelaktien
                    </span>
                    <span className="shrink-0">
                      <InfoTooltip
                        title="Konzentrierte Beimischungen"
                        text="Summe aus Krypto und Einzelaktien. Bis 20 % gilt als breit gestreut, 21–35 % als fokussiert."
                      />
                    </span>
                  </div>
                  <div className="text-[#efe7dd]/[0.68] leading-snug">
                    Plan: {planSatellites}&nbsp;% ({formatEuro((startCapital * planSatellites) / Math.max(1, planTotalPct))})
                  </div>
                  <strong className={`block leading-snug ${customSatellites === planSatellites ? 'text-[#efe7dd]/65' : customSatellites > 35 ? STATUS_CAUTION.text : customSatellites > 20 ? STATUS_HINT.text : 'text-[#e0937a]'}`}>
                    Neu: {customSatellites}&nbsp;% ({formatEuro((startCapital * customSatellites) / Math.max(1, customTotalPct))})
                  </strong>
                </div>

                <div className={`${SURFACE_DATA} rounded-xl px-2.5 py-2 lg:px-3 lg:py-2.5 space-y-1 min-w-0`}>
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-[9.5px] lg:text-[10px] uppercase tracking-wider leading-tight text-[#efe7dd]/[0.58]">
                      Stabilitäts-Puffer
                    </span>
                    <span className="shrink-0">
                      <InfoTooltip
                        title="Stabilitäts-Puffer (Cash)"
                        text="Summe aus unantastbarem Notgroschen und Investitions-Reserve. Schwankt im Börsencrash nicht."
                      />
                    </span>
                  </div>
                  <div className="text-[#efe7dd]/[0.68] leading-snug">
                    Plan: {planReserveShare}&nbsp;% ({formatEuro((startCapital * planReserveShare) / Math.max(1, planTotalPct))})
                  </div>
                  <strong className={`block leading-snug ${customReserveShare === planReserveShare ? 'text-[#efe7dd]/65' : 'text-[#e0937a]'}`}>
                    Neu: {customReserveShare}&nbsp;% ({formatEuro((startCapital * customReserveShare) / Math.max(1, customTotalPct))})
                  </strong>
                </div>

                <div className={`${SURFACE_DATA} rounded-xl px-2.5 py-2 lg:px-3 lg:py-2.5 space-y-1 min-w-0`}>
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-[9.5px] lg:text-[10px] uppercase tracking-wider leading-tight text-[#efe7dd]/[0.58]">
                      Wachstums-Motor
                    </span>
                    <span className="shrink-0">
                      <InfoTooltip
                        title="Wachstums-Motor"
                        text="Anteil deines Kapitals, der langfristig Rendite erwirtschaftet (ETFs + Einzelaktien + Krypto)."
                      />
                    </span>
                  </div>
                  <div className="text-[#efe7dd]/[0.68] leading-snug">
                    Plan: {planInvestShare}&nbsp;% ({formatEuro((startCapital * planInvestShare) / Math.max(1, planTotalPct))})
                  </div>
                  <strong className={`block leading-snug ${customInvestShare === planInvestShare ? 'text-[#efe7dd]/65' : 'text-[#e0937a]'}`}>
                    Neu: {customInvestShare}&nbsp;% ({formatEuro((startCapital * customInvestShare) / Math.max(1, customTotalPct))})
                  </strong>
                </div>
              </div>
            </div>

            {/* Yagibasan-Ampel */}
            <div className="wb-print-bg-soft border-t border-white/[0.09] bg-[#111010] px-4 sm:px-5 py-4 space-y-2.5 text-xs leading-relaxed">
              {customNotgroschenEuro < emergencyTargetEuro && (
                <>
                  {/* Mobil (< lg): genau 1 dynamischer CompactWarningBanner in Zone 03 */}
                  <div className="lg:hidden print:hidden">
                    <CompactWarningBanner
                      tone="caution"
                      summary={`Notgroschen unter Ziel (${formatEuro(customNotgroschenEuro).replace(/\s*€$/, '')} / ${formatEuro(emergencyTargetEuro)})`}
                      defaultOpenMobile={false}
                    >
                      <div className="space-y-2">
                        <p>
                          Dein Notgroschen (<strong className="tabular-nums">{formatEuro(customNotgroschenEuro)}</strong>) liegt unter deinem Ziel von{' '}
                          <strong className="tabular-nums">{formatEuro(emergencyTargetEuro)}</strong> — im Aufbau hat Sicherheit Vorrang vor Risiko.
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('fundament')}
                          className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] cursor-pointer"
                        >
                          <span>Notgroschen in Fundament anpassen</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </CompactWarningBanner>
                  </div>
                  {/* Desktop (lg+) & Print: bisherige Zeile */}
                  <div className="hidden lg:flex print:flex flex-wrap items-center justify-between gap-3">
                    <p className={`flex items-start gap-2 wb-print-ink flex-1 min-w-[220px] ${STATUS_CAUTION.text}`}>
                      <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${STATUS_CAUTION.text}`} />
                      <span>
                        <strong>Achtung:</strong> Dein Notgroschen ({formatEuro(customNotgroschenEuro)}) liegt unter deinem Ziel von{' '}
                        <strong className="tabular-nums">{formatEuro(emergencyTargetEuro)}</strong> – im Aufbau hat Sicherheit Vorrang vor Risiko.
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('fundament')}
                      className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
                    >
                      <span>Notgroschen in Fundament anpassen</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </>
              )}

              {customKrypto > 20 && (
                <p className={`flex items-start gap-2 wb-print-ink ${STATUS_HINT.text}`}>
                  <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${STATUS_HINT.text}`} />
                  <span>
                    <strong>Hinweis Krypto:</strong> Mit {customKrypto}&nbsp;% Krypto liegt dein hochvolatiler Anteil sehr hoch. Prüfe, ob du diese Schwankungen ruhig aushältst.
                  </span>
                </p>
              )}

              {customNotgroschenEuro >= emergencyTargetEuro && customKrypto <= 20 && (
                <p className="flex items-start gap-2 text-[#efe7dd]/85 wb-print-muted">
                  <Check className={`mt-0.5 h-4 w-4 shrink-0 ${STATUS_POSITIVE.text}`} />
                  <span>
                    {customReserveShare < 15
                      ? `Dein Notgroschen ist gedeckt, aber mit ${customReserveShare} % Gesamt-Liquidität ist die Anpassung offensiv aufgestellt.`
                      : `Stimmiges Verhältnis: Dein Notgroschen erreicht dein Ziel, Krypto bleibt begrenzt und ${customInvestShare} % arbeiten langfristig für dich.`}
                  </span>
                </p>
              )}
            </div>
          </>
        )}
      </div>
      {/* ===== ZONE 03 · STEUERSCHONEND UMSETZEN & ÜBERNEHMEN ===== */}
      <ImplementationZoneCard
        blocks={blocks}
        planAlloc={planAlloc}
        customAlloc={customAlloc}
        startCapital={startCapital}
        monthlySavings={monthlySavings}
        emergencyTargetEuro={emergencyTargetEuro}
        customNotgroschenEuro={customNotgroschenEuro}
        hasDiff={hasDiff}
        customTotalPct={customTotalPct}
        implementMode={allocImplementMode}
        onChangeImplementMode={onChangeImplementMode}
        onLoadGrowthExample={() => applyStrategy(presets.wachstum.alloc)}
        onApplyToFundament={onApplyPlanToFundament}
        applyMessage={applyPlanMessage}
        canUndoApply={canUndoApplyPlan}
        onUndoApply={onUndoApplyPlan}
        onNavigateTab={onNavigateTab}
      />
      </MobileZonePanel>
    </div>
  );
};
