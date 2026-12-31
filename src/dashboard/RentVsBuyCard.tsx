import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, Building2, ArrowRight, Check, ChevronDown } from 'lucide-react';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  STATUS_CAUTION,
  STATUS_POSITIVE,
  STATUS_HINT,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { QuietSelect } from './QuietSelect';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  MobileCollapsibleSection,
  MobileStickyResultBar,
  MobileZonePanel,
  OptimisticReturnHint,
  activateMobileZone,
  scrollToDashboardTabStart,
  useMobileZoneContext,
} from './MobileTabHelpers';
import {
  GERMAN_STATES_2026,
  getGermanState,
  MORTGAGE_RATE_PRESETS_2026,
  MAINTENANCE_II_BV_2026,
  MAINTENANCE_TIERS_2026,
  KFW_PROGRAMS_2026,
} from './germanRealEstateData';
import type { GermanStateCode, MaintenanceTierId, KfwProgramId } from './germanRealEstateData';
import { AmortizationScheduleCard } from './AmortizationScheduleCard';
import type { AmortizationRow } from './AmortizationScheduleCard';
import {
  INFLATION_RATE,
  clamp,
  formatEuro,
  formatIntegerDE,
  formatAxisEuro,
  formatPercent,
} from './LebensplanParts';
import type { RentVsBuyConfig, RvbTaxMix } from './LebensplanTab';
import { GrannyFlatModule, computeGrannyFlatImpact } from './GrannyFlatModule';

export type RvbReturnBasis = 'invested' | 'world7' | 'total' | 'custom';

const TIE_THRESHOLD_EURO = 25000;

const DEFAULT_TAX_MIX: RvbTaxMix = {
  etfPct: 67,
  mixedFundPct: 0,
  stockPct: 20,
  cryptoTaxFreePct: 13,
  metalTaxFreePct: 0,
  churchTaxPct: 0,
};

// Deutsche Abgeltungssteuer + Soli (+ optional Kirchensteuer 8 / 9 %)
const computeBaseCapTaxPct = (churchTaxPct: 0 | 8 | 9 = 0): number => {
  const k = churchTaxPct / 100;
  if (k <= 0) return 26.375;
  const e = 0.25 / (1 + 0.25 * k);
  return e * (1 + 0.055 + k) * 100;
};

const computeBlendedTaxPct = (mix: RvbTaxMix): number => {
  const base = computeBaseCapTaxPct(mix.churchTaxPct ?? 0);
  const sum =
    Math.max(0, mix.etfPct) +
    Math.max(0, mix.mixedFundPct) +
    Math.max(0, mix.stockPct) +
    Math.max(0, mix.cryptoTaxFreePct) +
    Math.max(0, mix.metalTaxFreePct);
  if (sum <= 0) return base * 0.7;
  const etfRate = base * 0.7; // 30 % Teilfreistellung
  const mixedRate = base * 0.85; // 15 % Teilfreistellung
  const weighted =
    (Math.max(0, mix.etfPct) * etfRate +
      Math.max(0, mix.mixedFundPct) * mixedRate +
      Math.max(0, mix.stockPct) * base) /
    sum;
  return weighted;
};

// Exakte Rückrechnung: Wie viel Euro brutto verkaufen für gewünschtes Netto-Eigenkapital?
const computeDepotWithdrawal = (
  netEquityNeeded: number,
  gainSharePct: number,
  freeAllowance: number,
  blendedTaxPct: number
): { grossSale: number; immediateTax: number } => {
  const E = Math.max(0, netEquityNeeded);
  const g = clamp(gainSharePct, 0, 100) / 100;
  const t = clamp(blendedTaxPct, 0, 45) / 100;
  const A = Math.max(0, freeAllowance);

  if (E <= 0 || g <= 0 || t <= 0) {
    return { grossSale: E, immediateTax: 0 };
  }
  if (E * g <= A) {
    return { grossSale: E, immediateTax: 0 };
  }
  const denom = 1 - g * t;
  const grossSale = denom > 0.01 ? (E - A * t) / denom : E;
  const taxableGain = Math.max(0, grossSale * g - A);
  const immediateTax = taxableGain * t;
  return { grossSale: Math.max(E, grossSale), immediateTax };
};

interface RvbSimResult {
  pts: { year: number; buyNet: number; rentNet: number; debt: number; buyerSideEtf: number; propNet: number }[];
  last: { year: number; buyNet: number; rentNet: number; debt: number; buyerSideEtf: number; propNet: number };
  diffEnd: number;
  ticks: number[];
  maxVal: number;
  minVal: number;
  span: number;
  years: number;
  initialLoan: number;
  closingCostsEuro: number;
  closingCostsPct: number;
  renovationEuro: number;
  sellingCostEndEuro: number;
  mAnnuity: number;
  followupAnnuity: number;
  debtAtFixedEnd: number;
  totalInterestPaid: number;
  totalMaintenancePaid: number;
  totalRentPaid: number;
  totalElwContribution: number;
  annualInterestY1: number;
  payoffYear: number | null;
  breakEvenYear: number | null;
  etfReturnUsedPct: number;
  endPropertyValue: number;
  effectiveInitRatePct: number;
  kfwLoanUsed: number;
  scheduleRows: AmortizationRow[];
}

const buildNiceTicksWithZero = (rawMin: number, rawMax: number): {
  min: number;
  max: number;
  ticks: number[];
} => {
  const candidates = [25_000, 50_000, 100_000, 200_000, 250_000, 500_000, 1_000_000];
  const minBound = rawMin < 0 ? rawMin * 1.08 : 0;
  const maxBound = Math.max(10_000, rawMax * 1.06);

  let step = 250_000;
  for (const c of candidates) {
    const low = minBound < 0 ? Math.floor(minBound / c) * c : 0;
    const high = Math.ceil(maxBound / c) * c;
    const count = Math.round((high - low) / c) + 1;
    if (count >= 4 && count <= 6) {
      step = c;
      break;
    }
  }

  let min = minBound < 0 ? Math.floor(minBound / step) * step : 0;
  let max = Math.ceil(maxBound / step) * step;
  if (max <= min) max = min + step * 3;

  let guard = 0;
  while (Math.round((max - min) / step) + 1 > 6 && guard < 4) {
    step *= 2;
    min = minBound < 0 ? Math.floor(minBound / step) * step : 0;
    max = Math.ceil(maxBound / step) * step;
    guard += 1;
  }

  const ticks: number[] = [];
  for (let v = max; v >= min - 1; v -= step) {
    ticks.push(Math.abs(v) < 1 ? 0 : v);
  }
  return { min, max, ticks };
};

const formatTsdEuro = (absEuro: number): string => {
  const abs = Math.abs(absEuro);
  if (abs >= 1_000_000) {
    return `+${(abs / 1_000_000).toFixed(2).replace('.', ',')} Mio. €`;
  }
  if (abs >= 1000) {
    return `+${Math.round(abs / 1000)} Tsd. €`;
  }
  return `+${Math.round(abs)} €`;
};

const formatMatrixCompact = (absEuro: number): string => {
  const abs = Math.abs(absEuro);
  if (abs >= 1_000_000) {
    return `+${(abs / 1_000_000).toFixed(2).replace('.', ',')}M\u00a0€`;
  }
  if (abs >= 1000) {
    return `+${Math.round(abs / 1000)}k\u00a0€`;
  }
  return `+${Math.round(abs)}\u00a0€`;
};

const formatSunkShort = (euro: number): string => {
  const abs = Math.abs(euro);
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  return `${Math.round(abs / 1000)}k`;
};

const formatSignedStart = (euro: number): string => {
  const rounded = Math.round(euro);
  if (rounded < 0) return `−${formatIntegerDE(Math.abs(rounded))} €`;
  return `+${formatIntegerDE(rounded)} €`;
};

const formatCompactK = (euro: number): string => {
  const abs = Math.abs(euro);
  const sign = euro < 0 ? '−' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2).replace('.', ',')}\u00a0Mio.\u00a0€`;
  }
  if (abs >= 1000) {
    return `${sign}${formatIntegerDE(Math.round(abs / 1000))}\u00a0k\u00a0€`;
  }
  return `${sign}${formatEuro(abs)}`;
};

const runRvbSimulation = (
  cfg: RentVsBuyConfig,
  closingCostsPct: number,
  etfReturnPct: number,
  appreciationPct: number,
  includeTaxes: boolean,
  sellingCostPct: number,
  etfTaxEffPct: number,
  showReal: boolean,
  renterStartCapital: number,
  elwMonthlyContribution: number,
  rentOverride?: number
): RvbSimResult => {
  const years = clamp(Math.round(cfg.horizonYears), 10, 35);
  const closingCostsEuro = cfg.purchasePrice * (closingCostsPct / 100);
  const renovationEuro = Math.max(0, cfg.rvbRenovationBudget ?? 0);
  const totalCostBuy = cfg.purchasePrice + closingCostsEuro + renovationEuro;
  const initialLoan = Math.max(0, totalCostBuy - cfg.equity);
  const buyerInitialSideEtf = Math.max(0, cfg.equity - totalCostBuy);

  const fixedYears =
    typeof cfg.rvbFixedYears === 'number' ? cfg.rvbFixedYears : 10;
  const followupRate =
    typeof cfg.rvbFollowupRate === 'number' ? cfg.rvbFollowupRate : 4.5;
  const extraRepayPct = clamp(cfg.rvbExtraRepaymentPct ?? 0, 0, 5);
  const loanType: 'fullPayoff' | 'constant' =
    cfg.rvbLoanType === 'constant' ? 'constant' : 'fullPayoff';

  // KfW-Förderdarlehen -> echter Mischzins!
  const kfwEnabled = Boolean(cfg.rvbEnableKfw);
  const kfwLoanUsed = kfwEnabled
    ? Math.min(initialLoan, Math.max(0, cfg.rvbKfwAmount ?? 0))
    : 0;
  const kfwRatePct = clamp(cfg.rvbKfwRate ?? 1.5, 0, 8);
  const bankLoanUsed = Math.max(0, initialLoan - kfwLoanUsed);
  const effectiveInitRatePct =
    initialLoan > 0
      ? (bankLoanUsed * cfg.interestRatePct + kfwLoanUsed * kfwRatePct) / initialLoan
      : cfg.interestRatePct;

  const mInterestInit = effectiveInitRatePct / 100 / 12;
  const mInterestFollow = followupRate / 100 / 12;
  const mAnnuity =
    initialLoan * ((effectiveInitRatePct + cfg.repaymentRatePct) / 100 / 12);

  const propTaxMonthly = Math.max(0, cfg.rvbPropertyTaxMonthly ?? 0);
  const wegAdminMonthly = Math.max(0, cfg.rvbWegAdminMonthly ?? 0);

  const effAnnual = (nomPct: number) => {
    const n = nomPct / 100;
    return showReal ? (1 + n) / (1 + INFLATION_RATE) - 1 : n;
  };
  const mApprec = Math.pow(1 + Math.max(-0.5, effAnnual(appreciationPct)), 1 / 12) - 1;
  const mEtf = Math.pow(1 + Math.max(-0.5, effAnnual(etfReturnPct)), 1 / 12) - 1;

  let propValue = cfg.purchasePrice;
  let remainingDebt = initialLoan;
  let buyerSideEtf = buyerInitialSideEtf;
  let buyerContrib = buyerInitialSideEtf;
  let renterEtf = renterStartCapital;
  let renterContrib = renterStartCapital;
  let curRent = rentOverride !== undefined ? rentOverride : cfg.monthlyRent;
  let curMaint = cfg.maintenanceMonthly + propTaxMonthly + wegAdminMonthly;
  let curElw = elwMonthlyContribution;

  let totalInterestPaid = 0;
  let annualInterestY1 = 0;
  let totalMaintenancePaid = 0;
  let totalRentPaid = 0;
  let totalElwContribution = 0;
  let debtAtFixedEnd = fixedYears > 0 && fixedYears < years ? initialLoan : 0;
  let followupAnnuity = mAnnuity;
  let payoffYear: number | null = initialLoan === 0 ? 0 : null;
  let breakEvenYear: number | null = null;
  let sellingCostEndEuro = 0;
  const scheduleRows: AmortizationRow[] = [];
  const startCalYear = new Date().getFullYear();

  const netBuyerAtEnd = (pv: number, debt: number, sideEtf: number, sideBasis: number) => {
    const sellCost = includeTaxes ? pv * (sellingCostPct / 100) : 0;
    sellingCostEndEuro = sellCost;
    const sideTax = includeTaxes
      ? Math.max(0, sideEtf - sideBasis) * (etfTaxEffPct / 100)
      : 0;
    return { propNet: pv - sellCost - debt, sideNet: sideEtf - sideTax };
  };
  const netRenterAtEnd = (etf: number, basis: number) => {
    const tax = includeTaxes ? Math.max(0, etf - basis) * (etfTaxEffPct / 100) : 0;
    return etf - tax;
  };

  const pts: RvbSimResult['pts'] = [
    {
      year: 0,
      propNet: propValue - remainingDebt,
      buyerSideEtf,
      buyNet: propValue - remainingDebt + buyerSideEtf,
      rentNet: renterEtf,
      debt: remainingDebt,
    },
  ];

  for (let y = 1; y <= years; y += 1) {
    const deflator = showReal ? Math.pow(1 + INFLATION_RATE, -(y - 0.5)) : 1;
    if (y > 1) {
      curRent *= 1 + cfg.rentIncreasePct / 100;
      if (!showReal) {
        curMaint *= 1 + INFLATION_RATE;
        curElw *= 1 + Math.min(0.02, cfg.rentIncreasePct / 100);
      }
    }

    const inFollowup = fixedYears > 0 && y > fixedYears;
    const isRateReset = fixedYears > 0 && y === fixedYears + 1;
    if (isRateReset) {
      debtAtFixedEnd = remainingDebt;
      if (remainingDebt > 0) {
        if (loanType === 'constant') {
          followupAnnuity = mAnnuity;
        } else {
          const remMonths = Math.max(12, (years - fixedYears) * 12);
          if (mInterestFollow > 0) {
            followupAnnuity =
              (remainingDebt * mInterestFollow) /
              (1 - Math.pow(1 + mInterestFollow, -remMonths));
          } else {
            followupAnnuity = remainingDebt / remMonths;
          }
        }
      } else {
        followupAnnuity = 0;
      }
    }

    const activeRate = inFollowup ? mInterestFollow : mInterestInit;
    const activeAnnuity = inFollowup ? followupAnnuity : mAnnuity;
    const annualExtra = initialLoan * (extraRepayPct / 100);
    let yrInterest = 0;
    let yrPrincipal = 0;
    let yrExtra = 0;

    for (let m = 0; m < 12; m += 1) {
      let loanPayment = 0;
      if (remainingDebt > 0) {
        const interestPortion = remainingDebt * activeRate;
        const basePay = Math.min(remainingDebt + interestPortion, activeAnnuity);
        const principal = Math.max(0, basePay - interestPortion);
        remainingDebt = Math.max(0, remainingDebt - principal);
        totalInterestPaid += interestPortion * deflator;
        yrInterest += interestPortion;
        yrPrincipal += principal;
        if (y === 1) annualInterestY1 += interestPortion;
        loanPayment = basePay;

        if (m === 11 && annualExtra > 0 && remainingDebt > 0) {
          const extra = Math.min(remainingDebt, annualExtra);
          remainingDebt = Math.max(0, remainingDebt - extra);
          yrExtra += extra;
          loanPayment += extra;
        }

        if (remainingDebt <= 1 && payoffYear === null) {
          payoffYear = y;
        }
      }

      totalMaintenancePaid += curMaint * deflator;
      totalRentPaid += curRent * deflator;
      totalElwContribution += curElw * deflator;

      // Netto-Belastung Käufer berücksichtigt ggf. Einliegerwohnungs-Beitrag!
      const buyerOut = loanPayment + curMaint - curElw;
      const renterOut = curRent;
      const diff = (buyerOut - renterOut) * deflator;

      if (diff > 0) {
        renterEtf = Math.min(1e15, renterEtf * (1 + mEtf) + diff);
        renterContrib += diff;
        buyerSideEtf = Math.min(1e15, buyerSideEtf * (1 + mEtf));
      } else {
        const buyerSave = Math.abs(diff);
        buyerSideEtf = Math.min(1e15, buyerSideEtf * (1 + mEtf) + buyerSave);
        buyerContrib += buyerSave;
        renterEtf = Math.min(1e15, renterEtf * (1 + mEtf));
      }
      propValue = Math.min(1e15, propValue * (1 + mApprec));
    }

    const debtDisplay = remainingDebt * (showReal ? Math.pow(1 + INFLATION_RATE, -y) : 1);
    let propNet = propValue - debtDisplay;
    let sideDisplay = buyerSideEtf;
    if (y === years) {
      const endBuy = netBuyerAtEnd(propValue, debtDisplay, buyerSideEtf, buyerContrib);
      propNet = endBuy.propNet;
      sideDisplay = endBuy.sideNet;
    }
    const buyNet = propNet + sideDisplay;
    const rentNet =
      y === years ? netRenterAtEnd(renterEtf, renterContrib) : renterEtf;

    if (breakEvenYear === null && buyNet >= rentNet) {
      breakEvenYear = y;
    }
    scheduleRows.push({
      year: y,
      calendarYear: startCalYear + y,
      ratePct: inFollowup ? followupRate : effectiveInitRatePct,
      monthlyRate: activeAnnuity > 0 && (yrInterest + yrPrincipal > 0) ? activeAnnuity : 0,
      interestYear: yrInterest,
      principalYear: yrPrincipal,
      extraYear: yrExtra,
      endDebt: remainingDebt,
      isRateReset,
    });

    pts.push({
      year: y,
      propNet,
      buyerSideEtf: sideDisplay,
      buyNet,
      rentNet,
      debt: debtDisplay,
    });
  }

  if (fixedYears > 0 && years <= fixedYears) {
    debtAtFixedEnd = remainingDebt;
  }

  const last = pts[pts.length - 1];
  const diffEnd = last.buyNet - last.rentNet;
  const rawMin = Math.min(0, ...pts.map((p) => Math.min(p.buyNet, p.rentNet)));
  const rawMax = Math.max(1000, ...pts.map((p) => Math.max(p.buyNet, p.rentNet)));
  const scaled = buildNiceTicksWithZero(rawMin, rawMax);

  return {
    pts,
    last,
    diffEnd,
    ticks: scaled.ticks,
    maxVal: scaled.max,
    minVal: scaled.min,
    span: Math.max(1, scaled.max - scaled.min),
    years,
    initialLoan,
    closingCostsEuro,
    closingCostsPct,
    renovationEuro,
    sellingCostEndEuro,
    mAnnuity,
    followupAnnuity,
    debtAtFixedEnd,
    totalInterestPaid,
    totalMaintenancePaid,
    totalRentPaid,
    totalElwContribution,
    annualInterestY1,
    payoffYear,
    breakEvenYear,
    etfReturnUsedPct: etfReturnPct,
    endPropertyValue: propValue,
    effectiveInitRatePct,
    kfwLoanUsed,
    scheduleRows,
  };
};

const computeMaintenanceDetails = (
  tier: MaintenanceTierId,
  areaSqm: number,
  hasElevator: boolean,
  purchasePrice: number
): { monthly: number; basePerSqm: number; baseMonthly: number; liftMonthly: number } => {
  if (tier === 'pct1') {
    const monthly = Math.round((purchasePrice * 0.01) / 12);
    return { monthly, basePerSqm: 0, baseMonthly: monthly, liftMonthly: 0 };
  }
  const meta = MAINTENANCE_TIERS_2026.find((t) => t.id === tier);
  const basePerSqm = meta?.perSqmYear ?? MAINTENANCE_II_BV_2026.midPerSqmYear;
  const baseMonthly = Math.round((areaSqm * basePerSqm) / 12);
  const liftMonthly = hasElevator
    ? Math.round((areaSqm * MAINTENANCE_II_BV_2026.elevatorSurchargePerSqmYear) / 12)
    : 0;
  const monthly = Math.round(
    (areaSqm *
      (basePerSqm + (hasElevator ? MAINTENANCE_II_BV_2026.elevatorSurchargePerSqmYear : 0))) /
      12
  );
  return { monthly, basePerSqm, baseMonthly, liftMonthly };
};

export interface RentVsBuyCardProps {
  hideInnerHeader?: boolean;
  rentVsBuy: RentVsBuyConfig;
  onChangeRentVsBuy: (next: RentVsBuyConfig) => void;
  grossAssets: number;
  investedAssets: number;
  emergencyTargetEuro: number;
  currentNotgroschenEuro?: number;
  monthlyNet?: number;
  monthlySavings?: number;
  investedReturn: number;
  totalReturn: number;
  fundamentTaxMix?: RvbTaxMix;
  onOpenSteuernTab?: () => void;
  onOpenLebensplanTab?: () => void;
  onOpenAudit?: () => void;
  ownerName?: string;
  onAddImmoEvent: (payload: {
    title: string;
    equityEuro: number;
    monthlyDiffEuro: number;
  }) => void;
}

export const RentVsBuyCard: React.FC<RentVsBuyCardProps> = ({
  hideInnerHeader = false,
  rentVsBuy,
  onChangeRentVsBuy,
  grossAssets,
  investedAssets,
  emergencyTargetEuro,
  currentNotgroschenEuro,
  monthlyNet = 3000,
  monthlySavings = 500,
  investedReturn,
  totalReturn,
  fundamentTaxMix,
  onOpenSteuernTab,
  onOpenLebensplanTab,
  onOpenAudit,
  ownerName,
  onAddImmoEvent,
}) => {
  const baseYear = new Date().getFullYear();
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [notaryPct, setNotaryPct] = useState<number>(1.5);
  const [maintTier, setMaintTier] = useState<MaintenanceTierId>('bestand');
  const [hasElevator, setHasElevator] = useState<boolean>(false);
  const [showTaxMixPanel, setShowTaxMixPanel] = useState<boolean>(false);
  const [showExtraCostsPanel, setShowExtraCostsPanel] = useState<boolean>(false);
  const [showDepotSourcePanel, setShowDepotSourcePanel] = useState<boolean>(
    Boolean(rentVsBuy.rvbFromDepot)
  );
  const [selectedMatrixKey, setSelectedMatrixKey] = useState<string>('0_0');
  const [showStartTip, setShowStartTip] = useState<boolean>(false);
  const [eventAddedToast, setEventAddedToast] = useState<boolean>(false);
  const [closingOpenMobile, setClosingOpenMobile] = useState<boolean>(false);
  const [secondaryFinanceOpenMobile, setSecondaryFinanceOpenMobile] = useState<boolean>(false);
  const [loanDetailsOpenMobile, setLoanDetailsOpenMobile] = useState<boolean>(false);
  const [checksOpenMobile, setChecksOpenMobile] = useState<boolean>(false);
  const [extraDetailsOpenMobile, setExtraDetailsOpenMobile] = useState<boolean>(false);
  const [headerControlsOpenMobile, setHeaderControlsOpenMobile] = useState<boolean>(false);
  const [sunkCostsOpenMobile, setSunkCostsOpenMobile] = useState<boolean>(false);
  const mobileZoneCtx = useMobileZoneContext();
  const isCollapsedHeaderMobile =
    !mobileZoneCtx?.showAll &&
    (mobileZoneCtx?.activeZoneId === 'immo-rvb-result' ||
      mobileZoneCtx?.activeZoneId === 'immo-rvb-details');

  useEffect(() => {
    setHeaderControlsOpenMobile(false);
  }, [mobileZoneCtx?.activeZoneId]);

  const stateMeta = getGermanState(rentVsBuy.rvbState);
  const includeBroker = rentVsBuy.rvbIncludeBroker ?? true;
  const fixedYears = rentVsBuy.rvbFixedYears ?? 10;
  const followupRate = rentVsBuy.rvbFollowupRate ?? 4.5;
  const extraRepayPct = rentVsBuy.rvbExtraRepaymentPct ?? 0;
  const includeTaxes = rentVsBuy.rvbIncludeTaxes ?? false;
  const sellingCostPct = rentVsBuy.rvbSellingCostPct ?? 3.57;
  const areaSqm = rentVsBuy.rvbAreaSqm ?? 90;
  const returnBasis: RvbReturnBasis = rentVsBuy.rvbReturnBasis ?? 'invested';
  const showReal = rentVsBuy.rvbShowRealValue ?? false;
  const matrixStep: 1 | 2 = rentVsBuy.rvbMatrixStepPct === 2 ? 2 : 1;

  // Gemischter Depot-Steuermix (Kern-Feature A)
  const taxMix: RvbTaxMix = rentVsBuy.rvbTaxMix ?? fundamentTaxMix ?? DEFAULT_TAX_MIX;
  const blendedTaxPct = useMemo(() => computeBlendedTaxPct(taxMix), [taxMix]);
  const baseCapTaxPct = useMemo(
    () => computeBaseCapTaxPct(taxMix.churchTaxPct ?? 0),
    [taxMix.churchTaxPct]
  );

  // Eigenkapital aus laufendem Depot (Kern-Feature B)
  const fromDepot = rentVsBuy.rvbFromDepot ?? false;
  const gainSharePct = rentVsBuy.rvbDepotGainSharePct ?? 35;
  const freeTaxAllowance = rentVsBuy.rvbFreeTaxAllowance ?? 0;
  const withdrawalInfo = useMemo(
    () =>
      fromDepot
        ? computeDepotWithdrawal(
            rentVsBuy.equity,
            gainSharePct,
            freeTaxAllowance,
            blendedTaxPct
          )
        : { grossSale: rentVsBuy.equity, immediateTax: 0 },
    [fromDepot, rentVsBuy.equity, gainSharePct, freeTaxAllowance, blendedTaxPct]
  );

  const safeInvRet = Math.max(0.5, investedReturn || 7.0);
  const safeTotalRet = Math.max(0.5, totalReturn || 5.58);
  const activeEtfReturn = useMemo(() => {
    if (returnBasis === 'invested') return safeInvRet;
    if (returnBasis === 'world7') return 7.0;
    if (returnBasis === 'total') return safeTotalRet;
    return clamp(rentVsBuy.etfReturnPct || 7.0, 0, 999);
  }, [returnBasis, safeInvRet, safeTotalRet, rentVsBuy.etfReturnPct]);

  const brokerPct = includeBroker ? stateMeta.brokerBuyerPct : 0;
  const totalClosingPct =
    Math.round((stateMeta.grEStPct + notaryPct + brokerPct) * 1000) / 1000;

  const availableWithoutNotgroschen = Math.max(0, grossAssets - emergencyTargetEuro);
  const actualNotgroschen = Math.max(0, Math.round(currentNotgroschenEuro ?? 0));

  // Einliegerwohnung (Kern-Feature C)
  const elwEnabled = rentVsBuy.rvbEnableGrannyFlat ?? false;
  const elwAreaSqm = rentVsBuy.rvbElwAreaSqm ?? 55;
  const elwTotalAreaSqm = rentVsBuy.rvbElwTotalAreaSqm ?? 180;
  const elwRentMonthly = rentVsBuy.rvbElwRentMonthly ?? 650;
  const elwVacancyPct = rentVsBuy.rvbElwVacancyPct ?? 3;
  const elwBuildingSharePct = rentVsBuy.rvbElwBuildingSharePct ?? 75;
  const elwAfaPct = rentVsBuy.rvbElwAfaPct ?? 2.0;
  const elwPersonalTaxPct = rentVsBuy.rvbElwPersonalTaxPct ?? 35;

  const closingCostsPreview = rentVsBuy.purchasePrice * (totalClosingPct / 100);
  const initialLoanPreview = Math.max(
    0,
    rentVsBuy.purchasePrice + closingCostsPreview - rentVsBuy.equity
  );
  const estAnnualInterestY1 = initialLoanPreview * (rentVsBuy.interestRatePct / 100);

  const elwResult = useMemo(
    () =>
      computeGrannyFlatImpact({
        enabled: elwEnabled,
        elwAreaSqm,
        totalAreaSqm: elwTotalAreaSqm,
        monthlyRent: elwRentMonthly,
        vacancyPct: elwVacancyPct,
        buildingSharePct: elwBuildingSharePct,
        afaPct: elwAfaPct,
        personalTaxPct: elwPersonalTaxPct,
        purchasePrice: rentVsBuy.purchasePrice,
        annualInterestY1: estAnnualInterestY1,
        annualMaintenanceY1: rentVsBuy.maintenanceMonthly * 12,
      }),
    [
      elwEnabled,
      elwAreaSqm,
      elwTotalAreaSqm,
      elwRentMonthly,
      elwVacancyPct,
      elwBuildingSharePct,
      elwAfaPct,
      elwPersonalTaxPct,
      rentVsBuy.purchasePrice,
      estAnnualInterestY1,
      rentVsBuy.maintenanceMonthly,
    ]
  );

  // Wenn EK aus Depot verkauft wird, startet der Mieter mit dem Brutto-Depotwert (er zahlt keine Verkaufssteuer!)
  const renterStartCapital = fromDepot ? withdrawalInfo.grossSale : rentVsBuy.equity;

  const rvbSim = useMemo(
    () =>
      runRvbSimulation(
        rentVsBuy,
        totalClosingPct,
        activeEtfReturn,
        rentVsBuy.appreciationPct,
        includeTaxes,
        sellingCostPct,
        blendedTaxPct,
        showReal,
        renterStartCapital,
        elwResult.netMonthlyContribution
      ),
    [
      rentVsBuy,
      totalClosingPct,
      activeEtfReturn,
      includeTaxes,
      sellingCostPct,
      blendedTaxPct,
      showReal,
      renterStartCapital,
      elwResult.netMonthlyContribution,
    ]
  );

  // Break-even-Kaltmiete per Bisektion (inkl. ELW & Depot-Verkauf!)
  const breakEvenRent = useMemo(() => {
    let low = 0;
    let high = Math.max(4000, rentVsBuy.monthlyRent * 3.5);
    const evalDiff = (r: number) =>
      runRvbSimulation(
        rentVsBuy,
        totalClosingPct,
        activeEtfReturn,
        rentVsBuy.appreciationPct,
        includeTaxes,
        sellingCostPct,
        blendedTaxPct,
        showReal,
        renterStartCapital,
        elwResult.netMonthlyContribution,
        r
      ).diffEnd;

    let guard = 0;
    while (evalDiff(high) < 0 && guard < 6) {
      high *= 1.5;
      guard += 1;
    }
    if (evalDiff(low) > 0) return 0;

    for (let i = 0; i < 32; i += 1) {
      const mid = (low + high) / 2;
      if (evalDiff(mid) < 0) low = mid;
      else high = mid;
    }
    return Math.round((low + high) / 2);
  }, [
    rentVsBuy,
    totalClosingPct,
    activeEtfReturn,
    includeTaxes,
    sellingCostPct,
    blendedTaxPct,
    showReal,
    renterStartCapital,
    elwResult.netMonthlyContribution,
  ]);

  // 3×3-Sensitivitäts-Matrix mit wählbarer Schrittweite (±1 % | ±2 %)
  const matrix = useMemo(() => {
    const appDeltas = [-matrixStep, 0, matrixStep];
    const etfDeltas = [-matrixStep, 0, matrixStep];
    return appDeltas.map((da) =>
      etfDeltas.map((de) => {
        const res = runRvbSimulation(
          rentVsBuy,
          totalClosingPct,
          Math.max(0, activeEtfReturn + de),
          rentVsBuy.appreciationPct + da,
          includeTaxes,
          sellingCostPct,
          blendedTaxPct,
          showReal,
          renterStartCapital,
          elwResult.netMonthlyContribution
        );
        return {
          key: `${da}_${de}`,
          da,
          de,
          appPct: rentVsBuy.appreciationPct + da,
          etfPct: Math.max(0, activeEtfReturn + de),
          diffEnd: res.diffEnd,
        };
      })
    );
  }, [
    matrixStep,
    rentVsBuy,
    totalClosingPct,
    activeEtfReturn,
    includeTaxes,
    sellingCostPct,
    blendedTaxPct,
    showReal,
    renterStartCapital,
    elwResult.netMonthlyContribution,
  ]);

  const flatMatrix = useMemo(() => matrix.flat(), [matrix]);
  const selectedCell =
    flatMatrix.find((c) => c.key === selectedMatrixKey) ?? flatMatrix[4];
  const rentWinsCount = flatMatrix.filter((c) => c.diffEnd < -TIE_THRESHOLD_EURO).length;
  const buyWinsCount = flatMatrix.filter((c) => c.diffEnd > TIE_THRESHOLD_EURO).length;

  const updateRvb = <K extends keyof RentVsBuyConfig>(
    key: K,
    value: RentVsBuyConfig[K]
  ) => onChangeRentVsBuy({ ...rentVsBuy, [key]: value });

  const updateTaxMix = (patch: Partial<RvbTaxMix>) => {
    updateRvb('rvbTaxMix', { ...taxMix, ...patch });
  };

  const applyMaintSelection = (
    nextTier: MaintenanceTierId,
    nextArea: number,
    nextElevator: boolean
  ) => {
    setMaintTier(nextTier);
    setHasElevator(nextElevator);
    const details = computeMaintenanceDetails(
      nextTier,
      nextArea,
      nextElevator,
      rentVsBuy.purchasePrice
    );
    onChangeRentVsBuy({
      ...rentVsBuy,
      rvbAreaSqm: nextArea,
      maintenanceMonthly: details.monthly,
      rvbMonthlyMaintenanceMode: nextTier === 'pct1' ? 'pct' : 'sqm',
    });
  };

  const maintDetails = computeMaintenanceDetails(
    maintTier,
    areaSqm,
    hasElevator,
    rentVsBuy.purchasePrice
  );
  const onePctMonthly = Math.round((rentVsBuy.purchasePrice * 0.01) / 12);

  // Sync Instandh. (€/Mt.) automatisch mit der Formelzeile, solange kein manueller Wert überschrieben wurde
  const latestRvbRef = useRef({ rentVsBuy, onChangeRentVsBuy });
  latestRvbRef.current = { rentVsBuy, onChangeRentVsBuy };
  useEffect(() => {
    const { rentVsBuy: curr, onChangeRentVsBuy: commit } = latestRvbRef.current;
    if (curr.rvbMonthlyMaintenanceMode === 'manual') return;
    if (curr.maintenanceMonthly !== maintDetails.monthly) {
      commit({
        ...curr,
        maintenanceMonthly: maintDetails.monthly,
      });
    }
  }, [maintDetails.monthly, rentVsBuy.rvbMonthlyMaintenanceMode, rentVsBuy.maintenanceMonthly]);

  const activePt =
    (hoveredYear !== null ? rvbSim.pts.find((p) => p.year === hoveredYear) : undefined) ??
    rvbSim.last;

  const equityGapEuro = Math.max(0, Math.round(rvbSim.closingCostsEuro - rentVsBuy.equity));
  const equityBelowClosing = rentVsBuy.equity < rvbSim.closingCostsEuro - 1;
  const equityTouchesEmergency =
    grossAssets > 0 &&
    emergencyTargetEuro > 0 &&
    rentVsBuy.equity > availableWithoutNotgroschen;
  const equityAboveGross = grossAssets > 0 && rentVsBuy.equity > grossAssets;
  const equityGrossGap = Math.max(0, Math.round(rentVsBuy.equity - grossAssets));
  const equityWithoutEmergencyGap = Math.max(
    0,
    Math.round(rentVsBuy.equity - availableWithoutNotgroschen)
  );
  const depotSaleExceedsInvested =
    fromDepot && investedAssets > 0 && withdrawalInfo.grossSale > investedAssets;
  const depotShortfallEuro = Math.max(
    0,
    Math.round(withdrawalInfo.grossSale - investedAssets)
  );

  // Beleihungsauslauf (LTV = Darlehen ÷ Kaufpreis)
  const ltvPct =
    rentVsBuy.purchasePrice > 0
      ? Math.round((rvbSim.initialLoan / rentVsBuy.purchasePrice) * 1000) / 10
      : 0;
  const ltvStatus =
    ltvPct <= 60
      ? { label: 'Topzins-Stufe', cls: STATUS_POSITIVE.pill }
      : ltvPct <= 80
        ? { label: 'gut', cls: STATUS_POSITIVE.pill }
        : ltvPct <= 100
          ? { label: 'Zinsaufschlag wahrscheinlich', cls: STATUS_HINT.pill }
          : { label: 'über Kaufpreis', cls: STATUS_CAUTION.pill };

  const renovationBudget = Math.max(0, rentVsBuy.rvbRenovationBudget ?? 0);
  const propertyTaxMonthly = Math.max(0, rentVsBuy.rvbPropertyTaxMonthly ?? 0);
  const wegAdminMonthly = Math.max(0, rentVsBuy.rvbWegAdminMonthly ?? 0);
  const kfwEnabled = Boolean(rentVsBuy.rvbEnableKfw);
  const kfwProgram: KfwProgramId = rentVsBuy.rvbKfwProgram ?? '124';
  const kfwMeta = KFW_PROGRAMS_2026.find((p) => p.id === kfwProgram) ?? KFW_PROGRAMS_2026[0];
  const kfwAmount = Math.max(0, rentVsBuy.rvbKfwAmount ?? 100000);
  const kfwRate = clamp(rentVsBuy.rvbKfwRate ?? 1.5, 0, 8);
  const loanType: 'fullPayoff' | 'constant' =
    rentVsBuy.rvbLoanType === 'constant' ? 'constant' : 'fullPayoff';

  const purchasePriceFactor =
    rentVsBuy.monthlyRent > 0
      ? rentVsBuy.purchasePrice / (rentVsBuy.monthlyRent * 12)
      : 0;
  const ongoingOwnerCostsY1 =
    rentVsBuy.maintenanceMonthly + propertyTaxMonthly + wegAdminMonthly;
  const buyerMonthlyGrossY1 = rvbSim.mAnnuity + ongoingOwnerCostsY1;
  const buyerMonthlyNetY1 = Math.max(
    0,
    buyerMonthlyGrossY1 - elwResult.netMonthlyContribution
  );
  const monthlyDiffY1 = buyerMonthlyNetY1 - rentVsBuy.monthlyRent;

  // Anschlussrate & spätere Belastung ab Jahr fixed+1
  const hasFollowupWindow = fixedYears > 0 && fixedYears < rvbSim.years && rvbSim.debtAtFixedEnd > 0;
  const rateDeltaFollowup = hasFollowupWindow ? rvbSim.followupAnnuity - rvbSim.mAnnuity : 0;
  const rateIncreasePctFollowup =
    rvbSim.mAnnuity > 0 ? (rateDeltaFollowup / rvbSim.mAnnuity) * 100 : 0;
  const laterMonthlyNet = Math.max(
    0,
    rvbSim.followupAnnuity + ongoingOwnerCostsY1 - elwResult.netMonthlyContribution
  );
  const laterIncomeRatioPct =
    monthlyNet > 0 ? Math.round((laterMonthlyNet / monthlyNet) * 1000) / 10 : 0;

  // Sparraten-Umlenkung (echter Bestandsanleger-Block!)
  const extraToHouseMonthly = Math.max(0, Math.round(monthlyDiffY1));
  const remainingSaveForDepot = Math.max(0, Math.round(monthlySavings - extraToHouseMonthly));
  const extraBudgetNeeded = Math.max(0, Math.round(extraToHouseMonthly - monthlySavings));

  // Leistbarkeits-Check (35 %-Faustregel, berücksichtigt ELW!)
  const incomeRatioPct =
    monthlyNet > 0 ? Math.round((buyerMonthlyNetY1 / monthlyNet) * 1000) / 10 : 0;
  const ratioBarPct = clamp((incomeRatioPct / 60) * 100, 0, 100);

  // Versunkene Kosten (Summe der gerundeten Einzelanzeigen, 0 € Abweichung!)
  const buySunkCostsTotal =
    Math.round(rvbSim.closingCostsEuro) +
    Math.round(rvbSim.renovationEuro) +
    Math.round(rvbSim.totalInterestPaid) +
    Math.round(rvbSim.totalMaintenancePaid) +
    (includeTaxes ? Math.round(rvbSim.sellingCostEndEuro) : 0);

  const winnerLabel =
    Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
      ? 'Knapp'
      : rvbSim.diffEnd > 0
        ? 'Kaufen vorn'
        : 'Mieten vorn';

  const activeDiff = activePt.buyNet - activePt.rentNet;
  const buyStartNet = rvbSim.pts[0]?.buyNet ?? 0;
  const rateBelowBenchmark = rentVsBuy.interestRatePct < 3.65;

  const handleBridgeClick = () => {
    onAddImmoEvent({
      title: `Eigenheim-Szenario (${stateMeta.code})`,
      equityEuro: rentVsBuy.equity,
      monthlyDiffEuro: Math.round(monthlyDiffY1),
    });
    setEventAddedToast(true);
    window.setTimeout(() => setEventAddedToast(false), 6000);
  };

  const quickEquityPresets = [
    { label: 'NK decken', value: Math.round(rvbSim.closingCostsEuro) },
    {
      label: 'NK + 10 %',
      value: Math.round(rvbSim.closingCostsEuro + rentVsBuy.purchasePrice * 0.1),
    },
    {
      label: 'NK + 20 %',
      value: Math.round(rvbSim.closingCostsEuro + rentVsBuy.purchasePrice * 0.2),
    },
    { label: 'Freies Kapital', value: Math.round(availableWithoutNotgroschen) },
  ];

  const stabilitySummary = useMemo(() => {
    const tieCount = Math.max(0, 9 - rentWinsCount - buyWinsCount);
    if (rentWinsCount === 9) {
      return 'In 9 von 9 Szenarien liegt Mieten + Investieren deutlich vorn — sehr stabiles Bild.';
    }
    if (buyWinsCount === 9) {
      return 'In 9 von 9 Szenarien liegt Kaufen deutlich vorn — sehr stabiles Bild.';
    }
    if (rentWinsCount >= 5) {
      const extras: string[] = [];
      if (tieCount > 0) extras.push(`${tieCount}× knapp`);
      if (buyWinsCount > 0) extras.push(`${buyWinsCount}× Kaufen vorn`);
      return `In ${rentWinsCount} von 9 Szenarien liegt Mieten + Investieren deutlich vorn${extras.length > 0 ? ` (${extras.join(', ')})` : ''}.`;
    }
    if (buyWinsCount >= 5) {
      const extras: string[] = [];
      if (tieCount > 0) extras.push(`${tieCount}× knapp`);
      if (rentWinsCount > 0) extras.push(`${rentWinsCount}× Mieten vorn`);
      return `In ${buyWinsCount} von 9 Szenarien liegt Kaufen deutlich vorn${extras.length > 0 ? ` (${extras.join(', ')})` : ''}.`;
    }
    return `Gemischtes Bild: ${rentWinsCount}× Mieten vorn · ${buyWinsCount}× Kaufen vorn · ${tieCount}× knapp — deine Annahmen entscheiden.`;
  }, [rentWinsCount, buyWinsCount]);

  const matrixShortSummary = useMemo(() => {
    const baseDiffText =
      Math.abs(Math.round(rvbSim.diffEnd)) === 0
        ? '0\u00a0€'
        : formatMatrixCompact(rvbSim.diffEnd);
    if (rentWinsCount > buyWinsCount && rentWinsCount >= 5) {
      return `${rentWinsCount}/9 Mieten · ${baseDiffText}`;
    }
    if (buyWinsCount > rentWinsCount && buyWinsCount >= 5) {
      return `${buyWinsCount}/9 Kaufen · ${baseDiffText}`;
    }
    return `${rentWinsCount}× M · ${buyWinsCount}× K · ${baseDiffText}`;
  }, [rentWinsCount, buyWinsCount, rvbSim.diffEnd]);

  const taxMixSum =
    taxMix.etfPct +
    taxMix.mixedFundPct +
    taxMix.stockPct +
    taxMix.cryptoTaxFreePct +
    taxMix.metalTaxFreePct;

  // Eindeutiges Vorzeichen für die 3×3-Matrix: signedDiff = Mieten − Kaufen
  const baseSignedDiff = Math.round(-rvbSim.diffEnd);
  const selectedSignedDiff = Math.round(-selectedCell.diffEnd);
  const matrixShift = selectedSignedDiff - baseSignedDiff;

  return (
    <div className={`wb-card ${SURFACE_STAGE} p-5 sm:p-6 space-y-5`}>
      {/* Kopfzeile */}
      {!hideInnerHeader ? (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div>
            <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              Mieten vs. Kaufen – die ehrliche Rechnung
            </h3>
            <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
              Nettovermögen nach {rvbSim.years} Jahren – inkl. Bundesland-Nebenkosten, Depot-Steuermix, Zinsbindung &amp; angelegter Differenz (Stand: 12/2026).
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <span className="text-[#efe7dd]/60">Horizont:</span>
            <strong className="text-[#e0937a]">{rvbSim.years} Jahre</strong>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <p className="wb-print-muted text-xs text-[#efe7dd]/65">
            Nettovermögen nach {rvbSim.years} Jahren – inkl. Bundesland-Nebenkosten, Depot-Steuermix, Zinsbindung &amp; angelegter Differenz (Stand: 12/2026).
          </p>
          <div className="flex items-center gap-2 text-xs tabular-nums whitespace-nowrap">
            <span className="text-[#efe7dd]/60">Horizont:</span>
            <strong className="text-[#e0937a]">{rvbSim.years} Jahre</strong>
          </div>
        </div>
      )}

      {/* Gemeinsamer Steuerkopf (auf Z02 & Z03 < lg hinter 1-Zeilen-Leiste eingeklappt) */}
      <div>
        {isCollapsedHeaderMobile && (
          <button
            type="button"
            aria-expanded={headerControlsOpenMobile}
            onClick={() => setHeaderControlsOpenMobile((prev) => !prev)}
            className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-white/[0.10] bg-[#0e0c0c]/90 px-3.5 py-2 text-left transition hover:border-[#e0937a]/40 cursor-pointer"
          >
            <span className="min-w-0 truncate text-[12px] font-medium text-[#efe7dd]/85 tabular-nums">
              {rvbSim.years} J. · {includeTaxes ? 'Nach Steuern' : 'Vor Steuern'} ·{' '}
              {showReal ? 'Kaufkraft' : 'Nominal'}
              {elwEnabled ? ' · Einl.' : ''}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#e0937a] whitespace-nowrap">
              <span>{headerControlsOpenMobile ? 'Schließen' : 'Anpassen'}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  headerControlsOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>
        )}
        <div
          className={
            isCollapsedHeaderMobile
              ? `${headerControlsOpenMobile ? 'block mt-2.5' : 'hidden'} lg:block lg:mt-0 print:block print:mt-0 space-y-5`
              : 'space-y-5'
          }
        >
      {/* Kopf-Steuerleiste + 1-Zeilen-Status-Info */}
      <div className="wb-no-print rounded-xl border border-white/[0.08] bg-[#0e0c0c]/90 px-4 py-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex-1 min-w-[200px]">
            <input
              type="range"
              min={10}
              max={35}
              step={1}
              aria-label="Vergleichshorizont Mieten gegen Kaufen"
              value={rentVsBuy.horizonYears}
              onChange={(e) => updateRvb('horizonYears', Number(e.target.value))}
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                  ((rentVsBuy.horizonYears - 10) / 25) * 100
                }%, #262321 ${((rentVsBuy.horizonYears - 10) / 25) * 100}%, #262321 100%)`,
              }}
            />
            <div className="mt-1 flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>10 J.</span>
              <span>20 J.</span>
              <span>35 J.</span>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-0 lg:gap-2 divide-y divide-white/[0.06] lg:divide-y-0 w-full lg:w-auto">
            <div className="flex items-center justify-between gap-3 min-h-[44px] py-1.5 lg:py-0 lg:inline-flex lg:justify-start lg:gap-1.5">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span className="text-[12px] lg:text-[11px] font-medium text-[#f4ede3]/90 truncate">
                  Steuern &amp; Verkaufskosten
                </span>
                <InfoTooltip
                  title="Steuern & Verkaufskosten"
                  text="Berücksichtigt deinen gewichteten Depot-Steuermix (z. B. 18,46 % Aktien-ETFs, 26,38 % Aktien, 0 % Krypto > 1 J.) vs. steuerfreies selbstgenutztes Eigenheim (§ 23 EStG) sowie optionale Verkaufskosten der Immobilie."
                />
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={includeTaxes}
                aria-label="Steuern & Verkaufskosten"
                onClick={() => updateRvb('rvbIncludeTaxes', !includeTaxes)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer ${
                  includeTaxes
                    ? 'border-[#e0937a]/70 bg-[#e0937a]/30'
                    : 'border-white/15 bg-[#14110f]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform ${
                    includeTaxes
                      ? 'translate-x-[22px] bg-[#e0937a]'
                      : 'translate-x-1 bg-[#efe7dd]/45'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 min-h-[44px] py-1.5 lg:py-0 lg:inline-flex lg:justify-start lg:gap-1.5">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span className="text-[12px] lg:text-[11px] font-medium text-[#f4ede3]/90 truncate">
                  Kaufkraft (ca. 2 % Inflation)
                </span>
                <InfoTooltip
                  title="Kaufkraft-Ansicht (ca. 2 % Inflation)"
                  text="Rechnet künftige Euro auf heutige Kaufkraft herunter, damit du 800.000 € in 25 Jahren realistisch mit heutigen Preisen vergleichen kannst."
                />
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showReal}
                aria-label="Kaufkraft (ca. 2 % Inflation)"
                onClick={() => updateRvb('rvbShowRealValue', !showReal)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer ${
                  showReal
                    ? 'border-[#e0937a]/70 bg-[#e0937a]/30'
                    : 'border-white/15 bg-[#14110f]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform ${
                    showReal
                      ? 'translate-x-[22px] bg-[#e0937a]'
                      : 'translate-x-1 bg-[#efe7dd]/45'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <p className="lg:hidden print:hidden border-t border-white/[0.06] pt-2 text-[11px] leading-snug text-[#efe7dd]/60 tabular-nums truncate">
          {includeTaxes ? `Nach Steuern (${formatPercent(blendedTaxPct, 2, 2)})` : 'Vor Steuern'}
          <span className="text-white/25 mx-1.5">·</span>
          {showReal ? 'Kaufkraft (ca. 2\u00a0% Inflation)' : 'Nominal (ohne Inflation)'}
        </p>
        <p className="hidden lg:block print:block border-t border-white/[0.06] pt-2 text-[10.5px] leading-relaxed text-[#efe7dd]/60 tabular-nums">
          <strong className="text-[#efe7dd]/80">Steuern &amp; Verkaufskosten:</strong>{' '}
          {includeTaxes
            ? `Aktiv — Depot-Gewinne abzgl. ${formatPercent(blendedTaxPct, 2, 2)} Misch-Steuer vs. selbstgenutztes Eigenheim steuerfrei (§ 23 EStG)${sellingCostPct > 0 ? `, inkl. ${formatPercent(sellingCostPct, 2, 2)} Verkaufskosten` : ''}.`
            : 'Aus — Vergleich vor Steuern & Verkaufskosten.'}{' '}
          <span className="text-white/20 mx-1">·</span>
          <strong className="text-[#efe7dd]/80">Kaufkraft:</strong>{' '}
          {showReal
            ? 'Aktiv — alle Beträge in heutiger Kaufkraft.'
            : 'Aus — zukünftige nominale Euro (ohne Inflationsabzug).'}
        </p>
      </div>

      {/* Optionales Modul: Einliegerwohnung / Teil-Vermietung */}
      {!elwEnabled && (
        <div className="wb-no-print lg:hidden flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0c0c]/75 px-3.5 py-1.5">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="text-[11.5px] sm:text-[12px] font-medium text-[#f4ede3]/90 whitespace-nowrap">
              Einliegerwohnung mitrechnen
            </span>
            <InfoTooltip
              title="Einliegerwohnung (§ 21 EStG)"
              text="Vermietest du einen Teil des Hauses dauerhaft, fließen Mieteinnahmen + steuerliche Absetzungen (anteilige Zinsen, AfA & Instandhaltung) direkt in deine Rate, den Leistbarkeits-Check und die Vermögenskurve ein."
            />
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={elwEnabled}
            aria-label="Einliegerwohnung mitrechnen"
            onClick={() => updateRvb('rvbEnableGrannyFlat', true)}
            className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-white/15 bg-[#14110f] transition cursor-pointer"
          >
            <span className="inline-block h-4 w-4 rounded-full translate-x-1 bg-[#efe7dd]/45 transition-transform" />
          </button>
        </div>
      )}
      <div className={elwEnabled ? 'block' : 'hidden lg:block print:block'}>
        <GrannyFlatModule
          enabled={elwEnabled}
          onToggle={(next) => updateRvb('rvbEnableGrannyFlat', next)}
          elwAreaSqm={elwAreaSqm}
          totalAreaSqm={elwTotalAreaSqm}
          monthlyRent={elwRentMonthly}
          vacancyPct={elwVacancyPct}
          buildingSharePct={elwBuildingSharePct}
          afaPct={elwAfaPct}
          personalTaxPct={elwPersonalTaxPct}
          result={elwResult}
          onChange={(patch) => onChangeRentVsBuy({ ...rentVsBuy, ...patch })}
        />
      </div>

      {elwEnabled && (
        <div className="wb-no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-[#d8a47f]/35 bg-[#d8a47f]/[0.08] px-3.5 py-2.5 text-[11px] leading-relaxed">
          <p className={STATUS_HINT.text}>
            Hinweis: Prüfe, ob der Kaufpreis oben bereits die größere Wohnfläche inklusive Einliegerwohnung abbildet.
          </p>
          {areaSqm !== elwTotalAreaSqm && (
            <button
              type="button"
              onClick={() => applyMaintSelection(maintTier, elwTotalAreaSqm, hasElevator)}
              className="inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d8a47f]/55 bg-[#d8a47f]/15 px-3 text-[11px] font-semibold text-[#f3c1ae] hover:bg-[#d8a47f]/25 transition cursor-pointer whitespace-nowrap"
            >
              <span>Fläche für Instandhaltung auf {elwTotalAreaSqm} m² anpassen</span>
            </button>
          )}
        </div>
      )}
        </div>
      </div>

      <MobileZonePanel zoneId="immo-rvb-inputs" className="space-y-5 pb-32 lg:pb-0 print:pb-0">
      {/* 2 symmetrische Eingabe-Spalten */}
      <div id="immo-rvb-inputs" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* ==================== LINKS: KAUFEN ==================== */}
        <div className={`wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-5 flex flex-col justify-between gap-4`}>
          <div className="flex flex-col gap-3.5">
            <div className="order-1 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]">
                <Home className="h-3.5 w-3.5 text-[#efe7dd]/80" /> Kaufen
              </p>
              <span className="hidden lg:inline-flex print:inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#e0937a] tabular-nums">
                <span>
                  Nebenkosten: {formatPercent(totalClosingPct, 2, 2)} ({formatEuro(rvbSim.closingCostsEuro)})
                </span>
                <InfoTooltip
                  title="NK = Kaufnebenkosten"
                  text="NK = Kaufnebenkosten (Grunderwerbsteuer + Notar & Grundbuch + ggf. Makler). Dieses Geld geht beim Kauf sofort weg und erhöht nicht den Immobilienwert — die Bank finanziert es meist nur ungern mit."
                />
              </span>
            </div>

            {/* Bundesland + Makler + Notar (auf < lg im geschlossenen Accordion unter Kaufpreis/NK/LTV) */}
            <div className="order-3 lg:order-2 print:order-2 rounded-xl border border-white/[0.08] bg-[#0b0a0a]/65 overflow-hidden lg:rounded-none lg:border-0 lg:bg-transparent lg:overflow-visible print:rounded-none print:border-0 print:bg-transparent print:overflow-visible">
              <button
                type="button"
                aria-expanded={closingOpenMobile}
                onClick={() => setClosingOpenMobile((v) => !v)}
                className="wb-no-print lg:hidden flex min-h-[48px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer"
              >
                <span className="min-w-0 leading-snug tabular-nums">
                  <span className="block text-[11.5px] font-semibold text-[#efe7dd]/90">
                    Kaufnebenkosten ·{' '}
                    <span className="text-[#e0937a]">
                      {formatPercent(totalClosingPct, 2, 2)} ({formatEuro(rvbSim.closingCostsEuro)})
                    </span>
                  </span>
                  <span className="block text-[10.5px] text-[#efe7dd]/55 whitespace-nowrap tabular-nums">
                    {stateMeta.code} {formatPercent(stateMeta.grEStPct, 1, 1)} · Makl.{' '}
                    {includeBroker ? formatPercent(stateMeta.brokerBuyerPct, 2, 2) : '0\u00a0%'} · Not.{' '}
                    {formatPercent(notaryPct, 1, 1)}
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                    closingOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                className={`${
                  closingOpenMobile
                    ? 'block border-t border-white/[0.06] px-3 pb-3 pt-2.5'
                    : 'hidden lg:block print:block'
                }`}
              >
                <div className="grid grid-cols-2 lg:grid-cols-12 print:grid-cols-12 gap-2.5 items-end text-xs">
                  <div className="block col-span-2 lg:col-span-6 print:col-span-6 min-w-0">
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70 mb-1">
                      <span>Bundesland (GrESt 2026)</span>
                      <InfoTooltip
                        title="Inventar-Abzug (Legal-Tipp)"
                        text="Separat im Kaufvertrag ausgewiesene bewegliche Gegenstände (z. B. Einbauküche, Markise) unterliegen zu marktüblichen Preisen nicht der Grunderwerbsteuer."
                      />
                    </span>
                    <QuietSelect
                      ariaLabel="Bundesland (GrESt 2026)"
                      sheetTitle="Bundesland (GrESt 2026)"
                      value={stateMeta.code}
                      onChange={(val) => {
                        const nextCode = val as GermanStateCode;
                        const nextSt = getGermanState(nextCode);
                        const nextBroker = includeBroker ? nextSt.brokerBuyerPct : 0;
                        const nextClosing =
                          Math.round((nextSt.grEStPct + notaryPct + nextBroker) * 1000) / 1000;
                        onChangeRentVsBuy({
                          ...rentVsBuy,
                          rvbState: nextCode,
                          closingCostsPct: nextClosing,
                        });
                      }}
                      options={GERMAN_STATES_2026.map((st) => ({
                        value: st.code,
                        label: `${st.name} · ${formatPercent(st.grEStPct, 1, 1)}`,
                      }))}
                      triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                    />
                  </div>

                  <div className="col-span-1 lg:col-span-3 print:col-span-3">
                    <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">Makler</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextInclude = !includeBroker;
                        const nextBroker = nextInclude ? stateMeta.brokerBuyerPct : 0;
                        const nextClosing =
                          Math.round((stateMeta.grEStPct + notaryPct + nextBroker) * 1000) / 1000;
                        onChangeRentVsBuy({
                          ...rentVsBuy,
                          rvbIncludeBroker: nextInclude,
                          closingCostsPct: nextClosing,
                        });
                      }}
                      className={`min-h-[44px] w-full rounded-lg border px-2 text-[11px] font-medium transition cursor-pointer tabular-nums whitespace-nowrap ${
                        includeBroker
                          ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#e0937a]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      {includeBroker
                        ? `${formatPercent(stateMeta.brokerBuyerPct, 3, 2)}`
                        : '0 % frei'}
                    </button>
                  </div>

                  <label className="block col-span-1 lg:col-span-3 print:col-span-3">
                    <span className="flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                      <span>Notar %</span>
                      <InfoTooltip
                        title="Notar & Grundbuch"
                        text="Standard ca. 1,5 % (degressiv nach GNotKG, typischer Korridor 1,0–2,5 %)."
                      />
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={2.5}
                      step={0.1}
                      value={notaryPct}
                      onChange={(e) => {
                        const nextNotary = clamp(Number(e.target.value) || 1.5, 1, 2.5);
                        setNotaryPct(nextNotary);
                        const nextClosing =
                          Math.round((stateMeta.grEStPct + nextNotary + brokerPct) * 1000) / 1000;
                        updateRvb('closingCostsPct', nextClosing);
                      }}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Kaufpreis + Eigenkapital */}
            <div className="order-2 lg:order-3 print:order-3 space-y-2.5 lg:space-y-2">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="block">
                  <span className="text-[10.5px] text-[#efe7dd]/70">Kaufpreis (€)</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatIntegerDE(rentVsBuy.purchasePrice)}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^\d]/g, '');
                      const nextPrice = d === '' ? 0 : Number(d);
                      const nextMaint =
                        maintTier === 'pct1'
                          ? Math.round((nextPrice * 0.01) / 12)
                          : rentVsBuy.maintenanceMonthly;
                      onChangeRentVsBuy({
                        ...rentVsBuy,
                        purchasePrice: nextPrice,
                        maintenanceMonthly: nextMaint,
                      });
                    }}
                    className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                </label>

                <label className="block">
                  <span className="flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                    <span>Eigenkapital (€)</span>
                    <InfoTooltip
                      title="Eigenkapital-Faustregel"
                      text="Ideal sind mindestens die Kaufnebenkosten (NK) + 10–20 % des Kaufpreises — ohne deinen Notgroschen anzutasten."
                    />
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatIntegerDE(rentVsBuy.equity)}
                    onChange={(e) => {
                      const d = e.target.value.replace(/[^\d]/g, '');
                      updateRvb('equity', d === '' ? 0 : Number(d));
                    }}
                    className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                </label>
              </div>

              {/* 4 Eigenkapital-Schnellwahl-Pills (2×2 auf < lg, Inline auf lg+) + NK-Erklärer */}
              <div className="wb-no-print grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center lg:gap-1.5">
                {quickEquityPresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateRvb('equity', preset.value)}
                    className={`min-h-[44px] lg:min-h-[34px] rounded-full border px-2.5 text-[11px] lg:text-[10.5px] font-medium transition cursor-pointer tabular-nums whitespace-nowrap ${
                      Math.abs(rentVsBuy.equity - preset.value) <= 10
                        ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#f3c1ae]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <span className="hidden lg:inline-flex">
                  <InfoTooltip
                    title="NK = Kaufnebenkosten"
                    text="NK = Kaufnebenkosten (Grunderwerbsteuer + Notar & Grundbuch + ggf. Makler). Dieses Geld geht beim Kauf sofort weg und erhöht nicht den Immobilienwert — die Bank finanziert es meist nur ungern mit."
                  />
                </span>
              </div>

              {/* Beleihungsauslauf (LTV) — flach auf < lg ohne extra Innenkasten */}
              <div className="flex items-center justify-between gap-2 py-0.5 text-[11px] lg:flex-wrap lg:rounded-lg lg:border lg:border-white/[0.06] lg:bg-[#0b0a0a]/70 lg:px-3 lg:py-1.5 lg:text-[10.5px] tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70 min-w-0">
                  <span className="whitespace-nowrap">
                    <span className="lg:hidden">LTV: </span>
                    <span className="hidden lg:inline">Beleihungsauslauf (LTV): </span>
                    <strong className="text-[#efe7dd]">{formatPercent(ltvPct, 1, 1)}</strong>
                  </span>
                  <InfoTooltip
                    title="Beleihungsauslauf (LTV)"
                    text="Banken setzen den Beleihungswert nach BelWertV oft 10–20 % unter dem Kaufpreis an — ein niedrigerer LTV senkt meist den Zinssatz."
                  />
                </span>
                <span className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold whitespace-nowrap shrink-0 ${ltvStatus.cls}`}>
                  {ltvStatus.label}
                </span>
              </div>
            </div>

            {/* KERN-FEATURE B: Eigenkapital-Quelle (Bar oder aus Depot verkaufen!) */}
            <div className="order-4 rounded-xl border border-white/[0.08] bg-[#0b0a0a]/65 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !showDepotSourcePanel;
                    setShowDepotSourcePanel(next);
                  }}
                  aria-expanded={showDepotSourcePanel}
                  className="inline-flex min-h-[34px] items-center gap-2 text-[11px] font-semibold text-[#efe7dd]/85 hover:text-[#f3c1ae] transition cursor-pointer"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#e0937a] transition-transform ${
                      showDepotSourcePanel ? 'rotate-180' : ''
                    }`}
                  />
                  <span>Eigenkapital-Quelle: {fromDepot ? 'Aus Depot verkaufen' : 'Bar / Tagesgeld'}</span>
                </button>
                {fromDepot && withdrawalInfo.immediateTax > 0 && (
                  <span className={`text-[10.5px] font-semibold tabular-nums ${STATUS_CAUTION.text}`}>
                    Steuer: −{formatEuro(withdrawalInfo.immediateTax)}
                  </span>
                )}
              </div>

              {showDepotSourcePanel && (
                <div className="space-y-3 border-t border-white/[0.06] pt-2.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={fromDepot}
                    onClick={() => updateRvb('rvbFromDepot', !fromDepot)}
                    className="inline-flex min-h-[44px] lg:min-h-[40px] items-center gap-2.5 cursor-pointer"
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                        fromDepot
                          ? 'border-[#e0937a] bg-[#e0937a]/25'
                          : 'border-white/[0.12] bg-[#181818]'
                      }`}
                    >
                      <span
                        className={`h-3.5 w-3.5 rounded-full transition-transform ${
                          fromDepot ? 'translate-x-4 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                        }`}
                      />
                    </span>
                    <span className="text-[11px] font-medium text-[#efe7dd]">
                      Eigenkapital aus laufendem Depot verkaufen
                    </span>
                  </button>

                  {fromDepot && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <label className="block">
                          <span className="flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                            <span>Gewinn-Anteil im Depot (%)</span>
                            <InfoTooltip
                              title="Gewinn-Anteil beim Verkauf"
                              text="Wenn dein Depot 100.000 € wert ist und du 65.000 € eingezahlt hast, liegt der Gewinn-Anteil bei 35 %."
                            />
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={5}
                            value={gainSharePct}
                            onChange={(e) =>
                              updateRvb(
                                'rvbDepotGainSharePct',
                                clamp(Number(e.target.value) || 0, 0, 100)
                              )
                            }
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                          />
                        </label>

                        <div>
                          <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">
                            Freier Pauschbetrag (€)
                          </span>
                          <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px] tabular-nums">
                            {[0, 1000, 2000].map((val) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() => updateRvb('rvbFreeTaxAllowance', val)}
                                className={`min-h-[36px] rounded-md font-medium transition cursor-pointer ${
                                  freeTaxAllowance === val
                                    ? 'bg-[#e0937a]/20 text-[#e0937a]'
                                    : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                                }`}
                              >
                                {formatIntegerDE(val)} €
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/[0.06] bg-[#121010] p-2.5 text-[10.5px] tabular-nums">
                        <div>
                          <span className="block text-[#efe7dd]/50">Netto-EK fürs Haus</span>
                          <strong className="text-[#efe7dd]">{formatEuro(rentVsBuy.equity)}</strong>
                        </div>
                        <div>
                          <span className="block text-[#efe7dd]/50">Verkaufssteuer</span>
                          <strong className={STATUS_CAUTION.text}>
                            −{formatEuro(withdrawalInfo.immediateTax)}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[#efe7dd]/50">Brutto-Verkauf</span>
                          <strong className="text-[#e0937a]">
                            {formatEuro(withdrawalInfo.grossSale)}
                          </strong>
                        </div>
                      </div>

                      <p className="text-[10.5px] leading-relaxed text-[#efe7dd]/55">
                        Tipp: Beim Verkauf werden zuerst die ältesten Anteile (oft mit dem höchsten Gewinn) veräußert —{' '}
                        {onOpenSteuernTab ? (
                          <button
                            type="button"
                            onClick={onOpenSteuernTab}
                            className="font-semibold text-[#e0937a] hover:text-[#f3c1ae] underline underline-offset-2 cursor-pointer"
                          >
                            Details unter Steuern &amp; FIFO →
                          </button>
                        ) : (
                          <span>Details unter Steuern &amp; FIFO.</span>
                        )}
                      </p>

                      {!includeTaxes && withdrawalInfo.immediateTax > 0 && (
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[10.5px] leading-snug ${STATUS_HINT.box}`}>
                          <span className="tabular-nums">
                            Hinweis: Deine Depot-Verkaufssteuer heute (−{formatEuro(withdrawalInfo.immediateTax)}) wird bereits abgezogen — für einen fairen Vergleich aktiviere oben ‚Steuern &amp; Verkaufskosten‘.
                          </span>
                          <button
                            type="button"
                            onClick={() => updateRvb('rvbIncludeTaxes', true)}
                            className="wb-no-print inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-md border border-[#d8a47f]/60 bg-[#d8a47f]/[0.18] px-2.5 text-[10.5px] font-semibold text-[#f3c1ae] hover:bg-[#d8a47f]/[0.28] transition cursor-pointer whitespace-nowrap"
                          >
                            Jetzt aktivieren
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Klartext-Warnboxen für Eigenkapital, Gesamtvermögen, Depot & Notgroschen */}
            {(equityBelowClosing || equityAboveGross || depotSaleExceedsInvested || equityTouchesEmergency) && (
              <div className="order-5 space-y-2">
                {equityAboveGross && (
                  <CompactWarningBanner
                    tone="caution"
                    summary={`EK > Vermögen (\u2212${formatEuro(equityGrossGap)})`}
                  >
                    <p className="tabular-nums">
                      Über deinem aktuellen Gesamtvermögen ({formatEuro(grossAssets)}) — es fehlen real noch{' '}
                      <strong>{formatEuro(equityGrossGap)}</strong> (bzw.{' '}
                      <strong>{formatEuro(equityWithoutEmergencyGap)}</strong> ohne Notgroschen).
                    </p>
                  </CompactWarningBanner>
                )}
                {depotSaleExceedsInvested && (
                  <CompactWarningBanner
                    tone="caution"
                    summary={`Depot-Bedarf zu hoch (\u2212${formatEuro(depotShortfallEuro)})`}
                  >
                    <p className="tabular-nums">
                      Du bräuchtest <strong>{formatEuro(withdrawalInfo.grossSale)}</strong> aus dem Depot — aktuell sind dort{' '}
                      <strong>{formatEuro(investedAssets)}</strong> investiert (Lücke:{' '}
                      <strong>{formatEuro(depotShortfallEuro)}</strong>).
                    </p>
                  </CompactWarningBanner>
                )}
                {equityBelowClosing && (
                  <CompactWarningBanner
                    tone="caution"
                    summary={
                      <>
                        <span className="lg:hidden block leading-tight">
                          <span className="block text-[11px]">NK offen</span>
                          <span className="block text-[10.5px] opacity-90 whitespace-nowrap">
                            {'\u2212'}{formatIntegerDE(equityGapEuro)}{'\u00a0'}€
                          </span>
                        </span>
                        <span className="hidden lg:inline">NK nicht gedeckt ({'\u2212'}{formatEuro(equityGapEuro)})</span>
                      </>
                    }
                    quickActionLabel="Decken"
                    onQuickAction={() => updateRvb('equity', Math.round(rvbSim.closingCostsEuro))}
                  >
                    <div className="space-y-2">
                      <p className="tabular-nums">
                        <strong>
                          Dein Eigenkapital: {formatEuro(rentVsBuy.equity)} · Kaufnebenkosten:{' '}
                          {formatEuro(rvbSim.closingCostsEuro)} · Es fehlen {formatEuro(equityGapEuro)}
                        </strong>
                      </p>
                      <p className="opacity-90">
                        Ohne gedeckte Nebenkosten finanzierst du über 100 % des Kaufpreises — Banken verlangen dafür meist deutliche Zinsaufschläge oder lehnen ab. Ideal sind Nebenkosten + 10–20 % Eigenkapital.
                      </p>
                      <button
                        type="button"
                        onClick={() => updateRvb('equity', Math.round(rvbSim.closingCostsEuro))}
                        className="wb-no-print inline-flex min-h-[38px] items-center rounded-lg border border-[#c96a61]/55 bg-[#c96a61]/15 px-3 text-[11px] font-semibold text-[#f4ede3] hover:bg-[#c96a61]/25 transition cursor-pointer tabular-nums"
                      >
                        Auf {formatEuro(rvbSim.closingCostsEuro)} setzen
                      </button>
                    </div>
                  </CompactWarningBanner>
                )}
                {equityTouchesEmergency && !equityAboveGross && (
                  <CompactWarningBanner
                    tone="hint"
                    summary={`Notgroschen berührt (${formatEuro(actualNotgroschen)} Reserve)`}
                  >
                    <p className="tabular-nums">
                      Dein <strong>Notgroschen-Ziel</strong> liegt bei {formatEuro(emergencyTargetEuro)} (aktuell{' '}
                      {formatEuro(actualNotgroschen)} auf dem Konto). Mit {formatEuro(rentVsBuy.equity)}{' '}
                      Eigenkapital bleibt weniger Reserve übrig.
                    </p>
                  </CompactWarningBanner>
                )}
              </div>
            )}

            {/* Sollzins + Tilgung (+ Sondertilgung auf lg+) */}
            <div className="order-6 grid grid-cols-2 lg:grid-cols-3 print:grid-cols-3 gap-2.5 text-xs">
              <label className="block">
                <span className="text-[10.5px] text-[#efe7dd]/70">Sollzins (%)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={rentVsBuy.interestRatePct}
                  onChange={(e) =>
                    updateRvb('interestRatePct', clamp(Number(e.target.value) || 0, 0, 10))
                  }
                  className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="block">
                <span className="text-[10.5px] text-[#efe7dd]/70">Tilgung (%)</span>
                <input
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.1}
                  value={rentVsBuy.repaymentRatePct}
                  onChange={(e) =>
                    updateRvb('repaymentRatePct', clamp(Number(e.target.value) || 0, 0.5, 10))
                  }
                  className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
              <label className="hidden lg:block print:block">
                <span className="text-[10.5px] text-[#efe7dd]/70">Sondertilg. %</span>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.5}
                  value={extraRepayPct}
                  onChange={(e) =>
                    updateRvb('rvbExtraRepaymentPct', clamp(Number(e.target.value) || 0, 0, 5))
                  }
                  className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            {/* Bauzins-Referenz Quick-Pills + Abweichungs-Hinweis */}
            <div className="order-7 wb-no-print space-y-1.5">
              {/* Mobil (< lg): Eyebrow darüber + symmetrisches grid-cols-3 */}
              <div className="lg:hidden space-y-1.5">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/50">
                  Richtwerte (26.12.2026)
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {MORTGAGE_RATE_PRESETS_2026.map((p) => (
                    <button
                      key={p.years}
                      type="button"
                      onClick={() => {
                        onChangeRentVsBuy({
                          ...rentVsBuy,
                          interestRatePct: p.ratePct,
                          rvbFixedYears: p.years === 5 ? 10 : p.years,
                        });
                      }}
                      className={`flex flex-col items-center justify-center min-h-[44px] rounded-lg border px-1.5 py-1 tabular-nums leading-tight transition cursor-pointer ${
                        Math.abs(rentVsBuy.interestRatePct - p.ratePct) < 0.01
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/15 text-[#f3c1ae]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold whitespace-nowrap">
                        {p.years}&nbsp;J.
                      </span>
                      <span className="mt-0.5 text-[10px] opacity-80 whitespace-nowrap">
                        {formatPercent(p.ratePct, 1, 1)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Desktop (lg+): unverändert */}
              <div className="hidden lg:flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[#efe7dd]/50 mr-1">
                  Richtwerte 26.12.2026:
                </span>
                {MORTGAGE_RATE_PRESETS_2026.map((p) => (
                  <button
                    key={p.years}
                    type="button"
                    onClick={() => {
                      onChangeRentVsBuy({
                        ...rentVsBuy,
                        interestRatePct: p.ratePct,
                        rvbFixedYears: p.years === 5 ? 10 : p.years,
                      });
                    }}
                    className={`min-h-[30px] rounded-md border px-2 text-[10px] font-medium tabular-nums transition cursor-pointer ${
                      Math.abs(rentVsBuy.interestRatePct - p.ratePct) < 0.01
                        ? 'border-[#e0937a]/60 bg-[#e0937a]/15 text-[#e0937a]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {rateBelowBenchmark && (
                <p className={`text-[10.5px] ${STATUS_HINT.text}`}>
                  Dein Zins liegt unter dem aktuellen Richtwert (ca. 4,0 %).
                </p>
              )}
            </div>

            {/* Zinsbindung (& Anschlusszins auf lg+) */}
            <div className="order-8 grid grid-cols-1 lg:grid-cols-12 print:grid-cols-12 gap-2.5 items-end text-xs">
              <div className="lg:col-span-8 print:col-span-8">
                <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">
                  Zinsbindung
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px]">
                  {[
                    { val: 10, label: '10 J.' },
                    { val: 15, label: '15 J.' },
                    { val: 20, label: '20 J.' },
                    { val: 0, label: 'Fest' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateRvb('rvbFixedYears', opt.val)}
                      className={`min-h-[44px] lg:min-h-[38px] rounded-md font-medium transition cursor-pointer whitespace-nowrap ${
                        fixedYears === opt.val
                          ? 'bg-[#e0937a]/20 text-[#e0937a]'
                          : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="hidden lg:block print:block lg:col-span-4 print:col-span-4">
                <span className="flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                  <span>Anschlussz. %</span>
                  <InfoTooltip
                    title="Anschlusszins"
                    text="Ab Ende der Zinsbindung wird die Restschuld mit diesem Zins weiterfinanziert."
                  />
                </span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  disabled={fixedYears === 0}
                  title={
                    fixedYears === 0
                      ? 'Inaktiv bei Zinsbindung „Fest“ über die gesamte Laufzeit (wähle 10, 15 oder 20 J. zum Ändern)'
                      : undefined
                  }
                  value={followupRate}
                  onChange={(e) =>
                    updateRvb('rvbFollowupRate', clamp(Number(e.target.value) || 0, 0, 10))
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a] disabled:opacity-45 disabled:cursor-not-allowed"
                />
              </label>
            </div>

            {/* Anschluss-Tilgung (Desktop lg+ offen) */}
            {fixedYears > 0 && fixedYears < rvbSim.years && (
              <div className="order-9 hidden lg:flex print:flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                <span className="text-[#efe7dd]/65">Anschluss-Tilgung (ab J{fixedYears + 1}):</span>
                <div className="inline-flex rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5">
                  <button
                    type="button"
                    onClick={() => updateRvb('rvbLoanType', 'fullPayoff')}
                    className={`min-h-[34px] rounded-md px-2.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      loanType === 'fullPayoff'
                        ? 'bg-[#e0937a]/20 text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Volltilgung bis J{rvbSim.years}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRvb('rvbLoanType', 'constant')}
                    className={`min-h-[34px] rounded-md px-2.5 font-medium transition cursor-pointer whitespace-nowrap ${
                      loanType === 'constant'
                        ? 'bg-[#e0937a]/20 text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Rate konstant halten
                  </button>
                </div>
              </div>
            )}

            {/* Sekundär-Parameter eingeklappt auf < lg */}
            <div className="order-9 lg:hidden print:hidden wb-no-print rounded-xl border border-white/[0.08] bg-[#0b0a0a]/65 overflow-hidden">
              <button
                type="button"
                aria-expanded={secondaryFinanceOpenMobile}
                onClick={() => setSecondaryFinanceOpenMobile((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer"
              >
                <span className="min-w-0 text-[11px] font-medium text-[#efe7dd]/85 leading-snug">
                  Sondertilgung &amp; Anschluss
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#e0937a] tabular-nums whitespace-nowrap">
                    {formatPercent(extraRepayPct, 1, 0)} ·{' '}
                    {fixedYears === 0 ? 'fest' : formatPercent(followupRate, 1, 1)}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                      secondaryFinanceOpenMobile ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {secondaryFinanceOpenMobile && (
                <div className="space-y-3 border-t border-white/[0.06] px-3 pb-3 pt-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[10.5px] text-[#efe7dd]/70">Sondertilgung (%)</span>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        step={0.5}
                        value={extraRepayPct}
                        onChange={(e) =>
                          updateRvb('rvbExtraRepaymentPct', clamp(Number(e.target.value) || 0, 0, 5))
                        }
                        className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className={`block ${fixedYears === 0 ? 'opacity-45' : ''}`}>
                      <span className="flex items-center gap-1 text-[10.5px] text-[#efe7dd]/70">
                        <span>Anschlusszins (%)</span>
                        <InfoTooltip
                          title="Anschlusszins"
                          text="Ab Ende der Zinsbindung wird die Restschuld mit diesem Zins weiterfinanziert."
                        />
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.1}
                        disabled={fixedYears === 0}
                        value={followupRate}
                        onChange={(e) =>
                          updateRvb('rvbFollowupRate', clamp(Number(e.target.value) || 0, 0, 10))
                        }
                        className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a] disabled:cursor-not-allowed"
                      />
                    </label>
                  </div>

                  {fixedYears === 0 && (
                    <p className="text-[10.5px] text-[#efe7dd]/50">
                      Anschlusszins inaktiv bei Zinsbindung „Fest“ über die gesamte Laufzeit.
                    </p>
                  )}

                  {fixedYears > 0 && fixedYears < rvbSim.years && (
                    <div className="space-y-1.5 text-[10.5px]">
                      <span className="block text-[#efe7dd]/70">
                        Anschluss-Tilgung (ab J{fixedYears + 1})
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5">
                        <button
                          type="button"
                          onClick={() => updateRvb('rvbLoanType', 'fullPayoff')}
                          className={`min-h-[44px] rounded-md px-2 font-medium transition cursor-pointer ${
                            loanType === 'fullPayoff'
                              ? 'bg-[#e0937a]/20 text-[#e0937a]'
                              : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Volltilgung bis J{rvbSim.years}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRvb('rvbLoanType', 'constant')}
                          className={`min-h-[44px] rounded-md px-2 font-medium transition cursor-pointer ${
                            loanType === 'constant'
                              ? 'bg-[#e0937a]/20 text-[#e0937a]'
                              : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Rate konstant
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Kompakte Finanzierungs-Bilanz (Mobil: 3-Spalten-Kurzstreifen + Details-Accordion) */}
          <div className="lg:hidden print:hidden mt-auto rounded-xl border border-white/[0.07] bg-[#0b0a0a]/80 overflow-hidden tabular-nums">
            <div className="grid grid-cols-3 divide-x divide-white/[0.07] px-1.5 py-2.5 text-center">
              <div className="px-1">
                <span className="block text-[10px] text-[#efe7dd]/50">Darlehen</span>
                <strong className="mt-0.5 block text-[12.5px] font-semibold text-[#efe7dd] whitespace-nowrap">
                  {formatCompactK(rvbSim.initialLoan)}
                </strong>
              </div>
              <div className="px-1">
                <span className="block text-[10px] text-[#efe7dd]/50">
                  Rate {fixedYears > 0 ? 'J1' : 'fest'}
                </span>
                <strong className="mt-0.5 block text-[12.5px] font-semibold text-[#efe7dd] whitespace-nowrap">
                  {formatEuro(rvbSim.mAnnuity)}
                </strong>
              </div>
              <div className="px-1">
                <span className="block text-[10px] text-[#efe7dd]/50">Zinsen</span>
                <strong className={`mt-0.5 block text-[12.5px] font-semibold whitespace-nowrap ${STATUS_CAUTION.text}`}>
                  {formatCompactK(rvbSim.totalInterestPaid)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              aria-expanded={loanDetailsOpenMobile}
              onClick={() => setLoanDetailsOpenMobile((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-2 text-left text-[10.5px] text-[#efe7dd]/70 cursor-pointer"
            >
              <span className="min-w-0 leading-snug">
                {hasFollowupWindow
                  ? `Details (ab J${fixedYears + 1}: ${formatEuro(rvbSim.followupAnnuity)} · Restschuld J${fixedYears}: ${formatEuro(rvbSim.debtAtFixedEnd)})`
                  : `Details (Restschuld ${fixedYears > 0 ? `J${fixedYears}` : 'Ende'}: ${formatEuro(fixedYears > 0 ? rvbSim.debtAtFixedEnd : rvbSim.last.debt)})`}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                  loanDetailsOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </button>
            {loanDetailsOpenMobile && (
              <div className="border-t border-white/[0.06] px-3 py-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/60">
                    Darlehen{kfwEnabled && rvbSim.kfwLoanUsed > 0 ? ' (inkl. KfW)' : ''}
                  </span>
                  <strong className="text-[#efe7dd]">{formatEuro(rvbSim.initialLoan)}</strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/60">
                    Rate {fixedYears > 0 ? `(J1–J${fixedYears})` : '(fest)'}
                  </span>
                  <strong className="text-[#efe7dd]">{formatEuro(rvbSim.mAnnuity)} / Mt.</strong>
                </div>
                {hasFollowupWindow && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#efe7dd]/60">
                      Rate ab J{fixedYears + 1}
                    </span>
                    <strong
                      className={
                        rateIncreasePctFollowup > 10
                          ? STATUS_CAUTION.text
                          : rateDeltaFollowup > 0
                            ? STATUS_HINT.text
                            : STATUS_POSITIVE.text
                      }
                    >
                      {formatEuro(rvbSim.followupAnnuity)} / Mt.
                    </strong>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/60">
                    Restschuld {fixedYears > 0 ? `Ende J${fixedYears}` : 'Ende'}
                  </span>
                  <strong className="text-[#efe7dd]">
                    {formatEuro(fixedYears > 0 ? rvbSim.debtAtFixedEnd : rvbSim.last.debt)}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/60">
                    Gesamte Bankzinsen ({rvbSim.years} J.)
                  </span>
                  <strong className={STATUS_CAUTION.text}>
                    {formatEuro(rvbSim.totalInterestPaid)}
                  </strong>
                </div>
                {loanType === 'constant' && rvbSim.last.debt > 10 && (
                  <p className="pt-1 text-[10.5px] text-[#d8a47f]">
                    Restschuld am Ende von J{rvbSim.years} (bei konstanter Rate):{' '}
                    <strong>{formatEuro(rvbSim.last.debt)}</strong>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Desktop & Print Finanzierungs-Bilanz (unverändert) */}
          <div className="hidden lg:grid print:grid mt-auto grid-cols-2 gap-2.5 rounded-xl border border-white/[0.07] bg-[#0b0a0a]/80 p-3 text-[10.5px] tabular-nums">
            <div>
              <span className="block text-[#efe7dd]/50">
                Darlehen{kfwEnabled && rvbSim.kfwLoanUsed > 0 ? ' (inkl. KfW)' : ''}
              </span>
              <strong className="text-[#efe7dd]">{formatEuro(rvbSim.initialLoan)}</strong>
            </div>
            <div>
              <span className="block text-[#efe7dd]/50">
                Rate {fixedYears > 0 ? `(J1–J${fixedYears})` : '(fest)'}
              </span>
              <strong className="text-[#efe7dd]">{formatEuro(rvbSim.mAnnuity)} / Mt.</strong>
            </div>
            {hasFollowupWindow && (
              <div className="col-span-2 rounded-lg border border-white/[0.06] bg-[#121010] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#efe7dd]/65">
                  Rate ab J{fixedYears + 1} (Anschluss{loanType === 'constant' ? ' konstant' : ''})
                </span>
                <strong
                  className={
                    rateIncreasePctFollowup > 10
                      ? STATUS_CAUTION.text
                      : rateDeltaFollowup > 0
                        ? STATUS_HINT.text
                        : STATUS_POSITIVE.text
                  }
                >
                  {formatEuro(rvbSim.followupAnnuity)} / Mt.
                  {Math.abs(rateDeltaFollowup) >= 1 && (
                    <span className="ml-1 font-normal">
                      ({rateDeltaFollowup > 0 ? '+' : '−'}
                      {formatEuro(Math.abs(rateDeltaFollowup))}/Mt.)
                    </span>
                  )}
                </strong>
              </div>
            )}
            <div>
              <span className="block text-[#efe7dd]/50">
                Restschuld {fixedYears > 0 ? `Ende J${fixedYears}` : 'Ende'}
              </span>
              <strong className="text-[#efe7dd]">
                {formatEuro(fixedYears > 0 ? rvbSim.debtAtFixedEnd : rvbSim.last.debt)}
              </strong>
            </div>
            <div>
              <span className="block text-[#efe7dd]/50">
                Gesamte Bankzinsen ({rvbSim.years} J.)
              </span>
              <strong className={STATUS_CAUTION.text}>
                {formatEuro(rvbSim.totalInterestPaid)}
              </strong>
            </div>
            {loanType === 'constant' && rvbSim.last.debt > 10 && (
              <div className="col-span-2 text-[10px] text-[#d8a47f]">
                Restschuld am Ende von J{rvbSim.years} (bei konstanter Rate):{' '}
                <strong>{formatEuro(rvbSim.last.debt)}</strong>
              </div>
            )}
          </div>
        </div>

        {/* ==================== RECHTS: MIETEN + INVESTIEREN ==================== */}
        <div className={`wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-5 space-y-4`}>
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                <Building2 className="h-3.5 w-3.5" /> Mieten + Investieren
              </p>
              <span className="text-[10.5px] font-medium text-[#efe7dd]/65 tabular-nums">
                Rendite: {formatPercent(activeEtfReturn, 2, 2)} p. a.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="block">
                <span className="text-[10.5px] text-[#efe7dd]/70">Kaltmiete (€/Mt.)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatIntegerDE(rentVsBuy.monthlyRent)}
                  onChange={(e) => {
                    const d = e.target.value.replace(/[^\d]/g, '');
                    updateRvb('monthlyRent', d === '' ? 0 : Number(d));
                  }}
                  className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>

              <label className="block">
                <span className="text-[10.5px] text-[#efe7dd]/70 whitespace-nowrap">
                  <span className="lg:hidden">Mietsteig. (%&nbsp;p.&nbsp;a.)</span>
                  <span className="hidden lg:inline">Mietsteigerung (% p. a.)</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={8}
                  step={0.1}
                  value={rentVsBuy.rentIncreasePct}
                  onChange={(e) =>
                    updateRvb('rentIncreasePct', clamp(Number(e.target.value) || 0, 0, 8))
                  }
                  className="wb-unit-input mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
              </label>
            </div>

            {/* Anlage-Rendite live aus Fundament */}
            <div className="space-y-1.5">
              <span className="block text-[10.5px] text-[#efe7dd]/70">
                Anlage-Rendite für Eigenkapital &amp; Differenz
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-lg border border-white/10 bg-[#0b0b0b] p-1 text-[10.5px] tabular-nums">
                {(
                  [
                    { id: 'invested' as const, title: 'Nur Depot', sub: formatPercent(safeInvRet, 2, 2) },
                    { id: 'world7' as const, title: 'ETF', sub: '7,00 %' },
                    { id: 'total' as const, title: 'Gesamt', sub: formatPercent(safeTotalRet, 2, 2) },
                    {
                      id: 'custom' as const,
                      title: 'Eigene',
                      sub: formatPercent(clamp(rentVsBuy.etfReturnPct || 7.0, 0, 999), 2, 1),
                    },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateRvb('rvbReturnBasis', opt.id)}
                    className={`flex flex-col items-center justify-center min-h-[42px] rounded-md px-1.5 py-1 font-medium transition cursor-pointer leading-tight ${
                      returnBasis === opt.id
                        ? 'bg-[#e0937a]/20 border border-[#e0937a]/50 text-[#f3c1ae]'
                        : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="whitespace-nowrap">{opt.title}</span>
                    <span className="mt-0.5 text-[9.5px] opacity-80 whitespace-nowrap">{opt.sub}</span>
                  </button>
                ))}
              </div>
              {returnBasis === 'custom' && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={0.1}
                      aria-label="Eigene Anlage-Rendite in Prozent pro Jahr (Schieberegler)"
                      value={clamp(rentVsBuy.etfReturnPct, 0, 15)}
                      onChange={(e) => updateRvb('etfReturnPct', Number(e.target.value))}
                      className="wb-slider flex-1"
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                          (clamp(rentVsBuy.etfReturnPct, 0, 15) / 15) * 100
                        }%, #262321 ${(clamp(rentVsBuy.etfReturnPct, 0, 15) / 15) * 100}%, #262321 100%)`,
                      }}
                    />
                    <div className="relative w-24 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={999}
                        step={0.1}
                        aria-label="Eigene Anlage-Rendite in Prozent pro Jahr"
                        value={rentVsBuy.etfReturnPct}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          if (Number.isFinite(raw)) {
                            updateRvb('etfReturnPct', clamp(raw, 0, 999));
                          }
                        }}
                        className="min-h-[40px] w-full rounded-lg border border-[#e0937a]/40 bg-[#0b0b0b] pl-2.5 pr-6 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-[#efe7dd]/50">
                        %
                      </span>
                    </div>
                  </div>
                  <OptimisticReturnHint ratePct={rentVsBuy.etfReturnPct} />
                </div>
              )}
            </div>

            {/* KERN-FEATURE A: Aufklappbarer Depot-Steuermix (2026) */}
            <div
              className={`rounded-xl border px-3 py-2.5 text-xs transition space-y-2.5 ${
                includeTaxes || fromDepot
                  ? 'border-[#e0937a]/35 bg-[#e0937a]/[0.05]'
                  : 'border-white/[0.08] bg-[#0b0a0a]/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowTaxMixPanel((v) => !v)}
                  aria-expanded={showTaxMixPanel}
                  className="inline-flex min-h-[34px] items-center gap-2 text-[11px] font-semibold text-[#efe7dd]/85 hover:text-[#f3c1ae] transition cursor-pointer"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#e0937a] transition-transform ${
                      showTaxMixPanel ? 'rotate-180' : ''
                    }`}
                  />
                  <span>Depot-Steuermix (2026)</span>
                </button>
                <span className="text-[11px] font-bold text-[#e0937a] tabular-nums">
                  eff. {formatPercent(blendedTaxPct, 2, 2)}
                </span>
              </div>

              {showTaxMixPanel && (
                <div className="space-y-2.5 border-t border-white/[0.07] pt-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-[#efe7dd]/50 tabular-nums">
                      Summe: {taxMixSum} % (wird automatisch normiert)
                    </span>
                    {fundamentTaxMix && (
                      <button
                        type="button"
                        onClick={() => updateRvb('rvbTaxMix', { ...fundamentTaxMix, churchTaxPct: taxMix.churchTaxPct ?? 0 })}
                        className="min-h-[44px] lg:min-h-[28px] rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 px-2.5 text-[10px] font-semibold text-[#f3c1ae] hover:bg-[#e0937a]/20 transition cursor-pointer"
                      >
                        Aus Fundament laden
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10.5px]">
                    <label className="block">
                      <span className="text-[#efe7dd]/65">
                        Aktien-ETFs ({formatPercent(baseCapTaxPct * 0.7, 2, 2)})
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={taxMix.etfPct}
                        onChange={(e) => updateTaxMix({ etfPct: Math.max(0, Number(e.target.value) || 0) })}
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[#efe7dd]/65">
                        Mischfonds ({formatPercent(baseCapTaxPct * 0.85, 2, 2)})
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={taxMix.mixedFundPct}
                        onChange={(e) =>
                          updateTaxMix({ mixedFundPct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[#efe7dd]/65">
                        Einzelaktien ({formatPercent(baseCapTaxPct, 2, 2)})
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={taxMix.stockPct}
                        onChange={(e) =>
                          updateTaxMix({ stockPct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="flex items-center gap-1 text-[#efe7dd]/65">
                        <span>Krypto &gt;1 J. (0 %)</span>
                        <InfoTooltip
                          title="Krypto-Haltedauer (§ 23 EStG)"
                          text="Nach über 1 Jahr Haltedauer steuerfrei (0,00 %). Unter 1 Jahr Haltedauer greift der persönliche Einkommensteuersatz!"
                        />
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={taxMix.cryptoTaxFreePct}
                        onChange={(e) =>
                          updateTaxMix({ cryptoTaxFreePct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="flex items-center gap-1 text-[#efe7dd]/65">
                        <span>Gold/Metalle (0 %)</span>
                        <InfoTooltip
                          title="Physische Edelmetalle (> 1 J.)"
                          text="Gilt für Barren/Münzen & Gold-ETCs mit physischem Auslieferungsrecht nach über 1 Jahr Haltedauer."
                        />
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={taxMix.metalTaxFreePct}
                        onChange={(e) =>
                          updateTaxMix({ metalTaxFreePct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="mt-1 min-h-[38px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <div>
                      <span className="block text-[#efe7dd]/65 mb-1">Kirchensteuer</span>
                      <div className="grid grid-cols-3 gap-0.5 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10px]">
                        {([0, 8, 9] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => updateTaxMix({ churchTaxPct: k })}
                            className={`min-h-[34px] rounded font-medium cursor-pointer ${
                              (taxMix.churchTaxPct ?? 0) === k
                                ? 'bg-[#e0937a]/20 text-[#e0937a]'
                                : 'text-[#efe7dd]/55'
                            }`}
                          >
                            {k} %
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Gleichwertige Kaltmiete — Mobil: kompakter 2-Zeilen-Akzentstreifen */}
            <div className="lg:hidden print:hidden rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.05] px-3.5 py-2.5 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12.5px] font-semibold text-[#f3c1ae] tabular-nums">
                  Break-even-Kaltmiete: ca. {formatEuro(breakEvenRent)}/Mt.
                </p>
                <InfoTooltip
                  title="Break-even-Kaltmiete (NYT-Prinzip)"
                  text="Die Kaltmiete, bei der Mieten + Investieren und Kaufen nach deinem gewählten Horizont rechnerisch genau gleich viel Vermögen ergeben."
                />
              </div>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/65">
                Darunter gewinnt Mieten&nbsp;+&nbsp;Investieren · darüber Kaufen
              </p>
            </div>

            {/* Gleichwertige Kaltmiete (Desktop & Print unverändert) */}
            <div className="hidden lg:block print:block rounded-xl border border-[#e0937a]/30 bg-gradient-to-br from-[#191411] to-[#0f0d0c] p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  Gleichwertige Kaltmiete
                </span>
                <InfoTooltip
                  title="Break-even-Kaltmiete (NYT-Prinzip)"
                  text="Die Kaltmiete, bei der Mieten + Investieren und Kaufen nach deinem gewählten Horizont rechnerisch genau gleich viel Vermögen ergeben."
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] tabular-nums">
                Break-even-Kaltmiete: ca. {formatEuro(breakEvenRent)} / Mt.
              </p>
              <p className="text-[11px] leading-relaxed text-[#efe7dd]/65">
                Findest du ein vergleichbares Objekt für{' '}
                <strong className="text-[#f3c1ae]">weniger als {formatEuro(breakEvenRent)} kalt</strong>,
                gewinnt rechnerisch Mieten + Investieren. Darüber liegt Kaufen vorn.
              </p>
            </div>

            {/* Mobil (< lg): Leistbarkeits- & Monats-Check als 1 eingeklappte Check-Zeile */}
            <div className="lg:hidden print:hidden rounded-xl border border-white/[0.08] bg-[#0b0a0a]/75 overflow-hidden tabular-nums">
              <button
                type="button"
                aria-expanded={checksOpenMobile}
                onClick={() => setChecksOpenMobile((v) => !v)}
                className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left cursor-pointer"
              >
                <span className="min-w-0 leading-snug">
                  <span className="block text-[11.5px] font-semibold text-[#f4ede3]/90">
                    Belastung &amp; Monats-Check
                  </span>
                  <span className="block text-[10.5px] tabular-nums">
                    <span
                      className={
                        incomeRatioPct <= 35
                          ? STATUS_POSITIVE.text
                          : incomeRatioPct <= 40
                            ? STATUS_HINT.text
                            : STATUS_CAUTION.text
                      }
                    >
                      {formatPercent(incomeRatioPct, 1, 0)} Netto
                    </span>
                    <span className="text-white/25 mx-1.5">·</span>
                    <span className={monthlyDiffY1 > 0 ? STATUS_HINT.text : STATUS_POSITIVE.text}>
                      {monthlyDiffY1 >= 0 ? '+' : '−'}
                      {formatEuro(Math.abs(monthlyDiffY1))}/Mt.
                    </span>
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
                    checksOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {checksOpenMobile && (
                <div className="border-t border-white/[0.07] px-3.5 pb-3 pt-2.5 space-y-3">
                  {/* Leistbarkeit */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75">
                        <span>Leistbarkeits-Check</span>
                        <InfoTooltip
                          title="35 %-Faustregel (Finanzfluss / Interhyp)"
                          text="Wohnkosten (Kreditrate + Instandhaltung abzgl. ELW-Miete) sollten langfristig möglichst ≤ 35 % deines monatlichen Nettoeinkommens bleiben."
                        />
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                          incomeRatioPct <= 35
                            ? STATUS_POSITIVE.pill
                            : incomeRatioPct <= 40
                              ? STATUS_HINT.pill
                              : STATUS_CAUTION.pill
                        }`}
                      >
                        {formatPercent(incomeRatioPct, 1, 0)} vom Netto
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          incomeRatioPct <= 35
                            ? 'bg-[#7ab093]'
                            : incomeRatioPct <= 40
                              ? 'bg-[#d8a47f]'
                              : 'bg-[#c96a61]'
                        }`}
                        style={{ width: `${ratioBarPct}%` }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 w-px bg-[#efe7dd]/50"
                        style={{ left: `${(35 / 60) * 100}%` }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 w-px bg-[#c96a61]/70"
                        style={{ left: `${(40 / 60) * 100}%` }}
                      />
                    </div>
                    <p className="text-[10.5px] text-[#efe7dd]/60">
                      {formatEuro(buyerMonthlyNetY1)}/Mt.{elwEnabled ? ' (nach ELW)' : ''} vs. {formatEuro(monthlyNet)} Netto ·{' '}
                      {incomeRatioPct <= 35
                        ? 'entspannt (≤ 35 %)'
                        : incomeRatioPct <= 40
                          ? 'angespannt (35–40 %)'
                          : 'hohe Belastung (> 40 %)'}
                    </p>
                    {hasFollowupWindow && rateDeltaFollowup > 1 && (
                      <p className={`text-[10.5px] ${laterIncomeRatioPct > 40 ? STATUS_CAUTION.text : STATUS_HINT.text}`}>
                        Ab Jahr&nbsp;{fixedYears + 1} (Anschlusszins {formatPercent(followupRate, 1, 1)}): ca.{' '}
                        <strong>
                          {formatEuro(laterMonthlyNet)}/Mt. ({formatPercent(laterIncomeRatioPct, 1, 0)})
                        </strong>
                      </p>
                    )}
                  </div>

                  {/* Kaufpreisfaktor */}
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2.5 text-[11px]">
                    <span className="text-[#efe7dd]/65">Kaufpreisfaktor</span>
                    <div className="flex items-center gap-2">
                      <strong className="text-[#efe7dd] whitespace-nowrap">
                        {purchasePriceFactor.toFixed(1).replace('.', ',')}×{' '}
                        <span className="font-normal text-[#efe7dd]/65">Miete</span>
                      </strong>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${
                          purchasePriceFactor <= 25
                            ? STATUS_POSITIVE.pill
                            : purchasePriceFactor <= 30
                              ? STATUS_HINT.pill
                              : STATUS_CAUTION.pill
                        }`}
                      >
                        {purchasePriceFactor <= 25
                          ? 'günstig'
                          : purchasePriceFactor <= 30
                            ? 'mittel'
                            : 'teuer'}
                      </span>
                    </div>
                  </div>

                  {/* Monats-Check (J1) */}
                  <div className="border-t border-white/[0.07] pt-2.5 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/65 whitespace-nowrap">
                        Monats-Check (J1)
                      </span>
                      <strong
                        className={`whitespace-nowrap ${
                          monthlyDiffY1 > 0 ? STATUS_HINT.text : STATUS_POSITIVE.text
                        }`}
                      >
                        {monthlyDiffY1 >= 0
                          ? `Mieter +${formatEuro(monthlyDiffY1)}/Mt.`
                          : `Käufer +${formatEuro(Math.abs(monthlyDiffY1))}/Mt.`}
                      </strong>
                    </div>
                    <p className="text-[10.5px] text-[#efe7dd]/55">
                      Kaufen {formatEuro(buyerMonthlyNetY1)}/Mt.{elwEnabled ? ' (inkl. ELW)' : ''} vs. Kaltmiete {formatEuro(rentVsBuy.monthlyRent)}/Mt.
                      {rvbSim.payoffYear !== null &&
                        ` · Kredit ab Jahr\u00a0${rvbSim.payoffYear} abbezahlt`}
                    </p>
                  </div>

                  {/* Sparraten-Umlenkung (flach, ohne Innenbox) */}
                  <p className="border-t border-white/[0.07] pt-2.5 text-[10.5px] leading-relaxed text-[#efe7dd]/70">
                    {extraToHouseMonthly <= 0 ? (
                      <>
                        Durch das Haus bleibt deine volle Sparrate von{' '}
                        <strong className={STATUS_POSITIVE.text}>{formatEuro(monthlySavings)}/Mt.</strong>{' '}
                        plus <strong className={STATUS_POSITIVE.text}>+{formatEuro(Math.abs(monthlyDiffY1))}/Mt.</strong>{' '}
                        für dein Rest-Depot frei.
                      </>
                    ) : remainingSaveForDepot > 0 ? (
                      <>
                        Von deinen <strong>{formatEuro(monthlySavings)}/Mt. Sparrate</strong> fließen ab Kauf ca.{' '}
                        <strong className={STATUS_HINT.text}>{formatEuro(extraToHouseMonthly)}/Mt.</strong> zusätzlich ins Haus — es bleiben{' '}
                        <strong className={STATUS_POSITIVE.text}>{formatEuro(remainingSaveForDepot)}/Mt.</strong> für dein Rest-Depot.
                      </>
                    ) : (
                      <>
                        Deine <strong>{formatEuro(monthlySavings)}/Mt.</strong> Sparrate fließt komplett ins Haus — zusätzlich brauchst du{' '}
                        <strong className={STATUS_CAUTION.text}>+{formatEuro(extraBudgetNeeded)}/Mt.</strong> aus deinem freien Budget (gesamt{' '}
                        <strong className={STATUS_CAUTION.text}>{formatEuro(extraToHouseMonthly)}/Mt.</strong> Mehrkosten).
                      </>
                    )}
                  </p>
                </div>
              )}
            </div>

            {/* Desktop & Print: Leistbarkeits-Check (35 %-Faustregel!) */}
            <div className="hidden lg:block print:block rounded-xl border border-white/[0.07] bg-[#0b0a0a]/80 p-3.5 space-y-2 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
                  <span>Leistbarkeits-Check (Kaufen vs. Netto)</span>
                  <InfoTooltip
                    title="35 %-Faustregel (Finanzfluss / Interhyp)"
                    text="Wohnkosten (Kreditrate + Instandhaltung abzgl. ELW-Miete) sollten langfristig möglichst ≤ 35 % deines monatlichen Nettoeinkommens bleiben."
                  />
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    incomeRatioPct <= 35
                      ? STATUS_POSITIVE.pill
                      : incomeRatioPct <= 40
                        ? STATUS_HINT.pill
                        : STATUS_CAUTION.pill
                  }`}
                >
                  {formatPercent(incomeRatioPct, 1, 0)} vom Netto
                </span>
              </div>
              <div className="relative h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    incomeRatioPct <= 35
                      ? 'bg-[#7ab093]'
                      : incomeRatioPct <= 40
                        ? 'bg-[#d8a47f]'
                        : 'bg-[#c96a61]'
                  }`}
                  style={{ width: `${ratioBarPct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-px bg-[#efe7dd]/50"
                  style={{ left: `${(35 / 60) * 100}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-px bg-[#c96a61]/70"
                  style={{ left: `${(40 / 60) * 100}%` }}
                />
              </div>
              <p className="text-[10.5px] text-[#efe7dd]/55">
                {formatEuro(buyerMonthlyNetY1)} / Mt.{elwEnabled ? ' (nach ELW)' : ''} vs. {formatEuro(monthlyNet)} Netto ·{' '}
                {incomeRatioPct <= 35
                  ? 'entspannt tragbar (≤ 35 %)'
                  : incomeRatioPct <= 40
                    ? 'angespannt (35–40 %)'
                    : 'hohe Belastung (> 40 %)'}
              </p>
              {hasFollowupWindow && rateDeltaFollowup > 1 && (
                <p className={`text-[10.5px] pt-0.5 ${laterIncomeRatioPct > 40 ? STATUS_CAUTION.text : STATUS_HINT.text}`}>
                  Ab Jahr {fixedYears + 1} (inkl. heutiger Instandh. &amp; Anschlusszins {formatPercent(followupRate, 1, 1)}): ca.{' '}
                  <strong>
                    {formatEuro(laterMonthlyNet)} / Mt. ({formatPercent(laterIncomeRatioPct, 1, 0)} vom Netto)
                  </strong>
                </p>
              )}
            </div>

            {/* Kaufpreisfaktor, Monats-Check & Sparraten-Umlenkung (Desktop & Print) */}
            <div className="hidden lg:block print:block space-y-2">
              <div className="wb-mobile-flat-sub flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 px-3 py-2.5 text-xs tabular-nums">
                <span className="text-[#efe7dd]/65 shrink-0">Kaufpreisfaktor</span>
                <div className="flex items-center gap-2 ml-auto">
                  <strong className="text-[#efe7dd] whitespace-nowrap">
                    {purchasePriceFactor.toFixed(1).replace('.', ',')}× <span className="text-[11px] font-normal text-[#efe7dd]/65">Miete</span>
                  </strong>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${
                      purchasePriceFactor <= 25
                        ? STATUS_POSITIVE.pill
                        : purchasePriceFactor <= 30
                          ? STATUS_HINT.pill
                          : STATUS_CAUTION.pill
                    }`}
                  >
                    {purchasePriceFactor <= 25
                      ? 'günstig'
                      : purchasePriceFactor <= 30
                        ? 'mittel'
                        : 'teuer'}
                  </span>
                </div>
              </div>

              <div className="wb-mobile-flat-sub rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 px-3 py-2.5 text-[11px] space-y-1 tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/65">Monats-Check Jahr 1</span>
                  <strong
                    className={
                      monthlyDiffY1 > 0 ? STATUS_HINT.text : STATUS_POSITIVE.text
                    }
                  >
                    {monthlyDiffY1 >= 0
                      ? `Mieter investiert +${formatEuro(monthlyDiffY1)}/Mt.`
                      : `Käufer investiert +${formatEuro(Math.abs(monthlyDiffY1))}/Mt.`}
                  </strong>
                </div>
                <p className="text-[10.5px] text-[#efe7dd]/50">
                  Kaufen {formatEuro(buyerMonthlyNetY1)}/Mt.{elwEnabled ? ' (inkl. ELW)' : ''} vs. Kaltmiete {formatEuro(rentVsBuy.monthlyRent)}/Mt.
                  {rvbSim.payoffYear !== null &&
                    ` · Kredit ab Jahr ${rvbSim.payoffYear} abbezahlt`}
                </p>
              </div>

              {/* Sparraten-Umlenkung (Rest-Depot!) */}
              <div className="rounded-lg border border-white/[0.07] bg-[#0e0c0c] px-3 py-2.5 text-[10.5px] leading-relaxed text-[#efe7dd]/70 tabular-nums">
                {extraToHouseMonthly <= 0 ? (
                  <>
                    Durch das Haus bleibt deine volle Sparrate von{' '}
                    <strong className={STATUS_POSITIVE.text}>{formatEuro(monthlySavings)}/Mt.</strong>{' '}
                    plus <strong className={STATUS_POSITIVE.text}>+{formatEuro(Math.abs(monthlyDiffY1))}/Mt.</strong>{' '}
                    für dein Rest-Depot frei.
                  </>
                ) : remainingSaveForDepot > 0 ? (
                  <>
                    Von deinen <strong>{formatEuro(monthlySavings)}/Mt. Sparrate</strong> fließen ab Kauf ca.{' '}
                    <strong className={STATUS_HINT.text}>{formatEuro(extraToHouseMonthly)}/Mt.</strong> zusätzlich ins Haus — es bleiben{' '}
                    <strong className={STATUS_POSITIVE.text}>{formatEuro(remainingSaveForDepot)}/Mt.</strong> für dein Rest-Depot.
                  </>
                ) : (
                  <>
                    Deine <strong>{formatEuro(monthlySavings)}/Mt.</strong> Sparrate fließt komplett ins Haus — zusätzlich brauchst du{' '}
                    <strong className={STATUS_CAUTION.text}>+{formatEuro(extraBudgetNeeded)}/Mt.</strong> aus deinem freien Budget (gesamt{' '}
                    <strong className={STATUS_CAUTION.text}>{formatEuro(extraToHouseMonthly)}/Mt.</strong> Mehrkosten).
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Zusätzliche Kauf- & Objektdetails (ruhiges Band; auf Mobil standardmäßig eingeklappt!) */}
      <div className="wb-print-bg-soft rounded-2xl border border-white/[0.08] bg-[#131110]/85 overflow-hidden">
        {/* Mobil-Accordion-Kopf (< lg) */}
        <button
          type="button"
          aria-expanded={extraDetailsOpenMobile}
          onClick={() => setExtraDetailsOpenMobile((prev) => !prev)}
          className="wb-no-print lg:hidden flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-3 text-left bg-transparent border-0 cursor-pointer"
        >
          <span className="min-w-0 text-[12px] font-semibold text-[#f4ede3]/90 tabular-nums whitespace-nowrap">
            Objekt- &amp; Kaufdetails ·{' '}
            <span className="font-normal text-[#e0937a]">
              {formatEuro(rentVsBuy.maintenanceMonthly)}/Mt.
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform duration-200 ${
              extraDetailsOpenMobile ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Desktop-Kopf (>= lg) */}
        <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 pt-4 pb-2.5">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
            Zusätzliche Kauf- &amp; Objektdetails
          </p>
          <span className="text-[10.5px] text-[#efe7dd]/50">
            KfW-Mischzins, Rücklage (§ 28 II. BV), Sanierung &amp; Verkaufskosten
          </span>
        </div>

        <div
          className={`${
            extraDetailsOpenMobile ? 'block border-t border-white/[0.07]' : 'hidden lg:block print:block'
          } p-4 sm:p-5 space-y-3.5`}
        >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Objekttyp & Rücklage (§ 28 II. BV, Stand 01.01.2026) */}
          <div className="rounded-xl border border-white/[0.07] bg-[#0b0a0a]/60 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[#efe7dd]/75">
                  <span>Objekttyp &amp; Rücklage (§ 28 II. BV, 2026)</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs">
                <div className="block sm:col-span-6 min-w-0">
                  <span className="block text-[10px] text-[#efe7dd]/55 mb-1">Objekttyp / Alter</span>
                  <QuietSelect
                    ariaLabel="Objekttyp / Alter"
                    sheetTitle="Objekttyp & Alter"
                    value={maintTier}
                    onChange={(val) =>
                      applyMaintSelection(
                        val as MaintenanceTierId,
                        areaSqm,
                        hasElevator
                      )
                    }
                    options={MAINTENANCE_TIERS_2026.map((t) => ({
                      value: t.id,
                      label: t.label,
                    }))}
                    compact
                    triggerClassName="bg-[#121010] rounded-lg"
                  />
                </div>

                <label className="block sm:col-span-3">
                  <span className="text-[10px] text-[#efe7dd]/55">Fläche (m²)</span>
                  <input
                    type="number"
                    min={20}
                    max={500}
                    step={5}
                    value={areaSqm}
                    onChange={(e) => {
                      const nextArea = clamp(Math.round(Number(e.target.value) || 90), 20, 500);
                      applyMaintSelection(maintTier, nextArea, hasElevator);
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.12] bg-[#121010] px-2 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                </label>

                <div className="sm:col-span-3 flex items-center gap-1">
                  <button
                    type="button"
                    disabled={maintTier === 'pct1'}
                    title={
                      maintTier === 'pct1'
                        ? 'Bei der 1-%-Kaufpreis-Faustregel ist der Aufzug bereits pauschal enthalten (wähle Neubau, Bestand oder Altbau für die m²-Berechnung)'
                        : undefined
                    }
                    onClick={() => applyMaintSelection(maintTier, areaSqm, !hasElevator)}
                    className={`min-h-[40px] flex-1 rounded-lg border px-2 text-[10.5px] font-medium transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      hasElevator && maintTier !== 'pct1'
                        ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#e0937a]'
                        : 'border-white/[0.12] bg-[#121010] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    Aufzug
                  </button>
                  <InfoTooltip
                    title="Aufzug-Zuschlag (§ 28 II. BV 2026)"
                    text="Ein Aufzug verursacht laufend Wartung, TÜV-Prüfung, Strom/Notruf und später teure Reparaturen oder Modernisierungen. Nach § 28 II. BV (Stand 2026) erhöht sich die Instandhaltungspauschale deshalb um +1,63 €/m² pro Jahr (bei 90 m² ca. +12 €/Mt.)."
                  />
                </div>
              </div>

              {/* Live-Formel-Zeile */}
              <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                {maintTier === 'pct1'
                  ? `1 % × ${formatEuro(rentVsBuy.purchasePrice)} ÷ 12 = ${formatEuro(maintDetails.monthly)} / Mt.`
                  : hasElevator
                    ? `${areaSqm} m² × (${maintDetails.basePerSqm.toFixed(2).replace('.', ',')} + 1,63 € Aufzug) ÷ 12 = ${formatEuro(maintDetails.monthly)} / Mt. (+${formatEuro(maintDetails.liftMonthly)} / Mt.)`
                    : `${areaSqm} m² × ${maintDetails.basePerSqm.toFixed(2).replace('.', ',')} €/m² ÷ 12 = ${formatEuro(maintDetails.baseMonthly)} / Mt.`}
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="block min-w-0">
                  <span className="flex items-center gap-1 text-[10px] text-[#efe7dd]/60 whitespace-nowrap">
                    <span className="truncate">Instandh. (€/Mt.)</span>
                    <InfoTooltip
                      title="Instandhaltungsrücklage"
                      text={`Gilt als Orientierungswert aus der II. BV (Stand 01.01.2026). Für reale Eigenheime (Dach, Heizung, Fenster, Fassade) planen viele Eigentümer sicherheitshalber eher ca. 1 % des Kaufpreises pro Jahr (hier ca. ${formatEuro(onePctMonthly)} / Mt.) ein.`}
                    />
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={rentVsBuy.maintenanceMonthly}
                    onChange={(e) =>
                      onChangeRentVsBuy({
                        ...rentVsBuy,
                        maintenanceMonthly: Math.max(0, Number(e.target.value) || 0),
                        rvbMonthlyMaintenanceMode: 'manual',
                      })
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <button
                    type="button"
                    onClick={() => applyMaintSelection('pct1', areaSqm, hasElevator)}
                    className="mt-1 block text-left text-[10px] leading-snug font-semibold text-[#e0937a] hover:underline cursor-pointer bg-transparent border-0 p-0 tabular-nums"
                  >
                    1 %-Faustregel ({formatEuro(onePctMonthly)}/Mt.)
                  </button>
                </div>

                <label className="block min-w-0">
                  <span className="flex items-center gap-1 text-[10px] text-[#efe7dd]/60 whitespace-nowrap">
                    <span className="sm:hidden">Wertsteig. (% p. a.)</span>
                    <span className="hidden sm:inline">Wertsteigerung (% p. a.)</span>
                    <InfoTooltip
                      title="Wertsteigerung realistisch einschätzen"
                      text="Zeigt den angenommenen jährlichen Preisanstieg. Historisch lagen deutsche Wohnimmobilien laut Bundesbank/BIS (1970–2024) inflationsbereinigt nur knapp über 0 % (nominal grob ca. 2 % p. a.); Großstädte (GREIX) teils höher, aber auch lange Rückgänge sind möglich. Konservativ rechnen!"
                    />
                  </span>
                  <input
                    type="number"
                    min={-2}
                    max={8}
                    step={0.1}
                    value={rentVsBuy.appreciationPct}
                    onChange={(e) =>
                      updateRvb('appreciationPct', clamp(Number(e.target.value) || 0, -2, 8))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="mt-1 block text-[10px] text-[#efe7dd]/50 tabular-nums">
                    {formatEuro(rentVsBuy.purchasePrice)} → ca. {formatEuro(rvbSim.endPropertyValue)} in {rvbSim.years} J.
                  </span>
                </label>
              </div>
            </div>
          <div className="space-y-3">
            {/* Optionales KfW-Förderdarlehen (Mischzins, Stand 2026) */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0b0a0a]/65 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={kfwEnabled}
                  onClick={() => updateRvb('rvbEnableKfw', !kfwEnabled)}
                  className="inline-flex min-h-[44px] lg:min-h-[36px] items-center gap-2.5 cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                      kfwEnabled
                        ? 'border-[#e0937a] bg-[#e0937a]/25'
                        : 'border-white/[0.12] bg-[#181818]'
                    }`}
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded-full transition-transform ${
                        kfwEnabled ? 'translate-x-4 bg-[#e0937a]' : 'translate-x-1 bg-neutral-400'
                      }`}
                    />
                  </span>
                  <span className="text-[11px] font-semibold text-[#efe7dd]">
                    + KfW-Förderdarlehen (Mischzins)
                  </span>
                </button>
                {kfwEnabled && (
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${STATUS_POSITIVE.pill}`}>
                    Mischzins: {formatPercent(rvbSim.effectiveInitRatePct, 2, 2)} p. a.
                  </span>
                )}
              </div>

              {kfwEnabled && (
                <div className="space-y-2.5 border-t border-white/[0.06] pt-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {KFW_PROGRAMS_2026.map((prog) => (
                      <button
                        key={prog.id}
                        type="button"
                        onClick={() =>
                          onChangeRentVsBuy({
                            ...rentVsBuy,
                            rvbKfwProgram: prog.id,
                            rvbKfwAmount: prog.maxEuro,
                            rvbKfwRate: prog.defaultRatePct,
                          })
                        }
                        className={`min-h-[38px] rounded-lg border px-2 text-[10.5px] font-medium transition cursor-pointer whitespace-nowrap ${
                          kfwProgram === prog.id
                            ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.16] text-[#f3c1ae]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                        }`}
                      >
                        {prog.shortLabel}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-[#efe7dd]/55 leading-snug">
                    <strong className="text-[#efe7dd]/80">{kfwMeta.shortLabel} ({kfwMeta.title}):</strong>{' '}
                    {kfwMeta.hint}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="block">
                      <span className="text-[10px] text-[#efe7dd]/65">KfW-Summe (€)</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatIntegerDE(kfwAmount)}
                        onChange={(e) => {
                          const d = e.target.value.replace(/[^\d]/g, '');
                          updateRvb('rvbKfwAmount', d === '' ? 0 : Number(d));
                        }}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-[#efe7dd]/65">KfW-Zins (% p. a.)</span>
                      <input
                        type="number"
                        min={0}
                        max={8}
                        step={0.1}
                        value={kfwRate}
                        onChange={(e) =>
                          updateRvb('rvbKfwRate', clamp(Number(e.target.value) || 0, 0, 8))
                        }
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Weitere Kauf- & Laufkosten (Sanierung, Grundsteuer, WEG) */}
            <div className="rounded-xl border border-white/[0.07] bg-[#0b0a0a]/60 p-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowExtraCostsPanel((v) => !v)}
                aria-expanded={showExtraCostsPanel}
                className="flex w-full min-h-[34px] items-center justify-between gap-2 text-left text-[11px] font-medium text-[#efe7dd]/80 hover:text-[#f3c1ae] transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#e0937a] transition-transform ${
                      showExtraCostsPanel ? 'rotate-180' : ''
                    }`}
                  />
                  <span>Weitere Kauf- &amp; Laufkosten (Sanierung, Grundsteuer, WEG)</span>
                </span>
                {(renovationBudget > 0 || propertyTaxMonthly > 0 || wegAdminMonthly > 0) && (
                  <span className="text-[10px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                    aktiv
                  </span>
                )}
              </button>

              {showExtraCostsPanel && (
                <div className="space-y-2.5 border-t border-white/[0.06] pt-2.5 text-xs">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                      <span>Sanierungs- / Renovierungsbudget (€)</span>
                      <InfoTooltip
                        title="Sanierungsbudget"
                        text="Besonders bei Energieklasse F–H (Heizung, Dach, Fenster, Dämmung) vorab zum Kapitalbedarf addieren!"
                      />
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatIntegerDE(renovationBudget)}
                        onChange={(e) => {
                          const d = e.target.value.replace(/[^\d]/g, '');
                          updateRvb('rvbRenovationBudget', d === '' ? 0 : Number(d));
                        }}
                        className="min-h-[40px] w-28 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                      {[0, 25000, 60000].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => updateRvb('rvbRenovationBudget', v)}
                          className={`min-h-[40px] rounded-lg border px-2.5 text-[10.5px] font-medium tabular-nums cursor-pointer ${
                            renovationBudget === v
                              ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#f3c1ae]'
                              : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          {formatIntegerDE(v)} €
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#efe7dd]/65">
                        <span>Grundsteuer (€/Mt.)</span>
                        <InfoTooltip
                          title="Grundsteuer (ab 2025 reformiert)"
                          text="Ab 2025 gilt die Grundsteuer-Reform — trage den monatlichen Anteil deines eigenen Bescheids ein (oft ca. 20–50 €/Mt.)."
                        />
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step={5}
                        value={propertyTaxMonthly}
                        onChange={(e) =>
                          updateRvb('rvbPropertyTaxMonthly', Math.max(0, Number(e.target.value) || 0))
                        }
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="flex items-center justify-between gap-1 text-[10px] text-[#efe7dd]/65">
                        <span className="inline-flex items-center gap-1">
                          <span>WEG-Verwaltung (€/Mt.)</span>
                          <InfoTooltip
                            title="WEG-Verwaltung (nicht umlagefähig)"
                            text="Laut VDIV-Branchenbarometer 2026 für 2026 im Schnitt ca. 31,77 € netto je Einheit/Mt. geplant (kleine WEGs oft höher)."
                          />
                        </span>
                        <button
                          type="button"
                          onClick={() => updateRvb('rvbWegAdminMonthly', 32)}
                          className="text-[9.5px] font-semibold text-[#e0937a] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          ETW ca. 32 €
                        </button>
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step={5}
                        value={wegAdminMonthly}
                        onChange={(e) =>
                          updateRvb('rvbWegAdminMonthly', Math.max(0, Number(e.target.value) || 0))
                        }
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Verkaufskosten Immobilie — streng in KAUFEN! */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] transition ${
                includeTaxes
                  ? 'border-[#e0937a]/35 bg-[#e0937a]/[0.06]'
                  : 'border-white/[0.06] bg-[#0b0a0a]/45 opacity-45'
              }`}
            >
              <span className="inline-flex flex-wrap items-center gap-1.5 text-[#efe7dd]/75">
                <span>Falls Verkauf nach {rvbSim.years} J.: Makler</span>
                {!includeTaxes && (
                  <span className="text-[9.5px] text-[#efe7dd]/60">
                    (aktuell aus – oben aktivieren)
                  </span>
                )}
                <InfoTooltip
                  title="Verkaufskosten Immobilie"
                  text="Für einen fairen Nettovermögens-Vergleich: Ein späterer Immobilienverkauf verursacht oft Maklerkosten; wer dauerhaft dort wohnt, kann 0 % wählen."
                />
              </span>
              <div className="inline-flex gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px]">
                {[0, 3.57].map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={!includeTaxes}
                    title={
                      !includeTaxes
                        ? 'Gesperrt – aktiviere oben „Steuern & Verkaufskosten“, um Verkaufskosten einzurechnen'
                        : undefined
                    }
                    onClick={() => updateRvb('rvbSellingCostPct', val)}
                    className={`min-h-[34px] rounded-md px-2.5 font-medium tabular-nums transition disabled:cursor-not-allowed ${
                      sellingCostPct === val
                        ? 'bg-[#e0937a]/20 text-[#e0937a]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    } ${includeTaxes ? 'cursor-pointer' : ''}`}
                  >
                    {val === 0 ? '0 %' : '3,57 %'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
      <MobileStickyResultBar
        visibleInZoneId="immo-rvb-inputs"
        eyebrow={`Fazit nach ${rvbSim.years} J.`}
        value={
          Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
            ? 'Ausgeglichen'
            : rvbSim.diffEnd > 0
              ? `Kaufen vorn +${formatEuro(Math.abs(rvbSim.diffEnd))}`
              : `Mieten vorn +${formatEuro(Math.abs(rvbSim.diffEnd))}`
        }
        tone={
          Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
            ? 'neutral'
            : rvbSim.diffEnd > 0
              ? 'copper'
              : 'positive'
        }
        actionLabel="Ergebnis →"
        onAction={() => {
          activateMobileZone('immo-rvb-result', { tabKey: 'immobilie' });
          scrollToDashboardTabStart();
        }}
      />
      </MobileZonePanel>

      <MobileZonePanel zoneId="immo-rvb-result" className="space-y-5">
      <div id="immo-rvb-result" className="scroll-mt-24 space-y-5">
        {/* Mobil (< lg): Kompaktes 1 + 2 Layout + einklappbare Versunkene Kosten */}
        <div className="lg:hidden print:hidden space-y-2.5 tabular-nums">
          {/* Hero-Karte: Vorteil nach Horizont */}
          <div
            className={`rounded-2xl border p-4 space-y-1 ${
              Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
                ? 'border-[#d8a47f]/35 bg-[#d8a47f]/[0.07]'
                : rvbSim.diffEnd > 0
                  ? 'border-[#7ab093]/35 bg-[#7ab093]/[0.08]'
                  : 'border-[#e0937a]/35 bg-[#e0937a]/[0.08]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                  Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
                    ? STATUS_HINT.text
                    : rvbSim.diffEnd > 0
                      ? STATUS_POSITIVE.text
                      : 'text-[#e0937a]'
                }`}
              >
                Vorteil nach {rvbSim.years} J.
              </p>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[9.5px] font-bold uppercase whitespace-nowrap ${
                  Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
                    ? STATUS_HINT.pill
                    : rvbSim.diffEnd > 0
                      ? STATUS_POSITIVE.pill
                      : 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a]'
                }`}
              >
                {winnerLabel}
              </span>
            </div>
            <p className="font-serif-elegant text-[30px] leading-tight font-bold text-[#efe7dd]">
              +{formatEuro(Math.abs(rvbSim.diffEnd))}
            </p>
            <p className="text-[11.5px] text-[#efe7dd]/65">
              {rvbSim.breakEvenYear !== null
                ? `Break-even Kaufen: Jahr ${rvbSim.breakEvenYear}`
                : 'Kein Break-even im Zeitraum'}
            </p>
          </div>
          {onOpenAudit && (
            <p className="wb-no-print px-0.5 text-[11px] leading-relaxed text-[#efe7dd]/65">
              Ob Eigenheim oder Mieten + Investieren: Entscheidend sind Finanzierungsreserve, Steuern und langfristige Disziplin.{' '}
              <button
                type="button"
                onClick={onOpenAudit}
                className="inline-flex items-center gap-0.5 font-semibold text-[#e0937a] hover:text-[#f3c1ae] underline underline-offset-2 decoration-[#e0937a]/40 cursor-pointer bg-transparent border-0 p-0 align-baseline"
              >
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="h-3 w-3 shrink-0" />
              </button>
            </p>
          )}

          {/* 2 kompakte Vergleichs-Karten */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-white/[0.09] bg-[#161514] p-3 space-y-0.5 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/65">
                Kaufen
              </p>
              <p className="font-serif-elegant text-[20px] leading-snug font-bold text-[#efe7dd] whitespace-nowrap">
                {formatEuro(rvbSim.last.buyNet)}
              </p>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/55">
                {Math.round(rvbSim.last.buyerSideEtf) <= 0
                  ? 'Immo · 0\u00a0€ Depot'
                  : `Immo ${formatCompactK(rvbSim.last.propNet)} + ${formatCompactK(rvbSim.last.buyerSideEtf)} Depot`}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.09] bg-[#161514] p-3 space-y-0.5 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e0937a]">
                Mieten + Inv.
              </p>
              <p className="font-serif-elegant text-[20px] leading-snug font-bold text-[#e0937a] whitespace-nowrap">
                {formatEuro(rvbSim.last.rentNet)}
              </p>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/55">
                bei {formatPercent(activeEtfReturn, 2, 2)} p. a.
                {includeTaxes ? ` · nach Steuer` : ''}
              </p>
            </div>
          </div>

          {/* Einklappbare Versunkene Kosten */}
          <div className="rounded-xl border border-white/[0.08] bg-[#141312] overflow-hidden">
            <button
              type="button"
              aria-expanded={sunkCostsOpenMobile}
              onClick={() => setSunkCostsOpenMobile((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[11.5px] text-[#efe7dd]/80 cursor-pointer"
            >
              <span className="min-w-0 truncate">
                <strong className="font-semibold text-[#efe7dd]/90">Versunkene Kosten</strong>
                <span className="text-[#efe7dd]/55">
                  {' '}· M. {formatSunkShort(rvbSim.totalRentPaid)} vs. K. {formatSunkShort(buySunkCostsTotal)}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                  sunkCostsOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </button>
            {sunkCostsOpenMobile && (
              <div className="border-t border-white/[0.06] px-3.5 py-3 space-y-2.5 text-[11px]">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[#efe7dd]/55 text-[10.5px]">Mieten (Kaltmiete)</span>
                    <strong className="text-[#efe7dd] text-sm">
                      {formatEuro(rvbSim.totalRentPaid)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#efe7dd]/55 text-[10.5px]">
                      Kaufen (verloren)
                    </span>
                    <strong className={`${STATUS_CAUTION.text} text-sm`}>
                      {formatEuro(buySunkCostsTotal)}
                    </strong>
                  </div>
                </div>
                <p className="text-[10.5px] text-[#efe7dd]/50 leading-snug">
                  {formatEuro(Math.round(rvbSim.closingCostsEuro))} NK
                  {rvbSim.renovationEuro > 0 ? ` + ${formatEuro(Math.round(rvbSim.renovationEuro))} Sanierung` : ''} +{' '}
                  {formatEuro(Math.round(rvbSim.totalInterestPaid))} Zinsen +{' '}
                  {formatEuro(Math.round(rvbSim.totalMaintenancePaid))} Instandh. (inkl. ca. 2\u00a0% Teuerung)
                  {includeTaxes && sellingCostPct > 0
                    ? ` + ${formatEuro(Math.round(rvbSim.sellingCostEndEuro))} Verk.`
                    : ''}
                </p>
                <p className="border-t border-white/[0.06] pt-2 text-[10.5px] text-[#efe7dd]/65 leading-relaxed">
                  Trotz höherer versunkener Kosten kann Mieten vorn liegen, weil nicht gebundenes Eigenkapital und die monatliche Sparrate per Zinseszins im Depot mitwachsen.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Desktop & Print (unverändert) */}
        <div className="hidden lg:block print:block space-y-5">
      {/* Fairer „Versunkene Kosten“-Vergleich (2 parallele Balken relativ zum höheren Wert) */}
      {(() => {
        const sunkMax = Math.max(1, rvbSim.totalRentPaid, buySunkCostsTotal);
        const rentBarPct = clamp((rvbSim.totalRentPaid / sunkMax) * 100, 0, 100);
        const buyBarPct = clamp((buySunkCostsTotal / sunkMax) * 100, 0, 100);
        return (
          <div className={`wb-print-bg-soft ${SURFACE_DATA} px-4 py-3.5 sm:px-5 space-y-3 text-[11px] tabular-nums`}>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/55">
              Versunkene Kosten über {rvbSim.years} Jahre (verlorenes Geld)
            </p>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#efe7dd]/70 text-[11px]">Mieten (Kaltmiete)</span>
                  <strong className="text-[#efe7dd] text-sm whitespace-nowrap">
                    {formatEuro(rvbSim.totalRentPaid)}
                  </strong>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#24201e]">
                  <div
                    className="h-full rounded-full bg-[#e0937a]/85 transition-all duration-300"
                    style={{ width: `${rentBarPct}%` }}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#efe7dd]/70 text-[11px]">
                    Kaufen (NK + Zinsen + Instandh.{includeTaxes && sellingCostPct > 0 ? ' + Verk.' : ''})
                  </span>
                  <strong className={`${STATUS_CAUTION.text} text-sm whitespace-nowrap`}>
                    {formatEuro(buySunkCostsTotal)}
                  </strong>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#24201e]">
                  <div
                    className="h-full rounded-full bg-[#c96a61]/85 transition-all duration-300"
                    style={{ width: `${buyBarPct}%` }}
                  />
                </div>
                <p className="pt-0.5 text-[10px] text-[#efe7dd]/50 leading-snug">
                  {formatEuro(Math.round(rvbSim.closingCostsEuro))} NK
                  {rvbSim.renovationEuro > 0 ? ` + ${formatEuro(Math.round(rvbSim.renovationEuro))} Sanierung` : ''} +{' '}
                  {formatEuro(Math.round(rvbSim.totalInterestPaid))}{' '}
                  Zinsen + {formatEuro(Math.round(rvbSim.totalMaintenancePaid))} Instandh. (inkl. ca. 2{'\u00a0'}% Teuerung)
                  {includeTaxes && sellingCostPct > 0
                    ? ` + ${formatEuro(Math.round(rvbSim.sellingCostEndEuro))} Verk.`
                    : ''}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3 Ergebnis-Kacheln */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
            Vermögen Kaufen
          </p>
          <p className="mt-1 font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink">
            {formatEuro(rvbSim.last.buyNet)}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/60">
            Immo {formatEuro(rvbSim.last.propNet)} + Rest-Depot {formatEuro(rvbSim.last.buyerSideEtf)}
          </p>
        </div>

        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
            Vermögen Mieten + Investieren
          </p>
          <p className="mt-1 font-serif-elegant text-2xl font-bold text-[#e0937a] wb-print-accent">
            {formatEuro(rvbSim.last.rentNet)}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/60">
            bei {formatPercent(activeEtfReturn, 2, 2)} p. a.
            {includeTaxes ? ` · nach ${formatPercent(blendedTaxPct, 2, 2)} Steuer` : ''}
          </p>
        </div>

        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
              Vorteil nach {rvbSim.years} J.
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase whitespace-nowrap ${
                Math.abs(rvbSim.diffEnd) < TIE_THRESHOLD_EURO
                  ? STATUS_HINT.pill
                  : rvbSim.diffEnd > 0
                    ? STATUS_POSITIVE.pill
                    : 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a]'
              }`}
            >
              {winnerLabel}
            </span>
          </div>
          <p className="mt-1 font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink">
            +{formatEuro(Math.abs(rvbSim.diffEnd))}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/60">
            {rvbSim.breakEvenYear !== null
              ? `Break-even Kaufen: Jahr ${rvbSim.breakEvenYear}`
              : 'Kein Break-even im Zeitraum'}
          </p>
        </div>
      </div>
      {onOpenAudit && (
        <p className="wb-no-print text-[11px] leading-relaxed text-[#efe7dd]/60">
          Ob Eigenheim oder Mieten + Investieren: Entscheidend sind Finanzierungsreserve, Steuern und langfristige Disziplin.{' '}
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex items-center gap-0.5 font-semibold text-[#e0937a] hover:text-[#f3c1ae] underline underline-offset-2 decoration-[#e0937a]/40 cursor-pointer bg-transparent border-0 p-0 align-baseline"
          >
            <span>Kostenloses Erstgespräch</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
          </button>
        </p>
      )}
        </div>
      </div>

      {/* Großer Vergleichs-Chart */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#efe7dd]/80">
              Nettovermögen nach Jahren
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                <span className="h-0.5 w-4 bg-[#e0937a]" /> Mieten + Differenz investiert
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/85">
                <span className="h-0.5 w-4 bg-[#e5dcd0]" /> Eigenheim-Nettovermögen
              </span>
              {fixedYears > 0 && fixedYears < rvbSim.years && (
                <span className={`inline-flex items-center gap-1.5 ${STATUS_HINT.text}`}>
                  <span className="h-2.5 w-0.5 bg-[#d8a47f]" /> Zinsbindung endet · J{fixedYears}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowStartTip((v) => !v)}
            className="wb-no-print text-[10.5px] text-[#efe7dd]/55 hover:text-[#e0937a] transition cursor-pointer tabular-nums text-left sm:text-right"
          >
            {buyStartNet < 0
              ? `Kaufen startet bei ${formatSignedStart(buyStartNet)} (Kaufnebenkosten sofort weg), Mieten bei +${formatEuro(renterStartCapital)}`
              : `Startwerte: Kaufen ${formatSignedStart(buyStartNet)} · Mieten +${formatEuro(renterStartCapital)}`}
          </button>
        </div>
        {showStartTip && (
          <p className="text-[11px] text-[#efe7dd]/65 rounded-lg border border-white/[0.08] bg-[#0d0c0c] px-3 py-2">
            Steuern, Notar und Makler ({formatEuro(rvbSim.closingCostsEuro)}) bilden keinen Gegenwert in der Immobilie — deshalb startet das Eigenheim-Nettovermögen um genau diesen Betrag tiefer als beim Mieter.
            {fromDepot && withdrawalInfo.immediateTax > 0 &&
              ` Zusätzlich zahlt der Käufer ${formatEuro(withdrawalInfo.immediateTax)} sofortige Verkaufssteuer beim Depot-Verkauf.`}
          </p>
        )}

        <div className="flex items-stretch gap-2">
          <div className="relative w-14 sm:w-16 shrink-0 h-56 sm:h-64 text-right text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums">
            {rvbSim.ticks.map((t) => {
              const topPct = (1 - (t - rvbSim.minVal) / rvbSim.span) * 100;
              return (
                <span
                  key={t}
                  style={{ top: `${topPct}%` }}
                  className={`absolute right-0 -translate-y-1/2 whitespace-nowrap ${
                    t === 0 ? 'font-semibold text-[#efe7dd]/90' : ''
                  }`}
                >
                  {t === 0 ? '0 €' : formatAxisEuro(t)}
                </span>
              );
            })}
          </div>
          <div
            className="relative flex-1 h-56 sm:h-64 min-w-0"
            onMouseLeave={() => setHoveredYear(null)}
          >
            <svg
              viewBox="0 0 600 210"
              preserveAspectRatio="none"
              className="block h-full w-full"
              role="img"
              aria-label="Mieten plus Investieren gegen Eigenheim-Nettovermögen nach Jahren"
            >
              {rvbSim.ticks.map((t) => {
                const y = (1 - (t - rvbSim.minVal) / rvbSim.span) * 210;
                const isZero = t === 0;
                return (
                  <line
                    key={t}
                    x1={0}
                    x2={600}
                    y1={y}
                    y2={y}
                    stroke={isZero ? 'rgba(239,231,221,0.34)' : 'rgba(255,255,255,0.06)'}
                    strokeWidth={isZero ? 1.2 : 1}
                    strokeDasharray={isZero ? '4 4' : undefined}
                  />
                );
              })}

              <path
                d={rvbSim.pts
                  .map((p, i) => {
                    const x = (p.year / Math.max(1, rvbSim.years)) * 600;
                    const y = (1 - (p.buyNet - rvbSim.minVal) / rvbSim.span) * 210;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#e5dcd0"
                strokeWidth={2.2}
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={rvbSim.pts
                  .map((p, i) => {
                    const x = (p.year / Math.max(1, rvbSim.years)) * 600;
                    const y = (1 - (p.rentNet - rvbSim.minVal) / rvbSim.span) * 210;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#e0937a"
                strokeWidth={2.7}
                vectorEffect="non-scaling-stroke"
              />

              {rvbSim.pts.map((p) => {
                const slot = 600 / Math.max(1, rvbSim.pts.length - 1);
                const cx = (p.year / Math.max(1, rvbSim.years)) * 600;
                return (
                  <rect
                    key={p.year}
                    x={cx - slot / 2}
                    y={0}
                    width={slot}
                    height={210}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredYear(p.year)}
                    onClick={() => setHoveredYear(p.year)}
                  />
                );
              })}
            </svg>

            {fixedYears > 0 && fixedYears < rvbSim.years && (() => {
              const fixedPct = (fixedYears / rvbSim.years) * 100;
              const labelAlignClass =
                fixedPct < 14
                  ? 'left-0.5'
                  : fixedPct > 82
                    ? 'right-0.5'
                    : 'left-1/2 -translate-x-1/2';
              return (
                <div
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#d8a47f]/65"
                  style={{ left: `${fixedPct}%` }}
                >
                  <span
                    className={`absolute top-1 ${labelAlignClass} rounded border border-[#d8a47f]/25 bg-[#121010]/85 px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-[#d8a47f] whitespace-nowrap tabular-nums`}
                  >
                    Zinsb. J{fixedYears}
                  </span>
                </div>
              );
            })()}

            {hoveredYear !== null && (
              <div
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/55"
                style={{ left: `${(hoveredYear / Math.max(1, rvbSim.years)) * 100}%` }}
              />
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pl-16 sm:pl-[72px] text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums whitespace-nowrap">
          <span>
            {baseYear}
            <span className="hidden sm:inline"> (Start)</span>
          </span>
          <span>
            {baseYear + Math.round(rvbSim.years / 2)} (J{Math.round(rvbSim.years / 2)})
          </span>
          <span>
            {baseYear + rvbSim.years} (J{rvbSim.years})
          </span>
        </div>
        <p className="hidden lg:block print:block text-center text-[10px] uppercase tracking-[0.18em] text-[#efe7dd]/40 -mt-1">
          Jahre
        </p>
        <div className="lg:hidden print:hidden flex items-center justify-between gap-2 -mt-0.5 px-0.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/50">
            Ausgewähltes Jahr
          </span>
          <span className="text-[10px] text-[#efe7dd]/45">
            In Kurve tippen
          </span>
        </div>

        {/* Hover-Detailzeile */}
        <div className="wb-print-bg-soft min-h-[54px] grid grid-cols-2 lg:grid-cols-5 print:grid-cols-5 gap-2 items-center rounded-lg border border-white/[0.08] bg-[#0b0a0a] px-3.5 py-2.5 text-[11px] tabular-nums">
          <div>
            <span className="block text-[9.5px] uppercase text-[#efe7dd]/45">Jahr</span>
            <strong className="text-[#efe7dd]">
              {baseYear + activePt.year} (J{activePt.year})
            </strong>
          </div>
          <div>
            <span className="block text-[9.5px] uppercase text-[#efe7dd]/45">Kaufen</span>
            <strong className="text-[#efe7dd]">{formatEuro(activePt.buyNet)}</strong>
          </div>
          <div>
            <span className="block text-[9.5px] uppercase text-[#efe7dd]/45">Restschuld</span>
            <strong className="text-[#efe7dd]/80">{formatEuro(activePt.debt)}</strong>
          </div>
          <div>
            <span className="block text-[9.5px] uppercase text-[#e0937a]">Mieten + Inv.</span>
            <strong className="text-[#e0937a]">{formatEuro(activePt.rentNet)}</strong>
          </div>
          <div className="col-span-2 lg:col-span-1 print:col-span-1 border-t border-white/[0.07] lg:border-t-0 print:border-t-0 pt-2.5 lg:pt-0 print:pt-0 flex lg:block print:block items-center justify-between gap-2">
            <span className="block text-[9.5px] uppercase text-[#efe7dd]/45">Vorsprung</span>
            <strong
              className={
                Math.abs(activeDiff) < 100
                  ? 'text-[#efe7dd]'
                  : activeDiff > 0
                    ? STATUS_POSITIVE.text
                    : 'text-[#e0937a]'
              }
            >
              {Math.abs(activeDiff) < 100
                ? 'Gleichauf'
                : activeDiff > 0
                  ? `Kaufen +${formatEuro(activeDiff)}`
                  : `Mieten +${formatEuro(Math.abs(activeDiff))}`}
            </strong>
          </div>
        </div>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="immo-rvb-details" className="space-y-5">
      <MobileCollapsibleSection
        id="immo-rvb-details"
        eyebrow="03 · TEST & TILGUNG"
        title="9-Szenarien-Matrix & Jahr-für-Jahr-Tilgungsplan"
        summary={matrixShortSummary}
        defaultOpenMobile={true}
      >
        <div className="space-y-5">
      {/* 3×3-Sensitivitäts-Matrix mit eindeutigen Achsen & ±1 % | ±2 % Schalter */}
      <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0e0c0c] px-2.5 py-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                Wie stabil ist das Ergebnis? (9 Szenarien im Test)
              </p>
              <InfoTooltip
                title="9 Szenarien im Test"
                text="Weil niemand Zinsen, Immobilienpreise und Börsenrenditen 25 Jahre voraussehen kann, testen wir hier ±1 % oder ±2 % Abweichung in alle Richtungen."
              />
            </div>
            <p className="text-[11px] text-[#efe7dd]/60">
              So liest du die Tabelle: Links testest du, ob die Immobilie schwächer oder stärker im Wert steigt — oben, ob dein Depot weniger oder mehr Rendite abwirft.
            </p>
          </div>

          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-2.5 w-full lg:w-auto">
            {/* Schrittweite ±1 % | ±2 % */}
            <div className="wb-no-print grid grid-cols-2 lg:inline-flex w-full lg:w-auto rounded-lg border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px] lg:text-[10.5px] tabular-nums">
              {([1, 2] as const).map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => {
                    updateRvb('rvbMatrixStepPct', step);
                    setSelectedMatrixKey('0_0');
                  }}
                  className={`min-h-[44px] lg:min-h-[34px] rounded-md px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                    matrixStep === step
                      ? 'bg-[#e0937a]/20 text-[#e0937a]'
                      : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                  }`}
                >
                  ±{step} %
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1 text-[10px] text-[#efe7dd]/65">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#e0937a]/65" /> Mieten + Inv.
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-[#7ab093]/75" /> Kaufen
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-white/25" /> Knapp
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="text-center text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#e0937a]/85 pl-10 sm:pl-28 pb-1">
            ↔ Depot-Rendite p. a.
          </div>
          <table className="w-full table-fixed sm:table-auto sm:min-w-[340px] border-separate border-spacing-[3px] sm:border-spacing-1.5 text-[10px] sm:text-[11px] tabular-nums">
            <thead>
              <tr>
                <th className="w-[40px] sm:w-32 text-left text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/60 px-0.5 sm:px-2 py-1">
                  <span className="sm:hidden">↕ Immo</span>
                  <span className="hidden sm:inline whitespace-nowrap">↕ Immo-Wert / J.</span>
                </th>
                {[-matrixStep, 0, matrixStep].map((de) => (
                  <th
                    key={de}
                    className={`text-center text-[9.5px] sm:text-[10px] font-semibold px-1 sm:px-2 py-1 ${
                      de === 0 ? 'text-[#f3c1ae]' : 'text-[#efe7dd]/75'
                    }`}
                  >
                    <span className="sm:hidden block leading-tight">
                      {de === 0 ? 'Basis' : de > 0 ? `+${de}\u00a0%` : `−${Math.abs(de)}\u00a0%`}
                      <span className="block font-normal opacity-80">
                        {formatPercent(Math.max(0, activeEtfReturn + de), 1, 1)}
                      </span>
                    </span>
                    <span className="hidden sm:inline whitespace-nowrap">
                      {de === 0 ? 'Basis' : de > 0 ? `+${de} %` : `−${Math.abs(de)} %`} ·{' '}
                      {formatPercent(Math.max(0, activeEtfReturn + de), 2, 2)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, ri) => {
                const da = [-matrixStep, 0, matrixStep][ri];
                return (
                  <tr key={da}>
                    <td
                      className={`text-[9.5px] sm:text-[10px] font-semibold px-1 sm:px-2 py-1.5 sm:py-2 ${
                        da === 0 ? 'text-[#f3c1ae]' : 'text-[#efe7dd]/75'
                      }`}
                    >
                      <span className="sm:hidden block leading-tight">
                        {da === 0 ? 'Basis' : da > 0 ? `+${da}\u00a0%` : `−${Math.abs(da)}\u00a0%`}
                        <span className="block font-normal opacity-80">
                          {formatPercent(rentVsBuy.appreciationPct + da, 1, 1)}
                        </span>
                      </span>
                      <span className="hidden sm:inline whitespace-nowrap">
                        {da === 0 ? 'Basis' : da > 0 ? `+${da} %` : `−${Math.abs(da)} %`} ·{' '}
                        {formatPercent(rentVsBuy.appreciationPct + da, 1, 1)}
                      </span>
                    </td>
                    {row.map((cell) => {
                      const isCenter = cell.da === 0 && cell.de === 0;
                      const isSelected = cell.key === selectedCell.key;
                      const isTie = Math.abs(cell.diffEnd) < TIE_THRESHOLD_EURO;
                      const isEven = Math.abs(Math.round(cell.diffEnd)) === 0;
                      const isBuy = cell.diffEnd > 0;
                      const label = isTie
                        ? isEven
                          ? 'Gleichauf'
                          : isBuy
                            ? 'Knapp · Kaufen'
                            : 'Knapp · Mieten'
                        : isBuy
                          ? 'Kaufen vorn'
                          : 'Mieten vorn';
                      const mobileLabel = isTie ? (
                        isEven ? (
                          'Gleichauf'
                        ) : (
                          <>
                            Knapp ·{' '}<wbr />
                            {isBuy ? 'Kaufen' : 'Mieten'}
                          </>
                        )
                      ) : isBuy ? (
                        'Kaufen'
                      ) : (
                        'Mieten'
                      );
                      return (
                        <td key={cell.de} className="p-0">
                          <button
                            type="button"
                            onClick={() => setSelectedMatrixKey(cell.key)}
                            className={`relative flex min-h-[68px] w-full flex-col items-center justify-center rounded-lg border px-1 sm:px-2 py-2 text-center transition cursor-pointer ${
                              isCenter ? 'pt-4' : ''
                            } ${
                              isTie
                                ? 'border-white/15 bg-white/[0.05] text-[#efe7dd]/80'
                                : isBuy
                                  ? 'border-[#7ab093]/35 bg-[#7ab093]/[0.12] text-[#b4d9c4]'
                                  : 'border-[#e0937a]/35 bg-[#e0937a]/[0.10] text-[#f3c1ae]'
                            } ${
                              isSelected
                                ? 'ring-2 ring-[#e0937a] border-[#e0937a]/70'
                                : 'hover:border-[#e0937a]/55'
                            }`}
                          >
                            {isCenter && (
                              <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[7.5px] sm:text-[8px] font-bold uppercase leading-none tracking-wider text-[#e0937a] whitespace-nowrap">
                                <span className="lg:hidden print:hidden">Basis</span>
                                <span className="hidden lg:inline print:inline whitespace-nowrap">Aktuelle Wahl</span>
                              </span>
                            )}
                            <span className="text-[8.5px] sm:text-[10px] font-medium opacity-90 leading-[1.1] sm:leading-tight sm:whitespace-nowrap">
                              <span className="sm:hidden">{mobileLabel}</span>
                              <span className="hidden sm:inline whitespace-nowrap">{label}</span>
                            </span>
                            <span className="text-[11px] sm:text-[11.5px] leading-tight font-bold whitespace-nowrap">
                              <span className="sm:hidden">
                                {isEven ? '0\u00a0€' : formatMatrixCompact(cell.diffEnd)}
                              </span>
                              <span className="hidden sm:inline">
                                {isEven ? '0\u00a0€' : formatTsdEuro(cell.diffEnd)}
                              </span>
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Auswertung der geklickten Zelle + Gesamt-Fazit */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0b0a0a]/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#efe7dd]/80 space-y-1">
          <p className="tabular-nums">
            Wenn die Immobilie{' '}
            <strong className="text-[#efe7dd]">
              {selectedCell.appPct >= 0 ? '+' : ''}
              {formatPercent(selectedCell.appPct, 1, 1)} p. a.
            </strong>{' '}
            im Wert steigt und dein Depot{' '}
            <strong className="text-[#efe7dd]">
              {formatPercent(selectedCell.etfPct, 2, 2)} p. a.
            </strong>{' '}
            bringt, liegt{' '}
            <strong
              className={selectedCell.diffEnd > 0 ? STATUS_POSITIVE.text : 'text-[#f3c1ae]'}
            >
              {selectedCell.diffEnd > 0 ? 'Kaufen' : 'Mieten + Investieren'}
            </strong>{' '}
            nach {rvbSim.years} Jahren ca.{' '}
            <strong className="text-[#efe7dd]">
              {formatEuro(Math.abs(selectedCell.diffEnd))}
            </strong>{' '}
            vorn
            {Math.abs(selectedCell.diffEnd) < TIE_THRESHOLD_EURO ? ' (knappes Ergebnis)' : ''}
            {selectedCell.key !== '0_0'
              ? matrixShift === 0
                ? ' (Basis-Szenario).'
                : matrixShift > 0
                  ? ` (+${formatEuro(matrixShift)} weiter zugunsten Mieten vs. Basis).`
                  : ` (+${formatEuro(Math.abs(matrixShift))} weiter zugunsten Kaufen vs. Basis).`
              : ' (Basis-Szenario).'}
          </p>
          <p className="text-[10.5px] font-semibold text-[#e0937a]">
            Ergebnis: {stabilitySummary}
          </p>
        </div>
      </div>

      {/* Aufklappbarer Tilgungsplan (Jahr für Jahr) + CSV-Export */}
      <AmortizationScheduleCard
        rows={rvbSim.scheduleRows}
        horizonYears={rvbSim.years}
        initialLoan={rvbSim.initialLoan}
        totalInterestPaid={rvbSim.totalInterestPaid}
        fixedYears={fixedYears}
        loanType={loanType}
        ownerName={ownerName}
      />
        </div>
      </MobileCollapsibleSection>

      {/* Brücke zurück zum Lebensplan */}
      <div className="wb-no-print flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="wb-print-muted text-[11px] leading-relaxed text-[#efe7dd]/55 max-w-2xl">
          Reine Finanzbildung (Modellrechnung, Stand 12/2026) — ein Eigenheim ist auch eine bewusste Lebens- &amp; Sicherheitsentscheidung, die Zahlen nicht allein abbilden. Förderprogramme (z. B. KfW), individuelle Bonität und Steuern bitte separat prüfen.
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleBridgeClick}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-[#e0937a]/50 bg-[#e0937a]/[0.12] px-4 text-xs font-semibold text-[#f3c1ae] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
          >
            {eventAddedToast ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>In Lebensplan übernommen</span>
              </>
            ) : (
              <>
                <span>Als Immobilien-Ereignis übernehmen</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>

          {eventAddedToast && onOpenLebensplanTab && (
            <button
              type="button"
              onClick={onOpenLebensplanTab}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-[#1a1a1a] px-3.5 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a]/55 hover:text-[#f3c1ae] transition cursor-pointer whitespace-nowrap"
            >
              <span>Im Lebensplan ansehen</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
      </MobileZonePanel>
    </div>
  );
};
