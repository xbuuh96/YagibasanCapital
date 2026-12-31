import { getLocalTodayIso } from './dateUtils';
import { getCatalogAssetById } from './portfolio/catalog';
import {
  buildMigratedOpeningTransaction,
  getFxRateToEur,
  roundHalfUpCents,
  sortTransactionsChronologically,
} from './portfolio/portfolioLedger';
import type {
  CatalogAsset,
  PortfolioAccount,
  PortfolioAutoSnapshot,
  PortfolioCurrency,
  PortfolioPosition,
  PortfolioState,
  PortfolioTransaction,
} from './portfolio/types';

export type VpTfsPct = 0 | 15 | 30 | 60 | 80;
export type VpPriceSourceKind = 'manual' | 'snapshot' | 'estimated';
export type VpDistSourceKind =
  | 'manual'
  | 'ledger_actual'
  | 'catalog_estimated'
  | 'none';

export interface VpEtfTaxOverride {
  /** Manueller Rücknahmepreis / Kurs zu Jahresbeginn YYYY in EUR je Anteil. */
  startPriceEur?: number;
  /** Manueller Rücknahmepreis / Kurs zu Jahresende YYYY in EUR je Anteil. */
  endPriceEur?: number;
  /** Optionale manuelle Brutto-Ausschüttung für das Steuerjahr YYYY in EUR (Gesamtposition). */
  distributionsGrossEur?: number;
  /** Optionale Überschreibung der Teilfreistellung nach § 20 InvStG (ohne 02 Depot zu ändern). */
  tfsPct?: VpTfsPct;
}

/** Key = `${taxYear}:${positionId}` (z. B. "2026:pos-vwce"). */
export type VpEtfOverridesMap = Record<string, VpEtfTaxOverride>;

/** Key = `${taxYear}:${accountId}` -> verteilter Freistellungsauftrag (EUR) je Bank/Depot. */
export type VpAccountFsaMap = Record<string, number>;

export const VP_TFS_OPTIONS: readonly {
  val: VpTfsPct;
  label: string;
  shortLabel: string;
}[] = [
  { val: 30, label: 'Aktien-ETF (30 %)', shortLabel: '30 %' },
  { val: 15, label: 'Mischfonds (15 %)', shortLabel: '15 %' },
  { val: 0, label: 'Renten / Geldmarkt (0 %)', shortLabel: '0 %' },
  { val: 60, label: 'Immobilienfonds (60 %)', shortLabel: '60 %' },
  { val: 80, label: 'Auslands-Immo (80 %)', shortLabel: '80 %' },
];

export interface VpTrancheDetail {
  lotId: string;
  purchaseDate: string;
  remainingQty: number;
  /** Gesetzliche Zwölftel-Monate nach § 18 Abs. 2 InvStG (1..12). */
  monthsHeld: number;
  twelfthFactor: number;
  migrated: boolean;
  transferredFromAccountId?: string;
}

export interface VpDepotEtfRowResult {
  positionId: string;
  accountId: string;
  accountName: string;
  accountColor: string;
  title: string;
  ticker: string;
  isin: string | null;
  distPolicy: 'acc' | 'dist';
  isReserveFund: boolean;
  /** Offene Anteile zum YYYY-12-31 (nach Splits, Überträgen und Verkäufen). */
  openUnits: number;
  /** Mit Zwölftel-Faktoren gewichtete Anteile (z. B. 100 Stk. ab Juli = 50). */
  weightedUnits: number;
  /** Durchschnittlicher Zwölftel-Anteil (1.0 = 12/12). */
  effectiveTwelfthsAvg: number;
  tranches: VpTrancheDetail[];
  hasMigratedLot: boolean;
  hasTransferredLot: boolean;
  /** Rücknahmepreis / Kurs zu Jahresbeginn YYYY in EUR je Anteil. */
  startPriceEur: number;
  startPriceSource: VpPriceSourceKind;
  startSnapshotDate: string | null;
  /** Rücknahmepreis / Kurs zu Jahresende YYYY in EUR je Anteil. */
  endPriceEur: number;
  endPriceSource: VpPriceSourceKind;
  endSnapshotDate: string | null;
  /** Jahresanfangswert der offenen Anteile (volle 12/12-Basis). */
  startValueFullEur: number;
  /** Gewichtete Basis für den Basisertrag (nach Zwölftel-Regel). */
  weightedStartValueEur: number;
  /** Voller Jahres-Basisertrag ohne Abzug von Ausschüttungen (nach Zwölftel-Regel). */
  rawBasisertragEur: number;
  /** Dem ETF zugeordnete Brutto-Ausschüttungen im Steuerjahr YYYY (vor QSt/KapESt/TFS). */
  distributionsGrossEur: number;
  distributionsSource: VpDistSourceKind;
  actualDividendTxCount: number;
  /** Mehrbetrag = (Kursende - Kursanfang) + Ausschüttung je Anteil. */
  mehrbetragPerUnitEur: number;
  isLossYear: boolean;
  isGainCapped: boolean;
  /** Nach Abzug eigener Ausschüttungen (vor Deckel & vor TFS). */
  afterDistributionsEur: number;
  /** Tatsächliche Vorabpauschale vor Teilfreistellung (nach Deckel & Zwölftel-Regel). */
  vapBeforeTfsEur: number;
  defaultTfsPct: VpTfsPct;
  effectiveTfsPct: VpTfsPct;
  /** Steuerpflichtige Vorabpauschale nach Teilfreistellung (§ 20 InvStG). */
  afterTfsEur: number;
  /** Steuerpflichtiger Anteil der Ausschüttungen nach Teilfreistellung. */
  distAfterTfsEur: number;
  /** Gesamter theoretischer FSA-Bedarf (Vorabpauschale + Ausschüttung nach TFS). */
  totalFsaNeededRawEur: number;
  /** Geschätzte Steuer dieses ETFs ohne Freistellungsauftrag (informativ je Zeile). */
  estimatedTaxNoFsaEur: number;
  hasAnyOverride: boolean;
}

export interface VpAccountBreakdownRow {
  accountId: string;
  accountName: string;
  accountColor: string;
  etfCount: number;
  vapBeforeTfsEur: number;
  afterTfsEur: number;
  distAfterTfsEur: number;
  totalFsaNeededRawEur: number;
  totalFsaNeededRoundedEur: number;
  /** Explizit eingetragener FSA (oder null, wenn noch Auto-Vorschlag aktiv ist). */
  explicitFsaEur: number | null;
  /** Im Rechenmodell tatsächlich angerechneter FSA für diese Bank/Depot. */
  appliedFsaEur: number;
  isAutoSuggestedFsa: boolean;
  taxableVorabEur: number;
  /** Empfohlene Kontodeckung / geschätzte Cash-Steuer für diese Bank im Januar. */
  estimatedCashTaxEur: number;
}

export interface VpDepotPortfolioResult {
  taxYear: number;
  activeBasiszinsPct: number;
  basisertragFactorPct: number;
  combinedTaxRatePct: number;
  rows: VpDepotEtfRowResult[];
  /** Anzahl der ETFs, die im Jahr YYYY vollständig verkauft wurden (0 € VAP). */
  soldOutInYearCount: number;
  /** Anzahl ignorierter Nicht-ETF-Positionen (Aktien, Krypto, Edelmetalle, Tagesgeld). */
  excludedNonEtfCount: number;
  /** True, wenn mindestens eine Depot-Position eine aktive ETF-Position im Jahr YYYY hat. */
  hasEtfs: boolean;
  /** True, wenn mindestens ein Kurs auf Basis einer Schätzung steht. */
  hasAnyEstimatedPrice: boolean;
  /** True, wenn mindestens eine Ausschüttung geschätzt wurde. */
  hasAnyEstimatedDist: boolean;
  /** True, wenn mindestens ein migrierter Altbestand enthalten ist. */
  hasAnyMigratedLot: boolean;
  accounts: VpAccountBreakdownRow[];
  hasExplicitAccountFsa: boolean;
  accountFsaAllocatedTotalEur: number;
  isAccountFsaOverAllocated: boolean;
  /** Aggregierte Summen (strikt aus den Einzel-ETF-Werten addiert!). */
  effectiveStartEtfEuro: number;
  effectiveBasisCapitalEuro: number;
  rawBasisertragEuro: number;
  distributionsEuro: number;
  distAfterTfsEuro: number;
  afterDistributionsEuro: number;
  cappedBasisertragEuro: number;
  afterTfsEuro: number;
  totalFsaNeededRawEuro: number;
  totalFsaNeededRoundedEuro: number;
  freeAllowanceEuro: number;
  taxableVorabEuro: number;
  estimatedCashTaxEuro: number;
  monthlyReserveEuro: number;
  isLossYear: boolean;
  isGainCapped: boolean;
  weightedAvgTfsPct: number;
  ref100kTaxEuro: number;
}

export function makeVpEtfOverrideKey(
  taxYear: number,
  positionId: string
): string {
  return `${taxYear}:${positionId}`;
}

export function makeVpAccountFsaKey(
  taxYear: number,
  accountId: string
): string {
  return `${taxYear}:${accountId}`;
}

export function isValidVpTfsPct(v: unknown): v is VpTfsPct {
  return v === 0 || v === 15 || v === 30 || v === 60 || v === 80;
}

/** Sanitized Loader für optionale Backup-/localStorage-Overrides (abwärtskompatibel!). */
export function sanitizeVpEtfOverrides(
  raw: unknown
): VpEtfOverridesMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: VpEtfOverridesMap = {};
  const entries = Object.entries(raw as Record<string, unknown>);
  for (const [key, val] of entries) {
    if (!/^\d{4}:.+$/.test(key)) continue;
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    const clean: VpEtfTaxOverride = {};
    if (
      typeof obj.startPriceEur === 'number' &&
      Number.isFinite(obj.startPriceEur) &&
      obj.startPriceEur > 0 &&
      obj.startPriceEur <= 10_000_000
    ) {
      clean.startPriceEur = Math.round(obj.startPriceEur * 10000) / 10000;
    }
    if (
      typeof obj.endPriceEur === 'number' &&
      Number.isFinite(obj.endPriceEur) &&
      obj.endPriceEur > 0 &&
      obj.endPriceEur <= 10_000_000
    ) {
      clean.endPriceEur = Math.round(obj.endPriceEur * 10000) / 10000;
    }
    if (
      typeof obj.distributionsGrossEur === 'number' &&
      Number.isFinite(obj.distributionsGrossEur) &&
      obj.distributionsGrossEur >= 0 &&
      obj.distributionsGrossEur <= 10_000_000
    ) {
      clean.distributionsGrossEur =
        Math.round(obj.distributionsGrossEur * 100) / 100;
    }
    if (isValidVpTfsPct(obj.tfsPct)) {
      clean.tfsPct = obj.tfsPct;
    }
    if (Object.keys(clean).length > 0) {
      out[key] = clean;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Sanitized Loader für optionale FSA-Verteilung je Bank/Depot. */
export function sanitizeVpAccountFsaMap(
  raw: unknown
): VpAccountFsaMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: VpAccountFsaMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}:.+$/.test(key)) continue;
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      out[key] = Math.min(10_000, Math.round(val));
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Strenger Filter nach § 18 InvStG:
 * - Einbezogen werden ausschließlich Investmentfonds / ETFs (inkl. Geldmarkt-/Anleihen-ETFs,
 *   auch wenn sie im Tracker in `reserve` liegen, wie `etf-xeon`).
 * - Einzelaktien, Krypto, physische Edelmetalle und Bank-Tagesgeld bleiben strikt außen vor!
 */
export function isTaxableFundPosition(
  pos: PortfolioPosition,
  asset?: CatalogAsset
): boolean {
  const effectiveAsset = asset ?? getCatalogAssetById(pos.catalogId);
  if (effectiveAsset) {
    return (
      effectiveAsset.kind === 'etf_ucits' || effectiveAsset.kind === 'etf_us'
    );
  }
  // Individuelle (nicht im Katalog enthaltene) Positionen:
  if (
    pos.wealthGroup === 'einzelaktien' ||
    pos.wealthGroup === 'krypto' ||
    pos.wealthGroup === 'edelmetalle'
  ) {
    return false;
  }
  if (pos.wealthGroup === 'etfs') {
    return true;
  }
  // Custom-Reserve-Position nur dann als Fonds/ETF erkennen, wenn ISIN + Fonds-/ETF-Begriff vorliegen.
  if (pos.wealthGroup === 'reserve') {
    const isin = (pos.isin ?? pos.customIsin ?? '').trim();
    const label = (pos.customName ?? '').trim();
    return (
      isin.length >= 12 &&
      /\b(etf|ucits|fonds|fund|overnight|money\s*market|geldmarkt|bond|anleihe|renten)\b/i.test(
        label
      )
    );
  }
  return false;
}

/** Standard-Teilfreistellung nach § 20 InvStG aus Katalog-Art & Name. */
export function inferDefaultTfsPct(
  pos: PortfolioPosition,
  asset?: CatalogAsset
): VpTfsPct {
  const effectiveAsset = asset ?? getCatalogAssetById(pos.catalogId);
  const lowerName = (effectiveAsset?.name ?? pos.customName ?? '').toLowerCase();

  // Offene Immobilienfonds (nicht börsennotierte REIT-Aktien-ETFs wie Property Yield!)
  if (
    /auslands[-\s]?immobilienfonds|global\s+real\s+estate\s+fund/i.test(
      lowerName
    )
  ) {
    return 80;
  }
  if (
    /offener?\s*immobilienfonds|hausinvest|uniimmo|grundbesitz|deka[-\s]?immobilien/i.test(
      lowerName
    )
  ) {
    return 60;
  }

  // Geldmarkt-, Renten- & Anleihen-ETFs (z. B. XEON in reserve)
  if (
    pos.wealthGroup === 'reserve' ||
    /overnight|geldmarkt|money\s*market|treasury|bond|anleihe|renten|xeon|dbx0an|gov|corp|high\s*yield|inflation/i.test(
      lowerName
    )
  ) {
    return 0;
  }

  // Mischfonds (mind. 25 % Aktienquote)
  if (
    /mischfonds|multi[-\s]?asset|balanced|lifestrategy\s*[246]0/i.test(
      lowerName
    )
  ) {
    return 15;
  }

  return 30;
}

/** Berechnet die Zwölftel-Monate nach § 18 Abs. 2 InvStG für ein Kaufdatum im Steuerjahr YYYY. */
export function calcInvStgTwelfths(
  purchaseDateIso: string,
  taxYear: number
): number {
  const yearStartIso = `${taxYear}-01-01`;
  const yearEndIso = `${taxYear}-12-31`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDateIso)) {
    return 12;
  }
  if (purchaseDateIso < yearStartIso) {
    return 12;
  }
  if (purchaseDateIso > yearEndIso) {
    return 0;
  }
  const month = Number(purchaseDateIso.slice(5, 7));
  if (!Number.isFinite(month) || month < 1 || month > 12) {
    return 12;
  }
  return Math.max(1, Math.min(12, 13 - month));
}

function getPositionCurrentPriceEur(
  pos: PortfolioPosition,
  fxUsdToEur: number
): number {
  if (pos.inputMode === 'lumpSum') {
    const val = pos.lumpSumValueEuro;
    return typeof val === 'number' && Number.isFinite(val) && val > 0
      ? val
      : 0;
  }
  const price = pos.currentPrice;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return 0;
  }
  return price * getFxRateToEur(pos.priceCurrency, fxUsdToEur);
}

/** Sucht in gespeicherten Snapshots gezielt nach Jahresanfangs- oder Jahresendkurs. */
function findSnapshotPriceForPosition(
  snapshots: readonly PortfolioAutoSnapshot[] | undefined,
  positionId: string,
  target: 'start' | 'end',
  taxYear: number
): { priceEur: number; date: string } | null {
  if (!Array.isArray(snapshots) || snapshots.length === 0) return null;

  const minIso =
    target === 'start' ? `${taxYear - 1}-12-27` : `${taxYear}-12-20`;
  const maxIso =
    target === 'start' ? `${taxYear}-01-10` : `${taxYear + 1}-01-05`;
  const targetMs = Date.UTC(
    target === 'start' ? taxYear : taxYear,
    target === 'start' ? 0 : 11,
    target === 'start' ? 1 : 31
  );

  let best: {
    priceEur: number;
    date: string;
    distMs: number;
    preferRank: number;
    ts: string;
  } | null = null;

  for (const snap of snapshots) {
    if (!snap || typeof snap.date !== 'string') continue;
    if (snap.date < minIso || snap.date > maxIso) continue;
    const entry = snap.positions?.[positionId];
    if (
      !entry ||
      typeof entry.priceEur !== 'number' ||
      !Number.isFinite(entry.priceEur) ||
      entry.priceEur <= 0
    ) {
      continue;
    }
    const [y, m, d] = snap.date.split('-').map(Number);
    const ms = Date.UTC(y, m - 1, d);
    const distMs = Math.abs(ms - targetMs);
    // Bei gleichem Abstand: für Jahresanfang den ersten Handelstag im Jan / letzten im Dez bevorzugen;
    // für Jahresende möglichst späten Dez-Tag bevorzugen.
    const preferRank =
      target === 'start'
        ? snap.date >= `${taxYear}-01-01`
          ? 0
          : 1
        : snap.date <= `${taxYear}-12-31`
          ? 0
          : 1;
    const ts = snap.ts ?? `${snap.date}T23:59:59Z`;

    if (
      !best ||
      distMs < best.distMs ||
      (distMs === best.distMs && preferRank < best.preferRank) ||
      (distMs === best.distMs &&
        preferRank === best.preferRank &&
        ts > best.ts)
    ) {
      best = { priceEur: entry.priceEur, date: snap.date, distMs, preferRank, ts };
    }
  }

  return best ? { priceEur: best.priceEur, date: best.date } : null;
}

interface ReplayLot {
  lotId: string;
  purchaseDate: string;
  seq: number;
  remainingQty: number;
  migrated: boolean;
  transferredFromAccountId?: string;
}

function sortReplayLots(lots: ReplayLot[]): void {
  lots.sort((a, b) => {
    const dCmp = a.purchaseDate.localeCompare(b.purchaseDate);
    if (dCmp !== 0) return dCmp;
    const sCmp = a.seq - b.seq;
    if (sCmp !== 0) return sCmp;
    return a.lotId.localeCompare(b.lotId);
  });
}

/**
 * Rekonstruiert alle offenen FIFO-Tranchen einer Position zum Stichtag YYYY-12-31
 * (rein lesend — berücksichtigt Splits, Verkäufe und Depotüberträge mit ursprünglichem Kaufdatum!).
 */
function replayOpenLotsAtYearEnd(
  pos: PortfolioPosition,
  allTransactions: readonly PortfolioTransaction[],
  fxUsdToEur: number,
  fxSource: PortfolioState['fxSource'],
  taxYear: number
): {
  lots: ReplayLot[];
  soldDuringYearQty: number;
  actualDividendsGrossEur: number;
  actualDividendTxCount: number;
} {
  const yearStartIso = `${taxYear}-01-01`;
  const yearEndIso = `${taxYear}-12-31`;

  let posTxs = sortTransactionsChronologically(
    allTransactions.filter((tx) => tx.positionId === pos.id)
  );

  // Legacy-Position ohne Transaktions-Ledger? Verlustfrei als migrierte Eröffnungsbuchung spiegeln.
  if (posTxs.length === 0 && !pos.isClosed) {
    const mig = buildMigratedOpeningTransaction(
      pos,
      fxUsdToEur,
      fxSource,
      getLocalTodayIso()
    );
    if (mig) posTxs = [mig];
  }

  const openLots: ReplayLot[] = [];
  let soldDuringYearQty = 0;
  let actualDividendsGrossEur = 0;
  let actualDividendTxCount = 0;

  for (const tx of posTxs) {
    if (tx.date > yearEndIso) continue;

    if (tx.type === 'buy' || tx.type === 'savings_plan') {
      const qty = Math.max(0, Number.isFinite(tx.quantity) ? tx.quantity : 0);
      if (qty <= 0) continue;
      openLots.push({
        lotId: tx.id,
        purchaseDate: tx.date,
        seq: tx.seq ?? 0,
        remainingQty: qty,
        migrated: Boolean(tx.migrated),
      });
      sortReplayLots(openLots);
    } else if (tx.type === 'split') {
      const num = tx.splitRatioNumerator ?? 0;
      const den = tx.splitRatioDenominator ?? 1;
      const ratio = den > 0 ? num / den : 0;
      if (Number.isFinite(ratio) && ratio > 0 && Math.abs(ratio - 1) > 1e-9) {
        for (const lot of openLots) {
          lot.remainingQty *= ratio;
        }
      }
    } else if (tx.type === 'transfer_in') {
      if (Array.isArray(tx.transferredLots) && tx.transferredLots.length > 0) {
        tx.transferredLots.forEach((snap, idx) => {
          const qty = Math.max(0, snap.quantity);
          if (qty <= 0) return;
          openLots.push({
            lotId: `${tx.id}-l${idx}`,
            // Ursprüngliches Kaufdatum zwingend beibehalten (§ 18 Abs. 2 InvStG)!
            purchaseDate: snap.purchaseDate,
            seq: snap.seq,
            remainingQty: qty,
            migrated: Boolean(snap.migrated),
            transferredFromAccountId: tx.counterpartyAccountId,
          });
        });
        sortReplayLots(openLots);
      } else {
        const qty = Math.max(0, tx.quantity);
        if (qty > 0) {
          openLots.push({
            lotId: tx.id,
            purchaseDate: tx.date,
            seq: tx.seq ?? 0,
            remainingQty: qty,
            migrated: Boolean(tx.migrated),
            transferredFromAccountId: tx.counterpartyAccountId,
          });
          sortReplayLots(openLots);
        }
      }
    } else if (tx.type === 'transfer_out') {
      sortReplayLots(openLots);
      let rem = Math.max(0, tx.quantity);
      while (rem > 1e-8 && openLots.length > 0) {
        const lot = openLots[0];
        const take = Math.min(lot.remainingQty, rem);
        lot.remainingQty -= take;
        if (lot.remainingQty <= 1e-8) openLots.shift();
        rem -= take;
      }
    } else if (tx.type === 'sell') {
      sortReplayLots(openLots);
      const sellQty = Math.max(0, tx.quantity);
      if (sellQty <= 0) continue;
      if (tx.date >= yearStartIso && tx.date <= yearEndIso) {
        soldDuringYearQty += sellQty;
      }
      let rem = sellQty;
      while (rem > 1e-8 && openLots.length > 0) {
        const lot = openLots[0];
        const take = Math.min(lot.remainingQty, rem);
        lot.remainingQty -= take;
        if (lot.remainingQty <= 1e-8) openLots.shift();
        rem -= take;
      }
    } else if (tx.type === 'dividend') {
      // Nur Brutto-Ausschüttungen exakt für das Steuerjahr YYYY (vor QSt/KapESt/TFS!).
      if (tx.date >= yearStartIso && tx.date <= yearEndIso) {
        const gross = Math.max(
          0,
          Number.isFinite(tx.grossAmountEur) ? tx.grossAmountEur : 0
        );
        actualDividendsGrossEur += gross;
        actualDividendTxCount += 1;
      }
    }
  }

  sortReplayLots(openLots);
  return {
    lots: openLots.filter((l) => l.remainingQty > 1e-8),
    soldDuringYearQty,
    actualDividendsGrossEur: roundHalfUpCents(actualDividendsGrossEur),
    actualDividendTxCount,
  };
}

/** Zentrale, rein lesende Vorabpauschale-Berechnung je ETF & je Depot (§ 18 & § 20 InvStG). */
export function computeDepotVorabpauschale(params: {
  portfolioState: PortfolioState;
  taxYear: number;
  activeBasiszinsPct: number;
  combinedTaxRate: number;
  fallbackAnnualGainPct: number;
  allowanceTotal: number;
  allowanceUsed: number;
  etfOverrides?: VpEtfOverridesMap;
  accountFsaMap?: VpAccountFsaMap;
}): VpDepotPortfolioResult {
  const {
    portfolioState,
    taxYear,
    activeBasiszinsPct,
    combinedTaxRate,
    fallbackAnnualGainPct,
    allowanceTotal,
    allowanceUsed,
    etfOverrides,
    accountFsaMap,
  } = params;

  const basiszinsClamped = Math.min(6, Math.max(0, activeBasiszinsPct));
  const basisertragFactor = (basiszinsClamped / 100) * 0.7;
  const basisertragFactorPct = basisertragFactor * 100;
  const safeRate =
    Number.isFinite(combinedTaxRate) && combinedTaxRate >= 0
      ? combinedTaxRate
      : 0.26375;

  const accountMap = new Map<string, PortfolioAccount>();
  for (const acc of portfolioState.accounts ?? []) {
    accountMap.set(acc.id, acc);
  }

  const allTxs = portfolioState.transactions ?? [];
  const snapshots = portfolioState.portfolioSnapshots;
  const fx = portfolioState.fxUsdToEur;

  const rows: VpDepotEtfRowResult[] = [];
  let soldOutInYearCount = 0;
  let excludedNonEtfCount = 0;

  for (const pos of portfolioState.positions ?? []) {
    const asset = getCatalogAssetById(pos.catalogId);
    if (!isTaxableFundPosition(pos, asset)) {
      if (!pos.isClosed) excludedNonEtfCount += 1;
      continue;
    }

    const replay = replayOpenLotsAtYearEnd(
      pos,
      allTxs,
      fx,
      portfolioState.fxSource,
      taxYear
    );

    const openUnits = replay.lots.reduce((s, l) => s + l.remainingQty, 0);
    if (openUnits <= 1e-8) {
      if (replay.soldDuringYearQty > 1e-8) {
        soldOutInYearCount += 1;
      }
      continue;
    }

    const ovKey = makeVpEtfOverrideKey(taxYear, pos.id);
    const ov = etfOverrides?.[ovKey];

    // 1. Kurs Jahresende YYYY (Manuell -> Snapshot -> Depot-Kurs geschätzt)
    const snapEnd = findSnapshotPriceForPosition(snapshots, pos.id, 'end', taxYear);
    const currentPosPriceEur = getPositionCurrentPriceEur(pos, fx);
    let endPriceEur = 0;
    let endPriceSource: VpPriceSourceKind = 'estimated';
    let endSnapshotDate: string | null = null;

    if (ov?.endPriceEur !== undefined && ov.endPriceEur > 0) {
      endPriceEur = ov.endPriceEur;
      endPriceSource = 'manual';
    } else if (snapEnd) {
      endPriceEur = snapEnd.priceEur;
      endPriceSource = 'snapshot';
      endSnapshotDate = snapEnd.date;
    } else {
      endPriceEur = currentPosPriceEur;
      endPriceSource = 'estimated';
    }

    // 2. Kurs Jahresanfang YYYY (Manuell -> Snapshot -> Rückrechnung über Jahres-Wertzuwachs %)
    const snapStart = findSnapshotPriceForPosition(
      snapshots,
      pos.id,
      'start',
      taxYear
    );
    let startPriceEur = 0;
    let startPriceSource: VpPriceSourceKind = 'estimated';
    let startSnapshotDate: string | null = null;

    if (ov?.startPriceEur !== undefined && ov.startPriceEur > 0) {
      startPriceEur = ov.startPriceEur;
      startPriceSource = 'manual';
    } else if (snapStart) {
      startPriceEur = snapStart.priceEur;
      startPriceSource = 'snapshot';
      startSnapshotDate = snapStart.date;
    } else if (endPriceEur > 0) {
      const safeGainPct = Math.min(999, Math.max(-99, fallbackAnnualGainPct));
      const gainFactor = 1 + safeGainPct / 100;
      startPriceEur = gainFactor > 0.01 ? endPriceEur / gainFactor : endPriceEur;
      startPriceSource = 'estimated';
    }

    // 3. Tranchen & Zwölftel-Regel (§ 18 Abs. 2 InvStG)
    const tranches: VpTrancheDetail[] = replay.lots.map((lot) => {
      const monthsHeld = calcInvStgTwelfths(lot.purchaseDate, taxYear);
      return {
        lotId: lot.lotId,
        purchaseDate: lot.purchaseDate,
        remainingQty: lot.remainingQty,
        monthsHeld,
        twelfthFactor: monthsHeld / 12,
        migrated: lot.migrated,
        transferredFromAccountId: lot.transferredFromAccountId,
      };
    });

    const weightedUnits = tranches.reduce(
      (s, t) => s + t.remainingQty * t.twelfthFactor,
      0
    );
    const effectiveTwelfthsAvg =
      openUnits > 0 ? weightedUnits / openUnits : 1;

    const hasMigratedLot = tranches.some((t) => t.migrated);
    const hasTransferredLot = tranches.some((t) =>
      Boolean(t.transferredFromAccountId)
    );

    // 4. Eigene Brutto-Ausschüttungen dieses ETFs im Steuerjahr YYYY
    const distPolicy: 'acc' | 'dist' =
      pos.overrideDistPolicy === 'dist' || pos.overrideDistPolicy === 'acc'
        ? pos.overrideDistPolicy
        : asset?.distPolicy === 'dist'
          ? 'dist'
          : 'acc';

    const yieldPct =
      typeof pos.overrideDividendYieldPct === 'number' &&
      Number.isFinite(pos.overrideDividendYieldPct) &&
      pos.overrideDividendYieldPct >= 0
        ? pos.overrideDividendYieldPct
        : typeof asset?.dividendYieldPct === 'number' &&
            Number.isFinite(asset.dividendYieldPct) &&
            asset.dividendYieldPct >= 0
          ? asset.dividendYieldPct
          : 0;

    let distributionsGrossEur = 0;
    let distributionsSource: VpDistSourceKind = 'none';

    if (ov?.distributionsGrossEur !== undefined) {
      distributionsGrossEur = roundHalfUpCents(
        Math.max(0, ov.distributionsGrossEur)
      );
      distributionsSource = 'manual';
    } else if (replay.actualDividendTxCount > 0) {
      distributionsGrossEur = replay.actualDividendsGrossEur;
      distributionsSource = 'ledger_actual';
    } else if (distPolicy === 'dist' && yieldPct > 0 && endPriceEur > 0) {
      // Nur für gewichtete Haltedauer schätzen, um Dez-Käufe nicht zu überhöhen
      distributionsGrossEur = roundHalfUpCents(
        weightedUnits * endPriceEur * (yieldPct / 100)
      );
      distributionsSource = 'catalog_estimated';
    }

    // 5. Gesetzliche Berechnung je ETF (§ 18 Abs. 1 & 2 InvStG — KEIN Verrechnen zwischen ETFs!)
    const startValueFullEur = roundHalfUpCents(openUnits * startPriceEur);
    const weightedStartValueEur = roundHalfUpCents(weightedUnits * startPriceEur);
    const fullYearBasisertragPerUnit = startPriceEur * basisertragFactor;
    const rawBasisertragEur = roundHalfUpCents(
      weightedUnits * fullYearBasisertragPerUnit
    );

    const distPerUnit = openUnits > 0 ? distributionsGrossEur / openUnits : 0;
    const priceDeltaPerUnit = endPriceEur - startPriceEur;
    const mehrbetragPerUnitEur = priceDeltaPerUnit + distPerUnit;
    const isLossYear = mehrbetragPerUnitEur <= 0;

    const afterDistributionsPerUnit = Math.max(
      0,
      fullYearBasisertragPerUnit - distPerUnit
    );
    const afterDistributionsEur = roundHalfUpCents(
      weightedUnits * afterDistributionsPerUnit
    );

    // Äquivalent zu max(0, min(Basisertrag, (Ende - Anfang) + Aussch.) - Aussch.)
    const vapBeforeTwelfthsPerUnit = isLossYear
      ? 0
      : Math.max(0, Math.min(afterDistributionsPerUnit, priceDeltaPerUnit));

    const isGainCapped =
      !isLossYear &&
      afterDistributionsPerUnit > 1e-6 &&
      priceDeltaPerUnit + 1e-6 < afterDistributionsPerUnit;

    const vapBeforeTfsEur = roundHalfUpCents(
      weightedUnits * vapBeforeTwelfthsPerUnit
    );

    // 6. Teilfreistellung je ETF (§ 20 InvStG)
    const defaultTfsPct = inferDefaultTfsPct(pos, asset);
    const effectiveTfsPct: VpTfsPct =
      ov?.tfsPct !== undefined && isValidVpTfsPct(ov.tfsPct)
        ? ov.tfsPct
        : defaultTfsPct;
    const tfsFactor = (100 - effectiveTfsPct) / 100;

    const afterTfsEur = roundHalfUpCents(vapBeforeTfsEur * tfsFactor);
    const distAfterTfsEur = roundHalfUpCents(distributionsGrossEur * tfsFactor);
    const totalFsaNeededRawEur = roundHalfUpCents(afterTfsEur + distAfterTfsEur);
    const estimatedTaxNoFsaEur = roundHalfUpCents(afterTfsEur * safeRate);

    const acc = accountMap.get(pos.accountId);
    const title =
      asset?.shortName ?? asset?.name ?? pos.customName ?? 'ETF-Position';
    const ticker = asset?.ticker ?? pos.customTicker ?? 'ETF';
    const isin = (pos.isin ?? asset?.isin ?? pos.customIsin ?? '').trim() || null;

    rows.push({
      positionId: pos.id,
      accountId: pos.accountId,
      accountName: acc?.name ?? 'Hauptdepot',
      accountColor: acc?.color ?? '#e0937a',
      title,
      ticker,
      isin,
      distPolicy,
      isReserveFund: pos.wealthGroup === 'reserve',
      openUnits,
      weightedUnits,
      effectiveTwelfthsAvg,
      tranches,
      hasMigratedLot,
      hasTransferredLot,
      startPriceEur,
      startPriceSource,
      startSnapshotDate,
      endPriceEur,
      endPriceSource,
      endSnapshotDate,
      startValueFullEur,
      weightedStartValueEur,
      rawBasisertragEur,
      distributionsGrossEur,
      distributionsSource,
      actualDividendTxCount: replay.actualDividendTxCount,
      mehrbetragPerUnitEur,
      isLossYear,
      isGainCapped,
      afterDistributionsEur,
      vapBeforeTfsEur,
      defaultTfsPct,
      effectiveTfsPct,
      afterTfsEur,
      distAfterTfsEur,
      totalFsaNeededRawEur,
      estimatedTaxNoFsaEur,
      hasAnyOverride: Boolean(ov && Object.keys(ov).length > 0),
    });
  }

  // Deterministische Sortierung: nach Depotname, dann nach Titel
  rows.sort((a, b) => {
    const accCmp = a.accountName.localeCompare(b.accountName, 'de');
    if (accCmp !== 0) return accCmp;
    return a.title.localeCompare(b.title, 'de');
  });

  // 7. Aufteilung je Bank / Depot für FSA & Januar-Kontodeckung
  const freeAllowanceEuro = Math.max(
    0,
    Math.round(allowanceTotal) - Math.max(0, Math.round(allowanceUsed))
  );

  const groupedAccounts = new Map<
    string,
    {
      accountId: string;
      accountName: string;
      accountColor: string;
      etfCount: number;
      vapBeforeTfsEur: number;
      afterTfsEur: number;
      distAfterTfsEur: number;
      totalFsaNeededRawEur: number;
    }
  >();

  for (const r of rows) {
    const existing = groupedAccounts.get(r.accountId);
    if (existing) {
      existing.etfCount += 1;
      existing.vapBeforeTfsEur = roundHalfUpCents(
        existing.vapBeforeTfsEur + r.vapBeforeTfsEur
      );
      existing.afterTfsEur = roundHalfUpCents(
        existing.afterTfsEur + r.afterTfsEur
      );
      existing.distAfterTfsEur = roundHalfUpCents(
        existing.distAfterTfsEur + r.distAfterTfsEur
      );
      existing.totalFsaNeededRawEur = roundHalfUpCents(
        existing.totalFsaNeededRawEur + r.totalFsaNeededRawEur
      );
    } else {
      groupedAccounts.set(r.accountId, {
        accountId: r.accountId,
        accountName: r.accountName,
        accountColor: r.accountColor,
        etfCount: 1,
        vapBeforeTfsEur: r.vapBeforeTfsEur,
        afterTfsEur: r.afterTfsEur,
        distAfterTfsEur: r.distAfterTfsEur,
        totalFsaNeededRawEur: r.totalFsaNeededRawEur,
      });
    }
  }

  const accountGroups = Array.from(groupedAccounts.values()).sort((a, b) =>
    a.accountName.localeCompare(b.accountName, 'de')
  );

  const hasExplicitAccountFsa =
    accountGroups.length >= 2 &&
    accountGroups.some((g) => {
      const k = makeVpAccountFsaKey(taxYear, g.accountId);
      return (
        accountFsaMap !== undefined &&
        Object.prototype.hasOwnProperty.call(accountFsaMap, k)
      );
    });

  let remainingAutoFree = freeAllowanceEuro;
  let accountFsaAllocatedTotalEur = 0;

  const accounts: VpAccountBreakdownRow[] = accountGroups.map((g) => {
    const k = makeVpAccountFsaKey(taxYear, g.accountId);
    const hasExplicitForThis =
      hasExplicitAccountFsa &&
      accountFsaMap !== undefined &&
      Object.prototype.hasOwnProperty.call(accountFsaMap, k);

    const explicitFsaEur = hasExplicitForThis
      ? Math.max(0, Math.round(accountFsaMap![k] ?? 0))
      : null;

    let appliedFsaEur = 0;
    let isAutoSuggestedFsa = false;

    if (hasExplicitAccountFsa) {
      appliedFsaEur = explicitFsaEur ?? 0;
    } else if (accountGroups.length === 1) {
      appliedFsaEur = freeAllowanceEuro;
    } else {
      appliedFsaEur = Math.min(remainingAutoFree, g.afterTfsEur);
      remainingAutoFree = Math.max(0, remainingAutoFree - appliedFsaEur);
      isAutoSuggestedFsa = true;
    }

    accountFsaAllocatedTotalEur += hasExplicitAccountFsa
      ? explicitFsaEur ?? 0
      : appliedFsaEur;

    const taxableVorabEur = roundHalfUpCents(
      Math.max(0, g.afterTfsEur - appliedFsaEur)
    );
    const estimatedCashTaxEur = roundHalfUpCents(taxableVorabEur * safeRate);

    return {
      ...g,
      totalFsaNeededRoundedEur:
        Math.ceil(g.totalFsaNeededRawEur / 10) * 10,
      explicitFsaEur,
      appliedFsaEur: roundHalfUpCents(appliedFsaEur),
      isAutoSuggestedFsa,
      taxableVorabEur,
      estimatedCashTaxEur,
    };
  });

  const isAccountFsaOverAllocated =
    hasExplicitAccountFsa &&
    accountFsaAllocatedTotalEur > Math.max(0, Math.round(allowanceTotal));

  // 8. Gesamtsummen strikt aus den einzelnen ETFs / Banken addiert (KEIN Cross-Offset!)
  const effectiveStartEtfEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.startValueFullEur, 0)
  );
  const effectiveBasisCapitalEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.weightedStartValueEur, 0)
  );
  const rawBasisertragEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.rawBasisertragEur, 0)
  );
  const distributionsEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.distributionsGrossEur, 0)
  );
  const distAfterTfsEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.distAfterTfsEur, 0)
  );
  const afterDistributionsEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.afterDistributionsEur, 0)
  );
  const cappedBasisertragEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.vapBeforeTfsEur, 0)
  );
  const afterTfsEuro = roundHalfUpCents(
    rows.reduce((s, r) => s + r.afterTfsEur, 0)
  );
  const totalFsaNeededRawEuro = roundHalfUpCents(
    afterTfsEuro + distAfterTfsEuro
  );
  const totalFsaNeededRoundedEuro =
    Math.ceil(totalFsaNeededRawEuro / 10) * 10;

  const taxableVorabEuro = roundHalfUpCents(
    accounts.reduce((s, a) => s + a.taxableVorabEur, 0)
  );
  const estimatedCashTaxEuro = roundHalfUpCents(
    accounts.reduce((s, a) => s + a.estimatedCashTaxEur, 0)
  );
  const monthlyReserveEuro =
    estimatedCashTaxEuro > 0 ? Math.ceil(estimatedCashTaxEuro / 12) : 0;

  const weightedAvgTfsPct =
    cappedBasisertragEuro > 0
      ? (1 - afterTfsEuro / cappedBasisertragEuro) * 100
      : effectiveBasisCapitalEuro > 0
        ? rows.reduce((s, r) => s + r.weightedStartValueEur * r.effectiveTfsPct, 0) /
          effectiveBasisCapitalEuro
        : 30;

  const isLossYear = rows.length > 0 && rows.every((r) => r.isLossYear);
  const isGainCapped = rows.some((r) => r.isGainCapped);
  const ref100kTaxEuro = 100_000 * basisertragFactor * 0.7 * safeRate;

  return {
    taxYear,
    activeBasiszinsPct: basiszinsClamped,
    basisertragFactorPct,
    combinedTaxRatePct: safeRate * 100,
    rows,
    soldOutInYearCount,
    excludedNonEtfCount,
    hasEtfs: rows.length > 0,
    hasAnyEstimatedPrice: rows.some(
      (r) =>
        r.startPriceSource === 'estimated' || r.endPriceSource === 'estimated'
    ),
    hasAnyEstimatedDist: rows.some(
      (r) => r.distributionsSource === 'catalog_estimated'
    ),
    hasAnyMigratedLot: rows.some((r) => r.hasMigratedLot),
    accounts,
    hasExplicitAccountFsa,
    accountFsaAllocatedTotalEur: Math.round(accountFsaAllocatedTotalEur),
    isAccountFsaOverAllocated,
    effectiveStartEtfEuro,
    effectiveBasisCapitalEuro,
    rawBasisertragEuro,
    distributionsEuro,
    distAfterTfsEuro,
    afterDistributionsEuro,
    cappedBasisertragEuro,
    afterTfsEuro,
    totalFsaNeededRawEuro,
    totalFsaNeededRoundedEuro,
    freeAllowanceEuro,
    taxableVorabEuro,
    estimatedCashTaxEuro,
    monthlyReserveEuro,
    isLossYear,
    isGainCapped,
    weightedAvgTfsPct,
    ref100kTaxEuro,
  };
}

/** Kleine Hilfsfunktion, um den Typ PortfolioCurrency importiert zu behalten (falls benötigt). */
export type { PortfolioCurrency };
