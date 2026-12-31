import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import { QuietSelect } from '../../QuietSelect';
import { getLocalTodayIso } from '../../dateUtils';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_RULE,
} from '../../dashboardTheme';
import {
  ALL_CATALOG_ASSETS,
  getCatalogAssetById,
  getUcitsAlternatives,
  searchCatalog,
} from '../catalog';
import { calcPositionMetrics } from '../portfolioMath';
import {
  EXCHANGE_OPTIONS,
  getEffectiveSpotSymbol,
  getIsinValidationMessage,
  isNonSecurityPosition,
  isValidIsin,
  normalizeExchangeMic,
  normalizeIsin,
} from '../isinUtils';
import type { ExchangeMic } from '../isinUtils';
import {
  fetchSparceroQuotes,
  fetchSpotQuotes,
  formatBerlinTimeLabel,
} from '../providers/quoteProvider';
import type { SparceroQuoteEntry, SpotQuoteEntry } from '../providers/quoteProvider';
import type {
  AssetKind,
  CatalogAsset,
  DistPolicy,
  PortfolioAccount,
  PortfolioCurrency,
  PortfolioPosition,
  PortfolioSyncGroup,
  PortfolioSyncGroups,
  PortfolioTransaction,
  SpotSymbol,
  SpotUnit,
  WealthGroupTarget,
} from '../types';
import { AssetLogoBadge } from './AssetLogoBadge';
import {
  MONTH_SHORT_LABELS_DE,
  WEALTH_GROUP_LABELS,
  formatDecimalForInput,
  formatEuroDe,
  formatPctDe,
  formatSignedEuroDe,
  formatSignedPctDe,
  parseFlexibleDecimal,
} from './portfolioFormatters';

type SearchFilterId =
  | 'all'
  | 'etf_ucits'
  | 'etf_us'
  | 'stock_us'
  | 'stock_eu'
  | 'crypto'
  | 'metal';

const SEARCH_FILTERS: readonly {
  id: SearchFilterId;
  label: string;
  kinds?: AssetKind[];
}[] = [
  { id: 'all', label: 'Alle' },
  { id: 'etf_ucits', label: 'ETFs (UCITS)', kinds: ['etf_ucits'] },
  { id: 'etf_us', label: 'US-ETFs', kinds: ['etf_us'] },
  { id: 'stock_us', label: 'US-Aktien', kinds: ['stock_us'] },
  { id: 'stock_eu', label: 'DE/EU-Aktien', kinds: ['stock_eu'] },
  { id: 'crypto', label: 'Krypto', kinds: ['crypto'] },
  { id: 'metal', label: 'Edelmetalle', kinds: ['metal'] },
];

function isSyncableWealthGroup(
  grp: WealthGroupTarget
): grp is PortfolioSyncGroup {
  return (
    grp === 'etfs' ||
    grp === 'einzelaktien' ||
    grp === 'krypto' ||
    grp === 'edelmetalle'
  );
}

function formatPrefillDe(
  val: number | undefined,
  minDecimals = 2,
  maxDecimals = 2
): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '';
  const absFormatted = new Intl.NumberFormat('de-DE', {
    useGrouping: false,
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(Math.abs(val));
  return val < 0 ? `\u2212${absFormatted}` : absFormatted;
}

function areMonthArraysEqual(
  a: readonly number[] | undefined,
  b: readonly number[] | undefined
): boolean {
  const normA = Array.from(new Set(a ?? [])).sort((x, y) => x - y);
  const normB = Array.from(new Set(b ?? [])).sort((x, y) => x - y);
  if (normA.length !== normB.length) return false;
  return normA.every((v, i) => v === normB[i]);
}

interface ModalQuotePreviewState {
  status: 'idle' | 'loading' | 'ok' | 'empty';
  kind?: 'isin' | 'spot';
  pair?: string;
  spotSymbol?: SpotSymbol;
  spotUnit?: SpotUnit;
  priceEurPerGram?: number | null;
  price?: number;
  exchangeMic?: string;
  timestamp?: number | null;
  fetchedAt?: string;
  prevClose?: number | null;
  dayChangePct?: number | null;
  reason?: 'missing' | 'no_eur_price' | 'percent_unit' | 'error';
}

function formatQuotePriceDe(price: number): string {
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(price);
}

const CatalogBadge: React.FC<{ label?: string }> = ({
  label = 'aus Katalog',
}) => (
  <span className="rounded border border-[#e0937a]/30 bg-[#e0937a]/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#e0937a] whitespace-nowrap">
    {label}
  </span>
);

export interface InitialLedgerMeta {
  feeEur?: number;
  fxRateToEur?: number;
  grossAmountEur?: number;
  savingsPlan?: {
    amountEur: number;
    feeEur: number;
    cadence: 'monthly' | 'biweekly' | 'quarterly';
    executionDay: number;
  };
}

export interface AddPositionModalProps {
  isOpen: boolean;
  accounts: PortfolioAccount[];
  defaultAccountId: string;
  fxUsdToEur: number;
  syncGroups: PortfolioSyncGroups;
  editingPosition?: PortfolioPosition | null;
  existingTransactions?: readonly PortfolioTransaction[];
  initialAsset?: CatalogAsset | null;
  initialQuery?: string;
  initialManualMode?: boolean;
  initialLumpSumEuro?: number | null;
  onClose: () => void;
  onSavePosition: (
    position: PortfolioPosition,
    keepOpen: boolean,
    initialLedgerMeta?: InitialLedgerMeta
  ) => void;
}

export const AddPositionModal: React.FC<AddPositionModalProps> = ({
  isOpen,
  accounts,
  defaultAccountId,
  fxUsdToEur,
  syncGroups,
  editingPosition = null,
  existingTransactions = [],
  initialAsset = null,
  initialQuery = '',
  initialManualMode = false,
  initialLumpSumEuro = null,
  onClose,
  onSavePosition,
}) => {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef<boolean>(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [query, setQuery] = useState<string>('');
  const [filterId, setFilterId] = useState<SearchFilterId>('all');
  const [selectedAsset, setSelectedAsset] = useState<CatalogAsset | null>(null);
  const [isManualMode, setIsManualMode] = useState<boolean>(false);

  const [accountId, setAccountId] = useState<string>(defaultAccountId);
  const [wealthGroup, setWealthGroup] = useState<WealthGroupTarget>('etfs');
  const [customName, setCustomName] = useState<string>('');
  const [customTicker, setCustomTicker] = useState<string>('');
  const [customIsin, setCustomIsin] = useState<string>('');
  const [isinStr, setIsinStr] = useState<string>('');
  const [exchangeMic, setExchangeMic] = useState<ExchangeMic>('XETR');
  const [quoteSource, setQuoteSource] = useState<'auto' | 'manual'>('auto');

  const [inputMode, setInputMode] = useState<'units' | 'lumpSum'>('units');
  const [unitsStr, setUnitsStr] = useState<string>('');
  const [currentPriceStr, setCurrentPriceStr] = useState<string>('');
  const [priceCurrency, setPriceCurrency] = useState<PortfolioCurrency>('EUR');
  const [avgBuyPriceStr, setAvgBuyPriceStr] = useState<string>('');
  const [buyCurrency, setBuyCurrency] = useState<PortfolioCurrency>('EUR');
  const [lumpSumValueStr, setLumpSumValueStr] = useState<string>('');
  const [lumpSumCostStr, setLumpSumCostStr] = useState<string>('');
  const [autoUseCurrentAsBuyIn, setAutoUseCurrentAsBuyIn] =
    useState<boolean>(true);
  const [firstBuyDateStr, setFirstBuyDateStr] = useState<string>('');
  const [isSettlementOpen, setIsSettlementOpen] = useState<boolean>(false);
  const [feeEurStr, setFeeEurStr] = useState<string>('');
  const [histFxStr, setHistFxStr] = useState<string>('');
  const [grossEurOverrideStr, setGrossEurOverrideStr] = useState<string>('');
  const [enableSavingsPlan, setEnableSavingsPlan] = useState<boolean>(false);
  const [spAmountStr, setSpAmountStr] = useState<string>('');
  const [spCadence, setSpCadence] = useState<'monthly' | 'biweekly' | 'quarterly'>('monthly');
  const [spDayStr, setSpDayStr] = useState<string>('1');

  const [isAdvancedOpen, setIsAdvancedOpen] = useState<boolean>(true);
  const [overrideTerStr, setOverrideTerStr] = useState<string>('');
  const [overrideTdStr, setOverrideTdStr] = useState<string>('');
  const [distPolicyVal, setDistPolicyVal] = useState<DistPolicy>('acc');
  const [overrideDivYieldStr, setOverrideDivYieldStr] = useState<string>('');
  const [overrideDivMonths, setOverrideDivMonths] = useState<number[]>([]);
  const [overrideReturnStr, setOverrideReturnStr] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const [validationError, setValidationError] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [mobileStep, setMobileStep] = useState<1 | 2>(1);
  const [mobileExtraOpen, setMobileExtraOpen] = useState<boolean>(false);

  const isLockedByMultipleBookings = useMemo(() => {
    if (!editingPosition) return false;
    const editTxs = existingTransactions.filter(
      (t) => t.positionId === editingPosition.id
    );
    return (
      editTxs.length > 1 ||
      (editTxs.length === 1 &&
        editTxs[0].type !== 'buy' &&
        editTxs[0].type !== 'savings_plan')
    );
  }, [editingPosition, existingTransactions]);

  const [quotePreview, setQuotePreview] = useState<ModalQuotePreviewState>({
    status: 'idle',
  });
  const [quotePreviewRefreshNonce, setQuotePreviewRefreshNonce] =
    useState<number>(0);
  const quoteSourceRef = useRef<'auto' | 'manual'>('auto');
  quoteSourceRef.current = quoteSource;
  const previewReqSeqRef = useRef<number>(0);
  const skipNextDebounceRef = useRef<boolean>(false);
  const userTypedPriceRef = useRef<boolean>(false);

  const applyCatalogPrefill = useCallback((asset: CatalogAsset) => {
    setSelectedAsset(asset);
    setIsManualMode(false);
    // ZWINGEND: Anlagegruppe immer exakt auf asset.wealthGroup setzen (verhindert alten State!)
    setWealthGroup(asset.wealthGroup);
    const nextIsin = asset.isin ? normalizeIsin(asset.isin) : '';
    setIsinStr(nextIsin);
    setExchangeMic('XETR');
    const nonSec = asset.kind === 'crypto' || asset.kind === 'metal';
    const hasSpot = Boolean(asset.spotSymbol);
    const nextAuto = hasSpot || (!nonSec && isValidIsin(nextIsin));
    setQuoteSource(nextAuto ? 'auto' : 'manual');
    if (nextAuto) {
      setPriceCurrency('EUR');
    }
    // Altes Kursfeld sauber zurücksetzen, damit kein vorheriger Kurs stehen bleibt
    setCurrentPriceStr('');
    userTypedPriceRef.current = false;
    setQuotePreview({ status: 'idle' });
    previewReqSeqRef.current += 1;
    skipNextDebounceRef.current = true;
    setOverrideTerStr(formatPrefillDe(asset.terPct, 2, 3));
    setOverrideTdStr(formatPrefillDe(asset.tdPct, 2, 3));
    setDistPolicyVal(asset.distPolicy);
    setOverrideDivYieldStr(formatPrefillDe(asset.dividendYieldPct, 2, 2));
    setOverrideDivMonths(asset.dividendMonths ? [...asset.dividendMonths] : []);
    setOverrideReturnStr(formatPrefillDe(asset.defaultExpectedReturnPct, 1, 2));
    setIsAdvancedOpen(true);
    setValidationError('');
  }, []);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setValidationError('');
    setSavedNotice('');
    setFilterId('all');
    userTypedPriceRef.current = false;
    setQuotePreview({ status: 'idle' });
    previewReqSeqRef.current += 1;

    if (editingPosition) {
      const cat = getCatalogAssetById(editingPosition.catalogId) ?? null;
      const effectiveGrp: WealthGroupTarget = editingPosition.wealthGroup;
      setSelectedAsset(cat);
      setIsManualMode(!cat);
      setQuery(cat ? cat.ticker : '');
      setAccountId(editingPosition.accountId || defaultAccountId);
      setWealthGroup(effectiveGrp);
      setCustomName(editingPosition.customName ?? '');
      setCustomTicker(editingPosition.customTicker ?? '');
      setCustomIsin(editingPosition.customIsin ?? '');
      const initIsin = normalizeIsin(
        editingPosition.isin ?? editingPosition.customIsin ?? cat?.isin ?? ''
      );
      setIsinStr(initIsin);
      setExchangeMic(normalizeExchangeMic(editingPosition.exchangeMic));
      const nonSec = isNonSecurityPosition(editingPosition, cat);
      const hasSpot = Boolean(getEffectiveSpotSymbol(editingPosition, cat));
      const nextSource =
        editingPosition.quoteSource ??
        (hasSpot || (!nonSec && isValidIsin(initIsin)) ? 'auto' : 'manual');
      setQuoteSource(nextSource);
      skipNextDebounceRef.current = true;
      setInputMode(editingPosition.inputMode);
      setUnitsStr(formatDecimalForInput(editingPosition.units, 6));
      setCurrentPriceStr(formatDecimalForInput(editingPosition.currentPrice, 4));
      setPriceCurrency(editingPosition.priceCurrency);
      setAvgBuyPriceStr(formatDecimalForInput(editingPosition.avgBuyPrice, 4));
      setBuyCurrency(editingPosition.buyCurrency);
      setLumpSumValueStr(
        formatDecimalForInput(editingPosition.lumpSumValueEuro, 2)
      );
      setLumpSumCostStr(
        formatDecimalForInput(editingPosition.lumpSumCostEuro, 2)
      );
      setAutoUseCurrentAsBuyIn(false);
      setFirstBuyDateStr(editingPosition.firstBuyDate ?? '');
      setIsSettlementOpen(false);
      setFeeEurStr('');
      setHistFxStr('');
      setGrossEurOverrideStr('');
      setEnableSavingsPlan(false);
      setSpAmountStr('');
      setSpCadence('monthly');
      setSpDayStr('1');
      setOverrideTerStr(
        formatPrefillDe(editingPosition.overrideTerPct ?? cat?.terPct, 2, 3)
      );
      setOverrideTdStr(
        formatPrefillDe(editingPosition.overrideTdPct ?? cat?.tdPct, 2, 3)
      );
      setDistPolicyVal(
        editingPosition.overrideDistPolicy ??
          cat?.distPolicy ??
          (effectiveGrp === 'etfs' ? 'acc' : 'none')
      );
      setOverrideDivYieldStr(
        formatPrefillDe(
          editingPosition.overrideDividendYieldPct ?? cat?.dividendYieldPct,
          2,
          2
        )
      );
      setOverrideDivMonths(
        editingPosition.overrideDividendMonths
          ? [...editingPosition.overrideDividendMonths]
          : cat?.dividendMonths
            ? [...cat.dividendMonths]
            : []
      );
      setOverrideReturnStr(
        formatPrefillDe(
          editingPosition.overrideExpectedReturnPct ??
            cat?.defaultExpectedReturnPct,
          1,
          2
        )
      );
      setNote(editingPosition.note ?? '');
      setIsAdvancedOpen(true);
      setMobileStep(2);
      setMobileExtraOpen(false);
    } else if (initialAsset && !initialManualMode) {
      setAccountId(defaultAccountId);
      setQuery(initialQuery || initialAsset.ticker);
      setCustomName('');
      setCustomTicker('');
      setCustomIsin('');
      const hasPrefillLump =
        typeof initialLumpSumEuro === 'number' &&
        Number.isFinite(initialLumpSumEuro) &&
        initialLumpSumEuro > 0;
      setInputMode(hasPrefillLump ? 'lumpSum' : 'units');
      setUnitsStr('');
      setCurrentPriceStr('');
      setPriceCurrency('EUR');
      setAvgBuyPriceStr('');
      setBuyCurrency('EUR');
      setLumpSumValueStr(
        hasPrefillLump ? String(Math.round(initialLumpSumEuro!)) : ''
      );
      setLumpSumCostStr('');
      setAutoUseCurrentAsBuyIn(true);
      setFirstBuyDateStr('');
      setIsSettlementOpen(false);
      setFeeEurStr('');
      setHistFxStr('');
      setGrossEurOverrideStr('');
      setEnableSavingsPlan(false);
      setSpAmountStr('');
      setSpCadence('monthly');
      setSpDayStr('1');
      setNote('');
      applyCatalogPrefill(initialAsset);
      setMobileStep(2);
      setMobileExtraOpen(false);
    } else {
      setSelectedAsset(null);
      setIsManualMode(initialManualMode);
      setQuery(initialQuery);
      setAccountId(defaultAccountId);
      setWealthGroup('etfs');
      setCustomName('');
      setCustomTicker('');
      setCustomIsin('');
      setIsinStr('');
      setExchangeMic('XETR');
      setQuoteSource('manual');
      setInputMode('units');
      setUnitsStr('');
      setCurrentPriceStr('');
      setPriceCurrency('EUR');
      setAvgBuyPriceStr('');
      setBuyCurrency('EUR');
      setLumpSumValueStr('');
      setLumpSumCostStr('');
      setAutoUseCurrentAsBuyIn(true);
      setFirstBuyDateStr('');
      setIsSettlementOpen(false);
      setFeeEurStr('');
      setHistFxStr('');
      setGrossEurOverrideStr('');
      setEnableSavingsPlan(false);
      setSpAmountStr('');
      setSpCadence('monthly');
      setSpDayStr('1');
      setIsAdvancedOpen(true);
      setOverrideTerStr('');
      setOverrideTdStr('');
      setDistPolicyVal('acc');
      setOverrideDivYieldStr('');
      setOverrideDivMonths([]);
      setOverrideReturnStr('');
      setNote('');
      setMobileStep(initialManualMode ? 2 : 1);
      setMobileExtraOpen(false);
    }
  }, [
    isOpen,
    editingPosition,
    initialAsset,
    initialQuery,
    initialManualMode,
    initialLumpSumEuro,
    defaultAccountId,
    applyCatalogPrefill,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    const focusTimer =
      !editingPosition && !initialAsset && !initialManualMode
        ? window.setTimeout(() => {
            searchInputRef.current?.focus();
          }, 40)
        : null;

    return () => {
      if (focusTimer !== null) window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, editingPosition, initialAsset, initialManualMode]);

  const activeAssetForQuote = isManualMode ? undefined : selectedAsset;
  const activeSpotSymbol = activeAssetForQuote?.spotSymbol ?? (editingPosition ? getEffectiveSpotSymbol(editingPosition, activeAssetForQuote) : undefined);
  const isNonSecForQuote = isNonSecurityPosition(
    { wealthGroup },
    activeAssetForQuote
  );
  const normalizedIsinForQuote = normalizeIsin(isinStr);
  const hasValidIsinForQuote =
    !isNonSecForQuote && isValidIsin(normalizedIsinForQuote);
  const activeQuotePair =
    isOpen &&
    inputMode === 'units' &&
    quoteSource === 'auto' &&
    hasValidIsinForQuote
      ? `${exchangeMic}:${normalizedIsinForQuote}`
      : null;
  const activeSpotRequest =
    isOpen &&
    inputMode === 'units' &&
    quoteSource === 'auto' &&
    activeSpotSymbol
      ? activeSpotSymbol
      : null;

  useEffect(() => {
    if (!activeQuotePair && !activeSpotRequest) {
      previewReqSeqRef.current += 1;
      setQuotePreview((prev) =>
        prev.status === 'idle' ? prev : { status: 'idle' }
      );
      return;
    }

    const reqSeq = ++previewReqSeqRef.current;
    let cancelled = false;
    const delayMs = skipNextDebounceRef.current ? 0 : 300;
    skipNextDebounceRef.current = false;

    if (activeSpotRequest) {
      setQuotePreview({
        status: 'loading',
        kind: 'spot',
        spotSymbol: activeSpotRequest,
      });

      const timer = window.setTimeout(async () => {
        const result = await fetchSpotQuotes([activeSpotRequest]);
        if (
          cancelled ||
          previewReqSeqRef.current !== reqSeq ||
          quoteSourceRef.current !== 'auto'
        ) {
          return;
        }
        if (!result.ok) {
          setQuotePreview({
            status: 'empty',
            kind: 'spot',
            spotSymbol: activeSpotRequest,
            reason: 'error',
          });
          return;
        }
        const entry: SpotQuoteEntry | undefined =
          result.spotQuotes[activeSpotRequest];
        if (
          !entry ||
          entry.status !== 'ok' ||
          typeof entry.priceEur !== 'number' ||
          !Number.isFinite(entry.priceEur) ||
          entry.priceEur <= 0
        ) {
          setQuotePreview({
            status: 'empty',
            kind: 'spot',
            spotSymbol: activeSpotRequest,
            reason: 'error',
          });
          return;
        }
        if (!userTypedPriceRef.current) {
          setCurrentPriceStr(formatPrefillDe(entry.priceEur, 2, 4));
          setPriceCurrency('EUR');
          setValidationError('');
        }
        setQuotePreview({
          status: 'ok',
          kind: 'spot',
          spotSymbol: activeSpotRequest,
          spotUnit: entry.unit,
          priceEurPerGram: entry.priceEurPerGram ?? null,
          price: entry.priceEur,
          timestamp:
            typeof entry.timestamp === 'number' &&
            Number.isFinite(entry.timestamp)
              ? entry.timestamp
              : null,
          fetchedAt: result.fetchedAt,
        });
      }, delayMs);

      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    if (!activeQuotePair) return;
    setQuotePreview({
      status: 'loading',
      kind: 'isin',
      pair: activeQuotePair,
    });

    const timer = window.setTimeout(async () => {
      const result = await fetchSparceroQuotes([activeQuotePair]);
      if (
        cancelled ||
        previewReqSeqRef.current !== reqSeq ||
        quoteSourceRef.current !== 'auto'
      ) {
        return;
      }

      if (!result.ok) {
        setQuotePreview({
          status: 'empty',
          kind: 'isin',
          pair: activeQuotePair,
          reason: 'error',
        });
        return;
      }

      const entry: SparceroQuoteEntry | undefined =
        result.quotes[activeQuotePair];
      if (!entry || entry.status === 'missing') {
        setQuotePreview({
          status: 'empty',
          kind: 'isin',
          pair: activeQuotePair,
          reason: 'missing',
        });
        return;
      }
      if (entry.status === 'percent_unit') {
        setQuotePreview({
          status: 'empty',
          kind: 'isin',
          pair: activeQuotePair,
          reason: 'percent_unit',
        });
        return;
      }
      if (
        entry.status === 'no_eur_price' ||
        entry.currency !== 'EUR' ||
        typeof entry.price !== 'number' ||
        !Number.isFinite(entry.price) ||
        entry.price <= 0
      ) {
        setQuotePreview({
          status: 'empty',
          kind: 'isin',
          pair: activeQuotePair,
          reason: 'no_eur_price',
        });
        return;
      }

      // Automatisches Vorbefüllen darf quoteSource NIEMALS auf 'manual' umstellen!
      if (!userTypedPriceRef.current) {
        setCurrentPriceStr(formatPrefillDe(entry.price, 2, 4));
        setPriceCurrency('EUR');
        setValidationError('');
      }
      setQuotePreview({
        status: 'ok',
        kind: 'isin',
        pair: activeQuotePair,
        price: entry.price,
        exchangeMic: entry.exchangeMic || exchangeMic,
        timestamp:
          typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)
            ? entry.timestamp
            : null,
        fetchedAt: result.fetchedAt,
        prevClose:
          typeof entry.prevClose === 'number' && Number.isFinite(entry.prevClose)
            ? entry.prevClose
            : null,
        dayChangePct:
          typeof entry.dayChangePct === 'number' &&
          Number.isFinite(entry.dayChangePct)
            ? entry.dayChangePct
            : null,
      });
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeQuotePair, activeSpotRequest, exchangeMic, quotePreviewRefreshNonce]);

  const handleIsinInputChange = useCallback(
    (rawVal: string, syncCustomIsin: boolean) => {
      const next = rawVal.toUpperCase();
      const prevNorm = normalizeIsin(isinStr);
      const nextNorm = normalizeIsin(next);
      setIsinStr(next);
      if (syncCustomIsin) setCustomIsin(next);
      setValidationError('');
      if (
        !isNonSecurityPosition(
          { wealthGroup },
          isManualMode ? undefined : selectedAsset
        ) &&
        isValidIsin(nextNorm)
      ) {
        if (nextNorm !== prevNorm) {
          setCurrentPriceStr('');
          userTypedPriceRef.current = false;
          setQuotePreview({ status: 'idle' });
        }
        setQuoteSource('auto');
        setPriceCurrency('EUR');
      }
    },
    [isinStr, wealthGroup, isManualMode, selectedAsset]
  );

  const handleSwitchQuoteSourceAuto = useCallback(() => {
    userTypedPriceRef.current = false;
    setCurrentPriceStr('');
    setPriceCurrency('EUR');
    setQuoteSource('auto');
    setValidationError('');
    skipNextDebounceRef.current = true;
    setQuotePreviewRefreshNonce((n) => n + 1);
  }, []);

  const handleSwitchQuoteSourceManual = useCallback(() => {
    previewReqSeqRef.current += 1;
    setQuoteSource('manual');
    setQuotePreview((prev) =>
      prev.status === 'idle' ? prev : { status: 'idle' }
    );
  }, []);

  const activeFilter = SEARCH_FILTERS.find((f) => f.id === filterId);

  const searchResults = useMemo(
    () =>
      searchCatalog(query, {
        kinds: activeFilter?.kinds,
        limit: 20,
      }),
    [query, activeFilter]
  );

  // Zeigt den PRIIPs-Schutz sowohl bei ausgewähltem US-ETF als auch sofort beim Eintippen (z. B. "VOO")
  const priipsWarningAsset = useMemo(() => {
    if (isManualMode) return null;
    if (selectedAsset?.isUsDomiciledPriipsWarning) return selectedAsset;
    if (
      query.trim().length >= 2 &&
      searchResults.length > 0 &&
      searchResults[0].isUsDomiciledPriipsWarning
    ) {
      return searchResults[0];
    }
    return null;
  }, [isManualMode, selectedAsset, query, searchResults]);

  const priipsAlternatives = useMemo(
    () => (priipsWarningAsset ? getUcitsAlternatives(priipsWarningAsset) : []),
    [priipsWarningAsset]
  );

  const handleSelectCatalogAsset = (asset: CatalogAsset) => {
    applyCatalogPrefill(asset);
    setMobileStep(2);
    setMobileExtraOpen(false);
  };

  const toggleOverrideMonth = (month: number) => {
    setOverrideDivMonths((prev) =>
      prev.includes(month)
        ? prev.filter((m) => m !== month)
        : [...prev, month].sort((a, b) => a - b)
    );
  };

  const draftPosition = useMemo((): PortfolioPosition => {
    const parsedUnits = parseFlexibleDecimal(unitsStr);
    const parsedCurrentPrice = parseFlexibleDecimal(currentPriceStr);
    const parsedAvgBuy = parseFlexibleDecimal(avgBuyPriceStr);
    const parsedLumpVal = parseFlexibleDecimal(lumpSumValueStr);
    const parsedLumpCost = parseFlexibleDecimal(lumpSumCostStr);
    const parsedTer = parseFlexibleDecimal(overrideTerStr);
    const parsedTd = parseFlexibleDecimal(overrideTdStr);
    const parsedYield = parseFlexibleDecimal(overrideDivYieldStr);
    const parsedRet = parseFlexibleDecimal(overrideReturnStr);

    const cat = isManualMode ? null : selectedAsset;

    const shouldStoreTer =
      parsedTer !== undefined &&
      parsedTer >= 0 &&
      (!cat ||
        cat.terPct === undefined ||
        Math.abs(parsedTer - cat.terPct) > 0.0001);

    const shouldStoreTd =
      parsedTd !== undefined &&
      (!cat ||
        cat.tdPct === undefined ||
        Math.abs(parsedTd - cat.tdPct) > 0.0001);

    const shouldStoreYield =
      parsedYield !== undefined &&
      parsedYield >= 0 &&
      (!cat ||
        cat.dividendYieldPct === undefined ||
        Math.abs(parsedYield - cat.dividendYieldPct) > 0.0001);

    const shouldStoreMonths =
      overrideDivMonths.length > 0 &&
      (!cat || !areMonthArraysEqual(overrideDivMonths, cat.dividendMonths));

    const shouldStoreReturn =
      parsedRet !== undefined &&
      (!cat || Math.abs(parsedRet - cat.defaultExpectedReturnPct) > 0.0001);

    const shouldStoreDistPolicy = !cat || distPolicyVal !== cat.distPolicy;

    const effectiveAvgBuy = autoUseCurrentAsBuyIn
      ? parsedCurrentPrice
      : parsedAvgBuy;
    const effectiveBuyCurrency = autoUseCurrentAsBuyIn
      ? priceCurrency
      : buyCurrency;
    const effectiveLumpCost = autoUseCurrentAsBuyIn
      ? parsedLumpVal
      : parsedLumpCost;

    const changedUnitsPrice =
      editingPosition &&
      inputMode === 'units' &&
      typeof editingPosition.currentPrice === 'number' &&
      editingPosition.currentPrice > 0 &&
      parsedCurrentPrice !== undefined &&
      Math.abs(parsedCurrentPrice - editingPosition.currentPrice) > 0.000001;

    const changedLumpVal =
      editingPosition &&
      inputMode === 'lumpSum' &&
      typeof editingPosition.lumpSumValueEuro === 'number' &&
      editingPosition.lumpSumValueEuro > 0 &&
      parsedLumpVal !== undefined &&
      Math.abs(parsedLumpVal - editingPosition.lumpSumValueEuro) > 0.005;

    const previewMatchesCurrent =
      quoteSource === 'auto' &&
      quotePreview.status === 'ok' &&
      quotePreview.kind !== 'spot' &&
      quotePreview.pair === `${exchangeMic}:${normalizeIsin(isinStr)}`;
    const spotPreviewMatches =
      quoteSource === 'auto' &&
      quotePreview.status === 'ok' &&
      quotePreview.kind === 'spot' &&
      Boolean(activeSpotSymbol) &&
      quotePreview.spotSymbol === activeSpotSymbol;

    return {
      id: editingPosition?.id ?? `pos-${Date.now()}`,
      accountId: accountId || accounts[0]?.id || 'acc-main',
      catalogId: isManualMode ? undefined : selectedAsset?.id,
      customName: isManualMode ? customName.trim() || undefined : undefined,
      customTicker: isManualMode
        ? customTicker.trim().toUpperCase() || undefined
        : undefined,
      customIsin: isManualMode
        ? (normalizeIsin(isinStr || customIsin) || undefined)
        : undefined,
      wealthGroup,
      inputMode,
      units:
        parsedUnits !== undefined && parsedUnits >= 0
          ? Math.round(parsedUnits * 1_000_000) / 1_000_000
          : undefined,
      currentPrice:
        parsedCurrentPrice !== undefined && parsedCurrentPrice >= 0
          ? parsedCurrentPrice
          : undefined,
      priceCurrency,
      avgBuyPrice:
        effectiveAvgBuy !== undefined && effectiveAvgBuy > 0
          ? effectiveAvgBuy
          : undefined,
      buyCurrency: effectiveBuyCurrency,
      lumpSumValueEuro:
        parsedLumpVal !== undefined && parsedLumpVal >= 0
          ? parsedLumpVal
          : undefined,
      lumpSumCostEuro:
        effectiveLumpCost !== undefined && effectiveLumpCost > 0
          ? effectiveLumpCost
          : undefined,
      previousPrice:
        editingPosition && priceCurrency !== editingPosition.priceCurrency
          ? undefined
          : changedUnitsPrice
            ? editingPosition?.currentPrice
            : editingPosition?.previousPrice,
      previousPriceCurrency:
        editingPosition && priceCurrency !== editingPosition.priceCurrency
          ? priceCurrency
          : changedUnitsPrice
            ? editingPosition?.priceCurrency
            : editingPosition?.previousPriceCurrency,
      previousUnits:
        editingPosition && priceCurrency !== editingPosition.priceCurrency
          ? undefined
          : changedUnitsPrice
            ? editingPosition?.units
            : editingPosition?.previousUnits,
      previousLumpSumValueEuro: changedLumpVal
        ? editingPosition?.lumpSumValueEuro
        : editingPosition?.previousLumpSumValueEuro,
      previousUpdatedAt:
        changedUnitsPrice || changedLumpVal
          ? editingPosition?.lastUpdatedAt
          : editingPosition?.previousUpdatedAt,
      firstBuyDate:
        firstBuyDateStr && /^\d{4}-\d{2}-\d{2}$/.test(firstBuyDateStr)
          ? firstBuyDateStr
          : undefined,
      overrideTerPct: shouldStoreTer ? parsedTer : undefined,
      overrideTdPct: shouldStoreTd ? parsedTd : undefined,
      overrideDistPolicy: shouldStoreDistPolicy ? distPolicyVal : undefined,
      overrideDividendYieldPct: shouldStoreYield ? parsedYield : undefined,
      overrideDividendMonths: shouldStoreMonths ? overrideDivMonths : undefined,
      overrideExpectedReturnPct: shouldStoreReturn ? parsedRet : undefined,
      lastUpdatedAt: editingPosition && !changedUnitsPrice && !changedLumpVal
        ? editingPosition.lastUpdatedAt
        : getLocalTodayIso(),
      priceSource:
        editingPosition && !changedUnitsPrice && !changedLumpVal
          ? editingPosition.priceSource
          : quoteSource === 'auto' &&
              (Boolean(activeSpotSymbol) || isValidIsin(isinStr))
            ? 'api'
            : 'manual',
      ...(isValidIsin(isinStr) ? { isin: normalizeIsin(isinStr) } : {}),
      ...(isValidIsin(isinStr) &&
      !isNonSecurityPosition({ wealthGroup }, isManualMode ? undefined : selectedAsset)
        ? {
            exchangeMic: previewMatchesCurrent
              ? quotePreview.exchangeMic || exchangeMic
              : exchangeMic,
          }
        : {}),
      ...(activeSpotSymbol
        ? {
            spotSymbol: activeSpotSymbol,
            spotUnit:
              activeSpotSymbol === 'XAU' || activeSpotSymbol === 'XAG'
                ? 'troy_oz'
                : 'coin',
          }
        : {}),
      quoteOrigin: spotPreviewMatches
        ? 'gold-api'
        : previewMatchesCurrent
          ? 'sparcero'
          : activeSpotSymbol && quoteSource === 'auto'
            ? 'gold-api'
            : editingPosition?.quoteOrigin,
      quoteSource:
        inputMode === 'units' &&
        (Boolean(activeSpotSymbol) ||
          (isValidIsin(isinStr) &&
            !isNonSecurityPosition(
              { wealthGroup },
              isManualMode ? undefined : selectedAsset
            )))
          ? quoteSource
          : 'manual',
      lastQuoteAt: spotPreviewMatches
        ? quotePreview.fetchedAt
        : previewMatchesCurrent
          ? quotePreview.fetchedAt
          : editingPosition &&
              !changedUnitsPrice &&
              normalizeIsin(isinStr) ===
                normalizeIsin(
                  editingPosition.isin ?? editingPosition.customIsin ?? ''
                ) &&
              exchangeMic === normalizeExchangeMic(editingPosition.exchangeMic)
            ? editingPosition.lastQuoteAt
            : undefined,
      lastQuoteTradeAt: spotPreviewMatches
        ? quotePreview.timestamp ?? undefined
        : previewMatchesCurrent
          ? quotePreview.timestamp ?? undefined
          : editingPosition &&
              !changedUnitsPrice &&
              normalizeIsin(isinStr) ===
                normalizeIsin(
                  editingPosition.isin ?? editingPosition.customIsin ?? ''
                ) &&
              exchangeMic === normalizeExchangeMic(editingPosition.exchangeMic)
            ? editingPosition.lastQuoteTradeAt
            : undefined,
      prevClose: previewMatchesCurrent
        ? quotePreview.prevClose ?? null
        : editingPosition &&
            !changedUnitsPrice &&
            normalizeIsin(isinStr) ===
              normalizeIsin(
                editingPosition.isin ?? editingPosition.customIsin ?? ''
              ) &&
            exchangeMic === normalizeExchangeMic(editingPosition.exchangeMic)
          ? editingPosition.prevClose
          : undefined,
      dayChangePct: previewMatchesCurrent
        ? quotePreview.dayChangePct ?? null
        : editingPosition &&
            !changedUnitsPrice &&
            normalizeIsin(isinStr) ===
              normalizeIsin(
                editingPosition.isin ?? editingPosition.customIsin ?? ''
              ) &&
            exchangeMic === normalizeExchangeMic(editingPosition.exchangeMic)
          ? editingPosition.dayChangePct
          : undefined,
      quoteUnit: previewMatchesCurrent
        ? 'currency'
        : editingPosition &&
            !changedUnitsPrice &&
            normalizeIsin(isinStr) ===
              normalizeIsin(
                editingPosition.isin ?? editingPosition.customIsin ?? ''
              ) &&
            exchangeMic === normalizeExchangeMic(editingPosition.exchangeMic)
          ? editingPosition.quoteUnit
          : undefined,
      quoteStatus: previewMatchesCurrent
        ? 'ok'
        : editingPosition &&
            !changedUnitsPrice &&
            normalizeIsin(isinStr) ===
              normalizeIsin(
                editingPosition.isin ?? editingPosition.customIsin ?? ''
              ) &&
            exchangeMic === normalizeExchangeMic(editingPosition.exchangeMic)
          ? editingPosition.quoteStatus
          : undefined,
      note: note.trim() || undefined,
    };
  }, [
    editingPosition,
    accountId,
    accounts,
    isManualMode,
    selectedAsset,
    customName,
    customTicker,
    customIsin,
    isinStr,
    exchangeMic,
    quoteSource,
    quotePreview,
    wealthGroup,
    inputMode,
    unitsStr,
    currentPriceStr,
    priceCurrency,
    avgBuyPriceStr,
    buyCurrency,
    lumpSumValueStr,
    lumpSumCostStr,
    autoUseCurrentAsBuyIn,
    firstBuyDateStr,
    overrideTerStr,
    overrideTdStr,
    distPolicyVal,
    overrideDivYieldStr,
    overrideDivMonths,
    overrideReturnStr,
    note,
  ]);

  const previewMetrics = useMemo(
    () =>
      calcPositionMetrics(
        draftPosition,
        isManualMode ? undefined : selectedAsset ?? undefined,
        fxUsdToEur
      ),
    [draftPosition, isManualMode, selectedAsset, fxUsdToEur]
  );

  const handleCommit = (keepOpen: boolean) => {
    let targetAsset = selectedAsset;
    let resolvedWealthGroup = wealthGroup;

    // Falls ein exakter Ticker/ISIN/WKN eingetippt wurde, ohne die Zeile nochmals anzuklicken:
    // Katalog-Eintrag UND dessen korrekte Anlagegruppe (asset.wealthGroup) zwingend übernehmen!
    if (!isManualMode && !targetAsset && searchResults.length > 0 && query.trim()) {
      const qUpper = query.trim().toUpperCase();
      const exactMatch = searchResults.find(
        (a) =>
          a.ticker.toUpperCase() === qUpper ||
          a.isin?.toUpperCase() === qUpper ||
          a.wkn?.toUpperCase() === qUpper
      );
      if (exactMatch) {
        targetAsset = exactMatch;
        resolvedWealthGroup = exactMatch.wealthGroup;
        setSelectedAsset(exactMatch);
        setWealthGroup(exactMatch.wealthGroup);
      }
    }

    if (!isManualMode && !targetAsset) {
      setValidationError(
        'Bitte wähle ein Wertpapier aus der Liste oder klicke auf „Manuell anlegen“.'
      );
      return;
    }
    if (isManualMode && !customName.trim()) {
      setValidationError('Bitte gib eine Bezeichnung für deine Position ein.');
      return;
    }

    const isinErr =
      !isNonSecurityPosition(
        { wealthGroup: resolvedWealthGroup },
        isManualMode ? undefined : targetAsset
      ) && isinStr.trim()
        ? getIsinValidationMessage(isinStr)
        : null;
    if (isinErr) {
      setValidationError(isinErr);
      return;
    }

    const canAutoFetchWithoutInitialPrice =
      inputMode === 'units' &&
      quoteSource === 'auto' &&
      (Boolean(activeSpotSymbol) ||
        (!isNonSecurityPosition(
          { wealthGroup: resolvedWealthGroup },
          isManualMode ? undefined : targetAsset
        ) &&
          isValidIsin(isinStr)));

    if (inputMode === 'units') {
      if (!draftPosition.units || draftPosition.units <= 0) {
        setValidationError('Bitte gib eine gültige Stückzahl größer 0 ein.');
        return;
      }
      if (
        !canAutoFetchWithoutInitialPrice &&
        (!draftPosition.currentPrice || draftPosition.currentPrice <= 0)
      ) {
        setValidationError('Bitte gib einen aktuellen Kurs größer 0 ein.');
        return;
      }
    } else if (
      !draftPosition.lumpSumValueEuro ||
      draftPosition.lumpSumValueEuro <= 0
    ) {
      setValidationError('Bitte gib einen aktuellen Positionswert in Euro ein.');
      return;
    }

    const finalPosition: PortfolioPosition = {
      ...draftPosition,
      id:
        editingPosition?.id ??
        `pos-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      catalogId: isManualMode ? undefined : targetAsset?.id,
      wealthGroup: resolvedWealthGroup,
    };

    const parsedFeeMeta = parseFlexibleDecimal(feeEurStr);
    const parsedHistFxMeta = parseFlexibleDecimal(histFxStr);
    const parsedGrossMeta = parseFlexibleDecimal(grossEurOverrideStr);
    const parsedSpAmt = parseFlexibleDecimal(spAmountStr);
    const parsedSpDay = Math.min(28, Math.max(1, Math.round(parseFlexibleDecimal(spDayStr) ?? 1)));
    const initialLedgerMeta: InitialLedgerMeta | undefined =
      (parsedFeeMeta !== undefined && parsedFeeMeta > 0) ||
      (parsedHistFxMeta !== undefined && parsedHistFxMeta > 0) ||
      (parsedGrossMeta !== undefined && parsedGrossMeta > 0) ||
      (enableSavingsPlan && parsedSpAmt !== undefined && parsedSpAmt > 0)
        ? {
            ...(parsedFeeMeta !== undefined && parsedFeeMeta >= 0
              ? { feeEur: Math.round(parsedFeeMeta * 100) / 100 }
              : {}),
            ...(parsedHistFxMeta !== undefined && parsedHistFxMeta > 0
              ? { fxRateToEur: Math.round(parsedHistFxMeta * 1_000_000) / 1_000_000 }
              : {}),
            ...(parsedGrossMeta !== undefined && parsedGrossMeta > 0
              ? { grossAmountEur: Math.round(parsedGrossMeta * 100) / 100 }
              : {}),
            ...(enableSavingsPlan && parsedSpAmt !== undefined && parsedSpAmt > 0
              ? {
                  savingsPlan: {
                    amountEur: Math.round(parsedSpAmt * 100) / 100,
                    feeEur:
                      parsedFeeMeta !== undefined && parsedFeeMeta >= 0
                        ? Math.round(parsedFeeMeta * 100) / 100
                        : 0,
                    cadence: spCadence,
                    executionDay: parsedSpDay,
                  },
                }
              : {}),
          }
        : undefined;

    onSavePosition(finalPosition, keepOpen, initialLedgerMeta);

    if (keepOpen) {
      setSavedNotice(
        `„${targetAsset?.shortName ?? customName.trim()}“ gespeichert.`
      );
      setSelectedAsset(null);
      setQuery('');
      setCustomName('');
      setCustomTicker('');
      setCustomIsin('');
      setIsinStr('');
      setExchangeMic('XETR');
      setQuoteSource('manual');
      userTypedPriceRef.current = false;
      setQuotePreview({ status: 'idle' });
      previewReqSeqRef.current += 1;
      setUnitsStr('');
      setCurrentPriceStr('');
      setPriceCurrency('EUR');
      setAvgBuyPriceStr('');
      setBuyCurrency('EUR');
      setLumpSumValueStr('');
      setLumpSumCostStr('');
      setAutoUseCurrentAsBuyIn(true);
      setFirstBuyDateStr('');
      setIsSettlementOpen(false);
      setFeeEurStr('');
      setHistFxStr('');
      setGrossEurOverrideStr('');
      setEnableSavingsPlan(false);
      setSpAmountStr('');
      setSpCadence('monthly');
      setSpDayStr('1');
      setOverrideTerStr('');
      setOverrideTdStr('');
      setDistPolicyVal('acc');
      setOverrideDivYieldStr('');
      setOverrideDivMonths([]);
      setOverrideReturnStr('');
      setNote('');
      setValidationError('');
      setMobileStep(1);
      setMobileExtraOpen(false);
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const distMatchesCatalog =
    Boolean(selectedAsset) && distPolicyVal === selectedAsset?.distPolicy;

  const isAccPolicyActive = distPolicyVal === 'acc';

  const terMatchesCatalog =
    Boolean(selectedAsset) &&
    selectedAsset?.terPct !== undefined &&
    overrideTerStr === formatPrefillDe(selectedAsset.terPct, 2, 3);

  const tdMatchesCatalog =
    Boolean(selectedAsset) &&
    selectedAsset?.tdPct !== undefined &&
    overrideTdStr === formatPrefillDe(selectedAsset.tdPct, 2, 3);

  const divYieldMatchesCatalog =
    Boolean(selectedAsset) &&
    selectedAsset?.dividendYieldPct !== undefined &&
    overrideDivYieldStr === formatPrefillDe(selectedAsset.dividendYieldPct, 2, 2);

  const monthsMatchCatalog =
    Boolean(selectedAsset?.dividendMonths?.length) &&
    areMonthArraysEqual(overrideDivMonths, selectedAsset?.dividendMonths);

  const returnMatchesCatalog =
    Boolean(selectedAsset) &&
    overrideReturnStr ===
      formatPrefillDe(selectedAsset?.defaultExpectedReturnPct, 1, 2);

  const isGroupSyncable = isSyncableWealthGroup(wealthGroup);
  const todayIsoMax = getLocalTodayIso();
  void syncGroups;

  return createPortal(
    <div
      className="wb-no-print fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={
        editingPosition ? 'Depot-Position bearbeiten' : 'Depot-Position hinzufügen'
      }
    >
      <style>{`
        .yc-modal-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(224, 147, 122, 0.35) #111111;
        }
        .yc-modal-scroll::-webkit-scrollbar {
          width: 7px;
          height: 7px;
        }
        .yc-modal-scroll::-webkit-scrollbar-track {
          background: #111111;
          border-radius: 9999px;
        }
        .yc-modal-scroll::-webkit-scrollbar-thumb {
          background: rgba(224, 147, 122, 0.35);
          border-radius: 9999px;
        }
        .yc-modal-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(224, 147, 122, 0.55);
        }
      `}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[94vh] sm:max-h-[90vh] w-full sm:max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#e0937a]/35 bg-[#131110] text-[#efe7dd] shadow-[0_24px_70px_rgba(0,0,0,0.92)]"
      >
        {/* Kopfbereich */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              {editingPosition
                ? 'POSITION BEARBEITEN'
                : `0-€-DEPOT-KATALOG · ${ALL_CATALOG_ASSETS.length} TITEL`}
            </p>
            <h3 className="mt-0.5 font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              {editingPosition
                ? 'Depot-Position anpassen'
                : 'Position ins Depot aufnehmen'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Modal schließen"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#181615] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollbarer Body */}
        <div className="yc-modal-scroll flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
          {savedNotice && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${STATUS_POSITIVE.box}`}
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{savedNotice} Du kannst direkt die nächste Position anlegen.</span>
            </div>
          )}

          {/* 1) Katalog-Suche vs. Freitext (auf Mobil < md nur in Schritt 1 sichtbar!) */}
          <div className={mobileStep === 1 ? 'block' : 'hidden md:block'}>
          {!isManualMode ? (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#efe7dd]/45" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    const nextQ = e.target.value;
                    setQuery(nextQ);
                    setValidationError('');
                    // Verhindert, dass ein zuvor gewählter Titel (z. B. Einzelaktie) aktiv bleibt,
                    // wenn der Nutzer einen anderen Suchbegriff (z. B. "IUSA") eintippt!
                    if (selectedAsset) {
                      const qUpper = nextQ.trim().toUpperCase();
                      const stillMatches =
                        selectedAsset.ticker.toUpperCase() === qUpper ||
                        selectedAsset.isin?.toUpperCase() === qUpper ||
                        selectedAsset.wkn?.toUpperCase() === qUpper;
                      if (!stillMatches) {
                        setSelectedAsset(null);
                      }
                    }
                  }}
                  placeholder="Name, Ticker, ISIN, WKN oder Alias (z. B. IUSA, VWCE, google, Gold)…"
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-10 pr-10 text-sm text-[#efe7dd] placeholder:text-[#efe7dd]/40 outline-none transition focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSelectedAsset(null);
                    }}
                    aria-label="Suchfeld leeren"
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#efe7dd]/55 hover:text-[#efe7dd] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Filter-Pills (Krypto & Edelmetalle strikt getrennt!) */}
              <div className="flex flex-wrap gap-1.5">
                {SEARCH_FILTERS.map((f) => {
                  const active = filterId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterId(f.id)}
                      className={`min-h-[44px] sm:min-h-[36px] rounded-full border px-3 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/65 hover:border-[#e0937a]/35 hover:text-[#efe7dd]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* PRIIPs-Schutz bei US-ETFs (VOO, QQQ, SCHD, SPY usw.) */}
              {priipsWarningAsset && (
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-2.5 ${STATUS_HINT.box}`}
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-[#efe7dd]">
                        US-domizilierter ETF ({priipsWarningAsset.ticker}) – PRIIPs-Hinweis
                      </p>
                      <p className="text-[#efe7dd]/80 leading-relaxed">
                        US-domizilierte ETFs sind in Deutschland/EU für Privatanleger meist
                        nicht direkt über Sparpläne handelbar (fehlendes EU-Basisinformationsblatt / KID).
                      </p>
                    </div>
                  </div>
                  {priipsAlternatives.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {priipsAlternatives.map((alt) => (
                        <button
                          key={alt.id}
                          type="button"
                          onClick={() => {
                            handleSelectCatalogAsset(alt);
                            setQuery(alt.ticker);
                          }}
                          className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-[#e0937a]/50 bg-[#181412] px-3 py-1.5 text-[11px] font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                        >
                          <span>
                            Stattdessen {alt.shortName} ({alt.ticker}) wählen
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Suchtreffer-Liste */}
              <div className="yc-modal-scroll max-h-[196px] overflow-y-auto rounded-xl border border-white/10 bg-[#0d0c0c] divide-y divide-white/[0.06]">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#efe7dd]/60 space-y-2">
                    <p>Kein Katalog-Treffer für „{query}“.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualMode(true);
                        setSelectedAsset(null);
                        setMobileStep(2);
                        if (!customName && query.trim()) {
                          setCustomName(query.trim());
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>„{query.trim() || 'Eigenen Titel'}“ manuell anlegen</span>
                    </button>
                  </div>
                ) : (
                  searchResults.map((item) => {
                    const isSelected = selectedAsset?.id === item.id;
                    const isEtf =
                      item.kind === 'etf_ucits' || item.kind === 'etf_us';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectCatalogAsset(item)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#e0937a]/[0.16] text-[#efe7dd]'
                            : 'hover:bg-white/[0.04] text-[#efe7dd]/85'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AssetLogoBadge asset={item} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-xs sm:text-[13px] font-semibold text-[#efe7dd]">
                              {item.shortName}
                            </p>
                            <p className="truncate text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                              {[
                                item.ticker,
                                item.isin ?? null,
                                item.wkn ? `WKN ${item.wkn}` : null,
                                !isEtf ? item.sector ?? item.country : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 tabular-nums">
                          {item.isUsDomiciledPriipsWarning && (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${STATUS_HINT.pill}`}
                            >
                              PRIIPs
                            </span>
                          )}
                          {isEtf &&
                            (typeof item.terPct === 'number' ? (
                              <span className="rounded-md border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-[#efe7dd]/75">
                                TER {formatPctDe(item.terPct, 2, 2)}
                              </span>
                            ) : (
                              <span className="rounded-md border border-white/10 bg-white/[0.025] px-1.5 py-0.5 text-[10px] font-medium text-[#efe7dd]/50">
                                TER: editierbar
                              </span>
                            ))}
                          {typeof item.tdPct === 'number' && (
                            <span className="rounded-md border border-[#d8a47f]/25 bg-[#d8a47f]/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-[#d8a47f]">
                              TD {formatPctDe(item.tdPct, 2, 2)}
                            </span>
                          )}
                          {(isEtf || item.distPolicy === 'dist') && (
                            <span className="rounded-md border border-[#e0937a]/30 bg-[#e0937a]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                              {item.distPolicy === 'acc' ? 'Acc' : 'Dist'}
                            </span>
                          )}
                          {isSelected && (
                            <Check className="h-4 w-4 text-[#e0937a]" />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {selectedAsset ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 py-1.5 text-xs text-[#efe7dd]">
                    <Check className="h-3.5 w-3.5 text-[#e0937a] shrink-0" />
                    <span className="truncate">
                      Ausgewählt: <strong>{selectedAsset.shortName}</strong> (
                      {selectedAsset.ticker}
                      {selectedAsset.isin ? ` · ${selectedAsset.isin}` : ''})
                    </span>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#efe7dd]/55">
                    Klicke auf einen Treffer, um Stammdaten automatisch vorzubelegen.
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsManualMode(true);
                    setSelectedAsset(null);
                    setValidationError('');
                    setMobileStep(2);
                  }}
                  className="min-h-[44px] sm:min-h-[34px] text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 cursor-pointer bg-transparent border-0"
                >
                  Titel nicht gefunden? Manuell anlegen
                </button>
              </div>
            </div>
          ) : (
            <div className={`${SURFACE_DATA} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  Eigene Freitext-Position
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsManualMode(false);
                    setValidationError('');
                  }}
                  className="min-h-[44px] sm:min-h-[34px] text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 cursor-pointer bg-transparent border-0"
                >
                  Zurück zur Katalog-Suche
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block sm:col-span-2">
                  <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                    Bezeichnung *
                  </span>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => {
                      setCustomName(e.target.value);
                      setValidationError('');
                    }}
                    placeholder="z. B. ETF-Sparplan oder Mitarbeiteraktien"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                    Ticker (optional)
                  </span>
                  <input
                    type="text"
                    value={customTicker}
                    onChange={(e) => setCustomTicker(e.target.value)}
                    placeholder="z. B. ACWI"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm uppercase text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </label>
                <label className="block sm:col-span-3">
                  <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                    ISIN / WKN (optional)
                  </span>
                  <input
                    type="text"
                    value={isinStr || customIsin}
                    onChange={(e) => handleIsinInputChange(e.target.value, true)}
                    placeholder="z. B. DE0007164600"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm uppercase text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </label>
              </div>
            </div>
          )}
          </div>

          {/* Mobile Schritt-2-Kopf (< md): kompakter gewählter Titel mit „Ändern“-Link */}
          {mobileStep === 2 && (
            <div className="md:hidden space-y-3">
              {isManualMode ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#181412] px-3 py-2">
                  <span className="text-xs font-semibold text-[#f4ede3] truncate">
                    Eigene Position (Freitext)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualMode(false);
                      setMobileStep(1);
                    }}
                    className="shrink-0 text-[11.5px] font-semibold text-[#e0937a] bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Zur Suche
                  </button>
                </div>
              ) : selectedAsset ? (
                <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.08] px-3 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AssetLogoBadge asset={selectedAsset} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#f4ede3] leading-snug">
                        {selectedAsset.shortName}
                      </p>
                      <p className="truncate text-[10.5px] text-[#efe7dd]/60 tabular-nums">
                        {selectedAsset.ticker}
                        {selectedAsset.isin ? ` · ${selectedAsset.isin}` : ''}
                      </p>
                    </div>
                  </div>
                  {!editingPosition && (
                    <button
                      type="button"
                      onClick={() => setMobileStep(1)}
                      className="shrink-0 min-h-[36px] rounded-lg border border-[#e0937a]/40 bg-[#181412] px-2.5 text-[11px] font-semibold text-[#e0937a] cursor-pointer"
                    >
                      Ändern
                    </button>
                  )}
                </div>
              ) : null}

              {isManualMode && (
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block col-span-2">
                    <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                      Bezeichnung *
                    </span>
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => {
                        setCustomName(e.target.value);
                        setValidationError('');
                      }}
                      placeholder="z. B. ETF-Sparplan"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                      Ticker (opt.)
                    </span>
                    <input
                      type="text"
                      value={customTicker}
                      onChange={(e) => setCustomTicker(e.target.value)}
                      placeholder="ACWI"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm uppercase text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                      ISIN / WKN (opt.)
                    </span>
                    <input
                      type="text"
                      value={isinStr || customIsin}
                      onChange={(e) =>
                        handleIsinInputChange(e.target.value, true)
                      }
                      placeholder="DE0007164600"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm uppercase text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Wrapper für Schritt 2 (auf Mobil < md nur sichtbar, wenn mobileStep === 2!) */}
          <div className={mobileStep === 2 ? 'space-y-3 md:space-y-4' : 'hidden md:block md:space-y-4'}>

          {/* 3) Eingabe-Modus: Stück & Kurs vs. Pauschalbetrag (auf Mobil direkt ganz oben in Schritt 2!) */}
          <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]/85">
                <span>Bestand</span>
                <InfoTooltip
                  title="Stück & Kurs vs. Pauschalbetrag (€)"
                  text="Trage wahlweise deine genaue Stückzahl samt Kurs ein (ideal für Monats-Updates in 30 Sek.) oder hinterlege einfach den aktuellen Gesamtbetrag in Euro."
                />
              </span>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setInputMode('units')}
                  className={`min-h-[38px] sm:min-h-[34px] rounded-lg px-3 font-semibold transition cursor-pointer ${
                    inputMode === 'units'
                      ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  Stück
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('lumpSum')}
                  className={`min-h-[38px] sm:min-h-[34px] rounded-lg px-3 font-semibold transition cursor-pointer ${
                    inputMode === 'lumpSum'
                      ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  Betrag (€)
                </button>
              </div>
            </div>

            {inputMode === 'units' ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                    <span>Stück / Anteile *</span>
                    <span className="hidden md:inline-flex">
                      <InfoTooltip
                        title="Stück / Anteile"
                        text="Deine gehaltene Anzahl an Anteilen oder Coins — unterstützt bis zu 6 Nachkommastellen für ETF-Sparpläne und Krypto-Bruchstücke."
                      />
                    </span>
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Stück / Anteile"
                    value={unitsStr}
                    disabled={isLockedByMultipleBookings}
                    onChange={(e) => {
                      setUnitsStr(e.target.value);
                      setValidationError('');
                    }}
                    placeholder="z. B. 10"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                      <span>
                        {inputMode === 'units' &&
                        quoteSource === 'auto' &&
                        !isNonSecurityPosition(
                          { wealthGroup },
                          isManualMode ? undefined : selectedAsset
                        ) &&
                        isValidIsin(isinStr)
                          ? 'Aktueller Kurs (auto)'
                          : 'Aktueller Kurs *'}
                      </span>
                    </span>
                    <div className="inline-flex rounded-md border border-white/[0.12] bg-[#0b0b0b] text-[10px] font-bold">
                      {(['EUR', 'USD'] as const).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => {
                            setPriceCurrency(cur);
                            if (!avgBuyPriceStr) setBuyCurrency(cur);
                          }}
                          className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                            priceCurrency === cur
                              ? 'bg-[#e0937a]/25 text-[#e0937a]'
                              : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Aktueller Kurs"
                    value={currentPriceStr}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      userTypedPriceRef.current = true;
                      previewReqSeqRef.current += 1;
                      setCurrentPriceStr(nextVal);
                      setValidationError('');
                      setQuoteSource('manual');
                      setQuotePreview((prev) =>
                        prev.status === 'idle' ? prev : { status: 'idle' }
                      );
                    }}
                    placeholder={
                      quoteSource === 'auto' &&
                      !isNonSecurityPosition(
                        { wealthGroup },
                        isManualMode ? undefined : selectedAsset
                      ) &&
                      isValidIsin(isinStr)
                        ? quotePreview.status === 'empty'
                          ? 'Kein Kurs gefunden'
                          : 'Wird geladen…'
                        : priceCurrency === 'USD'
                          ? 'z. B. 142,50'
                          : 'z. B. 100,00'
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </div>

                <div className="hidden md:block">
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                      <span>Ø-Kaufkurs (Buy-in)</span>
                      <InfoTooltip
                        title="Ø-Kaufkurs (Buy-in)"
                        text="Dein durchschnittlicher Kaufpreis — nötig für Einstand, Buchgewinn/-verlust (P/L) und Gesamtrendite."
                      />
                    </span>
                    <div className="inline-flex rounded-md border border-white/[0.12] bg-[#0b0b0b] text-[10px] font-bold">
                      {(['EUR', 'USD'] as const).map((cur) => {
                        const activeBuyCur = autoUseCurrentAsBuyIn
                          ? priceCurrency
                          : buyCurrency;
                        return (
                          <button
                            key={cur}
                            type="button"
                            onClick={() => {
                              if (autoUseCurrentAsBuyIn && cur !== priceCurrency) {
                                setAutoUseCurrentAsBuyIn(false);
                                setAvgBuyPriceStr(currentPriceStr);
                              }
                              setBuyCurrency(cur);
                            }}
                            className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                              activeBuyCur === cur
                                ? 'bg-[#e0937a]/25 text-[#e0937a]'
                                : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                            }`}
                          >
                            {cur}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Ø-Kaufkurs (Buy-in)"
                    value={autoUseCurrentAsBuyIn ? currentPriceStr : avgBuyPriceStr}
                    disabled={isLockedByMultipleBookings}
                    onChange={(e) => {
                      setAutoUseCurrentAsBuyIn(false);
                      setAvgBuyPriceStr(e.target.value);
                    }}
                    placeholder={
                      autoUseCurrentAsBuyIn ? 'Wird aus Kurs übernommen' : 'z. B. 55,00'
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                    <span>Positionswert (€) *</span>
                    <InfoTooltip
                      title="Pauschalbetrag (€)"
                      text="Der aktuelle Gesamtwert dieser Position in Euro, falls du keine einzelnen Stückzahlen pflegen möchtest."
                    />
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Aktueller Positionswert in Euro"
                    value={lumpSumValueStr}
                    onChange={(e) => {
                      setLumpSumValueStr(e.target.value);
                      setValidationError('');
                    }}
                    placeholder="z. B. 6.892"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </div>

                <div className="hidden md:block">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                    <span>Einstandswert / Buy-in (€)</span>
                    <InfoTooltip
                      title="Einstandswert / Buy-in gesamt (€)"
                      text="Dein gesamter Kaufwert für diese Position — nötig für Einstand, Buchgewinn/-verlust (P/L) und Gesamtrendite."
                    />
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Einstandswert gesamt in Euro"
                    value={autoUseCurrentAsBuyIn ? lumpSumValueStr : lumpSumCostStr}
                    onChange={(e) => {
                      setAutoUseCurrentAsBuyIn(false);
                      setLumpSumCostStr(e.target.value);
                    }}
                    placeholder={
                      autoUseCurrentAsBuyIn ? 'Wird aus Wert übernommen' : 'z. B. 5.500'
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </div>
              </div>
            )}

            {/* Optionales ISIN-Feld & Börsenwahl bzw. Live-Spot für automatischen EUR-Kursabruf */}
            {inputMode === 'units' && (() => {
              const isNonSec = isNonSecurityPosition(
                { wealthGroup },
                isManualMode ? undefined : selectedAsset
              );
              const isinMessage = !isNonSec ? getIsinValidationMessage(isinStr) : null;
              const hasValidIsinVal = !isNonSec && isValidIsin(isinStr);
              const hasSpotVal = Boolean(activeSpotSymbol);
              const showToggle = hasValidIsinVal || hasSpotVal;
              const isMetalOz =
                activeSpotSymbol === 'XAU' || activeSpotSymbol === 'XAG';
              return (
                <div className="rounded-xl border border-white/[0.08] bg-[#14110f] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#efe7dd]/75">
                      {hasSpotVal
                        ? `Automatischer Spot-Kursabruf (EUR${isMetalOz ? ', je Feinunze' : ', je Coin'})`
                        : 'Automatischer Kursabruf (EUR, ca. 15 Min. verzögert)'}
                    </span>
                    {showToggle && (
                      <div className="inline-flex rounded-lg border border-white/[0.12] bg-[#0b0b0b] p-0.5 text-[10.5px] font-semibold">
                        <button
                          type="button"
                          onClick={handleSwitchQuoteSourceAuto}
                          className={`min-h-[28px] rounded-md px-2.5 transition cursor-pointer ${
                            quoteSource === 'auto'
                              ? 'bg-[#7ab093]/20 text-[#7ab093]'
                              : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                          }`}
                        >
                          Auto
                        </button>
                        <button
                          type="button"
                          onClick={handleSwitchQuoteSourceManual}
                          className={`min-h-[28px] rounded-md px-2.5 transition cursor-pointer ${
                            quoteSource === 'manual'
                              ? 'bg-[#e0937a]/20 text-[#e0937a]'
                              : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                          }`}
                        >
                          Manuell
                        </button>
                      </div>
                    )}
                  </div>

                  {hasSpotVal ? (
                    quoteSource === 'manual' ? (
                      <p className="text-[11px] text-[#e0937a]/85 leading-snug">
                        Manueller Kurs aktiv — automatische Spot-Aktualisierung ist für diese Position pausiert.
                      </p>
                    ) : quotePreview.status === 'loading' ? (
                      <p className="text-[11px] text-[#efe7dd]/65 leading-snug">
                        Lade letzten verfügbaren Spot-Kurs (gold-api.com · FX: frankfurter.dev) …
                      </p>
                    ) : quotePreview.status === 'ok' &&
                      typeof quotePreview.price === 'number' ? (
                      <p className="text-[11px] text-[#7ab093]/90 leading-relaxed tabular-nums">
                        Automatischer Spot-Abruf aktiv — du musst keinen Kurs manuell eingeben. Letzter Spot-Kurs:{' '}
                        <strong className="text-[#efe7dd]">
                          {formatQuotePriceDe(quotePreview.price)} €
                        </strong>{' '}
                        {isMetalOz
                          ? `je Feinunze (31,1 g${
                              typeof quotePreview.priceEurPerGram === 'number'
                                ? ` · ca. ${formatQuotePriceDe(quotePreview.priceEurPerGram)} €/g`
                                : ''
                            })`
                          : 'je Coin'}{' '}
                        (Stand:{' '}
                        {formatBerlinTimeLabel(
                          quotePreview.timestamp ?? quotePreview.fetchedAt
                        )}{' '}
                        · Spot: gold-api.com · FX: frankfurter.dev). Nur bei Abweichungen auf „Manuell“ wechseln.
                      </p>
                    ) : quotePreview.status === 'empty' ? (
                      <p className="text-[11px] text-[#d8a47f]/90 leading-relaxed">
                        Aktuell kein Spot-Kurs erreichbar — du kannst bei Bedarf auf „Manuell“ wechseln oder ohne Kurs speichern.
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#efe7dd]/65 leading-snug">
                        Lade letzten verfügbaren Spot-Kurs (gold-api.com · FX: frankfurter.dev) …
                      </p>
                    )
                  ) : isNonSec ? (
                    <p className="text-[11px] text-[#efe7dd]/60 leading-relaxed">
                      Live-Spot-Abruf ist aktuell für BTC, ETH, Gold und Silber aktiv (Gold-ETCs/Krypto-ETPs mit ISIN laufen ebenfalls automatisch). Für weitere Coins/Metalle gilt der manuelle Modus.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block">
                            <span className="block text-[10.5px] font-medium text-[#efe7dd]/65 mb-1">
                              ISIN (optional, 12-stellig)
                            </span>
                            <input
                              type="text"
                              maxLength={14}
                              aria-label="ISIN (optional)"
                              value={isinStr}
                              onChange={(e) =>
                                handleIsinInputChange(
                                  e.target.value,
                                  isManualMode
                                )
                              }
                              placeholder="z. B. DE0007164600"
                              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm uppercase tracking-wide tabular-nums text-[#efe7dd] placeholder:normal-case placeholder:tracking-normal placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]"
                            />
                          </label>
                        </div>

                        <div>
                          <span className="block text-[10.5px] font-medium text-[#efe7dd]/65 mb-1">
                            Börse (EUR-Kursplatz)
                          </span>
                          <QuietSelect
                            ariaLabel="Börse"
                            sheetTitle="Börse auswählen"
                            value={exchangeMic}
                            onChange={(val) => {
                              const nextMic = normalizeExchangeMic(val);
                              setExchangeMic(nextMic);
                              if (quoteSource === 'auto') {
                                userTypedPriceRef.current = false;
                                setCurrentPriceStr('');
                                skipNextDebounceRef.current = true;
                              }
                            }}
                            options={EXCHANGE_OPTIONS.map((opt) => ({
                              value: opt.mic,
                              label: opt.label,
                            }))}
                            triggerClassName="bg-[#0b0b0b]"
                          />
                        </div>
                      </div>

                      {isinMessage ? (
                        <p className={`text-[11px] leading-snug ${STATUS_CAUTION.text}`}>
                          {isinMessage}
                        </p>
                      ) : !hasValidIsinVal ? (
                        <p className="text-[11px] text-[#efe7dd]/55 leading-snug">
                          Automatischer Abruf gilt für Wertpapiere mit Börsen-ISIN in EUR (Gold-ETCs/Krypto-ETPs mit ISIN laufen automatisch).
                        </p>
                      ) : quoteSource === 'manual' ? (
                        <p className="text-[11px] text-[#e0937a]/85 leading-snug">
                          Manueller Kurs aktiv — automatische Aktualisierung ist für diese Position pausiert.
                        </p>
                      ) : quotePreview.status === 'loading' ? (
                        <div className="space-y-1.5">
                          <div
                            aria-hidden="true"
                            className="yc-skeleton h-2.5 w-44 rounded-full"
                          />
                          <p className="text-[11px] text-[#efe7dd]/65 leading-snug">
                            Lade letzten verfügbaren Kurs von Sparcero …
                          </p>
                        </div>
                      ) : quotePreview.status === 'ok' &&
                        typeof quotePreview.price === 'number' ? (
                        <p className="text-[11px] text-[#7ab093]/90 leading-relaxed tabular-nums">
                          Automatischer Kursabruf aktiv — du musst keinen Kurs manuell eingeben. Letzter Kurs von Sparcero:{' '}
                          <strong className="text-[#efe7dd]">
                            {formatQuotePriceDe(quotePreview.price)} €
                          </strong>{' '}
                          (Stand:{' '}
                          {formatBerlinTimeLabel(
                            quotePreview.timestamp ?? quotePreview.fetchedAt
                          )}{' '}
                          · ca. 15 Min. verzögert · Data by Sparcero). Nur bei Abweichungen auf „Manuell“ wechseln.
                        </p>
                      ) : quotePreview.status === 'empty' ? (
                        <p className="text-[11px] text-[#d8a47f]/90 leading-relaxed">
                          Kein aktueller EUR-Kurs bei Sparcero gefunden (z. B. kein Handel in den letzten 4 Tagen) — du kannst bei Bedarf auf „Manuell“ wechseln.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          <div
                            aria-hidden="true"
                            className="yc-skeleton h-2.5 w-44 rounded-full"
                          />
                          <p className="text-[11px] text-[#efe7dd]/65 leading-snug">
                            Lade letzten verfügbaren Kurs von Sparcero …
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Mobile Live-Wert-Zeile direkt unter den 2 Pflichtfeldern */}
            <div className="md:hidden flex items-center justify-between gap-2 rounded-xl border border-[#e0937a]/25 bg-[#14110f] px-3 py-2.5 text-xs tabular-nums">
              <span className="text-[#efe7dd]/70">Positionswert</span>
              <strong className="text-[14px] text-[#f4ede3]">
                ca. {formatEuroDe(previewMetrics.marketValueEuro)}
              </strong>
            </div>

            {/* Mobile Aufklapp-Schalter für alles Optionale */}
            <button
              type="button"
              aria-expanded={mobileExtraOpen}
              onClick={() => setMobileExtraOpen((prev) => !prev)}
              className="md:hidden flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#14110f] px-3 text-left text-[11.5px] font-medium text-[#e0937a] cursor-pointer"
            >
              <span className="truncate">
                Erweiterte Daten (Buy-in, Depot, Datum, TER, Div.)
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                  mobileExtraOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Mobile optionale Buy-in Felder (wenn erweitert offen) */}
            {mobileExtraOpen && (
              <div className="md:hidden space-y-2.5 border-t border-white/[0.08] pt-3">
                {inputMode === 'units' ? (
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium text-[#efe7dd]/75">
                        Ø-Kaufkurs (Buy-in)
                      </span>
                      <div className="inline-flex rounded-md border border-white/[0.12] bg-[#0b0b0b] text-[10px] font-bold">
                        {(['EUR', 'USD'] as const).map((cur) => {
                          const activeBuyCur = autoUseCurrentAsBuyIn
                            ? priceCurrency
                            : buyCurrency;
                          return (
                            <button
                              key={cur}
                              type="button"
                              onClick={() => {
                                if (autoUseCurrentAsBuyIn && cur !== priceCurrency) {
                                  setAutoUseCurrentAsBuyIn(false);
                                  setAvgBuyPriceStr(currentPriceStr);
                                }
                                setBuyCurrency(cur);
                              }}
                              className={`px-1.5 py-0.5 rounded transition cursor-pointer ${
                                activeBuyCur === cur
                                  ? 'bg-[#e0937a]/25 text-[#e0937a]'
                                  : 'text-[#efe7dd]/55 hover:text-[#efe7dd]'
                              }`}
                            >
                              {cur}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="Ø-Kaufkurs (Buy-in, Mobil)"
                      value={autoUseCurrentAsBuyIn ? currentPriceStr : avgBuyPriceStr}
                      onChange={(e) => {
                        setAutoUseCurrentAsBuyIn(false);
                        setAvgBuyPriceStr(e.target.value);
                      }}
                      placeholder={
                        autoUseCurrentAsBuyIn ? 'Aus aktuellem Kurs' : 'z. B. 55,00'
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </div>
                ) : (
                  <div>
                    <span className="block text-[11px] font-medium text-[#efe7dd]/75">
                      Einstandswert / Buy-in (€)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="Einstandswert gesamt in Euro (Mobil)"
                      value={autoUseCurrentAsBuyIn ? lumpSumValueStr : lumpSumCostStr}
                      onChange={(e) => {
                        setAutoUseCurrentAsBuyIn(false);
                        setLumpSumCostStr(e.target.value);
                      }}
                      placeholder={
                        autoUseCurrentAsBuyIn ? 'Aus Wert übernommen' : 'z. B. 5.500'
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Optionale Felder Desktop immer offen, Mobil nur wenn mobileExtraOpen */}
            <div className={mobileExtraOpen ? 'space-y-3' : 'hidden md:block md:space-y-3'}>

            {/* 2) Depot & Anlagegruppe (mit QuietSelect!) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <span className="block text-[11px] font-medium text-[#efe7dd]/75 mb-1">
                  Depot / Konto
                </span>
                <QuietSelect
                  ariaLabel="Depot / Konto"
                  sheetTitle="Depot auswählen"
                  value={accountId}
                  onChange={(val) => setAccountId(val)}
                  options={accounts.map((acc) => ({
                    value: acc.id,
                    label: acc.name,
                  }))}
                  triggerClassName="bg-[#0b0b0b]"
                />
              </div>

              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75 mb-1">
                  <span>Anlagegruppe (für Fundament-Sync)</span>
                  <InfoTooltip
                    title="Anlagegruppe (für Fundament-Sync)"
                    text="Ordnet die Position der passenden Vermögensklasse (ETFs, Einzelaktien, Krypto, Edelmetalle oder Geldmarkt-Reserve) zu — wird bei Katalog-Titeln automatisch vorbelegt."
                  />
                </span>
                <QuietSelect
                  ariaLabel="Anlagegruppe (für Fundament-Sync)"
                  sheetTitle="Anlagegruppe"
                  value={wealthGroup}
                  onChange={(val) => {
                    const nextGrp = val as WealthGroupTarget;
                    setWealthGroup(nextGrp);
                    if (!selectedAsset) {
                      setDistPolicyVal(nextGrp === 'etfs' ? 'acc' : 'none');
                    }
                  }}
                  options={[
                    { value: 'etfs', label: WEALTH_GROUP_LABELS.etfs },
                    { value: 'einzelaktien', label: WEALTH_GROUP_LABELS.einzelaktien },
                    { value: 'krypto', label: WEALTH_GROUP_LABELS.krypto },
                    { value: 'edelmetalle', label: WEALTH_GROUP_LABELS.edelmetalle },
                    { value: 'reserve', label: WEALTH_GROUP_LABELS.reserve },
                  ]}
                  triggerClassName="bg-[#0b0b0b]"
                />
              </div>
            </div>

            {/* Gestylte Kupfer-Checkbox: Aktuellen Kurs als Buy-in übernehmen */}
            {(() => {
              const manualBuyVal =
                inputMode === 'units'
                  ? parseFlexibleDecimal(avgBuyPriceStr)
                  : parseFlexibleDecimal(lumpSumCostStr);
              const isMissingBuyIn =
                !autoUseCurrentAsBuyIn &&
                !(typeof manualBuyVal === 'number' && manualBuyVal > 0);
              return (
                <div className="space-y-2">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={autoUseCurrentAsBuyIn}
                    onClick={() => {
                      if (autoUseCurrentAsBuyIn) {
                        setAutoUseCurrentAsBuyIn(false);
                        setAvgBuyPriceStr('');
                        setLumpSumCostStr('');
                      } else {
                        setAutoUseCurrentAsBuyIn(true);
                        setAvgBuyPriceStr('');
                        setLumpSumCostStr('');
                        setBuyCurrency(priceCurrency);
                      }
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-white/10 bg-[#100f0e] px-3.5 py-2 text-left text-xs text-[#efe7dd]/90 hover:border-[#e0937a]/45 transition cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        autoUseCurrentAsBuyIn
                          ? 'border-[#e0937a] bg-[#e0937a] text-[#141414]'
                          : 'border-white/25 bg-[#0b0b0b] text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                    </span>
                    <span className="leading-snug">
                      <strong>
                        Aktuellen Kurs als Buy-in übernehmen (ab heute tracken)
                      </strong>
                    </span>
                  </button>

                  {isMissingBuyIn && (
                    <p
                      className={`rounded-xl border px-3.5 py-2 text-[11px] leading-relaxed ${STATUS_HINT.box}`}
                    >
                      Ohne Buy-in bleiben Einstand, P/L und Gesamtrendite leer
                      (–).
                    </p>
                  )}
                </div>
              );
            })()}

            {inputMode === 'units' &&
              (priceCurrency === 'USD' || buyCurrency === 'USD') && (
                <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                  USD-Beträge werden live mit dem hinterlegten Kurs{' '}
                  <strong>
                    1 $ ={' '}
                    {new Intl.NumberFormat('de-DE', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 4,
                    }).format(fxUsdToEur)}{' '}
                    €
                  </strong>{' '}
                  in Euro umgerechnet.
                </p>
              )}

            {/* Optionales erstes Kaufdatum für IZF p. a. (XIRR) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-white/[0.07] pt-3">
              <div>
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                  <span>Erstes Kaufdatum (opt., für IZF p. a.)</span>
                  <InfoTooltip
                    title="Erstes Kaufdatum (für IZF p. a.)"
                    text="Optionales Kaufdatum für die annualisierte Renditeberechnung (IZF / XIRR-Näherung auf Einmalkauf-Basis). Wird erst berechnet, wenn ein Einstandswert vorliegt und das Kaufdatum mindestens 30 Tage zurückliegt."
                  />
                </span>
                <input
                  type="date"
                  max={todayIsoMax}
                  aria-label="Erstes Kaufdatum (optional, für IZF p. a.)"
                  value={firstBuyDateStr}
                  onChange={(e) => setFirstBuyDateStr(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs sm:text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                />
              </div>
                <div className="hidden md:flex items-end">
                  <p className="text-[11px] text-[#efe7dd]/50 leading-relaxed pb-1">
                    Ohne Kaufdatum wird deine absolute Gesamtrendite (P/L) normal
                    berechnet; IZF p. a. bleibt ehrlich auf „–“.
                  </p>
                </div>
              </div>

              {/* Optional aufklappbare Abrechnungsdetails & Sparplan (Standard eingeklappt!) */}
              {(() => {
                const editTxs = editingPosition
                  ? existingTransactions.filter(
                      (t) => t.positionId === editingPosition.id
                    )
                  : [];
                const isMultiLocked =
                  editTxs.length > 1 ||
                  (editTxs.length === 1 &&
                    editTxs[0].type !== 'buy' &&
                    editTxs[0].type !== 'savings_plan');
                if (isMultiLocked) {
                  return (
                    <div className="border-t border-white/[0.07] pt-2.5 text-[11px] text-[#d8a47f] leading-relaxed">
                      Bestand &amp; Ø-Einstand ergeben sich aus deinen{' '}
                      <strong>{editTxs.length} Buchungen</strong> — Einzelbuchungen
                      pflegst du im Detail-Fenster unter „Buchungen &amp; Tranchen“.
                    </div>
                  );
                }
                const effBuyCur = autoUseCurrentAsBuyIn
                  ? priceCurrency
                  : buyCurrency;
                return (
                  <div className="border-t border-white/[0.07] pt-2.5">
                    <button
                      type="button"
                      onClick={() => setIsSettlementOpen((prev) => !prev)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 bg-transparent border-0 p-0 text-[11.5px] font-medium text-[#e0937a]/90 hover:text-[#efe7dd] transition cursor-pointer"
                    >
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          isSettlementOpen ? 'rotate-180' : ''
                        }`}
                      />
                      <span>Abrechnungsdetails &amp; Sparplan (optional)</span>
                    </button>
                    {isSettlementOpen && (
                      <div className="mt-2.5 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0e0c0b]/70 p-3 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <label className="block space-y-1">
                            <span className="text-[10.5px] text-[#efe7dd]/65">
                              Ordergebühr (€)
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="0,00"
                              value={feeEurStr}
                              onChange={(e) => setFeeEurStr(e.target.value)}
                              className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                            />
                          </label>
                          {effBuyCur !== 'EUR' && (
                            <label className="block space-y-1">
                              <span className="text-[10.5px] text-[#efe7dd]/65">
                                Hist. FX (1 {effBuyCur} = €)
                              </span>
                              <input
                                type="text"
                                inputMode="decimal"
                                placeholder={formatDecimalForInput(
                                  effBuyCur === 'USD' ? fxUsdToEur : 1,
                                  4
                                )}
                                value={histFxStr}
                                onChange={(e) => setHistFxStr(e.target.value)}
                                className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                              />
                            </label>
                          )}
                          <label className="block space-y-1">
                            <span className="text-[10.5px] text-[#efe7dd]/65">
                              EUR-Abrechnung (opt.)
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="automatisch"
                              value={grossEurOverrideStr}
                              onChange={(e) =>
                                setGrossEurOverrideStr(e.target.value)
                              }
                              className="min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                            />
                          </label>
                        </div>

                        {!editingPosition && (
                          <div className="border-t border-white/[0.06] pt-2.5 space-y-2">
                            <label className="inline-flex items-center gap-2 text-[11.5px] text-[#efe7dd]/80 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={enableSavingsPlan}
                                onChange={(e) =>
                                  setEnableSavingsPlan(e.target.checked)
                                }
                                className="h-4 w-4 accent-[#e0937a]"
                              />
                              <span>Sparplan-Vorlage für Nachkäufe anlegen</span>
                            </label>
                            {enableSavingsPlan && (
                              <div className="grid grid-cols-3 gap-2">
                                <label className="block space-y-1">
                                  <span className="text-[10px] text-[#efe7dd]/60">
                                    Rate (€)
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="z. B. 100"
                                    value={spAmountStr}
                                    onChange={(e) =>
                                      setSpAmountStr(e.target.value)
                                    }
                                    className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2 text-xs tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                                  />
                                </label>
                                <label className="block space-y-1">
                                  <span className="text-[10px] text-[#efe7dd]/60">
                                    Rhythmus
                                  </span>
                                  <select
                                    value={spCadence}
                                    onChange={(e) =>
                                      setSpCadence(
                                        e.target.value as
                                          | 'monthly'
                                          | 'biweekly'
                                          | 'quarterly'
                                      )
                                    }
                                    className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                                  >
                                    <option value="monthly">Monatlich</option>
                                    <option value="biweekly">14-tägig</option>
                                    <option value="quarterly">Quartal</option>
                                  </select>
                                </label>
                                <label className="block space-y-1">
                                  <span className="text-[10px] text-[#efe7dd]/60">
                                    Tag (1–28)
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={spDayStr}
                                    onChange={(e) => setSpDayStr(e.target.value)}
                                    className="min-h-[36px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2 text-xs tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* 4) Live-Vorschau (Desktop 4 Mini-KPIs; Mobil kompakt in Schritt 2 schon direkt unter den 2 Feldern) */}
          <div className={`${mobileExtraOpen ? 'grid' : 'hidden md:grid'} grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums`}>
            <div className={`${SURFACE_RULE} p-3 flex flex-col justify-between`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 whitespace-nowrap">
                <span>WERT</span>
                <InfoTooltip
                  title="Positionswert (EUR)"
                  text="Aktueller Marktwert dieser Position in Euro (Stück × aktueller Kurs, ggf. in EUR umgerechnet)."
                />
              </span>
              <strong className="mt-1.5 block truncate text-sm text-[#efe7dd] whitespace-nowrap">
                {formatEuroDe(previewMetrics.marketValueEuro)}
              </strong>
            </div>
            <div className={`${SURFACE_RULE} p-3 flex flex-col justify-between`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 whitespace-nowrap">
                <span>EINSTAND</span>
                <InfoTooltip
                  title="Einstand (Investiertes Kapital)"
                  text="Dein ursprünglich investierter Kaufbetrag in Euro auf Basis deines Ø-Kaufkurses."
                />
              </span>
              <strong className="mt-1.5 block truncate text-sm text-[#efe7dd] whitespace-nowrap">
                {previewMetrics.costBasisEuro !== null
                  ? formatEuroDe(previewMetrics.costBasisEuro)
                  : '–'}
              </strong>
            </div>
            <div className={`${SURFACE_RULE} p-3 flex flex-col justify-between`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 whitespace-nowrap">
                <span>P/L</span>
                <InfoTooltip
                  title="Buchgewinn / -verlust (P/L)"
                  text="Unrealisierter Kursgewinn oder -rückgang vor Steuern gegenüber deinem Einstandswert."
                />
              </span>
              <strong
                className={`mt-1.5 block truncate text-sm whitespace-nowrap ${
                  previewMetrics.hasKnownCostBasis &&
                  previewMetrics.unrealizedGainEuro !== null
                    ? previewMetrics.unrealizedGainEuro >= 0
                      ? STATUS_POSITIVE.text
                      : STATUS_CAUTION.text
                    : 'text-[#efe7dd]/60'
                }`}
              >
                {previewMetrics.hasKnownCostBasis &&
                previewMetrics.unrealizedGainEuro !== null &&
                previewMetrics.unrealizedGainPct !== null
                  ? `${formatSignedEuroDe(
                      previewMetrics.unrealizedGainEuro
                    )} (${formatSignedPctDe(previewMetrics.unrealizedGainPct)})`
                  : '–'}
              </strong>
            </div>
            <div className={`${SURFACE_RULE} p-3 flex flex-col justify-between`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 whitespace-nowrap">
                <span>DIV. / JAHR</span>
                <InfoTooltip
                  title="Erwartete Jahres-Ausschüttung"
                  text="Geschätzte Brutto-Ausschüttung pro Jahr auf Basis des aktuellen Positionswerts und der hinterlegten Ausschüttungsrendite (unverbindlicher Richtwert)."
                />
              </span>
              <strong className="mt-1.5 block truncate text-sm text-[#e0937a] whitespace-nowrap">
                {previewMetrics.expectedAnnualDividendEuro > 0
                  ? `ca. ${formatEuroDe(
                      previewMetrics.expectedAnnualDividendEuro
                    )}/J.`
                  : '0 €'}
              </strong>
            </div>
          </div>

          {/* Ruhige 1-Zeilen-Info-Box für die automatische doppelzählungsfreie Synchronisation */}
          {isGroupSyncable && (
            <div
              className={`${SURFACE_RULE} flex items-center gap-2.5 px-3.5 py-2.5 text-xs text-[#efe7dd]/80`}
            >
              <Check className="h-4 w-4 shrink-0 text-[#7ab093]" />
              <span className="leading-relaxed">
                Wird automatisch doppelzählungsfrei mit „Kapitalverteilung“
                synchronisiert (jederzeit pausierbar oder rückgängig machbar).
              </span>
            </div>
          )}

          {/* 5) Sichtbar vorbelegte Katalog-Stammdaten & Überschreibungen */}
          <div className={`${mobileExtraOpen ? 'block' : 'hidden md:block'} rounded-xl border border-white/10 bg-[#100e0e]`}>
            <button
              type="button"
              onClick={() => setIsAdvancedOpen((prev) => !prev)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold text-[#efe7dd]/85 hover:text-[#efe7dd] cursor-pointer"
            >
              <span>
                Erweitert (TER, TD, Dividende &amp; Modell-Rendite — aus Katalog
                vorbelegt)
              </span>
              {isAdvancedOpen ? (
                <ChevronDown className="h-4 w-4 text-[#e0937a]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#efe7dd]/55" />
              )}
            </button>

            {isAdvancedOpen && (
              <div className="border-t border-white/10 p-4 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                        <span>TER (% p. a.)</span>
                        <InfoTooltip
                          title="TER (Gesamtkostenquote)"
                          text="Die jährlichen laufenden Fondskosten eines ETFs in Prozent pro Jahr (z. B. 0,07 % bis 0,20 % bei günstigen Kern-ETFs; 0 % bei Einzelaktien)."
                        />
                      </span>
                      {terMatchesCatalog && <CatalogBadge />}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="TER (% p. a.)"
                      value={overrideTerStr}
                      onChange={(e) => setOverrideTerStr(e.target.value)}
                      placeholder="0,00"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                        <span>TD (% p. a., opt.)</span>
                        <InfoTooltip
                          title="TD (Tracking Difference)"
                          text="Die tatsächliche historische Abweichung des ETFs vom Vergleichsindex pro Jahr. Ein negativer Wert (z. B. −0,21 %) bedeutet, dass der ETF nach Kosten sogar leicht besser als der Index abschnitt."
                        />
                      </span>
                      {tdMatchesCatalog && <CatalogBadge />}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="TD (% p. a.)"
                      value={overrideTdStr}
                      onChange={(e) => setOverrideTdStr(e.target.value)}
                      placeholder="opt. (z. B. −0,05)"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                        <span>Acc / Dist</span>
                        <InfoTooltip
                          title="Ertragsverwendung (Acc / Dist)"
                          text="Thesaurierend (Acc) legt Dividenden automatisch im Fonds wieder an; Ausschüttend (Dist) überweist Erträge regelmäßig auf dein Verrechnungskonto."
                        />
                      </span>
                      {distMatchesCatalog && <CatalogBadge />}
                    </div>
                    <div className="mt-1">
                      <QuietSelect
                        ariaLabel="Acc / Dist"
                        sheetTitle="Ertragsverwendung"
                        value={distPolicyVal}
                        onChange={(val) => setDistPolicyVal(val as DistPolicy)}
                        options={[
                          { value: 'acc', label: 'Thesaurierend (Acc)' },
                          { value: 'dist', label: 'Ausschüttend (Dist)' },
                          { value: 'none', label: 'Keine Ausschüttung' },
                        ]}
                        triggerClassName="bg-[#0b0b0b]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                        <span>Dividendenrendite ca. (% p. a.)</span>
                        <InfoTooltip
                          title="Dividendenrendite ca. (% p. a.)"
                          text="Ungefährer Orientierungswert der jährlichen Ausschüttungsquote im Verhältnis zum Kurs. Katalogwerte sind unverbindliche ca.-Richtwerte (editierbar, kein Live-Kurs)."
                        />
                      </span>
                      {!isAccPolicyActive && divYieldMatchesCatalog && (
                        <CatalogBadge label="ca.-Richtwert" />
                      )}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="Dividendenrendite ca. (% p. a.)"
                      value={isAccPolicyActive ? '' : overrideDivYieldStr}
                      disabled={isAccPolicyActive}
                      title={
                        isAccPolicyActive
                          ? 'Inaktiv bei Thesaurierend (Acc) – Erträge werden im Fonds wiederangelegt (wechsle auf Ausschüttend für Bar-Dividenden)'
                          : undefined
                      }
                      onChange={(e) => setOverrideDivYieldStr(e.target.value)}
                      placeholder={
                        isAccPolicyActive
                          ? '0,00 (thesaurierend — kein Cashflow)'
                          : 'Nicht im Katalog — frei eintragen'
                      }
                      className={`mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a] ${
                        isAccPolicyActive ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    />
                    {!isAccPolicyActive && divYieldMatchesCatalog && (
                      <span className="mt-1 block text-[10.5px] text-[#efe7dd]/55">
                        {selectedAsset?.note
                          ? selectedAsset.note
                          : 'ca.-Richtwert (editierbar, kein Live-Kurs).'}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#efe7dd]/75">
                        <span>Modell-Rendite p. a. (%)</span>
                        <InfoTooltip
                          title="Konservative Modell-Rendite p. a."
                          text="Vorsichtige Langfrist-Annahme für deine Zukunftsprojektionen (z. B. 7,0 % für breite ETFs). Historische 10-Jahres-Rallyes werden bewusst nicht fortgeschrieben."
                        />
                      </span>
                      {returnMatchesCatalog && <CatalogBadge />}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label="Modell-Rendite p. a. (%)"
                      value={overrideReturnStr}
                      onChange={(e) => setOverrideReturnStr(e.target.value)}
                      placeholder="7,0"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                    {Number.isFinite(
                      Number(overrideReturnStr.replace(',', '.'))
                    ) &&
                      Number(overrideReturnStr.replace(',', '.')) > 15 && (
                        <p className="mt-1 rounded-lg border border-[#d8a47f]/35 bg-[#d8a47f]/10 px-2 py-1 text-[10.5px] text-[#d8a47f]">
                          Sehr optimistische Annahme — langfristige breite Aktienmärkte lagen historisch meist deutlich darunter.
                        </p>
                      )}
                    <span className="mt-1 block text-[10.5px] text-[#efe7dd]/55">
                      Standard konservativ (z. B. 7,0 % für ETFs) — keine historische
                      10J-Rendite.
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                      <span>Ausschüttungsmonate</span>
                      <InfoTooltip
                        title="Typische Ausschüttungsmonate"
                        text="Die Kalendermonate, in denen der ETF oder das Unternehmen üblicherweise Dividenden auszahlt (z. B. Mär/Jun/Sep/Dez bei Quartalszahlern oder Mai nach deutschen Hauptversammlungen)."
                      />
                    </span>
                    {!isAccPolicyActive && monthsMatchCatalog && <CatalogBadge />}
                  </div>
                  <div
                    className={`grid grid-cols-6 sm:grid-cols-12 gap-1.5 transition-opacity ${
                      isAccPolicyActive ? 'opacity-45' : ''
                    }`}
                  >
                    {MONTH_SHORT_LABELS_DE.map((label, idx) => {
                      const monthNum = idx + 1;
                      const active =
                        !isAccPolicyActive && overrideDivMonths.includes(monthNum);
                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={isAccPolicyActive}
                          title={
                            isAccPolicyActive
                              ? 'Inaktiv bei Thesaurierend (Acc) – wechsle auf Ausschüttend (Dist), um Zahlungsmonate zu wählen'
                              : undefined
                          }
                          aria-pressed={active}
                          onClick={() => {
                            if (!isAccPolicyActive) toggleOverrideMonth(monthNum);
                          }}
                          className={`min-h-[40px] rounded-lg border text-[11px] font-semibold transition ${
                            isAccPolicyActive
                              ? 'cursor-not-allowed border-white/10 bg-[#0b0b0b] text-[#efe7dd]/45'
                              : active
                                ? 'cursor-pointer border-[#e0937a] bg-[#e0937a]/[0.22] text-[#e0937a] shadow-[0_0_12px_rgba(224,147,122,0.18)]'
                                : 'cursor-pointer border-white/10 bg-[#0b0b0b] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {isAccPolicyActive && (
                    <p className="mt-1.5 text-[10.5px] text-[#efe7dd]/55">
                      Thesaurierende ETFs schütten nicht bar aus (Vorabpauschale siehe Tab 11).
                    </p>
                  )}
                </div>

                <div>
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                    <span>Notiz (optional)</span>
                    <InfoTooltip
                      title="Eigene Notiz"
                      text="Freies Feld für deine persönliche Einordnung — etwa Sparplan-Rhythmus, Investment-These oder Haltedauer."
                    />
                  </span>
                  <input
                    type="text"
                    aria-label="Notiz (optional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="z. B. Monatlicher Sparplan am 2. Börsentag"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm text-[#efe7dd] outline-none focus:border-[#e0937a]"
                  />
                </div>
              </div>
            )}
          </div>

          {validationError && (
            <p
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${STATUS_CAUTION.box}`}
            >
              {validationError}
            </p>
          )}
          </div>
        </div>

        {/* Fußzeile (auf Mobil < md: in Schritt 1 ruhig Abbrechen/Manuell, in Schritt 2 angepinnt Speichern!) */}
        <div className="space-y-1.5 border-t border-white/10 bg-[#151312] px-5 py-3 sm:px-6 pb-[calc(0.875rem+env(safe-area-inset-bottom))] md:pb-3">
          {!editingPosition && (
            <p className="text-[10.5px] text-[#efe7dd]/48 leading-snug">
              Kein automatisches Kassenbuch: Ein Kauf zieht kein Tagesgeld in 01&nbsp;Fundament ab.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (mobileStep === 2 && !editingPosition && window.innerWidth < 768) {
                setMobileStep(1);
                setValidationError('');
                return;
              }
              onClose();
            }}
            className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#0e0d0d] px-4 text-xs font-semibold text-[#efe7dd]/80 hover:text-[#efe7dd] transition cursor-pointer"
          >
            <span className="md:hidden">{mobileStep === 2 && !editingPosition ? '← Zurück' : 'Abbrechen'}</span>
            <span className="hidden md:inline">Abbrechen</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!editingPosition && (
              <button
                type="button"
                onClick={() => handleCommit(true)}
                className="hidden md:inline-flex min-h-[44px] items-center rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.22] transition cursor-pointer"
              >
                Speichern &amp; weitere hinzufügen
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (mobileStep === 1 && !editingPosition && window.innerWidth < 768) {
                  if (selectedAsset || isManualMode) {
                    setMobileStep(2);
                  } else {
                    setValidationError('Bitte tippe zuerst auf einen Titel in der Liste.');
                  }
                  return;
                }
                handleCommit(false);
              }}
              className={`${mobileStep === 1 ? 'hidden md:inline-flex' : 'inline-flex'} min-h-[44px] items-center gap-1.5 rounded-xl bg-[#e0937a] px-5 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer`}
            >
              <Check className="h-4 w-4" />
              <span>Speichern</span>
            </button>
          </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
