import type { PortfolioPosition, SpotSymbol, SpotUnit } from '../types';
import { getLocalTodayIso } from '../../dateUtils';

export interface FxUsdToEurResult {
  rate: number;
  date: string;
  source: 'fx';
}

export interface PositionQuoteResult {
  positionId: string;
  price: number;
  currency: 'EUR' | 'USD';
  date: string;
  source: 'api' | 'manual';
}

export interface QuoteProvider {
  readonly id: string;
  readonly label: string;
  fetchFxUsdToEur(): Promise<FxUsdToEurResult | null>;
  fetchQuotes?(
    positions: PortfolioPosition[]
  ): Promise<Record<string, PositionQuoteResult>>;
}

const FRANKFURTER_USD_EUR_URL =
  'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR';

/**
 * Optionaler, DSGVO-freundlicher EZB-Referenzkurs-Abruf (USD -> EUR) ohne API-Key
 * und ohne Übermittlung von Depotpositionen. Fängt Offline-/CORS-/Timeout-Fehler
 * komplett still ab und gibt `null` zurück, sodass der gespeicherte Kurs erhalten bleibt.
 */
export async function fetchUsdToEurFrankfurter(
  timeoutMs = 6000
): Promise<FxUsdToEurResult | null> {
  if (typeof fetch !== 'function') {
    return null;
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId =
    controller !== null
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

  try {
    const response = await fetch(FRANKFURTER_USD_EUR_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller ? controller.signal : undefined,
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      date?: unknown;
      rates?: { EUR?: unknown };
    };

    const eurRate = data?.rates?.EUR;
    if (
      typeof eurRate !== 'number' ||
      !Number.isFinite(eurRate) ||
      eurRate <= 0.2 ||
      eurRate >= 5.0
    ) {
      return null;
    }

    const isoDate =
      typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
        ? data.date
        : getLocalTodayIso();

    return {
      rate: Math.round(eurRate * 10000) / 10000,
      date: isoDate,
      source: 'fx',
    };
  } catch {
    return null;
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

export const ManualQuoteProvider: QuoteProvider = {
  id: 'manual-zero-cost',
  label: 'Manuell / CSV + EZB-Währungsreferenz (0 €)',
  fetchFxUsdToEur: () => fetchUsdToEurFrankfurter(),
};

export type SparceroQuoteStatus =
  | 'ok'
  | 'missing'
  | 'no_eur_price'
  | 'percent_unit';

export interface SparceroQuoteEntry {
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
  status: SparceroQuoteStatus;
  fallbackUsed: boolean;
}

export interface SparceroQuotesSuccess {
  ok: true;
  source: 'sparcero-mifid-ii';
  attribution: string;
  delayedMinutes: number;
  fetchedAt: string;
  requestedCount: number;
  quotes: Record<string, SparceroQuoteEntry>;
  missing: string[];
  invalid: string[];
}

export interface SparceroQuotesFailure {
  ok: false;
  reason: 'missing_key' | 'unavailable' | 'timeout' | 'http_error';
  status?: number;
}

export type SparceroQuotesResult =
  | SparceroQuotesSuccess
  | SparceroQuotesFailure;

export const QUOTE_AUTO_REFRESH_INTERVAL_MS = 15 * 60 * 1000;
export const QUOTE_MANUAL_COOLDOWN_MS = 30 * 1000;

const inFlightQuoteRequests = new Map<string, Promise<SparceroQuotesResult>>();

/**
 * Ruft EUR-Kurse als Batch über die eigene Vercel-Serverless-Brücke `/api/quotes` ab.
 * Dedupliziert und sortiert Paare sowie parallel laufende Requests (React StrictMode).
 * Fällt bei 404/503 (z. B. lokaler Dev-Server ohne `vercel dev`) ruhig ohne App-Fehler zurück.
 */
export async function fetchSparceroQuotes(
  rawPairs: readonly string[],
  timeoutMs = 10000
): Promise<SparceroQuotesResult> {
  if (typeof fetch !== 'function') {
    return { ok: false, reason: 'unavailable' };
  }

  const normalizedUnique = Array.from(
    new Set(
      rawPairs
        .map((p) => p.trim().toUpperCase().replace(/\s+/g, ''))
        .map((p) => (p.startsWith('XETA:') ? `XETR:${p.slice(5)}` : p))
        .filter((p) => /^[A-Z]{4}:[A-Z0-9]{12}$/.test(p))
    )
  ).sort();

  if (normalizedUnique.length === 0) {
    return { ok: false, reason: 'unavailable' };
  }

  const requestKey = normalizedUnique.join(',');
  const existing = inFlightQuoteRequests.get(requestKey);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<SparceroQuotesResult> => {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timerId =
      controller !== null
        ? setTimeout(() => {
            controller.abort();
          }, timeoutMs)
        : null;

    try {
      const url = `/api/quotes?pairs=${encodeURIComponent(requestKey)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined,
      });

      if (response.status === 503) {
        return { ok: false, reason: 'missing_key', status: 503 };
      }
      if (response.status === 404) {
        return { ok: false, reason: 'unavailable', status: 404 };
      }
      if (!response.ok) {
        return { ok: false, reason: 'http_error', status: response.status };
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        // SPA-Fallback auf localhost liefert index.html (text/html) -> ruhig abfangen
        return { ok: false, reason: 'unavailable' };
      }

      const data = (await response.json()) as Partial<SparceroQuotesSuccess>;
      if (!data || data.ok !== true || !data.quotes || typeof data.quotes !== 'object') {
        return { ok: false, reason: 'http_error', status: response.status };
      }

      return {
        ok: true,
        source: 'sparcero-mifid-ii',
        attribution:
          typeof data.attribution === 'string' && data.attribution.trim()
            ? data.attribution
            : 'Data by Sparcero',
        delayedMinutes:
          typeof data.delayedMinutes === 'number' ? data.delayedMinutes : 15,
        fetchedAt:
          typeof data.fetchedAt === 'string'
            ? data.fetchedAt
            : new Date().toISOString(),
        requestedCount:
          typeof data.requestedCount === 'number'
            ? data.requestedCount
            : normalizedUnique.length,
        quotes: data.quotes,
        missing: Array.isArray(data.missing) ? data.missing : [],
        invalid: Array.isArray(data.invalid) ? data.invalid : [],
      };
    } catch (err: unknown) {
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.name === 'TimeoutError');
      return {
        ok: false,
        reason: isAbort ? 'timeout' : 'unavailable',
      };
    } finally {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      inFlightQuoteRequests.delete(requestKey);
    }
  })();

  inFlightQuoteRequests.set(requestKey, task);
  return task;
}

export function formatBerlinTimeLabel(
  isoOrTimestamp: string | number | null | undefined
): string {
  if (isoOrTimestamp === null || isoOrTimestamp === undefined) return '–';
  const date =
    typeof isoOrTimestamp === 'number'
      ? new Date(isoOrTimestamp * 1000)
      : new Date(isoOrTimestamp);
  if (Number.isNaN(date.getTime())) return '–';

  const todayKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);

  if (dateKey === todayKey) {
    return `${timePart} Uhr`;
  }
  const datePart = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
  }).format(date);
  return `${datePart}, ${timePart} Uhr`;
}

export interface FxRateEntry {
  currency: string;
  rateToEur: number | null;
  eurToCurrency: number | null;
  date: string | null;
  source: 'frankfurter.dev';
  status: 'ok' | 'error';
}

export interface SpotQuoteEntry {
  symbol: SpotSymbol;
  priceEur: number | null;
  priceEurPerGram?: number | null;
  rawPrice: number | null;
  rawCurrency: string | null;
  fxRateToEur: number | null;
  fxDate: string | null;
  unit: SpotUnit;
  timestamp: number | null;
  dayChangePct: number | null;
  source: 'gold-api.com';
  fxSource: 'frankfurter.dev' | null;
  status: 'ok' | 'error';
  error?: string;
}

export interface CombinedQuotesSuccess {
  ok: true;
  fetchedAt: string;
  quotes: Record<string, SparceroQuoteEntry>;
  missing: string[];
  invalid: string[];
  spotQuotes: Record<string, SpotQuoteEntry>;
  fxRates: Record<string, FxRateEntry>;
  sparceroStatus?: 'missing_key' | 'upstream_error';
}

export type CombinedQuotesResult =
  | CombinedQuotesSuccess
  | SparceroQuotesFailure;

const inFlightCombinedRequests = new Map<
  string,
  Promise<CombinedQuotesResult>
>();

/**
 * Kombinierter Batch-Abruf über `/api/quotes` für Sparcero-Pairs, Live-Spot-Kurse
 * (BTC, ETH, XAU, XAG via gold-api.com) und FX-Referenzkurse (frankfurter.dev).
 * Dedupliziert parallele Aufrufe (React StrictMode).
 */
export async function fetchCombinedQuotes(
  params: {
    pairs?: readonly string[];
    spots?: readonly string[];
    fx?: readonly string[];
    forceRefresh?: boolean;
  },
  timeoutMs = 10000
): Promise<CombinedQuotesResult> {
  if (typeof fetch !== 'function') {
    return { ok: false, reason: 'unavailable' };
  }

  const pairs = Array.from(
    new Set(
      (params.pairs ?? [])
        .map((p) => p.trim().toUpperCase().replace(/\s+/g, ''))
        .map((p) => (p.startsWith('XETA:') ? `XETR:${p.slice(5)}` : p))
        .filter((p) => /^[A-Z]{4}:[A-Z0-9]{12}$/.test(p))
    )
  ).sort();

  const spots = Array.from(
    new Set(
      (params.spots ?? [])
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s === 'BTC' || s === 'ETH' || s === 'XAU' || s === 'XAG')
    )
  ).sort();

  const fx = Array.from(
    new Set(
      (params.fx ?? [])
        .map((c) => c.trim().toUpperCase())
        .filter((c) => /^[A-Z]{3}$/.test(c))
    )
  ).sort();

  if (pairs.length === 0 && spots.length === 0 && fx.length === 0) {
    return { ok: false, reason: 'unavailable' };
  }

  const qs = new URLSearchParams();
  if (pairs.length > 0) qs.set('pairs', pairs.join(','));
  if (spots.length > 0) qs.set('spot', spots.join(','));
  if (fx.length > 0) qs.set('fx', fx.join(','));
  if (params.forceRefresh) qs.set('refresh', '1');
  const requestKey = qs.toString();

  const existing = inFlightCombinedRequests.get(requestKey);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<CombinedQuotesResult> => {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timerId =
      controller !== null
        ? setTimeout(() => {
            controller.abort();
          }, timeoutMs)
        : null;

    try {
      const response = await fetch(`/api/quotes?${requestKey}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: params.forceRefresh ? 'no-store' : 'default',
        signal: controller ? controller.signal : undefined,
      });

      if (response.status === 503) {
        return { ok: false, reason: 'missing_key', status: 503 };
      }
      if (response.status === 404) {
        return { ok: false, reason: 'unavailable', status: 404 };
      }
      if (!response.ok) {
        return { ok: false, reason: 'http_error', status: response.status };
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        return { ok: false, reason: 'unavailable' };
      }

      const data = (await response.json()) as Partial<CombinedQuotesSuccess>;
      if (!data || data.ok !== true) {
        return { ok: false, reason: 'http_error', status: response.status };
      }

      return {
        ok: true,
        fetchedAt:
          typeof data.fetchedAt === 'string'
            ? data.fetchedAt
            : new Date().toISOString(),
        quotes: data.quotes && typeof data.quotes === 'object' ? data.quotes : {},
        missing: Array.isArray(data.missing) ? data.missing : [],
        invalid: Array.isArray(data.invalid) ? data.invalid : [],
        spotQuotes:
          data.spotQuotes && typeof data.spotQuotes === 'object'
            ? data.spotQuotes
            : {},
        fxRates:
          data.fxRates && typeof data.fxRates === 'object' ? data.fxRates : {},
        sparceroStatus: data.sparceroStatus,
      };
    } catch (err: unknown) {
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || err.name === 'TimeoutError');
      return {
        ok: false,
        reason: isAbort ? 'timeout' : 'unavailable',
      };
    } finally {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      inFlightCombinedRequests.delete(requestKey);
    }
  })();

  inFlightCombinedRequests.set(requestKey, task);
  return task;
}

export async function fetchSpotQuotes(
  symbols: readonly SpotSymbol[],
  timeoutMs = 10000
): Promise<CombinedQuotesResult> {
  return fetchCombinedQuotes({ spots: symbols }, timeoutMs);
}

export async function fetchFxRates(
  currencies: readonly string[],
  timeoutMs = 8000
): Promise<Record<string, FxRateEntry> | null> {
  const result = await fetchCombinedQuotes({ fx: currencies }, timeoutMs);
  if (!result.ok) return null;
  return result.fxRates;
}
