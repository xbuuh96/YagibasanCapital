import { migrateWealthItem } from '../WealthAllocationCard';
import { getLocalTodayIso } from '../dateUtils';
import type { WealthItem } from '../WealthAllocationCard';
import { getCatalogAssetById } from './catalog';
import type {
  DistPolicy,
  DonutSyncMode,
  PortfolioAccount,
  PortfolioPosition,
  PortfolioState,
  PriceSource,
  WealthGroupTarget,
} from './types';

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

  const buyCurrency: 'EUR' | 'USD' = obj.buyCurrency === 'USD' ? 'USD' : 'EUR';
  const priceCurrency: 'EUR' | 'USD' =
    obj.priceCurrency === 'USD' ? 'USD' : 'EUR';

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
    previousLumpSumValueEuro: sanitizeOptionalFinite(
      obj.previousLumpSumValueEuro,
      0,
      1_000_000_000,
      2
    ),
    previousUpdatedAt,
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

  return {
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
  };
}
