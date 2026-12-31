import { migrateWealthItem } from '../WealthAllocationCard';
import { getLocalTodayIso } from '../dateUtils';
import type { WealthItem } from '../WealthAllocationCard';
import { getCatalogAssetById } from './catalog';
import {
  deriveTradeEventsFromTransactions,
  migratePositionsToLedger,
  syncPositionFieldsFromLedger,
} from './portfolioLedger';
import { calcPositionMetrics } from './portfolioMath';
import type {
  DistPolicy,
  DonutSyncMode,
  PortfolioAccount,
  PortfolioAutoSnapshot,
  PortfolioCurrency,
  PortfolioPosition,
  PortfolioSavingsPlanTemplate,
  PortfolioSnapshotPositionEntry,
  PortfolioState,
  PortfolioTradeEvent,
  PortfolioTransaction,
  PortfolioTransactionOrigin,
  PortfolioTransactionType,
  PortfolioTransferredLotSnapshot,
  PriceSource,
  WealthGroupTarget,
} from './types';

export const PORTFOLIO_STORAGE_WARNING_BYTES = 3_800_000; // ~3,8 MB (5 MB Quota)

export function estimateStorageBytes(rawJson: string): number {
  return rawJson.length * 2;
}

export function isPortfolioStorageNearLimit(
  state: PortfolioState
): { nearLimit: boolean; bytes: number; txCount: number } {
  let bytes = 0;
  try {
    bytes = estimateStorageBytes(JSON.stringify(state));
  } catch {
    bytes = 0;
  }
  return {
    nearLimit: bytes >= PORTFOLIO_STORAGE_WARNING_BYTES,
    bytes,
    txCount: state.transactions?.length ?? 0,
  };
}

function getPositionsCompositionSignature(
  positions: Record<string, PortfolioSnapshotPositionEntry> | undefined
): string {
  if (!positions) return '';
  return Object.keys(positions)
    .sort()
    .map((pid) => {
      const e = positions[pid];
      return `${pid}:${Math.round(e.quantity * 1_000_000)}:${Math.round(e.priceEur * 10000)}`;
    })
    .join('|');
}

export function buildSnapshotPositionsMap(
  state: Pick<PortfolioState, 'positions' | 'fxUsdToEur' | 'transactions'>
): Record<string, PortfolioSnapshotPositionEntry> {
  const map: Record<string, PortfolioSnapshotPositionEntry> = {};
  for (const pos of state.positions) {
    if (pos.isClosed) continue;
    const asset = getCatalogAssetById(pos.catalogId);
    const metrics = calcPositionMetrics(
      pos,
      asset,
      state.fxUsdToEur,
      state.transactions
    );
    if (!Number.isFinite(metrics.marketValueEuro) || metrics.marketValueEuro < 0) {
      continue;
    }
    if (pos.inputMode === 'units') {
      const units =
        typeof pos.units === 'number' &&
        Number.isFinite(pos.units) &&
        pos.units > 0
          ? pos.units
          : 0;
      if (units > 0 && metrics.marketValueEuro > 0) {
        const unitPriceEur = metrics.marketValueEuro / units;
        if (Number.isFinite(unitPriceEur) && unitPriceEur > 0) {
          map[pos.id] = {
            priceEur: Math.round(unitPriceEur * 10000) / 10000,
            quantity: Math.round(units * 1_000_000) / 1_000_000,
          };
        }
      }
    } else if (metrics.marketValueEuro > 0) {
      map[pos.id] = {
        priceEur: Math.round(metrics.marketValueEuro * 100) / 100,
        quantity: 1,
      };
    }
  }
  return map;
}

export function getBerlinDateIso(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Verdichtet vergangene Tage auf 1 Tagesendstand pro Kalendertag (Europe/Berlin)
 * und hält für heute bis zu 24 Intraday-Punkte (verhindert Aufblähen von localStorage).
 * Gibt `null` zurück, wenn keine Speicherung nötig ist.
 */
export function upsertAutoSnapshot(
  existing: readonly PortfolioAutoSnapshot[] | undefined,
  nextSnap: PortfolioAutoSnapshot,
  todayBerlinIso: string = getBerlinDateIso()
): PortfolioAutoSnapshot[] | null {
  if (
    !Number.isFinite(nextSnap.totalValueEuro) ||
    nextSnap.totalValueEuro < 0 ||
    !Number.isFinite(nextSnap.totalCostBasisEuro) ||
    nextSnap.totalCostBasisEuro < 0
  ) {
    return null;
  }

  const roundedVal = Math.round(nextSnap.totalValueEuro * 100) / 100;
  const roundedCost = Math.round(nextSnap.totalCostBasisEuro * 100) / 100;
  const cleanNext: PortfolioAutoSnapshot = {
    ts: nextSnap.ts,
    date: nextSnap.date,
    totalValueEuro: roundedVal,
    totalCostBasisEuro: roundedCost,
    intraday: nextSnap.date === todayBerlinIso,
    ...(nextSnap.positions && Object.keys(nextSnap.positions).length > 0
      ? { positions: nextSnap.positions }
      : {}),
  };

  const list = Array.isArray(existing) ? [...existing] : [];
  const pastByDate = new Map<string, PortfolioAutoSnapshot>();
  const todayList: PortfolioAutoSnapshot[] = [];

  for (const s of list) {
    if (s.date < todayBerlinIso) {
      const prev = pastByDate.get(s.date);
      if (!prev || s.ts >= prev.ts) {
        pastByDate.set(s.date, { ...s, intraday: false });
      }
    } else if (s.date === todayBerlinIso) {
      todayList.push(s);
    }
  }

  const lastToday = todayList[todayList.length - 1];
  if (lastToday && cleanNext.date === todayBerlinIso) {
    const valDiff = Math.abs(cleanNext.totalValueEuro - lastToday.totalValueEuro);
    const costDiff = Math.abs(
      cleanNext.totalCostBasisEuro - lastToday.totalCostBasisEuro
    );
    const nextSig = getPositionsCompositionSignature(cleanNext.positions);
    const lastSig = getPositionsCompositionSignature(lastToday.positions);
    const compositionChanged =
      nextSig.length > 0 && lastSig.length > 0 && nextSig !== lastSig;

    // Skip redundant point only if neither value, cost nor position composition changed
    // (1.000 € Aktie A -> 1.000 € Aktie B wird nun sauber aufgezeichnet!)
    if (!compositionChanged && valDiff < 0.01 && costDiff < 0.01) {
      return null;
    }
  }

  if (cleanNext.date === todayBerlinIso) {
    todayList.push(cleanNext);
    todayList.sort((a, b) => a.ts.localeCompare(b.ts));
    if (todayList.length > 24) {
      // Keep first intraday anchor + most recent 23 points
      const first = todayList[0];
      todayList.splice(0, todayList.length - 23);
      todayList.unshift(first);
    }
  } else {
    const prev = pastByDate.get(cleanNext.date);
    if (!prev || cleanNext.ts >= prev.ts) {
      pastByDate.set(cleanNext.date, { ...cleanNext, intraday: false });
    }
  }

  const pastSorted = Array.from(pastByDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-376);

  return [...pastSorted, ...todayList];
}

export const DEFAULT_PORTFOLIO_ACCOUNTS: readonly PortfolioAccount[] = [
  { id: 'acc-main', name: 'Hauptdepot', color: '#e0937a' },
];

const LEGACY_EMPTY_DEFAULT_ACCOUNTS: Record<string, string> = {
  'acc-ing': 'ING',
  'acc-tr': 'Trade Republic',
  'acc-crypto': 'Krypto-Wallet',
};

export const DEFAULT_PORTFOLIO_STATE: PortfolioState = {
  accounts: DEFAULT_PORTFOLIO_ACCOUNTS.map((acc) => ({ ...acc })),
  positions: [],
  syncGroups: {
    etfs: false,
    einzelaktien: false,
    krypto: false,
    edelmetalle: false,
  },
  donutSyncMode: 'auto',
  fxUsdToEur: 0.92,
  fxLastUpdatedAt: null,
  fxSource: 'default',
  preSyncBackupWealthItems: null,
  ipsMaxSingleStockPct: 10,
  ipsMaxUsPct: 75,
};

export function createFreshPortfolioState(): PortfolioState {
  return {
    accounts: DEFAULT_PORTFOLIO_ACCOUNTS.map((acc) => ({ ...acc })),
    positions: [],
    syncGroups: {
      etfs: false,
      einzelaktien: false,
      krypto: false,
      edelmetalle: false,
    },
    donutSyncMode: 'auto',
    fxUsdToEur: 0.92,
    fxLastUpdatedAt: null,
    fxSource: 'default',
    preSyncBackupWealthItems: null,
    ipsMaxSingleStockPct: 10,
    ipsMaxUsPct: 75,
  };
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function isPortfolioCurrency(val: unknown): val is PortfolioCurrency {
  return val === 'EUR' || val === 'USD' || val === 'CHF' || val === 'GBP';
}

function isTransactionType(val: unknown): val is PortfolioTransactionType {
  return (
    val === 'buy' ||
    val === 'savings_plan' ||
    val === 'sell' ||
    val === 'dividend' ||
    val === 'split' ||
    val === 'transfer_in' ||
    val === 'transfer_out'
  );
}

function isTransactionOrigin(val: unknown): val is PortfolioTransactionOrigin {
  return val === 'manual' || val === 'migrated' || val === 'savings_plan';
}

function sanitizePortfolioCurrency(val: unknown): PortfolioCurrency {
  return isPortfolioCurrency(val) ? val : 'EUR';
}

function sanitizeTransaction(
  raw: unknown,
  fallbackFxUsdToEur: number
): PortfolioTransaction | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const positionId = typeof obj.positionId === 'string' ? obj.positionId.trim() : '';
  const accountId = typeof obj.accountId === 'string' ? obj.accountId.trim() : '';
  const type = isTransactionType(obj.type) ? obj.type : null;
  const date = typeof obj.date === 'string' && ISO_DATE_RE.test(obj.date) ? obj.date : null;
  if (!id || !positionId || !type || !date) return null;

  const quantity =
    typeof obj.quantity === 'number' && Number.isFinite(obj.quantity) && obj.quantity >= 0
      ? Math.round(obj.quantity * 1_000_000) / 1_000_000
      : 0;
  const currency = sanitizePortfolioCurrency(obj.currency);
  const fxMissingOnImport =
    currency !== 'EUR' &&
    !(
      typeof obj.fxRateToEur === 'number' &&
      Number.isFinite(obj.fxRateToEur) &&
      obj.fxRateToEur > 0
    );
  const fxRateToEur =
    currency === 'EUR'
      ? 1
      : fxMissingOnImport
        ? fallbackFxUsdToEur
        : Math.round((obj.fxRateToEur as number) * 1_000_000) / 1_000_000;
  const priceOriginal =
    typeof obj.priceOriginal === 'number' &&
    Number.isFinite(obj.priceOriginal) &&
    obj.priceOriginal >= 0
      ? Math.round(obj.priceOriginal * 10000) / 10000
      : 0;
  const grossAmountEur =
    typeof obj.grossAmountEur === 'number' &&
    Number.isFinite(obj.grossAmountEur) &&
    obj.grossAmountEur >= 0
      ? Math.round(obj.grossAmountEur * 100) / 100
      : 0;
  const entryMarketValueEur =
    typeof obj.entryMarketValueEur === 'number' &&
    Number.isFinite(obj.entryMarketValueEur) &&
    obj.entryMarketValueEur > 0
      ? Math.round(obj.entryMarketValueEur * 100) / 100
      : undefined;
  const feeEur =
    typeof obj.feeEur === 'number' && Number.isFinite(obj.feeEur) && obj.feeEur >= 0
      ? Math.round(obj.feeEur * 100) / 100
      : 0;
  const taxEur =
    typeof obj.taxEur === 'number' && Number.isFinite(obj.taxEur) && obj.taxEur >= 0
      ? Math.round(obj.taxEur * 100) / 100
      : 0;
  const withholdingTaxEur =
    typeof obj.withholdingTaxEur === 'number' &&
    Number.isFinite(obj.withholdingTaxEur) &&
    obj.withholdingTaxEur >= 0
      ? Math.round(obj.withholdingTaxEur * 100) / 100
      : undefined;

  let transferredLots: PortfolioTransferredLotSnapshot[] | undefined;
  if (Array.isArray(obj.transferredLots)) {
    const cleanedLots: PortfolioTransferredLotSnapshot[] = [];
    for (const rawLot of obj.transferredLots) {
      if (!rawLot || typeof rawLot !== 'object') continue;
      const l = rawLot as Record<string, unknown>;
      const purchaseDate =
        typeof l.purchaseDate === 'string' && ISO_DATE_RE.test(l.purchaseDate)
          ? l.purchaseDate
          : null;
      const lQty =
        typeof l.quantity === 'number' && Number.isFinite(l.quantity) && l.quantity > 0
          ? Math.round(l.quantity * 1_000_000) / 1_000_000
          : null;
      if (!purchaseDate || !lQty) continue;
      cleanedLots.push({
        purchaseDate,
        seq: typeof l.seq === 'number' && Number.isFinite(l.seq) ? Math.round(l.seq) : 0,
        quantity: lQty,
        openGrossCostEur:
          typeof l.openGrossCostEur === 'number' && Number.isFinite(l.openGrossCostEur) && l.openGrossCostEur >= 0
            ? Math.round(l.openGrossCostEur * 100) / 100
            : 0,
        openBuyFeeEur:
          typeof l.openBuyFeeEur === 'number' && Number.isFinite(l.openBuyFeeEur) && l.openBuyFeeEur >= 0
            ? Math.round(l.openBuyFeeEur * 100) / 100
            : 0,
        unitPriceOriginalExFee:
          typeof l.unitPriceOriginalExFee === 'number' &&
          Number.isFinite(l.unitPriceOriginalExFee) &&
          l.unitPriceOriginalExFee >= 0
            ? l.unitPriceOriginalExFee
            : 0,
        currency: sanitizePortfolioCurrency(l.currency),
        fxRateAtBuy:
          typeof l.fxRateAtBuy === 'number' && Number.isFinite(l.fxRateAtBuy) && l.fxRateAtBuy > 0
            ? l.fxRateAtBuy
            : 1,
        ...(l.missingCostBasis ? { missingCostBasis: true } : {}),
        ...(l.migrated ? { migrated: true } : {}),
        ...(l.fxEstimatedOnMigration ? { fxEstimatedOnMigration: true } : {}),
      });
    }
    if (cleanedLots.length > 0) transferredLots = cleanedLots;
  }

  return {
    id,
    positionId,
    accountId: accountId || 'acc-main',
    type,
    date,
    seq: typeof obj.seq === 'number' && Number.isFinite(obj.seq) ? Math.round(obj.seq) : 0,
    ...(typeof obj.ts === 'string' && !Number.isNaN(Date.parse(obj.ts)) ? { ts: obj.ts } : {}),
    createdAt:
      typeof obj.createdAt === 'string' && !Number.isNaN(Date.parse(obj.createdAt))
        ? obj.createdAt
        : `${date}T12:00:00.000Z`,
    quantity,
    priceOriginal,
    currency,
    fxRateToEur,
    grossAmountEur,
    ...(entryMarketValueEur !== undefined ? { entryMarketValueEur } : {}),
    feeEur,
    taxEur,
    ...(withholdingTaxEur !== undefined && withholdingTaxEur > 0
      ? { withholdingTaxEur }
      : {}),
    ...(typeof obj.splitRatioNumerator === 'number' &&
    Number.isFinite(obj.splitRatioNumerator) &&
    obj.splitRatioNumerator > 0
      ? { splitRatioNumerator: obj.splitRatioNumerator }
      : {}),
    ...(typeof obj.splitRatioDenominator === 'number' &&
    Number.isFinite(obj.splitRatioDenominator) &&
    obj.splitRatioDenominator > 0
      ? { splitRatioDenominator: obj.splitRatioDenominator }
      : {}),
    ...(typeof obj.linkedTransactionId === 'string' && obj.linkedTransactionId.trim()
      ? { linkedTransactionId: obj.linkedTransactionId.trim() }
      : {}),
    ...(typeof obj.counterpartyAccountId === 'string' && obj.counterpartyAccountId.trim()
      ? { counterpartyAccountId: obj.counterpartyAccountId.trim() }
      : {}),
    ...(typeof obj.counterpartyPositionId === 'string' && obj.counterpartyPositionId.trim()
      ? { counterpartyPositionId: obj.counterpartyPositionId.trim() }
      : {}),
    ...(transferredLots ? { transferredLots } : {}),
    origin: isTransactionOrigin(obj.origin) ? obj.origin : 'manual',
    ...(obj.migrated ? { migrated: true } : {}),
    ...(obj.missingCostBasis ? { missingCostBasis: true } : {}),
    ...(obj.fxEstimatedOnMigration || fxMissingOnImport
      ? { fxEstimatedOnMigration: true }
      : {}),
    ...(sanitizeOptionalString(obj.note) ? { note: sanitizeOptionalString(obj.note) } : {}),
  };
}

function sanitizeSavingsPlan(raw: unknown): PortfolioSavingsPlanTemplate | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const positionId = typeof obj.positionId === 'string' ? obj.positionId.trim() : '';
  const accountId = typeof obj.accountId === 'string' ? obj.accountId.trim() : '';
  const amountEur =
    typeof obj.amountEur === 'number' && Number.isFinite(obj.amountEur) && obj.amountEur > 0
      ? Math.round(obj.amountEur * 100) / 100
      : null;
  const startDate =
    typeof obj.startDate === 'string' && ISO_DATE_RE.test(obj.startDate)
      ? obj.startDate
      : null;
  if (!id || !positionId || !amountEur || !startDate) return null;
  const cadence =
    obj.cadence === 'biweekly' || obj.cadence === 'quarterly'
      ? obj.cadence
      : 'monthly';
  return {
    id,
    positionId,
    accountId: accountId || 'acc-main',
    amountEur,
    feeEur:
      typeof obj.feeEur === 'number' && Number.isFinite(obj.feeEur) && obj.feeEur >= 0
        ? Math.round(obj.feeEur * 100) / 100
        : 0,
    cadence,
    executionDay:
      typeof obj.executionDay === 'number' && Number.isFinite(obj.executionDay)
        ? clamp(Math.round(obj.executionDay), 1, 28)
        : 1,
    startDate,
    ...(typeof obj.lastExecutedDate === 'string' && ISO_DATE_RE.test(obj.lastExecutedDate)
      ? { lastExecutedDate: obj.lastExecutedDate }
      : {}),
    active: obj.active !== false,
  };
}

function isWealthGroupTarget(val: unknown): val is WealthGroupTarget {
  return (
    val === 'etfs' ||
    val === 'einzelaktien' ||
    val === 'krypto' ||
    val === 'edelmetalle' ||
    val === 'reserve'
  );
}

function isDistPolicy(val: unknown): val is DistPolicy {
  return val === 'acc' || val === 'dist' || val === 'none';
}

function isPriceSource(val: unknown): val is PriceSource {
  return val === 'manual' || val === 'csv' || val === 'fx' || val === 'api';
}

function sanitizeOptionalFinite(
  val: unknown,
  min: number,
  max: number,
  decimals?: number
): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val)) return undefined;
  const clamped = clamp(val, min, max);
  if (decimals === undefined) return clamped;
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

function sanitizeOptionalString(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function sanitizeAccounts(rawAccounts: unknown): PortfolioAccount[] {
  if (!Array.isArray(rawAccounts)) {
    return DEFAULT_PORTFOLIO_ACCOUNTS.map((acc) => ({ ...acc }));
  }

  const cleaned: PortfolioAccount[] = [];
  const seenIds = new Set<string>();

  for (const item of rawAccounts) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!id || !name || seenIds.has(id)) continue;
    seenIds.add(id);
    const color =
      typeof obj.color === 'string' && HEX_COLOR_RE.test(obj.color)
        ? obj.color
        : '#e0937a';
    cleaned.push({ id, name, color });
  }

  return cleaned.length > 0
    ? cleaned
    : DEFAULT_PORTFOLIO_ACCOUNTS.map((acc) => ({ ...acc }));
}

function sanitizePosition(
  rawPos: unknown,
  validAccountIds: Set<string>,
  fallbackAccountId: string,
  todayIso: string
): PortfolioPosition | null {
  if (!rawPos || typeof rawPos !== 'object') return null;
  const obj = rawPos as Record<string, unknown>;

  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!id) return null;

  const rawAccountId =
    typeof obj.accountId === 'string' ? obj.accountId.trim() : '';
  const accountId = validAccountIds.has(rawAccountId)
    ? rawAccountId
    : fallbackAccountId;

  const catalogId = sanitizeOptionalString(obj.catalogId);
  const catalogAsset = getCatalogAssetById(catalogId);

  // Migration: falls XAU / XAG früher unter 'reserve' lagen, auf 'edelmetalle' heben
  let wealthGroup: WealthGroupTarget = isWealthGroupTarget(obj.wealthGroup)
    ? obj.wealthGroup
    : catalogAsset?.wealthGroup ?? 'etfs';
  if (catalogAsset?.kind === 'metal' && wealthGroup === 'reserve') {
    wealthGroup = 'edelmetalle';
  }

  const inputMode: 'units' | 'lumpSum' =
    obj.inputMode === 'lumpSum' ? 'lumpSum' : 'units';

  const buyCurrency: PortfolioCurrency = sanitizePortfolioCurrency(obj.buyCurrency);
  const priceCurrency: PortfolioCurrency = sanitizePortfolioCurrency(obj.priceCurrency);
  const previousPriceCurrency: PortfolioCurrency | undefined = isPortfolioCurrency(
    obj.previousPriceCurrency
  )
    ? obj.previousPriceCurrency
    : undefined;

  const overrideDividendMonths = Array.isArray(obj.overrideDividendMonths)
    ? Array.from(
        new Set(
          obj.overrideDividendMonths
            .filter((m): m is number => typeof m === 'number' && Number.isFinite(m))
            .map((m) => Math.round(m))
            .filter((m) => m >= 1 && m <= 12)
        )
      ).sort((a, b) => a - b)
    : undefined;

  const firstBuyDate =
    typeof obj.firstBuyDate === 'string' && ISO_DATE_RE.test(obj.firstBuyDate)
      ? obj.firstBuyDate
      : undefined;

  const previousUpdatedAt =
    typeof obj.previousUpdatedAt === 'string' &&
    ISO_DATE_RE.test(obj.previousUpdatedAt)
      ? obj.previousUpdatedAt
      : undefined;

  const lastUpdatedAt =
    typeof obj.lastUpdatedAt === 'string' && ISO_DATE_RE.test(obj.lastUpdatedAt)
      ? obj.lastUpdatedAt
      : todayIso;

  const priceSource: PriceSource = isPriceSource(obj.priceSource)
    ? obj.priceSource
    : 'manual';

  const rawIsin = sanitizeOptionalString(obj.isin);
  const isin =
    rawIsin && /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(rawIsin.toUpperCase())
      ? rawIsin.toUpperCase()
      : undefined;

  const rawMic = sanitizeOptionalString(obj.exchangeMic)?.toUpperCase();
  const exchangeMic =
    rawMic === 'XETA'
      ? 'XETR'
      : rawMic && /^[A-Z]{4}$/.test(rawMic)
        ? rawMic
        : undefined;

  const rawLastQuoteMic = sanitizeOptionalString(obj.lastQuoteMic)?.toUpperCase();
  const lastQuoteMic =
    rawLastQuoteMic === 'XETA'
      ? 'XETR'
      : rawLastQuoteMic && /^[A-Z]{4}$/.test(rawLastQuoteMic)
        ? rawLastQuoteMic
        : undefined;

  const quoteSource: 'auto' | 'manual' | undefined =
    obj.quoteSource === 'auto' || obj.quoteSource === 'manual'
      ? obj.quoteSource
      : undefined;

  const lastQuoteAt =
    typeof obj.lastQuoteAt === 'string' &&
    obj.lastQuoteAt.length >= 10 &&
    !Number.isNaN(Date.parse(obj.lastQuoteAt))
      ? obj.lastQuoteAt
      : undefined;

  const lastQuoteTradeAt = sanitizeOptionalFinite(
    obj.lastQuoteTradeAt,
    1_000_000_000,
    10_000_000_000
  );

  const prevClose =
    obj.prevClose === null
      ? null
      : sanitizeOptionalFinite(obj.prevClose, 0, 100_000_000, 6);

  const dayChangePct =
    obj.dayChangePct === null
      ? null
      : sanitizeOptionalFinite(obj.dayChangePct, -100, 1000, 4);

  const quoteUnit: 'currency' | 'percent' | undefined =
    obj.quoteUnit === 'currency' || obj.quoteUnit === 'percent'
      ? obj.quoteUnit
      : undefined;

  const quoteStatus: PortfolioPosition['quoteStatus'] =
    obj.quoteStatus === 'ok' ||
    obj.quoteStatus === 'missing' ||
    obj.quoteStatus === 'no_eur_price' ||
    obj.quoteStatus === 'percent_unit' ||
    obj.quoteStatus === 'error'
      ? obj.quoteStatus
      : undefined;

  const spotSymbol: PortfolioPosition['spotSymbol'] =
    obj.spotSymbol === 'BTC' ||
    obj.spotSymbol === 'ETH' ||
    obj.spotSymbol === 'XAU' ||
    obj.spotSymbol === 'XAG'
      ? obj.spotSymbol
      : undefined;

  const spotUnit: PortfolioPosition['spotUnit'] =
    obj.spotUnit === 'coin' ||
    obj.spotUnit === 'troy_oz' ||
    obj.spotUnit === 'gram'
      ? obj.spotUnit
      : undefined;

  const quoteOrigin: PortfolioPosition['quoteOrigin'] =
    obj.quoteOrigin === 'sparcero' || obj.quoteOrigin === 'gold-api'
      ? obj.quoteOrigin
      : undefined;

  return {
    id,
    accountId,
    catalogId,
    customName: sanitizeOptionalString(obj.customName),
    customTicker: sanitizeOptionalString(obj.customTicker),
    customIsin: sanitizeOptionalString(obj.customIsin),
    wealthGroup,
    inputMode,
    units: sanitizeOptionalFinite(obj.units, 0, 1_000_000_000, 6),
    avgBuyPrice: sanitizeOptionalFinite(obj.avgBuyPrice, 0, 100_000_000, 4),
    buyCurrency,
    currentPrice: sanitizeOptionalFinite(obj.currentPrice, 0, 100_000_000, 4),
    priceCurrency,
    lumpSumValueEuro: sanitizeOptionalFinite(obj.lumpSumValueEuro, 0, 1_000_000_000, 2),
    lumpSumCostEuro: sanitizeOptionalFinite(obj.lumpSumCostEuro, 0, 1_000_000_000, 2),
    previousPrice: sanitizeOptionalFinite(obj.previousPrice, 0, 100_000_000, 4),
    ...(previousPriceCurrency ? { previousPriceCurrency } : {}),
    ...(typeof obj.previousUnits === 'number' &&
    Number.isFinite(obj.previousUnits) &&
    obj.previousUnits >= 0
      ? { previousUnits: Math.round(obj.previousUnits * 1_000_000) / 1_000_000 }
      : {}),
    previousLumpSumValueEuro: sanitizeOptionalFinite(
      obj.previousLumpSumValueEuro,
      0,
      1_000_000_000,
      2
    ),
    previousUpdatedAt,
    ...(obj.isClosed ? { isClosed: true } : {}),
    firstBuyDate,
    overrideTerPct: sanitizeOptionalFinite(obj.overrideTerPct, 0, 10, 3),
    overrideTdPct: sanitizeOptionalFinite(obj.overrideTdPct, -5, 10, 3),
    overrideDistPolicy: isDistPolicy(obj.overrideDistPolicy)
      ? obj.overrideDistPolicy
      : undefined,
    overrideDividendYieldPct: sanitizeOptionalFinite(
      obj.overrideDividendYieldPct,
      0,
      30,
      2
    ),
    overrideDividendMonths:
      overrideDividendMonths && overrideDividendMonths.length > 0
        ? overrideDividendMonths
        : undefined,
    overrideExpectedReturnPct: sanitizeOptionalFinite(
      obj.overrideExpectedReturnPct,
      -5,
      25,
      2
    ),
    histReturnNote: sanitizeOptionalString(obj.histReturnNote),
    lastUpdatedAt,
    priceSource,
    ...(isin ? { isin } : {}),
    ...(exchangeMic ? { exchangeMic } : {}),
    ...(lastQuoteMic ? { lastQuoteMic } : {}),
    ...(quoteSource ? { quoteSource } : {}),
    ...(spotSymbol ? { spotSymbol } : {}),
    ...(spotUnit ? { spotUnit } : {}),
    ...(quoteOrigin ? { quoteOrigin } : {}),
    ...(lastQuoteAt ? { lastQuoteAt } : {}),
    ...(lastQuoteTradeAt !== undefined ? { lastQuoteTradeAt } : {}),
    ...(prevClose !== undefined ? { prevClose } : {}),
    ...(dayChangePct !== undefined ? { dayChangePct } : {}),
    ...(quoteUnit ? { quoteUnit } : {}),
    ...(quoteStatus ? { quoteStatus } : {}),
    note: sanitizeOptionalString(obj.note),
  };
}

export function sanitizePortfolioState(raw: unknown): PortfolioState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createFreshPortfolioState();
  }

  const obj = raw as Record<string, unknown>;
  const todayIso = getLocalTodayIso();

  const accounts = sanitizeAccounts(obj.accounts);
  const validAccountIds = new Set(accounts.map((a) => a.id));
  const fallbackAccountId = accounts[0]?.id ?? 'acc-main';

  const positions: PortfolioPosition[] = [];
  const seenPosIds = new Set<string>();
  if (Array.isArray(obj.positions)) {
    for (const item of obj.positions) {
      const cleaned = sanitizePosition(
        item,
        validAccountIds,
        fallbackAccountId,
        todayIso
      );
      if (cleaned && !seenPosIds.has(cleaned.id)) {
        seenPosIds.add(cleaned.id);
        positions.push(cleaned);
      }
    }
  }

  const rawSync =
    obj.syncGroups && typeof obj.syncGroups === 'object'
      ? (obj.syncGroups as Record<string, unknown>)
      : null;

  const syncGroups = {
    etfs: Boolean(rawSync?.etfs ?? false),
    einzelaktien: Boolean(rawSync?.einzelaktien ?? false),
    krypto: Boolean(rawSync?.krypto ?? false),
    edelmetalle: Boolean(rawSync?.edelmetalle ?? false),
    ...(typeof rawSync?.reserve === 'boolean' ? { reserve: rawSync.reserve } : {}),
  };

  const rawPaused =
    obj.syncPausedGroups && typeof obj.syncPausedGroups === 'object'
      ? (obj.syncPausedGroups as Record<string, unknown>)
      : null;
  const syncPausedGroups = rawPaused
    ? {
        ...(rawPaused.etfs ? { etfs: true } : {}),
        ...(rawPaused.einzelaktien ? { einzelaktien: true } : {}),
        ...(rawPaused.krypto ? { krypto: true } : {}),
        ...(rawPaused.edelmetalle ? { edelmetalle: true } : {}),
        ...(rawPaused.reserve ? { reserve: true } : {}),
      }
    : undefined;

  const donutSyncMode: DonutSyncMode =
    obj.donutSyncMode === 'items' || obj.donutSyncMode === 'groups'
      ? obj.donutSyncMode
      : 'auto';

  const fxUsdToEur =
    typeof obj.fxUsdToEur === 'number' &&
    Number.isFinite(obj.fxUsdToEur) &&
    obj.fxUsdToEur > 0.2 &&
    obj.fxUsdToEur < 5.0
      ? Math.round(obj.fxUsdToEur * 10000) / 10000
      : DEFAULT_PORTFOLIO_STATE.fxUsdToEur;

  const fxLastUpdatedAt =
    typeof obj.fxLastUpdatedAt === 'string' && ISO_DATE_RE.test(obj.fxLastUpdatedAt)
      ? obj.fxLastUpdatedAt
      : null;

  const fxSource: 'default' | 'fx' | 'manual' =
    obj.fxSource === 'fx' || obj.fxSource === 'manual'
      ? obj.fxSource
      : 'default';

  const preSyncBackupWealthItems: WealthItem[] | null = Array.isArray(
    obj.preSyncBackupWealthItems
  )
    ? obj.preSyncBackupWealthItems
        .filter(
          (it): it is WealthItem =>
            Boolean(it) &&
            typeof it === 'object' &&
            typeof (it as WealthItem).id === 'string' &&
            typeof (it as WealthItem).name === 'string' &&
            typeof (it as WealthItem).amount === 'number' &&
            Number.isFinite((it as WealthItem).amount)
        )
        .map((it) => migrateWealthItem(it))
    : null;

  const ipsMaxSingleStockPct =
    typeof obj.ipsMaxSingleStockPct === 'number' &&
    Number.isFinite(obj.ipsMaxSingleStockPct)
      ? clamp(Math.round(obj.ipsMaxSingleStockPct), 1, 100)
      : DEFAULT_PORTFOLIO_STATE.ipsMaxSingleStockPct;

  const ipsMaxUsPct =
    typeof obj.ipsMaxUsPct === 'number' && Number.isFinite(obj.ipsMaxUsPct)
      ? clamp(Math.round(obj.ipsMaxUsPct), 10, 100)
      : DEFAULT_PORTFOLIO_STATE.ipsMaxUsPct;

  const usedAccountIds = new Set(positions.map((p) => p.accountId));
  const prunedAccounts = accounts.filter((acc) => {
    const legacyName = LEGACY_EMPTY_DEFAULT_ACCOUNTS[acc.id];
    if (legacyName && acc.name === legacyName && !usedAccountIds.has(acc.id)) {
      return false;
    }
    return true;
  });
  const finalAccounts =
    prunedAccounts.length > 0
      ? prunedAccounts
      : DEFAULT_PORTFOLIO_ACCOUNTS.map((acc) => ({ ...acc }));

  const portfolioSnapshots: PortfolioAutoSnapshot[] = [];
  if (Array.isArray(obj.portfolioSnapshots)) {
    for (const rawSnap of obj.portfolioSnapshots) {
      if (!rawSnap || typeof rawSnap !== 'object') continue;
      const s = rawSnap as Record<string, unknown>;
      const ts = typeof s.ts === 'string' && !Number.isNaN(Date.parse(s.ts)) ? s.ts : null;
      const date = typeof s.date === 'string' && ISO_DATE_RE.test(s.date) ? s.date : null;
      const totalValueEuro =
        typeof s.totalValueEuro === 'number' && Number.isFinite(s.totalValueEuro) && s.totalValueEuro >= 0
          ? Math.round(s.totalValueEuro * 100) / 100
          : null;
      const totalCostBasisEuro =
        typeof s.totalCostBasisEuro === 'number' &&
        Number.isFinite(s.totalCostBasisEuro) &&
        s.totalCostBasisEuro >= 0
          ? Math.round(s.totalCostBasisEuro * 100) / 100
          : 0;
      if (!ts || !date || totalValueEuro === null) continue;
      let cleanPositions: Record<string, PortfolioSnapshotPositionEntry> | undefined;
      if (s.positions && typeof s.positions === 'object' && !Array.isArray(s.positions)) {
        const posObj = s.positions as Record<string, unknown>;
        const out: Record<string, PortfolioSnapshotPositionEntry> = {};
        for (const [pid, rawEntry] of Object.entries(posObj)) {
          if (!rawEntry || typeof rawEntry !== 'object') continue;
          const entry = rawEntry as Record<string, unknown>;
          const priceEur =
            typeof entry.priceEur === 'number' &&
            Number.isFinite(entry.priceEur) &&
            entry.priceEur > 0
              ? Math.round(entry.priceEur * 10000) / 10000
              : null;
          const quantity =
            typeof entry.quantity === 'number' &&
            Number.isFinite(entry.quantity) &&
            entry.quantity > 0
              ? Math.round(entry.quantity * 1_000_000) / 1_000_000
              : null;
          if (pid && priceEur !== null && quantity !== null) {
            out[pid] = { priceEur, quantity };
          }
        }
        if (Object.keys(out).length > 0) cleanPositions = out;
      }
      portfolioSnapshots.push({
        ts,
        date,
        totalValueEuro,
        totalCostBasisEuro,
        ...(s.intraday ? { intraday: true } : {}),
        ...(cleanPositions ? { positions: cleanPositions } : {}),
      });
    }
    portfolioSnapshots.sort((a, b) => a.ts.localeCompare(b.ts));
  }

  const tradeEvents: PortfolioTradeEvent[] = [];
  if (Array.isArray(obj.tradeEvents)) {
    const seenEventIds = new Set<string>();
    for (const rawEv of obj.tradeEvents) {
      if (!rawEv || typeof rawEv !== 'object') continue;
      const ev = rawEv as Record<string, unknown>;
      const id = typeof ev.id === 'string' ? ev.id.trim() : '';
      const type = ev.type === 'buy' || ev.type === 'sell' ? ev.type : null;
      const date = typeof ev.date === 'string' && ISO_DATE_RE.test(ev.date) ? ev.date : null;
      const assetId = typeof ev.assetId === 'string' ? ev.assetId.trim() : '';
      const symbol = typeof ev.symbol === 'string' ? ev.symbol.trim() : '';
      const name = typeof ev.name === 'string' ? ev.name.trim() : '';
      const quantityDelta =
        typeof ev.quantityDelta === 'number' &&
        Number.isFinite(ev.quantityDelta) &&
        ev.quantityDelta > 0
          ? Math.round(ev.quantityDelta * 1_000_000) / 1_000_000
          : null;
      if (!id || seenEventIds.has(id) || !type || !date || !assetId || !quantityDelta) {
        continue;
      }
      seenEventIds.add(id);
      const priceEur =
        typeof ev.priceEur === 'number' && Number.isFinite(ev.priceEur) && ev.priceEur > 0
          ? Math.round(ev.priceEur * 10000) / 10000
          : undefined;
      const evTs =
        typeof ev.ts === 'string' && !Number.isNaN(Date.parse(ev.ts))
          ? ev.ts
          : undefined;
      tradeEvents.push({
        id,
        type,
        date,
        ...(evTs ? { ts: evTs } : {}),
        assetId,
        symbol: symbol || name || 'ASSET',
        name: name || symbol || 'Position',
        quantityDelta,
        ...(priceEur !== undefined ? { priceEur } : {}),
      });
    }
    tradeEvents.sort((a, b) => a.date.localeCompare(b.date));
  }

  const rawTransactions: PortfolioTransaction[] = [];
  if (Array.isArray(obj.transactions)) {
    const seenTxIds = new Set<string>();
    for (const rawTx of obj.transactions) {
      const cleaned = sanitizeTransaction(rawTx, fxUsdToEur);
      if (cleaned && !seenTxIds.has(cleaned.id)) {
        seenTxIds.add(cleaned.id);
        rawTransactions.push(cleaned);
      }
    }
  }

  const savingsPlans: PortfolioSavingsPlanTemplate[] = [];
  if (Array.isArray(obj.savingsPlans)) {
    const seenSpIds = new Set<string>();
    for (const rawSp of obj.savingsPlans) {
      const cleaned = sanitizeSavingsPlan(rawSp);
      if (cleaned && !seenSpIds.has(cleaned.id)) {
        seenSpIds.add(cleaned.id);
        savingsPlans.push(cleaned);
      }
    }
  }

  const baseState: PortfolioState = {
    accounts: finalAccounts,
    positions,
    syncGroups,
    syncPausedGroups,
    donutSyncMode,
    fxUsdToEur,
    fxLastUpdatedAt,
    fxSource,
    preSyncBackupWealthItems:
      preSyncBackupWealthItems && preSyncBackupWealthItems.length > 0
        ? preSyncBackupWealthItems
        : null,
    ipsMaxSingleStockPct,
    ipsMaxUsPct,
    ...(rawTransactions.length > 0 ? { transactions: rawTransactions } : {}),
    ...(savingsPlans.length > 0 ? { savingsPlans } : {}),
    ...(portfolioSnapshots.length > 0
      ? { portfolioSnapshots: portfolioSnapshots.slice(-400) }
      : {}),
    ...(tradeEvents.length > 0 ? { tradeEvents } : {}),
  };

  // Verlustfreie Migration: Bestehende Positionen ohne Buchungshistorie erhalten eine
  // markierte Eröffnungsbuchung (`migrated: true`). KEIN 500er-Abschneiden mehr!
  const migratedTransactions = migratePositionsToLedger(baseState, todayIso);
  const syncedPositions =
    migratedTransactions.length > 0
      ? baseState.positions.map((p) =>
          syncPositionFieldsFromLedger(p, migratedTransactions, baseState.fxUsdToEur)
        )
      : baseState.positions;

  const derivedTradeEvents =
    migratedTransactions.length > 0
      ? deriveTradeEventsFromTransactions(migratedTransactions, syncedPositions)
      : tradeEvents;

  return {
    ...baseState,
    positions: syncedPositions,
    ...(migratedTransactions.length > 0 ? { transactions: migratedTransactions } : {}),
    ...(derivedTradeEvents.length > 0 ? { tradeEvents: derivedTradeEvents } : {}),
  };
}
