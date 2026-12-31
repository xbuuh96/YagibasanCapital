import { getLocalTodayIso } from '../dateUtils';
import { getCatalogAssetById } from './catalog';
import type {
  CatalogAsset,
  PortfolioAutoSnapshot,
  PortfolioCurrency,
  PortfolioPosition,
  PortfolioState,
  PortfolioTradeEvent,
  PortfolioTransaction,
  PortfolioTransferredLotSnapshot,
} from './types';

export const ABGELTUNGSTEUER_RATE = 0.26375; // 25 % KapESt + 5,5 % SolZ (ohne KiSt)
export const EQUITY_ETF_TFS_PCT = 30;
export const MIXED_FUND_TFS_PCT = 15;
export const SECTION_23_LIMIT_EUR = 1000;

export type TaxBucketKind =
  | 'equity_etf'
  | 'mixed_fund'
  | 'other_fund'
  | 'single_stock'
  | 'section23_crypto'
  | 'section23_metal'
  | 'other';

export interface AssetTaxProfile {
  bucket: TaxBucketKind;
  label: string;
  teilfreistellungPct: number;
  /** Modell-Abgeltungsteuersatz inkl. Soli nach Teilfreistellung (0 bei § 23 EStG). */
  effectiveModelRate: number;
  isSection23: boolean;
}

export interface OpenFifoLot {
  lotId: string;
  sourceTxId: string;
  positionId: string;
  accountId: string;
  /** Ursprüngliches Kaufdatum (bleibt nach Split & Depotübertrag unverändert!). */
  purchaseDate: string;
  seq: number;
  remainingQty: number;
  originalQty: number;
  currency: PortfolioCurrency;
  unitPriceOriginalExFee: number;
  fxRateAtBuy: number;
  /** Offene Brutto-Anschaffungskosten in EUR (ohne Kaufgebühr), anteilig reduziert. */
  openGrossCostEur: number;
  /** Offene anteilige Kaufnebenkosten in EUR (werden bei Teilverkauf/Split/Übertrag mitgeführt). */
  openBuyFeeEur: number;
  /** Effektiver EUR-Einstand pro Stück inkl. anteiliger Kaufnebenkosten. */
  unitCostEur: number;
  missingCostBasis: boolean;
  migrated: boolean;
  fxEstimatedOnMigration: boolean;
  transferredFromAccountId?: string;
}

export interface RealizedSaleSlice {
  txId: string;
  date: string;
  lotId: string;
  purchaseDate: string;
  quantity: number;
  grossProceedsEur: number;
  sellFeeEur: number;
  grossCostEur: number;
  buyFeeEur: number;
  realizedGainPreTaxEur: number;
  priceGainEur: number;
  fxGainEur: number;
  holdingDays: number;
  isTaxFreeSection23: boolean;
  modelTaxEur: number;
  missingCostBasis: boolean;
}

export interface PositionDividendSummary {
  grossEur: number;
  withholdingTaxEur: number;
  domesticTaxEur: number;
  totalTaxEur: number;
  netEur: number;
  count: number;
}

export interface PositionLedgerSummary {
  positionId: string;
  accountId: string;
  openLots: OpenFifoLot[];
  openUnits: number;
  hasKnownCostBasis: boolean;
  hasMissingCostBasisLot: boolean;
  hasMigratedLot: boolean;
  hasEstimatedFxLot: boolean;
  openGrossCostEur: number;
  /** Offene anteilige Kaufnebenkosten in EUR (bei Teilverkäufen/Splits anteilig mitgeführt). */
  openBuyFeesEur: number;
  openCostBasisEur: number;
  avgBuyPriceEur: number | null;
  avgBuyPriceOriginal: number | null;
  dominantBuyCurrency: PortfolioCurrency;
  earliestOpenPurchaseDate: string | null;
  earliestAnyBuyDate: string | null;
  marketValueEur: number;
  unrealizedGainEur: number | null;
  unrealizedGainPct: number | null;
  /** Additiver Kursanteil am offenen Buchgewinn in EUR (ohne Gebühren). */
  unrealizedPriceGainEur: number | null;
  /** Additiver Währungsanteil am offenen Buchgewinn in EUR. */
  unrealizedFxGainEur: number | null;
  realizedSlices: RealizedSaleSlice[];
  realizedGainPreTaxEur: number;
  realizedPriceGainEur: number;
  realizedFxGainEur: number;
  realizedBuyFeesEur: number;
  realizedSellFeesEur: number;
  realizedTaxPaidEur: number;
  realizedModelTaxEur: number;
  realizedGainAfterTaxEur: number;
  dividends: PositionDividendSummary;
  totalFeesPaidEur: number;
  totalTaxesPaidEur: number;
  totalReturnPreTaxEur: number | null;
  totalReturnAfterTaxEur: number | null;
  /** Gesamter investierter Einstand inkl. bereits verkaufter Käufe für sinnvolle Total-Return-%. */
  cumulativeInvestedEur: number;
  oversellWarningQty: number;
  hasTransactions: boolean;
}

export interface PortfolioLedgerReport {
  byPosition: Map<string, PositionLedgerSummary>;
  openUnitsTotal: number;
  totalMarketValueEur: number;
  totalOpenCostBasisEur: number;
  totalUnrealizedGainEur: number;
  totalRealizedGainPreTaxEur: number;
  totalRealizedTaxPaidEur: number;
  totalDividendsGrossEur: number;
  totalDividendsWithholdingEur: number;
  totalDividendsDomesticTaxEur: number;
  totalDividendsNetEur: number;
  totalFeesPaidEur: number;
  totalReturnPreTaxEur: number;
  totalReturnAfterTaxEur: number;
  hasAnyRealizedOrDividend: boolean;
}

export interface LedgerTtwrorPoint {
  key: string;
  ts: string;
  date: string;
  totalValueEuro: number;
  totalCostBasisEuro: number;
  stepCashflowEuro: number;
  stepDividendEuro: number;
  cumReturnPct: number;
  cumGainEuro: number;
}

export interface LedgerTtwrorResult {
  points: LedgerTtwrorPoint[];
  ttwrorPct: number | null;
  periodEur: number;
  snapshotCount: number;
  distinctDateCount: number;
  fromDate: string | null;
  toDate: string | null;
}

export interface LedgerXirrResult {
  izfPct: number | null;
  earliestDate: string | null;
  cashflowCount: number;
  coveredPositionsCount: number;
  eligibleMarketValueEuro: number;
  eligibleCostBasisEuro: number;
}

export interface LatentTaxBucketBreakdown {
  bucket: TaxBucketKind;
  label: string;
  teilfreistellungPct: number;
  isSection23: boolean;
  marketValueEur: number;
  costBasisEur: number;
  positiveGainEur: number;
  unrealizedLossEur: number;
  /** Bei § 23 EStG: Kursgewinn aus Tranchen mit Haltedauer > 1 Jahr (steuerfrei). */
  section23TaxFreeGainEur: number;
  /** Bei § 23 EStG: Kursgewinn aus Tranchen mit Haltedauer <= 1 Jahr (steuerpflichtig). */
  section23ShortTermGainEur: number;
  modelLatentTaxEur: number;
  positionsCount: number;
}

export interface PortfolioLatentTaxSummary {
  buckets: LatentTaxBucketBreakdown[];
  totalMarketValueEur: number;
  totalCostBasisEur: number;
  totalPositiveGainEur: number;
  totalUnrealizedLossEur: number;
  totalModelLatentTaxEur: number;
  missingCostBasisPositionsCount: number;
  /** Effektiver gewichteter positiver Gewinnanteil über alle Töpfe (mit Transparenz-Hinweis bei Verlusten). */
  positiveGainSharePct: number;
  hasCrossBucketLosses: boolean;
  /** Klassischer ETF-spezifischer Gewinnanteil für den Slider in Tab 12 (0–100 %). */
  etfGainSharePct: number | null;
}

export function getFxRateToEur(
  currency: PortfolioCurrency,
  fxUsdToEur: number
): number {
  if (currency === 'EUR') return 1;
  if (currency === 'USD') {
    return typeof fxUsdToEur === 'number' &&
      Number.isFinite(fxUsdToEur) &&
      fxUsdToEur > 0
      ? fxUsdToEur
      : 0.92;
  }
  // CHF/GBP besitzen noch keinen separaten Live-FX-Slot im PortfolioState;
  // historische Transaktionen speichern stets ihren eigenen exakten fxRateToEur.
  return 1;
}

export function parseIsoDateUtcMs(iso: string | undefined): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return null;
  }
  const ms = Date.UTC(y, m - 1, d);
  return Number.isFinite(ms) ? ms : null;
}

export function calcHoldingDays(
  purchaseDateIso: string,
  refDateIso: string
): number {
  const start = parseIsoDateUtcMs(purchaseDateIso);
  const end = parseIsoDateUtcMs(refDateIso);
  if (start === null || end === null) return 0;
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

/** Exakte § 23 EStG Ein-Jahres-Frist: > 1 volles Kalenderjahr nach Anschaffungstag. */
export function isHeldOverOneYear(
  purchaseDateIso: string,
  refDateIso: string
): boolean {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDateIso) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(refDateIso)
  ) {
    return false;
  }
  const [y, m, d] = purchaseDateIso.split('-').map(Number);
  const annivYear = y + 1;
  const maxDay = new Date(Date.UTC(annivYear, m, 0)).getUTCDate();
  const annivDay = Math.min(d, maxDay);
  const annivIso = `${String(annivYear).padStart(4, '0')}-${String(m).padStart(
    2,
    '0'
  )}-${String(annivDay).padStart(2, '0')}`;
  return refDateIso > annivIso;
}

export function roundHalfUpCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + (value >= 0 ? 1e-9 : -1e-9)) * 100) / 100;
}

export function getTaxProfileForAsset(
  pos: Pick<PortfolioPosition, 'wealthGroup' | 'isin' | 'customIsin' | 'customName'>,
  asset?: CatalogAsset
): AssetTaxProfile {
  const effectiveIsin = (pos.isin ?? asset?.isin ?? pos.customIsin ?? '').trim();
  const lowerName = (asset?.name ?? pos.customName ?? '').toLowerCase();

  if (pos.wealthGroup === 'krypto' || asset?.kind === 'crypto') {
    // Physisch/direkt gehaltene Krypto-Coins (ohne Börsen-ISIN) fallen unter § 23 EStG.
    // Krypto-ETPs mit ISIN sind je nach Auslieferungsanspruch ein Einzelfall; im Modell
    // weisen wir ohne ISIN klar § 23 EStG aus, mit ISIN ebenso als Modellhinweis.
    return {
      bucket: 'section23_crypto',
      label: effectiveIsin ? 'Krypto-ETP (§ 23 / Einzelfall)' : 'Krypto (§ 23 EStG)',
      teilfreistellungPct: 0,
      effectiveModelRate: 0,
      isSection23: true,
    };
  }

  if (pos.wealthGroup === 'edelmetalle' || asset?.kind === 'metal') {
    if (!effectiveIsin) {
      return {
        bucket: 'section23_metal',
        label: 'Physisches Edelmetall (§ 23 EStG)',
        teilfreistellungPct: 0,
        effectiveModelRate: 0,
        isSection23: true,
      };
    }
    return {
      bucket: 'section23_metal',
      label: 'Edelmetall-ETC (Einzelfall § 23 EStG)',
      teilfreistellungPct: 0,
      effectiveModelRate: 0,
      isSection23: true,
    };
  }

  if (
    pos.wealthGroup === 'einzelaktien' ||
    asset?.kind === 'stock_us' ||
    asset?.kind === 'stock_eu'
  ) {
    return {
      bucket: 'single_stock',
      label: 'Einzelaktien (0 % TFS)',
      teilfreistellungPct: 0,
      effectiveModelRate: ABGELTUNGSTEUER_RATE,
      isSection23: false,
    };
  }

  const isMoneyMarketOrBond =
    pos.wealthGroup === 'reserve' ||
    /overnight|geldmarkt|money\s*market|treasury|bond|anleihe|renten|xeon|dbx0an/i.test(
      lowerName
    );
  if (isMoneyMarketOrBond) {
    return {
      bucket: 'other_fund',
      label: 'Geldmarkt-/Rentenfonds (0 % TFS)',
      teilfreistellungPct: 0,
      effectiveModelRate: ABGELTUNGSTEUER_RATE,
      isSection23: false,
    };
  }

  if (/mischfonds|multi[-\s]?asset|balanced|lifestrategy\s*[246]0/i.test(lowerName)) {
    return {
      bucket: 'mixed_fund',
      label: 'Mischfonds (15 % TFS)',
      teilfreistellungPct: MIXED_FUND_TFS_PCT,
      effectiveModelRate: (26375 * (100 - MIXED_FUND_TFS_PCT)) / 10_000_000,
      isSection23: false,
    };
  }

  return {
    bucket: 'equity_etf',
    label: 'Aktien-ETFs (30 % TFS)',
    teilfreistellungPct: EQUITY_ETF_TFS_PCT,
    effectiveModelRate: (26375 * (100 - EQUITY_ETF_TFS_PCT)) / 10_000_000,
    isSection23: false,
  };
}

export function sortTransactionsChronologically(
  txs: readonly PortfolioTransaction[]
): PortfolioTransaction[] {
  return [...txs].sort((a, b) => {
    const dCmp = a.date.localeCompare(b.date);
    if (dCmp !== 0) return dCmp;
    const seqCmp = (a.seq ?? 0) - (b.seq ?? 0);
    if (seqCmp !== 0) return seqCmp;
    const tsCmp = (a.ts ?? a.createdAt ?? '').localeCompare(
      b.ts ?? b.createdAt ?? ''
    );
    if (tsCmp !== 0) return tsCmp;
    return a.id.localeCompare(b.id);
  });
}

function sortOpenLotsFifo(lots: OpenFifoLot[]): void {
  // Immer strikt nach ursprünglichem Kaufdatum sortieren — zwingend auch nach Depotübertrag!
  lots.sort((a, b) => {
    const dCmp = a.purchaseDate.localeCompare(b.purchaseDate);
    if (dCmp !== 0) return dCmp;
    const sCmp = a.seq - b.seq;
    if (sCmp !== 0) return sCmp;
    return a.lotId.localeCompare(b.lotId);
  });
}

export function getNextTxSeq(
  transactions: readonly PortfolioTransaction[] | undefined,
  dateIso: string
): number {
  if (!transactions || transactions.length === 0) return 1;
  let maxSeq = 0;
  for (const tx of transactions) {
    if (tx.date === dateIso && (tx.seq ?? 0) > maxSeq) {
      maxSeq = tx.seq;
    }
  }
  return maxSeq + 1;
}

export function makeTxId(prefix = 'tx'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

/**
 * Erzeugt eine verlustfreie Eröffnungsbuchung (`migrated: true`) für Altbestände ohne Ledger.
 * - Fehlender Einstand wird NIEMALS als 0 € erfunden (`missingCostBasis: true`).
 * - Fremdwährungs-Altbestände frieren den gespeicherten FX-Kurs als Startreferenz ein (`fxEstimatedOnMigration: true`).
 */
export function buildMigratedOpeningTransaction(
  pos: PortfolioPosition,
  fxUsdToEur: number,
  fxSource: PortfolioState['fxSource'],
  todayIso: string = getLocalTodayIso()
): PortfolioTransaction | null {
  const isLump = pos.inputMode === 'lumpSum';
  const qty = isLump
    ? typeof pos.lumpSumValueEuro === 'number' && pos.lumpSumValueEuro > 0
      ? 1
      : 0
    : typeof pos.units === 'number' && Number.isFinite(pos.units) && pos.units > 0
      ? pos.units
      : 0;

  if (qty <= 0) return null;

  const currency: PortfolioCurrency = isLump ? 'EUR' : pos.buyCurrency || 'EUR';
  const fxRateToEur =
    currency === 'EUR' ? 1 : getFxRateToEur(currency, fxUsdToEur);

  const hasKnownCost = isLump
    ? typeof pos.lumpSumCostEuro === 'number' &&
      Number.isFinite(pos.lumpSumCostEuro) &&
      pos.lumpSumCostEuro > 0
    : typeof pos.avgBuyPrice === 'number' &&
      Number.isFinite(pos.avgBuyPrice) &&
      pos.avgBuyPrice > 0;

  const priceOriginal = hasKnownCost
    ? isLump
      ? pos.lumpSumCostEuro!
      : pos.avgBuyPrice!
    : 0;
  const grossAmountEur = hasKnownCost
    ? isLump
      ? pos.lumpSumCostEuro!
      : qty * pos.avgBuyPrice! * fxRateToEur
    : 0;

  const fxEstimatedOnMigration =
    currency !== 'EUR' || (pos.priceCurrency !== 'EUR' && fxSource === 'default');

  const dateIso =
    pos.firstBuyDate && /^\d{4}-\d{2}-\d{2}$/.test(pos.firstBuyDate)
      ? pos.firstBuyDate
      : pos.lastUpdatedAt && /^\d{4}-\d{2}-\d{2}$/.test(pos.lastUpdatedAt)
        ? pos.lastUpdatedAt.slice(0, 10)
        : todayIso;

  return {
    id: `tx-mig-${pos.id}`,
    positionId: pos.id,
    accountId: pos.accountId,
    type: 'buy',
    date: dateIso,
    seq: 0,
    createdAt: new Date().toISOString(),
    quantity: Math.round(qty * 1_000_000) / 1_000_000,
    priceOriginal: Math.round(priceOriginal * 10000) / 10000,
    currency,
    fxRateToEur: Math.round(fxRateToEur * 1_000_000) / 1_000_000,
    grossAmountEur: Math.round(grossAmountEur * 100) / 100,
    feeEur: 0,
    taxEur: 0,
    origin: 'migrated',
    migrated: true,
    ...(hasKnownCost ? {} : { missingCostBasis: true }),
    ...(fxEstimatedOnMigration ? { fxEstimatedOnMigration: true } : {}),
    note: hasKnownCost
      ? fxEstimatedOnMigration
        ? 'Automatisch aus Bestand übernommen (Wechselkurs bei Übernahme geschätzt)'
        : 'Automatisch aus Bestand übernommen'
      : 'Automatisch aus Bestand übernommen (Einstand fehlt — bitte ergänzen)',
  };
}

/**
 * Migriert bestehende Positionen ohne Ledger-Einträge verlustfrei in `transactions`.
 * Bestehende Transaktionen werden niemals verändert oder auf 500 Einträge gekappt.
 */
export function migratePositionsToLedger(
  state: PortfolioState,
  todayIso: string = getLocalTodayIso()
): PortfolioTransaction[] {
  const existing = Array.isArray(state.transactions)
    ? [...state.transactions]
    : [];
  const positionsWithTx = new Set<string>();
  for (const tx of existing) {
    positionsWithTx.add(tx.positionId);
  }

  for (const pos of state.positions) {
    if (positionsWithTx.has(pos.id)) continue;
    if (pos.isClosed) continue;
    const mig = buildMigratedOpeningTransaction(
      pos,
      state.fxUsdToEur,
      state.fxSource,
      todayIso
    );
    if (mig) {
      existing.push(mig);
      positionsWithTx.add(pos.id);
    }
  }

  return sortTransactionsChronologically(existing);
}

function getCurrentPriceInfoInEur(
  pos: PortfolioPosition,
  fxUsdToEur: number
): { currentPriceEur: number; marketValueEur: number; hasCurrentPrice: boolean } {
  if (pos.inputMode === 'lumpSum') {
    const mv =
      typeof pos.lumpSumValueEuro === 'number' &&
      Number.isFinite(pos.lumpSumValueEuro) &&
      pos.lumpSumValueEuro > 0
        ? pos.lumpSumValueEuro
        : 0;
    return {
      currentPriceEur: mv,
      marketValueEur: mv,
      hasCurrentPrice: mv > 0,
    };
  }
  const units =
    typeof pos.units === 'number' && Number.isFinite(pos.units) && pos.units > 0
      ? pos.units
      : 0;
  const price =
    typeof pos.currentPrice === 'number' &&
    Number.isFinite(pos.currentPrice) &&
    pos.currentPrice > 0
      ? pos.currentPrice
      : 0;
  const fx = getFxRateToEur(pos.priceCurrency, fxUsdToEur);
  const priceEur = price * fx;
  return {
    currentPriceEur: priceEur,
    marketValueEur: units * priceEur,
    hasCurrentPrice: price > 0,
  };
}

/**
 * Berechnet für eine einzelne Position deterministisch alle FIFO-Tranchen,
 * historischen FX-Effekte, realisierten Gewinne/Verluste und Dividenden.
 */
export function computePositionLedgerSummary(
  pos: PortfolioPosition,
  allTransactions: readonly PortfolioTransaction[],
  fxUsdToEur: number,
  asset?: CatalogAsset
): PositionLedgerSummary {
  const effectiveAsset = asset ?? getCatalogAssetById(pos.catalogId);
  const taxProfile = getTaxProfileForAsset(pos, effectiveAsset);
  const posTxs = sortTransactionsChronologically(
    allTransactions.filter((tx) => tx.positionId === pos.id)
  );

  const openLots: OpenFifoLot[] = [];
  const realizedSlices: RealizedSaleSlice[] = [];
  let realizedGainPreTaxEur = 0;
  let realizedPriceGainEur = 0;
  let realizedFxGainEur = 0;
  let realizedBuyFeesEur = 0;
  let realizedSellFeesEur = 0;
  let realizedTaxPaidEur = 0;
  let realizedModelTaxEur = 0;
  let cumulativeInvestedEur = 0;
  let oversellWarningQty = 0;
  let earliestAnyBuyDate: string | null = null;

  const dividends: PositionDividendSummary = {
    grossEur: 0,
    withholdingTaxEur: 0,
    domesticTaxEur: 0,
    totalTaxEur: 0,
    netEur: 0,
    count: 0,
  };

  for (const tx of posTxs) {
    if (tx.type === 'buy' || tx.type === 'savings_plan') {
      const qty = Math.max(0, Number.isFinite(tx.quantity) ? tx.quantity : 0);
      if (qty <= 0) continue;
      const fx =
        tx.currency === 'EUR'
          ? 1
          : Number.isFinite(tx.fxRateToEur) && tx.fxRateToEur > 0
            ? tx.fxRateToEur
            : getFxRateToEur(tx.currency, fxUsdToEur);
      const isMissing = Boolean(tx.missingCostBasis);
      const grossEur = isMissing ? 0 : Math.max(0, tx.grossAmountEur || 0);
      const feeEur = Math.max(0, tx.feeEur || 0);
      const unitPriceOrig =
        tx.priceOriginal > 0
          ? tx.priceOriginal
          : !isMissing && qty > 0 && fx > 0
            ? grossEur / (qty * fx)
            : 0;

      if (!isMissing) {
        cumulativeInvestedEur += grossEur + feeEur;
      }
      if (earliestAnyBuyDate === null || tx.date < earliestAnyBuyDate) {
        earliestAnyBuyDate = tx.date;
      }

      openLots.push({
        lotId: tx.id,
        sourceTxId: tx.id,
        positionId: pos.id,
        accountId: pos.accountId,
        purchaseDate: tx.date,
        seq: tx.seq ?? 0,
        remainingQty: qty,
        originalQty: qty,
        currency: tx.currency,
        unitPriceOriginalExFee: unitPriceOrig,
        fxRateAtBuy: fx,
        openGrossCostEur: grossEur,
        openBuyFeeEur: feeEur,
        unitCostEur: isMissing ? 0 : (grossEur + feeEur) / qty,
        missingCostBasis: isMissing,
        migrated: Boolean(tx.migrated),
        fxEstimatedOnMigration: Boolean(tx.fxEstimatedOnMigration),
      });
      sortOpenLotsFifo(openLots);
    } else if (tx.type === 'split') {
      const num = tx.splitRatioNumerator ?? 0;
      const den = tx.splitRatioDenominator ?? 1;
      const ratio = den > 0 ? num / den : 0;
      if (Number.isFinite(ratio) && ratio > 0 && Math.abs(ratio - 1) > 1e-9) {
        for (const lot of openLots) {
          lot.remainingQty *= ratio;
          lot.originalQty *= ratio;
          lot.unitPriceOriginalExFee /= ratio;
          lot.unitCostEur =
            lot.missingCostBasis || lot.remainingQty <= 0
              ? 0
              : (lot.openGrossCostEur + lot.openBuyFeeEur) / lot.remainingQty;
        }
      }
    } else if (tx.type === 'transfer_in') {
      if (Array.isArray(tx.transferredLots) && tx.transferredLots.length > 0) {
        tx.transferredLots.forEach((snap, idx) => {
          const qty = Math.max(0, snap.quantity);
          if (qty <= 0) return;
          openLots.push({
            lotId: `${tx.id}-l${idx}`,
            sourceTxId: tx.id,
            positionId: pos.id,
            accountId: pos.accountId,
            // Ursprüngliches Kaufdatum zwingend beibehalten!
            purchaseDate: snap.purchaseDate,
            seq: snap.seq,
            remainingQty: qty,
            originalQty: qty,
            currency: snap.currency,
            unitPriceOriginalExFee: snap.unitPriceOriginalExFee,
            fxRateAtBuy: snap.fxRateAtBuy,
            openGrossCostEur: snap.openGrossCostEur,
            openBuyFeeEur: snap.openBuyFeeEur,
            unitCostEur: snap.missingCostBasis
              ? 0
              : (snap.openGrossCostEur + snap.openBuyFeeEur) / qty,
            missingCostBasis: Boolean(snap.missingCostBasis),
            migrated: Boolean(snap.migrated),
            fxEstimatedOnMigration: Boolean(snap.fxEstimatedOnMigration),
            transferredFromAccountId: tx.counterpartyAccountId,
          });
          if (!snap.missingCostBasis) {
            cumulativeInvestedEur += snap.openGrossCostEur + snap.openBuyFeeEur;
          }
          if (
            earliestAnyBuyDate === null ||
            snap.purchaseDate < earliestAnyBuyDate
          ) {
            earliestAnyBuyDate = snap.purchaseDate;
          }
        });
        sortOpenLotsFifo(openLots);
      } else {
        // Fallback, falls ein einfacher manueller transfer_in ohne Tranchen-Snapshot importiert wurde
        const qty = Math.max(0, tx.quantity);
        if (qty > 0) {
          const isMissing = Boolean(tx.missingCostBasis);
          const grossEur = isMissing ? 0 : Math.max(0, tx.grossAmountEur || 0);
          const feeEur = Math.max(0, tx.feeEur || 0);
          const fx =
            tx.currency === 'EUR'
              ? 1
              : tx.fxRateToEur > 0
                ? tx.fxRateToEur
                : getFxRateToEur(tx.currency, fxUsdToEur);
          openLots.push({
            lotId: tx.id,
            sourceTxId: tx.id,
            positionId: pos.id,
            accountId: pos.accountId,
            purchaseDate: tx.date,
            seq: tx.seq ?? 0,
            remainingQty: qty,
            originalQty: qty,
            currency: tx.currency,
            unitPriceOriginalExFee:
              tx.priceOriginal > 0
                ? tx.priceOriginal
                : qty > 0 && fx > 0
                  ? grossEur / (qty * fx)
                  : 0,
            fxRateAtBuy: fx,
            openGrossCostEur: grossEur,
            openBuyFeeEur: feeEur,
            unitCostEur: isMissing ? 0 : (grossEur + feeEur) / qty,
            missingCostBasis: isMissing,
            migrated: Boolean(tx.migrated),
            fxEstimatedOnMigration: Boolean(tx.fxEstimatedOnMigration),
            transferredFromAccountId: tx.counterpartyAccountId,
          });
          if (!isMissing) cumulativeInvestedEur += grossEur + feeEur;
          sortOpenLotsFifo(openLots);
        }
      }
    } else if (tx.type === 'transfer_out') {
      sortOpenLotsFifo(openLots);
      let remToTransfer = Math.max(0, tx.quantity);
      while (remToTransfer > 1e-8 && openLots.length > 0) {
        const lot = openLots[0];
        const take = Math.min(lot.remainingQty, remToTransfer);
        const frac = lot.remainingQty > 0 ? take / lot.remainingQty : 0;
        const grossCostSlice = lot.openGrossCostEur * frac;
        const buyFeeSlice = lot.openBuyFeeEur * frac;
        if (!lot.missingCostBasis) {
          cumulativeInvestedEur = Math.max(
            0,
            cumulativeInvestedEur - (grossCostSlice + buyFeeSlice)
          );
        }
        lot.remainingQty -= take;
        lot.openGrossCostEur = Math.max(0, lot.openGrossCostEur - grossCostSlice);
        lot.openBuyFeeEur = Math.max(0, lot.openBuyFeeEur - buyFeeSlice);
        if (lot.remainingQty <= 1e-8) {
          openLots.shift();
        } else {
          lot.unitCostEur = lot.missingCostBasis
            ? 0
            : (lot.openGrossCostEur + lot.openBuyFeeEur) / lot.remainingQty;
        }
        remToTransfer -= take;
      }
      if (remToTransfer > 1e-6) {
        oversellWarningQty += remToTransfer;
      }
    } else if (tx.type === 'sell') {
      sortOpenLotsFifo(openLots);
      const sellQty = Math.max(0, tx.quantity);
      if (sellQty <= 0) continue;
      const sellGrossEur = Math.max(0, tx.grossAmountEur || 0);
      const sellFeeEur = Math.max(0, tx.feeEur || 0);
      const sellTaxPaidEur =
        Math.max(0, tx.taxEur || 0) + Math.max(0, tx.withholdingTaxEur || 0);
      realizedTaxPaidEur += sellTaxPaidEur;

      let remToSell = sellQty;
      const fxSell =
        tx.currency === 'EUR'
          ? 1
          : tx.fxRateToEur > 0
            ? tx.fxRateToEur
            : getFxRateToEur(tx.currency, fxUsdToEur);

      while (remToSell > 1e-8 && openLots.length > 0) {
        const lot = openLots[0];
        const take = Math.min(lot.remainingQty, remToSell);
        const lotFrac = lot.remainingQty > 0 ? take / lot.remainingQty : 0;
        const sellFrac = sellQty > 0 ? take / sellQty : 0;

        const grossCostSliceEur = lot.openGrossCostEur * lotFrac;
        const buyFeeSliceEur = lot.openBuyFeeEur * lotFrac;
        const grossProceedsSliceEur = sellGrossEur * sellFrac;
        const sellFeeSliceEur = sellFeeEur * sellFrac;

        const holdingDays = calcHoldingDays(lot.purchaseDate, tx.date);
        const isTaxFreeSection23 =
          taxProfile.isSection23 && isHeldOverOneYear(lot.purchaseDate, tx.date);

        let sliceGain = 0;
        let slicePriceGain = 0;
        let sliceFxGain = 0;
        let sliceModelTax = 0;

        if (!lot.missingCostBasis) {
          sliceGain =
            grossProceedsSliceEur -
            sellFeeSliceEur -
            (grossCostSliceEur + buyFeeSliceEur);

          if (lot.currency === tx.currency && lot.currency !== 'EUR') {
            const pSellOrig =
              tx.priceOriginal > 0
                ? tx.priceOriginal
                : sellQty > 0 && fxSell > 0
                  ? sellGrossEur / (sellQty * fxSell)
                  : 0;
            slicePriceGain =
              take * (pSellOrig - lot.unitPriceOriginalExFee) * lot.fxRateAtBuy;
            sliceFxGain = take * pSellOrig * (fxSell - lot.fxRateAtBuy);
          } else {
            slicePriceGain =
              grossProceedsSliceEur - grossCostSliceEur;
            sliceFxGain = 0;
          }

          if (!taxProfile.isSection23 && sliceGain > 0) {
            sliceModelTax = sliceGain * taxProfile.effectiveModelRate;
          }

          realizedGainPreTaxEur += sliceGain;
          realizedPriceGainEur += slicePriceGain;
          realizedFxGainEur += sliceFxGain;
          realizedBuyFeesEur += buyFeeSliceEur;
          realizedSellFeesEur += sellFeeSliceEur;
          realizedModelTaxEur += sliceModelTax;
        }

        realizedSlices.push({
          txId: tx.id,
          date: tx.date,
          lotId: lot.lotId,
          purchaseDate: lot.purchaseDate,
          quantity: take,
          grossProceedsEur: grossProceedsSliceEur,
          sellFeeEur: sellFeeSliceEur,
          grossCostEur: grossCostSliceEur,
          buyFeeEur: buyFeeSliceEur,
          realizedGainPreTaxEur: sliceGain,
          priceGainEur: slicePriceGain,
          fxGainEur: sliceFxGain,
          holdingDays,
          isTaxFreeSection23,
          modelTaxEur: sliceModelTax,
          missingCostBasis: lot.missingCostBasis,
        });

        lot.remainingQty -= take;
        lot.openGrossCostEur = Math.max(0, lot.openGrossCostEur - grossCostSliceEur);
        lot.openBuyFeeEur = Math.max(0, lot.openBuyFeeEur - buyFeeSliceEur);
        if (lot.remainingQty <= 1e-8) {
          openLots.shift();
        } else {
          lot.unitCostEur = lot.missingCostBasis
            ? 0
            : (lot.openGrossCostEur + lot.openBuyFeeEur) / lot.remainingQty;
        }
        remToSell -= take;
      }

      if (remToSell > 1e-6) {
        oversellWarningQty += remToSell;
      }
    } else if (tx.type === 'dividend') {
      const gross = Math.max(0, tx.grossAmountEur || 0);
      // Strikte Trennung: Quellensteuer != deutsche KapESt/Soli/KiSt (keine Doppelzählung!)
      const withholding = Math.max(0, tx.withholdingTaxEur || 0);
      const domestic = Math.max(0, tx.taxEur || 0);
      dividends.grossEur += gross;
      dividends.withholdingTaxEur += withholding;
      dividends.domesticTaxEur += domestic;
      dividends.totalTaxEur += withholding + domestic;
      dividends.netEur += Math.max(0, gross - withholding - domestic);
      dividends.count += 1;
    }
  }

  sortOpenLotsFifo(openLots);

  const openUnits = openLots.reduce((s, l) => s + l.remainingQty, 0);
  const hasMissingCostBasisLot = openLots.some((l) => l.missingCostBasis);
  const hasMigratedLot = openLots.some((l) => l.migrated);
  const hasEstimatedFxLot = openLots.some((l) => l.fxEstimatedOnMigration);

  const knownLots = openLots.filter((l) => !l.missingCostBasis);
  const openGrossCostEur = knownLots.reduce((s, l) => s + l.openGrossCostEur, 0);
  const openBuyFeesEur = knownLots.reduce((s, l) => s + l.openBuyFeeEur, 0);
  const openCostBasisEur = openGrossCostEur + openBuyFeesEur;

  const hasKnownCostBasis =
    openLots.length > 0 && !hasMissingCostBasisLot && openCostBasisEur > 0;

  const { currentPriceEur, marketValueEur: rawMarketValue } =
    getCurrentPriceInfoInEur(pos, fxUsdToEur);

  // Wenn das Ledger echte Transaktionen führt, leitet sich der Marktwert für Stückzahl-Positionen
  // deterministisch aus openUnits ab (bei LumpSum entspricht openUnits = 1).
  const marketValueEur =
    posTxs.length === 0
      ? rawMarketValue
      : pos.inputMode === 'lumpSum'
        ? openUnits > 1e-8
          ? rawMarketValue
          : 0
        : openUnits * currentPriceEur;

  const avgBuyPriceEur =
    hasKnownCostBasis && openUnits > 0 ? openCostBasisEur / openUnits : null;

  const dominantBuyCurrency: PortfolioCurrency =
    openLots[0]?.currency ?? pos.buyCurrency ?? 'EUR';

  let avgBuyPriceOriginal: number | null = null;
  if (hasKnownCostBasis && openUnits > 0) {
    const sameCurrLots = knownLots.filter(
      (l) => l.currency === dominantBuyCurrency
    );
    const sameCurrQty = sameCurrLots.reduce((s, l) => s + l.remainingQty, 0);
    if (sameCurrQty > 0) {
      avgBuyPriceOriginal =
        sameCurrLots.reduce(
          (s, l) => s + l.remainingQty * l.unitPriceOriginalExFee,
          0
        ) / sameCurrQty;
    }
  }

  // Additiver FX-Split auf offenen Tranchen:
  // priceGainEur + fxGainEur - openBuyFeesEur === marketValueEur - openCostBasisEur (exakt ohne Restglied!)
  let unrealizedGainEur: number | null = null;
  let unrealizedGainPct: number | null = null;
  let unrealizedPriceGainEur: number | null = null;
  let unrealizedFxGainEur: number | null = null;

  if (hasKnownCostBasis && marketValueEur > 0) {
    unrealizedGainEur = marketValueEur - openCostBasisEur;
    unrealizedGainPct = (unrealizedGainEur / openCostBasisEur) * 100;

    let priceSum = 0;
    let fxSum = 0;
    for (const lot of knownLots) {
      if (lot.currency === 'EUR') {
        const lotMv =
          pos.inputMode === 'lumpSum'
            ? marketValueEur * (openUnits > 0 ? lot.remainingQty / openUnits : 1)
            : lot.remainingQty * currentPriceEur;
        priceSum += lotMv - lot.openGrossCostEur;
      } else {
        const fxNow = getFxRateToEur(lot.currency, fxUsdToEur);
        const pNowOrig =
          pos.priceCurrency === lot.currency &&
          typeof pos.currentPrice === 'number' &&
          pos.currentPrice > 0
            ? pos.currentPrice
            : fxNow > 0
              ? currentPriceEur / fxNow
              : 0;
        priceSum +=
          lot.remainingQty *
          (pNowOrig - lot.unitPriceOriginalExFee) *
          lot.fxRateAtBuy;
        fxSum += lot.remainingQty * pNowOrig * (fxNow - lot.fxRateAtBuy);
      }
    }
    unrealizedPriceGainEur = priceSum;
    unrealizedFxGainEur = fxSum;
  }

  const totalFeesPaidEur = openBuyFeesEur + realizedBuyFeesEur + realizedSellFeesEur;
  const totalTaxesPaidEur = realizedTaxPaidEur + dividends.totalTaxEur;
  const effectiveRealizedTax =
    realizedTaxPaidEur > 0 ? realizedTaxPaidEur : realizedModelTaxEur;
  const realizedGainAfterTaxEur = realizedGainPreTaxEur - effectiveRealizedTax;

  const totalReturnPreTaxEur =
    hasKnownCostBasis || realizedSlices.length > 0 || dividends.count > 0
      ? (unrealizedGainEur ?? 0) + realizedGainPreTaxEur + dividends.grossEur
      : null;

  const totalReturnAfterTaxEur =
    totalReturnPreTaxEur !== null
      ? totalReturnPreTaxEur - totalTaxesPaidEur
      : null;

  return {
    positionId: pos.id,
    accountId: pos.accountId,
    openLots,
    openUnits: Math.round(openUnits * 1_000_000) / 1_000_000,
    hasKnownCostBasis,
    hasMissingCostBasisLot,
    hasMigratedLot,
    hasEstimatedFxLot,
    openGrossCostEur,
    openBuyFeesEur,
    openCostBasisEur,
    avgBuyPriceEur,
    avgBuyPriceOriginal,
    dominantBuyCurrency,
    earliestOpenPurchaseDate: openLots[0]?.purchaseDate ?? null,
    earliestAnyBuyDate,
    marketValueEur,
    unrealizedGainEur,
    unrealizedGainPct,
    unrealizedPriceGainEur,
    unrealizedFxGainEur,
    realizedSlices,
    realizedGainPreTaxEur,
    realizedPriceGainEur,
    realizedFxGainEur,
    realizedBuyFeesEur,
    realizedSellFeesEur,
    realizedTaxPaidEur,
    realizedModelTaxEur,
    realizedGainAfterTaxEur,
    dividends,
    totalFeesPaidEur,
    totalTaxesPaidEur,
    totalReturnPreTaxEur,
    totalReturnAfterTaxEur,
    cumulativeInvestedEur,
    oversellWarningQty,
    hasTransactions: posTxs.length > 0,
  };
}

export function computePortfolioLedger(
  state: PortfolioState,
  accountId: string = 'all'
): PortfolioLedgerReport {
  const txs = state.transactions ?? [];
  const filteredPositions =
    accountId === 'all'
      ? state.positions
      : state.positions.filter((p) => p.accountId === accountId);

  const byPosition = new Map<string, PositionLedgerSummary>();
  let openUnitsTotal = 0;
  let totalMarketValueEur = 0;
  let totalOpenCostBasisEur = 0;
  let totalUnrealizedGainEur = 0;
  let totalRealizedGainPreTaxEur = 0;
  let totalRealizedTaxPaidEur = 0;
  let totalDividendsGrossEur = 0;
  let totalDividendsWithholdingEur = 0;
  let totalDividendsDomesticTaxEur = 0;
  let totalDividendsNetEur = 0;
  let totalFeesPaidEur = 0;
  let hasAnyRealizedOrDividend = false;

  for (const pos of filteredPositions) {
    const asset = getCatalogAssetById(pos.catalogId);
    const summary = computePositionLedgerSummary(
      pos,
      txs,
      state.fxUsdToEur,
      asset
    );
    byPosition.set(pos.id, summary);
    openUnitsTotal += summary.openUnits;
    totalMarketValueEur += summary.marketValueEur;
    if (summary.hasKnownCostBasis) {
      totalOpenCostBasisEur += summary.openCostBasisEur;
      totalUnrealizedGainEur += summary.unrealizedGainEur ?? 0;
    }
    totalRealizedGainPreTaxEur += summary.realizedGainPreTaxEur;
    totalRealizedTaxPaidEur += summary.realizedTaxPaidEur;
    totalDividendsGrossEur += summary.dividends.grossEur;
    totalDividendsWithholdingEur += summary.dividends.withholdingTaxEur;
    totalDividendsDomesticTaxEur += summary.dividends.domesticTaxEur;
    totalDividendsNetEur += summary.dividends.netEur;
    totalFeesPaidEur += summary.totalFeesPaidEur;
    if (summary.realizedSlices.length > 0 || summary.dividends.count > 0) {
      hasAnyRealizedOrDividend = true;
    }
  }

  const totalReturnPreTaxEur =
    totalUnrealizedGainEur + totalRealizedGainPreTaxEur + totalDividendsGrossEur;
  const totalReturnAfterTaxEur =
    totalReturnPreTaxEur -
    totalRealizedTaxPaidEur -
    totalDividendsWithholdingEur -
    totalDividendsDomesticTaxEur;

  return {
    byPosition,
    openUnitsTotal,
    totalMarketValueEur,
    totalOpenCostBasisEur,
    totalUnrealizedGainEur,
    totalRealizedGainPreTaxEur,
    totalRealizedTaxPaidEur,
    totalDividendsGrossEur,
    totalDividendsWithholdingEur,
    totalDividendsDomesticTaxEur,
    totalDividendsNetEur,
    totalFeesPaidEur,
    totalReturnPreTaxEur,
    totalReturnAfterTaxEur,
    hasAnyRealizedOrDividend,
  };
}

/**
 * Aktualisiert abgeleitete Positionsfelder (`units`, `isClosed`, `avgBuyPrice`, `firstBuyDate`)
 * deterministisch aus dem Transaktions-Ledger.
 */
export function syncPositionFieldsFromLedger(
  pos: PortfolioPosition,
  transactions: readonly PortfolioTransaction[],
  fxUsdToEur: number
): PortfolioPosition {
  const posTxs = transactions.filter((tx) => tx.positionId === pos.id);
  if (posTxs.length === 0) return pos;

  const summary = computePositionLedgerSummary(pos, transactions, fxUsdToEur);
  const isClosed = summary.openUnits <= 1e-6;

  if (pos.inputMode === 'lumpSum') {
    return {
      ...pos,
      isClosed,
      lumpSumCostEuro: summary.hasKnownCostBasis
        ? Math.round(summary.openCostBasisEur * 100) / 100
        : undefined,
      firstBuyDate:
        summary.earliestOpenPurchaseDate ??
        summary.earliestAnyBuyDate ??
        pos.firstBuyDate,
    };
  }

  return {
    ...pos,
    units: isClosed ? 0 : Math.round(summary.openUnits * 1_000_000) / 1_000_000,
    isClosed,
    buyCurrency: summary.dominantBuyCurrency,
    avgBuyPrice:
      !isClosed && summary.hasKnownCostBasis && summary.avgBuyPriceOriginal !== null
        ? Math.round(summary.avgBuyPriceOriginal * 10000) / 10000
        : !isClosed && summary.hasKnownCostBasis
          ? Math.round((summary.avgBuyPriceEur ?? 0) * 10000) / 10000
          : undefined,
    firstBuyDate:
      summary.earliestOpenPurchaseDate ??
      summary.earliestAnyBuyDate ??
      pos.firstBuyDate,
  };
}

/**
 * Validiert einen Buchungsentwurf vor dem Speichern (z. B. Überverkaufs-Sperre).
 */
export function validateTransactionDraft(
  draft: Omit<PortfolioTransaction, 'id' | 'seq' | 'createdAt'>,
  pos: PortfolioPosition,
  existingTransactions: readonly PortfolioTransaction[],
  fxUsdToEur: number,
  excludeTxId?: string
): { ok: true } | { ok: false; message: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
    return { ok: false, message: 'Bitte ein gültiges Buchungsdatum eingeben.' };
  }
  if (draft.type === 'split') {
    const num = draft.splitRatioNumerator ?? 0;
    const den = draft.splitRatioDenominator ?? 0;
    if (!Number.isFinite(num) || !Number.isFinite(den) || num <= 0 || den <= 0) {
      return {
        ok: false,
        message: 'Bitte ein gültiges Split-Verhältnis eingeben (z. B. 4 : 1).',
      };
    }
    return { ok: true };
  }
  if (draft.type === 'dividend') {
    if (!Number.isFinite(draft.grossAmountEur) || draft.grossAmountEur <= 0) {
      return {
        ok: false,
        message: 'Bitte eine positive Brutto-Dividende eingeben.',
      };
    }
    return { ok: true };
  }
  if (!Number.isFinite(draft.quantity) || draft.quantity <= 0) {
    return { ok: false, message: 'Bitte eine Stückzahl größer als 0 eingeben.' };
  }
  if (draft.type === 'sell' || draft.type === 'transfer_out') {
    const filtered = excludeTxId
      ? existingTransactions.filter((t) => t.id !== excludeTxId)
      : existingTransactions;
    const summary = computePositionLedgerSummary(pos, filtered, fxUsdToEur);
    // Bestand bis zum Buchungstag prüfen
    const upToDate = filtered.filter((t) => t.date <= draft.date);
    const summaryAtDate = computePositionLedgerSummary(pos, upToDate, fxUsdToEur);
    const available = Math.min(summaryAtDate.openUnits, summary.openUnits);
    if (draft.quantity > available + 1e-6) {
      return {
        ok: false,
        message: `Überverkauf nicht möglich: Zum ${draft.date} sind nur ${available.toLocaleString('de-DE', { maximumFractionDigits: 6 })} Stk. offen.`,
      };
    }
  }
  return { ok: true };
}

/**
 * Erzeugt einen atomar gekoppelten Depotübertrag (`transfer_out` + `transfer_in`).
 * Alle ältesten FIFO-Tranchen inkl. ursprünglichem `purchaseDate` & anteiligen Kaufnebenkosten
 * wandern unverändert mit (`0 €` realisierter Gewinn).
 */
export function createDepotTransferTransactions(params: {
  sourcePosition: PortfolioPosition;
  targetAccountId: string;
  existingPositions: readonly PortfolioPosition[];
  existingTransactions: readonly PortfolioTransaction[];
  quantity: number;
  date: string;
  fxUsdToEur: number;
  note?: string;
}):
  | {
      ok: true;
      transferOutTx: PortfolioTransaction;
      transferInTx: PortfolioTransaction;
      targetPosition: PortfolioPosition;
      targetPositionIsNew: boolean;
      transferredLots: PortfolioTransferredLotSnapshot[];
    }
  | { ok: false; message: string } {
  const {
    sourcePosition,
    targetAccountId,
    existingPositions,
    existingTransactions,
    quantity,
    date,
    fxUsdToEur,
    note,
  } = params;

  if (targetAccountId === sourcePosition.accountId) {
    return {
      ok: false,
      message: 'Bitte ein anderes Zieldepot als das Quelldepot wählen.',
    };
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, message: 'Bitte eine gültige Stückzahl eingeben.' };
  }

  const summaryAtDate = computePositionLedgerSummary(
    sourcePosition,
    existingTransactions.filter((t) => t.date <= date),
    fxUsdToEur
  );
  if (quantity > summaryAtDate.openUnits + 1e-6) {
    return {
      ok: false,
      message: `Im Quelldepot sind zum ${date} nur ${summaryAtDate.openUnits.toLocaleString('de-DE', { maximumFractionDigits: 6 })} Stk. verfügbar.`,
    };
  }

  // Älteste FIFO-Tranchen abziehen und exakte Snapshots sichern
  let rem = quantity;
  const transferredLots: PortfolioTransferredLotSnapshot[] = [];
  for (const lot of summaryAtDate.openLots) {
    if (rem <= 1e-8) break;
    const take = Math.min(lot.remainingQty, rem);
    const frac = lot.remainingQty > 0 ? take / lot.remainingQty : 0;
    transferredLots.push({
      purchaseDate: lot.purchaseDate,
      seq: lot.seq,
      quantity: Math.round(take * 1_000_000) / 1_000_000,
      openGrossCostEur: Math.round(lot.openGrossCostEur * frac * 100) / 100,
      openBuyFeeEur: Math.round(lot.openBuyFeeEur * frac * 100) / 100,
      unitPriceOriginalExFee: lot.unitPriceOriginalExFee,
      currency: lot.currency,
      fxRateAtBuy: lot.fxRateAtBuy,
      ...(lot.missingCostBasis ? { missingCostBasis: true } : {}),
      ...(lot.migrated ? { migrated: true } : {}),
      ...(lot.fxEstimatedOnMigration ? { fxEstimatedOnMigration: true } : {}),
    });
    rem -= take;
  }

  // Existierende passende Position im Zieldepot suchen oder neu anlegen
  const matchedTarget = existingPositions.find(
    (p) =>
      p.accountId === targetAccountId &&
      ((sourcePosition.catalogId && p.catalogId === sourcePosition.catalogId) ||
        (!sourcePosition.catalogId &&
          !p.catalogId &&
          (sourcePosition.isin
            ? p.isin === sourcePosition.isin
            : p.customName === sourcePosition.customName)))
  );

  const targetPositionIsNew = !matchedTarget;
  const targetPosition: PortfolioPosition = matchedTarget
    ? { ...matchedTarget, isClosed: false }
    : {
        ...sourcePosition,
        id: `pos-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        accountId: targetAccountId,
        units: quantity,
        isClosed: false,
        lastUpdatedAt: date,
      };

  const outId = makeTxId('tx-tout');
  const inId = makeTxId('tx-tin');
  const nowIso = new Date().toISOString();
  const seq = getNextTxSeq(existingTransactions, date);

  const { currentPriceEur } = getCurrentPriceInfoInEur(
    sourcePosition,
    fxUsdToEur
  );
  const transferCostEur = transferredLots.reduce(
    (s, l) => s + l.openGrossCostEur + l.openBuyFeeEur,
    0
  );
  const transferMarketEur =
    currentPriceEur > 0 ? quantity * currentPriceEur : transferCostEur;

  const transferOutTx: PortfolioTransaction = {
    id: outId,
    positionId: sourcePosition.id,
    accountId: sourcePosition.accountId,
    type: 'transfer_out',
    date,
    seq,
    ts: nowIso,
    createdAt: nowIso,
    quantity: Math.round(quantity * 1_000_000) / 1_000_000,
    priceOriginal:
      sourcePosition.currentPrice && sourcePosition.currentPrice > 0
        ? sourcePosition.currentPrice
        : quantity > 0
          ? transferCostEur / quantity
          : 0,
    currency: sourcePosition.priceCurrency || 'EUR',
    fxRateToEur: getFxRateToEur(sourcePosition.priceCurrency || 'EUR', fxUsdToEur),
    grossAmountEur: Math.round(transferMarketEur * 100) / 100,
    feeEur: 0,
    taxEur: 0,
    linkedTransactionId: inId,
    counterpartyAccountId: targetAccountId,
    counterpartyPositionId: targetPosition.id,
    transferredLots,
    origin: 'manual',
    ...(note?.trim() ? { note: note.trim() } : {}),
  };

  const transferInTx: PortfolioTransaction = {
    id: inId,
    positionId: targetPosition.id,
    accountId: targetAccountId,
    type: 'transfer_in',
    date,
    seq: seq + 1,
    ts: nowIso,
    createdAt: nowIso,
    quantity: Math.round(quantity * 1_000_000) / 1_000_000,
    priceOriginal: transferOutTx.priceOriginal,
    currency: transferOutTx.currency,
    fxRateToEur: transferOutTx.fxRateToEur,
    grossAmountEur: transferOutTx.grossAmountEur,
    feeEur: 0,
    taxEur: 0,
    linkedTransactionId: outId,
    counterpartyAccountId: sourcePosition.accountId,
    counterpartyPositionId: sourcePosition.id,
    transferredLots,
    origin: 'manual',
    ...(note?.trim() ? { note: note.trim() } : {}),
  };

  return {
    ok: true,
    transferOutTx,
    transferInTx,
    targetPosition,
    targetPositionIsNew,
    transferredLots,
  };
}

/**
 * Löscht eine Buchung atomar — bei `transfer_out`/`transfer_in` werden IMMER beide Seiten entfernt!
 */
export function removeTransactionAtomic(
  transactions: readonly PortfolioTransaction[],
  txId: string
): { nextTransactions: PortfolioTransaction[]; affectedPositionIds: Set<string> } {
  const target = transactions.find((t) => t.id === txId);
  const removeIds = new Set<string>([txId]);
  const affectedPositionIds = new Set<string>();
  if (target) {
    affectedPositionIds.add(target.positionId);
    if (target.linkedTransactionId) {
      removeIds.add(target.linkedTransactionId);
      const linked = transactions.find(
        (t) => t.id === target.linkedTransactionId
      );
      if (linked) affectedPositionIds.add(linked.positionId);
    }
  }
  const nextTransactions = transactions.filter((t) => !removeIds.has(t.id));
  return { nextTransactions, affectedPositionIds };
}

/**
 * Leitet Chart-Marker (`PortfolioTradeEvent[]`) verlustfrei aus dem Ledger ab (ohne 500er-Löschung).
 */
export function deriveTradeEventsFromTransactions(
  transactions: readonly PortfolioTransaction[],
  positions: readonly PortfolioPosition[]
): PortfolioTradeEvent[] {
  const posMap = new Map(positions.map((p) => [p.id, p]));
  const events: PortfolioTradeEvent[] = [];

  for (const tx of sortTransactionsChronologically(transactions)) {
    if (tx.type !== 'buy' && tx.type !== 'savings_plan' && tx.type !== 'sell') {
      continue;
    }
    const pos = posMap.get(tx.positionId);
    const asset = getCatalogAssetById(pos?.catalogId);
    const symbol =
      asset?.ticker ?? pos?.customTicker ?? pos?.spotSymbol ?? pos?.isin ?? 'POS';
    const name =
      asset?.shortName ?? pos?.customName ?? asset?.name ?? symbol;
    const priceEur =
      tx.quantity > 0 && tx.grossAmountEur > 0
        ? Math.round((tx.grossAmountEur / tx.quantity) * 10000) / 10000
        : undefined;

    events.push({
      id: tx.id,
      type: tx.type === 'sell' ? 'sell' : 'buy',
      date: tx.date,
      ...(tx.ts ? { ts: tx.ts } : {}),
      assetId: tx.positionId,
      symbol,
      name,
      quantityDelta: tx.quantity,
      ...(priceEur !== undefined ? { priceEur } : {}),
    });
  }
  return events;
}

/**
 * Einheitliche, cashflow-bereinigte TTWROR-Engine für KPI-Kachel & Hero-Chart (`1T..Max`).
 * Enthält explizite Schutzregeln für:
 * - (a) Depotstart mit V_{k-1} = 0 (Ersteinzahlung erhält Gewicht w = 1,0)
 * - (b) Große bzw. komplette Verkäufe mitten in einer Periode (Nenner bleibt stets > 0!)
 * - Sub-Depot-Filter (`accountId`) inkl. Überträgen & geschlossenen Positionen
 * - Ausschluss von `migrated: true` / fehlendem Einstand aus Perioden-Cashflows
 * - Einbezug gebuchter Brutto-Dividenden als Ertrag im Zähler
 */
export function computeLedgerTtwrorSeries(params: {
  snapshots: readonly PortfolioAutoSnapshot[];
  transactions: readonly PortfolioTransaction[];
  positions: readonly PortfolioPosition[];
  accountId?: string;
  cutoffDateIso?: string | null;
  todayIso: string;
  liveValueEuro: number;
  liveCostBasisEuro: number;
  intradayOnly?: boolean;
}): LedgerTtwrorResult {
  const {
    snapshots,
    transactions,
    positions,
    accountId = 'all',
    cutoffDateIso = null,
    todayIso,
    liveValueEuro,
    liveCostBasisEuro,
    intradayOnly = false,
  } = params;

  const accountPosIds = new Set(
    accountId === 'all'
      ? positions.map((p) => p.id)
      : positions.filter((p) => p.accountId === accountId).map((p) => p.id)
  );

  // Snapshot-Bewertung auf das gewählte Depot filtern
  const normalizedSnaps = snapshots
    .map((s) => {
      if (accountId === 'all') {
        return {
          ts: s.ts,
          date: s.date,
          val: s.totalValueEuro,
          cost: s.totalCostBasisEuro,
        };
      }
      if (s.positions) {
        let sumVal = 0;
        for (const [pid, entry] of Object.entries(s.positions)) {
          if (accountPosIds.has(pid)) {
            sumVal += entry.priceEur * entry.quantity;
          }
        }
        return {
          ts: s.ts,
          date: s.date,
          val: Math.round(sumVal * 100) / 100,
          cost: s.totalCostBasisEuro,
        };
      }
      return {
        ts: s.ts,
        date: s.date,
        val: s.totalValueEuro,
        cost: s.totalCostBasisEuro,
      };
    })
    .filter((s) => Number.isFinite(s.val) && s.val >= 0)
    .sort((a, b) => a.ts.localeCompare(b.ts));

  let filtered: typeof normalizedSnaps;
  if (intradayOnly) {
    filtered = normalizedSnaps.filter((s) => s.date === todayIso);
  } else if (cutoffDateIso) {
    filtered = normalizedSnaps.filter((s) => s.date >= cutoffDateIso);
    if (filtered.length === 0 && normalizedSnaps.length > 0) {
      filtered = [normalizedSnaps[normalizedSnaps.length - 1]];
    }
  } else {
    filtered = normalizedSnaps;
  }

  if (filtered.length === 0 && liveValueEuro > 0) {
    filtered = [
      {
        ts: new Date().toISOString(),
        date: todayIso,
        val: Math.round(liveValueEuro * 100) / 100,
        cost: Math.round(liveCostBasisEuro * 100) / 100,
      },
    ];
  }

  if (filtered.length === 0) {
    return {
      points: [],
      ttwrorPct: null,
      periodEur: 0,
      snapshotCount: 0,
      distinctDateCount: 0,
      fromDate: null,
      toDate: null,
    };
  }

  const relevantTxs = sortTransactionsChronologically(
    transactions.filter(
      (tx) => accountId === 'all' || tx.accountId === accountId
    )
  );

  const first = filtered[0];
  const usedTxIds = new Set<string>();
  // Buchungen bis einschl. erstem Stützpunkt sind im Startwert enthalten (Altbestand / Migration).
  for (const tx of relevantTxs) {
    if (tx.date < first.date) {
      usedTxIds.add(tx.id);
    } else if (tx.date === first.date) {
      if (tx.migrated) {
        usedTxIds.add(tx.id);
      } else if (tx.ts && tx.ts <= first.ts) {
        usedTxIds.add(tx.id);
      }
    }
  }

  let index = 1;
  let cumGainEuro = 0;

  const points: LedgerTtwrorPoint[] = [
    {
      key: `${first.ts}-0`,
      ts: first.ts,
      date: first.date,
      totalValueEuro: first.val,
      totalCostBasisEuro: first.cost,
      stepCashflowEuro: 0,
      stepDividendEuro: 0,
      cumReturnPct: 0,
      cumGainEuro: 0,
    },
  ];

  for (let i = 1; i < filtered.length; i += 1) {
    const prev = filtered[i - 1];
    const curr = filtered[i];

    const stepTxs = relevantTxs.filter((tx) => {
      if (usedTxIds.has(tx.id)) return false;
      if (tx.migrated || tx.missingCostBasis) return false;
      if (tx.ts) {
        return tx.ts > prev.ts && tx.ts <= curr.ts;
      }
      return tx.date >= prev.date && tx.date <= curr.date;
    });
    for (const tx of stepTxs) usedTxIds.add(tx.id);

    const tPrev = parseIsoDateUtcMs(prev.date) ?? Date.parse(prev.ts);
    const tCurr = parseIsoDateUtcMs(curr.date) ?? Date.parse(curr.ts);
    const spanMs = Math.max(0, tCurr - tPrev);

    let sumCf = 0;
    let weightedInflows = 0;
    let weightedOutflows = 0;
    let stepDividendEuro = 0;

    for (const tx of stepTxs) {
      if (tx.type === 'dividend') {
        stepDividendEuro += Math.max(0, tx.grossAmountEur || 0);
        continue;
      }

      let cf = 0;
      if (tx.type === 'buy' || tx.type === 'savings_plan') {
        cf =
          typeof tx.entryMarketValueEur === 'number' &&
          Number.isFinite(tx.entryMarketValueEur) &&
          tx.entryMarketValueEur > 0
            ? tx.entryMarketValueEur
            : Math.max(0, tx.grossAmountEur || 0) + Math.max(0, tx.feeEur || 0);
      } else if (tx.type === 'sell') {
        // Echter Netto-Verkaufserlös (niemals -costBasisSold!)
        cf = -(Math.max(0, tx.grossAmountEur || 0) - Math.max(0, tx.feeEur || 0));
      } else if (tx.type === 'transfer_in') {
        cf = accountId === 'all' ? 0 : Math.max(0, tx.grossAmountEur || 0);
      } else if (tx.type === 'transfer_out') {
        cf = accountId === 'all' ? 0 : -Math.max(0, tx.grossAmountEur || 0);
      }
      if (Math.abs(cf) < 1e-6) continue;

      sumCf += cf;

      // Zeitgewicht nach Modified Dietz
      let w: number;
      if (prev.val <= 0.01 && cf > 0) {
        // Schutzregel (a): Depot-Start von 0 € -> Ersteinzahlung mit vollem Gewicht 1,0!
        w = 1.0;
      } else if (spanMs <= 0) {
        w = cf > 0 ? 1.0 : 0.0;
      } else if (tx.date <= prev.date) {
        w = 1.0;
      } else if (tx.date >= curr.date) {
        w = 0.0;
      } else {
        const tTx = parseIsoDateUtcMs(tx.date) ?? tCurr;
        w = Math.min(1, Math.max(0, (tCurr - tTx) / spanMs));
      }

      if (cf > 0) {
        weightedInflows += w * cf;
      } else {
        weightedOutflows += w * cf; // negativ
      }
    }

    const deltaMarket = curr.val - prev.val;
    const rawStepPnl = deltaMarket - sumCf + stepDividendEuro;
    const isPureBookingNoise =
      stepTxs.length > 0 &&
      stepDividendEuro === 0 &&
      Math.abs(rawStepPnl) <= Math.max(0.5, Math.abs(sumCf) * 0.0002);
    const stepPnl = isPureBookingNoise ? 0 : rawStepPnl;

    // Schutzregel (b): Nenner bei großen Verkäufen / Komplettverkauf mitten in der Periode schützen!
    const baseCapital = prev.val + weightedInflows;
    let denom: number;
    if (curr.val <= 0.01) {
      // Komplettverkauf: Das eingesetzte Kapital arbeitete bis zum Verkauf im Depot.
      denom = baseCapital;
    } else if (weightedOutflows < 0 && baseCapital + weightedOutflows < 0.25 * baseCapital) {
      // Verhindert Nenner <= 0 oder künstliches Ausreißen bei Teilverkauf nach starkem Kursanstieg
      denom = Math.max(0.25 * baseCapital, curr.val - stepPnl);
    } else {
      denom = baseCapital + weightedOutflows;
    }

    const r = denom > 0.01 ? stepPnl / denom : 0;
    const safeR = Number.isFinite(r) && r > -0.99 && r < 50 ? r : 0;
    index *= 1 + safeR;
    cumGainEuro += stepPnl;

    points.push({
      key: `${curr.ts}-${i}`,
      ts: curr.ts,
      date: curr.date,
      totalValueEuro: curr.val,
      totalCostBasisEuro: curr.cost,
      stepCashflowEuro: Math.round(sumCf * 100) / 100,
      stepDividendEuro: Math.round(stepDividendEuro * 100) / 100,
      cumReturnPct: Math.round((index - 1) * 10000) / 100,
      cumGainEuro: Math.round(cumGainEuro * 100) / 100,
    });
  }

  const distinctDates = new Set(filtered.map((s) => s.date));
  const last = points[points.length - 1];
  const hasRealSpan = filtered.length >= 2 && distinctDates.size >= 2;

  return {
    points,
    ttwrorPct: hasRealSpan ? last.cumReturnPct : null,
    periodEur: last.cumGainEuro,
    snapshotCount: filtered.length,
    distinctDateCount: distinctDates.size,
    fromDate: filtered[0].date,
    toDate: filtered[filtered.length - 1].date,
  };
}

/**
 * Echte taggenaue IZF / XIRR-Engine (ACT/365.25, vor Steuern, Brutto-Dividenden).
 * Bezieht alle Einzelkäufe, Sparplanraten, Verkaufserlöse, Dividenden und geschlossene Positionen ein.
 * Positionen ohne bekannten Einstand (`missingCostBasis`) werden sauber übersprungen!
 */
export function calcLedgerXirrPct(params: {
  positions: readonly PortfolioPosition[];
  transactions: readonly PortfolioTransaction[];
  fxUsdToEur: number;
  accountId?: string;
  todayIso?: string;
}): LedgerXirrResult {
  const {
    positions,
    transactions,
    fxUsdToEur,
    accountId = 'all',
    todayIso = getLocalTodayIso(),
  } = params;

  const filteredPositions =
    accountId === 'all'
      ? positions
      : positions.filter((p) => p.accountId === accountId);

  const byDate = new Map<string, number>();
  const addFlow = (dateIso: string, amountEur: number) => {
    if (!Number.isFinite(amountEur) || Math.abs(amountEur) < 1e-6) return;
    byDate.set(dateIso, (byDate.get(dateIso) ?? 0) + amountEur);
  };

  let eligibleMarketValueEuro = 0;
  let eligibleCostBasisEuro = 0;
  let coveredPositionsCount = 0;

  for (const pos of filteredPositions) {
    const asset = getCatalogAssetById(pos.catalogId);
    const summary = computePositionLedgerSummary(
      pos,
      transactions,
      fxUsdToEur,
      asset
    );

    // Positionen ohne bekannten Einstand überspringen (keine Scheingewinne!)
    if (summary.hasMissingCostBasisLot) {
      continue;
    }

    const posTxs = sortTransactionsChronologically(
      transactions.filter((t) => t.positionId === pos.id)
    );
    let posHasFlow = false;
    for (const tx of posTxs) {
      if (tx.missingCostBasis) continue;
      if (tx.type === 'buy' || tx.type === 'savings_plan') {
        addFlow(tx.date, -(Math.max(0, tx.grossAmountEur || 0) + Math.max(0, tx.feeEur || 0)));
        posHasFlow = true;
      } else if (tx.type === 'sell') {
        addFlow(tx.date, Math.max(0, tx.grossAmountEur || 0) - Math.max(0, tx.feeEur || 0));
        posHasFlow = true;
      } else if (tx.type === 'dividend') {
        addFlow(tx.date, Math.max(0, tx.grossAmountEur || 0));
        posHasFlow = true;
      } else if (accountId !== 'all' && tx.type === 'transfer_in') {
        const val = Array.isArray(tx.transferredLots)
          ? tx.transferredLots.reduce((s, l) => s + l.openGrossCostEur + l.openBuyFeeEur, 0)
          : Math.max(0, tx.grossAmountEur || 0);
        addFlow(tx.date, -val);
        posHasFlow = true;
      } else if (accountId !== 'all' && tx.type === 'transfer_out') {
        addFlow(tx.date, Math.max(0, tx.grossAmountEur || 0));
        posHasFlow = true;
      }
    }

    if (posHasFlow) {
      coveredPositionsCount += 1;
      if (summary.marketValueEur > 0 && summary.hasKnownCostBasis) {
        eligibleMarketValueEuro += summary.marketValueEur;
        eligibleCostBasisEuro += summary.openCostBasisEur;
        addFlow(todayIso, summary.marketValueEur);
      }
    }
  }

  const flows = Array.from(byDate.entries())
    .map(([date, amount]) => ({ date, ms: parseIsoDateUtcMs(date) ?? 0, amount }))
    .filter((f) => f.ms > 0 && Math.abs(f.amount) >= 0.005)
    .sort((a, b) => a.ms - b.ms);

  if (flows.length < 2) {
    return {
      izfPct: null,
      earliestDate: flows[0]?.date ?? null,
      cashflowCount: flows.length,
      coveredPositionsCount,
      eligibleMarketValueEuro,
      eligibleCostBasisEuro,
    };
  }

  const minMs = flows[0].ms;
  const maxMs = flows[flows.length - 1].ms;
  const spanDays = (maxMs - minMs) / 86_400_000;
  const hasNeg = flows.some((f) => f.amount < 0);
  const hasPos = flows.some((f) => f.amount > 0);

  if (spanDays < 30 || !hasNeg || !hasPos) {
    return {
      izfPct: null,
      earliestDate: flows[0].date,
      cashflowCount: flows.length,
      coveredPositionsCount,
      eligibleMarketValueEuro,
      eligibleCostBasisEuro,
    };
  }

  const years = flows.map((f) => (f.ms - minMs) / (365.25 * 86_400_000));
  const amounts = flows.map((f) => f.amount);

  const npv = (r: number): number => {
    const base = 1 + r;
    if (base <= 1e-6) return Number.POSITIVE_INFINITY;
    let sum = 0;
    for (let i = 0; i < amounts.length; i += 1) {
      sum += amounts[i] / Math.pow(base, years[i]);
    }
    return sum;
  };

  const dnpv = (r: number): number => {
    const base = 1 + r;
    if (base <= 1e-6) return Number.NEGATIVE_INFINITY;
    let sum = 0;
    for (let i = 0; i < amounts.length; i += 1) {
      if (years[i] === 0) continue;
      sum += (-years[i] * amounts[i]) / Math.pow(base, years[i] + 1);
    }
    return sum;
  };

  // Gedämpfter Newton-Raphson zuerst
  let r = 0.08;
  let converged = false;
  for (let i = 0; i < 80; i += 1) {
    const f = npv(r);
    if (!Number.isFinite(f)) break;
    if (Math.abs(f) < 1e-6) {
      converged = true;
      break;
    }
    const df = dnpv(r);
    if (!Number.isFinite(df) || Math.abs(df) < 1e-12) break;
    let step = f / df;
    if (Math.abs(step) > 0.5) step = Math.sign(step) * 0.5;
    const nextR = r - step;
    if (nextR <= -0.99 || nextR >= 10.0) break;
    if (Math.abs(nextR - r) < 1e-8) {
      r = nextR;
      converged = Math.abs(npv(r)) < 1e-2;
      break;
    }
    r = nextR;
  }

  // Zuverlässiger Bisektions-Fallback über gestufte Teilintervalle
  if (!converged) {
    const grid = [
      -0.95, -0.75, -0.5, -0.25, -0.1, 0, 0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0,
    ];
    for (let g = 0; g < grid.length - 1; g += 1) {
      let lo = grid[g];
      let hi = grid[g + 1];
      let fLo = npv(lo);
      let fHi = npv(hi);
      if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) continue;
      if (fLo === 0) {
        r = lo;
        converged = true;
        break;
      }
      if (fLo * fHi < 0) {
        for (let iter = 0; iter < 100; iter += 1) {
          const mid = 0.5 * (lo + hi);
          const fMid = npv(mid);
          if (Math.abs(fMid) < 1e-6 || Math.abs(hi - lo) < 1e-8) {
            r = mid;
            converged = true;
            break;
          }
          if (fLo * fMid <= 0) {
            hi = mid;
            fHi = fMid;
          } else {
            lo = mid;
            fLo = fMid;
          }
        }
        if (converged) break;
      }
    }
  }

  if (!converged || !Number.isFinite(r)) {
    return {
      izfPct: null,
      earliestDate: flows[0].date,
      cashflowCount: flows.length,
      coveredPositionsCount,
      eligibleMarketValueEuro,
      eligibleCostBasisEuro,
    };
  }

  const pct = Math.min(1000, Math.max(-99, r * 100));
  return {
    izfPct: Math.round(pct * 100) / 100,
    earliestDate: flows[0].date,
    cashflowCount: flows.length,
    coveredPositionsCount,
    eligibleMarketValueEuro,
    eligibleCostBasisEuro,
  };
}

export interface ActualMonthDividendEntry {
  positionId: string;
  yearMonth: string; // YYYY-MM
  grossEur: number;
  withholdingTaxEur: number;
  domesticTaxEur: number;
  netEur: number;
  count: number;
}

/**
 * Aggregiert echte `Ist`-Dividenden strikt nach `YYYY-MM` (kein jahresübergreifendes Überschreiben!).
 */
export function collectActualDividendsByYearMonth(
  transactions: readonly PortfolioTransaction[],
  accountPosIds: Set<string> | null,
  targetYear: number
): Map<string, ActualMonthDividendEntry> {
  const prefix = `${targetYear}-`;
  const map = new Map<string, ActualMonthDividendEntry>();

  for (const tx of transactions) {
    if (tx.type !== 'dividend') continue;
    if (accountPosIds && !accountPosIds.has(tx.positionId)) continue;
    if (!tx.date.startsWith(prefix)) continue;
    const ym = tx.date.slice(0, 7);
    const key = `${tx.positionId}|${ym}`;
    const gross = Math.max(0, tx.grossAmountEur || 0);
    const withholding = Math.max(0, tx.withholdingTaxEur || 0);
    const domestic = Math.max(0, tx.taxEur || 0);
    const net = Math.max(0, gross - withholding - domestic);

    const prev = map.get(key);
    if (prev) {
      prev.grossEur += gross;
      prev.withholdingTaxEur += withholding;
      prev.domesticTaxEur += domestic;
      prev.netEur += net;
      prev.count += 1;
    } else {
      map.set(key, {
        positionId: tx.positionId,
        yearMonth: ym,
        grossEur: gross,
        withholdingTaxEur: withholding,
        domesticTaxEur: domestic,
        netEur: net,
        count: 1,
      });
    }
  }

  return map;
}

/**
 * Getrennte Steuerklassen-Übersicht für Tab 12 (Fußstapfentheorie / Erbschaft & Schenkung):
 * - Keine stille 0-%-Saldierung über inkompatible Steuerklassen / Verlusttöpfe hinweg!
 * - Beachtet § 23 EStG 1-Jahres-Haltefrist auf Tranchen-Ebene bei Krypto & Edelmetallen.
 */
export function computePortfolioLatentTaxSummary(
  state: PortfolioState,
  todayIso: string = getLocalTodayIso()
): PortfolioLatentTaxSummary {
  const txs = state.transactions ?? [];
  const bucketMap = new Map<TaxBucketKind, LatentTaxBucketBreakdown>();
  let missingCostBasisPositionsCount = 0;

  for (const pos of state.positions) {
    if (pos.isClosed) continue;
    const asset = getCatalogAssetById(pos.catalogId);
    const summary = computePositionLedgerSummary(
      pos,
      txs,
      state.fxUsdToEur,
      asset
    );
    if (summary.marketValueEur <= 0) continue;

    if (!summary.hasKnownCostBasis) {
      missingCostBasisPositionsCount += 1;
      continue;
    }

    const profile = getTaxProfileForAsset(pos, asset);
    let bucket = bucketMap.get(profile.bucket);
    if (!bucket) {
      bucket = {
        bucket: profile.bucket,
        label: profile.label,
        teilfreistellungPct: profile.teilfreistellungPct,
        isSection23: profile.isSection23,
        marketValueEur: 0,
        costBasisEur: 0,
        positiveGainEur: 0,
        unrealizedLossEur: 0,
        section23TaxFreeGainEur: 0,
        section23ShortTermGainEur: 0,
        modelLatentTaxEur: 0,
        positionsCount: 0,
      };
      bucketMap.set(profile.bucket, bucket);
    }

    bucket.marketValueEur += summary.marketValueEur;
    bucket.costBasisEur += summary.openCostBasisEur;
    bucket.positionsCount += 1;

    const unitPriceEur =
      summary.openUnits > 0 ? summary.marketValueEur / summary.openUnits : 0;

    if (profile.isSection23) {
      // Tranchengenau nach § 23 EStG Haltefrist trennen (> 1 Jahr steuerfrei)
      for (const lot of summary.openLots) {
        if (lot.missingCostBasis) continue;
        const lotMv = lot.remainingQty * unitPriceEur;
        const lotCost = lot.openGrossCostEur + lot.openBuyFeeEur;
        const lotGain = lotMv - lotCost;
        if (lotGain > 0) {
          bucket.positiveGainEur = roundHalfUpCents(bucket.positiveGainEur + lotGain);
          if (isHeldOverOneYear(lot.purchaseDate, todayIso)) {
            bucket.section23TaxFreeGainEur = roundHalfUpCents(
              bucket.section23TaxFreeGainEur + lotGain
            );
          } else {
            bucket.section23ShortTermGainEur = roundHalfUpCents(
              bucket.section23ShortTermGainEur + lotGain
            );
          }
        } else if (lotGain < 0) {
          bucket.unrealizedLossEur = roundHalfUpCents(
            bucket.unrealizedLossEur + Math.abs(lotGain)
          );
        }
      }
    } else {
      const gain = summary.unrealizedGainEur ?? 0;
      if (gain > 0) {
        bucket.positiveGainEur += gain;
        bucket.modelLatentTaxEur = roundHalfUpCents(
          bucket.modelLatentTaxEur + gain * profile.effectiveModelRate
        );
      } else if (gain < 0) {
        bucket.unrealizedLossEur += Math.abs(gain);
      }
    }
  }

  const order: TaxBucketKind[] = [
    'equity_etf',
    'mixed_fund',
    'other_fund',
    'single_stock',
    'section23_crypto',
    'section23_metal',
    'other',
  ];
  const buckets = order
    .map((k) => bucketMap.get(k))
    .filter((b): b is LatentTaxBucketBreakdown => Boolean(b));

  const totalMarketValueEur = buckets.reduce((s, b) => s + b.marketValueEur, 0);
  const totalCostBasisEur = buckets.reduce((s, b) => s + b.costBasisEur, 0);
  const totalPositiveGainEur = buckets.reduce((s, b) => s + b.positiveGainEur, 0);
  const totalUnrealizedLossEur = buckets.reduce(
    (s, b) => s + b.unrealizedLossEur,
    0
  );
  const totalModelLatentTaxEur = buckets.reduce(
    (s, b) => s + b.modelLatentTaxEur,
    0
  );

  const etfBucket = bucketMap.get('equity_etf');
  const etfGainSharePct =
    etfBucket && etfBucket.marketValueEur > 0
      ? Math.min(
          100,
          Math.max(0, (etfBucket.positiveGainEur / etfBucket.marketValueEur) * 100)
        )
      : null;

  return {
    buckets,
    totalMarketValueEur,
    totalCostBasisEur,
    totalPositiveGainEur,
    totalUnrealizedLossEur,
    totalModelLatentTaxEur,
    missingCostBasisPositionsCount,
    positiveGainSharePct:
      totalMarketValueEur > 0
        ? Math.min(100, Math.max(0, (totalPositiveGainEur / totalMarketValueEur) * 100))
        : 0,
    hasCrossBucketLosses: totalUnrealizedLossEur > 0.01 && totalPositiveGainEur > 0.01,
    etfGainSharePct,
  };
}
