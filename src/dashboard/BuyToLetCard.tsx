import React, { useMemo, useState } from 'react';
import { Building2, ChevronDown, TrendingUp } from 'lucide-react';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_TOOL,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { QuietSelect } from './QuietSelect';
import {
  MobileStickyResultBar,
  MobileZonePanel,
  activateMobileZone,
  scrollToDashboardTabStart,
} from './MobileTabHelpers';
import { GERMAN_STATES_2026, getGermanState } from './germanRealEstateData';
import type { GermanStateCode } from './germanRealEstateData';
import {
  clamp,
  formatEuro,
  formatIntegerDE,
  formatAxisEuro,
  formatPercent,
} from './LebensplanParts';
import type { RvbTaxMix } from './LebensplanTab';

export type BtlAfaPct = 2.0 | 2.5 | 3.0 | 5.0;
export type BtlHorizonYears = 10 | 15 | 20;

export interface BuyToLetConfig {
  btlState: GermanStateCode;
  btlPurchasePrice: number;
  btlAreaSqm: number;
  btlIncludeBroker: boolean;
  btlNotaryPct: number;
  btlRenovationEuro: number;
  btlEquity: number;
  btlInterestRatePct: number;
  btlRepaymentRatePct: number;
  btlFixedYears: number;
  btlFollowupRatePct: number;
  btlMonthlyRent: number;
  btlRentIncreasePct: number;
  btlMaintenanceMonthly: number;
  btlWegAdminMonthly: number;
  btlVacancyPct: number;
  btlOtherNonRecovMonthly: number;
  btlBuildingSharePct: number;
  btlAfaPct: BtlAfaPct;
  btlPersonalTaxPct: number;
  btlAppreciationPct: 0 | 1 | 2;
  btlHorizonYears?: BtlHorizonYears;
  btlIncludeNkInAfa?: boolean;
  btlIncludeExitTaxes?: boolean;
  btlSellingBrokerPct?: number;
  btlIncludeBankCheck?: boolean;
}

export const DEFAULT_BUY_TO_LET: BuyToLetConfig = {
  btlState: 'NW',
  btlPurchasePrice: 220000,
  btlAreaSqm: 60,
  btlIncludeBroker: true,
  btlNotaryPct: 1.5,
  btlRenovationEuro: 0,
  btlEquity: 25454,
  btlInterestRatePct: 4.0,
  btlRepaymentRatePct: 2.0,
  btlFixedYears: 10,
  btlFollowupRatePct: 4.5,
  btlMonthlyRent: 850,
  btlRentIncreasePct: 2.0,
  btlMaintenanceMonthly: 50,
  btlWegAdminMonthly: 32,
  btlVacancyPct: 3,
  btlOtherNonRecovMonthly: 15,
  btlBuildingSharePct: 75,
  btlAfaPct: 2.0,
  btlPersonalTaxPct: 35,
  btlAppreciationPct: 1,
  btlHorizonYears: 10,
  btlIncludeNkInAfa: true,
  btlIncludeExitTaxes: true,
  btlSellingBrokerPct: 3.57,
  btlIncludeBankCheck: true,
};

export interface BuyToLetCardProps {
  config: BuyToLetConfig;
  onChange: (next: BuyToLetConfig) => void;
  investedReturn: number;
  fundamentTaxMix?: RvbTaxMix;
}

const computeBlendedDepotTaxPct = (mix?: RvbTaxMix): number => {
  if (!mix) return 18.46; // Standard Aktien-ETF mit 30 % Teilfreistellung
  const base = 26.375;
  const sum =
    Math.max(0, mix.etfPct) +
    Math.max(0, mix.mixedFundPct) +
    Math.max(0, mix.stockPct) +
    Math.max(0, mix.cryptoTaxFreePct) +
    Math.max(0, mix.metalTaxFreePct);
  if (sum <= 0) return base * 0.7;
  return (
    (Math.max(0, mix.etfPct) * base * 0.7 +
      Math.max(0, mix.mixedFundPct) * base * 0.85 +
      Math.max(0, mix.stockPct) * base) /
    sum
  );
};

interface SimPoint {
  year: number;
  immoEquity: number;
  depotVal: number;
  debt: number;
  cfAfterTaxMonthly: number;
}

const simulateBuyToLet = (
  config: BuyToLetConfig,
  closingPct: number,
  safeDepotReturn: number,
  depotTaxPct: number,
  appreciationOverride?: number,
  priceOverride?: number
) => {
  const horizon: BtlHorizonYears =
    config.btlHorizonYears === 15 || config.btlHorizonYears === 20
      ? config.btlHorizonYears
      : 10;
  const purchasePrice = priceOverride !== undefined ? priceOverride : config.btlPurchasePrice;
  const apprecPct =
    appreciationOverride !== undefined ? appreciationOverride : config.btlAppreciationPct;
  const includeNkInAfa = config.btlIncludeNkInAfa ?? true;
  const includeExitTaxes = config.btlIncludeExitTaxes ?? true;
  const sellingBrokerPct = clamp(config.btlSellingBrokerPct ?? 3.57, 0, 7.14);

  const closingEuro = purchasePrice * (closingPct / 100);
  const renoEuro = Math.max(0, config.btlRenovationEuro);
  const totalInvest = purchasePrice + closingEuro + renoEuro;
  const initialLoan = Math.max(0, totalInvest - Math.max(0, config.btlEquity));
  const effectiveEquity = Math.max(1, config.btlEquity);

  const grossAnnualRent = config.btlMonthlyRent * 12;
  const vacancyFrac = clamp(config.btlVacancyPct, 0, 25) / 100;
  const vacancyLossMonthly = config.btlMonthlyRent * vacancyFrac;
  const effMonthlyRent = Math.max(0, config.btlMonthlyRent - vacancyLossMonthly);

  const fixedNonRecovMonthly =
    Math.max(0, config.btlMaintenanceMonthly) +
    Math.max(0, config.btlWegAdminMonthly) +
    Math.max(0, config.btlOtherNonRecovMonthly);
  const totalBewirtschMonthly = fixedNonRecovMonthly + vacancyLossMonthly;

  const grossYieldPct = purchasePrice > 0 ? (grossAnnualRent / purchasePrice) * 100 : 0;
  const kaufpreisfaktor = grossAnnualRent > 0 ? purchasePrice / grossAnnualRent : 0;
  const netYieldPct =
    totalInvest > 0 ? ((grossAnnualRent - totalBewirtschMonthly * 12) / totalInvest) * 100 : 0;

  const monthlyRateInit =
    initialLoan * ((config.btlInterestRatePct + config.btlRepaymentRatePct) / 100 / 12);
  const mIntInit = config.btlInterestRatePct / 100 / 12;
  const mIntFollow = config.btlFollowupRatePct / 100 / 12;
  const taxRate = clamp(config.btlPersonalTaxPct, 0, 50) / 100;

  // AfA-Basis nach § 7 EStG (inkl. Kaufnebenkosten falls aktiviert)
  const afaBasisTotal =
    (purchasePrice + (includeNkInAfa ? closingEuro : 0) + renoEuro) *
    (clamp(config.btlBuildingSharePct, 10, 95) / 100);
  const afaAnnualY1 = afaBasisTotal * (config.btlAfaPct / 100);
  const afaMonthlyY1 = afaAnnualY1 / 12;

  // Jahr 1 exakte Aufschlüsselung
  let dCheck = initialLoan;
  let interestY1 = 0;
  let principalY1 = 0;
  for (let m = 0; m < 12; m += 1) {
    if (dCheck <= 0) break;
    const i = dCheck * mIntInit;
    const pay = Math.min(dCheck + i, monthlyRateInit);
    const p = Math.max(0, pay - i);
    interestY1 += i;
    principalY1 += p;
    dCheck = Math.max(0, dCheck - p);
  }
  const interestMonthlyY1 = interestY1 / 12;
  const principalMonthlyY1 = principalY1 / 12;

  const cashflowPreTaxMonthly = effMonthlyRent - fixedNonRecovMonthly - monthlyRateInit;
  const taxableAnnualY1 = effMonthlyRent * 12 - fixedNonRecovMonthly * 12 - interestY1 - afaAnnualY1;
  const taxEffectMonthlyY1 = (-taxableAnnualY1 * taxRate) / 12;
  const cashflowAfterTaxMonthly = cashflowPreTaxMonthly + taxEffectMonthlyY1;

  // EK-Rendite Jahr 1 (isoliert ohne NK-Abzug im Jahr 0)
  const apprecEuroY1 = purchasePrice * (apprecPct / 100);
  const roeY1Pct =
    ((cashflowAfterTaxMonthly * 12 + principalY1 + apprecEuroY1) / effectiveEquity) * 100;

  // Break-even-Werte (Jahr 1)
  const denomVac = Math.max(0.1, 1 - vacancyFrac);
  const beRentPreTax = (monthlyRateInit + fixedNonRecovMonthly) / denomVac;
  const beRentAfterTaxEff =
    taxRate < 0.99
      ? (monthlyRateInit + fixedNonRecovMonthly * (1 - taxRate) - interestMonthlyY1 * taxRate - afaMonthlyY1 * taxRate) /
        (1 - taxRate)
      : monthlyRateInit + fixedNonRecovMonthly;
  const beRentAfterTax = Math.max(0, beRentAfterTaxEff / denomVac);

  // DSCR = Nettomiete (nach Ausfall & fixen nicht uml. Kosten) ÷ Bankrate
  const dscr = monthlyRateInit > 0 ? (effMonthlyRent - fixedNonRecovMonthly) / monthlyRateInit : 0;

  // Mehrjahres-Simulation (10 / 15 / 20 J.)
  let debt = initialLoan;
  let propVal = purchasePrice;
  let curRent = config.btlMonthlyRent;
  let curFixCost = fixedNonRecovMonthly;
  let curAfaBase = afaBasisTotal;
  let activeRateMonthly = monthlyRateInit;
  let followupRateMonthly = monthlyRateInit;
  let debtAtFixedEnd = 0;

  let depotVal = Math.max(0, config.btlEquity);
  let depotBasis = Math.max(0, config.btlEquity);
  let totalTopUp = 0;
  let cumSurplus = 0;
  let firstPositiveCfYear: number | null = cashflowAfterTaxMonthly >= 0 ? 1 : null;

  const mDepot = Math.pow(1 + safeDepotReturn / 100, 1 / 12) - 1;
  const mApprec = Math.pow(1 + apprecPct / 100, 1 / 12) - 1;

  const yearTopUps: number[] = [];

  const pts: SimPoint[] = [
    {
      year: 0,
      immoEquity: propVal - debt,
      depotVal: depotVal,
      debt,
      cfAfterTaxMonthly: cashflowAfterTaxMonthly,
    },
  ];

  for (let y = 1; y <= horizon; y += 1) {
    if (y > 1) {
      curRent *= 1 + config.btlRentIncreasePct / 100;
      curFixCost *= 1.02;
    }

    const inFollow = config.btlFixedYears > 0 && y > config.btlFixedYears;
    if (config.btlFixedYears > 0 && y === config.btlFixedYears + 1) {
      debtAtFixedEnd = debt;
      const remMonths = Math.max(12, (horizon - config.btlFixedYears) * 12);
      if (debt > 0) {
        if (mIntFollow > 0) {
          followupRateMonthly =
            (debt * mIntFollow) / (1 - Math.pow(1 + mIntFollow, -remMonths));
        } else {
          followupRateMonthly = debt / remMonths;
        }
      } else {
        followupRateMonthly = 0;
      }
      activeRateMonthly = followupRateMonthly;
    }

    const mIntRate = inFollow ? mIntFollow : mIntInit;
    const yrRentEff = curRent * (1 - vacancyFrac);

    let yrInterest = 0;
    let yrCashPre = 0;
    for (let m = 0; m < 12; m += 1) {
      let pay = 0;
      if (debt > 0) {
        const i = debt * mIntRate;
        pay = Math.min(debt + i, activeRateMonthly);
        debt = Math.max(0, debt - Math.max(0, pay - i));
        yrInterest += i;
      }
      yrCashPre += yrRentEff - curFixCost - pay;
      propVal *= 1 + mApprec;
    }

    const yrAfa =
      config.btlAfaPct === 5.0
        ? curAfaBase * 0.05
        : afaBasisTotal * (config.btlAfaPct / 100);
    if (config.btlAfaPct === 5.0) curAfaBase = Math.max(0, curAfaBase - yrAfa);

    const yrTaxable = yrRentEff * 12 - curFixCost * 12 - yrInterest - yrAfa;
    const yrTaxEffect = -yrTaxable * taxRate;
    const yrCfAfterTaxMonthly = (yrCashPre + yrTaxEffect) / 12;

    if (firstPositiveCfYear === null && yrCfAfterTaxMonthly >= 0) {
      firstPositiveCfYear = y;
    }

    // Exakter monatlicher Zuschuss nach Steuern ins Vergleichs-Depot!
    const monthlyTopUp = Math.max(0, -yrCfAfterTaxMonthly);
    const monthlySurplus = Math.max(0, yrCfAfterTaxMonthly);
    totalTopUp += monthlyTopUp * 12;
    cumSurplus += monthlySurplus * 12;
    yearTopUps.push(monthlyTopUp);

    for (let m = 0; m < 12; m += 1) {
      depotVal = depotVal * (1 + mDepot) + monthlyTopUp;
      depotBasis += monthlyTopUp;
    }

    // Bei aktivem Toggle gilt der Abzug in jedem Jahr („wenn du in Jahr X verkaufst“) — Legende & Kurve bleiben so konsistent
    const sellCostEnd = includeExitTaxes ? propVal * (sellingBrokerPct / 100) : 0;
    const depotTaxEnd = includeExitTaxes
      ? Math.max(0, depotVal - depotBasis) * (depotTaxPct / 100)
      : 0;

    pts.push({
      year: y,
      immoEquity: propVal - sellCostEnd - debt + cumSurplus,
      depotVal: depotVal - depotTaxEnd,
      debt,
      cfAfterTaxMonthly: yrCfAfterTaxMonthly,
    });
  }

  const last = pts[pts.length - 1];
  // Gleiche Basis für beide: echter annualisierter IRR auf identischen Einzahlungen (EK + monatlicher Zuschuss)
  const equityIn = Math.max(0, config.btlEquity);
  const computeIrrPct = (endValue: number): number => {
    if (equityIn + totalTopUp <= 0) return 0;
    const n = horizon * 12;
    const fv = (r: number) => {
      let acc = equityIn * Math.pow(1 + r, n);
      for (let m = 1; m <= n; m += 1) {
        const topUp = yearTopUps[Math.min(yearTopUps.length - 1, Math.ceil(m / 12) - 1)] ?? 0;
        acc += topUp * Math.pow(1 + r, n - m);
      }
      return acc;
    };
    const target = Math.max(1, endValue);
    let lo = -0.02;
    let hi = 0.05;
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (fv(mid) < target) lo = mid;
      else hi = mid;
    }
    return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100;
  };
  const roeAvgPct = computeIrrPct(last.immoEquity);
  const depotIrrPct = computeIrrPct(last.depotVal);

  return {
    horizon,
    closingEuro,
    totalInvest,
    initialLoan,
    afaBasisTotal,
    afaMonthlyY1,
    grossYieldPct,
    netYieldPct,
    kaufpreisfaktor,
    vacancyLossMonthly,
    totalBewirtschMonthly,
    monthlyRateInit,
    followupRateMonthly,
    debtAtFixedEnd,
    interestMonthlyY1,
    principalMonthlyY1,
    cashflowPreTaxMonthly,
    taxEffectMonthlyY1,
    cashflowAfterTaxMonthly,
    beRentPreTax,
    beRentAfterTax,
    dscr,
    roeY1Pct,
    roeAvgPct,
    depotIrrPct,
    totalTopUp,
    immoEnd: last.immoEquity,
    depotEnd: last.depotVal,
    firstPositiveCfYear,
    pts,
    hasFollowupWindow: config.btlFixedYears > 0 && config.btlFixedYears < horizon,
  };
};

export const BuyToLetCard: React.FC<BuyToLetCardProps> = ({
  config,
  onChange,
  investedReturn,
  fundamentTaxMix,
}) => {
  const [rightChartMode, setRightChartMode] = useState<'curve' | 'bars'>('curve');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [showFinanzierungMobile, setShowFinanzierungMobile] = useState<boolean>(false);
  const [showSteuerMobile, setShowSteuerMobile] = useState<boolean>(false);

  const update = <K extends keyof BuyToLetConfig>(key: K, val: BuyToLetConfig[K]) =>
    onChange({ ...config, [key]: val });

  const stateMeta = getGermanState(config.btlState);
  const brokerPct = config.btlIncludeBroker ? stateMeta.brokerBuyerPct : 0;
  const closingPct =
    Math.round((stateMeta.grEStPct + config.btlNotaryPct + brokerPct) * 1000) / 1000;
  const safeDepotReturn = Math.max(1, investedReturn || 7.23);
  const depotTaxPct = useMemo(
    () => computeBlendedDepotTaxPct(fundamentTaxMix),
    [fundamentTaxMix]
  );

  const horizon: BtlHorizonYears =
    config.btlHorizonYears === 15 || config.btlHorizonYears === 20
      ? config.btlHorizonYears
      : 10;
  const includeNkInAfa = config.btlIncludeNkInAfa ?? true;
  const includeExitTaxes = config.btlIncludeExitTaxes ?? true;

  const calc = useMemo(
    () => simulateBuyToLet(config, closingPct, safeDepotReturn, depotTaxPct),
    [config, closingPct, safeDepotReturn, depotTaxPct]
  );

  // Max. Kaufpreis für exakt 0 € Cashflow nach Steuern (Bisektion)
  const maxBreakEvenPrice = useMemo(() => {
    let low = 20000;
    let high = Math.max(400000, config.btlPurchasePrice * 1.5);
    const evalCf = (p: number) =>
      simulateBuyToLet(config, closingPct, safeDepotReturn, depotTaxPct, undefined, p)
        .cashflowAfterTaxMonthly;
    if (evalCf(low) < 0) return low;
    if (evalCf(high) >= 0) return high;
    for (let i = 0; i < 28; i += 1) {
      const mid = (low + high) / 2;
      if (evalCf(mid) >= 0) low = mid;
      else high = mid;
    }
    return Math.round((low + high) / 2);
  }, [config, closingPct, safeDepotReturn, depotTaxPct]);

  // Kompakter Wertsteigerungs-Vergleich (0 % | 1 % | 2 %)
  const apprecSensitivity = useMemo(
    () =>
      ([0, 1, 2] as const).map((pct) => {
        const s = simulateBuyToLet(config, closingPct, safeDepotReturn, depotTaxPct, pct);
        return { pct, diff: s.immoEnd - s.depotEnd, immoEnd: s.immoEnd, depotEnd: s.depotEnd };
      }),
    [config, closingPct, safeDepotReturn, depotTaxPct]
  );

  const euroPerSqm =
    config.btlAreaSqm > 0 ? config.btlMonthlyRent / config.btlAreaSqm : 0;
  const beRentPreSqm = config.btlAreaSqm > 0 ? calc.beRentPreTax / config.btlAreaSqm : 0;
  const beRentAfterSqm = config.btlAreaSqm > 0 ? calc.beRentAfterTax / config.btlAreaSqm : 0;

  // Echter Kaskaden-Wasserfall (Jahr 1 / Monat)
  const cascade = useMemo(() => {
    let run = 0;
    const step = (label: string, delta: number, isTotal = false) => {
      const from = isTotal ? 0 : run;
      const to = isTotal ? delta : run + delta;
      if (!isTotal) run = to;
      return {
        label,
        delta,
        from,
        to,
        isTotal,
        lo: Math.min(from, to),
        hi: Math.max(from, to),
      };
    };
    const items = [
      step('Kaltmiete', config.btlMonthlyRent),
      step('Bewirtschaftung', -calc.totalBewirtschMonthly),
      step('Bankzinsen', -calc.interestMonthlyY1),
      step('Tilgung', -calc.principalMonthlyY1),
      step(calc.taxEffectMonthlyY1 >= 0 ? 'Steuer-Erstattung' : 'Steuer-Last', calc.taxEffectMonthlyY1),
      step('Cashflow n. St.', calc.cashflowAfterTaxMonthly, true),
    ];
    const minV = Math.min(0, ...items.map((it) => it.lo)) - 60;
    const maxV = Math.max(100, ...items.map((it) => it.hi)) + 60;
    const span = Math.max(1, maxV - minV);
    const zeroPct = ((0 - minV) / span) * 100;
    const roundSymmetric = (v: number) => (v < 0 ? -Math.round(Math.abs(v)) : Math.round(v));
    const roundedParts = items
      .filter((it) => !it.isTotal)
      .reduce((s, it) => s + roundSymmetric(it.delta), 0);
    const roundedTotal = roundSymmetric(items[items.length - 1].delta);
    const roundingDiff = roundedTotal - roundedParts;
    const roundingOff = roundingDiff !== 0;
    return { items, minV, maxV, span, zeroPct, roundingOff, roundedParts, roundedTotal, roundingDiff };
  }, [config.btlMonthlyRent, calc]);

  // SVG 2-Linien-Vermögenskurve (saubere Nice-Ticks inkl. expliziter 0-€-Linie!)
  const rawMaxCurve = Math.max(
    10000,
    ...calc.pts.map((p) => Math.max(p.immoEquity, p.depotVal))
  );
  const rawMinCurve = Math.min(0, ...calc.pts.map((p) => Math.min(p.immoEquity, p.depotVal)));
  const yAxisScale = (() => {
    const rawSpan = Math.max(10000, rawMaxCurve * 1.04 - (rawMinCurve < 0 ? rawMinCurve * 1.04 : 0));
    const targetStep = rawSpan / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(targetStep)));
    const mult = targetStep / mag;
    let niceMult = 1;
    if (mult > 5) niceMult = 10;
    else if (mult > 2.5) niceMult = 5;
    else if (mult > 2) niceMult = 2.5;
    else if (mult > 1) niceMult = 2;
    const step = niceMult * mag;
    const hi = Math.ceil((rawMaxCurve * 1.02) / step) * step;
    const lo = rawMinCurve < -100 ? Math.floor((rawMinCurve * 1.02) / step) * step : 0;
    const ticks: number[] = [];
    for (let v = lo; v <= hi + step * 0.05; v += step) {
      ticks.push(Math.abs(v) < 1 ? 0 : Math.round(v));
    }
    if (!ticks.includes(0) && lo < 0 && hi > 0) {
      ticks.push(0);
      ticks.sort((a, b) => a - b);
    }
    // Falls zu viele Ticks (> 6) oder zu eng nebeneinander: auf markante Stufen ausdünnen (0 € immer behalten!)
    let displayTicks = [...ticks];
    if (displayTicks.length > 5 && lo < 0) {
      const top = displayTicks[displayTicks.length - 1];
      const bot = displayTicks[0];
      const midPos = Math.round(top / 2 / step) * step;
      displayTicks = Array.from(new Set([bot, 0, ...(midPos > 0 && midPos < top ? [midPos] : []), top])).sort((a, b) => a - b);
    }
    return { lo, hi, ticks: displayTicks.reverse() };
  })();
  const minCurve = yAxisScale.lo;
  const maxCurve = yAxisScale.hi;
  const spanCurve = Math.max(1, maxCurve - minCurve);
  const svgW = 600;
  const svgH = 200;
  const toX = (y: number) => (y / horizon) * svgW;
  const toY = (v: number) => (1 - (v - minCurve) / spanCurve) * svgH;

  const activePt =
    (hoveredYear !== null ? calc.pts.find((p) => p.year === hoveredYear) : undefined) ??
    calc.pts[calc.pts.length - 1];
  const maxBar = Math.max(1000, calc.immoEnd, calc.depotEnd);
  const rateDeltaFollow = calc.hasFollowupWindow ? calc.followupRateMonthly - calc.monthlyRateInit : 0;
  const exitLabelImmo = includeExitTaxes ? '(nach Makler)' : '(vor Verk.-Kosten)';
  const exitLabelDepot = includeExitTaxes ? '(nach Steuer)' : '(vor Steuer)';

  return (
    <div className={`wb-card ${SURFACE_STAGE} p-5 sm:p-6 space-y-5`}>
      {/* Kompakte Steuerleiste: Horizont + fairer Exit-Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0c0c]/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/60">
            Horizont:
          </span>
          {([10, 15, 20] as const).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => update('btlHorizonYears', h)}
              className={`min-h-[44px] sm:min-h-[38px] rounded-full border px-3.5 text-xs font-medium transition cursor-pointer tabular-nums ${
                horizon === h
                  ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.16] text-[#f3c1ae]'
                  : 'border-white/[0.12] bg-[#141312] text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              {h} J.
            </button>
          ))}
          <span className="text-[10.5px] text-[#efe7dd]/50">
            (ab 10 J. privat nach § 23 EStG i. d. R. steuerfrei)
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={includeExitTaxes}
            onClick={() => update('btlIncludeExitTaxes', !includeExitTaxes)}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
              includeExitTaxes
                ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#f3c1ae]'
                : 'border-white/[0.12] bg-[#141312] text-[#efe7dd]/70 hover:text-[#efe7dd]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${includeExitTaxes ? 'bg-[#e0937a]' : 'bg-[#efe7dd]/35'}`}
            />
            <span>Verkaufskosten &amp; Depot-Steuer einrechnen</span>
          </button>
          <InfoTooltip
            title="Fairer Netto-Vergleich"
            text={`Zieht beim Immobilienverkauf nach ${horizon} J. optional ${formatPercent(config.btlSellingBrokerPct ?? 3.57, 2, 2)} Verkaufs-Makler ab und beim Depot ${formatPercent(depotTaxPct, 2, 2)} Misch-Steuer auf den Gewinn.`}
          />
        </div>
      </div>

      <MobileZonePanel zoneId="immo-btl-inputs" className="space-y-4 pb-32 lg:pb-0 print:pb-0">
      {/* 2 symmetrische Eingabe-Spalten */}
      <div id="immo-btl-inputs" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* LINKS: Objekt, Kauf & Finanzierung */}
        <div className={`wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-5 space-y-4`}>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]">
                <Building2 className="h-3.5 w-3.5 text-[#e0937a]" /> Objekt &amp; Kauf
              </p>
              <span className="text-[10.5px] text-[#e0937a] tabular-nums">
                NK: {formatPercent(closingPct, 2, 2)} ({formatEuro(calc.closingEuro)})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs items-end">
              <div className="flex flex-col justify-end sm:col-span-6 min-w-0">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70 mb-1">
                  <span>Bundesland (GrESt)</span>
                  <InfoTooltip
                    title="Grunderwerbsteuer (GrESt 2026)"
                    text="Je nach Bundesland zwischen 3,5 % (Bayern) und 6,5 % (z. B. NRW, Brandenburg, Saarland, Schleswig-Holstein)."
                  />
                </span>
                <QuietSelect
                  ariaLabel="Bundesland (GrESt)"
                  sheetTitle="Bundesland (GrESt 2026)"
                  value={config.btlState}
                  onChange={(val) => update('btlState', val as GermanStateCode)}
                  options={GERMAN_STATES_2026.map((st) => ({
                    value: st.code,
                    label: `${st.name} · ${formatPercent(st.grEStPct, 1, 1)}`,
                  }))}
                  triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                />
              </div>

              <div className="flex flex-col justify-end sm:col-span-3">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70 mb-1">
                  <span>Makler</span>
                  <InfoTooltip
                    title="Maklerprovision"
                    text="Typischer Käuferanteil in Deutschland meist 3,57 % inkl. MwSt. (Hamburg 3,125 %)."
                  />
                </span>
                <button
                  type="button"
                  onClick={() => update('btlIncludeBroker', !config.btlIncludeBroker)}
                  className={`min-h-[44px] w-full rounded-lg border px-2 text-[11px] font-medium tabular-nums cursor-pointer whitespace-nowrap ${
                    config.btlIncludeBroker
                      ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65'
                  }`}
                >
                  {config.btlIncludeBroker ? `${formatPercent(stateMeta.brokerBuyerPct, 3, 2)}` : '0 %'}
                </button>
              </div>

              <label className="flex flex-col justify-end sm:col-span-3">
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                  <span>Notar %</span>
                  <InfoTooltip
                    title="Notar & Grundbuch"
                    text="Standard ca. 1,5 % des Kaufpreises für Kaufvertrag, Auflassung und Grundbucheintrag."
                  />
                </span>
                <input
                  type="number"
                  min={1}
                  max={2.5}
                  step={0.1}
                  value={config.btlNotaryPct}
                  onChange={(e) => update('btlNotaryPct', clamp(Number(e.target.value) || 1.5, 1, 2.5))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs items-end">
              <label className="flex flex-col justify-end">
                <span className="text-[10px] text-[#efe7dd]/65">Kaufpreis (€)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(config.btlPurchasePrice)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    update('btlPurchasePrice', d === '' ? 0 : Number(d));
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="text-[10px] text-[#efe7dd]/65">Fläche (m²)</span>
                <input
                  type="number"
                  min={15}
                  max={500}
                  value={config.btlAreaSqm}
                  onChange={(e) => update('btlAreaSqm', clamp(Math.round(Number(e.target.value) || 60), 15, 500))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end col-span-2 sm:col-span-1">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Sanierung (€)</span>
                  <InfoTooltip
                    title="15-%-Grenze beachten"
                    text="Bei größeren Renovierungen in den ersten 3 Jahren über 15 % des Gebäudewerts greift oft die 15-%-Grenze (anschaffungsnahe Herstellungskosten — nur über AfA abschreibbar, nicht sofort!)."
                  />
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(config.btlRenovationEuro)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    update('btlRenovationEuro', d === '' ? 0 : Number(d));
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>
            {config.btlRenovationEuro > 0 && (
              <p className={`text-[10px] ${STATUS_HINT.text}`}>
                Hinweis: Bei Renovierungen über 15 % des Gebäudewerts binnen 3 Jahren greift oft die 15-%-Grenze (nur über AfA absetzbar).
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
            <button
              type="button"
              aria-expanded={showFinanzierungMobile}
              onClick={() => setShowFinanzierungMobile((v) => !v)}
              className="lg:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/80 cursor-pointer"
            >
              <span>Finanzierung ({formatEuro(config.btlEquity)} EK · {formatPercent(config.btlInterestRatePct, 1, 1)})</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${showFinanzierungMobile ? 'rotate-180' : ''}`}
              />
            </button>
            <div className={`${showFinanzierungMobile ? 'space-y-3' : 'hidden lg:block lg:space-y-3'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="hidden lg:block text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/70">
                Finanzierung
              </p>
              <button
                type="button"
                onClick={() => update('btlEquity', Math.round(calc.closingEuro))}
                className="min-h-[44px] lg:min-h-[36px] rounded-md px-2 text-[10.5px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/10 cursor-pointer tabular-nums"
              >
                NK decken ({formatEuro(calc.closingEuro)})
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs items-end">
              <label className="flex flex-col justify-end col-span-2 sm:col-span-1">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Eigenkapital (€)</span>
                  <InfoTooltip
                    title="Eigenkapital"
                    text="Bei Kapitalanlagen oft mindestens die Kaufnebenkosten (NK); 10–20 % extra verbessern meist den Zinssatz."
                  />
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(config.btlEquity)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    update('btlEquity', d === '' ? 0 : Number(d));
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="text-[10px] text-[#efe7dd]/65">Sollzins (%)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={config.btlInterestRatePct}
                  onChange={(e) => update('btlInterestRatePct', clamp(Number(e.target.value) || 0, 0, 10))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Tilgung (%)</span>
                  <InfoTooltip
                    title="Tilgung = Vermögensaufbau"
                    text="Tilgung baut direkt dein Eigentum auf — kein verlorenes Geld wie Zinsen!"
                  />
                </span>
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={config.btlRepaymentRatePct}
                  onChange={(e) => update('btlRepaymentRatePct', clamp(Number(e.target.value) || 0.5, 0.5, 10))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            <div className="grid grid-cols-12 gap-2.5 text-xs items-end">
              <div className="col-span-8">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65 mb-1">
                  <span>Zinsbindung</span>
                  <InfoTooltip
                    title="Zinsbindung & Anschlusszins"
                    text="Nach Ablauf der Zinsbindung wird die Restschuld zum Anschlusszins weiterfinanziert — bei Horizonten > 10 J. sofort sichtbar!"
                  />
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px]">
                  {[10, 15, 20].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => update('btlFixedYears', yr)}
                      className={`min-h-[44px] lg:min-h-[40px] rounded-md font-medium cursor-pointer ${
                        config.btlFixedYears === yr
                          ? 'bg-[#e0937a]/20 text-[#e0937a]'
                          : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {yr} J.
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col justify-end col-span-4">
                <span className="text-[10px] text-[#efe7dd]/65">Anschlussz. %</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={config.btlFollowupRatePct}
                  onChange={(e) => update('btlFollowupRatePct', clamp(Number(e.target.value) || 0, 0, 10))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            <div className="rounded-lg border border-white/[0.06] bg-[#0b0a0a]/80 px-3 py-2 text-[10.5px] tabular-nums space-y-1">
              <p className="text-[#efe7dd]/65">
                Darlehen: <strong className="text-[#efe7dd]">{formatEuro(calc.initialLoan)}</strong> · Rate J1–J{config.btlFixedYears}:{' '}
                <strong className="text-[#e0937a]">{formatEuro(calc.monthlyRateInit)} / Mt.</strong>
              </p>
              {calc.hasFollowupWindow && (
                <p className={rateDeltaFollow > 0 ? STATUS_HINT.text : STATUS_POSITIVE.text}>
                  Rate ab J{config.btlFixedYears + 1} (Anschluss {formatPercent(config.btlFollowupRatePct, 1, 1)}, Volltilgung bis J{horizon}):{' '}
                  <strong>
                    {formatEuro(calc.followupRateMonthly)} / Mt. ({rateDeltaFollow >= 0 ? '+' : '−'}
                    {formatEuro(Math.abs(rateDeltaFollow))})
                  </strong>
                </p>
              )}
            </div>
            </div>
          </div>
        </div>

        {/* RECHTS: Miete, Bewirtschaftung & Steuer (§ 21 EStG) */}
        <div className={`wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-5 space-y-4`}>
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Miete &amp; Bewirtschaftung (nicht umlagefähig)
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs items-end">
              <label className="flex flex-col justify-end">
                <span className="flex items-center justify-between gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Kaltmiete (€/Mt.)</span>
                  <strong className="text-[#e0937a] tabular-nums">
                    {euroPerSqm.toFixed(2).replace('.', ',')} €/m²
                  </strong>
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(config.btlMonthlyRent)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    update('btlMonthlyRent', d === '' ? 0 : Number(d));
                  }}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Mietsteigerung (% p. a.)</span>
                  <InfoTooltip
                    title="Mietsteigerung"
                    text="Konservativ meist ca. 1,5–2,0 % p. a. (orientiert an Inflation / Mietspiegel)."
                  />
                </span>
                <input
                  type="number"
                  min={0}
                  max={6}
                  step={0.5}
                  value={config.btlRentIncreasePct}
                  onChange={(e) => update('btlRentIncreasePct', clamp(Number(e.target.value) || 0, 0, 6))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs items-end">
              <label className="flex flex-col justify-end">
                <span className="flex items-center justify-between gap-1 text-[10px] text-[#efe7dd]/65">
                  <span className="inline-flex items-center gap-1">
                    <span>Instandh.-Rücklage (€)</span>
                    <InfoTooltip
                      title="Instandhaltungsrücklage"
                      text="Für Dach, Heizung, Fassade & Fenster — Mieter zahlen diese nicht!"
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => update('btlMaintenanceMonthly', Math.round((config.btlAreaSqm * 10) / 12))}
                    className="text-[9.5px] font-semibold text-[#e0937a] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    10 €/m²/J.
                  </button>
                </span>
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={config.btlMaintenanceMonthly}
                  onChange={(e) => update('btlMaintenanceMonthly', Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Hausverwaltung (€/Mt.)</span>
                  <InfoTooltip
                    title="VDIV-Orientierung 2026"
                    text="Laut VDIV-Branchenbarometer 2026 im Schnitt ca. 32 € netto je Einheit/Mt. nicht umlagefähig."
                  />
                </span>
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={config.btlWegAdminMonthly}
                  onChange={(e) => update('btlWegAdminMonthly', Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Mietausfallwagnis (%)</span>
                  <InfoTooltip
                    title="Mietausfallwagnis"
                    text="Rechnerische Reserve für Leerstand zwischen Mieterwechseln oder Zahlungsausfälle — 2–4 % sind üblich."
                  />
                </span>
                <input
                  type="number"
                  min={0}
                  max={15}
                  step={0.5}
                  value={config.btlVacancyPct}
                  onChange={(e) => update('btlVacancyPct', clamp(Number(e.target.value) || 0, 0, 15))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Sonst. nicht uml. (€/Mt.)</span>
                  <InfoTooltip
                    title="Sonstige nicht umlagefähige Kosten"
                    text="Kosten, die der Vermieter nicht auf die Nebenkosten umlegen darf, z. B. Bankgebühren, Steuerberater, Kleinreparaturen."
                  />
                </span>
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={config.btlOtherNonRecovMonthly}
                  onChange={(e) => update('btlOtherNonRecovMonthly', Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>
          </div>

          <div className="space-y-3 border-t border-white/[0.07] pt-3.5">
            <button
              type="button"
              aria-expanded={showSteuerMobile}
              onClick={() => setShowSteuerMobile((v) => !v)}
              className="lg:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/80 cursor-pointer"
            >
              <span>Steuer &amp; Wertentwicklung (AfA {formatPercent(config.btlAfaPct, 1, 1)})</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${showSteuerMobile ? 'rotate-180' : ''}`}
              />
            </button>
            <p className="hidden lg:block text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/70">
              Steuer (§ 21 EStG) &amp; Wertentwicklung
            </p>
            <div className={`${showSteuerMobile ? 'space-y-3' : 'hidden lg:block lg:space-y-3'}`}>

            <div className="grid grid-cols-2 gap-2.5 text-xs items-end">
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Gebäudeanteil (%)</span>
                  <InfoTooltip
                    title="Gebäudeanteil (AfA)"
                    text="Nur das Gebäude verliert über Zeit an Wert und darf abgeschrieben werden — der Boden/Grundstück nie!"
                  />
                </span>
                <input
                  type="number"
                  min={10}
                  max={95}
                  step={5}
                  value={config.btlBuildingSharePct}
                  onChange={(e) => update('btlBuildingSharePct', clamp(Number(e.target.value) || 75, 10, 95))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="flex flex-col justify-end">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>Grenzsteuersatz (%)</span>
                  <InfoTooltip
                    title="Persönlicher Grenzsteuersatz"
                    text="Der Steuersatz auf deinen obersten verdienten Euro — nicht dein Durchschnittssteuersatz."
                  />
                </span>
                <input
                  type="number"
                  min={0}
                  max={45}
                  step={1}
                  value={config.btlPersonalTaxPct}
                  onChange={(e) => update('btlPersonalTaxPct', clamp(Number(e.target.value) || 0, 0, 45))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                  <span>AfA-Satz</span>
                  <InfoTooltip
                    title="AfA-Abschreibung (§ 7 EStG)"
                    text="2,0 % (1925–2022) · 2,5 % (vor 1925) · 3,0 % (Neubau ab 2023) · 5,0 % degressiv (jedes Jahr 5 % vom sinkenden Restbuchwert, Baubeginn 10/2023–09/2029). Zusätzlich möglich: § 7b EStG — optionale QNG-Sonder-AfA bei EH40-Neubau (bis 5.200 €/m², Bemessungsgrundlage auf 4.000 €/m² gedeckelt)."
                  />
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeNkInAfa}
                  onClick={() => update('btlIncludeNkInAfa', !includeNkInAfa)}
                  className="inline-flex min-h-[44px] lg:min-h-[24px] items-center gap-1.5 text-[10.5px] lg:text-[10px] text-[#efe7dd]/75 cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-4 w-7 items-center rounded-full border transition ${
                      includeNkInAfa ? 'border-[#e0937a] bg-[#e0937a]/25' : 'border-white/[0.12] bg-[#181818]'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition-transform ${
                        includeNkInAfa ? 'translate-x-3.5 bg-[#e0937a]' : 'translate-x-0.5 bg-neutral-400'
                      }`}
                    />
                  </span>
                  <span>Anschaffungsnebenkosten mit abschreiben</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10.5px]">
                {(
                  [
                    { val: 2.0 as const, label: '2,0 %', sub: '1925–2022' },
                    { val: 2.5 as const, label: '2,5 %', sub: 'vor 1925' },
                    { val: 3.0 as const, label: '3,0 %', sub: 'ab 2023' },
                    { val: 5.0 as const, label: '5,0 % deg.', sub: '10/23–09/29' },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => update('btlAfaPct', opt.val)}
                    className={`min-h-[44px] rounded-lg border px-2 py-1 text-center transition cursor-pointer ${
                      config.btlAfaPct === opt.val
                        ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.16] text-[#f3c1ae]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="block font-semibold">{opt.label}</span>
                    <span className="block text-[9px] opacity-70">{opt.sub}</span>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[#efe7dd]/60 tabular-nums">
                AfA-Basis: <strong className="text-[#efe7dd]">{formatEuro(calc.afaBasisTotal)}</strong> →{' '}
                <strong className="text-[#e0937a]">{formatEuro(calc.afaMonthlyY1)} / Mt.</strong> steuerlich absetzbar
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/65">
                <span>Wertsteigerung p. a.</span>
                <InfoTooltip
                  title="Wertsteigerung konservativ rechnen"
                  text="Historisch lagen deutsche Wohnimmobilien laut Bundesbank/BIS (1970–2024) real nur knapp über 0 % — konservativ mit 0–2 % planen."
                />
              </span>
              <div className="inline-flex gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px]">
                {([0, 1, 2] as const).map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => update('btlAppreciationPct', pct)}
                    className={`min-h-[44px] lg:min-h-[40px] rounded-md px-3 font-medium cursor-pointer tabular-nums ${
                      config.btlAppreciationPct === pct
                        ? 'bg-[#e0937a]/20 text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    {pct} %
                  </button>
                ))}
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>
      <MobileStickyResultBar
        visibleInZoneId="immo-btl-inputs"
        eyebrow="Cashflow / Mt."
        value={`${calc.cashflowAfterTaxMonthly >= 0 ? '+' : '\u2212'}${formatEuro(Math.abs(calc.cashflowAfterTaxMonthly))}`}
        tone={calc.cashflowAfterTaxMonthly >= 0 ? 'positive' : 'caution'}
        actionLabel="Auswertung →"
        onAction={() => {
          activateMobileZone('immo-btl-result', { tabKey: 'immobilie' });
          scrollToDashboardTabStart();
        }}
      />
      </MobileZonePanel>

      <MobileZonePanel zoneId="immo-btl-result" className="space-y-4">
      {/* 4 Kern-Kennzahlen (KPI 4 ehrlich mit Ø H J. groß!) */}
      <div id="immo-btl-result" className="scroll-mt-24 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 tabular-nums">
        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
          <p className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
            <span>Brutto-Mietrendite</span>
            <InfoTooltip
              title="Brutto-Mietrendite"
              text="Jahreskaltmiete ÷ Kaufpreis. Daumenregel: Grob ab ca. 5–6 % wird ein Objekt bei 4 % Zins rechnerisch interessanter."
            />
          </p>
          <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd]">
            {formatPercent(calc.grossYieldPct, 1, 1)}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55">
            Faktor: {calc.kaufpreisfaktor.toFixed(1).replace('.', ',')}× Jahreskaltmiete
          </p>
        </div>

        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
          <p className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
            <span>Netto-Mietrendite</span>
            <InfoTooltip
              title="Netto-Mietrendite"
              text="(Kaltmiete − nicht umlagefähige Kosten) ÷ Gesamtinvestition inkl. Kaufnebenkosten & Sanierung."
            />
          </p>
          <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd]">
            {formatPercent(calc.netYieldPct, 1, 1)}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55">
            Bewirtsch.: {formatEuro(calc.totalBewirtschMonthly)} / Mt.
          </p>
        </div>

        <div
          className={`wb-print-bg-soft rounded-xl border p-4 ${
            calc.cashflowAfterTaxMonthly >= 0 ? STATUS_POSITIVE.box : STATUS_CAUTION.box
          }`}
        >
          <p className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-85">
            <span>Cashflow / Monat (n. St.)</span>
            <InfoTooltip
              title="Monatlicher Cashflow"
              text="Dein monatlicher Überschuss bzw. Zuzahlungsbedarf nach allen Kosten & Steuern."
            />
          </p>
          <p className="mt-1.5 font-serif-elegant text-2xl font-bold">
            {calc.cashflowAfterTaxMonthly >= 0 ? '+' : '−'}
            {formatEuro(Math.abs(calc.cashflowAfterTaxMonthly))}
          </p>
          <p className="mt-0.5 text-[10.5px] opacity-80">
            Vor Steuern: {calc.cashflowPreTaxMonthly >= 0 ? '+' : '−'}
            {formatEuro(Math.abs(calc.cashflowPreTaxMonthly))} / Mt.
          </p>
        </div>

        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
          <p className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
            <span className="inline-flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              <span>EK-Rendite (Hebel)</span>
            </span>
            <InfoTooltip
              title="Echte Gesamtrendite vs. Jahr 1"
              text="Weil Kaufnebenkosten im Jahr 0 sofort weg sind, sieht Jahr 1 allein durch den Hebel oft viel schöner aus als die echte Gesamtrendite über 10 Jahre. Immobilie und Depot werden hier auf derselben Basis verglichen: annualisierter Effektivzins (IRR) auf dein Eigenkapital plus alle monatlichen Zuschüsse."
            />
          </p>
          <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#f3c1ae]">
            Ø {horizon} J.: {formatPercent(calc.roeAvgPct, 1, 1)}
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-[#efe7dd]/55">
            p. a. (IRR auf alle Einzahlungen) · Depot gleich gerechnet:{' '}
            <strong className="text-[#efe7dd]/80">{formatPercent(calc.depotIrrPct, 1, 1)} p. a.</strong>
          </p>
          <p className="mt-0.5 text-[10px] text-[#efe7dd]/45">
            J1 (ohne NK-Verlust): {formatPercent(calc.roeY1Pct, 1, 1)}
          </p>
        </div>
      </div>

      {/* Highlight-Panel: Trägt sich die Wohnung selbst? */}
      <div className={`wb-print-bg-soft relative overflow-hidden ${SURFACE_TOOL} p-4 sm:p-5 space-y-3.5`}>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#e0937a] to-transparent"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
            Trägt sich die Wohnung selbst?
          </h4>
          <span
            className={`rounded-full border px-3 py-0.5 text-[10.5px] font-semibold tabular-nums ${
              calc.cashflowAfterTaxMonthly >= 0
                ? STATUS_POSITIVE.pill
                : calc.cashflowAfterTaxMonthly >= -50
                  ? STATUS_HINT.pill
                  : STATUS_CAUTION.pill
            }`}
          >
            {calc.cashflowAfterTaxMonthly >= 0
              ? 'Selbsttragend ✓'
              : calc.cashflowAfterTaxMonthly >= -50
                ? `Knapp (${formatEuro(calc.cashflowAfterTaxMonthly)}/Mt.)`
                : `Zuschuss-Objekt (−${formatEuro(Math.abs(calc.cashflowAfterTaxMonthly))}/Mt.)`}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 p-3">
            <span className="block text-[10px] text-[#efe7dd]/55">Mindest-Miete (vor St.)</span>
            <strong className="mt-1 block text-sm text-[#efe7dd]">
              ca. {formatEuro(calc.beRentPreTax)} / Mt.
            </strong>
            <span className="text-[10px] text-[#efe7dd]/45">
              {beRentPreSqm.toFixed(2).replace('.', ',')} €/m² ohne Steuer-Effekt
            </span>
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 p-3">
            <span className="block text-[10px] text-[#e0937a]">Mindest-Miete (n. St., J1)</span>
            <strong className="mt-1 block text-sm text-[#f3c1ae]">
              ca. {formatEuro(calc.beRentAfterTax)} / Mt.
            </strong>
            <span className="text-[10px] text-[#efe7dd]/45">
              {beRentAfterSqm.toFixed(2).replace('.', ',')} €/m² für 0 € Cashflow
            </span>
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 p-3">
            <span className="block text-[10px] text-[#efe7dd]/55">Max. Kaufpreis (0 € CF)</span>
            <strong className="mt-1 block text-sm text-[#efe7dd]">
              ca. {formatEuro(maxBreakEvenPrice)}
            </strong>
            <span className="text-[10px] text-[#efe7dd]/45">
              Verhandlungs-Anker bei {formatEuro(config.btlEquity)} EK · {formatEuro(config.btlMonthlyRent)} Miete
            </span>
          </div>
          <div className="rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 p-3">
            <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/55">
              <span>Mietdeckungsgrad (DSCR)</span>
              <InfoTooltip
                title="DSCR (Nettomiete ÷ Bankrate)"
                text="Banken mögen bei Kapitalanlagen oft ≥ 1,0× — darunter zahlt der Eigentümer laufend zu."
              />
            </span>
            <strong className={`mt-1 block text-sm ${calc.dscr >= 1 ? STATUS_POSITIVE.text : STATUS_HINT.text}`}>
              {calc.dscr.toFixed(2).replace('.', ',')}×
            </strong>
            <span className="text-[10px] text-[#efe7dd]/45">
              Zuschuss {horizon} J.: ca. {formatEuro(calc.totalTopUp)}
            </span>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
          {calc.cashflowAfterTaxMonthly >= 0 ? (
            <>
              Bei {formatEuro(config.btlMonthlyRent)} Kaltmiete ({euroPerSqm.toFixed(2).replace('.', ',')} €/m²) trägt sich die Wohnung im Jahr 1 selbst (+{formatEuro(calc.cashflowAfterTaxMonthly)}/Mt. nach Steuern).
            </>
          ) : (
            <>
              Bei {formatEuro(config.btlMonthlyRent)} Kaltmiete ({euroPerSqm.toFixed(2).replace('.', ',')} €/m²) zahlst du im Jahr 1 rund{' '}
              <strong className={STATUS_CAUTION.text}>{formatEuro(Math.abs(calc.cashflowAfterTaxMonthly))} / Mt.</strong>{' '}
              (nach Steuern) zu. Erst ab ca. <strong>{formatEuro(calc.beRentAfterTax)} / Mt.</strong> trägt sich die Wohnung selbst — oder bei einem Kaufpreis um <strong>{formatEuro(maxBreakEvenPrice)}</strong>.
              {calc.firstPositiveCfYear !== null
                ? ` Durch Mietsteigerung ab Jahr ${calc.firstPositiveCfYear} positiv.`
                : ` Über ${horizon} Jahre bleibt sie ein Zuschuss-Objekt.`}
            </>
          )}
        </p>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="immo-btl-chart" className="space-y-4">
      {/* Echter Kaskaden-Wasserfall + 2-Linien-Vermögenskurve / Endwert */}
      <div id="immo-btl-chart" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Kaskaden-Wasserfall Jahr 1 */}
        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-serif-elegant text-base font-semibold text-[#efe7dd]">
              Cashflow-Wasserfall (Jahr 1 / Monat)
            </h4>
            <span className="text-[10px] text-[#efe7dd]/50 tabular-nums">
              AfA: {formatEuro(calc.afaMonthlyY1)}/Mt.
            </span>
          </div>

          <div className="space-y-2 text-[11px] tabular-nums">
            {cascade.items.map((it) => {
              const leftPct = ((it.lo - cascade.minV) / cascade.span) * 100;
              const widthPct = Math.max(1.5, ((it.hi - it.lo) / cascade.span) * 100);
              const isPos = it.delta >= 0;
              return (
                <div key={it.label} className="grid grid-cols-12 items-center gap-2">
                  <span className={`col-span-5 leading-tight ${it.isTotal ? 'font-semibold text-[#efe7dd]' : 'text-[#efe7dd]/70'}`}>
                    {it.label}
                  </span>
                  <div className="relative col-span-4 h-3.5 rounded bg-white/[0.04] overflow-hidden">
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 w-px bg-[#efe7dd]/35"
                      style={{ left: `${cascade.zeroPct}%` }}
                    />
                    <div
                      className={`absolute top-0.5 bottom-0.5 rounded-sm ${
                        it.isTotal
                          ? isPos
                            ? 'bg-[#7ab093]'
                            : 'bg-[#c96a61]'
                          : isPos
                            ? 'bg-[#e0937a]/85'
                            : 'bg-[#c96a61]/70'
                      }`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span
                    className={`col-span-3 text-right font-semibold whitespace-nowrap ${
                      it.isTotal
                        ? isPos
                          ? STATUS_POSITIVE.text
                          : STATUS_CAUTION.text
                        : isPos
                          ? STATUS_POSITIVE.text
                          : 'text-[#efe7dd]/80'
                    }`}
                  >
                    {isPos ? '+' : '−'}
                    {formatEuro(Math.abs(it.delta))}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-[10.5px] leading-relaxed text-[#efe7dd]/60 border-t border-white/[0.06] pt-2">
            Wichtig: <strong className="text-[#efe7dd]/85">Tilgung ({formatEuro(calc.principalMonthlyY1)})</strong> ist kein verlorenes Geld — sie reduziert deine Schulden und erhöht dein Vermögen!
            {cascade.roundingOff && (
              <span className="mt-1 block text-[10px] text-[#efe7dd]/45 tabular-nums">
                Rundungshinweis: Summe der gerundeten Einzelzeilen ({cascade.roundedParts >= 0 ? '+' : '\u2212'}{formatEuro(Math.abs(cascade.roundedParts))}) weicht durch Cent-Rundung um{' '}
                {cascade.roundingDiff > 0 ? '+' : '\u2212'}{Math.abs(cascade.roundingDiff)}{'\u00a0'}€ vom exakten Cashflow ({cascade.roundedTotal >= 0 ? '+' : '\u2212'}{formatEuro(Math.abs(cascade.roundedTotal))}) ab.
              </span>
            )}
          </p>
        </div>

        {/* Rechts: Vermögens-Kurve | Endwert */}
        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif-elegant text-base font-semibold text-[#efe7dd]">
              Immobilie vs. Depot ({horizon} J.)
            </h4>
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => setRightChartMode('curve')}
                className={`min-h-[44px] lg:min-h-[34px] rounded-md px-2.5 font-medium cursor-pointer ${
                  rightChartMode === 'curve' ? 'bg-[#e0937a]/20 text-[#f3c1ae]' : 'text-[#efe7dd]/60'
                }`}
              >
                Vermögens-Kurve
              </button>
              <button
                type="button"
                onClick={() => setRightChartMode('bars')}
                className={`min-h-[44px] lg:min-h-[34px] rounded-md px-2.5 font-medium cursor-pointer ${
                  rightChartMode === 'bars' ? 'bg-[#e0937a]/20 text-[#f3c1ae]' : 'text-[#efe7dd]/60'
                }`}
              >
                Endwert ({horizon} J.)
              </button>
            </div>
          </div>

          {rightChartMode === 'curve' ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-4 text-[10.5px]">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/85">
                  <span className="h-0.5 w-4 bg-[#efe7dd]" /> Immobilie (EK nach Schuld) {exitLabelImmo}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                  <span className="h-0.5 w-4 bg-[#e0937a]" /> Depot (EK + Zuschuss) {exitLabelDepot}
                </span>
              </div>

              <div className="flex gap-2">
                <div className="relative text-right text-[10px] text-[#efe7dd]/55 tabular-nums w-12 shrink-0 h-[175px]">
                  {yAxisScale.ticks.map((tv) => (
                    <span
                      key={tv}
                      className={`absolute right-0 -translate-y-1/2 whitespace-nowrap leading-none ${
                        tv === 0 ? 'text-[#efe7dd]/75 font-medium' : ''
                      }`}
                      style={{ top: `${clamp((1 - (tv - minCurve) / spanCurve) * 100, 0, 100)}%` }}
                    >
                      {formatAxisEuro(tv)}
                    </span>
                  ))}
                </div>
                <div
                  className="relative flex-1 min-w-0 h-[175px]"
                  onMouseLeave={() => setHoveredYear(null)}
                >
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} preserveAspectRatio="none" className="h-full w-full">
                    {yAxisScale.ticks.map((tv) => (
                      <line
                        key={tv}
                        x1={0}
                        x2={svgW}
                        y1={toY(tv)}
                        y2={toY(tv)}
                        stroke={tv === 0 ? 'rgba(239,231,221,0.16)' : 'rgba(239,231,221,0.06)'}
                        strokeDasharray={tv === 0 ? undefined : '4 4'}
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                    <path
                      d={calc.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(p.immoEquity).toFixed(1)}`).join(' ')}
                      fill="none"
                      stroke="#efe7dd"
                      strokeWidth={2.2}
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={calc.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.year).toFixed(1)} ${toY(p.depotVal).toFixed(1)}`).join(' ')}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth={2.6}
                      vectorEffect="non-scaling-stroke"
                    />
                    {calc.pts.map((p) => (
                      <rect
                        key={p.year}
                        x={toX(p.year) - svgW / Math.max(2, horizon * 2)}
                        y={0}
                        width={svgW / Math.max(1, horizon)}
                        height={svgH}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredYear(p.year)}
                        onClick={() => setHoveredYear(p.year)}
                      />
                    ))}
                  </svg>

                  {calc.hasFollowupWindow && (
                    <div
                      className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#d8a47f]/65"
                      style={{ left: `${(config.btlFixedYears / horizon) * 100}%` }}
                    >
                      <span className="absolute top-1 left-1 rounded bg-[#111]/90 border border-[#d8a47f]/35 px-1.5 py-0.5 text-[9px] text-[#f3c1ae] whitespace-nowrap">
                        J{config.btlFixedYears} Zinsb.
                      </span>
                    </div>
                  )}

                  {hoveredYear !== null && (
                    <div
                      className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/60"
                      style={{ left: `${(hoveredYear / horizon) * 100}%` }}
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-between pl-14 text-[10px] text-[#efe7dd]/50 tabular-nums">
                <span>Start (J0)</span>
                <span>J{Math.round(horizon / 2)}</span>
                <span>J{horizon}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0b0a0a]/80 px-3 py-1.5 text-[10.5px] tabular-nums">
                <span className="text-[#efe7dd]/65">J{activePt.year}:</span>
                <span className="text-[#efe7dd]">
                  Immo: <strong>{formatEuro(activePt.immoEquity)}</strong>{' '}
                  <span className="text-[#efe7dd]/55">{exitLabelImmo}</span>
                </span>
                <span className="text-[#e0937a]">
                  Depot: <strong>{formatEuro(activePt.depotVal)}</strong>{' '}
                  <span className="text-[#e0937a]/70">{exitLabelDepot}</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs tabular-nums">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#efe7dd]/80">Immobilie (nach {horizon} J.) {exitLabelImmo}</span>
                  <strong className="text-[#e0937a]">{formatEuro(calc.immoEnd)}</strong>
                </div>
                <div className="h-4 w-full rounded-md bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-md bg-gradient-to-r from-[#c07a63] to-[#e0937a]"
                    style={{ width: `${clamp((calc.immoEnd / maxBar) * 100, 4, 100)}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#efe7dd]/80">Depot (EK + mtl. Zuschuss) {exitLabelDepot}</span>
                  <strong className={STATUS_POSITIVE.text}>{formatEuro(calc.depotEnd)}</strong>
                </div>
                <div className="h-4 w-full rounded-md bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-md bg-[#7ab093]"
                    style={{ width: `${clamp((calc.depotEnd / maxBar) * 100, 4, 100)}%` }}
                  />
                </div>
              </div>

              <p className="text-[10.5px] text-[#efe7dd]/65">
                Gesamt gezahlter Zuschuss über {horizon} J.: <strong>{formatEuro(calc.totalTopUp)}</strong> · Differenz:{' '}
                <strong className={calc.immoEnd >= calc.depotEnd ? 'text-[#f3c1ae]' : STATUS_HINT.text}>
                  {calc.immoEnd >= calc.depotEnd ? 'Immo +' : 'Depot +'}
                  {formatEuro(Math.abs(calc.immoEnd - calc.depotEnd))}
                </strong>
              </p>
            </div>
          )}

          {/* Klickbarer Wertsteigerungs-Einzeiler */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2.5 text-[10px] tabular-nums">
            <span className="text-[#efe7dd]/50 mr-1">Wertsteigerung:</span>
            {apprecSensitivity.map((item) => (
              <button
                key={item.pct}
                type="button"
                onClick={() => update('btlAppreciationPct', item.pct)}
                className={`rounded-md border px-2 py-1 cursor-pointer transition whitespace-nowrap ${
                  config.btlAppreciationPct === item.pct
                    ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#f3c1ae]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                }`}
              >
                {item.pct} %: {item.diff >= 0 ? 'Immo +' : 'Depot +'}
                {Math.round(Math.abs(item.diff) / 1000)} Tsd.
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dezenter Hinweis */}
      <p className="text-[11px] leading-relaxed text-[#efe7dd]/55">
        Allgemeine Finanzbildung (Modellrechnung, Stand 12/2026) — keine Steuer- oder Anlageberatung. Zinsen nach Ende der Zinsbindung, Leerstand und Klumpenrisiko (ein Objekt statt tausender Firmen) separat prüfen!
      </p>
      </MobileZonePanel>
    </div>
  );
};

export default BuyToLetCard;
