import type { CatalogAsset, SectorExposure } from '../types';

/**
 * Ergänzung zum Dow Jones Industrial Average (30 Werte) — Stand 12/2026.
 *
 * Hinweis zur Deduplizierung: 29 der 30 Dow-Jones-Werte sind bereits in `stocksUs.ts` enthalten:
 * AAPL, AMGN, AMZN, AXP, BA, CAT, CRM, CSCO, CVX, DIS, GS, HD, HON, IBM, JNJ,
 * JPM, KO, MCD, MMM, MRK, MSFT, NKE, NVDA, PG, TRV, UNH, V, VZ, WMT.
 * Diese Datei ergänzt alle fehlenden Dow-Jones-30-Titel ohne Dubletten.
 * Alle Einträge hier sind bewusst als `dataQuality: 'editable'` markiert
 * (keine geratenen ISINs oder Dividendenrenditen).
 */

type SectorKey = keyof SectorExposure;

interface DowSeed {
  id: string;
  ticker: string;
  name: string;
  shortName: string;
  sectorLabel: string;
  sectorKey: SectorKey;
  distPolicy: 'dist' | 'none';
  dividendMonths?: number[];
  typicalEarningsMonths?: number[];
  aliases?: string[];
  monogramColor?: string;
  isin?: string;
}

const DOW_JONES_30_EXTRA_SEEDS: DowSeed[] = [
  {
    id: 'us-shw',
    ticker: 'SHW',

    isin: 'US8243481061',
    name: 'The Sherwin-Williams Company',
    shortName: 'Sherwin-Williams',
    sectorLabel: 'Farben, Lacke & Bauchemie',
    sectorKey: 'materials',
    distPolicy: 'dist',
    dividendMonths: [3, 6, 9, 12],
    typicalEarningsMonths: [1, 4, 7, 10],
    aliases: ['sherwin williams', 'sherwin-williams', 'dow jones', 'farben'],
    monogramColor: '#d4b37e',
  },
];

export const DOW_JONES_30_EXTRA: CatalogAsset[] = DOW_JONES_30_EXTRA_SEEDS.map(
  (s) => ({
    id: s.id,
    name: s.name,
    shortName: s.shortName,
    ticker: s.ticker,

    isin: s.isin,
    aliases: s.aliases,
    kind: 'stock_us',
    wealthGroup: 'einzelaktien',
    currency: 'USD',
    country: 'USA',
    sector: s.sectorLabel,
    distPolicy: s.distPolicy,
    dividendMonths: s.dividendMonths,
    typicalEarningsMonths: s.typicalEarningsMonths,
    regions: { us: 100 },
    sectors: { [s.sectorKey]: 100 },
    monogramColor: s.monogramColor ?? '#c47a63',
    defaultExpectedReturnPct: 7.5,
    dataQuality: 'editable',
    dataStand: '12/2026',
  })
);
