import type { AssetKind, CatalogAsset } from '../types';
import { ETFS_EU } from './etfsEu';
import { ETFS_US } from './etfsUs';
import { STOCKS_US } from './stocksUs';
import { STOCKS_EU } from './stocksEu';
import { CRYPTO_AND_METALS } from './cryptoAndMetals';
import { DOW_JONES_30_EXTRA } from './dowJones30';
import { EURO_STOXX_50_EXTRA } from './euroStoxx50';
import { NASDAQ_100_EXTRA } from './nasdaq100Extra';
import { SP500_PART1 } from './sp500Part1';
import { SP500_PART2 } from './sp500Part2';

export {
  ETFS_EU,
  ETFS_US,
  STOCKS_US,
  STOCKS_EU,
  CRYPTO_AND_METALS,
  DOW_JONES_30_EXTRA,
  EURO_STOXX_50_EXTRA,
  NASDAQ_100_EXTRA,
  SP500_PART1,
  SP500_PART2,
};

export const ALL_CATALOG_ASSETS: readonly CatalogAsset[] = [
  ...ETFS_EU,
  ...ETFS_US,
  ...STOCKS_US,
  ...STOCKS_EU,
  ...CRYPTO_AND_METALS,
  ...DOW_JONES_30_EXTRA,
  ...EURO_STOXX_50_EXTRA,
  ...NASDAQ_100_EXTRA,
  ...SP500_PART1,
  ...SP500_PART2,
];

const CATALOG_BY_ID: Map<string, CatalogAsset> = new Map(
  ALL_CATALOG_ASSETS.map((asset) => [asset.id, asset])
);

export function getCatalogAssetById(
  id: string | undefined | null
): CatalogAsset | undefined {
  if (!id) return undefined;
  return CATALOG_BY_ID.get(id);
}

export function getUcitsAlternatives(asset: CatalogAsset): CatalogAsset[] {
  if (!asset.ucitsAlternativeIds || asset.ucitsAlternativeIds.length === 0) {
    return [];
  }
  const results: CatalogAsset[] = [];
  for (const altId of asset.ucitsAlternativeIds) {
    const found = CATALOG_BY_ID.get(altId);
    if (found) results.push(found);
  }
  return results;
}

/**
 * Normalisiert Suchbegriffe wortbasiert (Groß-/Kleinschreibung, deutsche Umlaute
 * ä/ö/ü/ß, Akzente sowie Finanz-Kürzel wie "S&P 500" == "s&p500" == "sp500" und "E.ON" == "eon"),
 * OHNE getrennte Wörter über Leerzeichen-Grenzen hinweg zusammenzukleben
 * (verhindert Falschtreffer wie "Sartor[ius A]G" bei Suche nach "IUSA").
 */
export function normalizeSearchSpaced(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bs\s*&\s*p\s*500\b/g, 'sp500')
    .replace(/\bs\s*p\s+500\b/g, 'sp500')
    .replace(/\bs\s*&\s*p\b/g, 'sp')
    .replace(/\be\.on\b/g, 'eon')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeSearchCompact(raw: string): string {
  return normalizeSearchSpaced(raw).replace(/\s+/g, '');
}

interface IndexedCatalogEntry {
  asset: CatalogAsset;
  orderIdx: number;
  tickerCompact: string;
  isinCompact: string;
  wknCompact: string;
  altTickersCompact: string[];
  aliasesSpaced: string[];
  aliasWords: string[];
  nameSpaced: string;
  shortNameSpaced: string;
  nameWords: string[];
  metaSpaced: string;
  metaWords: string[];
  allWords: string[];
}

function splitWords(spaced: string): string[] {
  return spaced ? spaced.split(' ').filter(Boolean) : [];
}

function hasWordBoundaryPhrase(haystackSpaced: string, needleSpaced: string): boolean {
  if (!haystackSpaced || !needleSpaced) return false;
  return (` ${haystackSpaced}`).includes(` ${needleSpaced}`);
}

const INDEXED_CATALOG: readonly IndexedCatalogEntry[] = ALL_CATALOG_ASSETS.map(
  (asset, orderIdx) => {
    const tickerCompact = normalizeSearchCompact(asset.ticker);
    const isinCompact = asset.isin ? normalizeSearchCompact(asset.isin) : '';
    const wknCompact = asset.wkn ? normalizeSearchCompact(asset.wkn) : '';
    const altTickersCompact = (asset.altTickers ?? []).map((t) =>
      normalizeSearchCompact(t)
    );
    const aliasesSpaced = (asset.aliases ?? []).map((a) =>
      normalizeSearchSpaced(a)
    );
    const aliasWords = splitWords(aliasesSpaced.join(' '));
    const nameSpaced = normalizeSearchSpaced(asset.name);
    const shortNameSpaced = normalizeSearchSpaced(asset.shortName);
    const nameWords = Array.from(
      new Set([...splitWords(nameSpaced), ...splitWords(shortNameSpaced)])
    );
    const metaSpaced = normalizeSearchSpaced(
      [asset.provider ?? '', asset.sector ?? '', asset.country ?? ''].join(' ')
    );
    const metaWords = splitWords(metaSpaced);
    const allWords = Array.from(
      new Set([
        tickerCompact,
        ...(isinCompact ? [isinCompact] : []),
        ...(wknCompact ? [wknCompact] : []),
        ...altTickersCompact,
        ...aliasWords,
        ...nameWords,
        ...metaWords,
      ])
    );

    return {
      asset,
      orderIdx,
      tickerCompact,
      isinCompact,
      wknCompact,
      altTickersCompact,
      aliasesSpaced,
      aliasWords,
      nameSpaced,
      shortNameSpaced,
      nameWords,
      metaSpaced,
      metaWords,
      allWords,
    };
  }
);

function scoreCatalogEntry(
  entry: IndexedCatalogEntry,
  qSpaced: string,
  qCompact: string,
  qTokens: string[]
): number {
  const isSingleToken = qTokens.length === 1;
  // Erlaubt exakte Code-Treffer auch bei Punkt-Tickern wie "SAN.MC", "BRK.B", "MRK.DE", "G.MI"
  const isTickerLike = qTokens.length <= 2;

  // 1) Exakter Ticker / ISIN / WKN (streng exakt)
  if (isTickerLike && entry.tickerCompact === qCompact) {
    return 1000;
  }
  if (
    isSingleToken &&
    ((entry.isinCompact && entry.isinCompact === qCompact) ||
      (entry.wknCompact && entry.wknCompact === qCompact))
  ) {
    return 980;
  }
  if (isTickerLike && entry.altTickersCompact.some((t) => t === qCompact)) {
    return 950;
  }

  // 2) Ticker- / ISIN- / WKN-Präfix (streng am Anfang des Codes)
  if (isTickerLike && entry.tickerCompact.startsWith(qCompact)) {
    return 860;
  }
  if (
    isTickerLike &&
    entry.altTickersCompact.some((t) => t.startsWith(qCompact))
  ) {
    return 830;
  }
  if (
    isSingleToken &&
    qCompact.length >= 3 &&
    ((entry.isinCompact && entry.isinCompact.startsWith(qCompact)) ||
      (entry.wknCompact && entry.wknCompact.startsWith(qCompact)))
  ) {
    return 810;
  }

  // 3) Alias-Treffer (nur ganzes Alias oder Wortgrenzen-Präfix)
  if (entry.aliasesSpaced.some((a) => a === qSpaced)) {
    return 760;
  }
  if (entry.aliasesSpaced.some((a) => a.startsWith(qSpaced))) {
    return 720;
  }
  if (entry.aliasesSpaced.some((a) => hasWordBoundaryPhrase(a, qSpaced))) {
    return 685;
  }

  // 4) Namens-Präfix & Wortgrenzen-Treffer in Name / ShortName
  if (
    entry.shortNameSpaced === qSpaced ||
    entry.nameSpaced === qSpaced
  ) {
    return 650;
  }
  if (
    entry.nameSpaced.startsWith(qSpaced) ||
    entry.shortNameSpaced.startsWith(qSpaced)
  ) {
    return 610;
  }
  if (
    hasWordBoundaryPhrase(entry.nameSpaced, qSpaced) ||
    hasWordBoundaryPhrase(entry.shortNameSpaced, qSpaced)
  ) {
    return 570;
  }

  // 5) Mehrwort-Suche & Wortgrenzen-Treffer in Sektor / Provider / Country
  if (
    qTokens.length > 1 &&
    qTokens.every((tok) => entry.allWords.some((w) => w.startsWith(tok)))
  ) {
    return 440;
  }

  if (hasWordBoundaryPhrase(entry.metaSpaced, qSpaced)) {
    return 340;
  }

  // Sanfter Einzelwort-Teilstring NUR innerhalb eines einzelnen langen Fachworts
  // (z. B. "leiter" in "halbleiter"), niemals über zwei zusammengeklebte Wörter!
  if (
    isSingleToken &&
    qCompact.length >= 5 &&
    (entry.nameWords.some((w) => w.includes(qCompact)) ||
      entry.aliasWords.some((w) => w.includes(qCompact)) ||
      entry.metaWords.some((w) => w.includes(qCompact)))
  ) {
    return 260;
  }

  return 0;
}

export interface SearchCatalogOptions {
  kinds?: AssetKind[];
  limit?: number;
}

export function searchCatalog(
  query: string,
  opts?: SearchCatalogOptions
): CatalogAsset[] {
  const limit = Math.max(1, opts?.limit ?? 20);
  const allowedKinds =
    opts?.kinds && opts.kinds.length > 0 ? new Set<AssetKind>(opts.kinds) : null;

  const qSpaced = normalizeSearchSpaced(query);
  const qCompact = qSpaced.replace(/\s+/g, '');

  if (!qCompact) {
    const out: CatalogAsset[] = [];
    for (const entry of INDEXED_CATALOG) {
      if (allowedKinds && !allowedKinds.has(entry.asset.kind)) continue;
      out.push(entry.asset);
      if (out.length >= limit) break;
    }
    return out;
  }

  const qTokens = qSpaced.split(' ').filter(Boolean);
  const scored: { entry: IndexedCatalogEntry; score: number }[] = [];

  for (const entry of INDEXED_CATALOG) {
    if (allowedKinds && !allowedKinds.has(entry.asset.kind)) continue;
    const score = scoreCatalogEntry(entry, qSpaced, qCompact, qTokens);
    if (score > 0) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aPriips = a.entry.asset.isUsDomiciledPriipsWarning ? 1 : 0;
    const bPriips = b.entry.asset.isUsDomiciledPriipsWarning ? 1 : 0;
    if (aPriips !== bPriips) return aPriips - bPriips;
    return a.entry.orderIdx - b.entry.orderIdx;
  });

  return scored.slice(0, limit).map((item) => item.entry.asset);
}
