import { getLocalTodayIso } from './dateUtils';
import { getCatalogAssetById } from './portfolio/catalog';
import {
  SECTION_23_LIMIT_EUR,
  calcHoldingDays,
  computePositionLedgerSummary,
  isHeldOverOneYear,
  parseIsoDateUtcMs,
  roundHalfUpCents,
} from './portfolio/portfolioLedger';
import type {
  CatalogAsset,
  PortfolioPosition,
  PortfolioState,
} from './portfolio/types';

export type Section23AssetClass =
  | 'crypto'
  | 'physical_metal'
  | 'etc_review'
  | 'excluded';

export interface Section23HoldingStatus {
  daysElapsed: number;
  daysRemaining: number;
  isOverOneYear: boolean;
  isFutureBuy: boolean;
  oneYearEndIso: string;
  firstTaxFreeIso: string;
  windowDays: number;
  progressPct: number;
}

export interface Section23OpenLotRow {
  lotId: string;
  positionId: string;
  accountId: string;
  accountName: string;
  assetName: string;
  ticker: string;
  isin: string | null;
  assetClass: 'crypto' | 'physical_metal' | 'etc_review';
  purchaseDate: string;
  remainingQty: number;
  costBasisEur: number | null;
  marketValueEur: number;
  unrealizedGainEur: number | null;
  holding: Section23HoldingStatus;
  transferredFromAccountId?: string;
  migrated: boolean;
  missingCostBasis: boolean;
}

export interface Section23RealizedSliceRow {
  txId: string;
  positionId: string;
  accountName: string;
  assetName: string;
  ticker: string;
  isin: string | null;
  assetClass: 'crypto' | 'physical_metal' | 'etc_review';
  saleDate: string;
  purchaseDate: string;
  quantity: number;
  holdingDays: number;
  isOverOneYear: boolean;
  realizedGainPreTaxEur: number;
  missingCostBasis: boolean;
}

export interface Section23DepotSummary {
  taxYear: number;
  todayIso: string;
  availableTaxYears: number[];
  hasRelevantPositions: boolean;
  hasEtcReviewItems: boolean;
  /** Strikte Summe bereits REALISIERTER kurzfristiger (<= 1 J.) Gewinne (nur Krypto + physisches Metall ohne ISIN). */
  realizedShortTermGainsEur: number;
  /** Summe bereits REALISIERTER kurzfristiger (<= 1 J.) Verluste (negativer Wert, z. B. -300). */
  realizedShortTermLossesEur: number;
  /** Verrechnetes kurzfristiges Jahresergebnis (Gains + Losses). */
  realizedShortTermNetEur: number;
  /** Bereits REALISIERTE steuerfreie (> 1 J.) Gewinne/Verluste (informativ, belastet Freigrenze NICHT). */
  realizedLongTermNetEur: number;
  /** true ab genau 1.000,00 € realisiertem Gesamtgewinn (Freigrenze, KEIN Freibetrag!). */
  exceedsFreigrenze: boolean;
  /** Steuerpflichtiger Betrag: 0,00 € bei < 1.000,00 €; voller Netto-Gewinn ab 1.000,00 €. */
  taxableShortTermEur: number;
  /** Restspielraum bis zur 1.000-€-Freigrenze (nur informativ, 0 wenn überschritten). */
  remainingHeadroomEur: number;
  /** Offene (noch nicht verkaufte) kurzfristige (<= 1 J.) latente Gewinne/Verluste — getrennt von der realisierten Freigrenze! */
  openShortTermUnrealizedNetEur: number;
  openShortTermPositiveEur: number;
  openShortTermLossEur: number;
  /** Offene (noch nicht verkaufte) steuerfreie (> 1 J.) latente G/V. */
  openLongTermUnrealizedNetEur: number;
  openLots: Section23OpenLotRow[];
  realizedSlices: Section23RealizedSliceRow[];
  /** Edelmetall-ETCs / Krypto-ETPs mit ISIN — strikt getrennt als Einzelfall-Prüfung! */
  etcReviewOpenLots: Section23OpenLotRow[];
  etcReviewRealizedSlices: Section23RealizedSliceRow[];
  missingCostBasisLotCount: number;
  missingCostBasisRealizedCount: number;
  migratedLotCount: number;
}

const formatIsoFromUtcDate = (d: Date): string =>
  `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(
    d.getUTCMonth() + 1
  ).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/**
 * Exakte 1-Jahres-Haltefrist (§ 23 EStG, §§ 187, 188 BGB) — 100 % konsistent
 * mit `isHeldOverOneYear` & `calcHoldingDays` in `portfolioLedger.ts` (inkl. Schaltjahre).
 */
export function calcSection23HoldingInfo(
  purchaseDateIso: string,
  refDateIso: string = getLocalTodayIso()
): Section23HoldingStatus {
  const safeBuy = /^\d{4}-\d{2}-\d{2}$/.test(purchaseDateIso)
    ? purchaseDateIso
    : refDateIso;
  const safeRef = /^\d{4}-\d{2}-\d{2}$/.test(refDateIso)
    ? refDateIso
    : getLocalTodayIso();

  const [y, m, d] = safeBuy.split('-').map(Number);
  const annivYear = y + 1;
  const maxDay = new Date(Date.UTC(annivYear, m, 0)).getUTCDate();
  const oneYearEnd = new Date(Date.UTC(annivYear, m - 1, Math.min(d, maxDay)));
  const oneYearEndIso = formatIsoFromUtcDate(oneYearEnd);

  const firstTaxFree = new Date(oneYearEnd.getTime() + 86_400_000);
  const firstTaxFreeIso = formatIsoFromUtcDate(firstTaxFree);

  const buyMs = parseIsoDateUtcMs(safeBuy) ?? Date.UTC(y, m - 1, d);
  const refMs = parseIsoDateUtcMs(safeRef) ?? buyMs;
  const windowDays = Math.max(
    365,
    Math.round((oneYearEnd.getTime() - buyMs) / 86_400_000)
  );
  const isFutureBuy = refMs < buyMs;
  const isOverOneYear = !isFutureBuy && isHeldOverOneYear(safeBuy, safeRef);
  const daysElapsed = isFutureBuy ? 0 : calcHoldingDays(safeBuy, safeRef);

  const daysRemaining = isFutureBuy
    ? Math.max(1, Math.round((firstTaxFree.getTime() - refMs) / 86_400_000))
    : isOverOneYear
      ? 0
      : Math.max(1, Math.round((firstTaxFree.getTime() - refMs) / 86_400_000));

  const progressPct = isFutureBuy
    ? 0
    : isOverOneYear
      ? 100
      : Math.min(100, Math.max(0, (daysElapsed / windowDays) * 100));

  return {
    daysElapsed,
    daysRemaining,
    isOverOneYear,
    isFutureBuy,
    oneYearEndIso,
    firstTaxFreeIso,
    windowDays,
    progressPct,
  };
}

/**
 * Strenger Filter für Tab 11 Zone 03 (§ 23 EStG):
 * - Krypto ohne ISIN -> 'crypto' (einbezogen)
 * - Physisches Edelmetall ohne ISIN -> 'physical_metal' (einbezogen)
 * - Edelmetall-ETC / Krypto-ETP MIT ISIN -> 'etc_review' (separater Einzelfall-Hinweis!)
 * - ETFs, Einzelaktien, Tagesgeld / Reserve -> 'excluded' (strikt draußen!)
 */
export function classifySection23Asset(
  pos: Pick<PortfolioPosition, 'wealthGroup' | 'isin' | 'customIsin'>,
  asset?: CatalogAsset
): Section23AssetClass {
  const effectiveIsin = (pos.isin ?? asset?.isin ?? pos.customIsin ?? '').trim();
  const isCrypto = pos.wealthGroup === 'krypto' || asset?.kind === 'crypto';
  const isMetal = pos.wealthGroup === 'edelmetalle' || asset?.kind === 'metal';

  if (isCrypto) {
    return effectiveIsin ? 'etc_review' : 'crypto';
  }
  if (isMetal) {
    return effectiveIsin ? 'etc_review' : 'physical_metal';
  }
  return 'excluded';
}

export function computeSection23DepotSummary(
  portfolioState: PortfolioState | undefined,
  taxYear?: number,
  todayIso: string = getLocalTodayIso()
): Section23DepotSummary {
  const currentYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const safeTaxYear =
    typeof taxYear === 'number' && Number.isFinite(taxYear)
      ? Math.round(taxYear)
      : currentYear;

  const yearSet = new Set<number>([currentYear, currentYear - 1, safeTaxYear]);

  if (!portfolioState || !Array.isArray(portfolioState.positions)) {
    return {
      taxYear: safeTaxYear,
      todayIso,
      availableTaxYears: Array.from(yearSet).sort((a, b) => b - a),
      hasRelevantPositions: false,
      hasEtcReviewItems: false,
      realizedShortTermGainsEur: 0,
      realizedShortTermLossesEur: 0,
      realizedShortTermNetEur: 0,
      realizedLongTermNetEur: 0,
      exceedsFreigrenze: false,
      taxableShortTermEur: 0,
      remainingHeadroomEur: SECTION_23_LIMIT_EUR,
      openShortTermUnrealizedNetEur: 0,
      openShortTermPositiveEur: 0,
      openShortTermLossEur: 0,
      openLongTermUnrealizedNetEur: 0,
      openLots: [],
      realizedSlices: [],
      etcReviewOpenLots: [],
      etcReviewRealizedSlices: [],
      missingCostBasisLotCount: 0,
      missingCostBasisRealizedCount: 0,
      migratedLotCount: 0,
    };
  }

  const allTxs = portfolioState.transactions ?? [];
  const accountNameById = new Map(
    (portfolioState.accounts ?? []).map((a) => [a.id, a.name])
  );

  for (const tx of allTxs) {
    if (tx.date && /^\d{4}/.test(tx.date)) {
      const y = Number(tx.date.slice(0, 4));
      if (Number.isFinite(y) && y >= 2010 && y <= currentYear + 1) {
        yearSet.add(y);
      }
    }
  }

  const openLots: Section23OpenLotRow[] = [];
  const realizedSlices: Section23RealizedSliceRow[] = [];
  const etcReviewOpenLots: Section23OpenLotRow[] = [];
  const etcReviewRealizedSlices: Section23RealizedSliceRow[] = [];

  let realizedShortTermGainsEur = 0;
  let realizedShortTermLossesEur = 0;
  let realizedLongTermNetEur = 0;
  let openShortTermPositiveEur = 0;
  let openShortTermLossEur = 0;
  let openLongTermUnrealizedNetEur = 0;
  let missingCostBasisLotCount = 0;
  let missingCostBasisRealizedCount = 0;
  let migratedLotCount = 0;
  let hasRelevantPositions = false;
  let hasEtcReviewItems = false;

  for (const pos of portfolioState.positions) {
    const asset = getCatalogAssetById(pos.catalogId);
    const assetClass = classifySection23Asset(pos, asset);
    if (assetClass === 'excluded') continue;

    // Sowohl offene als auch bereits geschlossene Positionen (isClosed) auswerten,
    // damit unterjährig komplett verkaufte BTC/Gold-Gewinne im Jahrestopf bleiben!
    const summary = computePositionLedgerSummary(
      pos,
      allTxs,
      portfolioState.fxUsdToEur,
      asset
    );

    const hasActivity =
      (!pos.isClosed && summary.openLots.length > 0) ||
      summary.realizedSlices.length > 0;
    if (!hasActivity) continue;

    const effectiveIsin = (pos.isin ?? asset?.isin ?? pos.customIsin ?? '').trim();
    const assetName =
      asset?.shortName ?? pos.customName ?? asset?.name ?? 'Position';
    const ticker = asset?.ticker ?? pos.customTicker ?? '–';
    const accountName = accountNameById.get(pos.accountId) ?? 'Hauptdepot';

    if (assetClass === 'etc_review') {
      hasEtcReviewItems = true;
    } else {
      hasRelevantPositions = true;
    }

    // 1. Realisierte Verkäufe im gewählten Steuerjahr `safeTaxYear`
    for (const slice of summary.realizedSlices) {
      const sliceYear = Number(slice.date.slice(0, 4));
      if (sliceYear !== safeTaxYear) continue;
      const isOverOneYear = isHeldOverOneYear(slice.purchaseDate, slice.date);
      const row: Section23RealizedSliceRow = {
        txId: slice.txId,
        positionId: pos.id,
        accountName,
        assetName,
        ticker,
        isin: effectiveIsin || null,
        assetClass,
        saleDate: slice.date,
        purchaseDate: slice.purchaseDate,
        quantity: slice.quantity,
        holdingDays: slice.holdingDays,
        isOverOneYear,
        realizedGainPreTaxEur: slice.missingCostBasis
          ? 0
          : roundHalfUpCents(slice.realizedGainPreTaxEur),
        missingCostBasis: slice.missingCostBasis,
      };

      if (assetClass === 'etc_review') {
        etcReviewRealizedSlices.push(row);
        continue;
      }

      realizedSlices.push(row);
      if (slice.missingCostBasis) {
        missingCostBasisRealizedCount += 1;
        continue;
      }

      if (isOverOneYear) {
        realizedLongTermNetEur = roundHalfUpCents(
          realizedLongTermNetEur + row.realizedGainPreTaxEur
        );
      } else if (row.realizedGainPreTaxEur >= 0) {
        realizedShortTermGainsEur = roundHalfUpCents(
          realizedShortTermGainsEur + row.realizedGainPreTaxEur
        );
      } else {
        realizedShortTermLossesEur = roundHalfUpCents(
          realizedShortTermLossesEur + row.realizedGainPreTaxEur
        );
      }
    }

    // 2. Offene (noch nicht verkaufte) FIFO-Tranchen
    if (!pos.isClosed && summary.openLots.length > 0) {
      const unitPriceEur =
        summary.openUnits > 0 ? summary.marketValueEur / summary.openUnits : 0;

      for (const lot of summary.openLots) {
        if (lot.remainingQty <= 1e-8) continue;
        const holding = calcSection23HoldingInfo(lot.purchaseDate, todayIso);
        const lotCost = lot.missingCostBasis
          ? null
          : roundHalfUpCents(lot.openGrossCostEur + lot.openBuyFeeEur);
        const lotMv = roundHalfUpCents(lot.remainingQty * unitPriceEur);
        const lotGain =
          lotCost === null ? null : roundHalfUpCents(lotMv - lotCost);

        const row: Section23OpenLotRow = {
          lotId: lot.lotId,
          positionId: pos.id,
          accountId: pos.accountId,
          accountName,
          assetName,
          ticker,
          isin: effectiveIsin || null,
          assetClass,
          purchaseDate: lot.purchaseDate,
          remainingQty: lot.remainingQty,
          costBasisEur: lotCost,
          marketValueEur: lotMv,
          unrealizedGainEur: lotGain,
          holding,
          transferredFromAccountId: lot.transferredFromAccountId,
          migrated: lot.migrated,
          missingCostBasis: lot.missingCostBasis,
        };

        if (assetClass === 'etc_review') {
          etcReviewOpenLots.push(row);
          continue;
        }

        openLots.push(row);
        if (lot.migrated) migratedLotCount += 1;
        if (lot.missingCostBasis) {
          missingCostBasisLotCount += 1;
          continue;
        }

        if (lotGain !== null) {
          if (holding.isOverOneYear) {
            openLongTermUnrealizedNetEur = roundHalfUpCents(
              openLongTermUnrealizedNetEur + lotGain
            );
          } else if (lotGain >= 0) {
            openShortTermPositiveEur = roundHalfUpCents(
              openShortTermPositiveEur + lotGain
            );
          } else {
            openShortTermLossEur = roundHalfUpCents(
              openShortTermLossEur + lotGain
            );
          }
        }
      }
    }
  }

  openLots.sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
  etcReviewOpenLots.sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
  realizedSlices.sort((a, b) => b.saleDate.localeCompare(a.saleDate));
  etcReviewRealizedSlices.sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  const realizedShortTermNetEur = roundHalfUpCents(
    realizedShortTermGainsEur + realizedShortTermLossesEur
  );
  // § 23 Abs. 3 Satz 5 EStG (Freigrenze, KEIN Freibetrag!):
  // < 1.000,00 € -> 0,00 € steuerpflichtig; >= 1.000,00 € -> voller Gewinn ab Euro 1 steuerpflichtig!
  const exceedsFreigrenze = realizedShortTermNetEur >= SECTION_23_LIMIT_EUR;
  const taxableShortTermEur = exceedsFreigrenze
    ? realizedShortTermNetEur
    : 0;
  const remainingHeadroomEur = exceedsFreigrenze
    ? 0
    : roundHalfUpCents(
        Math.max(0, SECTION_23_LIMIT_EUR - Math.max(0, realizedShortTermNetEur))
      );

  const openShortTermUnrealizedNetEur = roundHalfUpCents(
    openShortTermPositiveEur + openShortTermLossEur
  );

  return {
    taxYear: safeTaxYear,
    todayIso,
    availableTaxYears: Array.from(yearSet).sort((a, b) => b - a),
    hasRelevantPositions,
    hasEtcReviewItems,
    realizedShortTermGainsEur,
    realizedShortTermLossesEur,
    realizedShortTermNetEur,
    realizedLongTermNetEur,
    exceedsFreigrenze,
    taxableShortTermEur,
    remainingHeadroomEur,
    openShortTermUnrealizedNetEur,
    openShortTermPositiveEur,
    openShortTermLossEur,
    openLongTermUnrealizedNetEur,
    openLots,
    realizedSlices,
    etcReviewOpenLots,
    etcReviewRealizedSlices,
    missingCostBasisLotCount,
    missingCostBasisRealizedCount,
    migratedLotCount,
  };
}
