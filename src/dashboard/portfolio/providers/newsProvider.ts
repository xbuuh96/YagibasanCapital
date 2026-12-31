import type { CatalogAsset } from '../types';

export interface NewsLink {
  label: string;
  url: string;
  category: 'news' | 'ir' | 'finance' | 'etf';
}

export interface NextCalendarMonthHint {
  month: number;
  year: number;
  monthShortDe: string;
  labelDe: string;
  /** Sortier-Distanz in Monaten ab aktuellem Monat (0..11). */
  monthsFromNow: number;
}

export interface AssetNewsAndEvents {
  links: NewsLink[];
  nextDividend: NextCalendarMonthHint | null;
  nextEarnings: NextCalendarMonthHint | null;
  hasExplicitEarningsMonths: boolean;
}

export interface PositionHeadlineArticle {
  id: string;
  title: string;
  snippet: string;
  url: string;
  sourceName: string;
  publishedAt: string;
}

export interface FetchHeadlinesResult {
  articles: PositionHeadlineArticle[];
  fromCache: boolean;
  proxyConfigured: boolean;
}

const SHORT_MONTHS_DE: readonly string[] = [
  'Jan',
  'Feb',
  'Mär',
  'Apr',
  'Mai',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Okt',
  'Nov',
  'Dez',
];

const NEWS_CACHE_PREFIX = 'yc_news_cache_v1_';
const NEWS_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 Stunden (schont 250 req/Tag Kontingent)
const DEFAULT_STOCK_EARNINGS_MONTHS: readonly number[] = [2, 5, 8, 11];

/**
 * Liest optional die konfigurierte 0-€-Cloudflare-Worker-Proxy-URL aus der CRA-Umgebung.
 * Ist keine URL gesetzt, bleibt das Dashboard zu 100 % lokal ohne jegliche Netzwerk-Anfrage.
 */
export function getConfiguredNewsProxyUrl(): string | null {
  try {
    const raw =
      typeof process !== 'undefined' &&
      process.env &&
      typeof process.env.REACT_APP_NEWS_PROXY_URL === 'string'
        ? process.env.REACT_APP_NEWS_PROXY_URL.trim()
        : '';
    if (raw.length > 0 && /^https?:\/\//i.test(raw)) {
      return raw.replace(/\/+$/, '');
    }
  } catch {
    // Browser ohne process-Shim
  }
  return null;
}

export function computeNextTypicalMonth(
  months: readonly number[] | undefined,
  referenceDate: Date = new Date()
): NextCalendarMonthHint | null {
  if (!months || months.length === 0) return null;
  const validSorted = Array.from(
    new Set(
      months
        .map((m) => Math.round(m))
        .filter((m) => Number.isFinite(m) && m >= 1 && m <= 12)
    )
  ).sort((a, b) => a - b);

  if (validSorted.length === 0) return null;

  const currentMonth = referenceDate.getMonth() + 1;
  const currentYear = referenceDate.getFullYear();

  const upcomingThisYear = validSorted.find((m) => m >= currentMonth);
  const targetMonth =
    upcomingThisYear !== undefined ? upcomingThisYear : validSorted[0];
  const targetYear =
    upcomingThisYear !== undefined ? currentYear : currentYear + 1;
  const monthShortDe = SHORT_MONTHS_DE[targetMonth - 1];
  const monthsFromNow =
    (targetYear - currentYear) * 12 + (targetMonth - currentMonth);

  return {
    month: targetMonth,
    year: targetYear,
    monthShortDe,
    labelDe: `${monthShortDe} ${targetYear}`,
    monthsFromNow,
  };
}

/**
 * Erzeugt DSGVO-freundliche Deep-Links (kein Hintergrund-Fetch, Öffnen erst bei
 * aktivem Nutzerklick mit `rel="noopener noreferrer"`) sowie den nächsten
 * typischen Ausschüttungs- bzw. Quartalszahlen-Monat.
 */
export function getAssetNewsAndEvents(
  asset: Pick<
    CatalogAsset,
    | 'name'
    | 'shortName'
    | 'ticker'
    | 'isin'
    | 'kind'
    | 'distPolicy'
    | 'dividendMonths'
    | 'typicalEarningsMonths'
    | 'irUrl'
  >,
  referenceDate: Date = new Date()
): AssetNewsAndEvents {
  const links: NewsLink[] = [];
  const newsQuery = `${asset.shortName || asset.name} ${asset.ticker}`.trim();

  if (newsQuery) {
    links.push({
      label: 'Google News',
      url: `https://news.google.com/search?q=${encodeURIComponent(newsQuery)}&hl=de&gl=DE`,
      category: 'news',
    });
  }

  const isEtf = asset.kind === 'etf_ucits' || asset.kind === 'etf_us';
  const isStock = asset.kind === 'stock_us' || asset.kind === 'stock_eu';

  if (isEtf) {
    if (asset.isin) {
      links.push({
        label: 'extraETF-Profil',
        url: `https://extraetf.com/de/etf-profile/${encodeURIComponent(asset.isin)}`,
        category: 'etf',
      });
    } else if (asset.ticker || asset.shortName || asset.name) {
      links.push({
        label: 'extraETF-Suche',
        url: `https://extraetf.com/de/etf-search?query=${encodeURIComponent(
          (asset.ticker || asset.shortName || asset.name).trim()
        )}`,
        category: 'etf',
      });
    }
  }

  const finanzenQuery = (asset.isin || asset.ticker || asset.shortName).trim();
  if (finanzenQuery) {
    links.push({
      label: 'finanzen.net',
      url: `https://www.finanzen.net/suchergebnis.asp?_search=${encodeURIComponent(finanzenQuery)}`,
      category: 'finance',
    });
  }

  if (asset.ticker) {
    links.push({
      label: 'Yahoo Finance',
      url: `https://finance.yahoo.com/lookup?s=${encodeURIComponent(asset.ticker)}`,
      category: 'finance',
    });
  }

  if (asset.irUrl && /^https:\/\//i.test(asset.irUrl)) {
    links.push({
      label: 'Investor Relations',
      url: asset.irUrl,
      category: 'ir',
    });
  }

  const nextDividend =
    asset.distPolicy === 'dist'
      ? computeNextTypicalMonth(asset.dividendMonths, referenceDate)
      : null;

  const hasExplicitEarningsMonths = Boolean(
    asset.typicalEarningsMonths && asset.typicalEarningsMonths.length > 0
  );
  const earningsMonths = hasExplicitEarningsMonths
    ? asset.typicalEarningsMonths
    : isStock
      ? DEFAULT_STOCK_EARNINGS_MONTHS
      : undefined;

  const nextEarnings = computeNextTypicalMonth(earningsMonths, referenceDate);

  return {
    links,
    nextDividend,
    nextEarnings,
    hasExplicitEarningsMonths,
  };
}

function truncateSnippetClean(raw: unknown, maxLen = 175): string {
  if (typeof raw !== 'string') return '';
  const compact = raw.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen - 1).trimEnd()}…`;
}

function normalizeArticleList(
  rawItems: unknown,
  limit: number
): PositionHeadlineArticle[] {
  if (!Array.isArray(rawItems)) return [];
  const out: PositionHeadlineArticle[] = [];

  for (let i = 0; i < rawItems.length && out.length < limit; i += 1) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const url = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!title || !/^https?:\/\//i.test(url)) continue;

    const snippet = truncateSnippetClean(
      obj.snippet ?? obj.description ?? '',
      175
    );
    const sourceName =
      typeof obj.sourceName === 'string' && obj.sourceName.trim()
        ? obj.sourceName.trim()
        : typeof obj.author === 'string' && obj.author.trim()
          ? obj.author.trim()
          : (() => {
              try {
                return new URL(url).hostname.replace(/^www\./i, '');
              } catch {
                return 'Quelle';
              }
            })();
    const publishedAt =
      typeof obj.publishedAt === 'string' && obj.publishedAt.trim()
        ? obj.publishedAt.trim().slice(0, 10)
        : typeof obj.published === 'string' && obj.published.trim()
          ? obj.published.trim().slice(0, 10)
          : '';

    out.push({
      id: typeof obj.id === 'string' && obj.id ? obj.id : `${url}-${i}`,
      title,
      snippet,
      url,
      sourceName,
      publishedAt,
    });
  }

  return out;
}

/**
 * Optionaler 0-€-Headline-Abruf über den eigenen Cloudflare-Worker-Proxy (`REACT_APP_NEWS_PROXY_URL`).
 * - Ohne konfigurierte Proxy-URL: 0 Netzwerk-Requests, sofortiger stiller Fallback auf Modus B.
 * - Mit Proxy-URL: 6-Stunden-`localStorage`-Cache + 6s-Timeout + stiller Offline-Fallback.
 */
export async function fetchPositionHeadlines(
  query: string,
  opts?: {
    lang?: 'de' | 'en';
    limit?: number;
    proxyUrl?: string | null;
    signal?: AbortSignal;
  }
): Promise<FetchHeadlinesResult> {
  const effectiveProxy =
    opts?.proxyUrl !== undefined ? opts.proxyUrl : getConfiguredNewsProxyUrl();
  const cleanQuery = query.trim();

  if (!effectiveProxy || !cleanQuery) {
    return {
      articles: [],
      fromCache: false,
      proxyConfigured: Boolean(effectiveProxy),
    };
  }

  const lang = opts?.lang ?? 'de';
  const limit = Math.min(8, Math.max(1, opts?.limit ?? 3));
  const cacheKey = `${NEWS_CACHE_PREFIX}${lang}_${cleanQuery
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/g, '_')
    .slice(0, 48)}`;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawCached = window.localStorage.getItem(cacheKey);
      if (rawCached) {
        const parsed = JSON.parse(rawCached) as {
          ts?: number;
          articles?: unknown;
        };
        if (
          typeof parsed.ts === 'number' &&
          Date.now() - parsed.ts < NEWS_CACHE_TTL_MS
        ) {
          const cachedArticles = normalizeArticleList(parsed.articles, limit);
          if (cachedArticles.length > 0) {
            return {
              articles: cachedArticles,
              fromCache: true,
              proxyConfigured: true,
            };
          }
        }
      }
    }
  } catch {
    // localStorage optional
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  const onExternalAbort = () => controller.abort();
  if (opts?.signal) {
    opts.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const sep = effectiveProxy.includes('?') ? '&' : '?';
    const targetUrl = `${effectiveProxy}${sep}q=${encodeURIComponent(
      cleanQuery
    )}&lang=${encodeURIComponent(lang)}&limit=${limit}`;

    const res = await fetch(targetUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return { articles: [], fromCache: false, proxyConfigured: true };
    }

    const data = (await res.json()) as Record<string, unknown>;
    const rawList = Array.isArray(data.articles)
      ? data.articles
      : Array.isArray(data.news)
        ? data.news
        : [];
    const articles = normalizeArticleList(rawList, limit);

    if (articles.length > 0) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(
            cacheKey,
            JSON.stringify({ ts: Date.now(), articles })
          );
        }
      } catch {
        // Speicher voll / blockiert
      }
    }

    return { articles, fromCache: false, proxyConfigured: true };
  } catch {
    return { articles: [], fromCache: false, proxyConfigured: true };
  } finally {
    clearTimeout(timeoutId);
    if (opts?.signal) {
      opts.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
