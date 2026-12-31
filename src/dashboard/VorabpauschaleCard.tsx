import React, { useState, useMemo } from 'react';
import {
  Wallet,
  Receipt,
  CalendarClock,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  Info,
  ChevronDown,
  ArrowRight,
  RotateCcw,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { SyncBadge } from './SyncBadge';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { TaxKiStPct } from './SteuernFifoTab';
import { OptimisticReturnHint, scrollToZoneWithOffset } from './MobileTabHelpers';
import type { PortfolioState } from './portfolio/types';
import {
  computeDepotVorabpauschale,
  makeVpAccountFsaKey,
  makeVpEtfOverrideKey,
  VP_TFS_OPTIONS,
} from './vorabpauschaleDepotEngine';
import type {
  VpAccountFsaMap,
  VpDepotEtfRowResult,
  VpDepotPortfolioResult,
  VpDistSourceKind,
  VpEtfOverridesMap,
  VpEtfTaxOverride,
  VpPriceSourceKind,
  VpTfsPct,
} from './vorabpauschaleDepotEngine';

export type {
  VpAccountFsaMap,
  VpDepotEtfRowResult,
  VpDepotPortfolioResult,
  VpEtfOverridesMap,
  VpEtfTaxOverride,
  VpTfsPct,
};

export type VpTaxYearPreset = '2026' | '2027custom';
export type VpFundType = 'equity' | 'mixed' | 'bond';
export type VpAllowanceTotal = 1000 | 2000;
export type VpInputMode = 'fundament' | 'manual' | 'depot';

export const BMF_BASISZINS_2026 = 3.2;

export interface VorabpauschaleState {
  vpInputMode?: VpInputMode;
  vpUseFundamentEtf: boolean;
  vpEtfValue: number;
  vpTaxYearPreset: VpTaxYearPreset;
  vpBasiszinsPct: number;
  vpAnnualGainPct: number;
  vpDistributionsEuro: number;
  vpFundType: VpFundType;
  vpMonthlySavings: number;
  vpAllowanceTotal: VpAllowanceTotal;
  vpAllowanceUsed: number;
  /** Optionale manuelle ETF-Steuerwerte je `${taxYear}:${positionId}` (rückwärtskompatibel). */
  vpEtfOverrides?: VpEtfOverridesMap;
  /** Optionale FSA-Verteilung je Bank/Depot `${taxYear}:${accountId}` (rückwärtskompatibel). */
  vpAccountFsaByYear?: VpAccountFsaMap;
}

export interface VorabpauschaleSimOutput {
  isFundamentLive: boolean;
  isDepotMode: boolean;
  effectiveStartEtfEuro: number;
  effectiveMonthlySavingsEuro: number;
  effectiveAnnualGainPct: number;
  savingsWeightedBasisEuro: number;
  effectiveBasisCapitalEuro: number;
  activeBasiszinsPct: number;
  basisertragFactorPct: number;
  tfsPct: number;
  rawBasisertragEuro: number;
  distributionsEuro: number;
  distAfterTfsEuro: number;
  afterDistributionsEuro: number;
  actualGainCapEuro: number;
  isLossYear: boolean;
  isGainCapped: boolean;
  cappedBasisertragEuro: number;
  afterTfsEuro: number;
  totalFsaNeededRawEuro: number;
  totalFsaNeededRoundedEuro: number;
  freeAllowanceEuro: number;
  taxableVorabEuro: number;
  combinedTaxRatePct: number;
  estimatedCashTaxEuro: number;
  monthlyReserveEuro: number;
  saturation1000Euro: number | null;
  saturation2000Euro: number | null;
  activeSaturationEuro: number | null;
  ref100kTaxEuro: number;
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

const formatEuroExact = (value: number): string => {
  const num = Number.isFinite(value) ? value : 0;
  const absStr = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${num < 0 ? '\u2212' : ''}${absStr}\u00a0€`;
};

const formatCompactK = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (Math.abs(rounded) >= 1000) {
    const k = rounded / 1000;
    const absStr = new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: k % 1 === 0 ? 0 : 1,
    }).format(Math.abs(k));
    return `${rounded < 0 ? '\u2212' : ''}${absStr}k`;
  }
  return formatIntDE(rounded);
};

const formatCompactEuro = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (Math.abs(rounded) >= 1000) {
    return `${formatCompactK(rounded)}\u00a0€`;
  }
  return formatEuro(rounded);
};

const formatPercent = (
  value: number,
  maxDec = 2,
  minDec = 0,
  withPlus = false
): string => {
  const absStr = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  const prefix = value < 0 ? '\u2212' : withPlus && value > 0 ? '+' : '';
  return `${prefix}${absStr}\u00a0%`;
};

export const getFundTypeTfsPct = (fundType: VpFundType): 0 | 15 | 30 => {
  if (fundType === 'equity') return 30;
  if (fundType === 'mixed') return 15;
  return 0;
};

export const calcCombinedTaxRateFromKiSt = (kistPct: TaxKiStPct): number => {
  const k = clamp(kistPct, 0, 9) / 100;
  const kapEst = 0.25 / (1 + 0.25 * k);
  return kapEst * (1 + 0.055 + k);
};

/** Zentrale Berechnung der Vorabpauschale (§ 18 InvStG) – auch für Steuer-Check & FSA-Verteiler nutzbar */
export const computeVorabpauschale = (
  vpState: VorabpauschaleState,
  fundamentEtfStartCapital: number,
  kistPct: TaxKiStPct,
  fundamentEtfMonthlySavings = 0,
  fundamentEtfReturnPct = 7.0,
  portfolioState?: PortfolioState
): VorabpauschaleSimOutput => {
  const mode: VpInputMode = vpState.vpInputMode ?? 'fundament';
  const isFundamentLive = mode === 'fundament';
  const isDepotMode = mode === 'depot';

  const activeBasiszinsPct =
    vpState.vpTaxYearPreset === '2026'
      ? BMF_BASISZINS_2026
      : clamp(vpState.vpBasiszinsPct, 0, 6);

  const basisertragFactor = (activeBasiszinsPct / 100) * 0.7;
  const basisertragFactorPct = basisertragFactor * 100;
  const combinedRate = calcCombinedTaxRateFromKiSt(kistPct);

  if (isDepotMode) {
    const taxYear = vpState.vpTaxYearPreset === '2027custom' ? 2027 : 2026;
    const fallbackGainPct = clamp(vpState.vpAnnualGainPct, -99, 999);
    const depot = computeDepotVorabpauschale({
      portfolioState: portfolioState ?? {
        accounts: [],
        positions: [],
        syncGroups: {
          etfs: false,
          einzelaktien: false,
          krypto: false,
          edelmetalle: false,
        },
        fxUsdToEur: 0.92,
        fxLastUpdatedAt: null,
        fxSource: 'default',
        preSyncBackupWealthItems: null,
        ipsMaxSingleStockPct: 10,
        ipsMaxUsPct: 75,
      },
      taxYear,
      activeBasiszinsPct,
      combinedTaxRate: combinedRate,
      fallbackAnnualGainPct: fallbackGainPct,
      allowanceTotal: vpState.vpAllowanceTotal,
      allowanceUsed: vpState.vpAllowanceUsed,
      etfOverrides: vpState.vpEtfOverrides,
      accountFsaMap: vpState.vpAccountFsaByYear,
    });
    const avgTfsFactor = Math.max(0, Math.min(1, 1 - depot.weightedAvgTfsPct / 100));
    const taxablePerEuro = basisertragFactor * avgTfsFactor;
    const saturation1000Euro =
      taxablePerEuro > 1e-7 ? Math.round(1000 / taxablePerEuro) : null;
    const saturation2000Euro =
      taxablePerEuro > 1e-7 ? Math.round(2000 / taxablePerEuro) : null;
    const activeSaturationEuro =
      vpState.vpAllowanceTotal === 2000 ? saturation2000Euro : saturation1000Euro;

    return {
      isFundamentLive: false,
      isDepotMode: true,
      effectiveStartEtfEuro: depot.effectiveStartEtfEuro,
      effectiveMonthlySavingsEuro: 0,
      effectiveAnnualGainPct: fallbackGainPct,
      savingsWeightedBasisEuro: 0,
      effectiveBasisCapitalEuro: depot.effectiveBasisCapitalEuro,
      activeBasiszinsPct,
      basisertragFactorPct,
      tfsPct: Math.round(depot.weightedAvgTfsPct * 10) / 10,
      rawBasisertragEuro: depot.rawBasisertragEuro,
      distributionsEuro: depot.distributionsEuro,
      distAfterTfsEuro: depot.distAfterTfsEuro,
      afterDistributionsEuro: depot.afterDistributionsEuro,
      actualGainCapEuro: depot.cappedBasisertragEuro,
      isLossYear: depot.hasEtfs && depot.isLossYear,
      isGainCapped: depot.isGainCapped,
      cappedBasisertragEuro: depot.cappedBasisertragEuro,
      afterTfsEuro: depot.afterTfsEuro,
      totalFsaNeededRawEuro: depot.totalFsaNeededRawEuro,
      totalFsaNeededRoundedEuro: depot.totalFsaNeededRoundedEuro,
      freeAllowanceEuro: depot.freeAllowanceEuro,
      taxableVorabEuro: depot.taxableVorabEuro,
      combinedTaxRatePct: combinedRate * 100,
      estimatedCashTaxEuro: depot.estimatedCashTaxEuro,
      monthlyReserveEuro: depot.monthlyReserveEuro,
      saturation1000Euro,
      saturation2000Euro,
      activeSaturationEuro,
      ref100kTaxEuro: depot.ref100kTaxEuro,
    };
  }

  const effectiveStartEtfEuro = isFundamentLive
    ? Math.max(0, Math.round(fundamentEtfStartCapital))
    : vpState.vpUseFundamentEtf
      ? Math.max(0, Math.round(fundamentEtfStartCapital))
      : Math.max(0, Math.round(vpState.vpEtfValue));

  // Zwölftel-Regel (§ 18 Abs. 2 InvStG): Summe_{m=1..12} (13 - m)/12 = 78/12 = 6,5 Monats-Äquivalente
  const effectiveMonthlySavingsEuro = isFundamentLive
    ? Math.max(0, Math.round(fundamentEtfMonthlySavings))
    : Math.max(0, Math.round(vpState.vpMonthlySavings));
  const savingsWeightedBasisEuro = effectiveMonthlySavingsEuro * 6.5;
  const effectiveBasisCapitalEuro = effectiveStartEtfEuro + savingsWeightedBasisEuro;

  const tfsPct = getFundTypeTfsPct(vpState.vpFundType);
  const tfsFactor = 1 - tfsPct / 100;

  const rawBasisertragEuro = effectiveBasisCapitalEuro * basisertragFactor;
  const distributionsEuro = Math.max(0, vpState.vpDistributionsEuro);
  const afterDistributionsEuro = Math.max(0, rawBasisertragEuro - distributionsEuro);

  const effectiveAnnualGainPct = isFundamentLive
    ? clamp(fundamentEtfReturnPct, -99, 999)
    : clamp(vpState.vpAnnualGainPct, -99, 999);
  const isLossYear = effectiveAnnualGainPct <= 0;
  const actualGainCapEuro = isLossYear
    ? 0
    : effectiveBasisCapitalEuro * (effectiveAnnualGainPct / 100);

  const cappedBasisertragEuro = isLossYear
    ? 0
    : Math.min(afterDistributionsEuro, actualGainCapEuro);

  const isGainCapped =
    !isLossYear &&
    afterDistributionsEuro > 0.5 &&
    actualGainCapEuro + 0.5 < afterDistributionsEuro;

  const afterTfsEuro = cappedBasisertragEuro * tfsFactor;
  const distAfterTfsEuro = distributionsEuro * tfsFactor;
  const totalFsaNeededRawEuro = afterTfsEuro + distAfterTfsEuro;
  const totalFsaNeededRoundedEuro = Math.ceil(totalFsaNeededRawEuro / 10) * 10;

  const freeAllowanceEuro = Math.max(
    0,
    vpState.vpAllowanceTotal - Math.max(0, vpState.vpAllowanceUsed)
  );
  const taxableVorabEuro = Math.max(0, afterTfsEuro - freeAllowanceEuro);

  const estimatedCashTaxEuro = taxableVorabEuro * combinedRate;
  const monthlyReserveEuro =
    estimatedCashTaxEuro > 0 ? Math.ceil(estimatedCashTaxEuro / 12) : 0;

  // Sättigungspunkt: V * (Basiszins * 0,7) * (1 - TFS) = Pauschbetrag
  const taxablePerEuro = basisertragFactor * tfsFactor;
  const saturation1000Euro =
    taxablePerEuro > 1e-7 ? Math.round(1000 / taxablePerEuro) : null;
  const saturation2000Euro =
    taxablePerEuro > 1e-7 ? Math.round(2000 / taxablePerEuro) : null;
  const activeSaturationEuro =
    vpState.vpAllowanceTotal === 2000 ? saturation2000Euro : saturation1000Euro;

  // Referenz: 100.000 € Aktien-ETF (30 % TFS) bei aktuellem Basiszins & KiSt ohne Pauschbetrag
  const ref100kTaxEuro = 100_000 * basisertragFactor * 0.7 * combinedRate;

  return {
    isFundamentLive,
    isDepotMode: false,
    effectiveStartEtfEuro,
    effectiveMonthlySavingsEuro,
    effectiveAnnualGainPct,
    savingsWeightedBasisEuro,
    effectiveBasisCapitalEuro,
    activeBasiszinsPct,
    basisertragFactorPct,
    tfsPct,
    rawBasisertragEuro,
    distributionsEuro,
    distAfterTfsEuro,
    afterDistributionsEuro,
    actualGainCapEuro,
    isLossYear,
    isGainCapped,
    cappedBasisertragEuro,
    afterTfsEuro,
    totalFsaNeededRawEuro,
    totalFsaNeededRoundedEuro,
    freeAllowanceEuro,
    taxableVorabEuro,
    combinedTaxRatePct: combinedRate * 100,
    estimatedCashTaxEuro,
    monthlyReserveEuro,
    saturation1000Euro,
    saturation2000Euro,
    activeSaturationEuro,
    ref100kTaxEuro,
  };
};

interface FormattedEuroFieldProps {
  id: string;
  ariaLabel: string;
  value: number;
  min?: number;
  max?: number;
  accent?: boolean;
  disabled?: boolean;
  title?: string;
  suffix?: string;
  onChange: (next: number) => void;
}

const FormattedEuroField: React.FC<FormattedEuroFieldProps> = ({
  id,
  ariaLabel,
  value,
  min = 0,
  max = 10_000_000,
  accent = false,
  disabled = false,
  title,
  suffix = '€',
  onChange,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = isFocused ? draft : formatIntDE(value);

  return (
    <div className={`relative ${disabled ? 'opacity-75' : ''}`} title={title}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        disabled={disabled}
        value={displayValue}
        onFocus={() => {
          if (disabled) return;
          setIsFocused(true);
          setDraft(formatIntDE(value));
        }}
        onChange={(e) => {
          if (disabled) return;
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
        className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-12 text-sm tabular-nums outline-none transition focus:border-[#e0937a] ${
          disabled ? 'cursor-not-allowed' : ''
        } ${
          accent ? 'font-semibold text-[#e0937a]' : 'text-[#efe7dd]'
        }`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#efe7dd]/45"
      >
        {suffix}
      </span>
    </div>
  );
};

const FUND_OPTIONS: readonly {
  val: VpFundType;
  label: string;
  shortLabel: string;
  pctLabel: string;
  tfsLabel: string;
}[] = [
  { val: 'equity', label: 'Aktien-ETF (30 %)', shortLabel: 'Aktien', pctLabel: '30\u00a0%', tfsLabel: '30\u00a0% Teilfr.' },
  { val: 'mixed', label: 'Misch-ETF (15 %)', shortLabel: 'Misch', pctLabel: '15\u00a0%', tfsLabel: '15\u00a0% Teilfr.' },
  { val: 'bond', label: 'Anleihen / Geldmarkt (0 %)', shortLabel: 'Anleihe', pctLabel: '0\u00a0%', tfsLabel: '0\u00a0% Teilfr.' },
];

const DEPOT_QUICK_AMOUNTS: readonly number[] = [50_000, 100_000, 250_000];

const KIST_PILLS: readonly { val: TaxKiStPct; label: string; shortTop: string; shortSub?: string }[] = [
  { val: 0, label: '0 %', shortTop: '0\u00a0%' },
  { val: 8, label: '8 % (BY/BW)', shortTop: '8\u00a0%', shortSub: 'BY/BW' },
  { val: 9, label: '9 %', shortTop: '9\u00a0%' },
];

const formatUnitsShortDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.abs(value) < 10 ? 4 : 2,
  }).format(Number.isFinite(value) ? value : 0);

const formatPricePlainDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const parseFlexiblePositiveNumber = (raw: string): number | null => {
  const cleaned = raw.trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;
  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    normalized = cleaned.replace(',', '.');
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
};

interface OptionalDecimalEuroInputProps {
  id: string;
  ariaLabel: string;
  value: number | undefined;
  computedFallback: number;
  allowZero?: boolean;
  compact?: boolean;
  onCommit: (next: number | undefined) => void;
}

const OptionalDecimalEuroInput: React.FC<OptionalDecimalEuroInputProps> = ({
  id,
  ariaLabel,
  value,
  computedFallback,
  allowZero = false,
  compact = false,
  onCommit,
}) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const display = focused
    ? draft
    : value !== undefined
      ? formatPricePlainDE(value)
      : computedFallback > 0 || allowZero
        ? formatPricePlainDE(computedFallback)
        : '';

  const commit = () => {
    setFocused(false);
    if (!draft.trim()) {
      if (value !== undefined) onCommit(undefined);
      return;
    }
    const parsed = parseFlexiblePositiveNumber(draft);
    if (parsed === null || (!allowZero && parsed <= 0)) {
      return;
    }
    onCommit(Math.round(parsed * 10000) / 10000);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={display}
      onFocus={() => {
        setFocused(true);
        setDraft(
          value !== undefined
            ? formatPricePlainDE(value)
            : computedFallback > 0 || allowZero
              ? formatPricePlainDE(computedFallback)
              : ''
        );
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setFocused(false);
          setDraft('');
        }
      }}
      placeholder="0,00"
      className={`wb-unit-input w-full rounded-lg border bg-[#0b0b0b] px-2 text-right tabular-nums outline-none transition focus:border-[#e0937a] ${
        compact ? 'h-8 text-[11px]' : 'min-h-[44px] text-xs'
      } ${
        value !== undefined
          ? 'border-[#e0937a]/55 font-semibold text-[#efe7dd]'
          : 'border-white/12 text-[#efe7dd]/80'
      }`}
    />
  );
};

const getPriceSourceBadge = (
  source: VpPriceSourceKind,
  snapDate: string | null
): { label: string; shortLabel: string; className: string; title: string } => {
  if (source === 'manual') {
    return {
      label: 'Exakt',
      shortLabel: 'Exakt',
      className: 'border-[#7ab093]/40 bg-[#7ab093]/12 text-[#7ab093]',
      title: 'Manuell von dir in Tab 11 eingetragen.',
    };
  }
  if (source === 'snapshot') {
    return {
      label: 'Snapshot',
      shortLabel: 'Snap',
      className: 'border-white/20 bg-white/[0.06] text-[#efe7dd]/80',
      title: snapDate
        ? `Aus gespeichertem Depot-Snapshot (${snapDate}).`
        : 'Aus gespeichertem Depot-Snapshot.',
    };
  }
  return {
    label: 'Geschätzt',
    shortLabel: 'Gesch.',
    className: 'border-[#d8a47f]/40 bg-[#d8a47f]/12 text-[#d8a47f]',
    title:
      'Kein manueller Kurs oder Jahresanfangs-/End-Snapshot vorhanden — transparent geschätzt.',
  };
};

const getDistSourceBadge = (
  source: VpDistSourceKind
): { label: string; shortLabel: string; className: string; title: string } => {
  if (source === 'manual') {
    return {
      label: 'Exakt',
      shortLabel: 'Exakt',
      className: 'border-[#7ab093]/40 bg-[#7ab093]/12 text-[#7ab093]',
      title: 'Manuell von dir in Tab 11 eingetragen (brutto).',
    };
  }
  if (source === 'ledger_actual') {
    return {
      label: 'Ist',
      shortLabel: 'Ist',
      className: 'border-[#7ab093]/40 bg-[#7ab093]/12 text-[#7ab093]',
      title: 'Aus echten gebuchten Dividenden im 02 Depot-Ledger (brutto).',
    };
  }
  if (source === 'catalog_estimated') {
    return {
      label: 'Geschätzt',
      shortLabel: 'Gesch.',
      className: 'border-[#d8a47f]/40 bg-[#d8a47f]/12 text-[#d8a47f]',
      title: 'Aus Katalog-Ausschüttungsquote geschätzt — keine Ist-Buchung für dieses Jahr.',
    };
  }
  return {
    label: 'Keine',
    shortLabel: '—',
    className: 'border-white/10 bg-white/[0.03] text-[#efe7dd]/45',
    title: 'Thesaurierer ohne gebuchte Ausschüttung in diesem Jahr.',
  };
};

export interface VorabpauschaleCardProps {
  vpState: VorabpauschaleState;
  onPatchVpState: (patch: Partial<VorabpauschaleState>) => void;
  kistPct: TaxKiStPct;
  onChangeKiSt: (next: TaxKiStPct) => void;
  fundamentEtfStartCapital: number;
  fundamentMonthlySavings: number;
  fundamentEtfAllocPct?: number;
  fundamentEtfReturnPct?: number;
  onJumpToZone03?: () => void;
  /** Rein lesende Anbindung an 02 Depot für den Modus „Aus Depot (je ETF)“. */
  portfolioState?: PortfolioState;
  onNavigateToDepot?: () => void;
}

export const VorabpauschaleCard: React.FC<VorabpauschaleCardProps> = ({
  vpState,
  onPatchVpState,
  kistPct,
  onChangeKiSt,
  fundamentEtfStartCapital,
  fundamentMonthlySavings,
  fundamentEtfAllocPct = 50,
  fundamentEtfReturnPct = 7.0,
  onJumpToZone03,
  portfolioState,
  onNavigateToDepot,
}) => {
  const [countdownOpenMobile, setCountdownOpenMobile] = useState(false);
  const [taxDetailsOpenMobile, setTaxDetailsOpenMobile] = useState(false);
  const [ruleOfThumbOpenMobile, setRuleOfThumbOpenMobile] = useState(false);
  const [expandedTrancheIds, setExpandedTrancheIds] = useState<Record<string, boolean>>({});
  const safeEtfAllocPct = clamp(Math.round(fundamentEtfAllocPct), 0, 100);
  const fundamentEtfMonthlySavings = Math.round(
    Math.max(0, fundamentMonthlySavings) * (safeEtfAllocPct / 100)
  );
  const activeInputMode: VpInputMode = vpState.vpInputMode ?? 'fundament';
  const isFundamentLive = activeInputMode === 'fundament';
  const isDepotMode = activeInputMode === 'depot';
  const activeTaxYear = vpState.vpTaxYearPreset === '2027custom' ? 2027 : 2026;
  const activeDebitYear = activeTaxYear + 1;

  const combinedTaxRate = useMemo(
    () => calcCombinedTaxRateFromKiSt(kistPct),
    [kistPct]
  );

  const activeBasiszinsPct =
    vpState.vpTaxYearPreset === '2026'
      ? BMF_BASISZINS_2026
      : clamp(vpState.vpBasiszinsPct, 0, 6);

  const depotResult = useMemo<VpDepotPortfolioResult | null>(() => {
    if (!isDepotMode) return null;
    return computeDepotVorabpauschale({
      portfolioState: portfolioState ?? {
        accounts: [],
        positions: [],
        syncGroups: {
          etfs: false,
          einzelaktien: false,
          krypto: false,
          edelmetalle: false,
        },
        fxUsdToEur: 0.92,
        fxLastUpdatedAt: null,
        fxSource: 'default',
        preSyncBackupWealthItems: null,
        ipsMaxSingleStockPct: 10,
        ipsMaxUsPct: 75,
      },
      taxYear: activeTaxYear,
      activeBasiszinsPct,
      combinedTaxRate,
      fallbackAnnualGainPct: clamp(vpState.vpAnnualGainPct, -99, 999),
      allowanceTotal: vpState.vpAllowanceTotal,
      allowanceUsed: vpState.vpAllowanceUsed,
      etfOverrides: vpState.vpEtfOverrides,
      accountFsaMap: vpState.vpAccountFsaByYear,
    });
  }, [
    isDepotMode,
    portfolioState,
    activeTaxYear,
    activeBasiszinsPct,
    combinedTaxRate,
    vpState.vpAnnualGainPct,
    vpState.vpAllowanceTotal,
    vpState.vpAllowanceUsed,
    vpState.vpEtfOverrides,
    vpState.vpAccountFsaByYear,
  ]);

  const sim = useMemo(
    () =>
      computeVorabpauschale(
        vpState,
        fundamentEtfStartCapital,
        kistPct,
        fundamentEtfMonthlySavings,
        fundamentEtfReturnPct,
        portfolioState
      ),
    [
      vpState,
      fundamentEtfStartCapital,
      kistPct,
      fundamentEtfMonthlySavings,
      fundamentEtfReturnPct,
      portfolioState,
    ]
  );

  const handleSwitchToManual = () => {
    onPatchVpState({
      vpInputMode: 'manual',
      vpUseFundamentEtf: false,
      vpEtfValue: Math.max(0, Math.round(fundamentEtfStartCapital)),
      vpMonthlySavings: fundamentEtfMonthlySavings,
      vpAnnualGainPct: clamp(Math.round(fundamentEtfReturnPct * 10) / 10, -10, 20),
    });
  };

  const handleSwitchToFundament = () => {
    onPatchVpState({
      vpInputMode: 'fundament',
      vpUseFundamentEtf: true,
      vpEtfValue: Math.max(0, Math.round(fundamentEtfStartCapital)),
      vpMonthlySavings: fundamentEtfMonthlySavings,
      vpAnnualGainPct: clamp(Math.round(fundamentEtfReturnPct * 10) / 10, -10, 20),
    });
  };

  const handleSwitchToDepot = () => {
    onPatchVpState({
      vpInputMode: 'depot',
    });
  };

  const handlePatchEtfOverride = (
    positionId: string,
    patch: Partial<VpEtfTaxOverride>
  ) => {
    const key = makeVpEtfOverrideKey(activeTaxYear, positionId);
    const currentMap: VpEtfOverridesMap = { ...(vpState.vpEtfOverrides ?? {}) };
    const nextEntry: VpEtfTaxOverride = { ...(currentMap[key] ?? {}) };
    if ('startPriceEur' in patch) {
      if (patch.startPriceEur === undefined) delete nextEntry.startPriceEur;
      else nextEntry.startPriceEur = patch.startPriceEur;
    }
    if ('endPriceEur' in patch) {
      if (patch.endPriceEur === undefined) delete nextEntry.endPriceEur;
      else nextEntry.endPriceEur = patch.endPriceEur;
    }
    if ('distributionsGrossEur' in patch) {
      if (patch.distributionsGrossEur === undefined)
        delete nextEntry.distributionsGrossEur;
      else nextEntry.distributionsGrossEur = patch.distributionsGrossEur;
    }
    if ('tfsPct' in patch) {
      if (patch.tfsPct === undefined) delete nextEntry.tfsPct;
      else nextEntry.tfsPct = patch.tfsPct;
    }
    if (Object.keys(nextEntry).length === 0) {
      delete currentMap[key];
    } else {
      currentMap[key] = nextEntry;
    }
    onPatchVpState({
      vpEtfOverrides: Object.keys(currentMap).length > 0 ? currentMap : undefined,
    });
  };

  const handleResetEtfOverride = (positionId: string) => {
    const key = makeVpEtfOverrideKey(activeTaxYear, positionId);
    if (!vpState.vpEtfOverrides || !(key in vpState.vpEtfOverrides)) return;
    const currentMap: VpEtfOverridesMap = { ...vpState.vpEtfOverrides };
    delete currentMap[key];
    onPatchVpState({
      vpEtfOverrides: Object.keys(currentMap).length > 0 ? currentMap : undefined,
    });
  };

  const handleSetAccountFsa = (accountId: string, val: number | null) => {
    const key = makeVpAccountFsaKey(activeTaxYear, accountId);
    const currentMap: VpAccountFsaMap = { ...(vpState.vpAccountFsaByYear ?? {}) };
    if (val === null) {
      delete currentMap[key];
    } else {
      currentMap[key] = Math.min(10_000, Math.max(0, Math.round(val)));
    }
    onPatchVpState({
      vpAccountFsaByYear:
        Object.keys(currentMap).length > 0 ? currentMap : undefined,
    });
  };

  const handleClearAccountFsaForYear = () => {
    if (!vpState.vpAccountFsaByYear) return;
    const prefix = `${activeTaxYear}:`;
    const nextMap: VpAccountFsaMap = {};
    for (const [k, v] of Object.entries(vpState.vpAccountFsaByYear)) {
      if (!k.startsWith(prefix)) nextMap[k] = v;
    }
    onPatchVpState({
      vpAccountFsaByYear: Object.keys(nextMap).length > 0 ? nextMap : undefined,
    });
  };

  const toggleTrancheDetail = (posId: string) => {
    setExpandedTrancheIds((prev) => ({ ...prev, [posId]: !prev[posId] }));
  };

  // Live-Countdown lokal über new Date()
  const countdownInfo = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth(); // 0 = Jan .. 11 = Dez
    const d = now.getDate();
    const today = new Date(y, m, d);
    const msPerDay = 86_400_000;

    // Spezifisches Fenster für Vorabpauschale 2026 (Abbuchung Anfang Jan. 2027) sowie künftige Dez./Anfang-Jan.-Fenster
    const jan10_2027 = new Date(2027, 0, 10);
    if (today.getTime() <= jan10_2027.getTime()) {
      const targetDebit =
        today.getTime() < new Date(2027, 0, 4).getTime()
          ? new Date(2027, 0, 4)
          : jan10_2027;
      const days = Math.max(
        1,
        Math.round((targetDebit.getTime() - today.getTime()) / msPerDay)
      );
      return {
        isPreDebitWindow: true,
        debitYearLabel: 'Anfang Januar 2027',
        debitShortDate: '4. Jan. 2027',
        debitYearNum: 2027,
        isExplicit2027Jan: true,
        days,
      };
    }

    if (m === 11 || (m === 0 && d <= 10)) {
      const nextJanYear = m === 11 ? y + 1 : y;
      const targetDay = today.getTime() < new Date(nextJanYear, 0, 4).getTime() ? 4 : 10;
      const target = new Date(nextJanYear, 0, targetDay);
      const days = Math.max(
        1,
        Math.round((target.getTime() - today.getTime()) / msPerDay)
      );
      return {
        isPreDebitWindow: true,
        debitYearLabel: `Anfang Januar ${nextJanYear}`,
        debitShortDate: `${targetDay}. Jan. ${nextJanYear}`,
        debitYearNum: nextJanYear,
        isExplicit2027Jan: false,
        days,
      };
    }

    return {
      isPreDebitWindow: false,
      debitYearLabel: `Anfang Januar ${y + 1}`,
      debitShortDate: `Anf. Jan. ${y + 1}`,
      debitYearNum: y + 1,
      isExplicit2027Jan: false,
      days: 0,
    };
  }, []);

  const saturationProgressPct =
    sim.activeSaturationEuro && sim.activeSaturationEuro > 0
      ? clamp(
          (sim.effectiveBasisCapitalEuro / sim.activeSaturationEuro) * 100,
          0,
          100
        )
      : 0;

  const isSaturationExceeded =
    sim.activeSaturationEuro !== null &&
    sim.effectiveBasisCapitalEuro > sim.activeSaturationEuro;

  // Dynamisches Label & exakte Anzeige für Abgeltung + Soli (+ ggf. KiSt)
  const taxRateLabel =
    kistPct === 0 ? 'Abgeltung + Soli' : `Inkl. ${kistPct}\u00a0% KiSt`;
  const taxRateDisplay =
    kistPct === 0
      ? formatPercent(sim.combinedTaxRatePct, 3, 3)
      : formatPercent(sim.combinedTaxRatePct, 2, 2);

  // Faustformel-Grenze (2,24 % im Jahr 2026 auf aktuellen Depotwert inkl. Sparplan-Basis)
  const distThresholdEuro = Math.round(sim.rawBasisertragEuro);
  const distPreset15 = Math.round(sim.effectiveStartEtfEuro * 0.015);
  const distPreset25 = Math.round(sim.effectiveStartEtfEuro * 0.025);
  const isDistCoveringAll =
    sim.effectiveBasisCapitalEuro > 0 &&
    vpState.vpDistributionsEuro >= sim.rawBasisertragEuro - 0.5;

  // Vergleichs-Box: Ausschüttend vs. Thesaurierend (+7 % Jahr, ohne Pauschbetrag)
  const compareRows = useMemo(() => {
    const baseVal = sim.effectiveStartEtfEuro;
    const basisFactor = sim.basisertragFactorPct / 100;
    const tfsFactor = 1 - sim.tfsPct / 100;
    const rate = sim.combinedTaxRatePct / 100;
    const rawBasis = baseVal * basisFactor;
    const gainCap7 = baseVal * 0.07;

    const presets = [
      {
        id: 'acc',
        label: 'Thesaurierer (0\u00a0%)',
        yieldPct: 0,
        note: 'Maximale Steuerstundung bis zum Verkauf',
      },
      {
        id: 'semi',
        label: 'Teilausschütter (1,5\u00a0%)',
        yieldPct: 0.015,
        note:
          0.015 <= basisFactor + 1e-6
            ? `Gleich hoch wie Thesaurierer (bis ${formatPercent(sim.basisertragFactorPct, 2, 2)})`
            : `Über ${formatPercent(sim.basisertragFactorPct, 2, 2)}-Grenze: höhere Steuerlast`,
      },
      {
        id: 'dist',
        label: 'Vollausschütter (2,5\u00a0%)',
        yieldPct: 0.025,
        note:
          0.025 > basisFactor + 1e-6
            ? `Sofort höhere Jahressteuer ab ${formatPercent(sim.basisertragFactorPct, 2, 2)}!`
            : `Bis ${formatPercent(sim.basisertragFactorPct, 2, 2)}-Grenze noch identisch`,
      },
    ] as const;

    const accRawTax =
      Math.min(rawBasis, gainCap7) * tfsFactor * rate;

    return presets.map((p) => {
      const distEuro = baseVal * p.yieldPct;
      const distTaxRaw = distEuro * tfsFactor * rate;
      const restBasisRaw = Math.max(0, rawBasis - distEuro);
      const vpBasisCapped = Math.min(restBasisRaw, gainCap7);
      const vpTaxRaw = vpBasisCapped * tfsFactor * rate;

      const distTaxRounded = Math.round(distTaxRaw);
      const vpTaxRounded = Math.round(vpTaxRaw);
      const totalRounded = Math.round(distTaxRaw + vpTaxRaw);
      const diffVsAcc =
        p.id === 'acc' ? 0 : Math.round(distTaxRaw + vpTaxRaw - accRawTax);

      return {
        ...p,
        distEuro: Math.round(distEuro),
        distTaxRounded,
        vpTaxRounded,
        totalRounded,
        diffVsAcc,
      };
    });
  }, [
    sim.effectiveStartEtfEuro,
    sim.basisertragFactorPct,
    sim.tfsPct,
    sim.combinedTaxRatePct,
  ]);

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* 1. Live-Countdown-Banner: Mobil (< lg) schlanke Status-Leiste mit Details ▾ */}
      <div
        className={`wb-card lg:hidden print:hidden rounded-2xl border px-3.5 py-2.5 ${
          countdownInfo.isPreDebitWindow
            ? sim.estimatedCashTaxEuro > 0.5
              ? `${STATUS_HINT.border} bg-[#1b1613]`
              : `${STATUS_POSITIVE.border} bg-[#131916]`
            : 'border-[#e0937a]/25 bg-[#161413]'
        }`}
      >
        <button
          type="button"
          aria-expanded={countdownOpenMobile}
          onClick={() => setCountdownOpenMobile((prev) => !prev)}
          className="flex min-h-[44px] w-full items-center justify-between gap-2.5 text-left cursor-pointer bg-transparent border-0 p-0"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                countdownInfo.isPreDebitWindow
                  ? sim.estimatedCashTaxEuro > 0.5
                    ? STATUS_HINT.pill
                    : STATUS_POSITIVE.pill
                  : 'border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]'
              }`}
            >
              <CalendarClock className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 tabular-nums leading-tight">
              <p className="text-[11.5px] sm:text-[12px] font-bold text-[#efe7dd] leading-tight">
                {countdownInfo.isPreDebitWindow
                  ? `Abbuchung in ca. ${countdownInfo.days} ${countdownInfo.days === 1 ? 'Tag' : 'Tagen'} (${countdownInfo.debitShortDate})`
                  : `Rücklage Jan. ${countdownInfo.debitYearNum}: ca. ${formatEuro(sim.monthlyReserveEuro)}/Mt.`}
              </p>
              <p
                className={`mt-0.5 text-[11px] font-medium ${
                  isDepotMode ? 'yc-privacy-masked ' : ''
                }${
                  sim.isLossYear || sim.estimatedCashTaxEuro <= 0.5
                    ? STATUS_POSITIVE.text
                    : STATUS_HINT.text
                }`}
              >
                {sim.isLossYear
                  ? 'Verlustjahr: 0\u00a0€ Steuer'
                  : sim.estimatedCashTaxEuro > 0.5
                    ? `ca. ${formatEuro(sim.estimatedCashTaxEuro)} Cash nötig`
                    : '0\u00a0€ Cash · gedeckt ✓'}
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-white/10 bg-black/25 px-1.5 py-1 text-[10.5px] font-semibold text-[#efe7dd]/80 whitespace-nowrap">
            <span>Details</span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${
                countdownOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </span>
        </button>

        {countdownOpenMobile && (
          <p className="mt-2 border-t border-white/[0.08] pt-2 text-[11.5px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
            {countdownInfo.isPreDebitWindow ? (
              <>
                Verrechnungskonto jetzt auf Deckung prüfen!{' '}
                {sim.estimatedCashTaxEuro > 0.5 ? (
                  <>
                    Geschätzter Einzug laut deiner Einstellung:{' '}
                    <strong className="text-[#d8a47f]">
                      ca. {formatEuro(sim.estimatedCashTaxEuro)}
                    </strong>
                    .{' '}
                  </>
                ) : (
                  <span className={STATUS_POSITIVE.text}>
                    Aktuell 0&nbsp;€ Einzug erwartet (vollständig gedeckt ✓).{' '}
                  </span>
                )}
                {countdownInfo.isExplicit2027Jan ? (
                  <>
                    <strong className="text-[#efe7dd]">
                      Zufluss am 4.&nbsp;Januar&nbsp;2027
                    </strong>{' '}
                    — es zählt deshalb dein{' '}
                    <strong className="text-[#e0937a]">
                      Freistellungsauftrag für 2027
                    </strong>
                    , nicht der für 2026!
                  </>
                ) : (
                  <>
                    <strong className="text-[#efe7dd]">
                      Zufluss Anfang Januar {countdownInfo.debitYearNum}
                    </strong>{' '}
                    — es zählt deshalb dein{' '}
                    <strong className="text-[#e0937a]">
                      Freistellungsauftrag für {countdownInfo.debitYearNum}
                    </strong>
                    , nicht der für {countdownInfo.debitYearNum - 1}!
                  </>
                )}
              </>
            ) : (
              'Lege diesen Betrag monatlich aufs Verrechnungskonto zur Seite, damit Anfang Januar nichts ins Minus läuft.'
            )}
          </p>
        )}
      </div>

      {/* Desktop (lg+) & Druck: unveränderter Countdown-Banner */}
      <div
        className={`wb-card hidden lg:flex print:flex flex-row items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 ${
          countdownInfo.isPreDebitWindow
            ? sim.estimatedCashTaxEuro > 0.5
              ? `${STATUS_HINT.border} bg-[#1b1613]`
              : `${STATUS_POSITIVE.border} bg-[#131916]`
            : 'border-[#e0937a]/25 bg-[#161413]'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
              countdownInfo.isPreDebitWindow
                ? sim.estimatedCashTaxEuro > 0.5
                  ? STATUS_HINT.pill
                  : STATUS_POSITIVE.pill
                : 'border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]'
            }`}
          >
            <CalendarClock className="h-4 w-4" />
          </span>
          <div className="min-w-0 space-y-0.5 tabular-nums">
            {countdownInfo.isPreDebitWindow ? (
              <>
                <p className="text-xs sm:text-sm font-bold text-[#efe7dd]">
                  Noch ca. {countdownInfo.days}{' '}
                  {countdownInfo.days === 1 ? 'Tag' : 'Tage'} bis zur Abbuchung (
                  {countdownInfo.debitYearLabel})
                </p>
                <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/75">
                  Verrechnungskonto jetzt auf Deckung prüfen!{' '}
                  {sim.estimatedCashTaxEuro > 0.5 ? (
                    <>
                      Geschätzter Einzug laut deiner Einstellung:{' '}
                      <strong className={`text-[#d8a47f] ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
                        ca. {formatEuro(sim.estimatedCashTaxEuro)}
                      </strong>
                      .
                    </>
                  ) : (
                    <span className={STATUS_POSITIVE.text}>
                      Aktuell 0&nbsp;€ Einzug erwartet (vollständig gedeckt ✓).
                    </span>
                  )}{' '}
                  {countdownInfo.isExplicit2027Jan ? (
                    <>
                      <strong className="text-[#efe7dd]">
                        Zufluss am 4.&nbsp;Januar&nbsp;2027
                      </strong>{' '}
                      — es zählt deshalb dein{' '}
                      <strong className="text-[#e0937a]">
                        Freistellungsauftrag für 2027
                      </strong>
                      , nicht der für 2026!
                    </>
                  ) : (
                    <>
                      <strong className="text-[#efe7dd]">
                        Zufluss Anfang Januar {countdownInfo.debitYearNum}
                      </strong>{' '}
                      — es zählt deshalb dein{' '}
                      <strong className="text-[#e0937a]">
                        Freistellungsauftrag für {countdownInfo.debitYearNum}
                      </strong>
                      , nicht der für {countdownInfo.debitYearNum - 1}!
                    </>
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs sm:text-sm font-bold text-[#efe7dd]">
                  Rücklage für nächsten Januar ({countdownInfo.debitYearLabel}):{' '}
                  <span className="text-[#e0937a]">
                    ca. {formatEuro(sim.monthlyReserveEuro)}/Mt.
                  </span>
                </p>
                <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/70">
                  Lege diesen Betrag monatlich aufs Verrechnungskonto zur Seite, damit Anfang Januar nichts ins Minus läuft.
                </p>
              </>
            )}
          </div>
        </div>

        <span
          className={`self-start sm:self-center shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums ${
            isDepotMode && sim.estimatedCashTaxEuro > 0.5 ? 'yc-privacy-masked ' : ''
          }${
            sim.isLossYear
              ? STATUS_POSITIVE.pill
              : sim.estimatedCashTaxEuro > 0.5
                ? STATUS_HINT.pill
                : STATUS_POSITIVE.pill
          }`}
        >
          {sim.isLossYear
            ? 'Verlustjahr: 0 € Steuer!'
            : sim.estimatedCashTaxEuro > 0.5
              ? `Cash-Bedarf: ca. ${formatEuro(sim.estimatedCashTaxEuro)}`
              : 'Durch Freibetrag gedeckt ✓'}
        </span>
      </div>

      {/* 2. Steuerpult (SURFACE_CONTROL) */}
      <div className={`wb-card ${SURFACE_CONTROL} p-4 lg:p-6 space-y-4 lg:space-y-5`}>
        {/* Kopfzeile + Steuerjahr-Presets */}
        <div className="space-y-3.5 border-b border-white/[0.09] pb-3.5 lg:pb-4">
          <div className="space-y-1 min-w-0">
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              § 18 InvStG · Thesaurierende &amp; teil-ausschüttende Fonds
            </p>
            <h3 className="wb-print-ink font-serif-elegant text-lg lg:text-2xl font-semibold text-[#efe7dd]">
              Vorabpauschale &amp; Januar-Liquidität planen
            </h3>
            <p className="wb-print-muted hidden lg:block print:block text-xs text-[#efe7dd]/65">
              Mit offiziellem BMF-Basiszins 2026 (3,20&nbsp;%), Gewinn-Deckel, Ausschüttungen und Zwölftel-Regel für Sparpläne.
            </p>
          </div>

          {/* Steuerjahr-Presets + 3-Wege-Datenquelle-Umschalter */}
          <div className="wb-no-print flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2.5">
            <div className="grid grid-cols-2 sm:inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={handleSwitchToFundament}
                className={`min-h-[44px] rounded-lg px-2.5 lg:px-3 font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeInputMode === 'fundament'
                    ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                    : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                }`}
              >
                Aus Fundament (live)
              </button>
              <button
                type="button"
                onClick={handleSwitchToManual}
                className={`min-h-[44px] rounded-lg px-2.5 lg:px-3 font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeInputMode === 'manual'
                    ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                    : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                }`}
              >
                Manuell einstellen
              </button>
              <button
                type="button"
                onClick={handleSwitchToDepot}
                className={`col-span-2 sm:col-span-1 min-h-[44px] rounded-lg px-2.5 lg:px-3 font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeInputMode === 'depot'
                    ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                    : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                }`}
              >
                Aus Depot (je ETF)
              </button>
            </div>

            {/* Mobil (< lg): 1 ruhige Info-Zeile direkt unterm Toggle statt großer Box + doppeltem Button */}
            {isFundamentLive && (
              <p className="lg:hidden print:hidden px-0.5 text-[11px] leading-snug text-[#efe7dd]/70 tabular-nums">
                <strong className={STATUS_POSITIVE.text}>Live:</strong>{' '}
                {formatEuro(sim.effectiveStartEtfEuro)} ·{' '}
                {formatEuro(sim.effectiveMonthlySavingsEuro)}/Mt. ·{' '}
                {formatPercent(sim.effectiveAnnualGainPct, 1, 1, true)}
              </p>
            )}

            {isDepotMode && depotResult && depotResult.hasEtfs && (
              <p className="lg:hidden print:hidden px-0.5 text-[11px] leading-snug text-[#efe7dd]/70 tabular-nums">
                <strong className={STATUS_POSITIVE.text}>Depot {activeTaxYear}:</strong>{' '}
                {depotResult.rows.length}{' '}
                {depotResult.rows.length === 1 ? 'ETF' : 'ETFs'}
                {depotResult.accounts.length >= 2
                  ? ` · ${depotResult.accounts.length} Depots`
                  : ''}{' '}
                · <span className="yc-privacy-masked">{formatEuro(depotResult.afterTfsEuro)}</span> nach TFS
              </p>
            )}

            {/* Mobil (< lg): Steuerjahr 2026 | 2027 nebeneinander mit 1 gemeinsamen (i) */}
            <div className="lg:hidden print:hidden space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                <span className="text-[11px] font-medium text-[#efe7dd]/70">
                  Steuerjahr &amp; Basiszins
                </span>
                <InfoTooltip
                  title="BMF-Basiszins 2026 & Testwert 2027"
                  text="2026 (bestätigt): offizieller BMF-Basiszins 3,20 % (max. Basisertrag 70 % × 3,20 % = 2,24 %, Abbuchung Anfang Jan. 2027). 2027: editierbarer Richtwert bis zur BMF-Veröffentlichung Anfang Jan. 2027."
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onPatchVpState({
                      vpTaxYearPreset: '2026',
                      vpBasiszinsPct: BMF_BASISZINS_2026,
                    })
                  }
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-[11.5px] font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                    vpState.vpTaxYearPreset === '2026'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                  }`}
                >
                  2026 · BMF 3,20&nbsp;%
                </button>
                <button
                  type="button"
                  onClick={() => onPatchVpState({ vpTaxYearPreset: '2027custom' })}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-[11.5px] font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                    vpState.vpTaxYearPreset === '2027custom'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                  }`}
                >
                  2027 · Eigener Wert
                </button>
              </div>
            </div>

            {/* Desktop (lg+): 2 Buttons mit separatem (i) */}
            <div className="hidden lg:inline-flex items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onPatchVpState({
                      vpTaxYearPreset: '2026',
                      vpBasiszinsPct: BMF_BASISZINS_2026,
                    })
                  }
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                    vpState.vpTaxYearPreset === '2026'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                  }`}
                >
                  2026 · BMF 3,20&nbsp;%
                </button>
                <InfoTooltip
                  title="BMF-Basiszins 2026 (bestätigt: 3,20 %)"
                  text="Offizieller Basiszins für das Kalenderjahr 2026 (Abbuchung der Steuer Anfang Januar 2027). Der maximale Basisertrag beträgt 70 % × 3,20 % = 2,24 % des Jahresanfangswerts."
                />
              </div>

              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPatchVpState({ vpTaxYearPreset: '2027custom' })}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                    vpState.vpTaxYearPreset === '2027custom'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                  }`}
                >
                  2027 · Eigener Wert
                </button>
                <InfoTooltip
                  title="Basiszins 2027 (eigener Testwert)"
                  text="Der offizielle Basiszins für 2027 (Abbuchung Anfang Jan. 2028) wird erst Anfang Januar 2027 vom Bundesfinanzministerium veröffentlicht – hier vorab als editierbarer Richtwert frei testbar."
                />
              </div>
            </div>
          </div>
        </div>

        {/* Optionaler Slider bei 2027 · Eigener Wert */}
        {vpState.vpTaxYearPreset === '2027custom' && (
          <div className={`rounded-xl border p-3.5 space-y-2 ${STATUS_HINT.box}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <span className="font-semibold text-[#efe7dd]">
                Eigener Basiszins-Richtwert (unverbindliche Simulation):{' '}
                <strong className="text-[#e0937a]">
                  {formatPercent(sim.activeBasiszinsPct, 2, 2)}
                </strong>{' '}
                <span className="font-normal text-[#efe7dd]/65">
                  (Basisertrag 70&nbsp;% = {formatPercent(sim.basisertragFactorPct, 2, 2)})
                </span>
              </span>
              <span className="text-[11px] text-[#d8a47f]">
                Editierbarer Richtwert (noch nicht vom BMF festgelegt)
              </span>
            </div>
            <div className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#0b0b0b] px-3">
              <input
                type="range"
                min={0.0}
                max={5.5}
                step={0.05}
                aria-label="Eigener Basiszins-Richtwert in Prozent"
                value={clamp(vpState.vpBasiszinsPct, 0, 5.5)}
                onChange={(e) =>
                  onPatchVpState({
                    vpBasiszinsPct: Math.round(Number(e.target.value) * 100) / 100,
                  })
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(clamp(vpState.vpBasiszinsPct, 0, 5.5) / 5.5) * 100}%, #222222 ${(clamp(vpState.vpBasiszinsPct, 0, 5.5) / 5.5) * 100}%, #222222 100%)`,
                }}
              />
            </div>
          </div>
        )}

        {/* ===== MODUS: AUS DEPOT (JE ETF, § 18 / § 20 InvStG) ===== */}
        {isDepotMode && depotResult && (
          <div className="space-y-4">
            {/* Kompakte Steuer- & Schätz-Leiste */}
            <div className="rounded-xl border border-white/[0.08] bg-[#121110] p-3.5 space-y-3 text-xs tabular-nums">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-semibold text-[#efe7dd]">
                    {depotResult.hasEtfs ? (
                      <>
                        <span className={STATUS_POSITIVE.text}>
                          Einzelberechnung aktiv ({activeTaxYear}):
                        </span>{' '}
                        {depotResult.rows.length}{' '}
                        {depotResult.rows.length === 1 ? 'ETF / Fonds' : 'ETFs / Fonds'}
                        {depotResult.accounts.length >= 2
                          ? ` in ${depotResult.accounts.length} Depots`
                          : ''}
                      </>
                    ) : (
                      <span>Keine offenen Fonds/ETFs im Steuerjahr {activeTaxYear}</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
                    Jeder ETF wird separat berechnet (keine Verrechnung von Verlusten oder Ausschüttungen zwischen Fonds).
                    {depotResult.excludedNonEtfCount > 0 && (
                      <>
                        {' '}
                        {depotResult.excludedNonEtfCount}{' '}
                        {depotResult.excludedNonEtfCount === 1
                          ? 'Nicht-ETF-Position ignoriert'
                          : 'Nicht-ETF-Positionen ignoriert'}
                        .
                      </>
                    )}
                    {depotResult.soldOutInYearCount > 0 && (
                      <>
                        {' '}
                        {depotResult.soldOutInYearCount} im Jahr {activeTaxYear} komplett verkauft (0&nbsp;€).
                      </>
                    )}
                  </p>
                </div>

                {/* Quellen-Legende (kompakt) */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-[10px] font-semibold">
                  <span className="rounded-full border border-[#7ab093]/40 bg-[#7ab093]/12 px-2 py-0.5 text-[#7ab093]">
                    Exakt / Ist
                  </span>
                  <span className="rounded-full border border-white/20 bg-white/[0.06] px-2 py-0.5 text-[#efe7dd]/80">
                    Snapshot
                  </span>
                  <span className="rounded-full border border-[#d8a47f]/40 bg-[#d8a47f]/12 px-2 py-0.5 text-[#d8a47f]">
                    Geschätzt
                  </span>
                </div>
              </div>

              {/* Schätz-Wachstum für fehlende Jahresanfangskurse */}
              {depotResult.hasEtfs && depotResult.hasAnyEstimatedPrice && (
                <div className="border-t border-white/[0.07] pt-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <label
                      htmlFor="vp-depot-fallback-gain"
                      className="text-[11px] font-medium text-[#efe7dd]/75"
                    >
                      Schätz-Wachstum für fehlende Jahresanfangskurse:
                    </label>
                    <InfoTooltip
                      title="Rückrechnung ohne Jahresanfangskurs"
                      text="Liegt für einen ETF noch kein manueller Jahresanfangskurs oder Snapshot vor, wird der geschätzte Startkurs rückwärts über diesen Prozentsatz aus dem aktuellen Depot-Kurs ermittelt. Sobald du deinen echten Kurs direkt in der Zeile einträgst, gilt er als Exakt."
                    />
                  </div>
                  <div className="flex w-full sm:w-auto items-center gap-2 shrink-0">
                    <input
                      type="range"
                      min={-10}
                      max={20}
                      step={0.5}
                      aria-label="Schätz-Wachstum in Prozent"
                      value={clamp(vpState.vpAnnualGainPct, -10, 20)}
                      onChange={(e) =>
                        onPatchVpState({ vpAnnualGainPct: Number(e.target.value) })
                      }
                      className="wb-slider min-w-0 flex-1 sm:w-32 sm:flex-none"
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((clamp(vpState.vpAnnualGainPct, -10, 20) + 10) / 30) * 100}%, #222222 ${((clamp(vpState.vpAnnualGainPct, -10, 20) + 10) / 30) * 100}%, #222222 100%)`,
                      }}
                    />
                    <div className="relative w-[78px] shrink-0">
                      <input
                        id="vp-depot-fallback-gain"
                        type="number"
                        min={-99}
                        max={999}
                        step={0.5}
                        aria-label="Schätz-Wachstum in Prozent (Zahl)"
                        value={vpState.vpAnnualGainPct}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          if (Number.isFinite(raw)) {
                            onPatchVpState({ vpAnnualGainPct: clamp(raw, -99, 999) });
                          }
                        }}
                        className="yc-no-spinner h-9 w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-2 pr-6 text-right text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#efe7dd]/45">
                        %
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Leerzustand: 0 ETFs im Depot */}
            {!depotResult.hasEtfs ? (
              <div className={`${SURFACE_LEDGER} p-5 lg:p-6 text-center space-y-3`}>
                <p className="font-serif-elegant text-base lg:text-lg font-semibold text-[#efe7dd]">
                  Noch keine Fonds oder ETFs in <span className="text-[#e0937a]">02 Depot</span>
                </p>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-[#efe7dd]/65">
                  Für die Einzelberechnung nach §&nbsp;18 InvStG werden ausschließlich ETFs und Fonds ausgewertet (inkl. Geldmarkt-/Anleihen-ETFs wie XEON). Einzelaktien, Krypto, Edelmetalle und Tagesgeld bleiben außen vor.
                  {depotResult.excludedNonEtfCount > 0 && (
                    <>
                      {' '}
                      Aktuell werden {depotResult.excludedNonEtfCount}{' '}
                      {depotResult.excludedNonEtfCount === 1
                        ? 'Nicht-ETF-Position ignoriert'
                        : 'Nicht-ETF-Positionen ignoriert'}
                      .
                    </>
                  )}
                  {depotResult.soldOutInYearCount > 0 && (
                    <>
                      {' '}
                      {depotResult.soldOutInYearCount} im Jahr {activeTaxYear} vollständig verkaufte(r) ETF(s) ergeben 0&nbsp;€.
                    </>
                  )}
                </p>
                <div className="wb-no-print flex flex-wrap items-center justify-center gap-2 pt-1">
                  {onNavigateToDepot && (
                    <button
                      type="button"
                      onClick={onNavigateToDepot}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/60 bg-[#e0937a] px-4 text-xs font-bold text-[#141414] transition hover:bg-[#e8a48d] cursor-pointer"
                    >
                      <span>Zu 02 Depot</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSwitchToFundament}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#121110] px-3.5 text-xs font-semibold text-[#efe7dd] transition hover:border-[#e0937a]/50 cursor-pointer"
                  >
                    Aus Fundament (live)
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchToManual}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#121110] px-3.5 text-xs font-semibold text-[#efe7dd] transition hover:border-[#e0937a]/50 cursor-pointer"
                  >
                    Manuell einstellen
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Desktop (lg+): Kompakte, ruhige ETF-Tabelle ohne Überladen */}
                <div className="hidden lg:block rounded-xl border border-white/[0.08] bg-[#11100f] overflow-hidden">
                  <table className="w-full border-collapse text-left text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-[#171514] text-[10px] font-bold uppercase tracking-[0.12em] text-[#efe7dd]/60">
                        <th className="py-2.5 pl-3 pr-2">ETF &amp; Tranchen</th>
                        <th className="py-2.5 px-2 text-right">
                          <span className="inline-flex items-center justify-end gap-1">
                            <span>Kurs Anf. / Ende (€)</span>
                            <InfoTooltip
                              title="Rücknahmepreis Jahresbeginn & -ende"
                              text="§ 18 Abs. 1 InvStG: Auch bei unterjährigen Käufen zählt der volle Jahres-Basisertrag vom Rücknahmepreis zu Jahresbeginn (ersatzweise Börsenpreis) — erst danach greift die Zwölftel-Regel."
                            />
                          </span>
                        </th>
                        <th className="py-2.5 px-2 text-right">
                          <span className="inline-flex items-center justify-end gap-1">
                            <span>Aussch. brutto</span>
                            <InfoTooltip
                              title="Brutto-Ausschüttungen je ETF"
                              text="Nur diesem ETF zugeordnete Brutto-Ausschüttungen im Steuerjahr (inkl. ausländischer Quellensteuer, vor Teilfreistellung). Keine Verrechnung zwischen Fonds."
                            />
                          </span>
                        </th>
                        <th className="py-2.5 px-2 text-center">TFS</th>
                        <th className="py-2.5 pl-2 pr-3 text-right text-[#e0937a]">
                          Vorabp. nach TFS
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {depotResult.rows.map((row) => {
                        const ovKey = makeVpEtfOverrideKey(activeTaxYear, row.positionId);
                        const ov = vpState.vpEtfOverrides?.[ovKey];
                        const startBadge = getPriceSourceBadge(
                          row.startPriceSource,
                          row.startSnapshotDate
                        );
                        const endBadge = getPriceSourceBadge(
                          row.endPriceSource,
                          row.endSnapshotDate
                        );
                        const distBadge = getDistSourceBadge(row.distributionsSource);
                        const isExpanded = Boolean(expandedTrancheIds[row.positionId]);
                        const showMonthsLabel =
                          Math.abs(row.effectiveTwelfthsAvg - 1) < 1e-6
                            ? '12/12'
                            : `Ø ${formatPricePlainDE(row.effectiveTwelfthsAvg * 12).replace(',00', '')}/12`;

                        return (
                          <React.Fragment key={row.positionId}>
                            <tr className="hover:bg-white/[0.02] transition-colors align-top">
                              {/* 1. ETF & Bestand / Tranchen */}
                              <td className="py-3 pl-3 pr-2 max-w-[235px]">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-start justify-between gap-1.5 min-w-0">
                                    <span className="truncate font-semibold text-[#efe7dd]">
                                      {row.title}
                                    </span>
                                    {row.hasAnyOverride && (
                                      <button
                                        type="button"
                                        title="Alle manuellen Steuerwerte dieses ETFs zurücksetzen"
                                        aria-label={`Werte für ${row.title} zurücksetzen`}
                                        onClick={() => handleResetEtfOverride(row.positionId)}
                                        className="shrink-0 inline-flex h-5 w-5 items-center justify-center rounded border border-white/10 bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
                                      >
                                        <RotateCcw className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                                    <span className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-bold text-[#e0937a]">
                                      {row.ticker}
                                    </span>
                                    <span className="rounded border border-[#e0937a]/25 bg-[#e0937a]/[0.08] px-1.5 py-0.5 font-medium text-[#e0937a]">
                                      {row.distPolicy === 'acc' ? 'Acc' : 'Dist'}
                                    </span>
                                    {depotResult.accounts.length >= 2 && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0c0b0a] px-1.5 py-0.5 text-[#efe7dd]/75 max-w-[110px]">
                                        <span
                                          className="h-1.5 w-1.5 rounded-full shrink-0"
                                          style={{ backgroundColor: row.accountColor }}
                                        />
                                        <span className="truncate">{row.accountName}</span>
                                      </span>
                                    )}
                                    {row.isReserveFund && (
                                      <span className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 text-[#efe7dd]/70">
                                        Geldmarkt
                                      </span>
                                    )}
                                    {row.hasMigratedLot && (
                                      <span className="rounded border border-[#d8a47f]/40 bg-[#d8a47f]/12 px-1.5 py-0.5 font-medium text-[#d8a47f]">
                                        Kaufmonat prüfen
                                      </span>
                                    )}
                                    {row.hasTransferredLot && (
                                      <span className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 text-[#efe7dd]/70">
                                        Übertrag
                                      </span>
                                    )}
                                    {row.isLossYear && (
                                      <span className="rounded border border-[#7ab093]/40 bg-[#7ab093]/12 px-1.5 py-0.5 font-semibold text-[#7ab093]">
                                        Verlustjahr → 0&nbsp;€
                                      </span>
                                    )}
                                    {!row.isLossYear && row.isGainCapped && (
                                      <span className="rounded border border-[#d8a47f]/35 bg-[#d8a47f]/10 px-1.5 py-0.5 text-[#d8a47f]">
                                        Deckel
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2 text-[10.5px] text-[#efe7dd]/60">
                                    <span>
                                      {formatUnitsShortDE(row.openUnits)} Stk. · {showMonthsLabel}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => toggleTrancheDetail(row.positionId)}
                                      className="inline-flex items-center gap-0.5 text-[#e0937a]/90 hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 p-0 text-[10.5px]"
                                    >
                                      <span>
                                        {row.tranches.length}{' '}
                                        {row.tranches.length === 1 ? 'Tranche' : 'Tranchen'}
                                      </span>
                                      <ChevronDown
                                        className={`h-3 w-3 transition-transform ${
                                          isExpanded ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </button>
                                  </div>
                                </div>
                              </td>

                              {/* 2. Kurs Jahresanfang / Ende */}
                              <td className="py-3 px-2 w-[178px]">
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <span
                                      title={startBadge.title}
                                      className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-semibold ${startBadge.className}`}
                                    >
                                      Anf. {startBadge.shortLabel}
                                    </span>
                                    <div className="w-[78px] yc-privacy-masked">
                                      <OptionalDecimalEuroInput
                                        id={`vp-start-${row.positionId}`}
                                        ariaLabel={`Jahresanfangskurs ${activeTaxYear} für ${row.title} in Euro`}
                                        value={ov?.startPriceEur}
                                        computedFallback={row.startPriceEur}
                                        compact
                                        onCommit={(next) =>
                                          handlePatchEtfOverride(row.positionId, {
                                            startPriceEur: next,
                                          })
                                        }
                                      />
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-end gap-1.5">
                                    <span
                                      title={endBadge.title}
                                      className={`shrink-0 rounded border px-1 py-0.5 text-[9px] font-semibold ${endBadge.className}`}
                                    >
                                      End. {endBadge.shortLabel}
                                    </span>
                                    <div className="w-[78px] yc-privacy-masked">
                                      <OptionalDecimalEuroInput
                                        id={`vp-end-${row.positionId}`}
                                        ariaLabel={`Jahresendkurs ${activeTaxYear} für ${row.title} in Euro`}
                                        value={ov?.endPriceEur}
                                        computedFallback={row.endPriceEur}
                                        compact
                                        onCommit={(next) =>
                                          handlePatchEtfOverride(row.positionId, {
                                            endPriceEur: next,
                                          })
                                        }
                                      />
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* 3. Ausschüttung brutto */}
                              <td className="py-3 px-2 w-[112px]">
                                <div className="space-y-1 flex flex-col items-end">
                                  <div className="w-[88px] yc-privacy-masked">
                                    <OptionalDecimalEuroInput
                                      id={`vp-dist-${row.positionId}`}
                                      ariaLabel={`Brutto-Ausschüttungen ${activeTaxYear} für ${row.title} in Euro`}
                                      value={ov?.distributionsGrossEur}
                                      computedFallback={row.distributionsGrossEur}
                                      allowZero
                                      compact
                                      onCommit={(next) =>
                                        handlePatchEtfOverride(row.positionId, {
                                          distributionsGrossEur: next,
                                        })
                                      }
                                    />
                                  </div>
                                  <span
                                    title={distBadge.title}
                                    className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${distBadge.className}`}
                                  >
                                    {distBadge.label}
                                  </span>
                                </div>
                              </td>

                              {/* 4. Teilfreistellung § 20 */}
                              <td className="py-3 px-2 w-[82px] text-center">
                                <select
                                  aria-label={`Teilfreistellung für ${row.title}`}
                                  value={row.effectiveTfsPct}
                                  onChange={(e) => {
                                    const next = Number(e.target.value) as VpTfsPct;
                                    handlePatchEtfOverride(row.positionId, {
                                      tfsPct:
                                        next === row.defaultTfsPct ? undefined : next,
                                    });
                                  }}
                                  className={`h-8 w-[68px] rounded-lg border bg-[#0b0b0b] px-1.5 text-[11px] font-semibold tabular-nums outline-none focus:border-[#e0937a] cursor-pointer ${
                                    ov?.tfsPct !== undefined
                                      ? 'border-[#e0937a]/55 text-[#e0937a]'
                                      : 'border-white/12 text-[#efe7dd]/85'
                                  }`}
                                >
                                  {VP_TFS_OPTIONS.map((opt) => (
                                    <option
                                      key={opt.val}
                                      value={opt.val}
                                      className="bg-[#11100f] text-[#efe7dd]"
                                    >
                                      {opt.shortLabel}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              {/* 5. Vorabpauschale Ergebnis */}
                              <td className="py-3 pl-2 pr-3 text-right whitespace-nowrap">
                                <p className="yc-privacy-masked text-sm font-bold text-[#efe7dd]">
                                  {formatEuroExact(row.afterTfsEur)}
                                </p>
                                <p className="yc-privacy-masked text-[10.5px] text-[#efe7dd]/60">
                                  vor TFS: {formatEuroExact(row.vapBeforeTfsEur)}
                                </p>
                                <p className="yc-privacy-masked text-[10px] text-[#efe7dd]/48">
                                  Basis: {formatEuroExact(row.rawBasisertragEur)}
                                </p>
                              </td>
                            </tr>

                            {isExpanded && (
                              <tr className="bg-[#0e0d0c]">
                                <td colSpan={5} className="px-4 py-2.5 text-[11px] text-[#efe7dd]/70">
                                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5">
                                    <span className="font-semibold text-[#efe7dd]/85">
                                      Offene FIFO-Tranchen zum 31.12.{activeTaxYear} (§&nbsp;18 Abs.&nbsp;2 InvStG)
                                    </span>
                                    {row.isin && (
                                      <span className="text-[10.5px] text-[#efe7dd]/45">
                                        ISIN {row.isin}
                                      </span>
                                    )}
                                  </div>
                                  <div className="space-y-1">
                                    {row.tranches.map((tr) => (
                                      <div
                                        key={tr.lotId}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#141312] px-2.5 py-1.5"
                                      >
                                        <span className="tabular-nums">
                                          Kauf:{' '}
                                          <strong className="text-[#efe7dd]">
                                            {tr.purchaseDate.split('-').reverse().join('.')}
                                          </strong>
                                          {tr.transferredFromAccountId && (
                                            <span className="ml-1.5 text-[10px] text-[#e0937a]">
                                              (Übertrag — Kaufdatum erhalten)
                                            </span>
                                          )}
                                          {tr.migrated && (
                                            <span className="ml-1.5 text-[10px] text-[#d8a47f]">
                                              (Altbestand — Kaufmonat prüfen)
                                            </span>
                                          )}
                                        </span>
                                        <span className="tabular-nums text-[#efe7dd]/80">
                                          {formatUnitsShortDE(tr.remainingQty)} Stk. ·{' '}
                                          <strong className="text-[#e0937a]">
                                            {tr.monthsHeld}/12
                                          </strong>
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobil (< lg): Gestapelte ETF-Karten — KEINE überlaufende Tabelle! */}
                <div className="lg:hidden space-y-2.5 tabular-nums">
                  {depotResult.rows.map((row) => {
                    const ovKey = makeVpEtfOverrideKey(activeTaxYear, row.positionId);
                    const ov = vpState.vpEtfOverrides?.[ovKey];
                    const startBadge = getPriceSourceBadge(
                      row.startPriceSource,
                      row.startSnapshotDate
                    );
                    const endBadge = getPriceSourceBadge(
                      row.endPriceSource,
                      row.endSnapshotDate
                    );
                    const distBadge = getDistSourceBadge(row.distributionsSource);
                    const isExpanded = Boolean(expandedTrancheIds[row.positionId]);
                    const showMonthsLabel =
                      Math.abs(row.effectiveTwelfthsAvg - 1) < 1e-6
                        ? '12/12'
                        : `Ø ${formatPricePlainDE(row.effectiveTwelfthsAvg * 12).replace(',00', '')}/12`;

                    return (
                      <div
                        key={`m-${row.positionId}`}
                        className="rounded-xl border border-white/[0.09] bg-[#11100f] p-3.5 space-y-3"
                      >
                        {/* Kopf: Titel + Ergebnis */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-semibold text-[#efe7dd] leading-snug">
                              {row.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1 text-[10px]">
                              <span className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 font-bold text-[#e0937a]">
                                {row.ticker}
                              </span>
                              <span className="rounded border border-[#e0937a]/25 bg-[#e0937a]/[0.08] px-1.5 py-0.5 font-medium text-[#e0937a]">
                                {row.distPolicy === 'acc' ? 'Acc' : 'Dist'}
                              </span>
                              {depotResult.accounts.length >= 2 && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0c0b0a] px-1.5 py-0.5 text-[#efe7dd]/75">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: row.accountColor }}
                                  />
                                  <span>{row.accountName}</span>
                                </span>
                              )}
                              {row.isReserveFund && (
                                <span className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 text-[#efe7dd]/70">
                                  Geldmarkt
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="yc-privacy-masked font-serif-elegant text-base font-bold text-[#efe7dd] leading-tight">
                              {formatEuroExact(row.afterTfsEur)}
                            </p>
                            <p className="yc-privacy-masked text-[10px] text-[#efe7dd]/55">
                              vor TFS: {formatEuroExact(row.vapBeforeTfsEur)}
                            </p>
                          </div>
                        </div>

                        {/* Status-Pills & Tranchen-Toggle */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[#efe7dd]/70">
                              {formatUnitsShortDE(row.openUnits)} Stk. · {showMonthsLabel}
                            </span>
                            {row.hasMigratedLot && (
                              <span className="rounded border border-[#d8a47f]/40 bg-[#d8a47f]/12 px-1.5 py-0.5 text-[10px] font-medium text-[#d8a47f]">
                                Kaufmonat prüfen
                              </span>
                            )}
                            {row.hasTransferredLot && (
                              <span className="rounded border border-white/15 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#efe7dd]/70">
                                Übertrag
                              </span>
                            )}
                            {row.isLossYear && (
                              <span className="rounded border border-[#7ab093]/40 bg-[#7ab093]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#7ab093]">
                                Verlustjahr → 0&nbsp;€
                              </span>
                            )}
                            {!row.isLossYear && row.isGainCapped && (
                              <span className="rounded border border-[#d8a47f]/35 bg-[#d8a47f]/10 px-1.5 py-0.5 text-[10px] text-[#d8a47f]">
                                Gewinn-Deckel
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleTrancheDetail(row.positionId)}
                              className="inline-flex min-h-[32px] items-center gap-0.5 text-[11px] font-medium text-[#e0937a] bg-transparent border-0 p-0 cursor-pointer"
                            >
                              <span>
                                {row.tranches.length}{' '}
                                {row.tranches.length === 1 ? 'Tranche' : 'Tranchen'}
                              </span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                            {row.hasAnyOverride && (
                              <button
                                type="button"
                                aria-label={`Werte für ${row.title} zurücksetzen`}
                                onClick={() => handleResetEtfOverride(row.positionId)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-[#0b0b0b] px-2 text-[10px] text-[#efe7dd]/70 cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Reset</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* 2×2 Eingabe-Raster (mind. 44 px Tippfläche) */}
                        <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <label
                                htmlFor={`vp-m-start-${row.positionId}`}
                                className="text-[#efe7dd]/70"
                              >
                                Anf. (€)
                              </label>
                              <span
                                className={`rounded border px-1 py-0.5 text-[9px] font-semibold ${startBadge.className}`}
                              >
                                {startBadge.shortLabel}
                              </span>
                            </div>
                            <div className="yc-privacy-masked">
                              <OptionalDecimalEuroInput
                                id={`vp-m-start-${row.positionId}`}
                                ariaLabel={`Jahresanfangskurs ${activeTaxYear} für ${row.title} in Euro`}
                                value={ov?.startPriceEur}
                                computedFallback={row.startPriceEur}
                                onCommit={(next) =>
                                  handlePatchEtfOverride(row.positionId, {
                                    startPriceEur: next,
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <label
                                htmlFor={`vp-m-end-${row.positionId}`}
                                className="text-[#efe7dd]/70"
                              >
                                Ende (€)
                              </label>
                              <span
                                className={`rounded border px-1 py-0.5 text-[9px] font-semibold ${endBadge.className}`}
                              >
                                {endBadge.shortLabel}
                              </span>
                            </div>
                            <div className="yc-privacy-masked">
                              <OptionalDecimalEuroInput
                                id={`vp-m-end-${row.positionId}`}
                                ariaLabel={`Jahresendkurs ${activeTaxYear} für ${row.title} in Euro`}
                                value={ov?.endPriceEur}
                                computedFallback={row.endPriceEur}
                                onCommit={(next) =>
                                  handlePatchEtfOverride(row.positionId, {
                                    endPriceEur: next,
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <label
                                htmlFor={`vp-m-dist-${row.positionId}`}
                                className="text-[#efe7dd]/70"
                              >
                                Aussch. (€)
                              </label>
                              <span
                                className={`rounded border px-1 py-0.5 text-[9px] font-semibold ${distBadge.className}`}
                              >
                                {distBadge.shortLabel}
                              </span>
                            </div>
                            <div className="yc-privacy-masked">
                              <OptionalDecimalEuroInput
                                id={`vp-m-dist-${row.positionId}`}
                                ariaLabel={`Brutto-Ausschüttungen ${activeTaxYear} für ${row.title} in Euro`}
                                value={ov?.distributionsGrossEur}
                                computedFallback={row.distributionsGrossEur}
                                allowZero
                                onCommit={(next) =>
                                  handlePatchEtfOverride(row.positionId, {
                                    distributionsGrossEur: next,
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`vp-m-tfs-${row.positionId}`}
                              className="block text-[#efe7dd]/70"
                            >
                              TFS (§&nbsp;20)
                            </label>
                            <select
                              id={`vp-m-tfs-${row.positionId}`}
                              aria-label={`Teilfreistellung für ${row.title}`}
                              value={row.effectiveTfsPct}
                              onChange={(e) => {
                                const next = Number(e.target.value) as VpTfsPct;
                                handlePatchEtfOverride(row.positionId, {
                                  tfsPct:
                                    next === row.defaultTfsPct ? undefined : next,
                                });
                              }}
                              className={`min-h-[44px] w-full rounded-lg border bg-[#0b0b0b] px-2 text-xs font-semibold tabular-nums outline-none focus:border-[#e0937a] ${
                                ov?.tfsPct !== undefined
                                  ? 'border-[#e0937a]/55 text-[#e0937a]'
                                  : 'border-white/12 text-[#efe7dd]/85'
                              }`}
                            >
                              {VP_TFS_OPTIONS.map((opt) => (
                                <option
                                  key={opt.val}
                                  value={opt.val}
                                  className="bg-[#11100f] text-[#efe7dd]"
                                >
                                  {opt.val === 30
                                    ? 'Aktien (30 %)'
                                    : opt.val === 15
                                      ? 'Misch (15 %)'
                                      : opt.val === 0
                                        ? 'Renten (0 %)'
                                        : opt.val === 60
                                          ? 'Immo (60 %)'
                                          : 'Ausl. (80 %)'}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Aufklappbare Tranchen-Liste mobil */}
                        {isExpanded && (
                          <div className="border-t border-white/[0.07] pt-2.5 space-y-1.5 text-[11px]">
                            <p className="font-semibold text-[#efe7dd]/80">
                              Offene Tranchen zum 31.12.{activeTaxYear}
                            </p>
                            {row.tranches.map((tr) => (
                              <div
                                key={tr.lotId}
                                className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/[0.06] bg-[#161413] px-2.5 py-1.5"
                              >
                                <span className="text-[#efe7dd]/80">
                                  {tr.purchaseDate.split('-').reverse().join('.')}
                                  {tr.transferredFromAccountId && ' · Übertrag'}
                                  {tr.migrated && ' · Kaufmonat prüfen'}
                                </span>
                                <span className="text-[#efe7dd]/75">
                                  {formatUnitsShortDE(tr.remainingQty)} Stk. ·{' '}
                                  <strong className="text-[#e0937a]">
                                    {tr.monthsHeld}/12
                                  </strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Aufteilung je Bank / Depot (nur ab 2 Depots!) */}
                {depotResult.accounts.length >= 2 && (
                  <div className={`${SURFACE_LEDGER} p-3.5 lg:p-4 space-y-3 tabular-nums`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-4 w-4 shrink-0 text-[#e0937a]" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#efe7dd]">
                          Aufteilung je Bank / Depot · FSA {activeDebitYear}
                        </h4>
                        <InfoTooltip
                          title="Freistellungsauftrag je Bank"
                          text={`Bei mehreren Depots rechnet jede Bank separat ab. Trage optional deinen für ${activeDebitYear} bei jeder Bank hinterlegten Freistellungsauftrag ein — sonst wird dein freier Pauschbetrag automatisch als Vorschlag verteilt.`}
                        />
                      </div>

                      {depotResult.hasExplicitAccountFsa && (
                        <button
                          type="button"
                          onClick={handleClearAccountFsaForYear}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-[#0d0c0c] px-2.5 text-[11px] font-medium text-[#e0937a] hover:border-[#e0937a]/45 transition cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Auto-Vorschlag</span>
                        </button>
                      )}
                    </div>

                    {depotResult.isAccountFsaOverAllocated && (
                      <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] ${STATUS_CAUTION.box}`}>
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c96a61]" />
                        <span>
                          Überverteilung: Deine eingetragenen Bank-Freistellungsaufträge ergeben{' '}
                          <strong className="yc-privacy-masked">
                            {formatEuro(depotResult.accountFsaAllocatedTotalEur)}
                          </strong>{' '}
                          und überschreiten dein Jahreslimit von{' '}
                          <strong>{formatEuro(vpState.vpAllowanceTotal)}</strong>.
                        </span>
                      </div>
                    )}

                    {/* Desktop Bank-Tabelle (md+) */}
                    <div className="hidden md:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#11100f]">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-white/[0.08] text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/60">
                            <th className="py-2 pl-3 pr-2 font-semibold">Bank / Depot</th>
                            <th className="py-2 px-2 text-right font-semibold">ETFs</th>
                            <th className="py-2 px-2 text-right font-semibold">Nach TFS</th>
                            <th className="py-2 px-2 text-right font-semibold">
                              FSA {activeDebitYear} (€)
                            </th>
                            <th className="py-2 px-2 text-right font-semibold">Steuerpfl.</th>
                            <th className="py-2 pl-2 pr-3 text-right font-semibold text-[#e0937a]">
                              Cash Jan.
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {depotResult.accounts.map((acc) => (
                            <tr key={acc.accountId}>
                              <td className="py-2.5 pl-3 pr-2">
                                <span className="inline-flex items-center gap-2 font-semibold text-[#efe7dd]">
                                  <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{ backgroundColor: acc.accountColor }}
                                  />
                                  <span>{acc.accountName}</span>
                                </span>
                              </td>
                              <td className="py-2.5 px-2 text-right text-[#efe7dd]/70">
                                {acc.etfCount}
                              </td>
                              <td className="py-2.5 px-2 text-right yc-privacy-masked text-[#efe7dd]">
                                {formatEuroExact(acc.afterTfsEur)}
                              </td>
                              <td className="py-2.5 px-2 text-right">
                                <div className="ml-auto w-[96px] yc-privacy-masked">
                                  <OptionalDecimalEuroInput
                                    id={`vp-acc-fsa-${acc.accountId}`}
                                    ariaLabel={`Freistellungsauftrag ${activeDebitYear} für ${acc.accountName}`}
                                    value={acc.explicitFsaEur ?? undefined}
                                    computedFallback={acc.appliedFsaEur}
                                    allowZero
                                    compact
                                    onCommit={(next) =>
                                      handleSetAccountFsa(
                                        acc.accountId,
                                        next === undefined ? null : Math.round(next)
                                      )
                                    }
                                  />
                                </div>
                                {acc.isAutoSuggestedFsa && (
                                  <span className="block text-[9.5px] text-[#efe7dd]/45 mt-0.5">
                                    Auto-Vorschlag
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-right yc-privacy-masked text-[#efe7dd]/80">
                                {formatEuroExact(acc.taxableVorabEur)}
                              </td>
                              <td className="py-2.5 pl-2 pr-3 text-right yc-privacy-masked font-bold text-[#e0937a]">
                                {acc.estimatedCashTaxEur > 0
                                  ? formatEuroExact(acc.estimatedCashTaxEur)
                                  : '0,00\u00a0€'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobil Bank-Karten (< md) */}
                    <div className="md:hidden space-y-2">
                      {depotResult.accounts.map((acc) => (
                        <div
                          key={`m-acc-${acc.accountId}`}
                          className="rounded-xl border border-white/[0.08] bg-[#11100f] p-3 space-y-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-semibold text-[#efe7dd] min-w-0">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: acc.accountColor }}
                              />
                              <span className="truncate">{acc.accountName}</span>
                              <span className="text-[10.5px] font-normal text-[#efe7dd]/50">
                                ({acc.etfCount} {acc.etfCount === 1 ? 'ETF' : 'ETFs'})
                              </span>
                            </span>
                            <strong className="yc-privacy-masked text-[#e0937a] shrink-0">
                              {acc.estimatedCashTaxEur > 0
                                ? formatEuroExact(acc.estimatedCashTaxEur)
                                : '0,00\u00a0€'}
                            </strong>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px] text-[#efe7dd]/70">
                            <div>
                              <span className="block text-[10px] text-[#efe7dd]/50">
                                Nach TFS
                              </span>
                              <span className="yc-privacy-masked font-semibold text-[#efe7dd]">
                                {formatEuroExact(acc.afterTfsEur)}
                              </span>
                            </div>
                            <div className="space-y-1">
                              <label
                                htmlFor={`vp-m-acc-fsa-${acc.accountId}`}
                                className="block text-[10px] text-[#efe7dd]/50"
                              >
                                FSA {activeDebitYear} (€){acc.isAutoSuggestedFsa ? ' · Auto' : ''}
                              </label>
                              <div className="yc-privacy-masked">
                                <OptionalDecimalEuroInput
                                  id={`vp-m-acc-fsa-${acc.accountId}`}
                                  ariaLabel={`Freistellungsauftrag ${activeDebitYear} für ${acc.accountName}`}
                                  value={acc.explicitFsaEur ?? undefined}
                                  computedFallback={acc.appliedFsaEur}
                                  allowZero
                                  onCommit={(next) =>
                                    handleSetAccountFsa(
                                      acc.accountId,
                                      next === undefined ? null : Math.round(next)
                                    )
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Transparenz-Hinweis bei Schätzungen / migrierten Altbeständen */}
                {(depotResult.hasAnyEstimatedPrice ||
                  depotResult.hasAnyEstimatedDist ||
                  depotResult.hasAnyMigratedLot) && (
                  <p className="flex items-start gap-2 px-0.5 text-[11px] leading-relaxed text-[#d8a47f]/90">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Einzelne Werte sind noch als{' '}
                      <strong>Geschätzt</strong>
                      {depotResult.hasAnyMigratedLot ? ' bzw. Kaufmonat prüfen' : ''}{' '}
                      markiert. Trage echte Jahresanfangs-/Endkurse oder Ist-Ausschüttungen direkt in der ETF-Zeile nach — sie werden lokal gespeichert und mitgesichert.
                    </span>
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* ===== MODI: AUS FUNDAMENT (LIVE) & MANUELL EINSTELLEN ===== */}
        {!isDepotMode && (
          <>
        {/* Live-Fundament-Infoleiste (nur Desktop lg+; Mobil zeigt 1 ruhige Info-Zeile unterm Toggle) */}
        {isFundamentLive && (
          <div className="wb-no-print hidden lg:flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.07] px-3.5 py-2.5 text-xs tabular-nums">
            <span className="text-[#efe7dd]/85">
              <strong className={STATUS_POSITIVE.text}>Live verknüpft mit Fundament:</strong>{' '}
              ETF-Startwert {formatEuro(sim.effectiveStartEtfEuro)} · ETF-Sparplan{' '}
              {formatEuro(sim.effectiveMonthlySavingsEuro)}/Mt. ({safeEtfAllocPct}&nbsp;% ×{' '}
              {formatEuro(fundamentMonthlySavings)}) · Rendite{' '}
              {formatPercent(sim.effectiveAnnualGainPct, 1, 1, true)}
            </span>
            <button
              type="button"
              onClick={handleSwitchToManual}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 text-[11px] font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              Manuell anpassen
            </button>
          </div>
        )}

        {/* Eingabe-Zeile 1: ETF-Depotwert am Jahresanfang + Quick-Pills & Fonds-Art */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 text-xs">
          {/* ETF-Depotwert am Jahresanfang */}
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="vp-etf-start-value"
                className="text-[11px] font-medium text-[#efe7dd]/75"
              >
                ETF-Depotwert am Jahresanfang (€){' '}
                <span className="hidden lg:inline">
                  {isFundamentLive ? (
                    <span className={STATUS_POSITIVE.text}>· Live verknüpft mit Fundament</span>
                  ) : vpState.vpUseFundamentEtf ? (
                    <span className="text-[#e0937a]">· Fundament-Startwert</span>
                  ) : (
                    <span className={STATUS_HINT.text}>· Manuell überschrieben</span>
                  )}
                </span>
                <span className="lg:hidden">
                  {!isFundamentLive && (
                    vpState.vpUseFundamentEtf ? (
                      <span className="text-[#e0937a]">· Fundament</span>
                    ) : (
                      <span className={STATUS_HINT.text}>· Manuell</span>
                    )
                  )}
                </span>
              </label>
              <InfoTooltip
                title="ETF-Depotwert am Jahresanfang"
                text={`Im Modus „Aus Fundament (live)“ wird exakt dein ETF-Bestand aus Tab 01 (${formatEuro(fundamentEtfStartCapital)}) übernommen – ohne Tagesgeld, Einzelaktien oder Krypto.`}
              />
            </div>

            <FormattedEuroField
              id="vp-etf-start-value"
              ariaLabel="ETF-Depotwert am Jahresanfang in Euro"
              value={sim.effectiveStartEtfEuro}
              min={0}
              max={10_000_000}
              accent
              disabled={isFundamentLive}
              title={
                isFundamentLive
                  ? 'Live verknüpft mit Fundament – klicke oben auf „Manuell einstellen“, um eigene Werte einzutragen'
                  : undefined
              }
              onChange={(val) =>
                onPatchVpState({
                  vpInputMode: 'manual',
                  vpUseFundamentEtf: false,
                  vpEtfValue: val,
                })
              }
            />

            <div className={`wb-no-print grid grid-cols-4 lg:grid-cols-[minmax(0,1.55fr)_repeat(3,minmax(0,1fr))] gap-1.5 ${isFundamentLive ? 'opacity-45' : ''}`}>
              <button
                type="button"
                disabled={isFundamentLive}
                aria-label={`Fundament (${formatEuro(fundamentEtfStartCapital)})`}
                title={
                  isFundamentLive
                    ? `Fundament (${formatEuro(fundamentEtfStartCapital)}) – wähle oben „Manuell einstellen“, um Schnellwerte zu testen`
                    : `Fundament (${formatEuro(fundamentEtfStartCapital)})`
                }
                onClick={() =>
                  onPatchVpState({
                    vpInputMode: 'manual',
                    vpUseFundamentEtf: true,
                    vpEtfValue: Math.max(0, Math.round(fundamentEtfStartCapital)),
                  })
                }
                className={`min-h-[40px] lg:min-h-[44px] rounded-xl border px-1 lg:px-2 text-[11px] font-semibold tabular-nums transition whitespace-nowrap ${
                  isFundamentLive
                    ? 'cursor-not-allowed border-white/10 bg-[#0e0d0d] text-[#efe7dd]/50'
                    : vpState.vpUseFundamentEtf
                      ? 'cursor-pointer border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'cursor-pointer border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                }`}
              >
                <span className="lg:hidden">{formatCompactK(fundamentEtfStartCapital)} ★</span>
                <span className="hidden lg:inline">Fundament ({formatEuro(fundamentEtfStartCapital)})</span>
              </button>

              {DEPOT_QUICK_AMOUNTS.map((amt) => {
                const isSelected =
                  !isFundamentLive &&
                  !vpState.vpUseFundamentEtf &&
                  Math.round(vpState.vpEtfValue) === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={isFundamentLive}
                    aria-label={formatEuro(amt)}
                    title={
                      isFundamentLive
                        ? `${formatEuro(amt)} – wähle oben „Manuell einstellen“, um Schnellwerte zu testen`
                        : formatEuro(amt)
                    }
                    onClick={() =>
                      onPatchVpState({
                        vpInputMode: 'manual',
                        vpUseFundamentEtf: false,
                        vpEtfValue: amt,
                      })
                    }
                    className={`min-h-[40px] lg:min-h-[44px] rounded-xl border px-1 lg:px-2 text-[11px] font-semibold tabular-nums transition whitespace-nowrap ${
                      isFundamentLive
                        ? 'cursor-not-allowed border-white/10 bg-[#0e0d0d] text-[#efe7dd]/50'
                        : isSelected
                          ? 'cursor-pointer border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'cursor-pointer border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="lg:hidden">{formatCompactK(amt)}</span>
                    <span className="hidden lg:inline">{formatEuro(amt)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fonds-Art (Teilfreistellung) */}
          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75">
                Fonds-Art (Teilfreistellung § 20 InvStG)
              </span>
              <InfoTooltip
                title="Fonds-Art & Teilfreistellung"
                text="Aktien-ETFs (über 50 % Aktienquote) erhalten 30 % steuerfreie Teilfreistellung auf die Vorabpauschale, Misch-ETFs (mind. 25 % Aktien) 15 %. Anleihen- und Geldmarkt-ETFs (0 % Teilfreistellung) haben oft die höchste Vorabpauschale."
              />
            </div>

            <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
              {FUND_OPTIONS.map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  aria-label={`${opt.label} (${opt.tfsLabel})`}
                  title={`${opt.label} (${opt.tfsLabel})`}
                  onClick={() => onPatchVpState({ vpFundType: opt.val })}
                  className={`flex min-h-[44px] flex-col items-center justify-center lg:flex-row lg:justify-between rounded-xl border px-2 lg:px-3 py-1.5 lg:py-0 text-xs font-semibold transition cursor-pointer ${
                    vpState.vpFundType === opt.val
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="lg:hidden text-[11.5px] leading-tight">{opt.shortLabel}</span>
                  <span className="lg:hidden text-[10.5px] font-medium text-[#e0937a] tabular-nums leading-tight">
                    {opt.pctLabel}
                  </span>
                  <span className="hidden lg:inline">{opt.label}</span>
                  <span className="hidden lg:inline text-[11px] text-[#e0937a] tabular-nums">
                    {opt.tfsLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Eingabe-Zeile 2: Jahres-Wertzuwachs (Gewinn-Deckel), Ausschüttungen, Monatl. Sparplan (Zwölftel-Regel) */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 lg:gap-4 border-t border-white/[0.09] pt-3.5 lg:pt-4 text-xs">
          {/* Jahres-Wertzuwachs (%) */}
          <div className="col-span-2 lg:col-span-1 order-1 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                Jahres-Wertzuwachs:{' '}
                <strong
                  className={
                    sim.isLossYear ? STATUS_POSITIVE.text : 'text-[#efe7dd]'
                  }
                >
                  {formatPercent(sim.effectiveAnnualGainPct, 1, 1, true)}
                </strong>
              </span>
              <InfoTooltip
                title="Gewinn-Deckel (§ 18 Abs. 1 Satz 3 InvStG)"
                text="Die Vorabpauschale wird niemals höher angesetzt als der tatsächliche Wertzuwachs deines ETFs im Kalenderjahr. Schließt dein ETF das Jahr mit 0 % oder im Minus ab (Verlustjahr), beträgt die Vorabpauschale exakt 0 €!"
              />
            </div>

            <div
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#0b0b0b] px-3 ${isFundamentLive ? 'opacity-75' : ''}`}
              title={
                isFundamentLive
                  ? 'Live verknüpft mit Fundament – klicke oben auf „Manuell einstellen“, um einen eigenen Jahres-Wertzuwachs einzutragen'
                  : undefined
              }
            >
              <input
                type="range"
                min={-10}
                max={20}
                step={0.5}
                disabled={isFundamentLive}
                aria-label="Jahres-Wertzuwachs in Prozent (Schieberegler)"
                value={clamp(sim.effectiveAnnualGainPct, -10, 20)}
                onChange={(e) =>
                  onPatchVpState({ vpAnnualGainPct: Number(e.target.value) })
                }
                className={`wb-slider flex-1 ${isFundamentLive ? 'cursor-not-allowed' : ''}`}
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((clamp(sim.effectiveAnnualGainPct, -10, 20) + 10) / 30) * 100}%, #222222 ${((clamp(sim.effectiveAnnualGainPct, -10, 20) + 10) / 30) * 100}%, #222222 100%)`,
                }}
              />
              <div className="relative w-20 shrink-0">
                <input
                  type="number"
                  min={-99}
                  max={999}
                  step={0.5}
                  disabled={isFundamentLive}
                  aria-label="Jahres-Wertzuwachs in Prozent"
                  value={sim.effectiveAnnualGainPct}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (Number.isFinite(raw)) {
                      onPatchVpState({ vpAnnualGainPct: clamp(raw, -99, 999) });
                    }
                  }}
                  className={`min-h-[44px] w-full rounded-lg border border-white/15 bg-[#121110] pl-2 pr-5 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a] ${
                    isFundamentLive ? 'cursor-not-allowed' : ''
                  }`}
                />
                <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[#efe7dd]/45">
                  %
                </span>
              </div>
            </div>
            <OptimisticReturnHint ratePct={sim.effectiveAnnualGainPct} />

            {sim.isLossYear ? (
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${STATUS_POSITIVE.pill}`}
              >
                <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                <span>Verlustjahr: 0 € Steuer!</span>
              </div>
            ) : sim.isGainCapped ? (
              <p className="text-[11px] text-[#d8a47f] tabular-nums">
                Gewinn-Deckel aktiv: auf {formatEuro(sim.actualGainCapEuro)} begrenzt
              </p>
            ) : (
              <p className="text-[11px] text-[#efe7dd]/50 tabular-nums">
                Zuwachs liegt über Basisertrag ({formatPercent(sim.basisertragFactorPct, 2, 2)})
              </p>
            )}
          </div>

          {/* Erhaltene Ausschüttungen im Jahr (€) */}
          <div className="col-span-1 order-3 lg:order-2 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label
                htmlFor="vp-distributions"
                className="text-[11px] font-medium text-[#efe7dd]/75 leading-tight"
              >
                <span className="lg:hidden">Ausschüttungen (€/J.)</span>
                <span className="hidden lg:inline">Erhaltene Ausschüttungen im Jahr (€)</span>
              </label>
              <InfoTooltip
                title="Anrechnung von Ausschüttungen"
                text={`Bei ausschüttenden ETFs werden alle im Kalenderjahr zugeflossenen Dividenden direkt vom Basisertrag (${formatPercent(sim.basisertragFactorPct, 2, 2)}) abgezogen. Sobald die Ausschüttung den Basisertrag erreicht, fällt 0 € Vorabpauschale an.`}
              />
            </div>

            <FormattedEuroField
              id="vp-distributions"
              ariaLabel="Erhaltene Ausschüttungen im Jahr in Euro"
              value={vpState.vpDistributionsEuro}
              min={0}
              max={1_000_000}
              onChange={(val) => onPatchVpState({ vpDistributionsEuro: val })}
            />

            {/* Desktop (lg+): Presets & Hinweis direkt in dieser Spalte */}
            <div className="hidden lg:block print:block space-y-1.5">
              <div className="wb-no-print grid grid-cols-3 gap-1.5 pt-0.5">
                {([
                  { label: 'Thesaurierer (0\u00a0%)', amt: 0 },
                  { label: 'Teilaussch. (1,5\u00a0%)', amt: distPreset15 },
                  { label: 'Ausschütter (2,5\u00a0%)', amt: distPreset25 },
                ] as const).map((pill) => {
                  const isActive = Math.round(vpState.vpDistributionsEuro) === pill.amt;
                  return (
                    <button
                      key={pill.label}
                      type="button"
                      onClick={() =>
                        onPatchVpState({ vpDistributionsEuro: pill.amt })
                      }
                      className={`min-h-[44px] rounded-xl border px-1.5 text-[10.5px] font-semibold leading-tight tabular-nums transition cursor-pointer ${
                        isActive
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>

              <div
                className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] leading-snug tabular-nums ${
                  isDistCoveringAll
                    ? STATUS_POSITIVE.box
                    : 'border-white/[0.08] bg-[#121110] text-[#efe7dd]/65'
                }`}
              >
                <Info className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                  <strong className={isDistCoveringAll ? STATUS_POSITIVE.text : 'text-[#efe7dd]/85'}>
                    {formatPercent(sim.basisertragFactorPct, 2, 2)}-Grenze (
                    {vpState.vpTaxYearPreset === '2026' ? '2026' : 'Testwert'}):
                  </strong>{' '}
                  Sobald deine Ausschüttung ≥{' '}
                  <strong>{formatEuro(distThresholdEuro)}</strong> (
                  {formatPercent(sim.basisertragFactorPct, 2, 2)} auf{' '}
                  {formatEuro(sim.effectiveBasisCapitalEuro)} Jahres-Basis) liegt, fällt{' '}
                  <strong>0&nbsp;€ Vorabpauschale</strong> an!
                </span>
              </div>
            </div>
          </div>

          {/* Monatl. Sparplan im Jahr (€/Mt.) — Zwölftel-Regel */}
          <div className="col-span-1 order-2 lg:order-3 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label
                htmlFor="vp-monthly-savings"
                className="text-[11px] font-medium text-[#efe7dd]/75 leading-tight"
              >
                <span className="lg:hidden">ETF-Sparplan (€/Mt.)</span>
                <span className="hidden lg:inline">Monatl. ETF-Sparplan (€/Mt.)</span>
              </label>
              <InfoTooltip
                title="Zwölftel-Regel (§ 18 Abs. 2 InvStG) & ETF-Anteil"
                text={`Nur der ETF-Anteil deiner Sparrate (${safeEtfAllocPct} % × ${formatEuro(fundamentMonthlySavings)} = ${formatEuro(fundamentEtfMonthlySavings)}/Mt.) unterliegt der Vorabpauschale – Tagesgeld, Einzelaktien und Krypto bleiben außen vor. Über 12 Monatsraten zählt das exakt wie 6,5 Monatsraten!`}
              />
            </div>

            <FormattedEuroField
              id="vp-monthly-savings"
              ariaLabel="Monatlicher ETF-Sparplan in Euro"
              value={sim.effectiveMonthlySavingsEuro}
              min={0}
              max={100_000}
              disabled={isFundamentLive}
              title={
                isFundamentLive
                  ? 'Live verknüpft mit Fundament – klicke oben auf „Manuell einstellen“, um eigene Werte einzutragen'
                  : undefined
              }
              suffix="€/Mt."
              onChange={(val) =>
                onPatchVpState({
                  vpInputMode: 'manual',
                  vpMonthlySavings: val,
                })
              }
            />

            <p className="hidden lg:block print:block text-[10.5px] text-[#efe7dd]/60 tabular-nums">
              {isFundamentLive
                ? `dein ETF-Anteil: ${safeEtfAllocPct}\u00a0% × ${formatEuro(fundamentMonthlySavings)} Sparrate · 6,5×-Basis: +${formatEuro(sim.savingsWeightedBasisEuro)}`
                : `6,5×-Basis: +${formatEuro(sim.savingsWeightedBasisEuro)} (nur ETF-Anteil)`}
            </p>

            {!isFundamentLive && fundamentEtfMonthlySavings > 0 && (
              <div className="wb-no-print flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onPatchVpState({
                      vpMonthlySavings:
                        Math.round(vpState.vpMonthlySavings) ===
                        fundamentEtfMonthlySavings
                          ? 0
                          : fundamentEtfMonthlySavings,
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/10 bg-[#100f0e] px-2.5 text-[11px] font-medium text-[#e0937a] hover:border-[#e0937a]/45 transition cursor-pointer tabular-nums"
                >
                  <RefreshCw className="h-3 w-3 shrink-0" />
                  <span>
                    {Math.round(vpState.vpMonthlySavings) ===
                    fundamentEtfMonthlySavings
                      ? 'Auf 0 € setzen'
                      : `${formatEuro(fundamentEtfMonthlySavings)}/Mt. (ETF-Anteil)`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Mobil (< lg): 3 kompakte Ausschüttungs-Presets + knappe 2,24-%-Grenze-Info über volle Breite */}
          <div className="col-span-2 order-4 lg:hidden print:hidden space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { label: '0\u00a0%', title: 'Thesaurierer (0 %)', amt: 0 },
                { label: '1,5\u00a0%', title: `Teilausschütter (1,5 % ≈ ${formatEuro(distPreset15)})`, amt: distPreset15 },
                { label: '2,5\u00a0%', title: `Ausschütter (2,5 % ≈ ${formatEuro(distPreset25)})`, amt: distPreset25 },
              ] as const).map((pill) => {
                const isActive = Math.round(vpState.vpDistributionsEuro) === pill.amt;
                return (
                  <button
                    key={pill.label}
                    type="button"
                    aria-label={pill.title}
                    title={pill.title}
                    onClick={() =>
                      onPatchVpState({ vpDistributionsEuro: pill.amt })
                    }
                    className={`min-h-[40px] rounded-xl border px-2 text-[11.5px] font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div
              className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug tabular-nums ${
                isDistCoveringAll
                  ? STATUS_POSITIVE.box
                  : 'border-white/[0.08] bg-[#121110] text-[#efe7dd]/65'
              }`}
            >
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              <span>
                <strong className={isDistCoveringAll ? STATUS_POSITIVE.text : 'text-[#efe7dd]/85'}>
                  {formatPercent(sim.basisertragFactorPct, 2, 2)}-Grenze:
                </strong>{' '}
                ab <strong>{formatEuro(distThresholdEuro)}</strong> Aussch. →{' '}
                <strong>0&nbsp;€ Vorabp.</strong>
              </span>
            </div>
          </div>
        </div>
          </>
        )}

        {/* Eingabe-Zeile 3: Steuer-Details (Mobil < lg als geschlossenes Accordion, Desktop lg+ offen) */}
        <div className="border-t border-white/[0.09] pt-3.5 lg:pt-4 space-y-3 lg:space-y-0">
          <button
            type="button"
            aria-expanded={taxDetailsOpenMobile}
            onClick={() => setTaxDetailsOpenMobile((prev) => !prev)}
            className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121110] px-3 py-2 text-left text-[11px] font-semibold leading-snug text-[#efe7dd]/85 transition hover:border-[#e0937a]/40 cursor-pointer tabular-nums"
          >
            <span className="min-w-0 flex-1">
              <span>Steuer-Details</span>{' '}
              <span className="font-medium text-[#efe7dd]/70">
                · {formatEuro(sim.freeAllowanceEuro)} frei · {kistPct}&nbsp;% KiSt. · {taxRateDisplay}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#efe7dd]/55 transition-transform ${
                taxDetailsOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </button>

          <div
            className={`${
              taxDetailsOpenMobile ? 'grid' : 'hidden lg:grid print:grid'
            } grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 lg:gap-4 text-xs`}
          >
            {/* Sparer-Pauschbetrag 1.000 / 2.000 */}
            <div className="lg:col-span-4 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#efe7dd]/75">
                  Sparer-Pauschbetrag (§ 20 Abs. 9 EStG)
                </span>
                <InfoTooltip
                  title="Sparer-Pauschbetrag"
                  text="1.000 € pro Jahr für Einzelveranlagung, 2.000 € für zusammenveranlagte Ehepaare / Lebenspartner. Synchronisiert mit dem Freistellungsauftrag-Verteiler in Zone 03."
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { val: 1000 as const, label: '1.000 € (Einzeln)' },
                  { val: 2000 as const, label: '2.000 € (Zusammen)' },
                ]).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => onPatchVpState({ vpAllowanceTotal: opt.val })}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                      vpState.vpAllowanceTotal === opt.val
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bereits genutzt (€) */}
            <div className="lg:col-span-3 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <label
                  htmlFor="vp-allowance-used"
                  className="text-[11px] font-medium text-[#efe7dd]/75"
                >
                  Bereits genutzt (€)
                </label>
                <InfoTooltip
                  title="Bereits anderweitig verbrauchter Freibetrag"
                  text="Wie viel deines Pauschbetrags bereits für Tagesgeldzinsen oder andere Erträge verplant ist. Setze z. B. 1.000 €, um den vollen Steuerabzug ohne Freibetrag zu testen."
                />
              </div>
              <FormattedEuroField
                id="vp-allowance-used"
                ariaLabel="Bereits genutzter Freibetrag in Euro"
                value={vpState.vpAllowanceUsed}
                min={0}
                max={10_000}
                onChange={(val) => onPatchVpState({ vpAllowanceUsed: val })}
              />
            </div>

            {/* Kirchensteuer-Sync */}
            <div className="lg:col-span-3 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap">
                  <span>Kirchensteuer</span>
                  <SyncBadge
                    mode="sync"
                    sourceLabel="11 Steuern & FIFO → Zone 01"
                    valuePreview={`${kistPct}\u00a0%`}
                    detail="Synchron für alle Steuer-Rechner in Tab 11."
                  />
                </span>
                <InfoTooltip
                  title="Kirchensteuer"
                  text="Synchronisiert mit Zone 01 · FIFO & Splitting: 0 % → 26,375 % | 8 % (BY/BW) → 27,82 % | 9 % → 28,00 % auf den steuerpflichtigen Betrag nach Teilfreistellung."
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {KIST_PILLS.map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => onChangeKiSt(opt.val)}
                    className={`min-h-[44px] rounded-xl border px-1.5 text-xs font-semibold tabular-nums transition cursor-pointer flex flex-col items-center justify-center leading-tight ${
                      kistPct === opt.val
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                    }`}
                  >
                    <span className="lg:hidden">{opt.shortTop}</span>
                    {opt.shortSub && (
                      <span className="lg:hidden text-[10px] font-normal text-[#efe7dd]/65">
                        {opt.shortSub}
                      </span>
                    )}
                    <span className="hidden lg:inline">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sichtbarer Steuersatz auf steuerpfl. Vorabpauschale */}
            <div className="lg:col-span-2 flex flex-col justify-end">
              <div
                className={`${SURFACE_RULE} flex min-h-[44px] flex-col justify-center px-3 py-2 tabular-nums`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight">
                    {taxRateLabel}
                  </span>
                  <InfoTooltip
                    title="Kombinierter Steuersatz inkl. Soli & KiSt"
                    text="0 % KiSt → 26,375 % | 8 % KiSt (BY/BW) → 27,82 % | 9 % KiSt → 28,00 % (inkl. Sonderausgabenabzug § 32d Abs. 1 EStG)."
                  />
                </div>
                <p className="text-sm font-bold text-[#e0937a]">
                  {taxRateDisplay}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Ergebnis-Bühne (SURFACE_STAGE): Mobil 1+2-Hero, Desktop 4 KPI-Karten + 2 Aha-Helfer */}
      <div id="vorab-result-overview" className={`scroll-mt-28 wb-card ${SURFACE_STAGE} p-4 lg:p-6 space-y-4 lg:space-y-5`}>
        {/* Mobil (< lg): 1 + 2 Hero-Layout */}
        <div className="lg:hidden print:hidden space-y-2.5 tabular-nums">
          {/* Top-Karte volle Breite: Salbei bei 0 €, Terrakotta bei > 0 € */}
          <div
            className={`rounded-2xl border p-3.5 space-y-1.5 ${
              sim.estimatedCashTaxEuro > 0.5 && !sim.isLossYear
                ? `${STATUS_CAUTION.border} bg-[#c96a61]/[0.08]`
                : `${STATUS_POSITIVE.border} bg-[#7ab093]/[0.09]`
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <p
                className={`text-[10.5px] font-bold uppercase tracking-[0.14em] ${
                  sim.estimatedCashTaxEuro > 0.5 && !sim.isLossYear
                    ? STATUS_CAUTION.text
                    : STATUS_POSITIVE.text
                }`}
              >
                Cash-Abbuchung Jan. {countdownInfo.debitYearNum}
              </p>
              <InfoTooltip
                title="Cash-Abbuchung Anfang Januar"
                text="Diesen Betrag zieht ein deutscher Broker Anfang Januar des Folgejahres direkt von deinem Verrechnungskonto ein. Die gezahlte Vorabpauschale wird beim späteren Verkauf zu 100 % angerechnet."
              />
            </div>

            <p
              className={`font-serif-elegant text-3xl font-bold leading-none whitespace-nowrap ${
                isDepotMode ? 'yc-privacy-masked ' : ''
              }${
                sim.estimatedCashTaxEuro > 0.5 && !sim.isLossYear
                  ? STATUS_CAUTION.text
                  : STATUS_POSITIVE.text
              }`}
            >
              {sim.estimatedCashTaxEuro > 0.5 && !sim.isLossYear
                ? `ca. ${formatEuro(sim.estimatedCashTaxEuro)}`
                : '0\u00a0€'}
            </p>

            <p className={`text-[11.5px] leading-snug text-[#efe7dd]/80 ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
              {sim.isLossYear
                ? 'Verlustjahr · kein Einzug im Januar'
                : sim.estimatedCashTaxEuro > 0.5
                  ? `exakt ca. ${formatEuroExact(sim.estimatedCashTaxEuro)} · Rücklage ca. ${formatEuro(sim.monthlyReserveEuro)}/Mt.`
                  : sim.distributionsEuro > 0.5 &&
                      sim.freeAllowanceEuro < sim.totalFsaNeededRawEuro - 0.5
                    ? `Vorabpauschale gedeckt · für Aussch. fehlen noch ca. ${formatEuro(Math.max(1, sim.totalFsaNeededRawEuro - sim.freeAllowanceEuro))}`
                    : `Durch Freibetrag gedeckt · ${formatEuro(Math.max(0, sim.freeAllowanceEuro - sim.afterTfsEuro))} bleiben frei`}
            </p>

            {!sim.isLossYear && (
              <button
                type="button"
                onClick={() =>
                  onJumpToZone03
                    ? onJumpToZone03()
                    : scrollToZoneWithOffset('steuern-zone-03')
                }
                className="wb-no-print inline-flex min-h-[36px] items-center gap-1 pt-0.5 text-[11.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
              >
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                <span>
                  mind. {formatEuro(sim.totalFsaNeededRoundedEuro)} FSA ({countdownInfo.debitYearNum}) in Z03
                </span>
              </button>
            )}
          </div>

          {/* Darunter 2 kompakte Karten nebeneinander */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className={`${SURFACE_DATA} p-3 space-y-1`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                Nach Teilfreist.
              </p>
              <p className={`font-serif-elegant text-xl font-bold text-[#efe7dd] leading-tight whitespace-nowrap ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
                {formatEuro(sim.afterTfsEuro)}
              </p>
              <p className={`text-[11px] text-[#efe7dd]/60 leading-snug ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
                vor Teilfr.: {formatEuro(sim.cappedBasisertragEuro)}
              </p>
            </div>

            <div className={`${SURFACE_DATA} p-3 space-y-1`}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                Pauschbetrag
              </p>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] leading-tight whitespace-nowrap">
                {formatEuro(vpState.vpAllowanceTotal)}
              </p>
              <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
                {vpState.vpAllowanceTotal > 0
                  ? `${formatPercent(
                      Math.min(
                        100,
                        ((Math.max(0, vpState.vpAllowanceUsed) + sim.afterTfsEuro) /
                          vpState.vpAllowanceTotal) *
                          100
                      ),
                      0
                    )} ausgelastet`
                  : '0\u00a0% frei'}
              </p>
            </div>
          </div>
        </div>

        {/* Desktop (lg+) & Druck: 4 klare KPI-Karten */}
        <div className="hidden lg:grid print:grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 tabular-nums">
          {/* KPI 1: Vorabpauschale (vor Teilfr.) */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Vorabpauschale (vor Teilfr.)
                </p>
                <InfoTooltip
                  title="Vorabpauschale vor Teilfreistellung"
                  text="Berechnung: Basisertrag (effektive Jahresbasis × Basiszins × 0,7) minus erhaltene Ausschüttungen, gedeckelt auf den tatsächlichen Jahres-Wertzuwachs (0 € im Verlustjahr)."
                />
              </div>
              <p className={`mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
                {formatEuro(sim.cappedBasisertragEuro)}
              </p>
            </div>
            <p className={`border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/60 ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
              {sim.isLossYear
                ? 'Verlustjahr: 0\u00a0€'
                : isDepotMode
                  ? `Einzelrechnung je ETF (Basis ${formatEuro(sim.rawBasisertragEuro)}, ohne Verrechnung)`
                  : `Basisertrag ${formatEuro(sim.rawBasisertragEuro)} \u2212 Aussch. ${formatEuro(sim.distributionsEuro)}${
                      sim.isGainCapped
                        ? ` (Deckel: ${formatEuro(sim.actualGainCapEuro)})`
                        : ''
                    }`}
            </p>
          </div>

          {/* KPI 2: Nach Teilfreistellung */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Nach Teilfreistellung
                </p>
                <InfoTooltip
                  title="Anrechnung auf den Pauschbetrag"
                  text={`Nach Abzug von ${sim.tfsPct} % Teilfreistellung bleibt dieser Betrag übrig und belastet deinen Freistellungsauftrag (bzw. wird versteuert, falls kein Freibetrag mehr offen ist).`}
                />
              </div>
              <p className={`mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
                {formatEuro(sim.afterTfsEuro)}
              </p>
            </div>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/60">
              {isDepotMode
                ? `Ø ${formatPercent(sim.tfsPct, 1, 0)} steuerfrei · je ETF nach §\u00a020 InvStG`
                : `${sim.tfsPct}\u00a0% steuerfrei · ${100 - sim.tfsPct}\u00a0% steuerpflichtig`}
            </p>
          </div>

          {/* KPI 3: Freier Pauschbetrag */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Freier Pauschbetrag
                </p>
                <InfoTooltip
                  title="Verfügbarer Sparer-Pauschbetrag"
                  text="Dein verbleibender Freibetrag für diesen ETF. Liegt die Vorabpauschale nach Teilfreistellung darunter, bucht der Broker 0 € vom Verrechnungskonto ab."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink">
                {formatEuro(sim.freeAllowanceEuro)}
              </p>
            </div>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/60">
              {sim.taxableVorabEuro > 0 ? (
                <>
                  steuerpflichtiger Rest:{' '}
                  <span className={isDepotMode ? 'yc-privacy-masked' : ''}>
                    {formatEuro(sim.taxableVorabEuro)}
                  </span>
                </>
              ) : (
                <>
                  nach Abzug bleiben{' '}
                  <span className={isDepotMode ? 'yc-privacy-masked' : ''}>
                    {formatEuro(Math.max(0, sim.freeAllowanceEuro - sim.afterTfsEuro))}
                  </span>{' '}
                  frei
                </>
              )}
            </p>
          </div>

          {/* KPI 4: Geschätzte Cash-Abbuchung */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/45 p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a]">
                  Geschätzte Cash-Abbuchung
                </p>
                <InfoTooltip
                  title="Cash-Abbuchung Anfang Januar"
                  text="Diesen Betrag zieht ein deutscher Broker Anfang Januar des Folgejahres direkt von deinem Verrechnungskonto ein. Die gezahlte Vorabpauschale wird beim späteren Verkauf zu 100 % angerechnet."
                />
              </div>
              <p className={`mt-1.5 font-serif-elegant text-2xl font-bold text-[#e0937a] wb-print-accent ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
                {sim.estimatedCashTaxEuro > 0.5
                  ? `ca. ${formatEuro(sim.estimatedCashTaxEuro)}`
                  : '0\u00a0€'}
              </p>
            </div>
            <p className={`border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70 ${isDepotMode ? 'yc-privacy-masked' : ''}`}>
              {sim.estimatedCashTaxEuro > 0.5 ? (
                <>
                  exakt ca. {formatEuroExact(sim.estimatedCashTaxEuro)} · Rücklage:{' '}
                  <strong className="text-[#efe7dd]">
                    ca. {formatEuro(sim.monthlyReserveEuro)}/Mt.
                  </strong>
                </>
              ) : (
                <span className={STATUS_POSITIVE.text}>
                  Kein Cash-Einzug im Januar nötig ✓
                </span>
              )}
            </p>
          </div>
        </div>

        {/* 2 starke Aha-Helfer nebeneinander */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4">
          {/* Aha-Helfer 1: Ab wann ist mein Pauschbetrag voll? */}
          <div className={`${SURFACE_LEDGER} lg:col-span-7 p-3.5 lg:p-4 space-y-2.5 lg:space-y-3 tabular-nums`}>
            <div className="flex flex-wrap items-center justify-between gap-1.5 lg:gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0 text-[#e0937a]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#efe7dd]">
                  <span className="lg:hidden">Pauschbetrag-Schwellenwert</span>
                  <span className="hidden lg:inline print:inline">
                    Ab wann ist mein Pauschbetrag allein durch den ETF voll?
                  </span>
                </h4>
                <InfoTooltip
                  title="Sättigungspunkt des Sparer-Pauschbetrags"
                  text="Zeigt dir das ETF-Volumen, ab dem allein die jährliche Vorabpauschale (ohne Zinsen oder Verkäufe) deinen vollen Sparer-Pauschbetrag von 1.000 € bzw. 2.000 € komplett ausschöpft."
                />
              </div>
              {sim.activeSaturationEuro !== null && (
                <span
                  className={`rounded-full border px-2 lg:px-2.5 py-0.5 text-[10.5px] lg:text-[11px] font-semibold whitespace-nowrap ${
                    isSaturationExceeded ? STATUS_HINT.pill : STATUS_POSITIVE.pill
                  }`}
                >
                  <span className="lg:hidden">
                    {formatPercent(
                      (sim.effectiveBasisCapitalEuro / sim.activeSaturationEuro) * 100,
                      0
                    )}{' '}
                    von {formatEuro(sim.activeSaturationEuro)}
                  </span>
                  <span className="hidden lg:inline print:inline">
                    {formatPercent(
                      (sim.effectiveBasisCapitalEuro / sim.activeSaturationEuro) * 100,
                      0
                    )}{' '}
                    ausgelastet vom {formatEuro(sim.activeSaturationEuro)}-Schwellenwert
                  </span>
                </span>
              )}
            </div>

            {sim.saturation1000Euro !== null && sim.saturation2000Euro !== null ? (
              <>
                <div className="h-1.5 lg:h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isSaturationExceeded
                        ? 'bg-gradient-to-r from-[#e0937a] to-[#d8a47f]'
                        : 'bg-gradient-to-r from-[#7ab093] to-[#e0937a]'
                    }`}
                    style={{
                      width: `${Math.max(
                        sim.effectiveBasisCapitalEuro > 0 ? 3 : 0,
                        saturationProgressPct
                      )}%`,
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center lg:justify-between text-[11px] lg:text-xs text-[#efe7dd]/75">
                  <span className="whitespace-nowrap">
                    <span className="lg:hidden">
                      1.000&nbsp;€:{' '}
                      <strong className="text-[#efe7dd]">
                        ca. {formatCompactEuro(sim.saturation1000Euro)}
                      </strong>
                    </span>
                    <span className="hidden lg:inline print:inline">
                      1.000&nbsp;€ voll ab ca.{' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(sim.saturation1000Euro)}
                      </strong>
                    </span>
                  </span>
                  <span className="text-right lg:text-left whitespace-nowrap">
                    <span className="lg:hidden">
                      2.000&nbsp;€:{' '}
                      <strong className="text-[#efe7dd]">
                        ca. {formatCompactEuro(sim.saturation2000Euro)}
                      </strong>
                    </span>
                    <span className="hidden lg:inline print:inline">
                      2.000&nbsp;€ voll ab ca.{' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(sim.saturation2000Euro)}
                      </strong>
                    </span>
                  </span>
                </div>
              </>
            ) : (
              <p className="text-xs text-[#efe7dd]/65">
                Bei 0,00&nbsp;% Basiszins fällt keine Vorabpauschale an – der Pauschbetrag bleibt komplett für Ausschüttungen und Verkäufe frei.
              </p>
            )}
          </div>

          {/* Aha-Helfer 2: Vergleichsbalken 100.000 € Aktien-ETF (Mobil einklappbar, Desktop offen) */}
          <div className={`${SURFACE_LEDGER} lg:col-span-5 p-3 lg:p-4 flex flex-col justify-between lg:space-y-2.5 tabular-nums`}>
            {/* Mobil (< lg): eingeklappte Toggle-Zeile */}
            <button
              type="button"
              aria-expanded={ruleOfThumbOpenMobile}
              onClick={() => setRuleOfThumbOpenMobile((prev) => !prev)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-xs font-semibold text-[#efe7dd] cursor-pointer bg-transparent border-0 p-0"
            >
              <span className="min-w-0 truncate">
                <span className="text-[#e0937a]">Faustformel (100k&nbsp;€)</span> ·{' '}
                <span className="whitespace-nowrap">
                  ca.&nbsp;{formatEuro(sim.ref100kTaxEuro)}/J.
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#efe7dd]/55 transition-transform ${
                  ruleOfThumbOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                }`}
              />
            </button>

            <div
              className={`${
                ruleOfThumbOpenMobile ? 'mt-2.5 pt-2.5 border-t border-white/[0.08] flex' : 'hidden lg:flex print:flex'
              } flex-col justify-between space-y-2.5`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#e0937a]">
                  Faustformel · 100.000 € Aktien-ETF
                </span>
                <InfoTooltip
                  title="100.000-€-Referenz ohne Pauschbetrag"
                  text="Schnelle Orientierung pro 100.000 € thesaurierendem Aktien-ETF (30 % Teilfreistellung), sobald der Pauschbetrag ausgeschöpft ist: 100.000 € × Basiszins × 0,7 × 0,7 × Steuersatz."
                />
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-[#efe7dd]/70">
                  Steuer pro 100.000&nbsp;€ (ohne Freibetrag):
                </span>
                <strong className="font-serif-elegant text-xl font-bold text-[#efe7dd] whitespace-nowrap">
                  ca.&nbsp;{formatEuro(sim.ref100kTaxEuro)}
                </strong>
              </div>

              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#e0937a]/85"
                    style={{
                      width: `${clamp((sim.ref100kTaxEuro / 1000) * 100, 4, 100)}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[#efe7dd]/55">
                  Exakt ca. {formatEuroExact(sim.ref100kTaxEuro)}/Jahr (= nur{' '}
                  {formatPercent(sim.ref100kTaxEuro / 1000, 2, 2)} des Depotwerts ·{' '}
                  {taxRateLabel}: {taxRateDisplay})
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Vergleichs-Box: Ausschüttend vs. Thesaurierend (volle Jahressteuer!) */}
        <div className={`${SURFACE_LEDGER} p-3.5 lg:p-5 space-y-3 lg:space-y-3.5 tabular-nums`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <Receipt className="h-4 w-4 shrink-0 text-[#e0937a]" />
                <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#efe7dd] leading-snug">
                  <span>
                    <span className="lg:hidden">Ausschüttend vs. Thesaurierend</span>
                    <span className="hidden lg:inline print:inline">
                      Ausschüttend vs. Thesaurierend (volle Jahressteuer!)
                    </span>
                  </span>
                  <span className="shrink-0 inline-flex items-center">
                    <InfoTooltip
                      title="Warum Ausschütter ab 2,24 % keine Steuern sparen"
                      text="Bis zur Basisertrag-Grenze (2026: 2,24 %) ist die gesamte Jahressteuer identisch: Was bei der Ausschüttung schon unterjährig versteuert wird, entfällt bei der Vorabpauschale. Über 2,24 % zahlt der Ausschütter sofort mehr Steuer – weniger Geld arbeitet im Zinseszins weiter."
                    />
                  </span>
                </h4>
              </div>
              <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
                <span className="lg:hidden">
                  Depot{' '}
                  <span className={isDepotMode ? 'yc-privacy-masked' : ''}>
                    {formatEuro(sim.effectiveStartEtfEuro)}
                  </span>{' '}
                  (ohne Sparplan) · +7,0&nbsp;% · {sim.tfsPct}&nbsp;% Teilfr. · ohne Freibetrag
                </span>
                <span className="hidden lg:inline print:inline">
                  {isDepotMode ? 'Modell-Orientierung · ETF-Startwert ' : 'Depot '}
                  <span className={isDepotMode ? 'yc-privacy-masked' : ''}>
                    {formatEuro(sim.effectiveStartEtfEuro)}
                  </span>{' '}
                  (ohne Sparplan) · +7,0&nbsp;% Jahreszuwachs · {isDepotMode ? 'Ø ' : ''}
                  {sim.tfsPct}&nbsp;% Teilfr. · ohne Pauschbetrag · {taxRateLabel}: {taxRateDisplay}
                </span>
              </p>
            </div>

            <span className="hidden lg:inline-flex rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#e0937a] whitespace-nowrap">
              {vpState.vpTaxYearPreset === '2026'
                ? `2026: ${formatPercent(sim.basisertragFactorPct, 2, 2)}-Grenze`
                : `Testwert: ${formatPercent(sim.basisertragFactorPct, 2, 2)}-Grenze`}
            </span>
          </div>

          {/* Mobil (< md): kompakte ETF-Varianten-Karten ohne horizontales Scrollen */}
          <div className="md:hidden rounded-xl border border-white/[0.08] bg-[#11100f] divide-y divide-white/[0.06] text-xs tabular-nums">
            {compareRows.map((row) => (
              <div
                key={row.id}
                className={`px-3.5 py-2.5 space-y-1 ${
                  row.id === 'acc'
                    ? 'bg-[#7ab093]/[0.05]'
                    : row.diffVsAcc > 0
                      ? 'bg-[#d8a47f]/[0.05]'
                      : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[#efe7dd] leading-snug">
                    {row.label}
                  </span>
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                    <strong
                      className={
                        row.diffVsAcc > 0 ? STATUS_HINT.text : 'text-[#efe7dd]'
                      }
                    >
                      {formatEuro(row.totalRounded)}
                    </strong>
                    {row.diffVsAcc > 0 && (
                      <span className="rounded-full border border-[#d8a47f]/30 bg-[#d8a47f]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#d8a47f]">
                        +{formatEuro(row.diffVsAcc)}
                      </span>
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-[#efe7dd]/55 leading-snug">
                  Ausschüttung: ca. {formatEuro(row.distEuro)} · {row.note}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/70">
                  <span>Unterjährig: {formatEuro(row.distTaxRounded)}</span>
                  <span>
                    Vorabp. Jan.:{' '}
                    {row.vpTaxRounded === 0 ? (
                      <strong className={STATUS_POSITIVE.text}>0&nbsp;€</strong>
                    ) : (
                      formatEuro(row.vpTaxRounded)
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#11100f]">
            <table className="w-full min-w-[540px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-left text-[10.5px] uppercase tracking-wider text-[#efe7dd]/60">
                  <th className="py-2.5 pl-3.5 pr-2 font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span>ETF-Variante</span>
                      <InfoTooltip
                        title="ETF-Verwendungsart"
                        text="Vergleicht denselben Depotwert als Thesaurierer (0 % Ausschüttung), Teilausschütter (1,5 %) und Vollausschütter (2,5 %)."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>Steuer unterjährig</span>
                      <InfoTooltip
                        title="Steuer auf Ausschüttungen"
                        text="Wird vom Broker sofort bei jeder Dividendenzahlung im laufenden Jahr einbehalten (nach Teilfreistellung)."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>Vorabpauschale Jan.</span>
                      <InfoTooltip
                        title="Rest-Vorabpauschale im Januar"
                        text={`Fällt nur an, soweit die Ausschüttungen im Jahr kleiner als der Basisertrag (${
                          vpState.vpTaxYearPreset === '2026' ? '2026' : 'Testwert'
                        }: ${formatPercent(sim.basisertragFactorPct, 2, 2)}) waren.`}
                      />
                    </span>
                  </th>
                  <th className="py-2.5 pl-2 pr-3.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <span>Gesamt-Jahressteuer</span>
                      <InfoTooltip
                        title="Summe aus unterjähriger & Januar-Steuer"
                        text="Zeigt den echten Liquiditätsabfluss ans Finanzamt im selben Jahr – entlarvt den Mythos, dass Ausschütter pauschal Steuern sparen."
                      />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {compareRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.id === 'acc'
                        ? 'bg-[#7ab093]/[0.05]'
                        : row.diffVsAcc > 0
                          ? 'bg-[#d8a47f]/[0.05]'
                          : ''
                    }
                  >
                    <td className="py-2.5 pl-3.5 pr-2">
                      <span className="block font-semibold text-[#efe7dd]">
                        {row.label}
                      </span>
                      <span className="block text-[10.5px] text-[#efe7dd]/55">
                        Ausschüttung: ca. {formatEuro(row.distEuro)} · {row.note}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]/80">
                      {formatEuro(row.distTaxRounded)}
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]/80">
                      {row.vpTaxRounded === 0 ? (
                        <strong className={STATUS_POSITIVE.text}>0&nbsp;€</strong>
                      ) : (
                        formatEuro(row.vpTaxRounded)
                      )}
                    </td>
                    <td className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap">
                      <strong
                        className={
                          row.diffVsAcc > 0
                            ? STATUS_HINT.text
                            : 'text-[#efe7dd]'
                        }
                      >
                        {formatEuro(row.totalRounded)}
                      </strong>
                      {row.diffVsAcc > 0 && (
                        <span className="ml-1.5 rounded-full border border-[#d8a47f]/30 bg-[#d8a47f]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#d8a47f]">
                          +{formatEuro(row.diffVsAcc)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#efe7dd]/70">
            <TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ab093]" />
            <span>
              <strong className="text-[#efe7dd]">Verlustjahr-Effekt:</strong> Im Verlustjahr (≤&nbsp;0&nbsp;%) zahlt der Thesaurierer <strong>0&nbsp;€</strong> — beim Ausschütter wird die Dividende <strong>trotzdem</strong> versteuert.
            </span>
          </p>
        </div>

        {/* Ruhige Handlungsempfehlung + Modell-Hinweis (Empfehlungs-Box nur Desktop lg+; Mobil steckt im Hero oben mit Link zu Z03) */}
        <div className="wb-print-bg-soft hidden lg:flex print:flex items-start gap-2.5 rounded-xl border border-[#e0937a]/25 bg-[#151211] px-4 py-3 text-xs leading-relaxed text-[#efe7dd]/85 tabular-nums">
          {sim.estimatedCashTaxEuro > 0.5 ? (
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[#e0937a]" />
          ) : (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7ab093]" />
          )}
          <span>
            {sim.isLossYear ? (
              'In einem Verlust- oder Nulljahr (Wertentwicklung ≤ 0 %) fällt gesetzlich keine Vorabpauschale an – dein Verrechnungskonto wird im Januar nicht belastet.'
            ) : sim.estimatedCashTaxEuro > 0.5 ? (
              <>
                Halte Anfang Januar mindestens{' '}
                <strong className="text-[#e0937a]">
                  ca. {formatEuro(Math.ceil(sim.estimatedCashTaxEuro / 10) * 10)}
                </strong>{' '}
                Cash auf deinem Verrechnungskonto bereit (oder spare unterjährig{' '}
                <strong className="text-[#efe7dd]">
                  ca. {formatEuro(sim.monthlyReserveEuro)}/Mt.
                </strong>{' '}
                vor), damit dein Broker kein Verrechnungskonto ins Minus zieht.
              </>
            ) : sim.distributionsEuro > 0.5 &&
              sim.freeAllowanceEuro < sim.totalFsaNeededRawEuro - 0.5 ? (
              <>
                Dein freier Sparer-Pauschbetrag ({formatEuro(sim.freeAllowanceEuro)}) deckt
                die Vorabpauschale ({formatEuro(sim.afterTfsEuro)}) im Januar ab — für
                Vorabpauschale + steuerpfl. Ausschüttung ({formatEuro(sim.distAfterTfsEuro)}) ={' '}
                <strong className="text-[#efe7dd]">
                  {formatEuro(sim.totalFsaNeededRawEuro)}
                </strong>{' '}
                Gesamtbedarf fehlen aber noch{' '}
                <strong className="text-[#d8a47f]">
                  ca. {formatEuro(Math.max(1, sim.totalFsaNeededRawEuro - sim.freeAllowanceEuro))}
                </strong>{' '}
                Freibetrag (hinterlege mind.{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuro(sim.totalFsaNeededRoundedEuro)}
                </strong>
                ).
              </>
            ) : (
              <>
                Dein freier Sparer-Pauschbetrag ({formatEuro(sim.freeAllowanceEuro)}) deckt{' '}
                {sim.distributionsEuro > 0.5 ? (
                  <>
                    Vorabpauschale ({formatEuro(sim.afterTfsEuro)}) + steuerpfl. Ausschüttung (
                    {formatEuro(sim.distAfterTfsEuro)}) ={' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuro(sim.totalFsaNeededRawEuro)}
                    </strong>{' '}
                    Bedarf
                  </>
                ) : (
                  <>
                    die Vorabpauschale nach Teilfreistellung ({formatEuro(sim.afterTfsEuro)})
                  </>
                )}{' '}
                vollständig ab – hinterlege im Broker mindestens{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuro(sim.totalFsaNeededRoundedEuro)}
                </strong>{' '}
                Freistellungsauftrag (siehe Verteiler in Z03).
              </>
            )}
          </span>
        </div>

        <p className="wb-print-muted flex items-start gap-2 text-[11px] leading-relaxed text-[#efe7dd]/55">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
          <span>
            Unverbindliche Modellrechnung zur allgemeinen Finanzbildung (
            {vpState.vpTaxYearPreset === '2026'
              ? 'BMF-Basiszins 2026: 3,20\u00a0%'
              : `Eigener Testwert 2027: ${formatPercent(sim.activeBasiszinsPct, 2, 2)} — noch nicht vom BMF festgelegt`}
            , §&nbsp;18 / §&nbsp;20 InvStG) – keine Steuerberatung. Individuelle Verlusttöpfe, Kirchensteuer-Sonderfälle, die Anrechnung früherer Vorabpauschalen beim späteren Verkauf (§&nbsp;19 Abs.&nbsp;1 Satz&nbsp;3 InvStG) sowie ausländische Broker ohne deutschen Steuerabzug bleiben unberücksichtigt.
          </span>
        </p>
      </div>
    </div>
  );
};

export default VorabpauschaleCard;
