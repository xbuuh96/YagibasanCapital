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

export type PortfolioSyncGroup =
  | 'etfs'
  | 'einzelaktien'
  | 'krypto'
  | 'edelmetalle';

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
  buyCurrency: 'EUR' | 'USD';
  currentPrice?: number;
  priceCurrency: 'EUR' | 'USD';
  lumpSumValueEuro?: number;
  lumpSumCostEuro?: number;
  /** Vorheriger Kurs bzw. Pauschalwert vor dem letzten Monats-Update für Delta-Anzeige. */
  previousPrice?: number;
  previousLumpSumValueEuro?: number;
  previousUpdatedAt?: string;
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
  /** Optional: Operating-MIC des Börsenplatzes (z. B. XETR, TGAT, XFRA, XSTU, XPAR, XAMS). */
  exchangeMic?: string;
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
}

export interface PortfolioState {
  accounts: PortfolioAccount[];
  positions: PortfolioPosition[];
  syncGroups: PortfolioSyncGroups;
  /** Merkt explizit vom Nutzer pausierte Gruppen, solange dort Positionen liegen. */
  syncPausedGroups?: Partial<Record<PortfolioSyncGroup, boolean>>;
  donutSyncMode?: DonutSyncMode;
  fxUsdToEur: number;
  fxLastUpdatedAt: string | null;
  fxSource: 'default' | 'fx' | 'manual';
  preSyncBackupWealthItems: WealthItem[] | null;
  ipsMaxSingleStockPct: number;
  ipsMaxUsPct: number;
}
