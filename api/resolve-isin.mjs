// Server-side Vercel Serverless Function (pure Node 22 ESM) bridging the Sparcero Mapper API v1.0.
// Reads ONLY process.env.SPARCERO_API_KEY and never exposes secrets, headers, or stacktraces.

const SPARCERO_MAPPER_BASE_URL = 'https://mapper.sparcero.com/api/1.0';
const UPSTREAM_TIMEOUT_MS = 8000;
const MAX_ISINS = 50;
const CACHE_CONTROL_HEADER =
  'public, s-maxage=86400, stale-while-revalidate=604800';
const ATTRIBUTION = 'Identifier data by Sparcero';

const ALLOWED_MODES = new Set(['ticker', 'search', 'isin']);
const TICKER_REGEX = /^[A-Z0-9][A-Z0-9.\-/]{0,19}$/;
const MIC_REGEX = /^[A-Z]{4}$/;
const ISIN_FORMAT_REGEX = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
const MAX_SEARCH_LENGTH = 100;

function getQueryParam(req, name) {
  if (req && req.query && req.query[name] !== undefined) {
    const val = req.query[name];
    return Array.isArray(val) ? String(val[0] ?? '') : String(val);
  }
  if (req && typeof req.url === 'string') {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return parsed.searchParams.get(name) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

function sendJson(res, status, payload) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(status).json(payload);
    return;
  }
  if (typeof res.writeHead === 'function') {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  }
  if (typeof res.end === 'function') {
    res.end(JSON.stringify(payload));
  }
}

export function validateIsinCheckDigit(raw) {
  const isin = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!ISIN_FORMAT_REGEX.test(isin)) return false;

  let expanded = '';
  for (let i = 0; i < isin.length; i += 1) {
    const code = isin.charCodeAt(i);
    if (code >= 65 && code <= 90) expanded += String(code - 55);
    else if (code >= 48 && code <= 57) expanded += isin[i];
    else return false;
  }

  let sum = 0;
  let shouldDouble = false;
  for (let i = expanded.length - 1; i >= 0; i -= 1) {
    let digit = expanded.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit = Math.floor(digit / 10) + (digit % 10);
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function buildUpstreamRequest(mode, rawQ, rawMic) {
  const cleanMode = String(mode ?? '').trim().toLowerCase();
  if (!ALLOWED_MODES.has(cleanMode)) {
    return { error: 'invalid_mode' };
  }

  const trimmedQ = String(rawQ ?? '').trim();
  if (!trimmedQ) {
    return { error: 'missing_query' };
  }

  if (cleanMode === 'ticker') {
    const ticker = trimmedQ.toUpperCase().replace(/\s+/g, '');
    if (!TICKER_REGEX.test(ticker)) {
      return { error: 'invalid_ticker' };
    }
    const micClean = String(rawMic ?? '').trim().toUpperCase();
    if (micClean && !MIC_REGEX.test(micClean)) {
      return { error: 'invalid_mic' };
    }
    const qs = micClean ? `?mic=${encodeURIComponent(micClean)}` : '';
    return {
      mode: 'ticker',
      upstreamUrl: `${SPARCERO_MAPPER_BASE_URL}/ticker/${encodeURIComponent(ticker)}${qs}`,
      query: ticker,
      mic: micClean || undefined,
    };
  }

  if (cleanMode === 'search') {
    const searchName = trimmedQ.replace(/\s+/g, ' ');
    if (searchName.length < 2 || searchName.length > MAX_SEARCH_LENGTH) {
      return { error: 'invalid_search_length' };
    }
    return {
      mode: 'search',
      upstreamUrl: `${SPARCERO_MAPPER_BASE_URL}/search?name=${encodeURIComponent(searchName)}`,
      query: searchName,
    };
  }

  // mode === 'isin'
  const rawList = trimmedQ
    .split(',')
    .map((item) => item.trim().toUpperCase().replace(/\s+/g, ''))
    .filter(Boolean);

  if (rawList.length === 0) {
    return { error: 'invalid_isin' };
  }
  const uniqueIsins = Array.from(new Set(rawList));
  if (uniqueIsins.length > MAX_ISINS) {
    return { error: 'too_many_isins', max: MAX_ISINS };
  }
  const invalidIsins = uniqueIsins.filter((isin) => !validateIsinCheckDigit(isin));
  if (invalidIsins.length > 0) {
    return { error: 'invalid_isin', invalid: invalidIsins };
  }

  const joined = uniqueIsins.join(',');
  return {
    mode: 'isin',
    upstreamUrl: `${SPARCERO_MAPPER_BASE_URL}/isin?isins=${encodeURIComponent(joined)}`,
    query: joined,
    isins: uniqueIsins,
  };
}

function isEmptyUpstreamPayload(data) {
  if (data === null || data === undefined) return true;
  if (Array.isArray(data)) return data.length === 0;
  if (typeof data === 'object') return Object.keys(data).length === 0;
  return false;
}

export default async function handler(req, res) {
  const method = String(req?.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    res.status(204);
    if (typeof res.end === 'function') res.end();
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
    return;
  }

  const apiKey = process.env.SPARCERO_API_KEY?.trim();
  if (!apiKey) {
    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, 503, { ok: false, error: 'missing_key' });
    return;
  }

  const built = buildUpstreamRequest(
    getQueryParam(req, 'mode'),
    getQueryParam(req, 'q'),
    getQueryParam(req, 'mic')
  );

  if (built.error) {
    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, 400, {
      ok: false,
      error: built.error,
      ...(built.invalid ? { invalid: built.invalid } : {}),
      ...(built.max ? { max: built.max } : {}),
    });
    return;
  }

  try {
    const response = await fetch(built.upstreamUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Accept-Encoding': 'gzip',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (response.status === 404) {
      res.setHeader('Cache-Control', CACHE_CONTROL_HEADER);
      sendJson(res, 200, {
        ok: true,
        found: false,
        mode: built.mode,
        attribution: ATTRIBUTION,
        data: null,
      });
      return;
    }

    if (response.status === 429) {
      res.setHeader('Cache-Control', 'no-store');
      const retryAfter = response.headers?.get?.('retry-after');
      if (retryAfter) {
        res.setHeader('Retry-After', retryAfter);
      }
      sendJson(res, 429, {
        ok: false,
        error: 'rate_limited',
      });
      return;
    }

    if (!response.ok) {
      res.setHeader('Cache-Control', 'no-store');
      sendJson(res, 502, {
        ok: false,
        error: 'upstream_error',
        upstreamStatus: response.status,
      });
      return;
    }

    const data = await response.json();
    const found = !isEmptyUpstreamPayload(data);

    res.setHeader('Cache-Control', CACHE_CONTROL_HEADER);
    sendJson(res, 200, {
      ok: true,
      found,
      mode: built.mode,
      attribution: ATTRIBUTION,
      data: found ? data : null,
    });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError');
    if (isAbort) {
      sendJson(res, 504, { ok: false, error: 'upstream_timeout' });
      return;
    }
    sendJson(res, 502, { ok: false, error: 'upstream_error' });
  }
}
