import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  Plus,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_TOOL,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import {
  clamp,
  formatEuro,
  formatIntegerDE,
  formatAxisEuro,
  formatPercent,
  formatYearsMonths,
} from './LebensplanParts';
import type { LifeEvent } from './LebensplanTab';
import type { LifeGoal } from './LifeGoalsCard';

export type SabInsuranceMode = 'zeitwert' | 'oneMonth' | 'voluntary';
export type PtFundingSplitMode = 'savings' | 'split' | 'everyday';

export interface AuszeitConfigPatch {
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
  ptDurationYears?: number; // 0 = dauerhaft bis Zielalter
  ptFundingSplitMode?: PtFundingSplitMode;
  ptCustomHoursWeek?: number;
}

export interface SabbaticalCardProps {
  age: number;
  targetAge: number;
  startCapital: number;
  monthlyNet: number;
  monthlyFixed: number;
  monthlySavings: number;
  emergencyTargetEuro: number;
  currentNotgroschenEuro: number;
  investedReturn: number;
  // Sabbatical state
  sabbaticalMonthlyNeed?: number;
  sabbaticalMonths?: number;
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
  // Part-time state
  partTimeMonthlyNet?: number;
  ptTargetPct?: number;
  ptNetLossPct?: number;
  ptStartAge?: number;
  ptDurationYears?: number;
  ptFundingSplitMode?: PtFundingSplitMode;
  ptCustomHoursWeek?: number;
  onChangeAuszeit: (patch: AuszeitConfigPatch) => void;
  onUpsertEventInZone1: (ev: LifeEvent) => void;
  onAddGoalFromSabbatical?: (goal: LifeGoal) => void;
}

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

const estimateNetLossPct = (workPct: number): number => {
  if (workPct >= 95) return 4;
  if (workPct >= 90) return 7;
  if (workPct >= 80) return 15;
  if (workPct >= 75) return 19;
  if (workPct >= 60) return 31;
  return clamp(Math.round((100 - workPct) * 0.78), 5, 45);
};

export const SabbaticalCard: React.FC<SabbaticalCardProps> = ({
  age,
  targetAge,
  startCapital,
  monthlyNet,
  monthlyFixed,
  monthlySavings,
  emergencyTargetEuro,
  currentNotgroschenEuro,
  investedReturn,
  sabbaticalMonthlyNeed,
  sabbaticalMonths = 6,
  sabbaticalBufferPct = 10,
  sabLivingMonthly = 500,
  sabOneTimeTravel = 2500,
  sabInsuranceMode = 'voluntary',
  sabInsuranceMonthly = 260,
  sabInsuranceAllMonths = false,
  sabExistingSavings = 0,
  sabMonthlyIncomeOffset = 0,
  sabReturnRate = 1.5,
  sabStartInYears = 4,
  partTimeMonthlyNet,
  ptTargetPct = 80,
  ptNetLossPct = 15,
  ptStartAge,
  ptDurationYears = 0,
  ptFundingSplitMode = 'savings',
  ptCustomHoursWeek = 40,
  onChangeAuszeit,
  onUpsertEventInZone1,
  onAddGoalFromSabbatical,
}) => {
  const currentYear = new Date().getFullYear();
  const horizonYears = clamp(Math.max(1, targetAge - age), 1, 60);
  const [auszeitTab, setAuszeitTab] = useState<'sabbatical' | 'parttime'>('sabbatical');
  const [isCustomPctMode, setIsCustomPctMode] = useState<boolean>(
    ![90, 80, 75, 60].includes(ptTargetPct)
  );
  const [toast, setToast] = useState<string>('');
  const [addedAsGoal, setAddedAsGoal] = useState<boolean>(false);
  const [addedSabPause, setAddedSabPause] = useState<boolean>(false);
  const [addedPtEvent, setAddedPtEvent] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 4000);
  };

  // ======================== TAB 1: SABBATICAL / AUSZEIT ========================
  const effSabFixed = sabbaticalMonthlyNeed ?? monthlyFixed;
  const effStartYear = currentYear + clamp(sabStartInYears, 0, 15);
  const insuranceMonths =
    sabInsuranceMode === 'voluntary'
      ? sabInsuranceAllMonths
        ? sabbaticalMonths
        : Math.max(0, sabbaticalMonths - 1)
      : 0;
  const insuranceMonthlyEffective =
    sabInsuranceMode === 'voluntary' ? Math.max(0, sabInsuranceMonthly) : 0;

  const sabCosts = useMemo(() => {
    const fixTotal = effSabFixed * sabbaticalMonths;
    const livingTotal = sabLivingMonthly * sabbaticalMonths;
    const travelTotal = Math.max(0, sabOneTimeTravel);
    const insTotal = insuranceMonthlyEffective * insuranceMonths;
    const grossSum = fixTotal + livingTotal + travelTotal + insTotal;
    const incomeTotal = Math.max(0, sabMonthlyIncomeOffset) * sabbaticalMonths;
    const netBeforeBuffer = Math.max(0, grossSum - incomeTotal);
    const bufferEuro = Math.round(netBeforeBuffer * (clamp(sabbaticalBufferPct, 0, 30) / 100));
    const totalCushion = Math.round(netBeforeBuffer + bufferEuro);
    const remainingToSave = Math.max(0, totalCushion - Math.max(0, sabExistingSavings));
    const monthlySave =
      sabStartInYears <= 0
        ? remainingToSave
        : Math.round(
            computeMonthlyRateForGoal(
              totalCushion,
              Math.max(0, sabExistingSavings),
              Math.max(0.25, sabStartInYears),
              Math.max(0, sabReturnRate)
            )
          );
    const barTotal = Math.max(1, fixTotal + livingTotal + travelTotal + insTotal + bufferEuro);
    return {
      fixTotal,
      livingTotal,
      travelTotal,
      insTotal,
      incomeTotal,
      netBeforeBuffer,
      bufferEuro,
      totalCushion,
      remainingToSave,
      monthlySave,
      barTotal,
    };
  }, [
    effSabFixed,
    sabbaticalMonths,
    sabLivingMonthly,
    sabOneTimeTravel,
    insuranceMonthlyEffective,
    insuranceMonths,
    sabMonthlyIncomeOffset,
    sabbaticalBufferPct,
    sabExistingSavings,
    sabStartInYears,
    sabReturnRate,
  ]);

  const handlePushSabGoal = () => {
    if (!onAddGoalFromSabbatical) return;
    onAddGoalFromSabbatical({
      id: `goal-sab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `Sabbatical (${sabbaticalMonths} Mt.)`,
      targetEuro: sabCosts.totalCushion,
      savedEuro: Math.max(0, Math.round(sabExistingSavings)),
      targetYear: effStartYear,
      annualReturnPct: sabReturnRate,
      priority: 'mittel',
      enabled: true,
    });
    setAddedAsGoal(true);
    showToast(`Als Sparziel (${formatEuro(sabCosts.totalCushion)}) oben angelegt`);
    window.setTimeout(() => setAddedAsGoal(false), 5000);
  };

  const handlePushSabPause = () => {
    onUpsertEventInZone1({
      id: 'ev-sabbatical-calc',
      title: `Sabbatical (${sabbaticalMonths} Mt.)`,
      type: 'pause',
      startAge: clamp(age + sabStartInYears, age, targetAge),
      startMonth: 0,
      durationMonths: clamp(sabbaticalMonths, 1, 24),
      amount: 0,
      enabled: true,
      category: 'Auszeit',
      note: `Polster-Ziel: ${formatEuro(sabCosts.totalCushion)} (inkl. ${sabbaticalBufferPct} % Puffer) — Sparpause separat vom Spartopf.`,
    });
    setAddedSabPause(true);
    showToast('Sabbatical als Sparpause in Zone 01 übernommen');
    window.setTimeout(() => setAddedSabPause(false), 5000);
  };

  // ======================== TAB 2: 4-TAGE-WOCHE & TEILZEIT ========================
  const effPtNet = partTimeMonthlyNet ?? monthlyNet;
  const effPtStartAge = clamp(ptStartAge ?? age + 2, age, Math.max(age, targetAge - 1));
  const effWorkPct = clamp(ptTargetPct, 40, 99);
  const effBaseHours = clamp(ptCustomHoursWeek, 35, 42);
  const effPtReturn = Math.max(1, investedReturn || 7.0);

  const ptCalc = useMemo(() => {
    const newNet = Math.round(effPtNet * (1 - clamp(ptNetLossPct, 5, 40) / 100));
    const netLoss = Math.max(0, Math.round(effPtNet - newNet));
    const freeHoursPerWeek = Math.round(effBaseHours * ((100 - effWorkPct) / 100) * 10) / 10;
    const freeHoursPerYear = Math.round(freeHoursPerWeek * 52);
    const freeDaysPerYear = Math.round((freeHoursPerWeek / (effBaseHours / 5)) * 52);

    const yearlyNetLoss = netLoss * 12;
    const costPerFreeDay = freeDaysPerYear > 0 ? Math.round(yearlyNetLoss / freeDaysPerYear) : 0;
    const costPerFreeHour = freeHoursPerYear > 0 ? Math.round(yearlyNetLoss / freeHoursPerYear) : 0;

    let savingsCut = 0;
    let everydayCut = 0;
    if (ptFundingSplitMode === 'savings') {
      savingsCut = Math.min(monthlySavings, netLoss);
      everydayCut = Math.max(0, netLoss - savingsCut);
    } else if (ptFundingSplitMode === 'split') {
      const half = Math.round(netLoss / 2);
      savingsCut = Math.min(monthlySavings, half);
      everydayCut = Math.max(0, netLoss - savingsCut);
    } else {
      // 'everyday'
      savingsCut = 0;
      everydayCut = netLoss;
    }

    const restSavings = Math.max(0, monthlySavings - savingsCut);
    const everydayRemainingAfter = newNet - monthlyFixed - restSavings;

    // Monatsgenaue Simulation: 100 % Vollzeit vs. Teilzeit
    const totalMonths = Math.max(12, Math.round(horizonYears * 12));
    const startMonth = Math.max(0, Math.round((effPtStartAge - age) * 12));
    const durMonths = ptDurationYears > 0 ? Math.round(ptDurationYears * 12) : totalMonths;
    const endMonth = Math.min(totalMonths, startMonth + durMonths);
    const r = effPtReturn / 100 / 12;

    let balFull = Math.max(0, startCapital);
    let balPt = Math.max(0, startCapital);
    const pts: { year: number; ageVal: number; full: number; pt: number }[] = [
      { year: 0, ageVal: age, full: balFull, pt: balPt },
    ];
    let hitTargetFull: number | null = null;

    for (let m = 1; m <= totalMonths; m += 1) {
      balFull = balFull * (1 + r) + monthlySavings;
      const inPt = m > startMonth && m <= endMonth;
      balPt = balPt * (1 + r) + (inPt ? restSavings : monthlySavings);
      if (hitTargetFull === null && balFull >= 500000) hitTargetFull = m;
      if (m % 12 === 0 || m === totalMonths) {
        pts.push({
          year: m / 12,
          ageVal: age + m / 12,
          full: balFull,
          pt: balPt,
        });
      }
    }

    const deltaEnd = Math.max(0, Math.round(balFull - balPt));
    const monthlyGrowthEnd = Math.max(
      400,
      monthlySavings + balFull * r
    );
    const delayMonths = deltaEnd > 0 ? Math.max(0, Math.round(deltaEnd / monthlyGrowthEnd)) : 0;
    const returnAge = ptDurationYears > 0 ? Math.min(targetAge, effPtStartAge + ptDurationYears) : null;

    const maxVal = Math.max(10000, ...pts.map((p) => Math.max(p.full, p.pt))) * 1.06;

    return {
      newNet,
      netLoss,
      freeHoursPerWeek,
      freeHoursPerYear,
      freeDaysPerYear,
      costPerFreeDay,
      costPerFreeHour,
      savingsCut,
      everydayCut,
      restSavings,
      everydayRemainingAfter,
      pts,
      maxVal,
      deltaEnd,
      delayMonths,
      returnAge,
    };
  }, [
    effPtNet,
    ptNetLossPct,
    effBaseHours,
    effWorkPct,
    ptFundingSplitMode,
    monthlySavings,
    monthlyFixed,
    horizonYears,
    effPtStartAge,
    age,
    targetAge,
    ptDurationYears,
    effPtReturn,
    startCapital,
  ]);

  const handleSelectWorkPct = (pct: number) => {
    setIsCustomPctMode(false);
    onChangeAuszeit({
      ptTargetPct: pct,
      partTimeReductionPct: pct,
      ptNetLossPct: estimateNetLossPct(pct),
    });
  };

  const handlePushPartTime = () => {
    const labelDays =
      effWorkPct === 80
        ? '4-Tage-Woche'
        : effWorkPct === 75
          ? '75 %-Teilzeit'
          : `${effWorkPct} %-Teilzeit`;
    onUpsertEventInZone1({
      id: 'ev-parttime-calc',
      title: `Teilzeit: ${labelDays}`,
      type: 'savingsDelta',
      startAge: effPtStartAge,
      startMonth: 0,
      durationMonths: ptDurationYears > 0 ? ptDurationYears * 12 : 0,
      amount: -Math.round(ptCalc.savingsCut),
      enabled: true,
      category: 'Arbeit',
      note: `Ca. −${ptNetLossPct} % Netto (−${formatEuro(ptCalc.netLoss)}/Mt., ${
        ptFundingSplitMode === 'savings'
          ? 'aus Sparrate'
          : ptFundingSplitMode === 'split'
            ? '50/50 aufgeteilt'
            : 'aus Freizeit'
      }).`,
    });
    setAddedPtEvent(true);
    showToast('Teilzeit-Event in Zone 01 übernommen');
    window.setTimeout(() => setAddedPtEvent(false), 5000);
  };

  // SVG Chart Geometrie (Vollzeit vs. Teilzeit)
  const svgW = 680;
  const svgH = 210;
  const toX = (yearOffset: number) => (yearOffset / Math.max(1, horizonYears)) * svgW;
  const toY = (val: number) => svgH - (clamp(val, 0, ptCalc.maxVal) / ptCalc.maxVal) * (svgH - 12) - 4;
  const fullPath = ptCalc.pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(p.full).toFixed(1)}`)
    .join(' ');
  const ptPath = ptCalc.pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(p.pt).toFixed(1)}`)
    .join(' ');
  const startMarkerPct = clamp(((effPtStartAge - age) / Math.max(1, horizonYears)) * 100, 2, 98);
  const returnMarkerPct =
    ptCalc.returnAge !== null
      ? clamp(((ptCalc.returnAge - age) / Math.max(1, horizonYears)) * 100, 2, 98)
      : null;

  return (
    <div className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-5 sm:p-6 space-y-5`}>
      {/* Kopfzeile + Modus-Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div className="space-y-1">
          <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
            Auszeit- &amp; 4-Tage-Woche-Rechner
          </h3>
          <p className="wb-print-muted text-xs text-[#efe7dd]/65 max-w-2xl">
            {auszeitTab === 'sabbatical'
              ? 'Berechne dein komplettes Auszeit-Polster — inklusive Alltag, Reise, Versicherung und Sicherheits-Puffer — ohne deinen Notgroschen anzufassen.'
              : 'Sieh sofort, was dich ein freier Tag pro Woche monatlich, pro freiem Tag und bis zu deinem Zielalter wirklich kostet.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span className={`rounded-full border px-3 py-1 text-[10.5px] font-semibold whitespace-nowrap ${STATUS_POSITIVE.pill}`}>
              {toast}
            </span>
          )}
          <div
            role="tablist"
            aria-label="Auszeit-Modus"
            className="wb-no-print flex flex-col sm:inline-flex sm:flex-row w-full sm:w-auto gap-1 rounded-xl border border-white/[0.09] bg-[#0e0c0c] p-1 text-[11px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={auszeitTab === 'sabbatical'}
              onClick={() => setAuszeitTab('sabbatical')}
              className={`inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 font-medium transition cursor-pointer whitespace-nowrap ${
                auszeitTab === 'sabbatical'
                  ? 'bg-[#e0937a]/[0.18] border border-[#e0937a]/50 text-[#f3c1ae]'
                  : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span>Sabbatical / Auszeit</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={auszeitTab === 'parttime'}
              onClick={() => setAuszeitTab('parttime')}
              className={`inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg px-3.5 font-medium transition cursor-pointer whitespace-nowrap ${
                auszeitTab === 'parttime'
                  ? 'bg-[#e0937a]/[0.18] border border-[#e0937a]/50 text-[#f3c1ae]'
                  : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>4-Tage-Woche &amp; Teilzeit</span>
            </button>
          </div>
        </div>
      </div>

      {/* ======================== TAB 1: SABBATICAL / AUSZEIT ======================== */}
      {auszeitTab === 'sabbatical' && (
        <div className="space-y-4">
          {/* Gruppe A: Rahmen */}
          <div className={`${SURFACE_CONTROL} p-4 space-y-3`}>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/55">
              Rahmen &amp; Ansparzeit
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-end text-xs">
              <label className="flex flex-col justify-end">
                <span className="text-[10.5px] text-[#efe7dd]/70">Dauer (Monate)</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={sabbaticalMonths}
                  onChange={(e) =>
                    onChangeAuszeit({
                      sabbaticalMonths: clamp(Math.round(Number(e.target.value) || 6), 1, 24),
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              <label className="flex flex-col justify-end">
                <span className="text-[10.5px] text-[#efe7dd]/70 tabular-nums">
                  Start in (Jahren) · <strong className="text-[#e0937a]">{effStartYear}</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  max={15}
                  value={sabStartInYears}
                  onChange={(e) =>
                    onChangeAuszeit({
                      sabStartInYears: clamp(Math.round(Number(e.target.value) || 0), 0, 15),
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              <label className="flex flex-col justify-end">
                <span className="text-[10.5px] text-[#efe7dd]/70">Bereits dafür gespart (€)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(sabExistingSavings)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    onChangeAuszeit({ sabExistingSavings: d === '' ? 0 : Number(d) });
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              <div className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70 mb-1">
                  <span>Anlage-Zins (% p. a.)</span>
                  <InfoTooltip
                    title="Anlage-Zins bis zum Start"
                    text="Für kurze Horizonte unter 5 Jahren vorsichtig mit Tagesgeld rechnen (z. B. 1,5 %). Kein Börsenrisiko für fest geplante Auszeiten!"
                  />
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/[0.12] bg-[#0b0b0b] p-0.5 text-[11px] tabular-nums">
                  {[0, 1.5, 2.5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeAuszeit({ sabReturnRate: r })}
                      className={`min-h-[38px] rounded-md font-medium transition cursor-pointer ${
                        Math.abs(sabReturnRate - r) < 0.05
                          ? 'bg-[#e0937a]/20 text-[#f3c1ae]'
                          : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {formatPercent(r, 1, r === 0 ? 0 : 1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Gruppe B: Monatliche & einmalige Auszeit-Kosten */}
          <div className={`${SURFACE_CONTROL} p-4 space-y-4`}>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/55">
              Monatliche &amp; einmalige Auszeit-Kosten
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {/* 1. Laufende Fixkosten */}
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                  <span>Laufende Fixkosten (€/Mt.)</span>
                  <InfoTooltip
                    title="Laufende Fixkosten"
                    text="Miete, Strom, Internet, laufende Versicherungen und Verträge, die während deiner Auszeit weiterlaufen."
                  />
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(effSabFixed)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    onChangeAuszeit({ sabbaticalMonthlyNeed: d === '' ? 0 : Number(d) });
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              {/* 2. Alltag, Essen & Freizeit */}
              <div className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                  <span>Alltag, Essen &amp; Freizeit (€/Mt.)</span>
                  <InfoTooltip
                    title="Alltag, Essen & Freizeit"
                    text="Lebensmittel, Drogerie, Mobilität, Kaffee, Kleidung & kleine Ausgaben vor Ort — sonst wäre dein Plan zu knapp!"
                  />
                </span>
                <div className="mt-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatIntegerDE(sabLivingMonthly)}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^\d]/g, '');
                      onChangeAuszeit({ sabLivingMonthly: d === '' ? 0 : Number(d) });
                    }}
                    className="min-h-[44px] w-24 shrink-0 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <div className="flex flex-1 gap-1">
                    {[350, 500, 800].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => onChangeAuszeit({ sabLivingMonthly: v })}
                        className={`min-h-[44px] flex-1 rounded-lg border text-[10.5px] font-medium tabular-nums transition cursor-pointer ${
                          sabLivingMonthly === v
                            ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#f3c1ae]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                        }`}
                      >
                        {v} €
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Reise / Projekt einmalig */}
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                  <span>Reise / Projekt einmalig (€)</span>
                  <InfoTooltip
                    title="Reise / Projekt einmalig"
                    text="Einmalige Kosten wie Flüge, Ausrüstung, Impfungen, Weiterbildungskurs oder Visum."
                  />
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(sabOneTimeTravel)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    onChangeAuszeit({ sabOneTimeTravel: d === '' ? 0 : Number(d) });
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              {/* 5. Optional: Einnahmen während Auszeit */}
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                  <span>Einnahmen in Auszeit (€/Mt.)</span>
                  <InfoTooltip
                    title="Optionale Einnahmen"
                    text="Z. B. Untermiete deiner eigenen Wohnung oder ein kleines Nebenprojekt — senkt deinen gesamten Polster-Bedarf."
                  />
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(sabMonthlyIncomeOffset)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    onChangeAuszeit({ sabMonthlyIncomeOffset: d === '' ? 0 : Number(d) });
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              {/* 6. Sicherheits-Puffer (%) */}
              <div className="flex flex-col justify-end sm:col-span-2">
                <span className="inline-flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#efe7dd]/70 mb-1">
                  <span>Sicherheits-Puffer (%)</span>
                  <InfoTooltip
                    title="Sicherheits-Puffer"
                    text="Reserve nur für deine Auszeit — für unerwartete Preissteigerungen, Rückflug-Änderung, einen ruhigen Übergangsmonat danach oder spontane Ausgaben. 10 % ist eine solide Basis, bei Fernreisen eher 15–20 %."
                  />
                  <strong className="text-[#e0937a] tabular-nums ml-1">
                    = +{formatEuro(sabCosts.bufferEuro)}
                  </strong>
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[5, 10, 15, 20].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onChangeAuszeit({ sabbaticalBufferPct: p })}
                      className={`min-h-[44px] rounded-lg border text-xs font-medium tabular-nums transition cursor-pointer ${
                        sabbaticalBufferPct === p
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.16] text-[#f3c1ae]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      {p} %
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. Kranken- & Sozialversicherung (3-Optionen-Modellwahl) */}
            <div className="border-t border-white/[0.07] pt-3.5 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#efe7dd]/80">
                <span>Kranken- &amp; Sozialversicherung (€/Mt.)</span>
                <InfoTooltip
                  title="Kranken- & Sozialversicherung"
                  text="Bei unbezahltem Urlaub länger als 1 Monat endet in der Regel die Pflichtversicherung. Orientierungswert: ca. 260 €/Mt. für freiwillig gesetzliche Kranken- & Pflegeversicherung ohne Einkommen — genauen Betrag immer vorab bei deiner Krankenkasse erfragen!"
                />
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'zeitwert' as const,
                      title: 'Zeitwertkonto / Sabbatical-Lohn',
                      sub: '0 €/Mt. · Arbeitgeber zahlt anteilig weiter',
                    },
                    {
                      id: 'oneMonth' as const,
                      title: '1 Monat unbezahlter Urlaub',
                      sub: '0 €/Mt. · Nachversicherung (§ 7 Abs. 3 SGB IV)',
                    },
                    {
                      id: 'voluntary' as const,
                      title: 'Freiwillig versichert (ab Mt. 2)',
                      sub: `${formatEuro(sabInsuranceMonthly)}/Mt. × ${insuranceMonths} Mt. (Richtwert)`,
                    },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeAuszeit({ sabInsuranceMode: opt.id })}
                    className={`min-h-[54px] rounded-xl border p-3 text-left transition cursor-pointer ${
                      sabInsuranceMode === opt.id
                        ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.12] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                    }`}
                  >
                    <span className="block text-[11.5px] font-semibold leading-snug">
                      {opt.title}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[#efe7dd]/55 tabular-nums">
                      {opt.sub}
                    </span>
                  </button>
                ))}
              </div>

              {sabInsuranceMode === 'voluntary' && (
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2">
                    <span className="text-[10.5px] text-[#efe7dd]/65">Beitrag (€/Mt.):</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatIntegerDE(sabInsuranceMonthly)}
                      onChange={(e) => {
                        const d = e.target.value.replace(/[^\d]/g, '');
                        onChangeAuszeit({ sabInsuranceMonthly: d === '' ? 0 : Number(d) });
                      }}
                      className="min-h-[40px] w-24 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={sabInsuranceAllMonths}
                    onClick={() => onChangeAuszeit({ sabInsuranceAllMonths: !sabInsuranceAllMonths })}
                    className="inline-flex min-h-[44px] items-center gap-2.5 text-left text-[11px] text-[#efe7dd]/75 cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                        sabInsuranceAllMonths
                          ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                          : 'border-[#e0937a]/40 bg-[#0b0b0b]'
                      }`}
                    >
                      {sabInsuranceAllMonths && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                    <span>Für alle {sabbaticalMonths} Monate berechnen (statt ab Mt. 2)</span>
                  </button>
                </div>
              )}

              <p className="text-[10.5px] leading-relaxed text-[#efe7dd]/55">
                {sabInsuranceMode === 'zeitwert'
                  ? 'Dein Arbeitgeber zahlt anteilig Gehalt weiter (z. B. Ansparphase mit 80 % Lohn) — du bleibst voll sozialversichert.'
                  : sabInsuranceMode === 'oneMonth'
                    ? 'Bei bis zu 1 Monat unbezahlter Freistellung besteht in der Regel eine Nachversicherung in der gesetzlichen Krankenkasse (typisch nach § 7 Abs. 3 SGB IV) — ab Monat 2 endet die Pflichtversicherung.'
                    : 'Grober Richtwert für freiwillig gesetzliche Kranken- & Pflegeversicherung ohne Einkommen; genauen Betrag vorab bei deiner Krankenkasse erfragen! Bei Weltreise außerhalb der EU ggf. Auslandskrankenversicherung einplanen.'}
              </p>
            </div>
          </div>

          {/* 4-Farben-Kostenbalken */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/70">
                Wohin dein Auszeit-Polster fließt
              </span>
              {sabCosts.incomeTotal > 0 && (
                <span className={STATUS_POSITIVE.text}>
                  abzgl. {formatEuro(sabCosts.incomeTotal)} Einnahmen
                </span>
              )}
            </div>

            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06] border border-white/[0.07]">
              {[
                { key: 'fix', val: sabCosts.fixTotal, cls: 'bg-[#56504b]', label: 'Fixkosten' },
                { key: 'liv', val: sabCosts.livingTotal, cls: 'bg-[#d8a47f]', label: 'Alltag & Freizeit' },
                { key: 'trv', val: sabCosts.travelTotal, cls: 'bg-[#e0937a]', label: 'Reise / Projekt' },
                { key: 'ins', val: sabCosts.insTotal, cls: 'bg-[#7ab093]', label: 'Versicherung' },
                { key: 'buf', val: sabCosts.bufferEuro, cls: 'bg-[#efe7dd]/35', label: 'Puffer' },
              ].map((seg) =>
                seg.val > 0 ? (
                  <div
                    key={seg.key}
                    className={`h-full transition-all duration-300 ${seg.cls}`}
                    style={{ width: `${(seg.val / sabCosts.barTotal) * 100}%` }}
                    title={`${seg.label}: ${formatEuro(seg.val)}`}
                  />
                ) : null
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-4 gap-y-1.5 text-[10.5px] tabular-nums">
              {[
                { cls: 'bg-[#56504b]', label: 'Fixkosten', val: sabCosts.fixTotal },
                { cls: 'bg-[#d8a47f]', label: 'Alltag', val: sabCosts.livingTotal },
                { cls: 'bg-[#e0937a]', label: 'Reise / Projekt', val: sabCosts.travelTotal },
                { cls: 'bg-[#7ab093]', label: 'Versicherung', val: sabCosts.insTotal },
                { cls: 'bg-[#efe7dd]/45', label: 'Puffer', val: sabCosts.bufferEuro },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-1.5 min-w-0">
                  <span className={`h-2.5 w-2.5 rounded-sm shrink-0 ${item.cls}`} />
                  <span className="text-[#efe7dd]/65">{item.label}</span>
                  <strong className="ml-auto text-[#efe7dd] whitespace-nowrap">
                    {formatEuro(item.val)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Ergebnis-Kacheln */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                Ziel-Polster gesamt
              </p>
              <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd]">
                {formatEuro(sabCosts.totalCushion)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#efe7dd]/55">
                inkl. {formatEuro(sabCosts.bufferEuro)} Puffer ({sabbaticalBufferPct} %)
              </p>
            </div>

            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
                Noch anzusparen
              </p>
              <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd]">
                {formatEuro(sabCosts.remainingToSave)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#efe7dd]/55">
                abzgl. {formatEuro(sabExistingSavings)} bereits gespart
              </p>
            </div>

            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                Nötige Rate bis {effStartYear}
              </p>
              <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#f3c1ae]">
                {sabStartInYears <= 0
                  ? 'Sofort'
                  : `ca. ${formatEuro(sabCosts.monthlySave)}`}
              </p>
              <p className="mt-0.5 text-[10px] text-[#efe7dd]/55">
                {sabStartInYears <= 0
                  ? `${formatEuro(sabCosts.remainingToSave)} jetzt nötig`
                  : `pro Mt. · inkl. ${formatPercent(sabReturnRate, 1, 1)} Zins p. a.`}
              </p>
            </div>

            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${STATUS_POSITIVE.text}`}>
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Notgroschen-Schutz</span>
              </p>
              <p className="mt-1.5 text-xs font-semibold leading-snug text-[#efe7dd]">
                Ziel {formatEuro(emergencyTargetEuro)} (aktuell {formatEuro(currentNotgroschenEuro)} auf Konto) bleibt unangetastet.
              </p>
            </div>
          </div>

          {/* Ehrlicher Langfrist-Hinweis + 2 Aktions-Buttons */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0e0c0c]/85 p-4">
            <p className="text-[11px] leading-relaxed text-[#efe7dd]/65 max-w-2xl">
              <strong className="text-[#efe7dd]/85">
                Nebeneffekt einer {sabbaticalMonths}-monatigen unbezahlten Pause:
              </strong>{' '}
              In dieser Zeit fließen weniger Beiträge ins Depot und ggf. keine Pflichtbeiträge in die gesetzliche Rente (bei Durchschnittsverdienst grobe Orientierung: ca. 1 Rentenpunkt je vollem Jahr Pause).
            </p>

            <div className="wb-no-print flex flex-wrap items-center gap-2 shrink-0">
              {onAddGoalFromSabbatical && (
                <button
                  type="button"
                  onClick={handlePushSabGoal}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    addedAsGoal
                      ? 'border-[#7ab093]/50 bg-[#7ab093]/15 text-[#b4d9c4]'
                      : 'border-white/15 bg-[#1a1a1a] text-[#efe7dd] hover:border-[#e0937a]/55 hover:text-[#f3c1ae]'
                  }`}
                >
                  {addedAsGoal ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  <span>{addedAsGoal ? 'Als Sparziel angelegt' : 'Als Sparziel anlegen'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePushSabPause}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  addedSabPause
                    ? 'border-[#7ab093]/50 bg-[#7ab093]/15 text-[#b4d9c4]'
                    : 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#f3c1ae] hover:bg-[#e0937a]/25'
                }`}
              >
                {addedSabPause ? <Check className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
                <span>{addedSabPause ? 'Sparpause übernommen' : 'Als Sparpause in Zone 01'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================== TAB 2: 4-TAGE-WOCHE & TEILZEIT ======================== */}
      {auszeitTab === 'parttime' && (
        <div className="space-y-4">
          {/* Eingaben */}
          <div className={`${SURFACE_CONTROL} p-4 space-y-4`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end text-xs">
              <label className="flex flex-col justify-end lg:col-span-3">
                <span className="text-[10.5px] text-[#efe7dd]/70">Aktuelles Monats-Netto (€)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(effPtNet)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    onChangeAuszeit({ partTimeMonthlyNet: d === '' ? 0 : Number(d) });
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              <div className="lg:col-span-6">
                <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">
                  Arbeitszeit-Stufe
                </span>
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  {[
                    { pct: 90, label: '90 %' },
                    { pct: 80, label: '80 % (4-Tage-Woche)' },
                    { pct: 75, label: '75 %' },
                    { pct: 60, label: '60 %' },
                  ].map((opt) => (
                    <button
                      key={opt.pct}
                      type="button"
                      onClick={() => handleSelectWorkPct(opt.pct)}
                      className={`min-h-[44px] rounded-lg border px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                        !isCustomPctMode && ptTargetPct === opt.pct
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsCustomPctMode(true)}
                    className={`min-h-[44px] rounded-lg border px-3 text-[11px] font-medium transition cursor-pointer ${
                      isCustomPctMode
                        ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                        : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    Frei
                  </button>
                </div>
              </div>

              <label className="flex flex-col justify-end lg:col-span-3">
                <span className="text-[10.5px] text-[#efe7dd]/70">Vollzeit-Basis (Std./W.)</span>
                <input
                  type="number"
                  min={35}
                  max={42}
                  step={0.5}
                  value={ptCustomHoursWeek}
                  onChange={(e) =>
                    onChangeAuszeit({
                      ptCustomHoursWeek: clamp(Number(e.target.value) || 40, 35, 42),
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            {isCustomPctMode && (
              <div className="flex items-center gap-3 text-xs pt-1">
                <label className="inline-flex items-center gap-2">
                  <span className="text-[10.5px] text-[#efe7dd]/70">Eigene Stufe (%):</span>
                  <input
                    type="number"
                    min={40}
                    max={99}
                    value={ptTargetPct}
                    onChange={(e) => {
                      const v = clamp(Math.round(Number(e.target.value) || 80), 40, 99);
                      onChangeAuszeit({
                        ptTargetPct: v,
                        ptNetLossPct: estimateNetLossPct(v),
                      });
                    }}
                    className="min-h-[40px] w-20 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums"
                  />
                </label>
                <span className="text-[11px] text-[#efe7dd]/55 tabular-nums">
                  = {Math.round(effBaseHours * (effWorkPct / 100) * 10) / 10} Std./Woche
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end text-xs border-t border-white/[0.07] pt-3.5">
              {/* Steuerprogressions-Slider */}
              <div className="lg:col-span-4 space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="inline-flex items-center gap-1 text-[#efe7dd]/75">
                    <span>Geschätzter Netto-Rückgang</span>
                    <InfoTooltip
                      title="Steuerprogression in Deutschland"
                      text="In Deutschland sinkt das Netto bei 20 % weniger Brutto oft nur um etwa 13–17 %, weil die oberen besonders hoch besteuerten Euro zuerst wegfallen. Exakten Betrag über deinen Brutto-Netto-Rechner prüfen."
                    />
                  </span>
                  <strong className="text-[#e0937a] tabular-nums">−{ptNetLossPct} %</strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  aria-label="Geschätzter Netto-Rückgang"
                  value={ptNetLossPct}
                  onChange={(e) => onChangeAuszeit({ ptNetLossPct: Number(e.target.value) })}
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                      ((ptNetLossPct - 5) / 35) * 100
                    }%, #262321 ${((ptNetLossPct - 5) / 35) * 100}%, #262321 100%)`,
                  }}
                />
                <p className="text-[10px] text-[#efe7dd]/50">
                  Orientierungswert — exakten Betrag im Brutto-Netto-Rechner prüfen.
                </p>
              </div>

              {/* Start-Alter Slider */}
              <div className="lg:col-span-3 space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="text-[#efe7dd]/75">Ab Alter</span>
                  <strong className="text-[#e0937a] tabular-nums">{effPtStartAge} Jahre</strong>
                </div>
                <input
                  type="range"
                  min={age}
                  max={Math.max(age + 1, targetAge - 1)}
                  step={1}
                  aria-label="Start-Alter Teilzeit"
                  value={effPtStartAge}
                  onChange={(e) => onChangeAuszeit({ ptStartAge: Number(e.target.value) })}
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                      ((effPtStartAge - age) / Math.max(1, targetAge - 1 - age)) * 100
                    }%, #262321 ${
                      ((effPtStartAge - age) / Math.max(1, targetAge - 1 - age)) * 100
                    }%, #262321 100%)`,
                  }}
                />
                <p className="text-[10px] text-[#efe7dd]/50 tabular-nums">
                  Startjahr: {currentYear + (effPtStartAge - age)}
                </p>
              </div>

              {/* Dauer */}
              <div className="lg:col-span-5">
                <span className="block text-[10.5px] text-[#efe7dd]/75 mb-1">Dauer</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { yrs: 2, label: '2 J.' },
                    { yrs: 5, label: '5 J.' },
                    { yrs: 10, label: '10 J.' },
                    { yrs: 0, label: 'Dauerhaft' },
                  ].map((opt) => (
                    <button
                      key={opt.yrs}
                      type="button"
                      onClick={() => onChangeAuszeit({ ptDurationYears: opt.yrs })}
                      className={`min-h-[44px] rounded-lg border px-2 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                        ptDurationYears === opt.yrs
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Finanzierung der Netto-Lücke */}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
              <span className="text-[10.5px] font-semibold text-[#efe7dd]/70 mr-1">
                Netto-Lücke ({formatEuro(ptCalc.netLoss)}/Mt.) finanzieren:
              </span>
              {(
                [
                  { id: 'savings' as const, label: 'Aus Sparrate kürzen' },
                  { id: 'split' as const, label: '50 / 50 aufteilen' },
                  { id: 'everyday' as const, label: 'Aus Alltag / Freizeit' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeAuszeit({ ptFundingSplitMode: opt.id })}
                  className={`min-h-[44px] sm:min-h-[38px] rounded-full border px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                    ptFundingSplitMode === opt.id
                      ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.16] text-[#f3c1ae]'
                      : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Aha-Kennzahlen */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
                Neues Monats-Netto
              </p>
              <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd]">
                ca. {formatEuro(ptCalc.newNet)}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55">
                −{formatEuro(ptCalc.netLoss)} / Mt. (−{ptNetLossPct} %)
              </p>
            </div>

            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className={`text-[10px] font-semibold uppercase tracking-wider ${STATUS_POSITIVE.text}`}>
                Gewonnene Lebenszeit
              </p>
              <p className={`mt-1.5 font-serif-elegant text-2xl font-bold ${STATUS_POSITIVE.text}`}>
                +{ptCalc.freeDaysPerYear} Tage / J.
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/60">
                +{ptCalc.freeHoursPerWeek} Std. / W. · +{ptCalc.freeHoursPerYear} Std. / J.
              </p>
            </div>

            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                Preis pro freiem Tag
              </p>
              <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#f3c1ae]">
                ca. {formatEuro(ptCalc.costPerFreeDay)}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/60">
                ca. {formatEuro(ptCalc.costPerFreeHour)} / freie Std.
              </p>
            </div>

            <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
              <p className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${ptCalc.deltaEnd > 0 ? STATUS_CAUTION.text : STATUS_POSITIVE.text}`}>
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                <span>Effekt bis Alter {targetAge}</span>
              </p>
              <p className={`mt-1.5 font-serif-elegant text-2xl font-bold ${ptCalc.deltaEnd > 0 ? STATUS_CAUTION.text : STATUS_POSITIVE.text}`}>
                {ptCalc.deltaEnd > 0 ? `ca. −${formatEuro(ptCalc.deltaEnd)}` : '0 €'}
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/60">
                {ptCalc.deltaEnd > 0
                  ? `Ziel ca. ${formatYearsMonths(ptCalc.delayMonths)} später`
                  : 'Komplett aus Freizeit finanziert'}
              </p>
            </div>
          </div>

          {/* 2-Linien-SVG-Chart: Vollzeit (100 %) vs. Teilzeit */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-serif-elegant text-base font-semibold text-[#efe7dd]">
                Vollzeit (100 %) vs. Teilzeit ({effWorkPct} %)
              </span>
              <div className="flex flex-wrap items-center gap-4 text-[10.5px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75">
                  <span className="h-0.5 w-5 border-t-2 border-dashed border-[#efe7dd]/60" />
                  <span>100 % Vollzeit</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#f3c1ae]">
                  <span className="h-0.5 w-5 bg-[#e0937a]" />
                  <span>Dein Weg mit Teilzeit</span>
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              {/* HTML Y-Achse */}
              <div className="flex flex-col justify-between py-1 text-[10px] text-[#efe7dd]/50 tabular-nums w-12 shrink-0 text-right">
                <span>{formatAxisEuro(ptCalc.maxVal)}</span>
                <span>{formatAxisEuro(ptCalc.maxVal / 2)}</span>
                <span>0 €</span>
              </div>

              {/* SVG Linien + HTML Marker */}
              <div className="relative flex-1 min-w-0">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  preserveAspectRatio="none"
                  className="h-[190px] w-full overflow-visible"
                >
                  <line x1={0} y1={toY(0)} x2={svgW} y2={toY(0)} stroke="rgba(255,255,255,0.09)" />
                  <line x1={0} y1={toY(ptCalc.maxVal / 2)} x2={svgW} y2={toY(ptCalc.maxVal / 2)} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
                  <line x1={0} y1={toY(ptCalc.maxVal)} x2={svgW} y2={toY(ptCalc.maxVal)} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />

                  <path d={fullPath} fill="none" stroke="rgba(239,231,221,0.55)" strokeWidth="2.2" strokeDasharray="6 5" />
                  <path d={ptPath} fill="none" stroke="#e0937a" strokeWidth="2.6" />
                </svg>

                {/* Vertikaler Start-Marker */}
                <div
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/55"
                  style={{ left: `${startMarkerPct}%` }}
                >
                  <span className="absolute top-1 left-1 rounded bg-[#111]/90 border border-[#e0937a]/35 px-1.5 py-0.5 text-[9px] font-medium text-[#f3c1ae] whitespace-nowrap">
                    Start ({effPtStartAge} J.)
                  </span>
                </div>

                {/* Vertikaler Rückkehr-Marker */}
                {returnMarkerPct !== null && ptCalc.returnAge !== null && ptCalc.returnAge < targetAge && (
                  <div
                    className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#7ab093]/60"
                    style={{ left: `${returnMarkerPct}%` }}
                  >
                    <span className="absolute bottom-1 left-1 rounded bg-[#111]/90 border border-[#7ab093]/35 px-1.5 py-0.5 text-[9px] font-medium text-[#b4d9c4] whitespace-nowrap">
                      Rückkehr ({ptCalc.returnAge} J.)
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* HTML X-Achse */}
            <div className="flex justify-between pl-14 text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>Alter {age}</span>
              <span>Alter {Math.round(age + horizonYears / 2)}</span>
              <span>Alter {targetAge}</span>
            </div>
          </div>

          {/* Live Budget-Check */}
          <div
            className={`rounded-xl border px-4 py-3 text-[11.5px] leading-relaxed tabular-nums ${
              ptCalc.everydayRemainingAfter < 0
                ? STATUS_CAUTION.box
                : ptCalc.everydayRemainingAfter < 300
                  ? STATUS_HINT.box
                  : STATUS_POSITIVE.box
            }`}
          >
            <div className="flex items-start gap-2">
              {ptCalc.everydayRemainingAfter < 300 && (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <p>
                <strong>Budget-Check:</strong> Bei {formatEuro(ptCalc.newNet)} neuem Netto,{' '}
                {formatEuro(monthlyFixed)} Fixkosten und {formatEuro(ptCalc.restSavings)} Rest-Sparrate bleiben dir{' '}
                <strong>
                  {ptCalc.everydayRemainingAfter < 0
                    ? `−${formatEuro(Math.abs(ptCalc.everydayRemainingAfter))}`
                    : formatEuro(ptCalc.everydayRemainingAfter)}{' '}
                  / Mt.
                </strong>{' '}
                für Alltag &amp; Freizeit.
              </p>
            </div>
          </div>

          {/* Brückenteilzeit-Tipp + CTA */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0e0c0c]/85 p-4">
            <p className="text-[11px] leading-relaxed text-[#efe7dd]/65 max-w-2xl">
              <strong className="text-[#efe7dd]/85">Praxis-Tipp (Brückenteilzeit):</strong>{' '}
              In Betrieben mit in der Regel mehr als 45 Beschäftigten gibt es unter gesetzlichen Voraussetzungen (§ 9a TzBfG) einen Anspruch auf <strong>befristete Teilzeit (1–5 Jahre)</strong> mit Rückkehrrecht auf Vollzeit. Auch die gesetzliche Rente wächst in Teilzeit etwas langsamer.
            </p>

            <button
              type="button"
              onClick={handlePushPartTime}
              className={`wb-no-print inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                addedPtEvent
                  ? 'border-[#7ab093]/50 bg-[#7ab093]/15 text-[#b4d9c4]'
                  : 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#f3c1ae] hover:bg-[#e0937a]/25'
              }`}
            >
              {addedPtEvent ? <Check className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
              <span>{addedPtEvent ? 'Teilzeit-Event übernommen' : 'Als Teilzeit-Event in Zone 01'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SabbaticalCard;
