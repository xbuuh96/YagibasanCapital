import React, { useState, useMemo, useCallback } from 'react';
import {
  Layers,
  Info,
  ArrowRight,
  ChevronDown,
  RefreshCw,
  Check,
  ArrowLeftRight,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import type { PortfolioState } from './portfolio/types';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { SyncBadge } from './SyncBadge';
import { QuietSelect } from './QuietSelect';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  VorabpauschaleCard,
  computeVorabpauschale,
  BMF_BASISZINS_2026,
} from './VorabpauschaleCard';
import type {
  VorabpauschaleState,
  VpAllowanceTotal,
} from './VorabpauschaleCard';
import {
  TaxRulesAndPotsCard,
  DEFAULT_FSA_ITEMS,
  getDefaultCryptoPurchaseDate,
} from './TaxRulesAndPotsCard';
import type { TaxRulesExtraState } from './TaxRulesAndPotsCard';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_TOOL,
  SURFACE_LEDGER,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import {
  MobileCollapsibleCheckCard,
  MobileCollapsibleSection,
  MobileStickyResultBar,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  OptimisticReturnHint,
  getCheckStatusMeta,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const STEUERN_MOBILE_ZONES = [
  { id: 'steuern-zone-01', num: '01', label: 'FIFO & Splitting' },
  { id: 'steuern-zone-02', num: '02', label: 'Vorabpauschale' },
  { id: 'steuern-zone-03', num: '03', label: 'Freibetrag & Töpfe' },
] as const;
import {
  LotFifoCalculator,
  DEFAULT_STOCK_LOTS,
  sanitizeFifoLots,
} from './LotFifoCalculator';
import type {
  FifoViewMode,
  FifoLotAssetType,
  FifoLotItem,
  TrackerFifoPositionBridge,
} from './LotFifoCalculator';
import { PortfolioMixFifoPanel } from './PortfolioMixFifoPanel';
import type { FifoMixMode, FifoMixOrder } from './PortfolioMixFifoPanel';

export type {
  FifoViewMode,
  FifoLotAssetType,
  FifoLotItem,
  FifoMixMode,
  FifoMixOrder,
};
export { DEFAULT_STOCK_LOTS, sanitizeFifoLots };

export type TaxFifoMode = 'gross' | 'net';
export type TaxFifoSplitYears = 0 | 3 | 5 | 7 | 10;
export type TaxFifoStrategy = 'multiEtf' | 'transfer';
export type TaxKiStPct = 0 | 8 | 9;
export type TaxTfsPct = 0 | 15 | 30;

export interface TaxConfig {
  fifoMonthly: number;
  fifoYears: number;
  fifoReturnPct: number;
  fifoWithdrawal: number;
  splitYears: TaxFifoSplitYears;
  abgeltungPct: number;
  teilfreistellungPct: number;
  vorabDepotValue: number;
  pauschbetrag: number;
  usedPauschbetrag: number;
  basiszinsPct: number;
  kirchensteuerPct: TaxKiStPct;
}

export interface TaxFifoExtraState {
  taxFifoMode: TaxFifoMode;
  taxFifoSplitYears: TaxFifoSplitYears;
  taxFifoRemainingYears: number;
  taxFifoApplyAllowance: boolean;
  taxFifoAllowanceUsed: number;
  taxFifoUseFundament: boolean;
  taxFifoIncludeStartCapital: boolean;
  taxFifoKiStPct: TaxKiStPct;
  taxFifoStrategy: TaxFifoStrategy;
  fifoViewMode?: FifoViewMode;
  fifoLotAssetType?: FifoLotAssetType;
  fifoLots?: FifoLotItem[];
  fifoCurrentPrice?: number;
  fifoSellQty?: number;
  fifoTransferOldestQty?: number;
  fifoCryptoTaxRatePct?: number;
  fifoMixMode?: FifoMixMode;
  fifoMixEtfPct?: number;
  fifoMixStockPct?: number;
  fifoMixCryptoPct?: number;
  fifoMixCryptoTaxFree?: boolean;
  fifoMixOrder?: FifoMixOrder;
  fifoMixIncludeCryptoInSale?: boolean;
}

export interface SteuernFifoTabProps {
  config: TaxConfig;
  onChangeConfig: (next: TaxConfig) => void;
  fifoState?: TaxFifoExtraState;
  onPatchFifoState?: (patch: Partial<TaxFifoExtraState>) => void;
  vpState?: VorabpauschaleState;
  onPatchVpState?: (patch: Partial<VorabpauschaleState>) => void;
  rulesState?: TaxRulesExtraState;
  onPatchRulesState?: (patch: Partial<TaxRulesExtraState>) => void;
  fundamentMonthlySavings?: number;
  fundamentEtfAllocPct?: number;
  fundamentHorizonYears?: number;
  fundamentEtfReturnPct?: number;
  fundamentEtfStartCapital?: number;
  fundamentCashInterestEuro?: number;
  fundamentStocksEuro?: number;
  fundamentCryptoEuro?: number;
  fundamentFreeTaxChecked?: boolean;
  onNavigateTab?: (tab: DashboardTabId) => void;
  onJumpToRegeln?: () => void;
  isUnlocked?: boolean;
  LockedOverlay?: React.ComponentType<{
    isUnlocked: boolean;
    title: string;
    description: string;
    onOpenAudit: () => void;
    onOpenCodeModal: () => void;
    children: React.ReactNode;
    className?: string;
  }>;
  onOpenAudit?: () => void;
  onOpenCodeModal?: () => void;
  trackerTaxBridge?: {
    accEtfValueEuro: number;
    distEtfValueEuro: number;
    expectedDistAnnualEuro: number;
  } | null;
  trackerFifoPositions?: readonly TrackerFifoPositionBridge[];
  portfolioState?: PortfolioState;
  section23InputMode?: 'manual' | 'depot';
  onChangeSection23InputMode?: (next: 'manual' | 'depot') => void;
  section23TaxYear?: number;
  onChangeSection23TaxYear?: (next: number) => void;
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(value) ? value : 0)
  );

const formatEuro = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (rounded < 0) {
    return `\u2212${formatIntDE(Math.abs(rounded))}\u00a0€`;
  }
  return `${formatIntDE(rounded)}\u00a0€`;
};

const formatAxisEuro = (value: number): string => {
  if (value <= 0) return '0 €';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)} Mio. €`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: k % 1 === 0 ? 0 : 1,
    }).format(k)}k\u00a0€`;
  }
  return `${Math.round(value)} €`;
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string => {
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  return `${value < 0 ? '\u2212' : ''}${absFormatted}\u00a0%`;
};

const getNiceYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  if (rawMax <= 0) return { max: 10000, ticks: [0, 5000, 10000] };
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;

  const step = niceNorm * mag;
  const count = Math.max(2, Math.ceil(rawMax / step));
  const niceMax = step * count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i += 1) ticks.push(step * i);
  return { max: niceMax, ticks };
};

/** Exakter kombinierter Abgeltungsteuersatz inkl. 5,5 % Soli und Kirchensteuer-Sonderausgabenabzug (§ 32d Abs. 1 EStG) */
export const calcCombinedAbgeltungRate = (kistPct: number): number => {
  const k = clamp(kistPct, 0, 9) / 100;
  const kapEst = 0.25 / (1 + 0.25 * k);
  return kapEst * (1 + 0.055 + k);
};

const SPLIT_OPTIONS: readonly { val: TaxFifoSplitYears; label: string }[] = [
  { val: 0, label: 'Kein Split / 1 ETF' },
  { val: 10, label: 'Alle 10 Jahre' },
  { val: 7, label: 'Alle 7 Jahre' },
  { val: 5, label: 'Alle 5 Jahre' },
  { val: 3, label: 'Alle 3 Jahre' },
];

const WITHDRAWAL_QUICK_PILLS: readonly number[] = [25_000, 50_000, 100_000];

const KIST_OPTIONS: readonly { val: TaxKiStPct; label: string }[] = [
  { val: 0, label: '0 %' },
  { val: 8, label: '8 % (BY/BW)' },
  { val: 9, label: '9 %' },
];

const TFS_OPTIONS: readonly { val: TaxTfsPct; label: string; shortLabel: string }[] = [
  { val: 30, label: '30 % Aktien-ETF', shortLabel: 'Aktien-ETF' },
  { val: 15, label: '15 % Misch-ETF', shortLabel: 'Misch-ETF' },
  { val: 0, label: '0 % Einzelaktie/Anleihe', shortLabel: 'ohne Teilfr.' },
];

interface FormattedEuroInputProps {
  id?: string;
  ariaLabel: string;
  value: number;
  min?: number;
  max?: number;
  accent?: boolean;
  onChange: (next: number) => void;
}

const FormattedEuroInput: React.FC<FormattedEuroInputProps> = ({
  id,
  ariaLabel,
  value,
  min = 0,
  max = 10_000_000,
  accent = false,
  onChange,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = isFocused ? draft : formatIntDE(value);

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={displayValue}
        onFocus={() => {
          setIsFocused(true);
          setDraft(formatIntDE(value));
        }}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          if (digits === '') {
            setDraft('');
            onChange(0);
            return;
          }
          const parsed = clamp(Number(digits) || 0, 0, max);
          setDraft(formatIntDE(parsed));
          onChange(parsed);
        }}
        onBlur={() => {
          setIsFocused(false);
          const clamped = clamp(Math.round(value), min, max);
          if (clamped !== value) onChange(clamped);
        }}
        className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-sm tabular-nums outline-none transition focus:border-[#e0937a] ${
          accent ? 'font-semibold text-[#e0937a]' : 'text-[#efe7dd]'
        }`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#efe7dd]/45"
      >
        €
      </span>
    </div>
  );
};

interface FifoTranche {
  yearNum: number; // 0 = optionaler Altbestand, 1..years = Sparplan-Jahre
  label: string;
  shortLabel: string;
  cost: number;
  gain: number;
  value: number;
  gainRatio: number;
  bucketIdx: number;
}

interface SaleSimResult {
  gross: number;
  realizedGain: number;
  gainAfterTfs: number;
  allowanceUsed: number;
  taxableGain: number;
  tax: number;
  net: number;
  soldByYear: Map<number, number>;
}

const simulateOrderedSale = (
  orderedTranches: readonly FifoTranche[],
  grossToSell: number,
  tfsFactor: number,
  combinedBaseRate: number,
  freeAllowanceToApply: number
): SaleSimResult => {
  const maxGross = orderedTranches.reduce((s, t) => s + t.value, 0);
  const gross = clamp(grossToSell, 0, Math.max(0, maxGross));
  let rem = gross;
  let realizedGain = 0;
  const soldByYear = new Map<number, number>();

  for (const t of orderedTranches) {
    if (rem <= 1e-6) break;
    const take = Math.min(t.value, rem);
    if (take > 0) {
      realizedGain += take * t.gainRatio;
      soldByYear.set(t.yearNum, (soldByYear.get(t.yearNum) ?? 0) + take);
      rem -= take;
    }
  }

  const gainAfterTfs = realizedGain * tfsFactor;
  const allowanceUsed = Math.min(gainAfterTfs, Math.max(0, freeAllowanceToApply));
  const taxableGain = Math.max(0, gainAfterTfs - allowanceUsed);
  const tax = taxableGain * combinedBaseRate;
  const net = Math.max(0, gross - tax);

  return {
    gross,
    realizedGain,
    gainAfterTfs,
    allowanceUsed,
    taxableGain,
    tax,
    net,
    soldByYear,
  };
};

const solveGrossForTargetNet = (
  orderedTranches: readonly FifoTranche[],
  targetNet: number,
  tfsFactor: number,
  combinedBaseRate: number,
  freeAllowanceToApply: number
): { result: SaleSimResult; cappedAtDepotMax: boolean } => {
  const maxGross = orderedTranches.reduce((s, t) => s + t.value, 0);
  if (targetNet <= 0 || maxGross <= 0) {
    return {
      result: simulateOrderedSale(orderedTranches, 0, tfsFactor, combinedBaseRate, freeAllowanceToApply),
      cappedAtDepotMax: false,
    };
  }
  const fullDepotSale = simulateOrderedSale(
    orderedTranches,
    maxGross,
    tfsFactor,
    combinedBaseRate,
    freeAllowanceToApply
  );
  if (targetNet >= fullDepotSale.net - 1e-4) {
    return { result: fullDepotSale, cappedAtDepotMax: targetNet > fullDepotSale.net + 0.5 };
  }

  let lo = targetNet;
  let hi = maxGross;
  for (let iter = 0; iter < 72; iter += 1) {
    const mid = (lo + hi) / 2;
    const sim = simulateOrderedSale(
      orderedTranches,
      mid,
      tfsFactor,
      combinedBaseRate,
      freeAllowanceToApply
    );
    if (sim.net >= targetNet) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return {
    result: simulateOrderedSale(orderedTranches, hi, tfsFactor, combinedBaseRate, freeAllowanceToApply),
    cappedAtDepotMax: false,
  };
};

type CheckStatus = 'positive' | 'hint' | 'caution';

interface TaxCheckItem {
  id: string;
  title: string;
  valueText: string;
  status: CheckStatus;
  detail: string;
}

const getStatusTokens = (status: CheckStatus) => {
  if (status === 'positive') return STATUS_POSITIVE;
  if (status === 'caution') return STATUS_CAUTION;
  return STATUS_HINT;
};

export const SteuernFifoTab: React.FC<SteuernFifoTabProps> = ({
  config,
  onChangeConfig,
  fifoState,
  onPatchFifoState,
  vpState,
  onPatchVpState,
  rulesState,
  onPatchRulesState,
  fundamentMonthlySavings = 500,
  fundamentEtfAllocPct = 50,
  fundamentHorizonYears = 26,
  fundamentEtfReturnPct = 7.0,
  fundamentEtfStartCapital = 15_000,
  fundamentCashInterestEuro = 45,
  fundamentStocksEuro = 4_500,
  fundamentCryptoEuro = 3_000,
  fundamentFreeTaxChecked = false,
  onNavigateTab,
  isUnlocked = true,
  LockedOverlay,
  onOpenAudit,
  onOpenCodeModal,
  trackerTaxBridge = null,
  trackerFifoPositions = [],
  portfolioState,
  section23InputMode = 'manual',
  onChangeSection23InputMode,
  section23TaxYear,
  onChangeSection23TaxYear,
}) => {
  const [openCheckId, setOpenCheckId] = useState<string | null>(null);
  const [hoveredYearNum, setHoveredYearNum] = useState<number | null>(null);
  const [pinnedYearNum, setPinnedYearNum] = useState<number | null>(null);
  const [taxDetailsOpenMobile, setTaxDetailsOpenMobile] = useState(false);
  const [vpHintOpenMobile, setVpHintOpenMobile] = useState(false);
  const [lotTaxStundungRounded, setLotTaxStundungRounded] = useState(0);

  const handleLotSummaryChange = useCallback(
    (summary: { taxStundungRounded: number }) => {
      setLotTaxStundungRounded((prev) =>
        prev === summary.taxStundungRounded ? prev : summary.taxStundungRounded
      );
    },
    []
  );

  const activeMode: TaxFifoMode = fifoState?.taxFifoMode ?? 'gross';
  const activeSplitYears: TaxFifoSplitYears =
    fifoState?.taxFifoSplitYears ?? config.splitYears ?? 10;
  const activeRemainingYears = clamp(
    Math.round(fifoState?.taxFifoRemainingYears ?? 15),
    5,
    30
  );
  const activeApplyAllowance = Boolean(fifoState?.taxFifoApplyAllowance ?? false);
  const activeIncludeStartCap = Boolean(fifoState?.taxFifoIncludeStartCapital ?? false);
  const activeKiStPct: TaxKiStPct =
    fifoState?.taxFifoKiStPct ?? config.kirchensteuerPct ?? 0;
  const activeStrategy: TaxFifoStrategy = fifoState?.taxFifoStrategy ?? 'multiEtf';
  const activeViewMode: FifoViewMode =
    fifoState?.fifoViewMode === 'lots' ? 'lots' : 'sparplan';
  const activeLotAssetType: FifoLotAssetType =
    fifoState?.fifoLotAssetType === 'etf' || fifoState?.fifoLotAssetType === 'crypto'
      ? fifoState.fifoLotAssetType
      : 'stock';
  const activeLots: FifoLotItem[] = useMemo(
    () => sanitizeFifoLots(fifoState?.fifoLots ?? DEFAULT_STOCK_LOTS),
    [fifoState?.fifoLots]
  );
  const activeLotCurrentPrice =
    typeof fifoState?.fifoCurrentPrice === 'number' &&
    Number.isFinite(fifoState.fifoCurrentPrice)
      ? fifoState.fifoCurrentPrice
      : 260;
  const activeLotSellQty =
    typeof fifoState?.fifoSellQty === 'number' &&
    Number.isFinite(fifoState.fifoSellQty)
      ? fifoState.fifoSellQty
      : 22;
  const activeLotTransferQty =
    typeof fifoState?.fifoTransferOldestQty === 'number' &&
    Number.isFinite(fifoState.fifoTransferOldestQty)
      ? fifoState.fifoTransferOldestQty
      : 0;
  const activeCryptoTaxRatePct =
    typeof fifoState?.fifoCryptoTaxRatePct === 'number' &&
    Number.isFinite(fifoState.fifoCryptoTaxRatePct)
      ? fifoState.fifoCryptoTaxRatePct
      : 35;
  const activeMixMode: FifoMixMode =
    fifoState?.fifoMixMode === 'mix' ? 'mix' : 'single';
  const activeMixEtfPct =
    typeof fifoState?.fifoMixEtfPct === 'number' &&
    Number.isFinite(fifoState.fifoMixEtfPct)
      ? fifoState.fifoMixEtfPct
      : 60;
  const activeMixStockPct =
    typeof fifoState?.fifoMixStockPct === 'number' &&
    Number.isFinite(fifoState.fifoMixStockPct)
      ? fifoState.fifoMixStockPct
      : 30;
  const activeMixCryptoPct =
    typeof fifoState?.fifoMixCryptoPct === 'number' &&
    Number.isFinite(fifoState.fifoMixCryptoPct)
      ? fifoState.fifoMixCryptoPct
      : 10;
  const activeMixCryptoTaxFree =
    typeof fifoState?.fifoMixCryptoTaxFree === 'boolean'
      ? fifoState.fifoMixCryptoTaxFree
      : true;
  const activeMixOrder: FifoMixOrder =
    fifoState?.fifoMixOrder === 'taxOptimal' ? 'taxOptimal' : 'proportional';
  const activeMixIncludeCryptoInSale =
    typeof fifoState?.fifoMixIncludeCryptoInSale === 'boolean'
      ? fifoState.fifoMixIncludeCryptoInSale
      : true;
  const activeTfsPct: TaxTfsPct =
    config.teilfreistellungPct === 0 || config.teilfreistellungPct === 15
      ? (config.teilfreistellungPct as TaxTfsPct)
      : 30;

  const updateConfig = <K extends keyof TaxConfig>(key: K, value: TaxConfig[K]) =>
    onChangeConfig({ ...config, [key]: value });

  const patchFifo = (patch: Partial<TaxFifoExtraState>) => {
    onPatchFifoState?.(patch);
  };

  const handleSetSplitYears = (val: TaxFifoSplitYears) => {
    onChangeConfig({ ...config, splitYears: val });
    patchFifo({ taxFifoSplitYears: val });
  };

  const handleSetKiSt = (val: TaxKiStPct) => {
    const nextAbgeltungPct = Math.round(calcCombinedAbgeltungRate(val) * 100_000) / 1000;
    onChangeConfig({
      ...config,
      kirchensteuerPct: val,
      abgeltungPct: nextAbgeltungPct,
    });
    patchFifo({ taxFifoKiStPct: val });
  };

  const handleSetTfs = (val: TaxTfsPct) => {
    updateConfig('teilfreistellungPct', val);
  };

  const handleApplyFundament = () => {
    const nextMonthly = Math.max(0, Math.round(fundamentMonthlySavings));
    const nextYears = clamp(Math.round(fundamentHorizonYears), 10, 40);
    const nextReturn = clamp(Math.round(fundamentEtfReturnPct * 10) / 10, 0, 999);
    onChangeConfig({
      ...config,
      fifoMonthly: nextMonthly,
      fifoYears: nextYears,
      fifoReturnPct: nextReturn,
    });
    patchFifo({ taxFifoUseFundament: true });
    setPinnedYearNum(null);
  };

  const handleLoadStandardExample = () => {
    onChangeConfig({
      ...config,
      fifoMonthly: 500,
      fifoYears: 25,
      fifoReturnPct: 7.0,
      fifoWithdrawal: 50_000,
      splitYears: 10,
      teilfreistellungPct: 30,
      kirchensteuerPct: 0,
      abgeltungPct: 26.375,
    });
    patchFifo({
      taxFifoMode: 'gross',
      taxFifoSplitYears: 10,
      taxFifoRemainingYears: 15,
      taxFifoApplyAllowance: false,
      taxFifoUseFundament: false,
      taxFifoIncludeStartCapital: false,
      taxFifoKiStPct: 0,
    });
    setPinnedYearNum(null);
  };

  // --- 1. FIFO-Depot-Splitting & Teildepotübertrag Simulation ---
  const fifoSim = useMemo(() => {
    const years = clamp(Math.round(config.fifoYears), 10, 40);
    const annualContrib = Math.max(0, config.fifoMonthly * 12);
    const r = clamp(config.fifoReturnPct, 0, 999) / 100;
    const tfsFactor = 1 - activeTfsPct / 100;
    const combinedBaseRate = calcCombinedAbgeltungRate(activeKiStPct);
    const effTaxRate = combinedBaseRate * tfsFactor;

    const availableAllowance = Math.max(0, config.pauschbetrag - config.usedPauschbetrag);
    const allowanceForSale = activeApplyAllowance ? availableAllowance : 0;

    const tranches: FifoTranche[] = [];

    if (activeIncludeStartCap && fundamentEtfStartCapital > 0) {
      const startCost = Math.max(0, fundamentEtfStartCapital);
      const startVal = Math.min(1e15, startCost * Math.pow(1 + r, years));
      const startGain = Math.max(0, startVal - startCost);
      tranches.push({
        yearNum: 0,
        label: 'Altbestand (Jahr 0)',
        shortLabel: 'J0',
        cost: startCost,
        gain: startGain,
        value: startVal,
        gainRatio: startVal > 0 ? startGain / startVal : 0,
        bucketIdx: 0,
      });
    }

    for (let idx = 0; idx < years; idx += 1) {
      const yearNum = idx + 1;
      const growthYears = years - yearNum + 0.5;
      const value = Math.min(1e15, annualContrib * Math.pow(1 + r, growthYears));
      const gain = Math.max(0, value - annualContrib);
      const gainRatio = value > 0 ? gain / value : 0;
      const bucketIdx =
        activeSplitYears > 0 ? Math.floor(idx / activeSplitYears) : 0;
      tranches.push({
        yearNum,
        label: `Jahr ${yearNum}`,
        shortLabel: `J${yearNum}`,
        cost: annualContrib,
        gain,
        value,
        gainRatio,
        bucketIdx,
      });
    }

    const totalValue = tranches.reduce((s, t) => s + t.value, 0);
    const totalCost = tranches.reduce((s, t) => s + t.cost, 0);
    const requestedAmount = Math.max(0, config.fifoWithdrawal);

    const maxBucket = Math.max(0, ...tranches.map((t) => t.bucketIdx));
    const bucketCount = maxBucket + 1;

    // Verkaufsreihenfolge 1: 1 Depot (FIFO: älteste zuerst)
    const fifoOrder = tranches;

    // Verkaufsreihenfolge 2: Splitting (jüngster Topf zuerst, innerhalb des Topfs FIFO!)
    const splitOrder: FifoTranche[] = [];
    for (let b = maxBucket; b >= 0; b -= 1) {
      for (const t of tranches) {
        if (t.bucketIdx === b) splitOrder.push(t);
      }
    }

    let fifoRes: SaleSimResult;
    let splitRes: SaleSimResult;
    let cappedNetFifo = false;
    let cappedNetSplit = false;

    if (activeMode === 'net') {
      const solvedFifo = solveGrossForTargetNet(
        fifoOrder,
        requestedAmount,
        tfsFactor,
        combinedBaseRate,
        allowanceForSale
      );
      const solvedSplit = solveGrossForTargetNet(
        splitOrder,
        requestedAmount,
        tfsFactor,
        combinedBaseRate,
        allowanceForSale
      );
      fifoRes = solvedFifo.result;
      splitRes = solvedSplit.result;
      cappedNetFifo = solvedFifo.cappedAtDepotMax;
      cappedNetSplit = solvedSplit.cappedAtDepotMax;
    } else {
      const grossClamped = clamp(requestedAmount, 0, Math.max(0, totalValue));
      fifoRes = simulateOrderedSale(
        fifoOrder,
        grossClamped,
        tfsFactor,
        combinedBaseRate,
        allowanceForSale
      );
      splitRes = simulateOrderedSale(
        splitOrder,
        grossClamped,
        tfsFactor,
        combinedBaseRate,
        allowanceForSale
      );
    }

    // Konsistente Rundung ohne 1-€-Widersprüche
    const fifoTaxRounded = Math.round(fifoRes.tax);
    const splitTaxRounded = Math.round(splitRes.tax);

    let fifoGrossRounded: number;
    let fifoNetRounded: number;
    let splitGrossRounded: number;
    let splitNetRounded: number;

    if (activeMode === 'net' && !cappedNetFifo) {
      fifoNetRounded = Math.round(fifoRes.net);
      fifoGrossRounded = fifoNetRounded + fifoTaxRounded;
    } else {
      fifoGrossRounded = Math.round(fifoRes.gross);
      fifoNetRounded = Math.max(0, fifoGrossRounded - fifoTaxRounded);
    }

    if (activeMode === 'net' && !cappedNetSplit) {
      splitNetRounded = Math.round(splitRes.net);
      splitGrossRounded = splitNetRounded + splitTaxRounded;
    } else {
      splitGrossRounded = Math.round(splitRes.gross);
      splitNetRounded = Math.max(0, splitGrossRounded - splitTaxRounded);
    }

    const savedTaxRounded = Math.max(0, fifoTaxRounded - splitTaxRounded);

    // Zinseszins-Wert der Stundung (zinsloses Steuerdarlehen über weitere T Jahre)
    const compoundingGross = Math.round(
      savedTaxRounded * Math.pow(1 + r, activeRemainingYears)
    );
    const compoundingGrowth = Math.max(0, compoundingGross - savedTaxRounded);
    const compoundingTaxOnGrowth = Math.round(compoundingGrowth * effTaxRate);
    const compoundingNetBonus = Math.max(
      0,
      compoundingGross - savedTaxRounded - compoundingTaxOnGrowth
    );

    // Topf-Übersicht (pro Topf: Zeitraum, Wert, Gewinnanteil %, wie viel % verkauft)
    const buckets = Array.from({ length: bucketCount }, (_, bIdx) => {
      const items = tranches.filter((t) => t.bucketIdx === bIdx);
      const firstYear = items.find((it) => it.yearNum >= 1)?.yearNum ?? 1;
      const lastYear = items[items.length - 1]?.yearNum ?? firstYear;
      const hasAlt = items.some((it) => it.yearNum === 0);
      const value = items.reduce((s, it) => s + it.value, 0);
      const cost = items.reduce((s, it) => s + it.cost, 0);
      const gain = Math.max(0, value - cost);
      const gainRatioPct = value > 0 ? (gain / value) * 100 : 0;

      const fifoSoldEuro = items.reduce(
        (s, it) => s + (fifoRes.soldByYear.get(it.yearNum) ?? 0),
        0
      );
      const splitSoldEuro = items.reduce(
        (s, it) => s + (splitRes.soldByYear.get(it.yearNum) ?? 0),
        0
      );
      const fifoSoldPct = value > 0 ? (fifoSoldEuro / value) * 100 : 0;
      const splitSoldPct = value > 0 ? (splitSoldEuro / value) * 100 : 0;

      const rangeLabel = hasAlt
        ? `Jahre 0–${lastYear}`
        : firstYear === lastYear
          ? `Jahr ${firstYear}`
          : `Jahre ${firstYear}–${lastYear}`;

      return {
        bucketIdx: bIdx,
        bucketNum: bIdx + 1,
        trancheCount: items.length,
        firstYear,
        lastYear,
        rangeLabel,
        value,
        cost,
        gain,
        gainRatioPct,
        fifoSoldEuro,
        splitSoldEuro,
        fifoSoldPct,
        splitSoldPct,
      };
    });

    const maxTrancheVal = Math.max(1, ...tranches.map((t) => t.value));
    const yAxis = getNiceYAxis(maxTrancheVal);

    // Sinnvoller Default-Fokus-Balken (z. B. J11 als angebrauchtes Übergangsjahr im Split!)
    const partialSplitTranche =
      activeSplitYears > 0
        ? tranches.find((t) => {
            const sold = splitRes.soldByYear.get(t.yearNum) ?? 0;
            return sold > 0.5 && sold < t.value - 0.5;
          })
        : undefined;
    const firstSplitTranche = tranches.find(
      (t) => (splitRes.soldByYear.get(t.yearNum) ?? 0) > 0.5
    );
    const defaultFocusYearNum =
      partialSplitTranche?.yearNum ?? firstSplitTranche?.yearNum ?? 1;

    return {
      years,
      tranches,
      buckets,
      bucketCount,
      totalValue,
      totalCost,
      combinedBaseRate,
      combinedBaseRatePct: combinedBaseRate * 100,
      effTaxRatePct: effTaxRate * 100,
      availableAllowance,
      fifoRes,
      splitRes,
      fifoGrossRounded,
      fifoTaxRounded,
      fifoNetRounded,
      splitGrossRounded,
      splitTaxRounded,
      splitNetRounded,
      savedTaxRounded,
      fifoRealizedGainPct:
        fifoRes.gross > 0 ? (fifoRes.realizedGain / fifoRes.gross) * 100 : 0,
      splitRealizedGainPct:
        splitRes.gross > 0 ? (splitRes.realizedGain / splitRes.gross) * 100 : 0,
      compoundingGross,
      compoundingTaxOnGrowth,
      compoundingNetBonus,
      maxTrancheVal,
      yAxis,
      defaultFocusYearNum,
      cappedNet: cappedNetFifo || cappedNetSplit,
    };
  }, [
    config.fifoYears,
    config.fifoMonthly,
    config.fifoReturnPct,
    config.fifoWithdrawal,
    config.pauschbetrag,
    config.usedPauschbetrag,
    activeTfsPct,
    activeKiStPct,
    activeSplitYears,
    activeMode,
    activeApplyAllowance,
    activeRemainingYears,
    activeIncludeStartCap,
    fundamentEtfStartCapital,
  ]);

  const fundamentEtfMonthlySavings = Math.round(
    Math.max(0, fundamentMonthlySavings) *
      (clamp(Math.round(fundamentEtfAllocPct), 0, 100) / 100)
  );

  const effectiveVpState: VorabpauschaleState = useMemo(
    () =>
      vpState ?? {
        vpInputMode: 'fundament',
        vpUseFundamentEtf: true,
        vpEtfValue: Math.max(0, Math.round(fundamentEtfStartCapital || 15_000)),
        vpTaxYearPreset: '2026',
        vpBasiszinsPct: BMF_BASISZINS_2026,
        vpAnnualGainPct: 7.0,
        vpDistributionsEuro: 0,
        vpFundType: 'equity',
        vpMonthlySavings: fundamentEtfMonthlySavings,
        vpAllowanceTotal: config.pauschbetrag === 2000 ? 2000 : 1000,
        vpAllowanceUsed: Math.max(0, config.usedPauschbetrag),
      },
    [
      vpState,
      fundamentEtfStartCapital,
      fundamentEtfMonthlySavings,
      config.pauschbetrag,
      config.usedPauschbetrag,
    ]
  );

  const effectiveRulesState: TaxRulesExtraState = useMemo(
    () =>
      rulesState ?? {
        fsaItems: DEFAULT_FSA_ITEMS.map((it) => ({ ...it })),
        guenstIncome: 18_000,
        cryptoPurchaseDate: getDefaultCryptoPurchaseDate(),
        cryptoGainEuro: 850,
        kapChecklist: {},
      },
    [rulesState]
  );

  const handlePatchVp = (patch: Partial<VorabpauschaleState>) => {
    if (onPatchVpState) {
      onPatchVpState(patch);
    }
    const nextConfigPatch: Partial<TaxConfig> = {};
    if (patch.vpAllowanceTotal !== undefined) {
      nextConfigPatch.pauschbetrag = patch.vpAllowanceTotal;
    }
    if (patch.vpAllowanceUsed !== undefined) {
      nextConfigPatch.usedPauschbetrag = patch.vpAllowanceUsed;
      patchFifo({ taxFifoAllowanceUsed: patch.vpAllowanceUsed });
    }
    if (patch.vpEtfValue !== undefined) {
      nextConfigPatch.vorabDepotValue = patch.vpEtfValue;
    }
    if (Object.keys(nextConfigPatch).length > 0) {
      onChangeConfig({ ...config, ...nextConfigPatch });
    }
  };

  const handleChangeAllowanceTotal = (nextTotal: VpAllowanceTotal) => {
    handlePatchVp({ vpAllowanceTotal: nextTotal });
  };

  // --- 2. Live-Vorabpauschale (synchron mit Zone 02 & BMF 2026 = 3,20 %) ---
  const vorabSimCurrent = useMemo(
    () =>
      computeVorabpauschale(
        effectiveVpState,
        fundamentEtfStartCapital,
        activeKiStPct,
        fundamentEtfMonthlySavings,
        fundamentEtfReturnPct,
        portfolioState
      ),
    [
      effectiveVpState,
      fundamentEtfStartCapital,
      activeKiStPct,
      fundamentEtfMonthlySavings,
      fundamentEtfReturnPct,
      portfolioState,
    ]
  );

  const vorabSim2026 = useMemo(
    () =>
      computeVorabpauschale(
        { ...effectiveVpState, vpTaxYearPreset: '2026' },
        fundamentEtfStartCapital,
        activeKiStPct,
        fundamentEtfMonthlySavings,
        fundamentEtfReturnPct,
        portfolioState
      ),
    [
      effectiveVpState,
      fundamentEtfStartCapital,
      activeKiStPct,
      fundamentEtfMonthlySavings,
      fundamentEtfReturnPct,
      portfolioState,
    ]
  );

  const fsaTotalDistributed = useMemo(
    () =>
      effectiveRulesState.fsaItems.reduce(
        (sum, it) => sum + Math.max(0, Math.round(it?.amount || 0)),
        0
      ),
    [effectiveRulesState.fsaItems]
  );

  // --- 3. Die 5 Live-Ampeln im Steuer-Check ---
  const checkItems: readonly TaxCheckItem[] = useMemo(() => {
    // Ampel 1: FIFO-Stundung
    const fifoItem: TaxCheckItem =
      activeSplitYears === 0
        ? {
            id: 'fifo',
            title: 'FIFO-Stundung',
            valueText: 'Kein Split aktiv',
            status: 'hint',
            detail: `Mit nur einem einzigen ETF ohne Teildepotübertrag verkauft die Bank nach FIFO immer deine ältesten, gewinnreichsten Anteile zuerst (${formatEuro(fifoSim.fifoTaxRounded)} Steuerlast). Wähle unten ein Split-Intervall (z. B. Alle 10 Jahre) oder nutze vor dem Verkauf einen Teildepotübertrag.`,
          }
        : fifoSim.savedTaxRounded > 0
          ? {
              id: 'fifo',
              title: 'FIFO-Stundung',
              valueText: `+${formatEuro(fifoSim.savedTaxRounded)} gestundet`,
              status: 'positive',
              detail: `Durch ${fifoSim.bucketCount} getrennte Töpfe (Rhythmus: alle ${activeSplitYears} Jahre) wird zuerst der jüngste Topf mit niedrigerem Gewinnanteil verkauft. Heute bleiben ${formatEuro(fifoSim.savedTaxRounded)} mehr in deinem Depot investiert – über ${activeRemainingYears} weitere Jahre bringt das ca. +${formatEuro(fifoSim.compoundingNetBonus)} echten Zusatz-Gewinn nach späterer Steuer.`,
            }
          : {
              id: 'fifo',
              title: 'FIFO-Stundung',
              valueText: '0 € Differenz',
              status: 'hint',
              detail:
                'Bei einer Teilentnahme von 0 € oder einem kompletten Vollverkauf aller Töpfe gleichzeitig entsteht kein Stundungsvorteil – FIFO-Splitting wirkt gezielt bei Teilentnahmen.',
            };

    // Ampel 2: Vorabpauschale (2026) — nutzt BMF-Basiszins 3,20 %
    const vorabCash2026 = Math.round(vorabSim2026.estimatedCashTaxEuro);
    const vorabItem: TaxCheckItem = vorabSim2026.isLossYear
      ? {
          id: 'vorab2026',
          title: 'Vorabpauschale (2026)',
          valueText: 'Verlustjahr: 0 € ✓',
          status: 'positive',
          detail:
            'Bei einem Jahres-Wertzuwachs von 0 % oder im Minus greift der gesetzliche Gewinn-Deckel (§ 18 Abs. 1 Satz 3 InvStG): Es fällt 0 € Vorabpauschale an.',
        }
      : vorabCash2026 <= 0
        ? {
            id: 'vorab2026',
            title: 'Vorabpauschale (2026)',
            valueText: 'Gedeckt ✓',
            status: 'positive',
            detail:
              effectiveVpState.vpInputMode === 'depot'
                ? `Einzelberechnung aus 02 Depot (BMF-Basiszins 2026: 3,20\u00a0%): nach Teilfreistellung insgesamt ca. ${formatEuro(vorabSim2026.afterTfsEuro)} — durch deinen freien Sparer-Pauschbetrag (${formatEuro(vorabSim2026.freeAllowanceEuro)}) vollständig gedeckt.`
                : `Mit dem BMF-Basiszins 2026 (3,20\u00a0%) beträgt die steuerpflichtige Vorabpauschale für ${formatEuro(vorabSim2026.effectiveBasisCapitalEuro)} ETF-Basis nach ${vorabSim2026.tfsPct}\u00a0% Teilfreistellung ca. ${formatEuro(vorabSim2026.afterTfsEuro)}. Dein freier Sparer-Pauschbetrag (${formatEuro(vorabSim2026.freeAllowanceEuro)}) deckt dies komplett ab – kein Cash-Einzug nötig.`,
          }
        : {
            id: 'vorab2026',
            title: 'Vorabpauschale (2026)',
            valueText: `Cash-Bedarf: ca. ${formatEuro(vorabCash2026)}`,
            status: 'hint',
            detail:
              effectiveVpState.vpInputMode === 'depot'
                ? `Einzelberechnung aus 02 Depot (BMF-Basiszins 2026: 3,20\u00a0%): die steuerpflichtigen Vorabpauschalen übersteigen den angerechneten Pauschbetrag. Halte Anfang Januar ca. ${formatEuro(vorabCash2026)} auf den Verrechnungskonten bereit.`
                : `Bei ${formatEuro(vorabSim2026.effectiveBasisCapitalEuro)} ETF-Basis und 3,20\u00a0% BMF-Basiszins (2026) übersteigt die Vorabpauschale deinen freien Pauschbetrag. Halte Anfang Januar ca. ${formatEuro(vorabCash2026)} auf dem Verrechnungskonto bereit.`,
          };

    // Ampel 3: Pauschbetrag (verteilt / frei vs. Über-/Unterverteilung aus Zone 02 & 03)
    const limit = effectiveVpState.vpAllowanceTotal;
    const usedInVp = Math.max(0, Math.round(effectiveVpState.vpAllowanceUsed));
    const freeLeft = Math.max(0, limit - fsaTotalDistributed);
    let pauschItem: TaxCheckItem;

    if (fsaTotalDistributed > limit || usedInVp > limit) {
      const overBy = Math.max(fsaTotalDistributed - limit, usedInVp - limit);
      pauschItem = {
        id: 'pauschbetrag',
        title: 'Pauschbetrag',
        valueText: `Überverteilung (+${formatEuro(overBy)})`,
        status: 'caution',
        detail: `Achtung: Deine Freistellungsaufträge überschreiten das Jahreslimit von ${formatEuro(limit)} um ${formatEuro(overBy)}. Das Bundeszentralamt für Steuern gleicht alle Banken automatisch ab – korrigiere die Verteilung in Zone 03 vor Jahresende.`,
      };
    } else if (fsaTotalDistributed === 0 && !fundamentFreeTaxChecked) {
      pauschItem = {
        id: 'pauschbetrag',
        title: 'Pauschbetrag',
        valueText: `Unterverteilung (${formatEuro(limit)} frei)`,
        status: 'hint',
        detail: `Aktuell sind 0\u00a0€ deines Sparer-Pauschbetrags (${formatEuro(limit)}) im Freistellungsauftrag-Verteiler hinterlegt. Ungenutzter Freibetrag verfällt am 31. Dezember.`,
      };
    } else if (freeLeft > 0) {
      pauschItem = {
        id: 'pauschbetrag',
        title: 'Pauschbetrag',
        valueText: `${formatEuro(fsaTotalDistributed)} verteilt / ${formatEuro(freeLeft)} frei`,
        status: 'hint',
        detail: `Im Freistellungsauftrag-Verteiler (Zone 03) sind ${formatEuro(fsaTotalDistributed)} von ${formatEuro(limit)} verplant, ${formatEuro(freeLeft)} sind noch offen (Unterverteilung). Nutze den Button „Optimal nach Bedarf vorschlagen“ in Zone 03.`,
      };
    } else {
      pauschItem = {
        id: 'pauschbetrag',
        title: 'Pauschbetrag',
        valueText: `${formatEuro(fsaTotalDistributed)} verteilt / 0\u00a0€ offen`,
        status: 'positive',
        detail: `Dein Sparer-Pauschbetrag (${formatEuro(limit)}) ist im Verteiler (Zone 03) exakt zu 100\u00a0% auf Konten und Depots aufgeteilt – weder Über- noch Unterverteilung.`,
      };
    }

    // Ampel 4: Depot-Struktur (Basis KiSt / eff. Rate Aktien-ETF)
    const tfsMeta = TFS_OPTIONS.find((o) => o.val === activeTfsPct) ?? TFS_OPTIONS[0];
    const strukturItem: TaxCheckItem = {
      id: 'struktur',
      title: 'Depot-Struktur',
      valueText: `Basis ${activeKiStPct}\u00a0% KiSt · eff. ${formatPercent(fifoSim.effTaxRatePct, 2, 2)} ${tfsMeta.shortLabel}`,
      status: activeTfsPct === 30 ? 'positive' : 'hint',
      detail: `Basissteuersatz inkl. 5,5\u00a0% Soli${activeKiStPct > 0 ? ` und ${activeKiStPct}\u00a0% Kirchensteuer (mit Sonderausgabenabzug)` : ' (ohne Kirchensteuer)'}: ${formatPercent(fifoSim.combinedBaseRatePct, 2, 2)}. Durch ${activeTfsPct}\u00a0% Teilfreistellung (${tfsMeta.shortLabel}) sinkt dein effektiver Steuersatz auf reale Kursgewinne exakt auf ${formatPercent(fifoSim.effTaxRatePct, 2, 2)}.`,
    };

    // Ampel 5: Verlust-Stichtag (15. Dezember dynamisch mit new Date())
    const now = new Date();
    const curYear = now.getFullYear();
    const todayStart = new Date(curYear, now.getMonth(), now.getDate());
    const dec15 = new Date(curYear, 11, 15);
    const dec31 = new Date(curYear, 11, 31);
    const msPerDay = 86_400_000;
    const daysToDec15 = Math.round((dec15.getTime() - todayStart.getTime()) / msPerDay);
    const daysToYearEnd = Math.max(
      0,
      Math.round((dec31.getTime() - todayStart.getTime()) / msPerDay)
    );

    let stichtagItem: TaxCheckItem;
    if (daysToDec15 > 45) {
      stichtagItem = {
        id: 'stichtag',
        title: 'Verlust-Stichtag',
        valueText: `15. Dez. · noch ${daysToDec15} Tage`,
        status: 'positive',
        detail: `Willst du Verluste bei Broker A mit Gewinnen bei Broker B über die Steuererklärung verrechnen, musst du bis spätestens 15. Dezember ${curYear} (§ 43a Abs. 3 EStG) eine Verlustbescheinigung beantragen. Bei nur einem Broker wandern Verlusttöpfe automatisch ins neue Jahr.`,
      };
    } else if (daysToDec15 >= 1) {
      stichtagItem = {
        id: 'stichtag',
        title: 'Verlust-Stichtag',
        valueText: `15. Dez. · noch ${daysToDec15} ${daysToDec15 === 1 ? 'Tag' : 'Tage'}!`,
        status: daysToDec15 <= 14 ? 'caution' : 'hint',
        detail: `Das Steuerjahr schließt bald: Bis zum 15. Dezember ${curYear} (noch ${daysToDec15} ${daysToDec15 === 1 ? 'Tag' : 'Tage'}) kannst du bei mehreren Depots eine Verlustbescheinigung für die Anlage KAP beantragen. Nach dem 15.12. ist der Antrag für ${curYear} gesetzlich ausgeschlossen.`,
      };
    } else if (daysToDec15 === 0) {
      stichtagItem = {
        id: 'stichtag',
        title: 'Verlust-Stichtag',
        valueText: 'Heute Frist (15. Dez.)!',
        status: 'caution',
        detail: `Heute (15. Dezember ${curYear}) endet die gesetzliche Antragsfrist für eine bankübergreifende Verlustbescheinigung. Prüfe deine Verlusttöpfe noch heute im Online-Banking.`,
      };
    } else {
      stichtagItem = {
        id: 'stichtag',
        title: 'Verlust-Stichtag',
        valueText:
          daysToYearEnd === 0
            ? '15. Dez. vorbei · Heute 31.12.'
            : `15. Dez. vorbei · Jahr schließt in ${daysToYearEnd} ${daysToYearEnd === 1 ? 'Tag' : 'Tagen'}`,
        status: 'hint',
        detail: `Der Antragsstichtag für die Verlustbescheinigung ${curYear} (15.12.) ist verstrichen – bestehende Verlusttöpfe trägt dein Broker nun automatisch ins Jahr ${curYear + 1} vor. Das Steuerjahr ${curYear} schließt in ${daysToYearEnd} ${daysToYearEnd === 1 ? 'Tag' : 'Tagen'} (31.12.): Prüfe noch offene Freistellungsaufträge; nächster Bescheinigungs-Stichtag ist der 15.12.${curYear + 1}.`,
      };
    }

    return [fifoItem, vorabItem, pauschItem, strukturItem, stichtagItem];
  }, [
    activeSplitYears,
    activeRemainingYears,
    activeTfsPct,
    activeKiStPct,
    fifoSim.fifoTaxRounded,
    fifoSim.savedTaxRounded,
    fifoSim.bucketCount,
    fifoSim.compoundingNetBonus,
    fifoSim.effTaxRatePct,
    fifoSim.combinedBaseRatePct,
    vorabSim2026,
    effectiveVpState.vpAllowanceTotal,
    effectiveVpState.vpAllowanceUsed,
    fsaTotalDistributed,
    fundamentFreeTaxChecked,
  ]);

  const okCount = checkItems.filter((c) => c.status === 'positive').length;
  const restCount = checkItems.length - okCount;

  // Aktiver Fokus-Balken im Tranchen-Chart
  const activeFocusYear =
    hoveredYearNum ?? pinnedYearNum ?? fifoSim.defaultFocusYearNum;
  const focusedTranche =
    fifoSim.tranches.find((t) => t.yearNum === activeFocusYear) ??
    fifoSim.tranches[0];

  const focusedTrancheSummary = useMemo(() => {
    if (!focusedTranche) return null;
    const valRounded = Math.round(focusedTranche.value);
    const costRounded = Math.round(focusedTranche.cost);
    const gainRounded = Math.max(0, valRounded - costRounded);
    const gainPct = focusedTranche.gainRatio * 100;

    const fifoSold = fifoSim.fifoRes.soldByYear.get(focusedTranche.yearNum) ?? 0;
    const splitSold = fifoSim.splitRes.soldByYear.get(focusedTranche.yearNum) ?? 0;
    const fifoPct = focusedTranche.value > 0 ? (fifoSold / focusedTranche.value) * 100 : 0;
    const splitPct = focusedTranche.value > 0 ? (splitSold / focusedTranche.value) * 100 : 0;

    let statusText = 'Unangetastet (bleibt im Depot)';
    let shortStatusText = 'Geschont';
    let statusTone: CheckStatus = 'positive';

    if (activeSplitYears === 0) {
      if (fifoSold > 0.5) {
        const pctLabel = fifoPct >= 99.5 ? '100\u00a0%' : formatPercent(fifoPct, 0);
        statusText = `FIFO-Verkauf (${pctLabel})`;
        shortStatusText = `FIFO · ${pctLabel}`;
        statusTone = 'hint';
      }
    } else if (fifoSold > 0.5 && splitSold > 0.5) {
      const fPct = fifoPct >= 99.5 ? '100\u00a0%' : formatPercent(fifoPct, 0);
      const sPct = splitPct >= 99.5 ? '100\u00a0%' : formatPercent(splitPct, 0);
      statusText = `Beide (FIFO ${fPct} · Split ${sPct})`;
      shortStatusText = `FIFO ${fPct} · Split ${sPct}`;
      statusTone = 'caution';
    } else if (splitSold > 0.5) {
      const pctLabel = splitPct >= 99.5 ? '100\u00a0%' : formatPercent(splitPct, 0);
      statusText = `Split-Verkauf (${pctLabel} verkauft)`;
      shortStatusText = `Split-Verkauf · ${pctLabel}`;
      statusTone = 'hint';
    } else if (fifoSold > 0.5) {
      const pctLabel = fifoPct >= 99.5 ? '100\u00a0%' : formatPercent(fifoPct, 0);
      statusText = `Nur 1-Depot-FIFO (${pctLabel} – im Split geschont!)`;
      shortStatusText = `Nur FIFO · ${pctLabel}`;
      statusTone = 'positive';
    }

    return {
      yearLabel: focusedTranche.label,
      bucketNum: focusedTranche.bucketIdx + 1,
      costRounded,
      gainRounded,
      valRounded,
      gainPct,
      statusText,
      shortStatusText,
      statusTone,
    };
  }, [focusedTranche, fifoSim.fifoRes.soldByYear, fifoSim.splitRes.soldByYear, activeSplitYears]);

  const isStandardCase =
    config.fifoMonthly === 500 &&
    config.fifoYears === 25 &&
    Math.abs(config.fifoReturnPct - 7.0) < 0.01 &&
    !activeIncludeStartCap;

  return (
    <MobileZoneProvider tabKey="steuern" zones={STEUERN_MOBILE_ZONES}>
    <div className="space-y-7">
      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          11 · Steuern &amp; FIFO – Verkaufs-Reihenfolge &amp; Vorabpauschale
        </h2>
      </div>

      <MobileZoneJumpBar
        ariaLabel="Abschnitte in Steuern und FIFO"
        zones={STEUERN_MOBILE_ZONES}
      />

      {/* ======================== STEUER-CHECK (5 LIVE-AMPELN) ======================== */}
      {isUnlocked && (() => {
        const steuerCheckStatus = getCheckStatusMeta(okCount, checkItems.length);
        return (
      <MobileCollapsibleCheckCard
        title="Steuer-Check"
        passedCount={okCount}
        totalCount={checkItems.length}
      >
      <div className={`wb-card ${SURFACE_TOOL} p-4 sm:p-5 space-y-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="wb-print-ink font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
                  Steuer-Check
                </h3>
                <InfoTooltip
                  title="Live-Steuer-Check"
                  text="Prüft deine 5 wichtigsten Steuer-Hebel live im Browser (Stand 12/2026). Klicke auf eine Kachel, um die genaue Herleitung zu öffnen."
                />
              </div>
              <p className="wb-print-muted text-[11px] text-[#efe7dd]/65">
                5 Live-Indikatoren – Klick öffnet jeweils die Detail-Einordnung
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 tabular-nums">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap ${steuerCheckStatus.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${steuerCheckStatus.dotClass}`} />
              <span>{steuerCheckStatus.label}</span>
            </span>
            {restCount > 0 && (
              <span className="text-[11px] text-[#efe7dd]/55 whitespace-nowrap">
                {restCount}{'\u00a0'}{restCount === 1 ? 'Hinweis' : 'Hinweise'}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-start">
          {checkItems.map((item) => {
            const isOpen = openCheckId === item.id;
            const tokens = getStatusTokens(item.status);
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  isOpen
                    ? `${tokens.border} bg-[#141211]`
                    : 'border-white/[0.08] bg-[#12100f]/90 hover:border-[#e0937a]/35'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenCheckId((prev) => (prev === item.id ? null : item.id))
                  }
                  className="flex min-h-[54px] w-full items-start justify-between gap-2 p-3 text-left cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start gap-1.5">
                      <span
                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${tokens.dot}`}
                      />
                      <span className="min-w-0 flex-1 text-[10px] xl:text-[10.5px] font-semibold uppercase tracking-[0.04em] xl:tracking-wider text-[#efe7dd]/70 break-words leading-tight">
                        {item.title}
                      </span>
                    </div>
                    <p
                      className={`text-xs font-bold leading-snug tabular-nums break-words ${tokens.text}`}
                    >
                      {item.valueText}
                    </p>
                  </div>
                  <ChevronDown
                    className={`mt-0.5 ml-1 h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
                      isOpen ? 'rotate-180 text-[#e0937a]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="border-t border-white/[0.08] px-3 pb-3 pt-2.5 text-[11.5px] leading-relaxed text-[#efe7dd]/80 tabular-nums">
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

      {/* ======================== ZONE 01 · TRENN-LABEL ======================== */}
      <MobileZonePanel zoneId="steuern-zone-01" className="space-y-7 pb-6 lg:pb-0 print:pb-0">
      <ZoneHeader id="steuern-zone-01" num="01" title="FIFO-Depot-Splitting & Teildepotübertrag" className="scroll-mt-24 pt-1" />

      {(() => {
        const zone01Content = (
          <div className="space-y-7">
      {/* ======================== ZONE 01 · MODUS-UMSCHALTER ======================== */}
      <div className={`wb-no-print ${SURFACE_CONTROL} p-1.5 lg:p-2`}>
        <div
          role="tablist"
          aria-label="FIFO-Rechner Modus wählen"
          className="grid grid-cols-2 gap-1.5 lg:gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeViewMode === 'sparplan'}
            onClick={() => patchFifo({ fifoViewMode: 'sparplan' })}
            className={`flex min-h-[44px] lg:min-h-[46px] items-center justify-center gap-2 rounded-xl border px-2 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
              activeViewMode === 'sparplan'
                ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] shadow-[0_0_20px_-10px_rgba(224,147,122,0.45)]'
                : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
            }`}
          >
            <span className="lg:hidden">Sparplan-Splitting</span>
            <span className="hidden lg:inline">Sparplan-Splitting (Langfrist)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeViewMode === 'lots'}
            onClick={() => patchFifo({ fifoViewMode: 'lots' })}
            className={`flex min-h-[44px] lg:min-h-[46px] items-center justify-center gap-2 rounded-xl border px-2 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
              activeViewMode === 'lots'
                ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] shadow-[0_0_20px_-10px_rgba(224,147,122,0.45)]'
                : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
            }`}
          >
            <span className="lg:hidden">Kauf-Tranchen</span>
            <span className="hidden lg:inline">Eigene Kauf-Tranchen (Aktie · ETF · Krypto)</span>
          </button>
        </div>
      </div>

      {activeViewMode === 'lots' ? (
        <LotFifoCalculator
          assetType={activeLotAssetType}
          lots={activeLots}
          currentPrice={activeLotCurrentPrice}
          sellQty={activeLotSellQty}
          transferOldestQty={activeLotTransferQty}
          kistPct={activeKiStPct}
          cryptoTaxRatePct={activeCryptoTaxRatePct}
          trackerFifoPositions={trackerFifoPositions}
          onPatchState={(patch) => patchFifo(patch)}
          onChangeKiSt={handleSetKiSt}
          onSummaryChange={handleLotSummaryChange}
        />
      ) : (
        <>
          {/* ======================== ZONE 01 · STEUERPULT (SURFACE_CONTROL) ======================== */}
      <div className={`wb-card ${SURFACE_CONTROL} p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-white/[0.09] pb-4">
          <div className="space-y-1 min-w-0">
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Steuerpult · Verkaufs-Reihenfolge (§ 20 Abs. 4 Satz 7 EStG)
            </p>
            <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              FIFO-Tranchen &amp; Teilentnahme konfigurieren
            </h3>
            <p className="wb-print-muted text-xs text-[#efe7dd]/65 leading-relaxed">
              Standardmäßig rechnet der Vergleich mit 500&nbsp;€&nbsp;/&nbsp;Mt. ab Jahr&nbsp;1 ohne Altbestand, damit alle Jahres-Balken direkt vergleichbar bleiben.
            </p>
          </div>

          <div className="wb-no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplyFundament}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="lg:hidden">Werte aus Fundament</span>
              <span className="hidden lg:inline">Werte aus Fundament übernehmen</span>
            </button>
            <InfoTooltip
              title="Werte aus Fundament übernehmen"
              text={`Übernimmt deine monatliche Sparrate (${formatEuro(fundamentMonthlySavings)}), deinen Horizont (${clamp(Math.round(fundamentHorizonYears), 10, 40)}\u00a0J.) und deine ETF-Rendite (${formatPercent(fundamentEtfReturnPct, 1, 1)}) aus Tab 01. Optional kannst du darunter auch dein heutiges ETF-Startkapital einbeziehen.`}
            />
            {!isStandardCase && (
              <button
                type="button"
                onClick={handleLoadStandardExample}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0e0d0d] px-3 py-2 text-xs font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
              >
                <span>{`Standard-Beispiel (25\u00a0J.)`}</span>
              </button>
            )}
          </div>
        </div>

        {/* Optionale Einbindung des heutigen ETF-Startkapitals aus Fundament */}
        {fundamentEtfStartCapital > 0 && (
          <>
            {/* Mobil (< lg): schlanke 1-Zeilen-Switch-Reihe mit (i) direkt am Titel */}
            <div className="wb-no-print lg:hidden print:hidden flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#11100f] px-3 py-2 text-xs">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11.5px] sm:text-xs font-medium text-[#efe7dd]/90 tabular-nums leading-snug">
                    Startkapital ({formatEuro(fundamentEtfStartCapital)}) einbeziehen
                  </span>
                  <InfoTooltip
                    title="Heutiges ETF-Startkapital als Altbestand"
                    text="Wenn aktiviert, startet Topf 1 mit deinem heutigen ETF-Bestand als ältester Tranche (Jahr 0). Für das reine Lehrbeispiel bleibt diese Option standardmäßig aus, damit alle Jahresbalken gleich hoch eingezahlt sind."
                  />
                </div>
                <p className="text-[10.5px] text-[#efe7dd]/50 leading-tight">
                  Altbestand · Jahr&nbsp;0 in Topf&nbsp;1
                  {activeMixMode === 'mix' ? ' · anteilig im Mix' : ''}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={activeIncludeStartCap}
                aria-label={`Startkapital (${formatEuro(fundamentEtfStartCapital)}) als Altbestand einbeziehen`}
                onClick={() =>
                  patchFifo({ taxFifoIncludeStartCapital: !activeIncludeStartCap })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer ${
                  activeIncludeStartCap
                    ? 'border-[#e0937a] bg-[#e0937a]/35'
                    : 'border-white/15 bg-[#1a1817]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full transition ${
                    activeIncludeStartCap
                      ? 'translate-x-[22px] bg-[#e0937a]'
                      : 'translate-x-1 bg-[#efe7dd]/55'
                  }`}
                />
              </button>
            </div>

            {/* Desktop (lg+): unverändert */}
            <div className="wb-no-print hidden lg:flex print:flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#11100f] px-3.5 py-2.5 text-xs">
              <button
                type="button"
                onClick={() =>
                  patchFifo({ taxFifoIncludeStartCapital: !activeIncludeStartCap })
                }
                className="flex min-h-[44px] items-center gap-2.5 text-left cursor-pointer"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                    activeIncludeStartCap
                      ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                      : 'border-[#e0937a]/40 bg-[#181615]'
                  }`}
                >
                  {activeIncludeStartCap && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
                <span className="text-[#efe7dd]/85 tabular-nums">
                  Optional: Heutiges ETF-Startkapital aus Fundament (
                  <strong className="text-[#efe7dd]">
                    {formatEuro(fundamentEtfStartCapital)}
                  </strong>
                  ) als Altbestand (Jahr&nbsp;0 in Topf&nbsp;1) einbeziehen
                  {activeMixMode === 'mix' && (
                    <span className="ml-1.5 text-[11px] text-[#efe7dd]/55">
                      (wirkt anteilig auch im Depot-Mix)
                    </span>
                  )}
                </span>
              </button>
              <InfoTooltip
                title="Heutiges ETF-Startkapital als Altbestand"
                text="Wenn aktiviert, startet Topf 1 mit deinem heutigen ETF-Bestand als ältester Tranche (Jahr 0). Für das reine Lehrbeispiel bleibt diese Option standardmäßig aus, damit alle Jahresbalken gleich hoch eingezahlt sind."
              />
            </div>
          </>
        )}

        {/* Haupt-Eingaben: Sparrate, Anlagedauer, Rendite, Teilentnahme */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* 1. Monatl. Sparrate */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="tax-fifo-monthly"
                className="text-[11px] font-medium text-[#efe7dd]/75"
              >
                Monatl. Sparrate (€)
              </label>
              <InfoTooltip
                title="Monatliche Sparrate"
                text="Deine regelmäßige ETF-Sparrate. Jedes Sparjahr bildet eine Jahrestranche mit 12 Monatsraten und eigenem Gewinnanteil."
              />
            </div>
            <FormattedEuroInput
              id="tax-fifo-monthly"
              ariaLabel="Monatliche Sparrate in Euro"
              value={config.fifoMonthly}
              min={0}
              max={50_000}
              onChange={(val) => updateConfig('fifoMonthly', val)}
            />
          </div>

          {/* 2. Anlagedauer (10–40 J.) + Fundament-Sync */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                Anlagedauer:{' '}
                <strong className="text-[#efe7dd]">{fifoSim.years} Jahre</strong>
              </span>
              <InfoTooltip
                title="Anlagedauer (10–40 Jahre)"
                text="Wie lange dein ETF-Sparplan vor der Teilentnahme lief. Je länger die Laufzeit, desto höher ist der Gewinnanteil in den ersten Sparjahren."
              />
            </div>
            <div className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#0b0b0b] px-3">
              <input
                type="range"
                min={10}
                max={40}
                step={1}
                aria-label="Anlagedauer FIFO-Vergleich in Jahren"
                value={fifoSim.years}
                onChange={(e) => updateConfig('fifoYears', Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((fifoSim.years - 10) / 30) * 100}%, #222222 ${((fifoSim.years - 10) / 30) * 100}%, #222222 100%)`,
                }}
              />
            </div>
            {clamp(Math.round(fundamentHorizonYears), 10, 40) !== fifoSim.years && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig(
                      'fifoYears',
                      clamp(Math.round(fundamentHorizonYears), 10, 40)
                    )
                  }
                  className="wb-no-print lg:hidden print:hidden inline-flex items-center gap-1 text-[11px] font-medium text-[#e0937a] underline underline-offset-2 hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 py-0.5 tabular-nums"
                >
                  <RefreshCw className="h-2.5 w-2.5 shrink-0" />
                  <span>
                    {`${clamp(Math.round(fundamentHorizonYears), 10, 40)}\u00a0J. übernehmen`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateConfig(
                      'fifoYears',
                      clamp(Math.round(fundamentHorizonYears), 10, 40)
                    )
                  }
                  className="wb-no-print hidden lg:inline-flex print:inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#100f0e] px-2.5 text-[11px] font-medium text-[#e0937a] hover:border-[#e0937a]/45 transition cursor-pointer tabular-nums"
                >
                  <RefreshCw className="h-3 w-3 shrink-0" />
                  <span>
                    {`Mit Fundament synchronisieren (${clamp(Math.round(fundamentHorizonYears), 10, 40)}\u00a0J.)`}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* 3. Rendite (% p. a.) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                Rendite:{' '}
                <strong className="text-[#efe7dd]">
                  {formatPercent(clamp(config.fifoReturnPct, 0, 999), 1, 1)} p.&nbsp;a.
                </strong>
              </span>
              <InfoTooltip
                title="Erwartete Jahresrendite"
                text="Durchschnittliche jährliche Wertentwicklung vor Steuern. Standard: 7,0 % p. a. als langfristiger Orientierungswert breit gestreuter Aktien-ETFs (über das Zahlenfeld frei bis 999 % wählbar)."
              />
            </div>
            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0b0b0b] px-3">
              <input
                type="range"
                min={0}
                max={15}
                step={0.1}
                aria-label="Rendite FIFO-Vergleich in Prozent pro Jahr (Schieberegler)"
                value={clamp(config.fifoReturnPct, 0, 15)}
                onChange={(e) =>
                  updateConfig(
                    'fifoReturnPct',
                    Math.round(Number(e.target.value) * 10) / 10
                  )
                }
                className="wb-slider flex-1"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(clamp(config.fifoReturnPct, 0, 15) / 15) * 100}%, #222222 ${(clamp(config.fifoReturnPct, 0, 15) / 15) * 100}%, #222222 100%)`,
                }}
              />
              <div className="relative w-20 shrink-0">
                <input
                  type="number"
                  min={0}
                  max={999}
                  step={0.1}
                  aria-label="Rendite FIFO-Vergleich in Prozent pro Jahr"
                  value={config.fifoReturnPct}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (Number.isFinite(raw)) {
                      updateConfig(
                        'fifoReturnPct',
                        clamp(Math.round(raw * 10) / 10, 0, 999)
                      );
                    }
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#121110] pl-2 pr-5 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[#efe7dd]/45">
                  %
                </span>
              </div>
            </div>
            <OptimisticReturnHint ratePct={config.fifoReturnPct} />
          </div>

          {/* 4. Teilentnahme (€) + Quick-Pills */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="tax-fifo-withdrawal"
                className="text-[11px] font-medium text-[#efe7dd]/75"
              >
                {activeMode === 'net'
                  ? 'Teilentnahme · Netto-Ziel (€)'
                  : 'Teilentnahme · Brutto (€)'}
              </label>
              <InfoTooltip
                title="Gewünschte Teilentnahme"
                text="Der Betrag, den du am Ende der Anlagedauer entnehmen möchtest. Nutze die Schnellwahl-Buttons darunter für typische Entnahmegrößen."
              />
            </div>
            <FormattedEuroInput
              id="tax-fifo-withdrawal"
              ariaLabel="Teilentnahme in Euro"
              value={config.fifoWithdrawal}
              min={0}
              max={10_000_000}
              accent
              onChange={(val) => updateConfig('fifoWithdrawal', val)}
            />
            <div className="wb-no-print grid grid-cols-3 gap-1.5 pt-0.5">
              {WITHDRAWAL_QUICK_PILLS.map((amt) => {
                const isSelected = Math.round(config.fifoWithdrawal) === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => updateConfig('fifoWithdrawal', amt)}
                    className={`min-h-[44px] rounded-xl border px-2 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                      isSelected
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                    }`}
                  >
                    {formatEuro(amt)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Zeile 2: Killer-Toggle Brutto vs. Netto + Splitting-Presets */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          {/* Brutto vs. Netto Toggle */}
          <div className="lg:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75">
                Verkaufs-Modus (Brutto vs. Netto)
              </span>
              <InfoTooltip
                title="Brutto-Verkauf vs. Netto auf dem Konto"
                text="Wenn du exakt 50.000 € auf deinem Konto brauchst, musst du mehr als 50.000 € Anteile verkaufen, weil die Steuer direkt abgezogen wird! Im Netto-Modus berechnet das Modell für beide Varianten automatisch den exakt nötigen Brutto-Verkauf."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => patchFifo({ taxFifoMode: 'gross' })}
                className={`min-h-[44px] rounded-xl border px-2 lg:px-3 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeMode === 'gross'
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                }`}
              >
                Brutto-Verkauf
              </button>
              <button
                type="button"
                onClick={() => patchFifo({ taxFifoMode: 'net' })}
                className={`min-h-[44px] rounded-xl border px-2 lg:px-3 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeMode === 'net'
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                }`}
              >
                <span className="lg:hidden">Netto-Auszahlung</span>
                <span className="hidden lg:inline">Netto auf dem Konto</span>
              </button>
            </div>
          </div>

          {/* Split-Presets */}
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75">
                Splitting-Rhythmus (ETF-Töpfe)
              </span>
              <InfoTooltip
                title="Splitting-Rhythmus"
                text="Alle X Jahre wechselst du im Sparplan auf einen neuen, baugleichen ETF (andere ISIN) – oder trennst die Tranchen später per Teildepotübertrag. Beim Verkauf wird immer zuerst der jüngste Topf genutzt."
              />
            </div>
            {/* Mobil (< sm): kompaktes QuietSelect statt 5 ungleichmäßiger Pills */}
            <div className="sm:hidden">
              <QuietSelect
                ariaLabel="Splitting-Rhythmus (ETF-Töpfe)"
                value={String(activeSplitYears)}
                onChange={(nextVal) =>
                  handleSetSplitYears(Number(nextVal) as TaxFifoSplitYears)
                }
                options={SPLIT_OPTIONS.map((opt) => ({
                  value: String(opt.val),
                  label: opt.label,
                }))}
              />
            </div>
            <div className="hidden sm:grid sm:grid-cols-3 xl:grid-cols-5 gap-2">
              {SPLIT_OPTIONS.map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => handleSetSplitYears(opt.val)}
                  className={`min-h-[44px] rounded-xl border px-2.5 text-xs font-semibold transition cursor-pointer ${
                    activeSplitYears === opt.val
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Zeile 3: Mobil (< lg) gebündelt im geschlossenen Accordion · Desktop (lg+) & Druck vollständig offen */}
        {(() => {
          const sumMixHdr =
            Math.max(0, activeMixEtfPct) +
            Math.max(0, activeMixStockPct) +
            Math.max(0, activeMixCryptoPct);
          const ePctHdr = sumMixHdr > 0 ? Math.round((activeMixEtfPct / sumMixHdr) * 100) : 60;
          const sPctHdr =
            sumMixHdr > 0
              ? Math.min(Math.round((activeMixStockPct / sumMixHdr) * 100), 100 - ePctHdr)
              : 30;
          const cPctHdr = Math.max(0, 100 - ePctHdr - sPctHdr);
          const cryptoRateHdr = activeMixCryptoTaxFree
            ? 0
            : clamp(activeCryptoTaxRatePct, 15, 48);
          const mixWeightedRatePct =
            (ePctHdr / 100) * (fifoSim.combinedBaseRatePct * 0.7) +
            (sPctHdr / 100) * fifoSim.combinedBaseRatePct +
            (cPctHdr / 100) * cryptoRateHdr;
          const mobileTfsShort = (val: TaxTfsPct): { pct: string; label: string } => {
            if (val === 30) return { pct: '30\u00a0%', label: 'Aktien' };
            if (val === 15) return { pct: '15\u00a0%', label: 'Misch' };
            return { pct: '0\u00a0%', label: 'Einzel' };
          };

          return (
            <div className="border-t border-white/[0.09] pt-3 lg:pt-4 space-y-3 lg:space-y-4">
              <button
                type="button"
                aria-expanded={taxDetailsOpenMobile}
                onClick={() => setTaxDetailsOpenMobile((prev) => !prev)}
                className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121110] px-3.5 py-2.5 text-left text-xs transition hover:border-[#e0937a]/40 cursor-pointer tabular-nums"
              >
                <span className="min-w-0 font-semibold text-[#efe7dd]/90 truncate">
                  Steuer-Details ·{' '}
                  <span className="text-[#e0937a]">
                    {activeMixMode === 'mix'
                      ? `${formatPercent(mixWeightedRatePct, 2, 2)} Mix`
                      : `${formatPercent(fifoSim.effTaxRatePct, 2, 2)} eff.`}
                  </span>{' '}
                  · {activeKiStPct}&nbsp;% KiSt.
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#efe7dd]/55 transition-transform ${
                    taxDetailsOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                  }`}
                />
              </button>

              <div
                className={`${
                  taxDetailsOpenMobile ? 'block' : 'hidden lg:block print:block'
                } space-y-3.5 lg:space-y-4`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4">
                  {/* Kirchensteuer-Sync */}
                  <div className="lg:col-span-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap">
                        <span>Kirchensteuer</span>
                        <SyncBadge
                          mode="sync"
                          sourceLabel="01 Fundament → Basisdaten"
                          valuePreview={`${activeKiStPct}\u00a0%`}
                          detail="Steuert zentral Abgeltungsteuer inkl. Soli & KiSt für alle Rechner in Tab 11."
                        />
                      </span>
                      <InfoTooltip
                        title="Kirchensteuer & Abgeltungsteuer-Formel"
                        text="8 % gilt in Bayern und Baden-Württemberg, 9 % im Rest Deutschlands. Wegen des automatischen Sonderausgabenabzugs (§ 32d Abs. 1 EStG) sinkt die Kapitalertragsteuer leicht auf 24,51 % bzw. 24,45 % – inkl. Soli und KiSt ergibt das exakt 26,375 % (0 %), 27,819 % (8 %) bzw. 27,995 % (9 %)."
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
                      {KIST_OPTIONS.map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => handleSetKiSt(opt.val)}
                          className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1 text-xs font-semibold leading-tight tabular-nums transition cursor-pointer ${
                            activeKiStPct === opt.val
                              ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                              : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                          }`}
                        >
                          {opt.val === 8 ? (
                            <>
                              <span className="lg:hidden leading-tight">8&nbsp;%</span>
                              <span className="lg:hidden text-[9.5px] font-medium text-[#efe7dd]/55 leading-tight">
                                BY/BW
                              </span>
                              <span className="hidden lg:inline">{opt.label}</span>
                            </>
                          ) : (
                            <span>{opt.label}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Teilfreistellung + Depot-Mix Umschalter */}
                  <div className="lg:col-span-5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[#efe7dd]/75">
                          Teilfreistellung (§ 20 InvStG)
                        </span>
                        <InfoTooltip
                          title="Einzel-Asset vs. Mein Depot-Mix (%)"
                          text="Rechne entweder für ein einzelnes Asset (30 % Aktien-ETF, 15 % Misch-ETF, 0 % Einzelaktie) oder schalte auf deinen persönlichen Multi-Asset-Depot-Mix (z. B. 60 % ETF · 30 % Aktien · 10 % Krypto) um."
                        />
                      </div>
                      <div className="wb-no-print inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[10.5px]">
                        <button
                          type="button"
                          onClick={() => patchFifo({ fifoMixMode: 'single' })}
                          className={`min-h-[44px] rounded-lg px-2.5 font-semibold transition cursor-pointer ${
                            activeMixMode === 'single'
                              ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                              : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Einzel-Asset
                        </button>
                        <button
                          type="button"
                          onClick={() => patchFifo({ fifoMixMode: 'mix' })}
                          className={`min-h-[44px] rounded-lg px-2.5 font-semibold transition cursor-pointer ${
                            activeMixMode === 'mix'
                              ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                              : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          <span className="lg:hidden">Depot-Mix</span>
                          <span className="hidden lg:inline">Mein Depot-Mix (%)</span>
                        </button>
                      </div>
                    </div>
                    <div
                      className={`grid grid-cols-3 gap-1.5 lg:gap-2 transition-opacity ${
                        activeMixMode === 'mix' ? 'opacity-45' : ''
                      }`}
                    >
                      {TFS_OPTIONS.map((opt) => {
                        const tfsShort = mobileTfsShort(opt.val);
                        return (
                          <button
                            key={opt.val}
                            type="button"
                            disabled={activeMixMode === 'mix'}
                            title={
                              activeMixMode === 'mix'
                                ? 'Gesperrt im Modus „Mein Depot-Mix (%)“ – wechsle rechts oben auf „Einzel-Asset“, um eine einzelne Teilfreistellung zu wählen'
                                : undefined
                            }
                            onClick={() => handleSetTfs(opt.val)}
                            className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1.5 lg:px-2.5 py-1 text-xs font-semibold leading-tight tabular-nums transition ${
                              activeMixMode === 'mix'
                                ? 'cursor-not-allowed border-white/10 bg-[#0b0b0b] text-[#efe7dd]/50'
                                : activeTfsPct === opt.val
                                  ? 'cursor-pointer border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                                  : 'cursor-pointer border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                            }`}
                          >
                            <span className="lg:hidden leading-tight">
                              {tfsShort.pct}
                            </span>
                            <span className="lg:hidden text-[10px] font-medium opacity-80 leading-tight">
                              {tfsShort.label}
                            </span>
                            <span className="hidden lg:inline">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live-Steuersatz-Anzeige */}
                  <div className="lg:col-span-3 flex flex-col justify-end">
                    {activeMixMode === 'mix' ? (
                      <>
                        {/* Mobil (< lg): schlanke 1-Zeile */}
                        <div className={`${SURFACE_RULE} lg:hidden print:hidden flex min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-[11.5px] tabular-nums`}>
                          <span className="min-w-0 text-[#efe7dd]/75 truncate">
                            Mix-Satz:{' '}
                            <strong className="text-[#7ab093]">
                              {formatPercent(mixWeightedRatePct, 2, 2)}
                            </strong>{' '}
                            <span className="text-[#efe7dd]/50">
                              · {ePctHdr}/{sPctHdr}/{cPctHdr}
                            </span>
                          </span>
                          <InfoTooltip
                            title="Gewichteter Steuersatz im Depot-Mix"
                            text={`Berechnet aus ${ePctHdr} % ETF (${formatPercent(fifoSim.combinedBaseRatePct * 0.7, 2, 2)}) + ${sPctHdr} % Aktien (${formatPercent(fifoSim.combinedBaseRatePct, 2, 2)}) + ${cPctHdr} % Krypto (${formatPercent(cryptoRateHdr, 0, 0)}).`}
                          />
                        </div>
                        {/* Desktop (lg+): unverändert */}
                        <div className={`${SURFACE_RULE} hidden lg:flex print:flex min-h-[44px] flex-col justify-center px-3.5 py-2.5 tabular-nums`}>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] uppercase tracking-wider text-[#efe7dd]/60">
                              Gewichtet (Mix)
                            </span>
                            <InfoTooltip
                              title="Gewichteter Steuersatz im Depot-Mix"
                              text={`Berechnet aus ${ePctHdr} % ETF (${formatPercent(fifoSim.combinedBaseRatePct * 0.7, 2, 2)}) + ${sPctHdr} % Aktien (${formatPercent(fifoSim.combinedBaseRatePct, 2, 2)}) + ${cPctHdr} % Krypto (${formatPercent(cryptoRateHdr, 0, 0)}).`}
                            />
                          </div>
                          <p className="mt-0.5 text-base font-bold text-[#7ab093]">
                            {formatPercent(mixWeightedRatePct, 2, 2)}
                          </p>
                          <p className="text-[10.5px] text-[#efe7dd]/55">
                            Mix {ePctHdr}/{sPctHdr}/{cPctHdr} · Basis {formatPercent(fifoSim.combinedBaseRatePct, 3, 2)}
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        {/* Mobil (< lg): schlanke 1-Zeile */}
                        <div className={`${SURFACE_RULE} lg:hidden print:hidden flex min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-[11.5px] tabular-nums`}>
                          <span className="min-w-0 text-[#efe7dd]/75 truncate">
                            Eff. Steuersatz:{' '}
                            <strong className="text-[#e0937a]">
                              {formatPercent(fifoSim.effTaxRatePct, 2, 2)}
                            </strong>{' '}
                            <span className="text-[#efe7dd]/50">
                              · Basis {formatPercent(fifoSim.combinedBaseRatePct, 3, 2)}
                            </span>
                          </span>
                          <InfoTooltip
                            title="Exakter effektiver Steuersatz"
                            text={`Rechnung: ${formatPercent(fifoSim.combinedBaseRatePct, 3, 3)} Abgeltungsteuer inkl. 5,5 % Soli${activeKiStPct > 0 ? ` & ${activeKiStPct} % KiSt` : ''} × ${100 - activeTfsPct} % steuerpflichtiger Anteil = ${formatPercent(fifoSim.effTaxRatePct, 2, 2)}.`}
                          />
                        </div>
                        {/* Desktop (lg+): unverändert */}
                        <div className={`${SURFACE_RULE} hidden lg:flex print:flex min-h-[44px] flex-col justify-center px-3.5 py-2.5 tabular-nums`}>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] uppercase tracking-wider text-[#efe7dd]/60">
                              Effektiver Steuersatz
                            </span>
                            <InfoTooltip
                              title="Exakter effektiver Steuersatz"
                              text={`Rechnung: ${formatPercent(fifoSim.combinedBaseRatePct, 3, 3)} Abgeltungsteuer inkl. 5,5 % Soli${activeKiStPct > 0 ? ` & ${activeKiStPct} % KiSt` : ''} × ${100 - activeTfsPct} % steuerpflichtiger Anteil = ${formatPercent(fifoSim.effTaxRatePct, 2, 2)}.`}
                            />
                          </div>
                          <p className="mt-0.5 text-base font-bold text-[#e0937a]">
                            {formatPercent(fifoSim.effTaxRatePct, 2, 2)}
                          </p>
                          <p className="text-[10.5px] text-[#efe7dd]/55">
                            Basis inkl. Soli: {formatPercent(fifoSim.combinedBaseRatePct, 3, 2)}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Optionaler Sparer-Pauschbetrag-Check */}
                {/* Mobil (< lg): schlanke 1-Zeilen-Switch-Reihe mit (i) direkt am Titel */}
                <div className="lg:hidden print:hidden flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#11100f] px-3 py-2 text-xs">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] sm:text-xs font-medium text-[#efe7dd]/90 tabular-nums leading-snug">
                        Pauschbetrag ({formatEuro(fifoSim.availableAllowance)}) anrechnen
                      </span>
                      <InfoTooltip
                        title="Freien Sparer-Pauschbetrag anrechnen"
                        text="Standardmäßig deaktiviert, weil der jährliche Pauschbetrag (1.000 € / 2.000 €) in der Praxis oft schon durch Vorabpauschalen, Dividenden oder Tagesgeldzinsen belegt ist. Schalte ihn ein, wenn im Verkaufsjahr noch freier Pauschbetrag offen ist."
                      />
                    </div>
                    <p className="text-[10.5px] text-[#efe7dd]/50 leading-tight tabular-nums">
                      {activeApplyAllowance ? 'Aktiv beim Verkauf' : 'Standard: aus'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activeApplyAllowance}
                    aria-label={`Pauschbetrag (${formatEuro(fifoSim.availableAllowance)}) beim Verkauf anrechnen`}
                    onClick={() =>
                      patchFifo({ taxFifoApplyAllowance: !activeApplyAllowance })
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition cursor-pointer ${
                      activeApplyAllowance
                        ? 'border-[#e0937a] bg-[#e0937a]/35'
                        : 'border-white/15 bg-[#1a1817]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full transition ${
                        activeApplyAllowance
                          ? 'translate-x-[22px] bg-[#e0937a]'
                          : 'translate-x-1 bg-[#efe7dd]/55'
                      }`}
                    />
                  </button>
                </div>

                {/* Desktop (lg+): unverändert */}
                <div className="hidden lg:flex print:flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#11100f] px-3.5 py-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      patchFifo({ taxFifoApplyAllowance: !activeApplyAllowance })
                    }
                    className="flex min-h-[44px] items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                        activeApplyAllowance
                          ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                          : 'border-[#e0937a]/40 bg-[#181615]'
                      }`}
                    >
                      {activeApplyAllowance && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                    <span className="text-[#efe7dd]/85 tabular-nums">
                      Freien Sparer-Pauschbetrag beim Verkauf anrechnen{' '}
                      <span className="text-[#efe7dd]/55">
                        (
                        {activeApplyAllowance
                          ? `aktiv: ${formatEuro(fifoSim.availableAllowance)} frei`
                          : `Standard: aus · aktuell ${formatEuro(fifoSim.availableAllowance)} frei`}
                        )
                      </span>
                    </span>
                  </button>
                  <InfoTooltip
                    title="Freien Sparer-Pauschbetrag anrechnen"
                    text="Standardmäßig deaktiviert, weil der jährliche Pauschbetrag (1.000 € / 2.000 €) in der Praxis oft schon durch Vorabpauschalen, Dividenden oder Tagesgeldzinsen belegt ist. Schalte ihn ein, wenn im Verkaufsjahr noch freier Pauschbetrag offen ist."
                  />
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ======================== ZONE 01 · ERGEBNIS-BÜHNE (EINZEL-ASSET vs. DEPOT-MIX) ======================== */}
      {activeMixMode === 'mix' ? (
        <PortfolioMixFifoPanel
          baseTranches={fifoSim.tranches}
          totalDepotValue={fifoSim.totalValue}
          years={fifoSim.years}
          withdrawalAmount={config.fifoWithdrawal}
          saleMode={activeMode}
          splitYears={activeSplitYears}
          combinedBaseRate={fifoSim.combinedBaseRate}
          kistPct={activeKiStPct}
          applyAllowance={activeApplyAllowance}
          availableAllowance={fifoSim.availableAllowance}
          fundamentEtfEuro={fundamentEtfStartCapital}
          fundamentStockEuro={fundamentStocksEuro}
          fundamentCryptoEuro={fundamentCryptoEuro}
          mixState={{
            fifoMixEtfPct: activeMixEtfPct,
            fifoMixStockPct: activeMixStockPct,
            fifoMixCryptoPct: activeMixCryptoPct,
            fifoMixCryptoTaxFree: activeMixCryptoTaxFree,
            fifoMixOrder: activeMixOrder,
            fifoMixIncludeCryptoInSale: activeMixIncludeCryptoInSale,
            fifoCryptoTaxRatePct: activeCryptoTaxRatePct,
          }}
          onPatchMixState={(patch) => patchFifo(patch)}
        />
      ) : (
      <div id="fifo-kpi-stage" className={`wb-card ${SURFACE_STAGE} p-4 sm:p-5 lg:p-6 space-y-5 lg:space-y-6 scroll-mt-24`}>
        {fifoSim.cappedNet && (
          <div className={`rounded-xl border px-4 py-3 text-xs leading-relaxed tabular-nums ${STATUS_HINT.box}`}>
            Hinweis: Dein gewünschtes Netto-Ziel übersteigt den maximal möglichen Netto-Erlös des gesamten Depots (Gesamtwert: {formatEuro(fifoSim.totalValue)}). Die Rechnung zeigt daher den vollständigen Depot-Verkauf.
          </div>
        )}

        {/* 1a. Mobil (< lg): Kompaktes 1 + 2 Hero-Layout + kompakter Zinseszins-Block */}
        <div className="lg:hidden print:hidden space-y-2.5 tabular-nums">
          {/* Hero: Steuerstundung heute (volle Breite) */}
          <div className="rounded-2xl border border-[#e0937a]/40 bg-[#171513] bg-gradient-to-br from-[#7ab093]/[0.07] via-transparent to-[#e0937a]/[0.07] p-4 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#e0937a]">
                Steuerstundung heute
              </p>
              <InfoTooltip
                title="Steuerstundung ≠ Steuerlöschung"
                text="Die Steuer auf deine älteren, gewinnreichen Anteile wird nicht gelöscht, sondern in die Zukunft verschoben. Solange diese Euro nicht ans Finanzamt abfließen, arbeiten sie wie ein zinsloses Darlehen in deinem Depot weiter."
              />
            </div>
            <p className="font-serif-elegant text-[30px] leading-tight font-bold text-[#e0937a]">
              +{formatEuro(fifoSim.savedTaxRounded)}
            </p>
            <p className="text-[11.5px] leading-snug text-[#efe7dd]/75">
              Verschoben, nicht gelöscht! Bleibt investiert statt ans Finanzamt.
            </p>
          </div>

          {/* 2er-Zeile: 1 Depot (FIFO) vs. Splitting */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className={`${SURFACE_DATA} p-3 space-y-1 min-w-0`}>
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/65 truncate">
                  1 Depot (FIFO)
                </p>
                <InfoTooltip
                  title="1 Depot (Klassisches FIFO)"
                  text="In einem einzigen ETF-Topf gilt gesetzlich First-In, First-Out: Deine allerersten Sparjahre mit dem höchsten aufgelaufenen Gewinnanteil werden zuerst verkauft."
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] leading-tight">
                {formatEuro(fifoSim.fifoTaxRounded)}
              </p>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/60">
                {activeMode === 'net'
                  ? `Verkauf ${formatEuro(fifoSim.fifoGrossRounded)} · Ø\u00a0${formatPercent(fifoSim.fifoRealizedGainPct, 1, 1)}`
                  : `Netto ${formatEuro(fifoSim.fifoNetRounded)} · Ø\u00a0${formatPercent(fifoSim.fifoRealizedGainPct, 1, 1)}`}
              </p>
            </div>

            <div className={`${SURFACE_DATA} border-[#e0937a]/35 p-3 space-y-1 min-w-0`}>
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.03em] sm:tracking-wider text-[#e0937a] whitespace-nowrap">
                  Splitting ({fifoSim.bucketCount}{' '}
                  {fifoSim.bucketCount === 1 ? 'Topf' : 'Töpfe'})
                </p>
                <InfoTooltip
                  title="Steuerlast mit Depot-Splitting"
                  text="Durch getrennte ETF-Töpfe (oder einen Teildepotübertrag vor dem Verkauf) verkaufst du zuerst den jüngsten Topf. Innerhalb dieses Topfs gilt weiterhin FIFO."
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] leading-tight">
                {formatEuro(fifoSim.splitTaxRounded)}
              </p>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/60">
                {activeMode === 'net'
                  ? `Verkauf ${formatEuro(fifoSim.splitGrossRounded)} · Ø\u00a0${formatPercent(fifoSim.splitRealizedGainPct, 1, 1)}`
                  : `Netto ${formatEuro(fifoSim.splitNetRounded)} · Ø\u00a0${formatPercent(fifoSim.splitRealizedGainPct, 1, 1)}`}
              </p>
            </div>
          </div>

          {/* Kompakter Zinseszins-Wert der Stundung */}
          <div className={`${SURFACE_DATA} ${STATUS_POSITIVE.border} p-3.5 space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${STATUS_POSITIVE.text}`}>
                    Zinseszins-Wert ({activeRemainingYears}&nbsp;J.)
                  </p>
                  <InfoTooltip
                    title="Echter Zusatz-Gewinn nach späterer Steuer"
                    text="Die heute gestundete Steuer wirkt wie ein zinsloses Darlehen vom Finanzamt: Am Ende zahlst du zwar die gestundete Steuer sowie die Steuer auf den neuen Zuwachs nach – der verbleibende Netto-Zinseszins gehört aber dauerhaft dir!"
                  />
                </div>
                <p className="text-[10.5px] text-[#efe7dd]/55">
                  echter Zusatz-Gewinn nach späterer Steuer
                </p>
              </div>
              <p className={`shrink-0 font-serif-elegant text-xl font-bold ${STATUS_POSITIVE.text}`}>
                +{formatEuro(fifoSim.compoundingNetBonus)}
              </p>
            </div>

            <div className="wb-no-print flex min-h-[38px] items-center gap-2.5 rounded-xl border border-white/10 bg-[#0b0b0b] px-2.5">
              <span className="shrink-0 text-[10.5px] text-[#efe7dd]/60">5 J.</span>
              <input
                type="range"
                min={5}
                max={30}
                step={1}
                aria-label="Weitere Laufzeit der Steuerstundung in Jahren"
                value={activeRemainingYears}
                onChange={(e) =>
                  patchFifo({ taxFifoRemainingYears: Number(e.target.value) })
                }
                className="wb-slider flex-1"
                style={{
                  background: `linear-gradient(to right, #7ab093 0%, #7ab093 ${((activeRemainingYears - 5) / 25) * 100}%, #222222 ${((activeRemainingYears - 5) / 25) * 100}%, #222222 100%)`,
                }}
              />
              <span className="shrink-0 text-[10.5px] text-[#efe7dd]/60">30 J.</span>
            </div>

            {fifoSim.savedTaxRounded > 0 ? (
              <details className="group text-[11px] text-[#efe7dd]/70">
                <summary className="flex cursor-pointer list-none items-center justify-between py-0.5 text-[11px] font-medium text-[#7ab093]">
                  <span>Rechnung anzeigen (Brutto ca. {formatEuro(fifoSim.compoundingGross)})</span>
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                </summary>
                <div className="mt-1.5 space-y-1 rounded-xl border border-white/[0.07] bg-[#11100f] px-2.5 py-2 leading-snug">
                  <div className="flex items-center justify-between gap-2 text-[#efe7dd]/80">
                    <span>Brutto nach {activeRemainingYears}&nbsp;J.:</span>
                    <strong className="text-[#efe7dd]">ca. {formatEuro(fifoSim.compoundingGross)}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[#efe7dd]/65">
                    <span>&minus; Steuerschuld (Original):</span>
                    <span>&minus;{formatEuro(fifoSim.savedTaxRounded)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[#efe7dd]/65">
                    <span>&minus; Steuer auf Zuwachs ({formatPercent(fifoSim.effTaxRatePct, 2, 2)}):</span>
                    <span>&minus;{formatEuro(fifoSim.compoundingTaxOnGrowth)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-1 font-bold">
                    <span className="text-[#efe7dd]">= Echter Netto-Vorteil:</span>
                    <span className={STATUS_POSITIVE.text}>+{formatEuro(fifoSim.compoundingNetBonus)}</span>
                  </div>
                </div>
              </details>
            ) : (
              <p className="text-[11px] leading-snug text-[#efe7dd]/65">
                Aktiviere oben einen Split-Rhythmus, um den Zinseszins-Effekt zu berechnen.
              </p>
            )}
          </div>
        </div>

        {/* 1b. Desktop (lg+) & Druck: Die 4 klaren Ergebnis-Karten (unverändert) */}
        <div className="hidden lg:grid print:grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 tabular-nums">
          {/* Karte 1: Steuerlast · 1 Depot (FIFO) */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Steuerlast · 1 Depot (FIFO)
                </p>
                <InfoTooltip
                  title="1 Depot (Klassisches FIFO)"
                  text="In einem einzigen ETF-Topf gilt gesetzlich First-In, First-Out: Deine allerersten Sparjahre mit dem höchsten aufgelaufenen Gewinnanteil werden zuerst verkauft."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] wb-print-ink">
                {formatEuro(fifoSim.fifoTaxRounded)}
              </p>
            </div>
            <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70">
              {activeMode === 'net' ? (
                <>
                  <p>
                    nötiger Verkauf:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(fifoSim.fifoGrossRounded)}
                    </strong>
                  </p>
                  <p>
                    auf Konto:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(fifoSim.fifoNetRounded)}
                    </strong>
                  </p>
                </>
              ) : (
                <>
                  <p>
                    auf Konto netto:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(fifoSim.fifoNetRounded)}
                    </strong>
                  </p>
                  <p className="text-[#efe7dd]/55">
                    älteste Tranchen zuerst (Ø {formatPercent(fifoSim.fifoRealizedGainPct, 1, 1)} Gewinn)
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Karte 2: Steuerlast · Splitting ({n} Töpfe) */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/35 p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a]">
                  Steuerlast · Splitting ({fifoSim.bucketCount}{' '}
                  {fifoSim.bucketCount === 1 ? 'Topf' : 'Töpfe'})
                </p>
                <InfoTooltip
                  title="Steuerlast mit Depot-Splitting"
                  text="Durch getrennte ETF-Töpfe (oder einen Teildepotübertrag vor dem Verkauf) verkaufst du zuerst den jüngsten Topf. Innerhalb dieses Topfs gilt weiterhin FIFO."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] wb-print-ink">
                {formatEuro(fifoSim.splitTaxRounded)}
              </p>
            </div>
            <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70">
              {activeMode === 'net' ? (
                <>
                  <p>
                    nötiger Verkauf:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(fifoSim.splitGrossRounded)}
                    </strong>
                  </p>
                  <p>
                    auf Konto:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(fifoSim.splitNetRounded)}
                    </strong>{' '}
                    <span className="text-[#efe7dd]/55">(jüngster Topf zuerst)</span>
                  </p>
                </>
              ) : (
                <>
                  <p>
                    auf Konto netto:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(fifoSim.splitNetRounded)}
                    </strong>
                  </p>
                  <p className="text-[#efe7dd]/55">
                    jüngster Topf zuerst verkauft (Ø {formatPercent(fifoSim.splitRealizedGainPct, 1, 1)} Gewinn)
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Karte 3: Steuerstundung heute */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/45 p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a]">
                  Steuerstundung heute
                </p>
                <InfoTooltip
                  title="Steuerstundung ≠ Steuerlöschung"
                  text="Die Steuer auf deine älteren, gewinnreichen Anteile wird nicht gelöscht, sondern in die Zukunft verschoben. Solange diese Euro nicht ans Finanzamt abfließen, arbeiten sie wie ein zinsloses Darlehen in deinem Depot weiter."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#e0937a] wb-print-accent">
                +{formatEuro(fifoSim.savedTaxRounded)}
              </p>
            </div>
            <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px]">
              <p className="font-semibold text-[#d8a47f]">
                Verschoben, nicht gelöscht!
              </p>
              <p className="text-[#efe7dd]/65 leading-snug">
                Bleiben heute in deinem Depot investiert statt sofort ans Finanzamt zu fließen.
              </p>
            </div>
          </div>

          {/* Karte 4: Zinseszins-Wert der Stundung (kompakt, exakt gleich hoch wie Karten 1–3!) */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} ${STATUS_POSITIVE.border} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className={`text-[10.5px] font-semibold uppercase tracking-wider ${STATUS_POSITIVE.text}`}>
                  Zinseszins-Wert der Stundung
                </p>
                <InfoTooltip
                  title="Echter Zusatz-Gewinn nach späterer Steuer"
                  text="Die heute gestundete Steuer wirkt wie ein zinsloses Darlehen vom Finanzamt: Am Ende zahlst du zwar die gestundete Steuer sowie die Steuer auf den neuen Zuwachs nach – der verbleibende Netto-Zinseszins gehört aber dauerhaft dir!"
                />
              </div>
              <p className={`mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold ${STATUS_POSITIVE.text}`}>
                +{formatEuro(fifoSim.compoundingNetBonus)}
              </p>
            </div>
            <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px]">
              <p className="font-semibold text-[#7ab093]">
                Nach {activeRemainingYears}{'\u00a0'}Jahren · nach Steuer
              </p>
              <p className="text-[#efe7dd]/65 leading-snug">
                {fifoSim.savedTaxRounded > 0
                  ? 'Echter Netto-Zusatzgewinn aus der zinslosen Steuerstundung.'
                  : 'Aktiviere oben einen Split-Rhythmus für den Stundungs-Effekt.'}
              </p>
            </div>
          </div>
        </div>

        {/* Desktop (lg+): Schlankes Laufzeit-Slider-Band direkt unter den 4 gleich hohen KPI-Karten */}
        <div className="hidden lg:flex print:flex flex-col xl:flex-row xl:items-center justify-between gap-3 rounded-xl border border-[#7ab093]/25 bg-[#121110] px-4 py-3 text-[11px] tabular-nums">
          <div className="flex items-center gap-3 shrink-0 xl:w-[300px]">
            <span className="text-[#efe7dd]/75 whitespace-nowrap">
              Weitere Laufzeit: <strong className="text-[#efe7dd]">{activeRemainingYears}{'\u00a0'}Jahre</strong>
            </span>
            <div className="wb-no-print flex flex-1 min-w-[120px] items-center">
              <input
                type="range"
                min={5}
                max={30}
                step={1}
                aria-label="Weitere Laufzeit der Steuerstundung in Jahren"
                value={activeRemainingYears}
                onChange={(e) =>
                  patchFifo({ taxFifoRemainingYears: Number(e.target.value) })
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #7ab093 0%, #7ab093 ${((activeRemainingYears - 5) / 25) * 100}%, #222222 ${((activeRemainingYears - 5) / 25) * 100}%, #222222 100%)`,
                }}
              />
            </div>
          </div>
          {fifoSim.savedTaxRounded > 0 ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#efe7dd]/70">
              <span className="whitespace-nowrap">
                Brutto nach {activeRemainingYears}{'\u00a0'}J.:{' '}
                <strong className="text-[#efe7dd]">ca. {formatEuro(fifoSim.compoundingGross)}</strong>
              </span>
              <span className="text-[#efe7dd]/30">→</span>
              <span className="whitespace-nowrap">
                &minus;Steuerschuld <strong className="text-[#efe7dd]/90">{formatEuro(fifoSim.savedTaxRounded)}</strong>
              </span>
              <span className="text-[#efe7dd]/30">→</span>
              <span className="whitespace-nowrap">
                &minus;Steuer Zuwachs ({formatPercent(fifoSim.effTaxRatePct, 2, 2)}){' '}
                <strong className="text-[#efe7dd]/90">{formatEuro(fifoSim.compoundingTaxOnGrowth)}</strong>
              </span>
              <span className="text-[#efe7dd]/30">→</span>
              <span className="whitespace-nowrap font-bold text-[#efe7dd]">
                = Netto{' '}
                <span className={STATUS_POSITIVE.text}>+{formatEuro(fifoSim.compoundingNetBonus)}</span>
              </span>
            </div>
          ) : (
            <p className="text-[#efe7dd]/65">
              Aktiviere oben einen Split-Rhythmus (z.{'\u00a0'}B. Alle 10{'\u00a0'}Jahre), um den Zinseszins-Effekt der Stundung zu berechnen.
            </p>
          )}
        </div>

        {/* 2. Aufgewerteter Tranchen-Balkenchart mit Topf-Klammern & Hover-/Tap-Cursor */}
        <div id="fifo-tranche-chart" className="space-y-3 pt-1 scroll-mt-28">
          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2 text-[11px]">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 lg:flex lg:flex-wrap lg:items-center lg:gap-x-4 lg:gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/85 whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#e5dcd0]" />
                <span className="lg:hidden">Einzahlung (frei)</span>
                <span className="hidden lg:inline">Einzahlung (steuerfrei)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#e0937a] whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#e0937a]" />
                <span className="lg:hidden">Gewinn (steuerpfl.)</span>
                <span className="hidden lg:inline">Gewinnanteil (steuerpflichtig)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75 whitespace-nowrap">
                <span className="h-1 w-3.5 shrink-0 rounded-full bg-[#efe7dd]" />
                <span>1-Depot-FIFO</span>
              </span>
              {activeSplitYears > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#7ab093] whitespace-nowrap">
                  <span className="h-1 w-3.5 shrink-0 rounded-full bg-[#7ab093]" />
                  <span>Split-Verkauf</span>
                </span>
              )}
            </div>
            <span className="text-[#efe7dd]/65 tabular-nums">
              Depot gesamt: <strong className="text-[#efe7dd]">{formatEuro(fifoSim.totalValue)}</strong>
            </span>
          </div>

          {/* Gleich breite Topf-Chips (anklickbar) + dezente Haarlinie exakt über den proportionalen Balken-Segmenten */}
          <div className="space-y-2">
            <div
              className={
                fifoSim.bucketCount > 3
                  ? 'wb-no-print flex gap-1.5 overflow-x-auto pb-0.5'
                  : `wb-no-print grid gap-1.5 ${
                      fifoSim.bucketCount === 1
                        ? 'grid-cols-1'
                        : fifoSim.bucketCount === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-3'
                    }`
              }
            >
              {fifoSim.buckets.map((b) => {
                const isSplitActive = activeSplitYears > 0 && b.splitSoldEuro > 0.5;
                const isChipFocused =
                  focusedTranche?.bucketIdx === b.bucketIdx;
                return (
                  <button
                    key={b.bucketIdx}
                    type="button"
                    onClick={() => setPinnedYearNum(b.firstYear)}
                    title={`Topf ${b.bucketNum} (${b.rangeLabel}) · Wert: ${formatEuro(b.value)} · Gewinnanteil: ${formatPercent(b.gainRatioPct, 1, 1)}`}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 py-1 text-center tabular-nums transition cursor-pointer ${
                      fifoSim.bucketCount > 3 ? 'shrink-0 min-w-[92px]' : 'min-w-0'
                    } ${
                      isSplitActive
                        ? isChipFocused
                          ? 'border-[#7ab093] bg-[#7ab093]/[0.16] text-[#efe7dd]'
                          : 'border-[#7ab093]/50 bg-[#7ab093]/[0.08] text-[#efe7dd] hover:border-[#7ab093]'
                        : isChipFocused
                          ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.12] text-[#efe7dd]'
                          : 'border-white/[0.10] bg-[#161413] text-[#efe7dd]/80 hover:border-[#e0937a]/45'
                    }`}
                  >
                    <span className="text-[11px] font-semibold leading-tight whitespace-nowrap">
                      Topf {b.bucketNum}
                    </span>
                    <span className="text-[10px] font-normal text-[#efe7dd]/65 leading-tight whitespace-nowrap">
                      {b.rangeLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-end gap-1.5 sm:gap-2">
              <div className="w-10 sm:w-14 shrink-0" />
              <div className="flex flex-1 min-w-0 gap-0.5">
                {fifoSim.buckets.map((b) => {
                  const widthPct = (b.trancheCount / fifoSim.tranches.length) * 100;
                  const isSplitActive = activeSplitYears > 0 && b.splitSoldEuro > 0.5;
                  const useShortHairlineLabel = b.trancheCount < 4;
                  return (
                    <div
                      key={`line-${b.bucketIdx}`}
                      style={{ width: `${widthPct}%` }}
                      className={`min-w-0 overflow-hidden rounded-t-sm border-t border-x px-0.5 pt-0.5 text-center leading-none tabular-nums ${
                        isSplitActive
                          ? 'border-[#7ab093]/60 text-[#7ab093]'
                          : 'border-[#e0937a]/35 text-[#efe7dd]/55'
                      }`}
                    >
                      <span className="block truncate text-[9px] font-semibold leading-tight">
                        {useShortHairlineLabel ? `T${b.bucketNum}` : `Topf ${b.bucketNum}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* SVG Tranchen-Balkenchart + HTML-Y-Achse (k €) */}
          <div className="flex items-stretch gap-1.5 sm:gap-2">
            <div className="flex w-10 sm:w-14 shrink-0 flex-col justify-between py-1 text-right text-[10px] text-[#efe7dd]/60 tabular-nums">
              {[...fifoSim.yAxis.ticks].reverse().map((tick) => (
                <span key={tick} className="leading-none">
                  {formatAxisEuro(tick)}
                </span>
              ))}
            </div>

            <div
              className="relative flex-1 h-48 sm:h-56 min-w-0"
              onMouseLeave={() => setHoveredYearNum(null)}
            >
              <svg
                viewBox="0 0 600 186"
                preserveAspectRatio="none"
                className="block h-full w-full"
                role="img"
                aria-label="Jährliche ETF-Tranchen mit Einzahlungs- und Gewinnanteil sowie Topf-Grenzen"
              >
                {/* Horizontale Hilfslinien */}
                {fifoSim.yAxis.ticks.map((tick) => {
                  const y = 168 - (tick / fifoSim.yAxis.max) * 162;
                  return (
                    <line
                      key={tick}
                      x1={0}
                      x2={600}
                      y1={y}
                      y2={y}
                      stroke="rgba(255,255,255,0.07)"
                      strokeWidth={1}
                    />
                  );
                })}

                {/* Vertikale Topf-Trennlinien */}
                {activeSplitYears > 0 &&
                  fifoSim.tranches.map((t, idx) => {
                    if (idx === 0) return null;
                    const prev = fifoSim.tranches[idx - 1];
                    if (prev.bucketIdx === t.bucketIdx) return null;
                    const x = (idx / fifoSim.tranches.length) * 600;
                    return (
                      <line
                        key={`div-${t.yearNum}`}
                        x1={x}
                        x2={x}
                        y1={2}
                        y2={182}
                        stroke="rgba(224,147,122,0.42)"
                        strokeWidth={1.5}
                        strokeDasharray="3 3"
                      />
                    );
                  })}

                {/* Tranchen-Balken */}
                {fifoSim.tranches.map((t, idx) => {
                  const slot = 600 / fifoSim.tranches.length;
                  const bw = Math.max(3.5, slot * 0.72);
                  const bx = idx * slot + (slot - bw) / 2;
                  const costH = (t.cost / fifoSim.yAxis.max) * 162;
                  const gainH = (t.gain / fifoSim.yAxis.max) * 162;
                  const fifoSold = fifoSim.fifoRes.soldByYear.get(t.yearNum) ?? 0;
                  const splitSold = fifoSim.splitRes.soldByYear.get(t.yearNum) ?? 0;
                  const isFifo = fifoSold > 0.5;
                  const isSplit = splitSold > 0.5;
                  const isFocused = activeFocusYear === t.yearNum;
                  const barOpacity = isFocused
                    ? 1
                    : isFifo || isSplit
                      ? 0.94
                      : 0.44;

                  return (
                    <g
                      key={t.yearNum}
                      onMouseEnter={() => setHoveredYearNum(t.yearNum)}
                      onClick={() =>
                        setPinnedYearNum((prev) =>
                          prev === t.yearNum ? null : t.yearNum
                        )
                      }
                      className="cursor-pointer"
                    >
                      {/* Fokus-Hintergrundstreifen */}
                      {isFocused && (
                        <rect
                          x={idx * slot}
                          y={2}
                          width={slot}
                          height={168}
                          fill="rgba(224,147,122,0.12)"
                        />
                      )}

                      {/* Einzahlung (unten, Creme) */}
                      <rect
                        x={bx}
                        y={168 - costH}
                        width={bw}
                        height={Math.max(0.5, costH)}
                        fill="#e5dcd0"
                        opacity={barOpacity}
                      />

                      {/* Gewinnanteil (oben drauf, Kupfer) */}
                      <rect
                        x={bx}
                        y={168 - costH - gainH}
                        width={bw}
                        height={Math.max(0, gainH)}
                        fill="#e0937a"
                        opacity={barOpacity}
                      />

                      {/* Fokus-Kontur */}
                      {isFocused && (
                        <rect
                          x={bx - 0.8}
                          y={Math.max(1, 168 - costH - gainH - 0.8)}
                          width={bw + 1.6}
                          height={costH + gainH + 1.6}
                          fill="none"
                          stroke="#efe7dd"
                          strokeWidth={1.3}
                        />
                      )}

                      {/* Verkaufsmarkierung unten: Zeile 1 = 1-Depot-FIFO (Creme), Zeile 2 = Split (Salbei) */}
                      {isFifo && (
                        <rect
                          x={bx}
                          y={172}
                          width={bw}
                          height={3.5}
                          rx={1}
                          fill="#efe7dd"
                        />
                      )}
                      {isSplit && activeSplitYears > 0 && (
                        <rect
                          x={bx}
                          y={178}
                          width={bw}
                          height={3.5}
                          rx={1}
                          fill="#7ab093"
                        />
                      )}

                      {/* Volle unsichtbare Klick-/Hover-Fläche pro Jahrgang */}
                      <rect
                        x={idx * slot}
                        y={0}
                        width={slot}
                        height={186}
                        fill="transparent"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* HTML-X-Achsen-Zeile */}
          {/* Mobil (< lg): 1 saubere Zeile + zentrierter Tipp-Hinweis darunter */}
          <div className="lg:hidden print:hidden space-y-1 pl-[46px] sm:pl-16 text-[10.5px] text-[#efe7dd]/60 tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span>
                {activeIncludeStartCap && fundamentEtfStartCapital > 0
                  ? 'J0 (Alt) · J1'
                  : 'Jahr 1 (älteste)'}
              </span>
              <span>Jahr {fifoSim.years} (jüngste)</span>
            </div>
            <p className="text-center text-[10px] text-[#efe7dd]/45">
              Balken antippen für Jahres-Details
            </p>
          </div>
          {/* Desktop (lg+): unverändert */}
          <div className="hidden lg:flex print:flex flex-wrap items-center justify-between gap-2 pl-14 sm:pl-16 text-[10.5px] text-[#efe7dd]/60 tabular-nums">
            <span>
              {activeIncludeStartCap && fundamentEtfStartCapital > 0
                ? 'J0 (Altbestand) · J1'
                : 'Jahr 1 (älteste Tranche)'}
            </span>
            <span className="text-[#efe7dd]/50">
              Balken berühren oder anklicken für Jahres-Details
            </span>
            <span>Jahr {fifoSim.years} (jüngste Tranche)</span>
          </div>

          {/* Interaktive Fokuszeile (Hover-/Tap-Cursor) */}
          {focusedTrancheSummary && (
            <>
              {/* Mobil (< lg): kompakt auf 2 sauberen Zeilen + Status-Pill */}
              <div className={`${SURFACE_LEDGER} lg:hidden print:hidden px-3 py-2.5 space-y-1.5 text-[11.5px] tabular-nums`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#e0937a] truncate">
                    {focusedTrancheSummary.yearLabel} · Topf{' '}
                    {focusedTrancheSummary.bucketNum}
                  </span>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ${
                      getStatusTokens(focusedTrancheSummary.statusTone).pill
                    }`}
                  >
                    {focusedTrancheSummary.shortStatusText}
                  </span>
                </div>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#efe7dd]/75 leading-snug">
                  <span>
                    Eingezahlt{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(focusedTrancheSummary.costRounded)}
                    </strong>
                  </span>
                  <span className="text-[#efe7dd]/30">·</span>
                  <span>
                    Gewinn{' '}
                    <strong className="text-[#e0937a]">
                      {formatEuro(focusedTrancheSummary.gainRounded)}
                    </strong>{' '}
                    ({formatPercent(focusedTrancheSummary.gainPct, 1, 1)})
                  </span>
                  <span className="text-[#efe7dd]/30">·</span>
                  <span>
                    Wert{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(focusedTrancheSummary.valRounded)}
                    </strong>
                  </span>
                </p>
              </div>
              {/* Desktop (lg+): unverändert */}
              <div className={`${SURFACE_LEDGER} hidden lg:block print:block px-3.5 py-3 text-xs tabular-nums`}>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-bold text-[#e0937a]">
                      {focusedTrancheSummary.yearLabel} · Topf{' '}
                      {focusedTrancheSummary.bucketNum}
                    </span>
                    <span className="text-[#efe7dd]/30">|</span>
                    <span className="text-[#efe7dd]/80">
                      Eingezahlt:{' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(focusedTrancheSummary.costRounded)}
                      </strong>
                    </span>
                    <span className="text-[#efe7dd]/30">|</span>
                    <span className="text-[#efe7dd]/80">
                      Gewinn:{' '}
                      <strong className="text-[#e0937a]">
                        {formatEuro(focusedTrancheSummary.gainRounded)}
                      </strong>{' '}
                      ({formatPercent(focusedTrancheSummary.gainPct, 1, 1)})
                    </span>
                    <span className="text-[#efe7dd]/30">|</span>
                    <span className="text-[#efe7dd]/80">
                      Wert:{' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(focusedTrancheSummary.valRounded)}
                      </strong>
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      getStatusTokens(focusedTrancheSummary.statusTone).pill
                    }`}
                  >
                    <span>Status: {focusedTrancheSummary.statusText}</span>
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* 3. Kompakte Topf-Übersicht (pro Topf: Zeitraum · Wert · Gewinnanteil % · wie viel % verkauft wird) */}
        <div className="space-y-2.5 border-t border-white/[0.09] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#efe7dd]/85">
                Topf-Übersicht ({fifoSim.bucketCount}{' '}
                {fifoSim.bucketCount === 1 ? 'Topf' : 'Töpfe'})
              </h4>
              <InfoTooltip
                title="Warum wird z. B. Jahr 11 in Topf 2 mitverkauft?"
                text="Beim Splitting verkaufst du zuerst den jüngsten Topf (z. B. Topf 3 · J21–25). Reicht dessen Wert für deine Entnahme nicht ganz aus, greift du auf den nächstjüngeren Topf (Topf 2 · J11–20) zu – und innerhalb von Topf 2 verkauft die Bank gesetzlich nach FIFO zuerst das älteste Jahr dieses Topfs (Jahr 11)!"
              />
            </div>
            <span className="text-[11px] text-[#efe7dd]/60 tabular-nums">
              Verkaufs-Reihenfolge im Split:{' '}
              {fifoSim.bucketCount <= 3
                ? Array.from(
                    { length: fifoSim.bucketCount },
                    (_, i) => `Topf ${fifoSim.bucketCount - i}`
                  ).join(' → ')
                : `Topf ${fifoSim.bucketCount} → … → Topf 1 (jüngster zuerst)`}
            </span>
          </div>

          {/* Mobil (< md): kompakte Topf-Karten ohne horizontales Scrollen */}
          <div className="md:hidden rounded-xl border border-white/[0.08] bg-[#121110] divide-y divide-white/[0.06] tabular-nums">
            {fifoSim.buckets.map((b) => {
              const splitTouched = b.splitSoldPct > 0.05;
              return (
                <div
                  key={b.bucketIdx}
                  className={`px-3.5 py-2.5 space-y-1 text-xs ${
                    splitTouched && activeSplitYears > 0 ? 'bg-[#7ab093]/[0.05]' : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#efe7dd]">
                      Topf {b.bucketNum}{' '}
                      <span className="font-normal text-[#efe7dd]/60">
                        · {b.rangeLabel}
                      </span>
                    </span>
                    <span className="font-bold text-[#efe7dd] whitespace-nowrap">
                      {formatEuro(b.value)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/65">
                    <span>
                      Gewinnanteil:{' '}
                      <strong
                        className={
                          b.gainRatioPct < 30 ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                        }
                      >
                        {formatPercent(b.gainRatioPct, 1, 1)}
                      </strong>
                    </span>
                    <span>
                      FIFO:{' '}
                      {b.fifoSoldPct > 0.05
                        ? `${formatPercent(b.fifoSoldPct, 1, 0)} (${formatEuro(b.fifoSoldEuro)})`
                        : '0\u00a0%'}
                    </span>
                  </div>
                  <div className="text-[11px]">
                    <span className="text-[#efe7dd]/55">Splitting: </span>
                    <strong
                      className={
                        splitTouched ? STATUS_POSITIVE.text : 'text-[#efe7dd]/50 font-medium'
                      }
                    >
                      {b.splitSoldPct > 0.05
                        ? `${formatPercent(b.splitSoldPct, 1, 0)} (${formatEuro(b.splitSoldEuro)})`
                        : '0\u00a0% (geschont)'}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121110]">
            <table className="w-full border-collapse text-xs tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.08] text-left text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55">
                  <th className="py-2.5 pl-3.5 pr-2 font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span>Topf &amp; Zeitraum</span>
                      <InfoTooltip
                        title="Topf & Zeitraum"
                        text="Ein Topf ist ein eigener ETF (eigene ISIN) oder ein separates Depot, das in diesem Zeitraum bespart wurde."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>Topf-Wert</span>
                      <InfoTooltip
                        title="Topf-Wert"
                        text="Heutiger Gesamtwert aller Anteile in diesem Topf (Einzahlung + Wertzuwachs)."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>Gewinnanteil</span>
                      <InfoTooltip
                        title="Gewinnanteil"
                        text="Wie viel Prozent des Topfs reiner Gewinn sind — nur auf diesen Gewinnanteil fällt Steuer an."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>1-Depot (FIFO)</span>
                      <InfoTooltip
                        title="1-Depot (FIFO)"
                        text="Anteil & Euro, die verkauft werden, wenn alles in einem einzigen Depot liegt (älteste Stücke zuerst)."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 pl-2 pr-3.5 text-right font-semibold text-[#7ab093] whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>Splitting-Verkauf</span>
                      <InfoTooltip
                        title="Splitting-Verkauf"
                        text="Anteil & Euro, die verkauft werden, wenn du gezielt den jüngsten Topf zuerst verkaufst."
                      />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {fifoSim.buckets.map((b) => {
                  const splitTouched = b.splitSoldPct > 0.05;
                  return (
                    <tr
                      key={b.bucketIdx}
                      className={splitTouched && activeSplitYears > 0 ? 'bg-[#7ab093]/[0.05]' : ''}
                    >
                      <td className="py-2.5 pl-3.5 pr-2 font-semibold text-[#efe7dd] whitespace-nowrap">
                        Topf {b.bucketNum}{' '}
                        <span className="font-normal text-[#efe7dd]/60">
                          · {b.rangeLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#efe7dd] whitespace-nowrap">
                        {formatEuro(b.value)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-medium whitespace-nowrap ${
                          b.gainRatioPct < 30 ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                        }`}
                      >
                        {formatPercent(b.gainRatioPct, 1, 1)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-[#efe7dd]/70 whitespace-nowrap">
                        {b.fifoSoldPct > 0.05
                          ? `${formatPercent(b.fifoSoldPct, 1, 0)} (${formatEuro(b.fifoSoldEuro)})`
                          : '0\u00a0%'}
                      </td>
                      <td
                        className={`py-2.5 pl-2 pr-3.5 text-right font-semibold whitespace-nowrap ${
                          splitTouched ? STATUS_POSITIVE.text : 'text-[#efe7dd]/50'
                        }`}
                      >
                        {b.splitSoldPct > 0.05
                          ? `${formatPercent(b.splitSoldPct, 1, 0)} (${formatEuro(b.splitSoldEuro)})`
                          : '0\u00a0% (geschont)'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. 2-Zeilen-Vergleich: Wie umsetzen? (Weg 1 vs. Weg 2 Teildepotübertrag) */}
        <div className="space-y-3 border-t border-white/[0.09] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#efe7dd]/85">
                Wie in der Praxis umsetzen? (2 legale Wege zum gleichen Ergebnis)
              </h4>
              <InfoTooltip
                title="Zwei Wege für die Verkaufs-Reihenfolge"
                text="Beide Varianten trennen ältere und jüngere Tranchen legal nach deutschem Steuerrecht. Du kannst deinen bevorzugten Weg hier für dein Workbook markieren."
              />
            </div>
            <span className="text-[11px] text-[#efe7dd]/55">
              Bevorzugte Umsetzung antippen
            </span>
          </div>

          {/* Mobil (< lg): kompakte Auswahl-Karten, Details nur für den aktiven Weg */}
          <div className="lg:hidden print:hidden space-y-2.5">
            {/* Weg 1 Mobil */}
            <div
              className={`rounded-2xl border p-3.5 transition-colors space-y-2 ${
                activeStrategy === 'multiEtf'
                  ? 'border-[#e0937a]/50 bg-[#1a1513]'
                  : 'border-white/[0.09] bg-[#141312]'
              }`}
            >
              <button
                type="button"
                aria-pressed={activeStrategy === 'multiEtf'}
                onClick={() => patchFifo({ taxFifoStrategy: 'multiEtf' })}
                className="flex min-h-[56px] w-full items-start justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
                    <Layers className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
                      {activeTfsPct === 0
                        ? 'Weg 1 · ISIN-Wechsel'
                        : 'Weg 1 · Im Sparplan'}
                    </span>
                    <h5 className="font-serif-elegant text-[15px] leading-snug font-semibold text-[#efe7dd]">
                      {activeTfsPct === 0
                        ? 'Bei Einzelaktien Zweit-Depot'
                        : 'Mehrere baugleiche ETFs'}
                    </h5>
                    {activeStrategy !== 'multiEtf' && (
                      <p className="text-[11px] leading-snug text-[#efe7dd]/60">
                        {activeTfsPct === 0
                          ? 'Aktien teilen dieselbe ISIN — Trennung per Übertrag.'
                          : activeSplitYears > 0
                            ? `Alle ${activeSplitYears}\u00a0J. Sparplan auf neue ISIN wechseln.`
                            : 'In festen Intervallen auf neue ETF-ISIN wechseln.'}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                    activeStrategy === 'multiEtf'
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/55'
                  }`}
                >
                  {activeStrategy === 'multiEtf' ? 'Merkzettel ✓' : 'Wählen'}
                </span>
              </button>

              {activeStrategy === 'multiEtf' && (
                <div className="border-t border-white/[0.07] pt-2.5">
                  {activeTfsPct === 0 ? (
                    <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                      Bei Einzelaktien nutzt du in der Regel{' '}
                      <strong className="text-[#efe7dd]">
                        Weg 2 (Teildepotübertrag)
                      </strong>{' '}
                      — denn dieselbe Aktie hat immer dieselbe ISIN (Zweit-Depot nötig, um alte Tranchen sauber abzutrennen). Lediglich bei Anleihe- oder Geldmarkt-ETFs lässt sich{' '}
                      {activeSplitYears > 0
                        ? `alle ${activeSplitYears}\u00a0Jahre`
                        : 'in festen Intervallen'}{' '}
                      auf eine andere ISIN wechseln.
                    </p>
                  ) : (
                    <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                      {activeSplitYears > 0
                        ? `Alle ${activeSplitYears}\u00a0Jahre`
                        : 'In festen Intervallen (z.\u00a0B. alle 10\u00a0Jahre)'}{' '}
                      den Sparplan auf einen anderen, baugleichen{' '}
                      {activeTfsPct === 15 ? 'Misch-ETF' : 'Aktien-ETF'} (andere ISIN / anderer Anbieter auf denselben Index) umstellen – die älteren ETFs bleiben im selben Depot ruhig liegen, der jüngste ETF wird bei Bedarf zuerst verkauft.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Weg 2 Mobil */}
            <div
              className={`rounded-2xl border p-3.5 transition-colors space-y-2.5 ${
                activeStrategy === 'transfer'
                  ? 'border-[#e0937a]/50 bg-[#1a1513]'
                  : 'border-white/[0.09] bg-[#141312]'
              }`}
            >
              <button
                type="button"
                aria-pressed={activeStrategy === 'transfer'}
                onClick={() => patchFifo({ taxFifoStrategy: 'transfer' })}
                className="flex min-h-[56px] w-full items-start justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
                    <ArrowLeftRight className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
                      Weg 2 · Mit nur 1 ETF
                    </span>
                    <h5 className="font-serif-elegant text-[15px] leading-snug font-semibold text-[#efe7dd]">
                      Teildepotübertrag aufs Zweit-Depot
                    </h5>
                    {activeStrategy !== 'transfer' && (
                      <p className="text-[11px] leading-snug text-[#efe7dd]/60">
                        Älteste Anteile weg-übertragen, jüngste zuerst verkaufen.
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                    activeStrategy === 'transfer'
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/55'
                  }`}
                >
                  {activeStrategy === 'transfer' ? 'Merkzettel ✓' : 'Wählen'}
                </span>
              </button>

              {activeStrategy === 'transfer' && (
                <div className="border-t border-white/[0.07] pt-2.5 space-y-2.5">
                  <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                    Nur 1 einzigen ETF besparen und vor einer geplanten Entnahme die <strong className="text-[#efe7dd]">ältesten</strong> Anteile per kostenfreiem Depotübertrag an ein Zweit-Depot schieben (denn FIFO gilt auch beim Übertrag!) → im Erst-Depot bleiben exakt die <strong className="text-[#efe7dd]">jüngsten</strong> Anteile zurück und werden zuerst verkauft!
                  </p>

                  <CompactWarningBanner
                    tone="hint"
                    summary="Nur unentgeltlich ohne Gläubigerwechsel übertragen"
                  >
                    Achte zwingend auf einen <strong>unentgeltlichen Übertrag ohne Gläubigerwechsel</strong> (beide Depots exakt auf denselben Inhaber, z.&nbsp;B. nicht Einzel- auf Gemeinschaftsdepot) – sonst wertet die Bank den Übertrag steuerlich als Verkauf!
                  </CompactWarningBanner>

                  {onNavigateTab && (
                    <div className="wb-no-print pt-0.5">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('entnahme')}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a] hover:bg-[#e0937a]/[0.18] hover:text-[#efe7dd] transition cursor-pointer"
                      >
                        <span>Weiter zu Entnahme &amp; Rente</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Desktop (lg+) & Druck: beide Karten vollständig offen (unverändert) */}
          <div className="hidden lg:grid print:grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {/* Weg 1: Mehrere baugleiche ETFs besparen */}
            <div
              className={`rounded-2xl border p-4 transition-colors space-y-2.5 ${
                activeStrategy === 'multiEtf'
                  ? 'border-[#e0937a]/50 bg-[#1a1513]'
                  : 'border-white/[0.09] bg-[#141312] hover:border-[#e0937a]/30'
              }`}
            >
              <button
                type="button"
                onClick={() => patchFifo({ taxFifoStrategy: 'multiEtf' })}
                className="flex min-h-[44px] w-full items-start justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
                    <Layers className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
                      {activeTfsPct === 0
                        ? 'Weg 1 · ISIN-Wechsel im Sparplan'
                        : 'Weg 1 · Im Sparplan vorsorgen'}
                    </span>
                    <h5 className="font-serif-elegant text-base font-semibold text-[#efe7dd]">
                      {activeTfsPct === 0
                        ? 'Bei Einzelaktien nur über Zweit-Depot'
                        : 'Mehrere baugleiche ETFs besparen'}
                    </h5>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    activeStrategy === 'multiEtf'
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/55'
                  }`}
                >
                  {activeStrategy === 'multiEtf' ? 'Merkzettel ✓' : 'Wählen'}
                </span>
              </button>
              {activeTfsPct === 0 ? (
                <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                  Bei Einzelaktien nutzt du in der Regel{' '}
                  <strong className="text-[#efe7dd]">
                    Weg 2 (Teildepotübertrag)
                  </strong>{' '}
                  — denn dieselbe Aktie hat immer dieselbe ISIN (Zweit-Depot nötig, um alte Tranchen sauber abzutrennen). Lediglich bei Anleihe- oder Geldmarkt-ETFs lässt sich{' '}
                  {activeSplitYears > 0
                    ? `alle ${activeSplitYears}\u00a0Jahre`
                    : 'in festen Intervallen'}{' '}
                  auf eine andere ISIN wechseln.
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                  {activeSplitYears > 0
                    ? `Alle ${activeSplitYears}\u00a0Jahre`
                    : 'In festen Intervallen (z.\u00a0B. alle 10\u00a0Jahre)'}{' '}
                  den Sparplan auf einen anderen, baugleichen{' '}
                  {activeTfsPct === 15 ? 'Misch-ETF' : 'Aktien-ETF'} (andere ISIN / anderer Anbieter auf denselben Index) umstellen – die älteren ETFs bleiben im selben Depot ruhig liegen, der jüngste ETF wird bei Bedarf zuerst verkauft.
                </p>
              )}
            </div>

            {/* Weg 2: Teildepotübertrag */}
            <div
              className={`rounded-2xl border p-4 transition-colors space-y-2.5 ${
                activeStrategy === 'transfer'
                  ? 'border-[#e0937a]/50 bg-[#1a1513]'
                  : 'border-white/[0.09] bg-[#141312] hover:border-[#e0937a]/30'
              }`}
            >
              <button
                type="button"
                onClick={() => patchFifo({ taxFifoStrategy: 'transfer' })}
                className="flex min-h-[44px] w-full items-start justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
                    <ArrowLeftRight className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
                      Weg 2 · Flexibel mit nur 1 ETF
                    </span>
                    <h5 className="font-serif-elegant text-base font-semibold text-[#efe7dd]">
                      Teildepotübertrag aufs Zweit-Depot
                    </h5>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    activeStrategy === 'transfer'
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/55'
                  }`}
                >
                  {activeStrategy === 'transfer' ? 'Merkzettel ✓' : 'Wählen'}
                </span>
              </button>
              <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                Nur 1 einzigen ETF besparen und vor einer geplanten Entnahme die <strong className="text-[#efe7dd]">ältesten</strong> Anteile per kostenfreiem Depotübertrag an ein Zweit-Depot schieben (denn FIFO gilt auch beim Übertrag!) → im Erst-Depot bleiben exakt die <strong className="text-[#efe7dd]">jüngsten</strong> Anteile zurück und werden zuerst verkauft!
              </p>

              <CompactWarningBanner
                tone="hint"
                summary="Nur unentgeltlich ohne Gläubigerwechsel übertragen"
              >
                Achte zwingend auf einen <strong>unentgeltlichen Übertrag ohne Gläubigerwechsel</strong> (beide Depots exakt auf denselben Inhaber, z.&nbsp;B. nicht Einzel- auf Gemeinschaftsdepot) – sonst wertet die Bank den Übertrag steuerlich als Verkauf!
              </CompactWarningBanner>

              {onNavigateTab && (
                <div className="wb-no-print pt-0.5">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('entnahme')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a] hover:bg-[#e0937a]/[0.18] hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    <span>Auszahlungsplan in Entnahme &amp; Rente weiterplanen</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 5. Ehrlicher Fuß-Hinweis zur Vorabpauschale & Modell-Einordnung */}
        <div className="space-y-2 border-t border-white/[0.09] pt-4 text-[11.5px] leading-relaxed text-[#efe7dd]/65">
          {/* Mobil (< lg): hinter 1 schlanker Zeile einklappbar */}
          <div className="lg:hidden print:hidden">
            <button
              type="button"
              aria-expanded={vpHintOpenMobile}
              onClick={() => setVpHintOpenMobile((prev) => !prev)}
              className="wb-no-print flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121110] px-3 py-2 text-left text-[11.5px] font-semibold text-[#efe7dd]/85 transition hover:border-[#e0937a]/40 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                <span>Hinweis zur Vorabpauschale</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
                  vpHintOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                }`}
              />
            </button>
            {vpHintOpenMobile && (
              <p className="mt-2 px-1 text-[11.5px] leading-relaxed text-[#efe7dd]/70">
                Bereits in früheren Jahren gezahlte Vorabpauschalen werden beim späteren Verkauf vom Broker automatisch vom Veräußerungsgewinn abgezogen (keine Doppelbesteuerung nach §&nbsp;19 InvStG) – sie schmälern aber unterwegs leicht den Zinseszins.
              </p>
            )}
          </div>
          {/* Desktop (lg+) & Druck: unverändert */}
          <p className="hidden lg:flex print:flex items-start gap-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>
              <strong className="text-[#efe7dd]/85">Hinweis zur Vorabpauschale:</strong>{' '}
              Bereits in früheren Jahren gezahlte Vorabpauschalen werden beim späteren Verkauf vom Broker automatisch vom Veräußerungsgewinn abgezogen (keine Doppelbesteuerung nach §&nbsp;19 InvStG) – sie schmälern aber unterwegs leicht den Zinseszins.
            </span>
          </p>
          <p className="wb-print-muted flex items-start gap-2 text-[11px] text-[#efe7dd]/55">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
            <span>
              Unverbindliche steuerliche Modellrechnung zur allgemeinen Finanzbildung (Stand 12/2026) – ersetzt keine individuelle Steuerberatung; verbindlich ist die Abrechnung deiner depotführenden Bank bzw. deines Steuerberaters.
            </span>
          </p>
        </div>
      </div>
      )}
        </>
      )}

      {/* ======================== ZONE 02 · VORABPAUSCHALE & CASH-BEDARF ======================== */}
      {isUnlocked && (activeViewMode === 'lots' ? (
        <MobileStickyResultBar
          key="sticky-zone-01-lots"
          visibleInZoneId="steuern-zone-01"
          hideWhenVisibleOrPassedSelector="#lot-kpi-stage, #lot-tranche-chart"
          hidden={lotTaxStundungRounded <= 0}
          eyebrow="Steuerstundung"
          value={`+${formatEuro(lotTaxStundungRounded)}`}
          tone="positive"
          actionLabel="Chart ↓"
          onAction={() => scrollToZoneWithOffset('lot-tranche-chart')}
        />
      ) : (
        <MobileStickyResultBar
          key="sticky-zone-01-sparplan"
          visibleInZoneId="steuern-zone-01"
          hideWhenVisibleOrPassedSelector="#fifo-kpi-stage, #fifo-tranche-chart"
          eyebrow="Steuerstundung"
          value={
            fifoSim.savedTaxRounded > 0
              ? `+${formatEuro(fifoSim.savedTaxRounded)}`
              : formatEuro(0)
          }
          tone={fifoSim.savedTaxRounded > 0 ? 'positive' : 'neutral'}
          actionLabel="Balken ↓"
          onAction={() => scrollToZoneWithOffset('fifo-tranche-chart')}
        />
      ))}
          </div>
        );
        if (!isUnlocked && LockedOverlay && onOpenAudit && onOpenCodeModal) {
          return (
            <LockedOverlay
              isUnlocked={false}
              title="Verkaufs-Reihenfolge klug steuern"
              description="Beim Verkaufen werden sonst zuerst deine ältesten Anteile mit dem größten Gewinn verkauft. Hier vergleichst du mehrere Töpfe und Teilüberträge, um unnötige frühe Steuerabzüge nach hinten zu verschieben."
              onOpenAudit={onOpenAudit}
              onOpenCodeModal={onOpenCodeModal}
              className="space-y-6"
            >
              {zone01Content}
            </LockedOverlay>
          );
        }
        return zone01Content;
      })()}
      </MobileZonePanel>

      <MobileZonePanel zoneId="steuern-zone-02" className="space-y-7 pb-6 lg:pb-0 print:pb-0">
      <ZoneHeader id="steuern-zone-02" num="02" title="Vorabpauschale & Cash-Bedarf" className="scroll-mt-24 pt-2" />

      {trackerTaxBridge && (
        <div className="wb-no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-[#e0937a]/35 bg-[#171312] px-4 py-3 text-xs text-[#efe7dd]/85 tabular-nums">
          <span className="leading-relaxed">
            Depot-Tracker:{' '}
            <strong className="text-[#efe7dd]">
              ca. {formatEuro(trackerTaxBridge.accEtfValueEuro)}
            </strong>{' '}
            in Thesaurierern (Acc) ·{' '}
            <strong className="text-[#efe7dd]">
              ca. {formatEuro(trackerTaxBridge.distEtfValueEuro)}
            </strong>{' '}
            in Ausschüttern (Dist · erw.{' '}
            <strong className="text-[#e0937a]">
              ca. {formatEuro(trackerTaxBridge.expectedDistAnnualEuro)}/J.
            </strong>
            ).
          </span>
          {trackerTaxBridge.accEtfValueEuro > 0 &&
            effectiveVpState.vpInputMode !== 'depot' && (
              <button
                type="button"
                onClick={() =>
                  handlePatchVp({
                    vpInputMode: 'depot',
                  })
                }
                className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 self-start sm:self-auto items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.14] px-3.5 text-xs font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
              >
                <span>Je ETF in Vorabpauschale öffnen</span>
              </button>
            )}
        </div>
      )}

      <MobileCollapsibleSection
        id="steuern-vp-mobile"
        eyebrow="02 · VORABPAUSCHALE"
        title="Vorabpauschale-Rechner 2026 & Freibetrags-Bedarf"
        summary={`nach Teilfr.: ca. ${formatEuro(vorabSimCurrent.afterTfsEuro)}/J.`}
        defaultOpenMobile
      >
      <VorabpauschaleCard
        vpState={effectiveVpState}
        onPatchVpState={handlePatchVp}
        kistPct={activeKiStPct}
        onChangeKiSt={handleSetKiSt}
        fundamentEtfStartCapital={fundamentEtfStartCapital}
        fundamentMonthlySavings={fundamentMonthlySavings}
        fundamentEtfAllocPct={fundamentEtfAllocPct}
        fundamentEtfReturnPct={fundamentEtfReturnPct}
        onJumpToZone03={() => scrollToZoneWithOffset('steuern-zone-03')}
        portfolioState={portfolioState}
        onNavigateToDepot={
          onNavigateTab ? () => onNavigateTab('depot') : undefined
        }
      />
      </MobileCollapsibleSection>
      <MobileStickyResultBar
        visibleInZoneId="steuern-zone-02"
        hideWhenVisibleOrPassedSelector="#vorab-result-overview"
        hidden={vorabSimCurrent.estimatedCashTaxEuro <= 0.5}
        eyebrow="Cash-Bedarf Jan."
        value={
          vorabSimCurrent.estimatedCashTaxEuro > 0.5
            ? `ca. ${formatEuro(Math.round(vorabSimCurrent.estimatedCashTaxEuro))}`
            : '0\u00a0€'
        }
        tone={
          vorabSimCurrent.estimatedCashTaxEuro > 500
            ? 'caution'
            : vorabSimCurrent.estimatedCashTaxEuro > 0.5
              ? 'copper'
              : 'positive'
        }
        actionLabel="Übersicht ↓"
        onAction={() => scrollToZoneWithOffset('vorab-result-overview')}
      />
      </MobileZonePanel>

      <MobileZonePanel zoneId="steuern-zone-03" className="space-y-7">
      {/* ======================== ZONE 03 · FREISTELLUNGSAUFTRAG, VERLUSTTÖPFE & SONDERREGELN ======================== */}
      <ZoneHeader id="steuern-zone-03" num="03" title="Freistellungsauftrag, Verlusttöpfe & Sonderregeln" className="scroll-mt-24 pt-2" />

      {(() => {
        const zone03Content = (
      <MobileCollapsibleSection
        id="steuern-pots-mobile"
        eyebrow="03 · FREIBETRAG & TÖPFE"
        title="Freibetrag, Verlusttöpfe & Anlage KAP"
        summary={`Pauschbetrag: ${formatEuro(effectiveVpState.vpAllowanceTotal)}/J.`}
        defaultOpenMobile
      >
      <TaxRulesAndPotsCard
        allowanceTotal={effectiveVpState.vpAllowanceTotal}
        onChangeAllowanceTotal={handleChangeAllowanceTotal}
        kistPct={activeKiStPct}
        suggestedCashInterestEuro={fundamentCashInterestEuro}
        suggestedVorabAfterTfsEuro={vorabSimCurrent.afterTfsEuro}
        fundamentStocksEuro={fundamentStocksEuro}
        isSplitActive={activeSplitYears > 0}
        rulesState={effectiveRulesState}
        onPatchRulesState={(patch) => onPatchRulesState?.(patch)}
        onNavigateTab={onNavigateTab}
        portfolioState={portfolioState}
        section23InputMode={section23InputMode}
        onChangeSection23InputMode={onChangeSection23InputMode}
        section23TaxYear={section23TaxYear}
        onChangeSection23TaxYear={onChangeSection23TaxYear}
      />
      </MobileCollapsibleSection>
        );
        if (!isUnlocked && LockedOverlay && onOpenAudit && onOpenCodeModal) {
          return (
            <LockedOverlay
              isUnlocked={false}
              title="Freibeträge, Verluste & Jahresfrist im Griff"
              description="Verschenkter Freibetrag oder falsche Zuordnung kosten jedes Jahr bares Geld. Hier verteilst du deinen Pauschbetrag auf alle Banken, trennst Verlusttöpfe sauber und prüfst die 1-Jahres-Frist bei Krypto und Gold."
              onOpenAudit={onOpenAudit}
              onOpenCodeModal={onOpenCodeModal}
              className="space-y-6"
            >
              {zone03Content}
            </LockedOverlay>
          );
        }
        return zone03Content;
      })()}
      </MobileZonePanel>
      <MobileZoneFooterNav tabTitle="Steuern & FIFO" />
    </div>
    </MobileZoneProvider>
  );
};

export default SteuernFifoTab;
