import type { WealthGroup, WealthItem } from '../WealthAllocationCard';
import { getLocalTodayIso } from '../dateUtils';
import type { WealthSnapshot } from '../WealthSnapshotCard';
import { getCatalogAssetById } from './catalog';
import {
  computePortfolioLatentTaxSummary,
  computePortfolioLedger,
  computePositionLedgerSummary,
  getFxRateToEur,
} from './portfolioLedger';
import type { PortfolioLatentTaxSummary } from './portfolioLedger';
import type {
  CatalogAsset,
  DistPolicy,
  PortfolioPosition,
  PortfolioState,
  PortfolioSyncGroup,
  PortfolioTransaction,
  WealthGroupTarget,
} from './types';

export interface PositionMetrics {
  marketValueEuro: number;
  costBasisEuro: number | null;
  avgBuyPriceEuro: number | null;
  unrealizedGainEuro: number | null;
  unrealizedGainPct: number | null;
  unrealizedPriceGainEur: number | null;
  unrealizedFxGainEur: number | null;
  hasKnownCostBasis: boolean;
  previousValueEuro: number | null;
  comparablePrevValueEuro: number | null;
  comparableCurrValueEuro: number | null;
  lastDeltaEuro: number | null;
  lastDeltaPct: number | null;
  hasLastUpdateDelta: boolean;
  effectiveTerPct: number;
  effectiveTdPct: number;
  effectiveDistPolicy: DistPolicy;
  effectiveDividendYieldPct: number;
  effectiveExpectedReturnPct: number;
  expectedAnnualDividendEuro: number;
  /** 12-Element-Array [Jan..Dez] in EUR */
  dividendMonthlySchedule: number[];
}

export interface AggregatedPortfolio {
  totalValueEuro: number;
  totalCostBasisEuro: number;
  knownCostMarketValueEuro: number;
  knownCostPositionsCount: number;
  positionsMissingBuyInCount: number;
  totalGainEuro: number;
  totalGainPct: number;
  /** Inkl. realisierter Gewinne/Verluste & gebuchter Brutto-Dividenden (inkl. geschlossener Positionen!). */
  realizedGainPreTaxEur: number;
  receivedDividendsGrossEur: number;
  receivedDividendsNetEur: number;
  totalReturnPreTaxEur: number;
  totalReturnAfterTaxEur: number;
  hasRealizedOrDividend: boolean;
  hasLastUpdateDelta: boolean;
  lastUpdateDeltaEuro: number;
  lastUpdateDeltaPct: number;
  comparablePrevTotalEuro: number;
  comparableCurrTotalEuro: number;
  /**
   * Latenter Gewinnanteil (0–100 %) ausschließlich aus Positionen mit bekanntem
   * Einstandswert — für Tab 12 (Fußstapfentheorie / Erbschaft- & Schenkung-Check).
   */
  unrealizedGainSharePct: number;
  /** Getrennte Steuerklassen-Übersicht aus offenen FIFO-Tranchen (Tab 12). */
  latentTaxSummary: PortfolioLatentTaxSummary;
  byGroup: Record<WealthGroupTarget, number>;
  weightedReturnByGroup: Record<WealthGroupTarget, number>;
  weightedEtfTerPct: number;
  weightedEtfTdPct: number;
  weightedPortfolioTerPct: number;
  accEtfValueEuro: number;
  distEtfValueEuro: number;
  expectedAnnualDividendEuro: number;
  expectedDistEtfAnnualEuro: number;
  /** 12-Element-Array [Jan..Dez] in EUR */
  monthlyDividends12: number[];
  lastPriceUpdateIso: string | null;
  positionCount: number;
  closedPositionCount: number;
}

const DEFAULT_MODEL_RETURN_BY_GROUP: Record<WealthGroupTarget, number> = {
  etfs: 7.0,
  einzelaktien: 7.5,
  krypto: 8.0,
  edelmetalle: 2.0,
  reserve: 1.5,
};

const SYNC_ITEM_META: Record<
  PortfolioSyncGroup | 'reserve',
  {
    id: string;
    name: string;
    color: string;
    palette: readonly string[];
    defaultReturn: number;
  }
> = {
  etfs: {
    id: 'wi-sync-etfs',
    name: 'ETFs (Live aus Depot)',
    color: '#e0937a',
    palette: ['#e0937a', '#d8a47f', '#c9886e', '#e6ad96', '#b8765f', '#f0bfa8'],
    defaultReturn: 7.0,
  },
  einzelaktien: {
    id: 'wi-sync-einzelaktien',
    name: 'Einzelaktien (Live aus Depot)',
    color: '#c47a63',
    palette: ['#c47a63', '#b36b55', '#d48d77', '#9e5d49', '#df9b86', '#8f5240'],
    defaultReturn: 7.5,
  },
  krypto: {
    id: 'wi-sync-krypto',
    name: 'Krypto (Live aus Depot)',
    color: '#d4b37e',
    palette: ['#d4b37e', '#bfa06c', '#dec192', '#a88c5c'],
    defaultReturn: 8.0,
  },
  edelmetalle: {
    id: 'wi-sync-edelmetalle',
    name: 'Edelmetalle (Live aus Depot)',
    color: '#c9b27e',
    palette: ['#c9b27e', '#b59f6d', '#d8c598', '#9f8b5d'],
    defaultReturn: 2.0,
  },
  reserve: {
    id: 'wi-sync-reserve',
    name: 'Geldmarkt-ETF (aus Depot)',
    color: '#a89b8d',
    palette: ['#a89b8d', '#9a8e80', '#b8aba0', '#8a7f74'],
    defaultReturn: 2.0,
  },
};

export const DONUT_SINGLE_ITEMS_LIMIT = 40;

export function resolveEffectiveDonutSyncMode(
  portfolioState: Pick<PortfolioState, 'donutSyncMode' | 'positions'>
): 'items' | 'groups' {
  if (portfolioState.donutSyncMode === 'items') return 'items';
  if (portfolioState.donutSyncMode === 'groups') return 'groups';
  return portfolioState.positions.length <= DONUT_SINGLE_ITEMS_LIMIT
    ? 'items'
    : 'groups';
}

function normalizeFxRate(fxUsdToEur: number): number {
  return typeof fxUsdToEur === 'number' &&
    Number.isFinite(fxUsdToEur) &&
    fxUsdToEur > 0
    ? fxUsdToEur
    : 0.92;
}

function normalizePayoutMonths(
  rawMonths: readonly number[] | undefined
): number[] {
  if (!rawMonths || rawMonths.length === 0) return [];
  return Array.from(
    new Set(
      rawMonths
        .map((m) => Math.round(m))
        .filter((m) => Number.isFinite(m) && m >= 1 && m <= 12)
    )
  ).sort((a, b) => a - b);
}

/**
 * Berechnet alle Kennzahlen einer einzelnen Depot-Position deterministisch in EUR.
 * Wenn `transactions` übergeben werden und Buchungen für diese Position existieren,
 * kommen Einstand, historische FX-Zerlegung und Reststückzahl direkt aus der FIFO-Engine.
 */
export function calcPositionMetrics(
  pos: PortfolioPosition,
  asset: CatalogAsset | undefined,
  fxUsdToEur: number,
  transactions?: readonly PortfolioTransaction[]
): PositionMetrics {
  const fx = normalizeFxRate(fxUsdToEur);

  let marketValueEuro = 0;
  let costBasisEuro: number | null = null;
  let avgBuyPriceEuro: number | null = null;
  let unrealizedGainEuroOverride: number | null | undefined;
  let unrealizedGainPctOverride: number | null | undefined;
  let unrealizedPriceGainEur: number | null = null;
  let unrealizedFxGainEur: number | null = null;
  let hasMissingLedgerCost = false;
  let previousValueEuro: number | null = null;
  let comparablePrevValueEuro: number | null = null;
  let comparableCurrValueEuro: number | null = null;

  const hasLedgerForPos = Boolean(
    transactions && transactions.some((tx) => tx.positionId === pos.id)
  );

  if (pos.inputMode === 'lumpSum') {
    marketValueEuro =
      pos.isClosed
        ? 0
        : typeof pos.lumpSumValueEuro === 'number' &&
            Number.isFinite(pos.lumpSumValueEuro) &&
            pos.lumpSumValueEuro > 0
          ? pos.lumpSumValueEuro
          : 0;

    if (
      typeof pos.lumpSumCostEuro === 'number' &&
      Number.isFinite(pos.lumpSumCostEuro) &&
      pos.lumpSumCostEuro > 0
    ) {
      costBasisEuro = pos.lumpSumCostEuro;
    }

    if (
      marketValueEuro > 0 &&
      typeof pos.previousLumpSumValueEuro === 'number' &&
      Number.isFinite(pos.previousLumpSumValueEuro) &&
      pos.previousLumpSumValueEuro > 0
    ) {
      previousValueEuro = pos.previousLumpSumValueEuro;
      comparablePrevValueEuro = pos.previousLumpSumValueEuro;
      comparableCurrValueEuro = marketValueEuro;
    }
  } else {
    const units =
      pos.isClosed
        ? 0
        : typeof pos.units === 'number' &&
            Number.isFinite(pos.units) &&
            pos.units > 0
          ? pos.units
          : 0;
    const currentPrice =
      typeof pos.currentPrice === 'number' &&
      Number.isFinite(pos.currentPrice) &&
      pos.currentPrice > 0
        ? pos.currentPrice
        : 0;
    const priceMultiplier = getFxRateToEur(pos.priceCurrency, fx);
    marketValueEuro = units * currentPrice * priceMultiplier;

    if (
      units > 0 &&
      typeof pos.avgBuyPrice === 'number' &&
      Number.isFinite(pos.avgBuyPrice) &&
      pos.avgBuyPrice > 0
    ) {
      const buyMultiplier = getFxRateToEur(pos.buyCurrency, fx);
      avgBuyPriceEuro = pos.avgBuyPrice * buyMultiplier;
      costBasisEuro = units * avgBuyPriceEuro;
    }

    // Vergleichsbasis für lastUpdateDeltaPct:
    // - Nur wenn previousPrice dieselbe Währung wie currentPrice hat!
    // - Bei Nachkauf nur auf min(units, previousUnits) vergleichen (alte Kursänderung nicht auf neue Stücke multiplizieren!)
    const prevCurrencyMatches =
      (pos.previousPriceCurrency ?? pos.priceCurrency) === pos.priceCurrency;
    if (
      units > 0 &&
      marketValueEuro > 0 &&
      prevCurrencyMatches &&
      typeof pos.previousPrice === 'number' &&
      Number.isFinite(pos.previousPrice) &&
      pos.previousPrice > 0
    ) {
      const comparableUnits =
        typeof pos.previousUnits === 'number' &&
        Number.isFinite(pos.previousUnits) &&
        pos.previousUnits > 0
          ? Math.min(units, pos.previousUnits)
          : units;
      previousValueEuro = units * pos.previousPrice * priceMultiplier;
      comparablePrevValueEuro =
        comparableUnits * pos.previousPrice * priceMultiplier;
      comparableCurrValueEuro = comparableUnits * currentPrice * priceMultiplier;
    }
  }

  if (hasLedgerForPos && transactions) {
    const ledger = computePositionLedgerSummary(pos, transactions, fx, asset);
    marketValueEuro = ledger.marketValueEur;
    hasMissingLedgerCost = ledger.hasMissingCostBasisLot;
    if (ledger.hasKnownCostBasis) {
      costBasisEuro = ledger.openCostBasisEur;
      avgBuyPriceEuro = ledger.avgBuyPriceEur;
      unrealizedGainEuroOverride = ledger.unrealizedGainEur;
      unrealizedGainPctOverride = ledger.unrealizedGainPct;
      unrealizedPriceGainEur = ledger.unrealizedPriceGainEur;
      unrealizedFxGainEur = ledger.unrealizedFxGainEur;
    } else {
      costBasisEuro = null;
      avgBuyPriceEuro = null;
      unrealizedGainEuroOverride = null;
      unrealizedGainPctOverride = null;
    }
    if (
      pos.inputMode === 'units' &&
      comparablePrevValueEuro !== null &&
      typeof pos.previousPrice === 'number' &&
      pos.previousPrice > 0 &&
      typeof pos.currentPrice === 'number' &&
      pos.currentPrice > 0
    ) {
      const priceMultiplier = getFxRateToEur(pos.priceCurrency, fx);
      const comparableUnits =
        typeof pos.previousUnits === 'number' &&
        Number.isFinite(pos.previousUnits) &&
        pos.previousUnits > 0
          ? Math.min(ledger.openUnits, pos.previousUnits)
          : ledger.openUnits;
      comparablePrevValueEuro =
        comparableUnits > 0
          ? comparableUnits * pos.previousPrice * priceMultiplier
          : null;
      comparableCurrValueEuro =
        comparableUnits > 0
          ? comparableUnits * pos.currentPrice * priceMultiplier
          : null;
    }
  }

  const hasKnownCostBasis =
    !hasMissingLedgerCost &&
    costBasisEuro !== null &&
    costBasisEuro > 0 &&
    marketValueEuro > 0;
  const unrealizedGainEuro =
    unrealizedGainEuroOverride !== undefined
      ? unrealizedGainEuroOverride
      : costBasisEuro !== null
        ? marketValueEuro - costBasisEuro
        : null;
  const unrealizedGainPct =
    unrealizedGainPctOverride !== undefined
      ? unrealizedGainPctOverride
      : costBasisEuro !== null && costBasisEuro > 0 && unrealizedGainEuro !== null
        ? (unrealizedGainEuro / costBasisEuro) * 100
        : null;

  const lastDeltaEuro =
    comparablePrevValueEuro !== null &&
    comparablePrevValueEuro > 0 &&
    comparableCurrValueEuro !== null
      ? comparableCurrValueEuro - comparablePrevValueEuro
      : null;
  const lastDeltaPct =
    comparablePrevValueEuro !== null &&
    comparablePrevValueEuro > 0 &&
    lastDeltaEuro !== null
      ? (lastDeltaEuro / comparablePrevValueEuro) * 100
      : null;
  const hasLastUpdateDelta =
    lastDeltaEuro !== null && Math.abs(lastDeltaEuro) > 0.001;

  const effectiveTerPct =
    typeof pos.overrideTerPct === 'number' && Number.isFinite(pos.overrideTerPct)
      ? Math.max(0, pos.overrideTerPct)
      : typeof asset?.terPct === 'number' && Number.isFinite(asset.terPct)
        ? Math.max(0, asset.terPct)
        : 0;

  const effectiveTdPct =
    typeof pos.overrideTdPct === 'number' && Number.isFinite(pos.overrideTdPct)
      ? pos.overrideTdPct
      : typeof asset?.tdPct === 'number' && Number.isFinite(asset.tdPct)
        ? asset.tdPct
        : effectiveTerPct;

  const overrideYield =
    typeof pos.overrideDividendYieldPct === 'number' &&
    Number.isFinite(pos.overrideDividendYieldPct)
      ? Math.max(0, pos.overrideDividendYieldPct)
      : undefined;

  const effectiveDistPolicy: DistPolicy =
    pos.overrideDistPolicy ??
    asset?.distPolicy ??
    (overrideYield !== undefined && overrideYield > 0
      ? 'dist'
      : pos.wealthGroup === 'etfs'
        ? 'acc'
        : 'none');

  const effectiveDividendYieldPct =
    effectiveDistPolicy === 'dist'
      ? overrideYield ??
        (typeof asset?.dividendYieldPct === 'number' &&
        Number.isFinite(asset.dividendYieldPct)
          ? Math.max(0, asset.dividendYieldPct)
          : 0)
      : 0;

  const expectedAnnualDividendEuro =
    effectiveDistPolicy === 'dist' && marketValueEuro > 0
      ? marketValueEuro * (effectiveDividendYieldPct / 100)
      : 0;

  const dividendMonthlySchedule = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  if (expectedAnnualDividendEuro > 0) {
    const customMonths = normalizePayoutMonths(pos.overrideDividendMonths);
    const catalogMonths = normalizePayoutMonths(asset?.dividendMonths);
    const activeMonths =
      customMonths.length > 0
        ? customMonths
        : catalogMonths.length > 0
          ? catalogMonths
          : [3, 6, 9, 12];
    const perPayout = expectedAnnualDividendEuro / activeMonths.length;
    for (const m of activeMonths) {
      dividendMonthlySchedule[m - 1] += perPayout;
    }
  }

  // Konservative Modell-Rendite: niemals aus histReturnNote ableiten!
  const effectiveExpectedReturnPct =
    typeof pos.overrideExpectedReturnPct === 'number' &&
    Number.isFinite(pos.overrideExpectedReturnPct)
      ? pos.overrideExpectedReturnPct
      : typeof asset?.defaultExpectedReturnPct === 'number' &&
          Number.isFinite(asset.defaultExpectedReturnPct)
        ? asset.defaultExpectedReturnPct
        : DEFAULT_MODEL_RETURN_BY_GROUP[pos.wealthGroup];

  return {
    marketValueEuro,
    costBasisEuro,
    avgBuyPriceEuro,
    unrealizedGainEuro,
    unrealizedGainPct,
    unrealizedPriceGainEur,
    unrealizedFxGainEur,
    hasKnownCostBasis,
    previousValueEuro,
    comparablePrevValueEuro,
    comparableCurrValueEuro,
    lastDeltaEuro,
    lastDeltaPct,
    hasLastUpdateDelta,
    effectiveTerPct,
    effectiveTdPct,
    effectiveDistPolicy,
    effectiveDividendYieldPct,
    effectiveExpectedReturnPct,
    expectedAnnualDividendEuro,
    dividendMonthlySchedule,
  };
}

/**
 * Aggregiert das gesamte Portfolio deterministisch für alle 13 Dashboard-Tabs.
 */
export function aggregatePortfolio(state: PortfolioState): AggregatedPortfolio {
  const fx = normalizeFxRate(state.fxUsdToEur);
  const txs = state.transactions;

  let totalValueEuro = 0;
  let totalCostBasisEuro = 0;
  let knownCostMarketValueEuro = 0;
  let knownCostPositionsCount = 0;
  let positionsMissingBuyInCount = 0;
  let hasLastUpdateDelta = false;
  let lastUpdateDeltaEuro = 0;
  let comparablePrevTotalEuro = 0;
  let comparableCurrTotalEuro = 0;
  let closedPositionCount = 0;
  let activePositionCount = 0;

  const byGroup: Record<WealthGroupTarget, number> = {
    etfs: 0,
    einzelaktien: 0,
    krypto: 0,
    edelmetalle: 0,
    reserve: 0,
  };
  const weightedReturnNumerator: Record<WealthGroupTarget, number> = {
    etfs: 0,
    einzelaktien: 0,
    krypto: 0,
    edelmetalle: 0,
    reserve: 0,
  };

  let etfValueSum = 0;
  let etfTerWeightedSum = 0;
  let etfTdWeightedSum = 0;
  let portfolioTerWeightedSum = 0;

  let accEtfValueEuro = 0;
  let distEtfValueEuro = 0;
  let expectedAnnualDividendEuro = 0;
  let expectedDistEtfAnnualEuro = 0;
  const monthlyDividends12 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  let latestDate: string | null = null;

  for (const pos of state.positions) {
    if (pos.isClosed) {
      closedPositionCount += 1;
      continue;
    }
    activePositionCount += 1;

    const asset = getCatalogAssetById(pos.catalogId);
    const metrics = calcPositionMetrics(pos, asset, fx, txs);
    const val = metrics.marketValueEuro;

    if (
      typeof pos.lastUpdatedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}/.test(pos.lastUpdatedAt)
    ) {
      const isoDay = pos.lastUpdatedAt.slice(0, 10);
      if (latestDate === null || isoDay > latestDate) {
        latestDate = isoDay;
      }
    }

    if (val <= 0) continue;

    const grp: WealthGroupTarget =
      pos.wealthGroup in byGroup ? pos.wealthGroup : 'etfs';

    totalValueEuro += val;
    byGroup[grp] += val;
    weightedReturnNumerator[grp] += val * metrics.effectiveExpectedReturnPct;

    if (metrics.hasKnownCostBasis && metrics.costBasisEuro !== null) {
      totalCostBasisEuro += metrics.costBasisEuro;
      knownCostMarketValueEuro += val;
      knownCostPositionsCount += 1;
    } else {
      positionsMissingBuyInCount += 1;
    }

    // lastUpdateDeltaPct ausschließlich über Positionen mit gültigem Vergleichswert berechnen!
    if (
      metrics.comparablePrevValueEuro !== null &&
      metrics.comparablePrevValueEuro > 0 &&
      metrics.comparableCurrValueEuro !== null
    ) {
      comparablePrevTotalEuro += metrics.comparablePrevValueEuro;
      comparableCurrTotalEuro += metrics.comparableCurrValueEuro;
      if (metrics.hasLastUpdateDelta && metrics.lastDeltaEuro !== null) {
        hasLastUpdateDelta = true;
        lastUpdateDeltaEuro += metrics.lastDeltaEuro;
      }
    }

    portfolioTerWeightedSum += val * metrics.effectiveTerPct;

    const isEtf = asset
      ? asset.kind === 'etf_ucits' || asset.kind === 'etf_us'
      : grp === 'etfs';

    if (isEtf) {
      etfValueSum += val;
      etfTerWeightedSum += val * metrics.effectiveTerPct;
      etfTdWeightedSum += val * metrics.effectiveTdPct;

      if (metrics.effectiveDistPolicy === 'dist') {
        distEtfValueEuro += val;
        expectedDistEtfAnnualEuro += metrics.expectedAnnualDividendEuro;
      } else {
        accEtfValueEuro += val;
      }
    }

    expectedAnnualDividendEuro += metrics.expectedAnnualDividendEuro;
    for (let m = 0; m < 12; m += 1) {
      monthlyDividends12[m] += metrics.dividendMonthlySchedule[m];
    }
  }

  const totalGainEuro = knownCostMarketValueEuro - totalCostBasisEuro;
  const totalGainPct =
    totalCostBasisEuro > 0 ? (totalGainEuro / totalCostBasisEuro) * 100 : 0;
  const lastUpdateDeltaPct =
    hasLastUpdateDelta && comparablePrevTotalEuro > 0
      ? ((comparableCurrTotalEuro - comparablePrevTotalEuro) /
          comparablePrevTotalEuro) *
        100
      : 0;

  const ledgerReport = computePortfolioLedger(state, 'all');
  const latentTaxSummary = computePortfolioLatentTaxSummary(state);

  const unrealizedGainSharePct = latentTaxSummary.positiveGainSharePct;

  const weightedReturnByGroup: Record<WealthGroupTarget, number> = {
    etfs:
      byGroup.etfs > 0
        ? Math.round((weightedReturnNumerator.etfs / byGroup.etfs) * 100) / 100
        : DEFAULT_MODEL_RETURN_BY_GROUP.etfs,
    einzelaktien:
      byGroup.einzelaktien > 0
        ? Math.round(
            (weightedReturnNumerator.einzelaktien / byGroup.einzelaktien) * 100
          ) / 100
        : DEFAULT_MODEL_RETURN_BY_GROUP.einzelaktien,
    krypto:
      byGroup.krypto > 0
        ? Math.round((weightedReturnNumerator.krypto / byGroup.krypto) * 100) / 100
        : DEFAULT_MODEL_RETURN_BY_GROUP.krypto,
    edelmetalle:
      byGroup.edelmetalle > 0
        ? Math.round(
            (weightedReturnNumerator.edelmetalle / byGroup.edelmetalle) * 100
          ) / 100
        : DEFAULT_MODEL_RETURN_BY_GROUP.edelmetalle,
    reserve:
      byGroup.reserve > 0
        ? Math.round((weightedReturnNumerator.reserve / byGroup.reserve) * 100) /
          100
        : DEFAULT_MODEL_RETURN_BY_GROUP.reserve,
  };

  return {
    totalValueEuro,
    totalCostBasisEuro,
    knownCostMarketValueEuro,
    knownCostPositionsCount,
    positionsMissingBuyInCount,
    totalGainEuro,
    totalGainPct,
    realizedGainPreTaxEur: ledgerReport.totalRealizedGainPreTaxEur,
    receivedDividendsGrossEur: ledgerReport.totalDividendsGrossEur,
    receivedDividendsNetEur: ledgerReport.totalDividendsNetEur,
    totalReturnPreTaxEur: ledgerReport.hasAnyRealizedOrDividend
      ? ledgerReport.totalReturnPreTaxEur
      : totalGainEuro,
    totalReturnAfterTaxEur: ledgerReport.hasAnyRealizedOrDividend
      ? ledgerReport.totalReturnAfterTaxEur
      : totalGainEuro,
    hasRealizedOrDividend: ledgerReport.hasAnyRealizedOrDividend,
    hasLastUpdateDelta,
    lastUpdateDeltaEuro,
    lastUpdateDeltaPct,
    comparablePrevTotalEuro,
    comparableCurrTotalEuro,
    unrealizedGainSharePct,
    latentTaxSummary,
    byGroup,
    weightedReturnByGroup,
    weightedEtfTerPct: etfValueSum > 0 ? etfTerWeightedSum / etfValueSum : 0,
    weightedEtfTdPct: etfValueSum > 0 ? etfTdWeightedSum / etfValueSum : 0,
    weightedPortfolioTerPct:
      totalValueEuro > 0 ? portfolioTerWeightedSum / totalValueEuro : 0,
    accEtfValueEuro,
    distEtfValueEuro,
    expectedAnnualDividendEuro,
    expectedDistEtfAnnualEuro,
    monthlyDividends12,
    lastPriceUpdateIso: latestDate ?? state.fxLastUpdatedAt ?? null,
    positionCount: activePositionCount,
    closedPositionCount,
  };
}

function isProtectedNonDepotWealthItem(item: WealthItem): boolean {
  const rawGroup = String(item.group);
  if (
    rawGroup === 'notgroschen' ||
    rawGroup === 'reserve' ||
    rawGroup === 'schuld' ||
    rawGroup === 'immobilie' ||
    rawGroup === 'altersvorsorge'
  ) {
    return true;
  }
  if (!item.id.startsWith('wi-sync-')) {
    const label = (item.name ?? '').toLowerCase();
    if (
      /\b(immobilie|eigenheim|eigentumswohnung|altersvorsorge|riester|rürup|ruerup|basisrente|bav)\b/i.test(
        label
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Stellt ausschließlich die deaktivierten Depot-Gruppen wieder her —
 * überschreibt NIEMALS spätere Änderungen an Notgroschen, Reserve, Immobilie, Altersvorsorge oder Schulden!
 */
export function restoreUnsyncedDepotGroupsOnly(
  currentWealth: readonly WealthItem[],
  preSyncBackup: readonly WealthItem[] | null,
  deactivatedGroups: readonly (PortfolioSyncGroup | 'reserve')[]
): WealthItem[] {
  const deactSet = new Set<string>(deactivatedGroups);
  if (deactSet.size === 0) return currentWealth.map((it) => ({ ...it }));

  const belongsToDeactivatedSync = (item: WealthItem): boolean => {
    if (!item.id.startsWith('wi-sync-')) return false;
    for (const grp of Array.from(deactSet)) {
      if (item.id === `wi-sync-${grp}` || item.id.startsWith(`wi-sync-item-${grp}-`)) {
        return true;
      }
    }
    return false;
  };

  const kept = currentWealth
    .filter((it) => !belongsToDeactivatedSync(it))
    .map((it) => ({ ...it }));

  if (preSyncBackup && preSyncBackup.length > 0) {
    for (const grp of deactivatedGroups) {
      // Reserve wird additiv geführt — manuelles Tagesgeld wird nie gelöscht und muss daher nie überschrieben werden.
      if (grp === 'reserve') continue;
      const alreadyHasManualInGroup = kept.some(
        (it) => it.group === grp && !it.id.startsWith('wi-sync-')
      );
      if (!alreadyHasManualInGroup) {
        const groupBackup = preSyncBackup
          .filter((b) => b.group === grp && !b.id.startsWith('wi-sync-'))
          .map((b) => ({ ...b }));
        if (groupBackup.length > 0) {
          const firstDebtIdx = kept.findIndex((it) => it.group === 'schuld');
          if (firstDebtIdx >= 0) {
            kept.splice(firstDebtIdx, 0, ...groupBackup);
          } else {
            kept.push(...groupBackup);
          }
        }
      }
    }
  }

  return kept;
}

/**
 * Synchronisiert aktiv freigeschaltete Portfolio-Gruppen ('etfs', 'einzelaktien', 'krypto', 'edelmetalle')
 * sowie optional additiv 'reserve' (Geldmarkt-ETFs neben manuellem Tagesgeld!) doppelzählungsfrei in `wealthItems` —
 * wahlweise nach Einzeltitel (Standard bis 40 Positionen) oder gebündelt nach Anlageklasse.
 * Respektiert manuelle Tab-01-Rendite-Überschreibungen (`userExpectedReturnOverride`) und gleicht Ganz-Euro-Rundung aus.
 */
export function applyPortfolioSyncToWealthItems(
  currentItems: WealthItem[],
  portfolioState: PortfolioState | undefined | null
): WealthItem[] {
  if (!portfolioState) return currentItems;

  const sync = portfolioState.syncGroups;
  const reservePaused = Boolean(portfolioState.syncPausedGroups?.reserve);
  const agg = aggregatePortfolio(portfolioState);
  const hasReserveDepotPositions = agg.byGroup.reserve > 0 && !reservePaused;
  const anyFlagged =
    sync.etfs ||
    sync.einzelaktien ||
    sync.krypto ||
    sync.edelmetalle ||
    hasReserveDepotPositions;
  const hasExistingSyncItems = currentItems.some((it) =>
    it.id.startsWith('wi-sync-')
  );

  if (!anyFlagged && !hasExistingSyncItems) {
    return currentItems;
  }

  const syncTargets: PortfolioSyncGroup[] = [
    'etfs',
    'einzelaktien',
    'krypto',
    'edelmetalle',
  ];
  const activeSyncGroups = new Set<PortfolioSyncGroup>();

  for (const grp of syncTargets) {
    if (sync[grp] && agg.byGroup[grp] > 0) {
      activeSyncGroups.add(grp);
    }
  }

  if (activeSyncGroups.size === 0 && !hasReserveDepotPositions && !hasExistingSyncItems) {
    return currentItems;
  }

  // Bestehende manuelle Tab-01-Rendite-Overrides sichern
  const existingOverrideById = new Map<string, number>();
  for (const it of currentItems) {
    if (it.id.startsWith('wi-sync-') && it.userExpectedReturnOverride) {
      existingOverrideById.set(it.id, it.expectedReturn);
    }
  }

  const donutMode = resolveEffectiveDonutSyncMode(portfolioState);
  const fx = normalizeFxRate(portfolioState.fxUsdToEur);

  const reconcileRoundedAmounts = (
    items: WealthItem[],
    exactGroupTotalEuro: number
  ): WealthItem[] => {
    if (items.length === 0) return items;
    const targetRounded = Math.round(exactGroupTotalEuro);
    const sumRounded = items.reduce((s, it) => s + it.amount, 0);
    const residual = targetRounded - sumRounded;
    if (residual === 0) return items;
    let largestIdx = 0;
    for (let i = 1; i < items.length; i += 1) {
      if (items[i].amount > items[largestIdx].amount) {
        largestIdx = i;
      }
    }
    return items.map((it, idx) =>
      idx === largestIdx ? { ...it, amount: Math.max(0, it.amount + residual) } : it
    );
  };

  const buildSyncWealthItemsForGroup = (
    grp: PortfolioSyncGroup | 'reserve'
  ): WealthItem[] => {
    const meta = SYNC_ITEM_META[grp];

    if (donutMode === 'groups') {
      let groupDivEuro = 0;
      let hasDist = false;
      let hasAcc = false;
      let hasExplicitDepotOverride = false;
      for (const pos of portfolioState.positions) {
        if (pos.isClosed || pos.wealthGroup !== grp) continue;
        const asset = getCatalogAssetById(pos.catalogId);
        const m = calcPositionMetrics(pos, asset, fx, portfolioState.transactions);
        if (m.marketValueEuro <= 0) continue;
        groupDivEuro += m.expectedAnnualDividendEuro;
        if (typeof pos.overrideExpectedReturnPct === 'number') {
          hasExplicitDepotOverride = true;
        }
        if (m.effectiveDistPolicy === 'dist') hasDist = true;
        else if (m.effectiveDistPolicy === 'acc') hasAcc = true;
      }
      const groupVal = agg.byGroup[grp];
      const groupPolicy: DistPolicy = hasDist
        ? 'dist'
        : hasAcc && !hasDist
          ? 'acc'
          : 'none';
      const groupYield =
        groupPolicy === 'dist' && groupVal > 0 && groupDivEuro > 0
          ? Math.round((groupDivEuro / groupVal) * 10000) / 100
          : undefined;

      const userRetOverride =
        !hasExplicitDepotOverride && existingOverrideById.has(meta.id)
          ? existingOverrideById.get(meta.id)
          : undefined;

      return [
        {
          id: meta.id,
          name: meta.name,
          group: grp as WealthGroup,
          amount: Math.round(groupVal),
          expectedReturn:
            userRetOverride ?? agg.weightedReturnByGroup[grp] ?? meta.defaultReturn,
          ...(userRetOverride !== undefined ? { userExpectedReturnOverride: true } : {}),
          color: meta.color,
          note:
            grp === 'reserve'
              ? 'Additiv aus Depot-Tracker synchronisiert'
              : 'Aus Depot-Tracker synchronisiert',
          syncDistPolicy: groupPolicy,
          syncDividendYieldPct: groupYield,
          syncAnnualDividendEuro:
            groupPolicy === 'dist' && groupDivEuro > 0
              ? groupDivEuro
              : undefined,
        },
      ];
    }

    // Modus 'items': echte Einzeltitel (gleiche Katalog-IDs über mehrere Depots gebündelt)
    const mergedMap = new Map<
      string,
      {
        key: string;
        name: string;
        valueSum: number;
        weightedRetSum: number;
        divEuroSum: number;
        hasDist: boolean;
        hasAcc: boolean;
        hasExplicitDepotOverride: boolean;
      }
    >();

    for (const pos of portfolioState.positions) {
      if (pos.isClosed || pos.wealthGroup !== grp) continue;
      const asset = getCatalogAssetById(pos.catalogId);
      const m = calcPositionMetrics(pos, asset, fx, portfolioState.transactions);
      if (m.marketValueEuro <= 0) continue;

      const mergeKey = asset ? `cat-${asset.id}` : `pos-${pos.id}`;
      const displayName =
        asset?.shortName ??
        pos.customName ??
        asset?.name ??
        pos.customTicker ??
        meta.name;

      const explicitOverride = typeof pos.overrideExpectedReturnPct === 'number';
      const existing = mergedMap.get(mergeKey);
      if (existing) {
        existing.valueSum += m.marketValueEuro;
        existing.weightedRetSum +=
          m.marketValueEuro * m.effectiveExpectedReturnPct;
        existing.divEuroSum += m.expectedAnnualDividendEuro;
        if (explicitOverride) existing.hasExplicitDepotOverride = true;
        if (m.effectiveDistPolicy === 'dist') existing.hasDist = true;
        else if (m.effectiveDistPolicy === 'acc') existing.hasAcc = true;
      } else {
        mergedMap.set(mergeKey, {
          key: mergeKey,
          name: displayName,
          valueSum: m.marketValueEuro,
          weightedRetSum: m.marketValueEuro * m.effectiveExpectedReturnPct,
          divEuroSum: m.expectedAnnualDividendEuro,
          hasDist: m.effectiveDistPolicy === 'dist',
          hasAcc: m.effectiveDistPolicy === 'acc',
          hasExplicitDepotOverride: explicitOverride,
        });
      }
    }

    const entries = Array.from(mergedMap.values()).sort(
      (a, b) => b.valueSum - a.valueSum
    );

    const builtItems = entries.map((entry, idx) => {
      const id = `wi-sync-item-${grp}-${entry.key}`;
      const avgRet =
        entry.valueSum > 0
          ? Math.round((entry.weightedRetSum / entry.valueSum) * 100) / 100
          : meta.defaultReturn;
      const userRetOverride =
        !entry.hasExplicitDepotOverride && existingOverrideById.has(id)
          ? existingOverrideById.get(id)
          : undefined;
      const itemPolicy: DistPolicy = entry.hasDist
        ? 'dist'
        : entry.hasAcc
          ? 'acc'
          : 'none';
      const itemYield =
        itemPolicy === 'dist' && entry.valueSum > 0 && entry.divEuroSum > 0
          ? Math.round((entry.divEuroSum / entry.valueSum) * 10000) / 100
          : undefined;
      return {
        id,
        name: entry.name,
        group: grp as WealthGroup,
        amount: Math.round(entry.valueSum),
        expectedReturn: userRetOverride ?? avgRet,
        ...(userRetOverride !== undefined ? { userExpectedReturnOverride: true } : {}),
        color: meta.palette[idx % meta.palette.length] ?? meta.color,
        note:
          grp === 'reserve'
            ? 'Additiv aus Depot-Tracker synchronisiert'
            : 'Aus Depot-Tracker synchronisiert',
        syncDistPolicy: itemPolicy,
        syncDividendYieldPct: itemYield,
        syncAnnualDividendEuro:
          itemPolicy === 'dist' && entry.divEuroSum > 0
            ? entry.divEuroSum
            : undefined,
      };
    });

    return reconcileRoundedAmounts(builtItems, agg.byGroup[grp]);
  };

  const inserted = new Set<PortfolioSyncGroup>();
  const restoredInactive = new Set<PortfolioSyncGroup>();
  const backupList = Array.isArray(portfolioState.preSyncBackupWealthItems)
    ? portfolioState.preSyncBackupWealthItems
    : null;
  const result: WealthItem[] = [];

  for (const item of currentItems) {
    // Alte Reserve-Sync-Zeilen vor Neuaufbau entfernen (manuelle Reserve-Zeilen bleiben IMMER unangetastet!)
    if (
      item.id === 'wi-sync-reserve' ||
      item.id.startsWith('wi-sync-item-reserve-')
    ) {
      continue;
    }

    if (isProtectedNonDepotWealthItem(item)) {
      result.push(item);
      continue;
    }

    const grp = item.group as PortfolioSyncGroup;
    if (activeSyncGroups.has(grp)) {
      if (!inserted.has(grp)) {
        result.push(...buildSyncWealthItemsForGroup(grp));
        inserted.add(grp);
      }
      continue;
    }

    if (item.id.startsWith('wi-sync-')) {
      if (!restoredInactive.has(grp) && backupList) {
        const alreadyHasManual = currentItems.some(
          (c) => c.group === grp && !c.id.startsWith('wi-sync-')
        );
        if (!alreadyHasManual) {
          const restored = backupList
            .filter((b) => b.group === grp && !b.id.startsWith('wi-sync-'))
            .map((b) => ({ ...b }));
          result.push(...restored);
        }
        restoredInactive.add(grp);
      }
      continue;
    }

    result.push(item);
  }

  const missingItems: WealthItem[] = [];
  for (const grp of syncTargets) {
    if (activeSyncGroups.has(grp) && !inserted.has(grp)) {
      missingItems.push(...buildSyncWealthItemsForGroup(grp));
    }
  }
  if (hasReserveDepotPositions) {
    missingItems.push(...buildSyncWealthItemsForGroup('reserve'));
  }

  if (missingItems.length > 0) {
    const firstDebtIdx = result.findIndex((it) => it.group === 'schuld');
    if (firstDebtIdx >= 0) {
      result.splice(firstDebtIdx, 0, ...missingItems);
    } else {
      result.push(...missingItems);
    }
  }

  return result;
}

export interface PortfolioXirrResult {
  /** Annualisierter interner Zinsfuß in % p. a. (null wenn keine Datengrundlage >= 30 Tage vorliegt). */
  izfPct: number | null;
  earliestDate: string | null;
  coveredPositionsCount: number;
  eligibleMarketValueEuro: number;
  eligibleCostBasisEuro: number;
}

function parseIsoDayUtcMs(iso: string | undefined): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [yStr, mStr, dStr] = iso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return null;
  }
  const ms = Date.UTC(y, m - 1, d);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Ehrliche IZF-Näherung (XIRR p. a. auf Einmalkauf-Basis je Position):
 * Wird ausschließlich berechnet, wenn mind. 1 Position sowohl einen Einstandswert > 0
 * als auch ein gültiges Kaufdatum (`firstBuyDate`, >= 30 Tage vor `todayIso`) besitzt.
 * Stabiler Newton-Raphson-/Bisektions-Solver auf [-99 %, +500 %].
 */
export function calcPortfolioXirrPct(
  positions: readonly PortfolioPosition[],
  fxUsdToEur: number,
  todayIso: string = getLocalTodayIso()
): PortfolioXirrResult {
  const todayMs = parseIsoDayUtcMs(todayIso) ?? Date.now();
  const fx = normalizeFxRate(fxUsdToEur);

  const flows: { costEuro: number; yearsHeld: number; dateIso: string }[] = [];
  let eligibleMarketValueEuro = 0;
  let eligibleCostBasisEuro = 0;
  let earliestDate: string | null = null;

  for (const pos of positions) {
    const buyMs = parseIsoDayUtcMs(pos.firstBuyDate);
    if (buyMs === null) continue;
    const diffDays = (todayMs - buyMs) / 86_400_000;
    if (diffDays < 30) continue;

    const asset = getCatalogAssetById(pos.catalogId);
    const m = calcPositionMetrics(pos, asset, fx);
    if (
      m.marketValueEuro <= 0 ||
      !m.hasKnownCostBasis ||
      m.costBasisEuro === null ||
      m.costBasisEuro <= 0
    ) {
      continue;
    }

    flows.push({
      costEuro: m.costBasisEuro,
      yearsHeld: diffDays / 365.25,
      dateIso: pos.firstBuyDate!,
    });
    eligibleMarketValueEuro += m.marketValueEuro;
    eligibleCostBasisEuro += m.costBasisEuro;
    if (earliestDate === null || pos.firstBuyDate! < earliestDate) {
      earliestDate = pos.firstBuyDate!;
    }
  }

  if (
    flows.length === 0 ||
    eligibleCostBasisEuro <= 0 ||
    eligibleMarketValueEuro <= 0
  ) {
    return {
      izfPct: null,
      earliestDate: null,
      coveredPositionsCount: 0,
      eligibleMarketValueEuro: 0,
      eligibleCostBasisEuro: 0,
    };
  }

  // Monoton steigende Endwert-Differenz: g(r) = sum_i C_i * (1 + r)^(yearsHeld_i) - V_total = 0
  const evalEndDiff = (r: number): number => {
    const base = Math.max(0.0001, 1 + r);
    let acc = 0;
    for (const fl of flows) {
      acc += fl.costEuro * Math.pow(base, fl.yearsHeld);
    }
    return acc - eligibleMarketValueEuro;
  };

  const evalEndDeriv = (r: number): number => {
    const base = Math.max(0.0001, 1 + r);
    let acc = 0;
    for (const fl of flows) {
      acc +=
        fl.costEuro * fl.yearsHeld * Math.pow(base, Math.max(0, fl.yearsHeld - 1));
    }
    return acc;
  };

  let low = -0.99;
  let high = 5.0; // +500 % p. a.

  const fLow = evalEndDiff(low);
  if (fLow >= 0) {
    return {
      izfPct: -99,
      earliestDate,
      coveredPositionsCount: flows.length,
      eligibleMarketValueEuro,
      eligibleCostBasisEuro,
    };
  }

  const fHigh = evalEndDiff(high);
  if (fHigh <= 0) {
    return {
      izfPct: 500,
      earliestDate,
      coveredPositionsCount: flows.length,
      eligibleMarketValueEuro,
      eligibleCostBasisEuro,
    };
  }

  // Hybrid Newton-Raphson + Bisektion (garantierte Konvergenz)
  let r = Math.min(
    high,
    Math.max(low, eligibleMarketValueEuro / eligibleCostBasisEuro - 1)
  );
  for (let iter = 0; iter < 60; iter += 1) {
    const val = evalEndDiff(r);
    if (Math.abs(val) < 1e-7) break;
    if (val < 0) {
      low = r;
    } else {
      high = r;
    }
    const deriv = evalEndDeriv(r);
    if (deriv > 1e-9) {
      const newtonNext = r - val / deriv;
      if (newtonNext > low && newtonNext < high) {
        r = newtonNext;
        continue;
      }
    }
    r = 0.5 * (low + high);
  }

  const clampedPct = Math.min(500, Math.max(-99, r * 100));
  return {
    izfPct: Math.round(clampedPct * 100) / 100,
    earliestDate,
    coveredPositionsCount: flows.length,
    eligibleMarketValueEuro,
    eligibleCostBasisEuro,
  };
}

export interface PortfolioTtwrorResult {
  /** Zeitgewichtete Gesamtrendite in % über gespeicherte Depot-Snapshots (null bei < 2 Ständen). */
  ttwrorPct: number | null;
  snapshotCount: number;
  fromDate: string | null;
  toDate: string | null;
}

/**
 * Berechnet die zeitgewichtete Rendite (TTWROR) über gespeicherte Snapshots mit `portfolioValueEuro > 0`
 * als Produkt der Subperioden `(V_i - DeltaCost_i) / V_{i-1}`.
 */
export function calcPortfolioTtwrorPct(
  snapshots: readonly WealthSnapshot[] | undefined | null
): PortfolioTtwrorResult {
  if (!Array.isArray(snapshots) || snapshots.length === 0) {
    return { ttwrorPct: null, snapshotCount: 0, fromDate: null, toDate: null };
  }

  const valid = snapshots
    .filter(
      (s): s is WealthSnapshot =>
        Boolean(s) &&
        typeof s.date === 'string' &&
        typeof s.portfolioValueEuro === 'number' &&
        Number.isFinite(s.portfolioValueEuro) &&
        s.portfolioValueEuro > 0
    )
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  if (valid.length < 2) {
    return {
      ttwrorPct: null,
      snapshotCount: valid.length,
      fromDate: valid[0]?.date ?? null,
      toDate: valid[0]?.date ?? null,
    };
  }

  let product = 1;
  for (let i = 1; i < valid.length; i += 1) {
    const prev = valid[i - 1];
    const curr = valid[i];
    const vPrev = prev.portfolioValueEuro!;
    const vCurr = curr.portfolioValueEuro!;
    const hasBothCosts =
      typeof prev.portfolioCostBasisEuro === 'number' &&
      Number.isFinite(prev.portfolioCostBasisEuro) &&
      typeof curr.portfolioCostBasisEuro === 'number' &&
      Number.isFinite(curr.portfolioCostBasisEuro);
    const deltaCost = hasBothCosts
      ? curr.portfolioCostBasisEuro! - prev.portfolioCostBasisEuro!
      : 0;
    const subFactor = Math.max(0.01, (vCurr - deltaCost) / Math.max(1, vPrev));
    product *= subFactor;
  }

  const rawPct = Math.min(5000, Math.max(-99.9, (product - 1) * 100));
  return {
    ttwrorPct: Math.round(rawPct * 100) / 100,
    snapshotCount: valid.length,
    fromDate: valid[0].date,
    toDate: valid[valid.length - 1].date,
  };
}

/**
 * Automatische doppelzählungsfreie Synchronisation:
 * - Sobald eine Gruppe >= 1 Position (> 0 €) erhält (und nicht explizit pausiert ist bzw. vorher leer war),
 *   schaltet `syncGroups[group]` automatisch auf `true` und sichert beim ersten Mal `preSyncBackupWealthItems`.
 * - Fällt eine Gruppe auf 0 Positionen / 0 € zurück, schaltet `syncGroups[group]` automatisch auf `false`
 *   und stellt die ursprünglichen Fundament-Einträge dieser Gruppe wieder her.
 */
export function reconcileAutoSyncPortfolio(
  prevPort: PortfolioState,
  nextPort: PortfolioState,
  currentWealth: WealthItem[],
  opts?: { forceEnableGroup?: PortfolioSyncGroup }
): { portfolioState: PortfolioState; wealthItems: WealthItem[]; hasActiveSync: boolean } {
  const syncTargets: PortfolioSyncGroup[] = [
    'etfs',
    'einzelaktien',
    'krypto',
    'edelmetalle',
  ];

  const prevAgg = aggregatePortfolio(prevPort);
  const nextAgg = aggregatePortfolio(nextPort);

  const countByGrp = (
    list: readonly PortfolioPosition[]
  ): Record<PortfolioSyncGroup, number> => {
    const counts: Record<PortfolioSyncGroup, number> = {
      etfs: 0,
      einzelaktien: 0,
      krypto: 0,
      edelmetalle: 0,
    };
    for (const p of list) {
      if (
        p.wealthGroup === 'etfs' ||
        p.wealthGroup === 'einzelaktien' ||
        p.wealthGroup === 'krypto' ||
        p.wealthGroup === 'edelmetalle'
      ) {
        counts[p.wealthGroup] += 1;
      }
    }
    return counts;
  };

  const prevCounts = countByGrp(prevPort.positions);
  const nextCounts = countByGrp(nextPort.positions);

  const nextSync = { ...nextPort.syncGroups };
  const nextPaused: Partial<Record<PortfolioSyncGroup | 'reserve', boolean>> = {
    ...(nextPort.syncPausedGroups ?? {}),
  };
  const deactivatedGroups: (PortfolioSyncGroup | 'reserve')[] = [];

  for (const grp of syncTargets) {
    const hasValueNow = nextCounts[grp] > 0 && nextAgg.byGroup[grp] > 0;
    const hadValueBefore = prevCounts[grp] > 0 && prevAgg.byGroup[grp] > 0;

    if (!hasValueNow) {
      if (nextSync[grp] || prevPort.syncGroups[grp]) {
        deactivatedGroups.push(grp);
      }
      nextSync[grp] = false;
      delete nextPaused[grp];
      continue;
    }

    if (opts?.forceEnableGroup === grp) {
      nextSync[grp] = true;
      delete nextPaused[grp];
      continue;
    }

    // Erste Position in dieser Gruppe oder neue Position bei nicht pausierter Gruppe -> Auto-Sync ein!
    if (!hadValueBefore) {
      nextSync[grp] = true;
      delete nextPaused[grp];
    } else if (!nextPaused[grp] && nextCounts[grp] > prevCounts[grp]) {
      nextSync[grp] = true;
    }
  }

  // Reserve-Gruppe bei Leerung ebenfalls bereinigen (manuelles Tagesgeld bleibt stets unangetastet!)
  if (prevAgg.byGroup.reserve > 0 && nextAgg.byGroup.reserve <= 0) {
    deactivatedGroups.push('reserve');
    delete nextPaused.reserve;
  }

  const anyNowActive =
    syncTargets.some((g) => nextSync[g]) ||
    (nextAgg.byGroup.reserve > 0 && !nextPaused.reserve);
  const existingBackup =
    nextPort.preSyncBackupWealthItems ?? prevPort.preSyncBackupWealthItems;

  let nextBackup: WealthItem[] | null = existingBackup;
  if (anyNowActive && nextBackup === null) {
    nextBackup = currentWealth
      .filter((it) => !it.id.startsWith('wi-sync-'))
      .map((it) => ({ ...it }));
  }

  // KRITISCHER BUGFIX: Niemals blind `existingBackup` über ganz Tab 01 zurückspielen!
  // Nur die deaktivierten Depot-Gruppen bereinigen/wiederherstellen, damit spätere Änderungen
  // an Notgroschen, Reserve, Immobilie, Altersvorsorge und Schulden zu 100 % erhalten bleiben!
  let baseWealth =
    deactivatedGroups.length > 0
      ? restoreUnsyncedDepotGroupsOnly(
          currentWealth,
          existingBackup,
          deactivatedGroups
        )
      : currentWealth;

  if (!anyNowActive) {
    const remainingSyncGroups = syncTargets.filter(
      (g) => !deactivatedGroups.includes(g)
    );
    if (baseWealth.some((it) => it.id.startsWith('wi-sync-'))) {
      baseWealth = restoreUnsyncedDepotGroupsOnly(
        baseWealth,
        existingBackup,
        [...remainingSyncGroups, 'reserve']
      );
    }
    nextBackup = null;
  }

  const effectivePort: PortfolioState = {
    ...nextPort,
    syncGroups: nextSync,
    syncPausedGroups:
      Object.keys(nextPaused).length > 0 ? nextPaused : undefined,
    preSyncBackupWealthItems: nextBackup,
  };

  const hadSyncStubs = baseWealth.some((it) => it.id.startsWith('wi-sync-'));
  const nextWealthItems =
    anyNowActive || hadSyncStubs
      ? applyPortfolioSyncToWealthItems(baseWealth, effectivePort)
      : baseWealth;

  return {
    portfolioState: effectivePort,
    wealthItems: nextWealthItems,
    hasActiveSync: anyNowActive || hadSyncStubs,
  };
}
