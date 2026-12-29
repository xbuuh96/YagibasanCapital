import React, { useMemo, useState } from 'react';
import {
  Trash2,
  ArrowRight,
  Plus,
  Check,
  ChevronDown,
} from 'lucide-react';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { QuietSelect } from './QuietSelect';
import {
  clamp,
  formatEuro,
  formatIntegerDE,
  formatPercent,
} from './LebensplanParts';
import type { LifeEvent } from './LebensplanTab';

export type LifeGoalPriority = 'hoch' | 'mittel' | 'optional';
export type GoalFundingMode = 'budget' | 'savings' | 'split';
export type GoalSortBy = 'priority' | 'year';

export interface LifeGoal {
  id: string;
  name: string;
  targetEuro: number;
  savedEuro: number;
  targetYear: number;
  annualReturnPct: number;
  priority: LifeGoalPriority;
  enabled: boolean;
  linkedEventId?: string;
}

export interface SabbaticalConfig {
  months: number;
  fixedCostsMonthly: number;
  extraLivingMonthly: number;
  extraInsuranceMonthly: number;
  bufferPct: number;
  startInYears: number;
}

export interface PartTimeConfig {
  schedulePct: 90 | 80 | 60;
  netLossPct: number;
  startAgeOffset: number;
}

const BASE_YEAR = new Date().getFullYear();

export const DEFAULT_LIFE_GOALS: LifeGoal[] = [
  {
    id: 'goal-wedding',
    name: 'Hochzeit',
    targetEuro: 15000,
    savedEuro: 3000,
    targetYear: BASE_YEAR + 2,
    annualReturnPct: 1.5,
    priority: 'hoch',
    enabled: true,
  },
  {
    id: 'goal-car',
    name: 'Auto / Anschaffung',
    targetEuro: 25000,
    savedEuro: 5000,
    targetYear: BASE_YEAR + 4,
    annualReturnPct: 1.5,
    priority: 'mittel',
    enabled: true,
  },
  {
    id: 'goal-trip',
    name: 'Weltreise / Sabbatical',
    targetEuro: 12000,
    savedEuro: 2500,
    targetYear: BASE_YEAR + 3,
    annualReturnPct: 1.5,
    priority: 'optional',
    enabled: false,
  },
];

const GOAL_TEMPLATES: readonly {
  id: string;
  label: string;
  name: string;
  targetEuro: number;
  yearsOffset: number;
  returnPct: number;
  priority: LifeGoalPriority;
}[] = [
  {
    id: 'tpl-car',
    label: 'Auto (25.000 € · 4 J.)',
    name: 'Auto',
    targetEuro: 25000,
    yearsOffset: 4,
    returnPct: 1.5,
    priority: 'mittel',
  },
  {
    id: 'tpl-wedding',
    label: 'Hochzeit (15.000 € · 2 J.)',
    name: 'Hochzeit',
    targetEuro: 15000,
    yearsOffset: 2,
    returnPct: 1.5,
    priority: 'hoch',
  },
  {
    id: 'tpl-sabbatical',
    label: 'Weltreise (12.000 € · 3 J.)',
    name: 'Weltreise',
    targetEuro: 12000,
    yearsOffset: 3,
    returnPct: 1.5,
    priority: 'optional',
  },
  {
    id: 'tpl-equity',
    label: 'Haus-Eigenkapital (60.000 € · 7 J.)',
    name: 'Haus-Eigenkapital',
    targetEuro: 60000,
    yearsOffset: 7,
    returnPct: 3.0,
    priority: 'hoch',
  },
  {
    id: 'tpl-child',
    label: 'Ausbildung Kind (20.000 € · 15 J.)',
    name: 'Ausbildung Kind',
    targetEuro: 20000,
    yearsOffset: 15,
    returnPct: 7.0,
    priority: 'mittel',
  },
  {
    id: 'tpl-kitchen',
    label: 'Küche / Sanierung (10.000 € · 5 J.)',
    name: 'Küche / Sanierung',
    targetEuro: 10000,
    yearsOffset: 5,
    returnPct: 1.5,
    priority: 'mittel',
  },
];

const PRIORITY_RANK: Record<LifeGoalPriority, number> = {
  hoch: 0,
  mittel: 1,
  optional: 2,
};

const GOAL_BAR_COLORS = [
  'bg-gradient-to-r from-[#c07a63] to-[#e0937a]',
  'bg-[#d8a47f]',
  'bg-[#7ab093]',
  'bg-[#b59f8d]',
  'bg-[#8c6b5f]',
  'bg-[#efe7dd]/55',
];

const GOAL_DOT_COLORS = [
  'bg-[#e0937a]',
  'bg-[#d8a47f]',
  'bg-[#7ab093]',
  'bg-[#b59f8d]',
  'bg-[#8c6b5f]',
  'bg-[#efe7dd]/65',
];

const suggestedReturnForYears = (years: number): number => {
  if (years < 5) return 1.5;
  if (years <= 10) return 3.0;
  return 7.0;
};

const getHorizonBadge = (years: number) => {
  if (years < 5) {
    return {
      label: 'Sicher parken (Tagesgeld / Geldmarkt)',
      hint: 'Kein Börsenrisiko bei < 5 Jahren.',
      cls: STATUS_HINT.pill,
      dot: 'bg-[#d8a47f]',
    };
  }
  if (years <= 10) {
    return {
      label: 'Gemischt / konservativ',
      hint: 'Ca. 3,0 % Orientierung; Risiko vor dem Ziel schrittweise reduzieren.',
      cls: 'border-[#e0937a]/40 bg-[#e0937a]/[0.10] text-[#f3c1ae]',
      dot: 'bg-[#e0937a]',
    };
  }
  return {
    label: 'Langfristig investierbar (z. B. ETF)',
    hint: 'Ca. 7,0 % Orientierung bei über 10 Jahren.',
    cls: STATUS_POSITIVE.pill,
    dot: 'bg-[#7ab093]',
  };
};

// PMT-Berechnung: Nötige monatliche Sparrate bis Zieljahr
const computeMonthlyRateForGoal = (
  targetEuro: number,
  savedEuro: number,
  yearsRemaining: number,
  annualReturnPct: number
): number => {
  const months = Math.max(1, Math.round(yearsRemaining * 12));
  const r = Math.max(0, annualReturnPct) / 100 / 12;
  const fvSaved = Math.max(0, savedEuro) * Math.pow(1 + r, months);
  const gap = Math.max(0, targetEuro - fvSaved);
  if (gap <= 0) return 0;
  if (r <= 0.00001) return gap / months;
  return (gap * r) / (Math.pow(1 + r, months) - 1);
};

export interface LifeGoalsCardProps {
  age: number;
  targetAge: number;
  monthlyNet: number;
  monthlyFixed: number;
  monthlySavings: number;
  lifeEvents?: LifeEvent[];
  lifeGoals: LifeGoal[];
  onChangeLifeGoals: (next: LifeGoal[]) => void;
  goalFundingMode?: GoalFundingMode;
  onChangeGoalFundingMode?: (next: GoalFundingMode) => void;
  goalSortBy?: GoalSortBy;
  onChangeGoalSortBy?: (next: GoalSortBy) => void;
  goalLinkedEventIds?: Record<string, string>;
  onChangeGoalLinkedEventIds?: (next: Record<string, string>) => void;
  onUpsertEventInZone1: (ev: LifeEvent) => void;
  onJumpToEventInZone1?: (eventId: string) => void;
}

export const LifeGoalsCard: React.FC<LifeGoalsCardProps> = ({
  age,
  targetAge,
  monthlyNet,
  monthlyFixed,
  monthlySavings,
  lifeEvents = [],
  lifeGoals,
  onChangeLifeGoals,
  goalFundingMode = 'budget',
  onChangeGoalFundingMode,
  goalSortBy = 'priority',
  onChangeGoalSortBy,
  goalLinkedEventIds = {},
  onChangeGoalLinkedEventIds,
  onUpsertEventInZone1,
  onJumpToEventInZone1,
}) => {
  const currentYear = new Date().getFullYear();
  const [syncedToast, setSyncedToast] = useState<string>('');

  // Lokaler Fallback falls unkontrolliert genutzt
  const [localFundingMode, setLocalFundingMode] = useState<GoalFundingMode>(goalFundingMode);
  const [localSortBy, setLocalSortBy] = useState<GoalSortBy>(goalSortBy);
  const [localLinks, setLocalLinks] = useState<Record<string, string>>(goalLinkedEventIds);

  const fundingMode = onChangeGoalFundingMode ? goalFundingMode : localFundingMode;
  const setFundingMode = (next: GoalFundingMode) =>
    onChangeGoalFundingMode ? onChangeGoalFundingMode(next) : setLocalFundingMode(next);

  const sortBy = onChangeGoalSortBy ? goalSortBy : localSortBy;
  const setSortBy = (next: GoalSortBy) =>
    onChangeGoalSortBy ? onChangeGoalSortBy(next) : setLocalSortBy(next);

  const linkedMap = onChangeGoalLinkedEventIds ? goalLinkedEventIds : localLinks;
  const setLinkedMap = (next: Record<string, string>) =>
    onChangeGoalLinkedEventIds ? onChangeGoalLinkedEventIds(next) : setLocalLinks(next);

  // Neues eigenes Ziel Formular
  const [newGoalName, setNewGoalName] = useState<string>('');
  const [newGoalTarget, setNewGoalTarget] = useState<number>(10000);
  const [newGoalSaved, setNewGoalSaved] = useState<number>(0);
  const [newGoalYear, setNewGoalYear] = useState<number>(currentYear + 4);
  const [newGoalPriority, setNewGoalPriority] = useState<LifeGoalPriority>('mittel');
  const [showAllGoalTemplatesMobile, setShowAllGoalTemplatesMobile] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setSyncedToast(msg);
    window.setTimeout(() => setSyncedToast(''), 3500);
  };

  // --- A) Sparziele & Spartöpfe Berechnungen ---
  const enrichedGoals = useMemo(() => {
    return lifeGoals.map((g, idx) => {
      const yearsRem = Math.max(0.25, g.targetYear - currentYear);
      const openEuro = Math.max(0, g.targetEuro - g.savedEuro);
      const isReached = g.targetEuro > 0 && g.savedEuro >= g.targetEuro;
      const progressPct = g.targetEuro > 0 ? clamp((g.savedEuro / g.targetEuro) * 100, 0, 100) : 0;
      const rawMonthlyNeeded = isReached
        ? 0
        : computeMonthlyRateForGoal(g.targetEuro, g.savedEuro, yearsRem, g.annualReturnPct);
      const monthlyNeeded = Math.round(rawMonthlyNeeded);
      const rawPlusOne = isReached
        ? 0
        : computeMonthlyRateForGoal(g.targetEuro, g.savedEuro, yearsRem + 1, g.annualReturnPct);
      const savePerMonthIfDelayed = Math.max(0, monthlyNeeded - Math.round(rawPlusOne));
      const badge = getHorizonBadge(yearsRem);
      const colorBar = GOAL_BAR_COLORS[idx % GOAL_BAR_COLORS.length];
      const colorDot = GOAL_DOT_COLORS[idx % GOAL_DOT_COLORS.length];
      return {
        goal: g,
        yearsRem,
        openEuro,
        isReached,
        progressPct,
        monthlyNeeded,
        savePerMonthIfDelayed,
        badge,
        colorBar,
        colorDot,
      };
    });
  }, [lifeGoals, currentYear]);

  const activeGoals = enrichedGoals.filter((e) => e.goal.enabled);
  const totalOpenVolume = Math.round(activeGoals.reduce((s, e) => s + e.openEuro, 0));
  const totalMonthlyNeeded = Math.round(activeGoals.reduce((s, e) => s + e.monthlyNeeded, 0));

  // --- Echter 4-Segment-Cashflow ---
  const freeAboveFixed = Math.max(0, monthlyNet - monthlyFixed);
  const freeBudgetAfterSavings = Math.max(0, monthlyNet - monthlyFixed - monthlySavings);

  const cashflow = useMemo(() => {
    const net = Math.max(0, monthlyNet);
    const fix = Math.max(0, monthlyFixed);
    const depotTarget = Math.max(0, monthlySavings);
    const goals = Math.max(0, totalMonthlyNeeded);

    if (fundingMode === 'budget') {
      const depot = depotTarget;
      const everyday = net - fix - depot - goals;
      const pool = Math.max(0, net - fix - depot);
      return {
        fix,
        depot,
        goals,
        everyday,
        pool,
        poolLabel: `Freies Budget: ${formatEuro(pool)}/Mt. (Depot bleibt bei ${formatEuro(depot)})`,
        depotReducedBy: 0,
      };
    }

    if (fundingMode === 'savings') {
      const depot = Math.max(0, depotTarget - goals);
      const overflowFromEveryday = Math.max(0, goals - depotTarget);
      const everyday = net - fix - depotTarget - overflowFromEveryday;
      const pool = depotTarget;
      return {
        fix,
        depot,
        goals,
        everyday,
        pool,
        poolLabel: `Depot-Umschichtung: ${formatEuro(pool)}/Mt. (Freizeit bleibt bis ${formatEuro(pool)} unberührt)`,
        depotReducedBy: Math.max(0, depotTarget - depot),
      };
    }

    // 'split': Aus beidem (Netto - Fix)
    const remainingAfterGoals = net - fix - goals;
    const depot = Math.max(0, Math.min(depotTarget, remainingAfterGoals));
    const everyday = remainingAfterGoals - depot;
    const pool = Math.max(0, net - fix);
    return {
      fix,
      depot,
      goals,
      everyday,
      pool,
      poolLabel: `Gesamtspielraum Netto − Fix: ${formatEuro(pool)}/Mt. (Depot & Alltag teilen den Rest)`,
      depotReducedBy: Math.max(0, depotTarget - depot),
    };
  }, [monthlyNet, monthlyFixed, monthlySavings, totalMonthlyNeeded, fundingMode]);

  // --- Live-Prioritäten-Wasserfall ---
  const waterfallBudget = cashflow.pool;
  const waterfallById = useMemo(() => {
    const ordered = [...activeGoals].sort((a, b) => {
      const pDiff = PRIORITY_RANK[a.goal.priority] - PRIORITY_RANK[b.goal.priority];
      if (pDiff !== 0) return pDiff;
      return a.goal.targetYear - b.goal.targetYear;
    });
    let rem = waterfallBudget;
    const map: Record<
      string,
      { status: 'reached' | 'covered' | 'partial' | 'deferred'; allocated: number; gap: number }
    > = {};
    for (const item of ordered) {
      if (item.isReached || item.monthlyNeeded <= 0) {
        map[item.goal.id] = { status: 'reached', allocated: 0, gap: 0 };
      } else if (rem >= item.monthlyNeeded) {
        rem -= item.monthlyNeeded;
        map[item.goal.id] = { status: 'covered', allocated: item.monthlyNeeded, gap: 0 };
      } else if (rem > 0) {
        const allocated = Math.round(rem);
        map[item.goal.id] = {
          status: 'partial',
          allocated,
          gap: Math.max(0, item.monthlyNeeded - allocated),
        };
        rem = 0;
      } else {
        map[item.goal.id] = {
          status: 'deferred',
          allocated: 0,
          gap: item.monthlyNeeded,
        };
      }
    }
    return map;
  }, [activeGoals, waterfallBudget]);

  // 1-Zeilen-Verteilungs-Check nach Priorität
  const prioritySummary = useMemo(() => {
    const levels: { key: LifeGoalPriority; label: string }[] = [
      { key: 'hoch', label: 'Hoch' },
      { key: 'mittel', label: 'Mittel' },
      { key: 'optional', label: 'Optional' },
    ];
    return levels.map(({ key, label }) => {
      const group = activeGoals.filter((e) => e.goal.priority === key);
      if (group.length === 0) {
        return { key, label, text: `${label} (kein aktives Ziel)`, tone: 'muted' as const };
      }
      const sum = group.reduce((s, e) => s + e.monthlyNeeded, 0);
      const missing = group.reduce((s, e) => s + (waterfallById[e.goal.id]?.gap ?? 0), 0);
      if (missing === 0) {
        return { key, label, text: `${label} (${formatEuro(sum)}/Mt.) ✓`, tone: 'ok' as const };
      }
      return {
        key,
        label,
        text: `${label} (fehlen ${formatEuro(missing)}/Mt.)`,
        tone: missing >= sum ? ('warn' as const) : ('hint' as const),
      };
    });
  }, [activeGoals, waterfallById]);

  // Sortierte Ziel-Liste für Darstellung
  const displayedGoals = useMemo(() => {
    const list = [...enrichedGoals];
    if (sortBy === 'priority') {
      list.sort((a, b) => {
        if (a.goal.enabled !== b.goal.enabled) return a.goal.enabled ? -1 : 1;
        const pDiff = PRIORITY_RANK[a.goal.priority] - PRIORITY_RANK[b.goal.priority];
        if (pDiff !== 0) return pDiff;
        return a.goal.targetYear - b.goal.targetYear;
      });
    } else {
      list.sort((a, b) => {
        if (a.goal.enabled !== b.goal.enabled) return a.goal.enabled ? -1 : 1;
        return a.goal.targetYear - b.goal.targetYear;
      });
    }
    return list;
  }, [enrichedGoals, sortBy]);

  // Machbarkeits-Ampel (widerspruchsfrei passend zum 4-Segment-Cashflow!)
  const feasibilityStatus = useMemo(() => {
    if (cashflow.everyday < 0) {
      return {
        tone: 'warn' as const,
        headline: `Es fehlen ${formatEuro(Math.abs(cashflow.everyday))}/Mt.`,
        sub: 'Ziel verschieben oder Betrag anpassen',
        cls: STATUS_CAUTION.text,
        boxCls: STATUS_CAUTION.box,
      };
    }
    if (cashflow.everyday < 300) {
      return {
        tone: 'work' as const,
        headline: `Nur ${formatEuro(cashflow.everyday)}/Mt. frei übrig`,
        sub: 'Ziel verschieben oder Rate anpassen',
        cls: STATUS_HINT.text,
        boxCls: STATUS_HINT.box,
      };
    }
    if (fundingMode === 'savings' && cashflow.depotReducedBy > 0 && totalMonthlyNeeded > monthlySavings) {
      return {
        tone: 'work' as const,
        headline: `Depot-Sparrate auf 0 € gesenkt`,
        sub: `+${formatEuro(totalMonthlyNeeded - monthlySavings)}/Mt. aus freiem Budget`,
        cls: STATUS_HINT.text,
        boxCls: STATUS_HINT.box,
      };
    }
    if (fundingMode === 'split' && cashflow.depotReducedBy > 0) {
      return {
        tone: 'work' as const,
        headline: `Depot-Rate: −${formatEuro(cashflow.depotReducedBy)}/Mt.`,
        sub: `Neu: ${formatEuro(cashflow.depot)}/Mt. · ${formatEuro(cashflow.everyday)}/Mt. frei`,
        cls: STATUS_HINT.text,
        boxCls: STATUS_HINT.box,
      };
    }
    return {
      tone: 'ok' as const,
      headline: `Passt · ${formatEuro(cashflow.everyday)}/Mt. frei`,
      sub: 'Alltag & Freizeit bleiben gedeckt',
      cls: STATUS_POSITIVE.text,
      boxCls: STATUS_POSITIVE.box,
    };
  }, [cashflow, fundingMode, totalMonthlyNeeded, monthlySavings]);

  // --- 6-Jahres-Belastungs-Balken ---
  const yearlyLoadData = useMemo(() => {
    const years = Array.from({ length: 6 }, (_, i) => currentYear + 1 + i);
    const bars = years.map((yr) => {
      const segments = activeGoals
        .filter((e) => !e.isReached && e.monthlyNeeded > 0 && yr <= e.goal.targetYear)
        .sort((a, b) => a.goal.targetYear - b.goal.targetYear)
        .map((e) => ({
          id: e.goal.id,
          name: e.goal.name,
          amount: e.monthlyNeeded,
          colorBar: e.colorBar,
          colorDot: e.colorDot,
          targetYear: e.goal.targetYear,
        }));
      const total = segments.reduce((s, seg) => s + seg.amount, 0);
      return { year: yr, segments, total };
    });
    const maxTotal = Math.max(100, ...bars.map((b) => b.total));

    // Kompakte Zeitphasen für Aha-Satz
    const phases: { from: number; to: number; total: number; names: string[] }[] = [];
    for (const b of bars) {
      const names = b.segments.map((s) => s.name);
      const prev = phases[phases.length - 1];
      if (prev && prev.total === b.total && prev.names.join('|') === names.join('|')) {
        prev.to = b.year;
      } else {
        phases.push({ from: b.year, to: b.year, total: b.total, names });
      }
    }
    return { bars, maxTotal, phases };
  }, [activeGoals, currentYear]);

  // Vorschau für "+ Eigenes Ziel"-Formular
  const newGoalYearsRem = Math.max(0.25, newGoalYear - currentYear);
  const newGoalSuggestedReturn = suggestedReturnForYears(newGoalYearsRem);
  const newGoalPreviewRate =
    newGoalTarget > 0 && newGoalSaved < newGoalTarget
      ? Math.round(
          computeMonthlyRateForGoal(
            newGoalTarget,
            newGoalSaved,
            newGoalYearsRem,
            newGoalSuggestedReturn
          )
        )
      : 0;
  const newGoalBadge = getHorizonBadge(newGoalYearsRem);

  const handleAddCustomGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGoalName.trim();
    if (!trimmed || newGoalTarget <= 0) return;
    const newGoal: LifeGoal = {
      id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      targetEuro: Math.round(newGoalTarget),
      savedEuro: Math.round(Math.max(0, newGoalSaved)),
      targetYear: clamp(Math.round(newGoalYear), currentYear, currentYear + 40),
      annualReturnPct: newGoalSuggestedReturn,
      priority: newGoalPriority,
      enabled: true,
    };
    onChangeLifeGoals([...lifeGoals, newGoal]);
    setNewGoalName('');
    setNewGoalSaved(0);
    showToast(`„${trimmed}“ angelegt`);
  };

  const handleAddTemplateGoal = (tpl: (typeof GOAL_TEMPLATES)[number]) => {
    const newGoal: LifeGoal = {
      id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: tpl.name,
      targetEuro: tpl.targetEuro,
      savedEuro: 0,
      targetYear: currentYear + tpl.yearsOffset,
      annualReturnPct: tpl.returnPct,
      priority: tpl.priority,
      enabled: true,
    };
    onChangeLifeGoals([...lifeGoals, newGoal]);
    showToast(`Vorlage „${tpl.name}“ hinzugefügt`);
  };

  const handleUpdateGoal = (id: string, patch: Partial<LifeGoal>) => {
    onChangeLifeGoals(
      lifeGoals.map((g) => (g.id === id ? { ...g, ...patch } : g))
    );
  };

  const getLinkedEventId = (g: LifeGoal): string | null => {
    const candidate = linkedMap[g.id] ?? g.linkedEventId ?? `ev-from-${g.id}`;
    return lifeEvents.some((ev) => ev.id === candidate) ? candidate : null;
  };

  const handlePushGoalToZone1 = (g: LifeGoal) => {
    const existingId = getLinkedEventId(g);
    if (existingId) {
      if (onJumpToEventInZone1) {
        onJumpToEventInZone1(existingId);
      } else {
        const el = document.getElementById(`life-ev-${existingId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    const startAge = clamp(age + Math.max(0, g.targetYear - currentYear), age, targetAge);
    const eventId = `ev-from-${g.id}`;
    onUpsertEventInZone1({
      id: eventId,
      title: `Ziel: ${g.name}`,
      type: 'lumpSum',
      startAge,
      startMonth: 0,
      durationMonths: 1,
      amount: -Math.round(g.targetEuro),
      enabled: true,
      category: 'Sparziel',
      note: `Übernommen aus Spartopf (${g.targetYear}).`,
    });
    setLinkedMap({ ...linkedMap, [g.id]: eventId });
    handleUpdateGoal(g.id, { linkedEventId: eventId });
    showToast(`„${g.name}“ in Zone 01 übernommen`);
  };

  return (
    <div className="space-y-5">
      {/* Print-Überschrift */}
      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-3">
        <h2 className="font-serif-elegant text-xl font-bold text-[#1a1a1a]">
          02 · Lebensziele, Spartöpfe &amp; Auszeit
        </h2>
      </div>

      <div className={`wb-card ${SURFACE_STAGE} p-5 sm:p-6 space-y-5`}>
        {/* Kopfzeile */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              Sparziele &amp; Spartöpfe
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65 max-w-2xl">
              Plane größere Ausgaben in eigenen Töpfen auf separaten Unterkonten — damit du bei einem Börsencrash niemals dein Depot anfassen musst.
            </p>
          </div>
          {syncedToast && (
            <span className={`rounded-full border px-3 py-1 text-[10.5px] font-semibold whitespace-nowrap ${STATUS_POSITIVE.pill}`}>
              {syncedToast}
            </span>
          )}
        </div>

        {/* Finanzierungs-Quelle (3-Pill-Schalter) */}
        <div className="wb-no-print flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#efe7dd]/50 mr-1">
              Finanzierung:
            </span>
            {(
              [
                { id: 'budget' as const, label: 'Aus freiem Budget' },
                { id: 'savings' as const, label: 'Statt Depot-Sparrate' },
                { id: 'split' as const, label: 'Aus beidem (Netto − Fix)' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={fundingMode === opt.id}
                onClick={() => setFundingMode(opt.id)}
                className={`min-h-[44px] sm:min-h-[38px] rounded-full border px-3.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                  fundingMode === opt.id
                    ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#f3c1ae]'
                    : 'border-white/[0.12] bg-[#0e0c0c] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums">
            {cashflow.poolLabel}
          </p>
        </div>

        {/* 3 Kopf-Kennzahlen-Boxen */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              Gesamtes Zielvolumen
            </p>
            <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink">
              {formatEuro(totalOpenVolume)}
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55">
              {activeGoals.length} {activeGoals.length === 1 ? 'aktives Ziel' : 'aktive Ziele'} offen
            </p>
          </div>

          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
              Nötige Rate / Monat
            </p>
            <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#e0937a] wb-print-accent">
              {formatEuro(totalMonthlyNeeded)}
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55">
              {fundingMode === 'budget'
                ? `vs. ${formatEuro(freeBudgetAfterSavings)}/Mt. freies Budget`
                : fundingMode === 'savings'
                  ? `vs. ${formatEuro(monthlySavings)}/Mt. Depot-Sparrate`
                  : `vs. ${formatEuro(freeAboveFixed)}/Mt. nach Fixkosten`}
            </p>
          </div>

          <div className={`wb-print-bg-soft rounded-xl border p-4 ${feasibilityStatus.boxCls}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
              Machbarkeits-Ampel
            </p>
            <p className="mt-1.5 font-serif-elegant text-lg lg:text-xl font-bold leading-snug tabular-nums">
              {feasibilityStatus.headline}
            </p>
            <p className="mt-0.5 text-[10.5px] opacity-80 tabular-nums">
              {feasibilityStatus.sub}
            </p>
          </div>
        </div>

        {/* 4-Segment-Cashflow-Balken */}
        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <span className="font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/70">
              Monatlicher Cashflow ({formatEuro(monthlyNet)} Netto)
            </span>
            <span className="text-[#efe7dd]/55 tabular-nums">
              {fundingMode === 'budget'
                ? 'Depot-Sparrate bleibt unangetastet'
                : fundingMode === 'savings'
                  ? 'Spartöpfe ersetzen Teil der Depot-Sparrate'
                  : 'Depot & Freizeit teilen den Restbetrag'}
            </span>
          </div>

          {(() => {
            const denom = Math.max(
              monthlyNet,
              cashflow.fix + cashflow.depot + cashflow.goals + Math.max(0, cashflow.everyday),
              1
            );
            const fixPct = (cashflow.fix / denom) * 100;
            const depotPct = (cashflow.depot / denom) * 100;
            const goalsPct = (cashflow.goals / denom) * 100;
            const everydayPct = (Math.max(0, cashflow.everyday) / denom) * 100;
            return (
              <div className="space-y-2.5">
                <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06] border border-white/[0.07]">
                  <div
                    className="h-full bg-[#56504b] transition-all duration-300"
                    style={{ width: `${fixPct}%` }}
                    title={`Fixkosten: ${formatEuro(cashflow.fix)}`}
                  />
                  <div
                    className="h-full bg-[#7ab093] transition-all duration-300"
                    style={{ width: `${depotPct}%` }}
                    title={`Langfrist-Depot: ${formatEuro(cashflow.depot)}`}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                    style={{ width: `${goalsPct}%` }}
                    title={`Spartöpfe: ${formatEuro(cashflow.goals)}`}
                  />
                  {everydayPct > 0 && (
                    <div
                      className={`h-full transition-all duration-300 ${
                        cashflow.everyday < 300 ? 'bg-[#d8a47f]/45' : 'bg-[#efe7dd]/[0.28]'
                      }`}
                      style={{ width: `${everydayPct}%` }}
                      title={`Alltag & Freizeit frei: ${formatEuro(cashflow.everyday)}`}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-2 text-[11px] tabular-nums">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#56504b] shrink-0" />
                    <span className="text-[#efe7dd]/65 truncate">Fixkosten</span>
                    <strong className="ml-auto text-[#efe7dd] whitespace-nowrap">
                      {formatEuro(cashflow.fix)}
                    </strong>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#7ab093] shrink-0" />
                    <span className="text-[#efe7dd]/65 truncate">Langfrist-Depot</span>
                    <strong className="ml-auto text-[#b4d9c4] whitespace-nowrap">
                      {formatEuro(cashflow.depot)}
                    </strong>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a] shrink-0" />
                    <span className="text-[#efe7dd]/65 truncate">Spartöpfe</span>
                    <strong className="ml-auto text-[#f3c1ae] whitespace-nowrap">
                      {formatEuro(cashflow.goals)}
                    </strong>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2.5 w-2.5 rounded-sm shrink-0 ${
                        cashflow.everyday < 0
                          ? 'bg-[#c96a61]'
                          : cashflow.everyday < 300
                            ? 'bg-[#d8a47f]'
                            : 'bg-[#efe7dd]/45'
                      }`}
                    />
                    <span className="text-[#efe7dd]/65 truncate">Alltag &amp; Freizeit</span>
                    <strong
                      className={`ml-auto whitespace-nowrap ${
                        cashflow.everyday < 0
                          ? STATUS_CAUTION.text
                          : cashflow.everyday < 300
                            ? STATUS_HINT.text
                            : 'text-[#efe7dd]'
                      }`}
                    >
                      {cashflow.everyday < 0
                        ? `−${formatEuro(Math.abs(cashflow.everyday))}`
                        : formatEuro(cashflow.everyday)}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Sortier-Umschalter */}
        {enrichedGoals.length > 0 && (
          <div className="wb-no-print flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/55">
              Deine Spartöpfe ({enrichedGoals.length})
            </span>
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0d0c0c] p-0.5 text-[11px]">
              {(
                [
                  { id: 'priority' as const, label: 'Nach Priorität' },
                  { id: 'year' as const, label: 'Nach Zieljahr' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={`min-h-[38px] rounded-md px-3 font-medium transition cursor-pointer whitespace-nowrap ${
                    sortBy === opt.id
                      ? 'bg-[#e0937a]/20 text-[#f3c1ae]'
                      : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ziel-Liste */}
        {displayedGoals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#0e0c0c]/70 p-6 text-center space-y-3">
            <p className="text-xs text-[#efe7dd]/65">
              Noch keine Sparziele angelegt. Erstelle oben ein eigenes Ziel oder wähle eine der 6 Vorlagen unten.
            </p>
            <button
              type="button"
              onClick={() => onChangeLifeGoals(DEFAULT_LIFE_GOALS.map((g) => ({ ...g })))}
              className="wb-no-print inline-flex min-h-[44px] items-center rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-4 text-xs font-semibold text-[#f3c1ae] hover:bg-[#e0937a]/[0.22] transition cursor-pointer"
            >
              Beispiel-Ziele laden
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {displayedGoals.map(
              ({ goal: g, yearsRem, openEuro, isReached, progressPct, monthlyNeeded, savePerMonthIfDelayed, badge, colorDot }) => {
                const wf = g.enabled ? waterfallById[g.id] : undefined;
                const linkedId = getLinkedEventId(g);
                const showDelayHint =
                  g.enabled &&
                  !isReached &&
                  savePerMonthIfDelayed > 0 &&
                  (wf?.status === 'partial' || wf?.status === 'deferred' || cashflow.everyday < 300);

                return (
                  <div
                    key={g.id}
                    className={`wb-print-bg-soft rounded-xl border p-4 space-y-3 transition ${
                      g.enabled
                        ? 'border-white/[0.10] bg-[#141211]'
                        : 'border-white/[0.06] bg-[#0c0b0b] opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={g.enabled}
                          aria-label={`${g.name} ${g.enabled ? 'pausieren' : 'aktivieren'}`}
                          onClick={() => handleUpdateGoal(g.id, { enabled: !g.enabled })}
                          className="wb-no-print inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center cursor-pointer"
                        >
                          <span
                            className={`relative inline-flex h-5 w-9 items-center rounded-full border transition ${
                              g.enabled
                                ? 'border-[#e0937a] bg-[#e0937a]/25'
                                : 'border-white/[0.12] bg-[#181818]'
                            }`}
                          >
                            <span
                              className={`h-3.5 w-3.5 rounded-full transition-transform ${
                                g.enabled ? 'translate-x-4 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                              }`}
                            />
                          </span>
                        </button>

                        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${colorDot}`} />

                        <input
                          type="text"
                          value={g.name}
                          onChange={(e) => handleUpdateGoal(g.id, { name: e.target.value })}
                          aria-label="Zielname"
                          className="min-h-[40px] min-w-[120px] flex-1 rounded-lg border border-transparent bg-transparent px-1.5 text-sm font-semibold text-[#efe7dd] outline-none hover:border-white/15 focus:border-[#e0937a] focus:bg-[#0b0b0b]"
                        />
                      </div>

                      {/* Anlage-Horizont-Ampel + Wasserfall-Status */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isReached ? (
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${STATUS_POSITIVE.pill}`}>
                            Ziel erreicht ✓
                          </span>
                        ) : wf ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap tabular-nums ${
                              wf.status === 'covered'
                                ? STATUS_POSITIVE.pill
                                : wf.status === 'partial'
                                  ? STATUS_HINT.pill
                                  : STATUS_CAUTION.pill
                            }`}
                          >
                            {wf.status === 'covered'
                              ? 'Gedeckt ✓'
                              : wf.status === 'partial'
                                ? `Teilweise gedeckt (−${formatEuro(wf.gap)})`
                                : 'Zurückgestellt'}
                          </span>
                        ) : null}

                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${badge.cls}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          <span>{badge.label}</span>
                        </span>
                        <InfoTooltip
                          title="Anlage-Horizont-Ampel"
                          text="< 5 J. = Sicher parken (Tagesgeld / Geldmarkt) · 5–10 J. = Gemischt / Risiko schrittweise reduzieren · > 10 J. = Langfristig investierbar (z. B. ETF)."
                        />
                      </div>
                    </div>

                    {/* Eingabe-Grid mit vollständigen InfoTooltips */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs items-end">
                      <label className="flex flex-col justify-end">
                        <span className="inline-flex items-center gap-1 text-[10px] leading-tight text-[#efe7dd]/65 min-h-[20px]">
                          <span>Zielbetrag (€)</span>
                          <InfoTooltip
                            title="Zielbetrag"
                            text="Was dein Wunsch insgesamt kosten soll (inkl. kleiner Nebenkosten, z. B. Zulassung beim Auto)."
                          />
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerDE(g.targetEuro)}
                          onChange={(e) => {
                            const d = e.target.value.replace(/[^\d]/g, '');
                            handleUpdateGoal(g.id, { targetEuro: d === '' ? 0 : Number(d) });
                          }}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2.5 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </label>
                      <label className="flex flex-col justify-end">
                        <span className="inline-flex items-center gap-1 text-[10px] leading-tight text-[#efe7dd]/65 min-h-[20px]">
                          <span>Bereits gespart (€)</span>
                          <InfoTooltip
                            title="Bereits gespart"
                            text="Was schon zweckgebunden für genau dieses Ziel auf einem Konto/Unterkonto liegt — nicht dein Notgroschen."
                          />
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatIntegerDE(g.savedEuro)}
                          onChange={(e) => {
                            const d = e.target.value.replace(/[^\d]/g, '');
                            handleUpdateGoal(g.id, { savedEuro: d === '' ? 0 : Number(d) });
                          }}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </label>
                      <label className="flex flex-col justify-end">
                        <span className="inline-flex items-center gap-1 text-[10px] leading-tight text-[#efe7dd]/65 min-h-[20px]">
                          <span>Zieljahr ({Math.round(yearsRem)} J.)</span>
                          <InfoTooltip
                            title="Zieljahr"
                            text="Wann das Geld spätestens bereitstehen soll. Daraus wählt das Tool automatisch die passende Anlage-Ampel."
                          />
                        </span>
                        <input
                          type="number"
                          min={currentYear}
                          max={currentYear + 40}
                          value={g.targetYear}
                          onChange={(e) => {
                            const yr = clamp(Math.round(Number(e.target.value) || currentYear + 3), currentYear, currentYear + 40);
                            handleUpdateGoal(g.id, {
                              targetYear: yr,
                              annualReturnPct: suggestedReturnForYears(yr - currentYear),
                            });
                          }}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </label>
                      <label className="flex flex-col justify-end">
                        <span className="inline-flex items-center gap-1 text-[10px] leading-tight text-[#efe7dd]/65 min-h-[20px]">
                          <span>Zins p. a. (%)</span>
                          <InfoTooltip
                            title="Zins p. a."
                            text="Erwartete jährliche Verzinsung des Topfes. Unter 5 Jahren vorsichtig mit Tagesgeld (z. B. 1,5 %), ab 10 Jahren optional mit Depot-Rendite."
                          />
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={999}
                          step={0.5}
                          value={g.annualReturnPct}
                          onChange={(e) =>
                            handleUpdateGoal(g.id, {
                              annualReturnPct: clamp(Number(e.target.value) || 0, 0, 999),
                            })
                          }
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </label>
                      <div className="flex flex-col justify-end col-span-2 sm:col-span-1">
                        <span className="inline-flex items-center gap-1 text-[10px] leading-tight text-[#efe7dd]/65 min-h-[20px] mb-1">
                          <span>Priorität</span>
                          <InfoTooltip
                            title="Priorität (Verteilungs-Reihenfolge)"
                            text="Bestimmt die Verteilungs-Reihenfolge deines Monatsbudgets: ‚Hoch‘ wird zuerst bedient, danach ‚Mittel‘ und zuletzt ‚Optional‘. Bei Engpässen siehst du sofort, welches Ziel du schieben oder pausieren solltest."
                          />
                        </span>
                        <QuietSelect
                          ariaLabel="Priorität"
                          sheetTitle="Priorität"
                          value={g.priority}
                          onChange={(val) =>
                            handleUpdateGoal(g.id, { priority: val as LifeGoalPriority })
                          }
                          options={[
                            { value: 'hoch', label: 'Hoch' },
                            { value: 'mittel', label: 'Mittel' },
                            { value: 'optional', label: 'Optional' },
                          ]}
                          triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Fortschrittsbalken + Rate + Aktionen */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                      <div className="flex-1 space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                          <span className="text-[#efe7dd]/65">
                            {isReached ? (
                              <strong className={STATUS_POSITIVE.text}>Ziel erreicht ✓ (100 %)</strong>
                            ) : (
                              <>
                                Noch offen: <strong className="text-[#efe7dd]">{formatEuro(openEuro)}</strong> ({Math.round(progressPct)} % erreicht)
                              </>
                            )}
                          </span>
                          <span className={isReached ? STATUS_POSITIVE.text : 'font-semibold text-[#e0937a]'}>
                            Nötige Rate: {isReached ? '0 € / Mt.' : `${formatEuro(monthlyNeeded)} / Mt.`}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isReached
                                ? 'bg-[#7ab093]'
                                : 'bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="wb-no-print flex flex-wrap items-center gap-2 shrink-0">
                        {showDelayHint && (
                          <button
                            type="button"
                            onClick={() => handleUpdateGoal(g.id, { targetYear: g.targetYear + 1 })}
                            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1 rounded-lg border border-[#d8a47f]/45 bg-[#d8a47f]/10 px-2.5 text-[10.5px] font-semibold text-[#f3c1ae] hover:bg-[#d8a47f]/[0.22] transition cursor-pointer whitespace-nowrap tabular-nums"
                          >
                            <span>+1 Jahr schieben → ca. {formatEuro(savePerMonthIfDelayed)}/Mt. weniger</span>
                          </button>
                        )}

                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handlePushGoalToZone1(g)}
                            className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                              linkedId
                                ? 'border-[#7ab093]/45 bg-[#7ab093]/[0.12] text-[#b4d9c4] hover:bg-[#7ab093]/20'
                                : 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#f3c1ae] hover:bg-[#e0937a]/[0.22]'
                            }`}
                          >
                            {linkedId ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>In Zeitachse</span>
                              </>
                            ) : (
                              <>
                                <ArrowRight className="h-3.5 w-3.5" />
                                <span>In Zeitachse</span>
                              </>
                            )}
                          </button>
                          <InfoTooltip
                            title={linkedId ? 'Bereits in Zeitachse' : 'In Zeitachse übernehmen'}
                            text={
                              linkedId
                                ? 'Bereits in Zone 01 · Ereignisse übernommen — Klick springt direkt zum Ereignis. Nicht zusätzlich manuell als Einmal-Entnahme anlegen.'
                                : 'Überträgt dieses Ziel als geplante Einmal-Ausgabe in Zone 01 · Ereignisse, damit du den Effekt auf dein Zielalter siehst.'
                            }
                          />
                        </div>

                        <button
                          type="button"
                          aria-label={`${g.name} löschen`}
                          onClick={() => onChangeLifeGoals(lifeGoals.filter((item) => item.id !== g.id))}
                          className="inline-flex h-[44px] w-[44px] sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#c96a61]/50 hover:text-[#c96a61] transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}

        {/* 1-Zeilen-Verteilungs-Check */}
        {activeGoals.length > 0 && (
          <p className="rounded-lg border border-white/[0.06] bg-[#0e0c0c]/80 px-3.5 py-2 text-[11px] text-[#efe7dd]/75 tabular-nums leading-relaxed">
            <strong className="text-[#efe7dd]/90">Verteilungs-Check:</strong>{' '}
            {prioritySummary.map((item, idx) => (
              <React.Fragment key={item.key}>
                {idx > 0 && <span className="mx-1.5 text-white/25">·</span>}
                <span
                  className={
                    item.tone === 'ok'
                      ? STATUS_POSITIVE.text
                      : item.tone === 'warn'
                        ? STATUS_CAUTION.text
                        : item.tone === 'hint'
                          ? STATUS_HINT.text
                          : 'text-[#efe7dd]/50'
                  }
                >
                  {item.text}
                </span>
              </React.Fragment>
            ))}
          </p>
        )}

        {/* NEUE Visualisierung: Jahres-Belastung durch deine Spartöpfe (6 Jahre) */}
        {activeGoals.some((e) => !e.isReached && e.monthlyNeeded > 0) && (
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 space-y-3.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-serif-elegant text-base font-semibold text-[#efe7dd]">
                  Jahres-Belastung durch deine Spartöpfe
                </h4>
                <p className="text-[11px] text-[#efe7dd]/60">
                  Jeder aktive Topf läuft nur bis zu seinem Zieljahr — danach wird die Rate sofort wieder frei.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[10px] tabular-nums">
                {activeGoals
                  .filter((e) => !e.isReached && e.monthlyNeeded > 0)
                  .map((e) => (
                    <span key={e.goal.id} className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
                      <span className={`h-2 w-2 rounded-full ${e.colorDot}`} />
                      <span>
                        {e.goal.name} (bis {e.goal.targetYear})
                      </span>
                    </span>
                  ))}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-x-3 gap-y-4 sm:gap-3 pt-2 items-end sm:h-[156px] tabular-nums">
              {yearlyLoadData.bars.map((b) => {
                const heightPct = b.total > 0 ? Math.max(8, (b.total / yearlyLoadData.maxTotal) * 100) : 0;
                return (
                  <div key={b.year} className="flex flex-col items-center justify-end h-[132px] sm:h-full gap-1.5 min-w-0">
                    <span className="text-[10px] sm:text-[11px] font-semibold text-[#efe7dd] whitespace-nowrap">
                      {b.total > 0 ? `${formatIntegerDE(b.total)} €` : '0 €'}
                    </span>
                    <div className="relative flex flex-col-reverse w-full max-w-[54px] flex-1 justify-start rounded-t-md bg-white/[0.04] overflow-hidden border border-white/[0.06]">
                      <div
                        className="flex flex-col-reverse w-full transition-all duration-300"
                        style={{ height: `${heightPct}%` }}
                      >
                        {b.segments.map((seg) => (
                          <div
                            key={seg.id}
                            className={`w-full ${seg.colorBar} border-t border-[#111]/40`}
                            style={{
                              height: `${b.total > 0 ? (seg.amount / b.total) * 100 : 0}%`,
                            }}
                            title={`${seg.name}: ${formatEuro(seg.amount)}/Mt.`}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-medium text-[#efe7dd]/65 whitespace-nowrap">
                      {b.year}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] leading-relaxed text-[#efe7dd]/75 tabular-nums border-t border-white/[0.06] pt-2.5">
              {yearlyLoadData.phases.map((ph, i) => {
                const label = ph.from === ph.to ? `${ph.from}` : `${ph.from}–${ph.to}`;
                const prev = i > 0 ? yearlyLoadData.phases[i - 1] : null;
                const freed = prev && prev.total > ph.total ? prev.total - ph.total : 0;
                return (
                  <React.Fragment key={`${ph.from}-${ph.to}`}>
                    {i > 0 && <span className="mx-1.5 text-[#e0937a]">→</span>}
                    <strong className="text-[#efe7dd]">
                      {ph.total === 0 && i === yearlyLoadData.phases.length - 1
                        ? `ab ${ph.from}:`
                        : `${label}:`}
                    </strong>{' '}
                    <span>{formatEuro(ph.total)}/Mt.</span>
                    {freed > 0 && (
                      <span className={`ml-1 font-medium ${STATUS_POSITIVE.text}`}>
                        ({formatEuro(freed)} werden frei)
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </p>
          </div>
        )}

        {/* + Eigenes Ziel hinzufügen Formular */}
        <form
          onSubmit={handleAddCustomGoal}
          className="wb-no-print border-t border-white/[0.07] pt-4 lg:border lg:border-white/[0.11] lg:rounded-2xl lg:bg-[#181615] lg:p-5 space-y-3"
        >
          <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/65">
            + Eigenes Ziel hinzufügen
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end text-xs">
            <label className="block col-span-2 sm:col-span-4">
              <span className="text-[10px] text-[#efe7dd]/65">Name</span>
              <input
                type="text"
                placeholder="z. B. E-Bike, Küche, Urlaub"
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[10px] text-[#efe7dd]/65">Zielbetrag (€)</span>
              <input
                type="text"
                inputMode="numeric"
                value={formatIntegerDE(newGoalTarget)}
                onChange={(e) => {
                  const d = e.target.value.replace(/[^\d]/g, '');
                  setNewGoalTarget(d === '' ? 0 : Number(d));
                }}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[10px] text-[#efe7dd]/65">Bereits gespart (€)</span>
              <input
                type="text"
                inputMode="numeric"
                value={formatIntegerDE(newGoalSaved)}
                onChange={(e) => {
                  const d = e.target.value.replace(/[^\d]/g, '');
                  setNewGoalSaved(d === '' ? 0 : Number(d));
                }}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[10px] text-[#efe7dd]/65">Zieljahr</span>
              <input
                type="number"
                min={currentYear}
                max={currentYear + 40}
                value={newGoalYear}
                onChange={(e) =>
                  setNewGoalYear(clamp(Math.round(Number(e.target.value) || currentYear + 4), currentYear, currentYear + 40))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>
            <div className="block col-span-2 sm:col-span-2">
              <span className="block text-[10px] text-[#efe7dd]/65 mb-1">Priorität</span>
              <QuietSelect
                ariaLabel="Priorität"
                sheetTitle="Priorität"
                value={newGoalPriority}
                onChange={(val) => setNewGoalPriority(val as LifeGoalPriority)}
                options={[
                  { value: 'hoch', label: 'Hoch' },
                  { value: 'mittel', label: 'Mittel' },
                  { value: 'optional', label: 'Optional' },
                ]}
                triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-2 text-[11px] text-[#efe7dd]/70 tabular-nums">
              <span className={`h-2 w-2 rounded-full ${newGoalBadge.dot}`} />
              <span>
                Nötige Rate:{' '}
                <strong className="text-[#e0937a]">ca. {formatEuro(newGoalPreviewRate)} / Mt.</strong>{' '}
                · {formatPercent(newGoalSuggestedReturn, 1, 1)} p. a.
              </span>
            </span>

            <button
              type="submit"
              disabled={!newGoalName.trim() || newGoalTarget <= 0}
              title={
                !newGoalName.trim() || newGoalTarget <= 0
                  ? 'Bitte Bezeichnung und Zielbetrag größer als 0 € eingeben'
                  : undefined
              }
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-bold transition whitespace-nowrap ${
                newGoalName.trim() && newGoalTarget > 0
                  ? 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#f3c1ae] hover:bg-[#e0937a]/25 cursor-pointer'
                  : 'border-white/10 bg-white/[0.04] text-[#efe7dd]/35 cursor-not-allowed'
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>Ziel hinzufügen</span>
            </button>
          </div>
        </form>

        {/* 6 symmetrische 1-Klick-Ziel-Vorlagen (Muster) */}
        <div className="wb-no-print space-y-2 border-t border-white/[0.07] pt-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#efe7dd]/55">
            1-Klick-Ziel-Vorlagen (Muster)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {GOAL_TEMPLATES.map((tpl, idx) => {
              const dot =
                tpl.yearsOffset < 5
                  ? 'bg-[#d8a47f]'
                  : tpl.yearsOffset <= 10
                    ? 'bg-[#e0937a]'
                    : 'bg-[#7ab093]';
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleAddTemplateGoal(tpl)}
                  className={`${
                    !showAllGoalTemplatesMobile && idx >= 3 ? 'hidden lg:inline-flex' : 'inline-flex'
                  } min-h-[44px] items-center justify-between gap-2 rounded-xl border border-white/[0.11] bg-[#0d0c0c] px-3.5 py-2 text-left text-xs font-medium text-[#efe7dd]/[0.82] hover:border-[#e0937a]/55 hover:text-[#f3c1ae] transition cursor-pointer tabular-nums`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${dot}`} />
                    <span className="leading-snug lg:truncate">{tpl.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {GOAL_TEMPLATES.length > 3 && (
            <button
              type="button"
              aria-expanded={showAllGoalTemplatesMobile}
              onClick={() => setShowAllGoalTemplatesMobile((v) => !v)}
              className="lg:hidden inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-3.5 text-[11px] font-semibold text-[#e0937a] transition cursor-pointer whitespace-nowrap"
            >
              <span>{showAllGoalTemplatesMobile ? 'Weniger Vorlagen' : `Alle ${GOAL_TEMPLATES.length} Vorlagen anzeigen`}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showAllGoalTemplatesMobile ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

    </div>
  );
};
