import type { WealthItem } from '../WealthAllocationCard';

export type AssetKind =
  | 'etf_ucits'
  | 'etf_us'
  | 'stock_us'
  | 'stock_eu'
  | 'crypto'
  | 'metal';

export type WealthGroupTarget =
  | 'etfs'
  | 'einzelaktien'
  | 'krypto'
  | 'edelmetalle'
  | 'reserve';

export type PortfolioCurrency = 'EUR' | 'USD' | 'CHF' | 'GBP';

export type PortfolioSyncGroup =
  | 'etfs'
  | 'einzelaktien'
  | 'krypto'
  | 'edelmetalle';

export type PortfolioTransactionType =
  | 'buy'
  | 'savings_plan'
  | 'sell'
  | 'dividend'
  | 'split'
  | 'transfer_in'
  | 'transfer_out';

export type PortfolioTransactionOrigin = 'manual' | 'migrated' | 'savings_plan';

export interface PortfolioTransferredLotSnapshot {
  /** Ursprüngliches Kaufdatum (bleibt nach Übertrag & Split für FIFO und § 23 EStG erhalten!). */
  purchaseDate: string;
  seq: number;
  quantity: number;
  /** Brutto-Anschaffungskosten in EUR (ohne Kaufgebühr) für diesen übertragenen Anteil. */
  openGrossCostEur: number;
  /** Anteilige Kaufnebenkosten in EUR, die mitübertragen werden. */
  openBuyFeeEur: number;
  /** Ursprünglicher Stückpreis in Originalwährung (ohne Kaufgebühr). */
  unitPriceOriginalExFee: number;
  currency: PortfolioCurrency;
  fxRateAtBuy: number;
  missingCostBasis?: boolean;
  migrated?: boolean;
  fxEstimatedOnMigration?: boolean;
}

export interface PortfolioTransaction {
  id: string;
  positionId: string;
  accountId: string;
  type: PortfolioTransactionType;
  /** Buchungsdatum (YYYY-MM-DD, Europe/Berlin). */
  date: string;
  /** Monotoner Sortierindex für deterministische Reihenfolge taggleicher Buchungen. */
  seq: number;
  /** Optionaler exakter ISO-Zeitstempel (UTC) für Intraday-Snapshot-Zuordnung. */
  ts?: string;
  /** Erstellungszeitpunkt (ISO UTC). */
  createdAt: string;
  /** Exakte Stückzahl inkl. Bruchstücke (0 bei split, optionale gehaltene Stückzahl bei dividend). */
  quantity: number;
  /** Ausführungskurs bzw. Brutto-Dividende je Stück in Originalwährung. */
  priceOriginal: number;
  currency: PortfolioCurrency;
  /** Historischer Wechselkurs zum Buchungszeitpunkt (1 Einheit `currency` = x EUR). */
  fxRateToEur: number;
  /** Echter gezahlter/erhaltener Brutto-EUR-Betrag vor Gebühren & Steuern (0 nur bei missingCostBasis). */
  grossAmountEur: number;
  /** Optionaler Marktwert zum Zeitpunkt der Ersterfassung im Tracker (verhindert Fake-TTWROR beim Eintragen alter Bestände). */
  entryMarketValueEur?: number;
  /** Order-/Ausführungsgebühren in EUR (>= 0). */
  feeEur: number;
  /** Deutsche Steuern (KapESt + Soli + KiSt) in EUR (>= 0, getrennt von Quellensteuer). */
  taxEur: number;
  /** Ausländische Quellensteuer in EUR (>= 0, getrennt von taxEur — keine Doppelzählung!). */
  withholdingTaxEur?: number;
  /** Split-Verhältnis Zähler (z. B. 4 bei 4:1-Split). */
  splitRatioNumerator?: number;
  /** Split-Verhältnis Nenner (z. B. 1 bei 4:1-Split). */
  splitRatioDenominator?: number;
  /** Gekoppelte Gegenbuchungs-ID bei atomaren Depotüberträgen (transfer_out <-> transfer_in). */
  linkedTransactionId?: string;
  /** Ziel- bzw. Quell-Depot-ID bei Depotüberträgen. */
  counterpartyAccountId?: string;
  /** Ziel- bzw. Quell-Positions-ID bei Depotüberträgen. */
  counterpartyPositionId?: string;
  /** Exakte mitübertragene FIFO-Tranchen (nur bei transfer_out / transfer_in). */
  transferredLots?: PortfolioTransferredLotSnapshot[];
  origin: PortfolioTransactionOrigin;
  /** true bei automatisch aus Altdaten erzeugter Eröffnungsbuchung. */
  migrated?: boolean;
  /** true, wenn für eine migrierte Altposition kein Einstandswert bekannt war (nie 0 € erfinden!). */
  missingCostBasis?: boolean;
  /** true, wenn bei der Migration kein historischer FX-Kurs bekannt war (geschätzter/eingefrorener Startkurs). */
  fxEstimatedOnMigration?: boolean;
  note?: string;
}

export interface PortfolioSavingsPlanTemplate {
  id: string;
  positionId: string;
  accountId: string;
  amountEur: number;
  feeEur: number;
  cadence: 'monthly' | 'biweekly' | 'quarterly';
  executionDay: number;
  startDate: string;
  lastExecutedDate?: string;
  active: boolean;
}

export type DonutSyncMode = 'auto' | 'items' | 'groups';

export type DistPolicy = 'acc' | 'dist' | 'none';

export type DataQuality = 'verified' | 'editable';

export type PriceSource = 'manual' | 'csv' | 'fx' | 'api';

export type SpotSymbol = 'BTC' | 'ETH' | 'XAU' | 'XAG';

export type SpotUnit = 'coin' | 'troy_oz' | 'gram';

export interface RegionExposure {
  us?: number;
  europe?: number;
  japan?: number;
  em?: number;
  pacificExJapan?: number;
  other?: number;
}

export interface SectorExposure {
  tech?: number;
  financials?: number;
  healthcare?: number;
  consumer?: number;
  industrials?: number;
  communication?: number;
  energy?: number;
  realEstate?: number;
  materials?: number;
  utilities?: number;
  other?: number;
}

export interface HoldingWeight {
  catalogId?: string;
  ticker: string;
  name: string;
  weightPct: number;
}

export interface CatalogAsset {
  id: string;
  name: string;
  shortName: string;
  ticker: string;
  altTickers?: string[];
  aliases?: string[];
  isin?: string;
  wkn?: string;
  kind: AssetKind;
  wealthGroup: WealthGroupTarget;
  provider?: string;
  currency: 'EUR' | 'USD' | 'CHF';
  country: string;
  sector?: string;
  terPct?: number;
  tdPct?: number;
  distPolicy: DistPolicy;
  replication?: 'physical' | 'sampling' | 'swap';
  dividendYieldPct?: number;
  dividendMonths?: number[];
  typicalEarningsMonths?: number[];
  irUrl?: string;
  isUsDomiciledPriipsWarning?: boolean;
  ucitsAlternativeIds?: string[];
  holdingsCount?: number;
  holdingsStand?: string;
  topHoldings?: HoldingWeight[];
  regions?: RegionExposure;
  sectors?: SectorExposure;
  monogramColor?: string;
  /**
   * Konservative Modell-Annahme für langfristige Projektionen (z. B. 7,0 % ETF,
   * 7,5 % Einzelaktie, 8,0 % Krypto, 2,0 % Edelmetalle, 1,5–2,5 % Geldmarkt).
   * Niemals historische Rallye-Renditen hinterlegen!
   */
  defaultExpectedReturnPct: number;
  /**
   * Optionaler reiner Info-Hinweis zur historischen Wertentwicklung.
   * Überschreibt niemals automatisch expectedReturn / Modell-Renditen!
   */
  histReturnNote?: string;
  /** Optionaler sachlicher Produkthinweis (z. B. Sektorfokus oder Optionsstrategie). */
  note?: string;
  dataQuality: DataQuality;
  dataStand: string;
  /** Optionales Live-Spot-Symbol für gold-api.com (nur BTC, ETH, XAU, XAG). */
  spotSymbol?: SpotSymbol;
}

export interface PortfolioAccount {
  id: string;
  name: string;
  color: string;
}

export interface PortfolioPosition {
  id: string;
  accountId: string;
  catalogId?: string;
  customName?: string;
  customTicker?: string;
  customIsin?: string;
  wealthGroup: WealthGroupTarget;
  inputMode: 'units' | 'lumpSum';
  units?: number;
  avgBuyPrice?: number;
  buyCurrency: PortfolioCurrency;
  currentPrice?: number;
  priceCurrency: PortfolioCurrency;
  lumpSumValueEuro?: number;
  lumpSumCostEuro?: number;
  /** Vorheriger Kurs bzw. Pauschalwert vor dem letzten Monats-Update für Delta-Anzeige. */
  previousPrice?: number;
  /** Währung von `previousPrice`, damit Währungswechsel keinen falschen Delta-Sprung erzeugt. */
  previousPriceCurrency?: PortfolioCurrency;
  /** Stückzahl beim letzten Vergleichs-Update (verhindert Multiplikation alter Kursdeltas auf Nachkäufe). */
  previousUnits?: number;
  previousLumpSumValueEuro?: number;
  previousUpdatedAt?: string;
  /** true nach vollständigem Verkauf (units === 0): ausgeblendet in aktiver Tabelle, Historie bleibt intakt! */
  isClosed?: boolean;
  /** Optionales erstes Kaufdatum (YYYY-MM-DD) für ehrliche IZF-Berechnung (XIRR-Näherung). */
  firstBuyDate?: string;
  overrideTerPct?: number;
  overrideTdPct?: number;
  overrideDistPolicy?: DistPolicy;
  overrideDividendYieldPct?: number;
  overrideDividendMonths?: number[];
  overrideExpectedReturnPct?: number;
  histReturnNote?: string;
  lastUpdatedAt: string;
  priceSource: PriceSource;
  /** Optional: normierte 12-stellige ISIN (ISO 6166) für automatischen EUR-Kursabruf. */
  isin?: string;
  /** Optional: Operating-MIC des bevorzugten Börsenplatzes (z. B. XETR, TGAT, XFRA, XSTU, XPAR, XAMS). */
  exchangeMic?: string;
  /** Optional: tatsächlich gelieferter Handelsplatz des letzten abgerufenen Kurses (z. B. TGAT abends). */
  lastQuoteMic?: string;
  /** Optional: 'auto' erlaubt Hintergrund-Aktualisierung, 'manual' schützt eigene Eingaben. */
  quoteSource?: 'auto' | 'manual';
  /** Optional: ISO-Zeitstempel des letzten erfolgreichen /api/quotes-Abrufs. */
  lastQuoteAt?: string;
  /** Optional: Unix-Sekunden-Zeitstempel des letzten Handels laut Sparcero (t). */
  lastQuoteTradeAt?: number;
  /** Optional: Schlusskurs des letzten abgeschlossenen Handelstags (pcp). */
  prevClose?: number | null;
  /** Optional: Tagesveränderung in % (nur gesetzt, wenn t vom heutigen Tag Europe/Berlin). */
  dayChangePct?: number | null;
  /** Optional: Kurseinheit ('percent' bei Prozent-Notierung von Anleihen). */
  quoteUnit?: 'currency' | 'percent';
  /** Optional: Status des letzten automatischen Abrufs für ruhige Hinweise. */
  quoteStatus?: 'ok' | 'missing' | 'no_eur_price' | 'percent_unit' | 'error';
  /** Optional: Live-Spot-Symbol für Krypto/Edelmetalle (BTC, ETH, XAU, XAG). */
  spotSymbol?: SpotSymbol;
  /** Optional: Einheit des Spot-Preises (coin, troy_oz oder gram). */
  spotUnit?: SpotUnit;
  /** Optional: Ursprung des automatischen Kurses (für dynamische Quellenzeile). */
  quoteOrigin?: 'sparcero' | 'gold-api';
  note?: string;
}

export interface PortfolioSyncGroups {
  etfs: boolean;
  einzelaktien: boolean;
  krypto: boolean;
  edelmetalle: boolean;
  reserve?: boolean;
}

export interface PortfolioSnapshotPositionEntry {
  /** EUR-Stückkurs (bei Pauschalwert = Gesamtwert in EUR). */
  priceEur: number;
  /** Stückzahl (bei Pauschalwert = 1). */
  quantity: number;
}

export interface PortfolioAutoSnapshot {
  /** ISO-Zeitstempel (UTC) dieses Punktes. */
  ts: string;
  /** Berlin-Kalendertag (YYYY-MM-DD). */
  date: string;
  /** Gesamter Marktwert der Depot-Positionen in EUR. */
  totalValueEuro: number;
  /** Gesamter Einstandswert (bekannte Buy-ins) in EUR. */
  totalCostBasisEuro: number;
  /** true bei Intraday-Abrufen des heutigen Tages. */
  intraday?: boolean;
  /** Optionale Einzel-Kurse je Position (abwärtskompatibel für Tag/Woche/Monat/Jahr). */
  positions?: Record<string, PortfolioSnapshotPositionEntry>;
}

export interface PortfolioTradeEvent {
  id: string;
  type: 'buy' | 'sell';
  /** Berlin-Datum (YYYY-MM-DD). */
  date: string;
  /** Optionaler exakter ISO-Zeitstempel (UTC) für präzise Intraday-Cashflow-Zuordnung. */
  ts?: string;
  assetId: string;
  symbol: string;
  name: string;
  quantityDelta: number;
  priceEur?: number;
}

export interface PortfolioState {
  accounts: PortfolioAccount[];
  positions: PortfolioPosition[];
  syncGroups: PortfolioSyncGroups;
  /** Merkt explizit vom Nutzer pausierte Gruppen, solange dort Positionen liegen. */
  syncPausedGroups?: Partial<Record<PortfolioSyncGroup | 'reserve', boolean>>;
  donutSyncMode?: DonutSyncMode;
  fxUsdToEur: number;
  fxLastUpdatedAt: string | null;
  fxSource: 'default' | 'fx' | 'manual';
  preSyncBackupWealthItems: WealthItem[] | null;
  ipsMaxSingleStockPct: number;
  ipsMaxUsPct: number;
  /** Dauerhaftes Transaktions-Ledger ohne 500er-Löschgrenze (Single Source of Truth). */
  transactions?: PortfolioTransaction[];
  /** Optionale Sparplan-Vorlagen (jede Ausführung erzeugt eine echte Einzelbuchung). */
  savingsPlans?: PortfolioSavingsPlanTemplate[];
  /** Automatisch aufgezeichnete Tages- & Intraday-Snapshots (abwärtskompatibel optional). */
  portfolioSnapshots?: PortfolioAutoSnapshot[];
  /** Leichtgewichtiges Kauf-/Verkauf-Protokoll für Chart-Marker (abwärtskompatibel optional). */
  tradeEvents?: PortfolioTradeEvent[];
}
