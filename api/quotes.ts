// Server-side Vercel Serverless Function bridging the Sparcero MiFID II API v1.0.
// Reads ONLY process.env.SPARCERO_API_KEY and never exposes secrets or stacktraces.

declare const process: { env: Record<string, string | undefined> };

const SPARCERO_BASE_URL = 'https://mifid.sparcero.com/api/1.0';
const SPARCERO_LAST_PRICES_PC_URL = `${SPARCERO_BASE_URL}/cgi/last-prices-pc/`;
const MAX_PAIRS = 500;
const POST_THRESHOLD = 30;
const UPSTREAM_TIMEOUT_MS = 8000;
const FALLBACK_MICS: readonly string[] = ['TGAT', 'XFRA'];
const PAIR_REGEX = /^[A-Z]{4}:[A-Z0-9]{12}$/;

export interface ApiRequestLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  url?: string;
}

export interface ApiResponseLike {
  status(code: number): ApiResponseLike;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
  end?(body?: string): void;
}

export type QuoteEntryStatus =
  | 'ok'
  | 'missing'
  | 'no_eur_price'
  | 'percent_unit';

export interface NormalizedQuoteResult {
  pair: string;
  requestedPair: string;
  isin: string;
  exchangeMic: string;
  requestedMic: string;
  currency: 'EUR' | '' | null;
  price: number | null;
  timestamp: number | null;
  prevClose: number | null;
  prevCloseTimestamp: number | null;
  dayChangePct: number | null;
  unit: 'currency' | 'percent' | null;
  status: QuoteEntryStatus;
  fallbackUsed: boolean;
}

export interface QuotesApiResponse {
  ok: true;
  source: 'sparcero-mifid-ii';
  attribution: 'Data by Sparcero';
  delayedMinutes: 15;
  fetchedAt: string;
  requestedCount: number;
  quotes: Record<string, NormalizedQuoteResult>;
  missing: string[];
  invalid: string[];
  normalizedFrom?: Record<string, string>;
}

export interface SparceroPriceEntry {
  p?: unknown;
  t?: unknown;
  pcp?: unknown;
  pcpt?: unknown;
  unit?: unknown;
}

export type SparceroRawPayload = Record<
  string,
  Record<string, Record<string, SparceroPriceEntry | undefined> | undefined> | undefined
>;

interface CachedEntry {
  etag: string;
  payload: QuotesApiResponse;
  expiresAtMs: number;
  cacheControl: string;
}

const memoryCache = new Map<string, CachedEntry>();
const MAX_CACHE_ENTRIES = 128;

export function getBerlinParts(date: Date): {
  dateKey: string;
  weekday: string;
  hour: number;
  minute: number;
} {
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Berlin',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  let weekday = 'Mon';
  let hour = 0;
  let minute = 0;
  for (const part of parts) {
    if (part.type === 'weekday') weekday = part.value;
    else if (part.type === 'hour') hour = parseInt(part.value, 10) % 24;
    else if (part.type === 'minute') minute = parseInt(part.value, 10);
  }
  return { dateKey, weekday, hour, minute };
}

export function resolveCacheControl(now: Date = new Date()): {
  header: string;
  ttlSeconds: number;
} {
  const { weekday, hour } = getBerlinParts(now);
  const isWeekday =
    weekday === 'Mon' ||
    weekday === 'Tue' ||
    weekday === 'Wed' ||
    weekday === 'Thu' ||
    weekday === 'Fri';
  const isMarketWindow = isWeekday && hour >= 8 && hour < 22;
  if (isMarketWindow) {
    return {
      header: 'public, s-maxage=3600, stale-while-revalidate=86400',
      ttlSeconds: 3600,
    };
  }
  return {
    header: 'public, s-maxage=14400, stale-while-revalidate=86400',
    ttlSeconds: 14400,
  };
}

export function computeDayChangePct(
  price: number,
  prevClose: unknown,
  tradeTimestampSec: number | null,
  now: Date = new Date()
): number | null {
  if (
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price <= 0 ||
    typeof prevClose !== 'number' ||
    !Number.isFinite(prevClose) ||
    prevClose <= 0 ||
    typeof tradeTimestampSec !== 'number' ||
    !Number.isFinite(tradeTimestampSec) ||
    tradeTimestampSec <= 0
  ) {
    return null;
  }

  const tradeDateKey = getBerlinParts(new Date(tradeTimestampSec * 1000)).dateKey;
  const todayDateKey = getBerlinParts(now).dateKey;
  if (tradeDateKey !== todayDateKey) {
    return null;
  }

  const pct = (price / prevClose - 1) * 100;
  if (!Number.isFinite(pct)) return null;
  return Math.round(pct * 10000) / 10000;
}

export function normalizePair(raw: string): {
  raw: string;
  normalized: string | null;
  wasXetaNormalized: boolean;
} {
  const trimmed = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!trimmed) {
    return { raw: '', normalized: null, wasXetaNormalized: false };
  }
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx === -1) {
    return { raw: trimmed, normalized: null, wasXetaNormalized: false };
  }
  const rawMic = trimmed.slice(0, colonIdx);
  const rawIsin = trimmed.slice(colonIdx + 1);
  // Segment code XETA is rejected by Sparcero — normalize to operating MIC XETR.
  const wasXetaNormalized = rawMic === 'XETA';
  const mic = wasXetaNormalized ? 'XETR' : rawMic;
  const candidate = `${mic}:${rawIsin}`;
  if (!PAIR_REGEX.test(candidate)) {
    return { raw: trimmed, normalized: null, wasXetaNormalized: false };
  }
  return { raw: trimmed, normalized: candidate, wasXetaNormalized };
}

function getHeaderValue(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string | undefined {
  if (!headers) return undefined;
  const lower = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lower) {
      const val = headers[key];
      return Array.isArray(val) ? val[0] : val;
    }
  }
  return undefined;
}

function extractRawPairs(req: ApiRequestLike): string[] {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'POST') {
    let bodyObj: unknown = req.body;
    if (typeof bodyObj === 'string') {
      try {
        bodyObj = JSON.parse(bodyObj);
      } catch {
        return [];
      }
    }
    if (bodyObj && typeof bodyObj === 'object') {
      const maybePairs = (bodyObj as { pairs?: unknown }).pairs;
      if (Array.isArray(maybePairs)) {
        return maybePairs.filter((p): p is string => typeof p === 'string');
      }
      if (typeof maybePairs === 'string') {
        return maybePairs.split(',');
      }
    }
    return [];
  }

  let pairsParam = req.query?.pairs;
  if (pairsParam === undefined && typeof req.url === 'string') {
    const qIdx = req.url.indexOf('?');
    if (qIdx >= 0) {
      const sp = new URLSearchParams(req.url.slice(qIdx + 1));
      const fromUrl = sp.get('pairs');
      if (fromUrl !== null) pairsParam = fromUrl;
    }
  }
  if (Array.isArray(pairsParam)) {
    return pairsParam.reduce<string[]>((acc, v) => acc.concat(v.split(',')), []);
  }
  if (typeof pairsParam === 'string') {
    return pairsParam.split(',');
  }
  return [];
}

function parseFinitePositive(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function parseVenueBuckets(
  requestedPair: string,
  isin: string,
  actualMic: string,
  requestedMic: string,
  buckets: Record<string, SparceroPriceEntry | undefined> | undefined,
  fallbackUsed: boolean,
  now: Date
): NormalizedQuoteResult | null {
  if (!buckets || typeof buckets !== 'object') return null;
  const currencyKeys = Object.keys(buckets);
  if (currencyKeys.length === 0) return null;

  // 1) Strict EUR check (excluding bond percent quotes)
  const eurEntry = buckets.EUR;
  if (eurEntry && typeof eurEntry === 'object') {
    if (eurEntry.unit === 'percent') {
      return {
        pair: `${actualMic}:${isin}`,
        requestedPair,
        isin,
        exchangeMic: actualMic,
        requestedMic,
        currency: 'EUR',
        price: parseFinitePositive(eurEntry.p),
        timestamp: parseFinitePositive(eurEntry.t),
        prevClose: parseFinitePositive(eurEntry.pcp),
        prevCloseTimestamp: parseFinitePositive(eurEntry.pcpt),
        dayChangePct: null,
        unit: 'percent',
        status: 'percent_unit',
        fallbackUsed,
      };
    }

    const price = parseFinitePositive(eurEntry.p);
    if (price !== null) {
      const timestamp = parseFinitePositive(eurEntry.t);
      const prevClose = parseFinitePositive(eurEntry.pcp);
      const prevCloseTimestamp = parseFinitePositive(eurEntry.pcpt);
      return {
        pair: `${actualMic}:${isin}`,
        requestedPair,
        isin,
        exchangeMic: actualMic,
        requestedMic,
        currency: 'EUR',
        price,
        timestamp,
        prevClose,
        prevCloseTimestamp,
        dayChangePct: computeDayChangePct(price, prevClose, timestamp, now),
        unit: 'currency',
        status: 'ok',
        fallbackUsed,
      };
    }
  }

  // 2) Check for percent-quoted bond entries (Sparcero uses empty currency key "" for these)
  for (const key of currencyKeys) {
    const entry = buckets[key];
    if (entry && typeof entry === 'object' && entry.unit === 'percent') {
      return {
        pair: `${actualMic}:${isin}`,
        requestedPair,
        isin,
        exchangeMic: actualMic,
        requestedMic,
        currency: '',
        price: parseFinitePositive(entry.p),
        timestamp: parseFinitePositive(entry.t),
        prevClose: parseFinitePositive(entry.pcp),
        prevCloseTimestamp: parseFinitePositive(entry.pcpt),
        dayChangePct: null,
        unit: 'percent',
        status: 'percent_unit',
        fallbackUsed,
      };
    }
  }

  // 3) Only non-EUR entries present — never mix or convert silently
  const hasAnyNonEur = currencyKeys.some((key) => {
    const entry = buckets[key];
    return entry && typeof entry === 'object' && parseFinitePositive(entry.p) !== null;
  });

  if (hasAnyNonEur) {
    return {
      pair: `${actualMic}:${isin}`,
      requestedPair,
      isin,
      exchangeMic: actualMic,
      requestedMic,
      currency: null,
      price: null,
      timestamp: null,
      prevClose: null,
      prevCloseTimestamp: null,
      dayChangePct: null,
      unit: 'currency',
      status: 'no_eur_price',
      fallbackUsed,
    };
  }

  return null;
}

export function parseSparceroPayload(
  requestedPairs: string[],
  primaryPayload: SparceroRawPayload,
  fallbackPayload: SparceroRawPayload | null = null,
  now: Date = new Date()
): {
  quotes: Record<string, NormalizedQuoteResult>;
  missing: string[];
  missingXetrIsins: string[];
} {
  const quotes: Record<string, NormalizedQuoteResult> = {};
  const missing: string[] = [];
  const missingXetrIsins: string[] = [];

  for (const pair of requestedPairs) {
    const sep = pair.indexOf(':');
    const requestedMic = pair.slice(0, sep);
    const isin = pair.slice(sep + 1);

    const byIsin = primaryPayload && typeof primaryPayload === 'object'
      ? primaryPayload[isin]
      : undefined;
    const primaryResult = byIsin
      ? parseVenueBuckets(pair, isin, requestedMic, requestedMic, byIsin[requestedMic], false, now)
      : null;

    if (primaryResult) {
      quotes[pair] = primaryResult;
      continue;
    }

    if (fallbackPayload && requestedMic === 'XETR') {
      const fbByIsin = fallbackPayload[isin];
      let resolvedFallback: NormalizedQuoteResult | null = null;
      let firstNonOkFallback: NormalizedQuoteResult | null = null;

      if (fbByIsin && typeof fbByIsin === 'object') {
        for (const fbMic of FALLBACK_MICS) {
          const parsed = parseVenueBuckets(
            pair,
            isin,
            fbMic,
            requestedMic,
            fbByIsin[fbMic],
            true,
            now
          );
          if (!parsed) continue;
          if (parsed.status === 'ok') {
            resolvedFallback = parsed;
            break;
          }
          if (!firstNonOkFallback) {
            firstNonOkFallback = parsed;
          }
        }
      }

      if (resolvedFallback) {
        quotes[pair] = resolvedFallback;
        continue;
      }
      if (firstNonOkFallback) {
        quotes[pair] = firstNonOkFallback;
        continue;
      }
    }

    missing.push(pair);
    if (requestedMic === 'XETR') {
      missingXetrIsins.push(isin);
    }
  }

  return { quotes, missing, missingXetrIsins };
}

function computeWeakEtag(str: string): string {
  // Fast deterministic FNV-1a 32-bit hash for weak HTTP ETag without Node crypto dependency
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `W/"${(h >>> 0).toString(16)}-${str.length}"`;
}

async function fetchSparceroBatch(
  pairs: string[],
  apiKey: string
): Promise<SparceroRawPayload> {
  // Safety guard: never allow segment code XETA to reach Sparcero
  const safePairs = pairs
    .map((p) => (p.startsWith('XETA:') ? `XETR:${p.slice(5)}` : p))
    .filter((p) => PAIR_REGEX.test(p));

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, UPSTREAM_TIMEOUT_MS);

  try {
    const usePost = safePairs.length > POST_THRESHOLD;
    const url = usePost
      ? SPARCERO_LAST_PRICES_PC_URL
      : `${SPARCERO_LAST_PRICES_PC_URL}?pairs=${encodeURIComponent(safePairs.join(','))}`;

    const response = await fetch(url, {
      method: usePost ? 'POST' : 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Accept-Encoding': 'gzip',
        Accept: 'application/json',
        ...(usePost ? { 'Content-Type': 'application/json' } : {}),
      },
      body: usePost ? JSON.stringify({ pairs: safePairs }) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const err = new Error('upstream_http_error') as Error & { status?: number };
      err.status = response.status;
      throw err;
    }

    const data = (await response.json()) as unknown;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {};
    }
    return data as SparceroRawPayload;
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    res.status(204);
    if (res.end) res.end();
    return;
  }

  if (method !== 'GET' && method !== 'POST' && method !== 'HEAD') {
    res.setHeader('Cache-Control', 'no-store');
    res.status(405).json({ ok: false, error: 'method_not_allowed' });
    return;
  }

  const apiKey = process.env.SPARCERO_API_KEY?.trim();
  if (!apiKey) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({ ok: false, error: 'missing_key' });
    return;
  }

  const rawList = extractRawPairs(req);
  const invalidSet = new Set<string>();
  const uniquePairsSet = new Set<string>();
  const normalizedFrom: Record<string, string> = {};

  for (const item of rawList) {
    const resPair = normalizePair(item);
    if (!resPair.raw) continue;
    if (!resPair.normalized) {
      invalidSet.add(resPair.raw);
      continue;
    }
    uniquePairsSet.add(resPair.normalized);
    if (resPair.wasXetaNormalized) {
      normalizedFrom[resPair.raw] = resPair.normalized;
    }
  }

  const sortedPairs = Array.from(uniquePairsSet).sort();
  const invalid = Array.from(invalidSet);

  if (sortedPairs.length === 0) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({
      ok: false,
      error: 'invalid_pairs',
      invalid,
    });
    return;
  }

  if (sortedPairs.length > MAX_PAIRS) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({
      ok: false,
      error: 'too_many_pairs',
      max: MAX_PAIRS,
    });
    return;
  }

  const now = new Date();
  const cachePolicy = resolveCacheControl(now);
  const cacheKey = sortedPairs.join(',');
  const ifNoneMatch = getHeaderValue(req.headers, 'if-none-match');

  if (method === 'GET' || method === 'HEAD') {
    const cached = memoryCache.get(cacheKey);
    if (cached && cached.expiresAtMs > now.getTime()) {
      res.setHeader('Cache-Control', cached.cacheControl);
      res.setHeader('ETag', cached.etag);
      if (ifNoneMatch && ifNoneMatch === cached.etag) {
        res.status(304);
        if (res.end) res.end();
        else res.json(undefined);
        return;
      }
      const responsePayload: QuotesApiResponse =
        Object.keys(normalizedFrom).length > 0
          ? { ...cached.payload, normalizedFrom }
          : cached.payload;
      res.status(200).json(responsePayload);
      return;
    }
  }

  try {
    const primaryPayload = await fetchSparceroBatch(sortedPairs, apiKey);
    const firstPass = parseSparceroPayload(sortedPairs, primaryPayload, null, now);

    let finalParsed = firstPass;
    if (firstPass.missingXetrIsins.length > 0) {
      const fallbackPairs: string[] = [];
      for (const isin of firstPass.missingXetrIsins) {
        for (const fbMic of FALLBACK_MICS) {
          if (fallbackPairs.length < MAX_PAIRS) {
            fallbackPairs.push(`${fbMic}:${isin}`);
          }
        }
      }
      if (fallbackPairs.length > 0) {
        try {
          const fallbackPayload = await fetchSparceroBatch(fallbackPairs, apiKey);
          finalParsed = parseSparceroPayload(
            sortedPairs,
            primaryPayload,
            fallbackPayload,
            now
          );
        } catch {
          // Keep primary result cleanly if fallback venue lookup times out or fails
        }
      }
    }

    const basePayload: QuotesApiResponse = {
      ok: true,
      source: 'sparcero-mifid-ii',
      attribution: 'Data by Sparcero',
      delayedMinutes: 15,
      fetchedAt: now.toISOString(),
      requestedCount: sortedPairs.length,
      quotes: finalParsed.quotes,
      missing: finalParsed.missing,
      invalid,
    };

    const etag = computeWeakEtag(
      JSON.stringify({ q: basePayload.quotes, m: basePayload.missing, i: basePayload.invalid })
    );

    if (method === 'GET' || method === 'HEAD') {
      if (memoryCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = memoryCache.keys().next().value;
        if (typeof oldestKey === 'string') memoryCache.delete(oldestKey);
      }
      memoryCache.set(cacheKey, {
        etag,
        payload: basePayload,
        expiresAtMs: now.getTime() + cachePolicy.ttlSeconds * 1000,
        cacheControl: cachePolicy.header,
      });
      res.setHeader('Cache-Control', cachePolicy.header);
      res.setHeader('ETag', etag);
      if (ifNoneMatch && ifNoneMatch === etag) {
        res.status(304);
        if (res.end) res.end();
        else res.json(undefined);
        return;
      }
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

    const responsePayload: QuotesApiResponse =
      Object.keys(normalizedFrom).length > 0
        ? { ...basePayload, normalizedFrom }
        : basePayload;
    res.status(200).json(responsePayload);
  } catch (err: unknown) {
    res.setHeader('Cache-Control', 'no-store');
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError');
    if (isAbort) {
      res.status(504).json({ ok: false, error: 'upstream_timeout' });
      return;
    }
    const statusCandidate =
      err && typeof err === 'object' && 'status' in err
        ? Number((err as { status?: unknown }).status)
        : undefined;
    const safeUpstreamStatus =
      typeof statusCandidate === 'number' &&
      Number.isInteger(statusCandidate) &&
      statusCandidate >= 400 &&
      statusCandidate < 600
        ? statusCandidate
        : undefined;
    res.status(502).json({
      ok: false,
      error: 'upstream_error',
      ...(safeUpstreamStatus ? { upstreamStatus: safeUpstreamStatus } : {}),
    });
  }
}
