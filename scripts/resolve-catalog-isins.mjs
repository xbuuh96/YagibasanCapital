#!/usr/bin/env node
// Lokales Katalog-Auflösungs-Skript (Node ESM, 0 zusätzliche Dependencies).
// Nutzt ausschließlich die eigenen Vercel-Brücken (/api/resolve-isin & /api/quotes)
// — benötigt KEINEN SPARCERO_API_KEY auf dem lokalen Rechner!
//
// Standardmodus ist --dry-run (verändert keine Katalogdateien).
// Nur bei --write werden eindeutig verifizierte EUR-Treffer (`verified_eur`) zurückgeschrieben.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const CATALOG_DIR = path.resolve('src/dashboard/portfolio/catalog');
const DEFAULT_BASE_URL =
  process.env.LOCAL_API_PROXY_TARGET ||
  'https://yagibasan-capital-opk75wucx-xbuuh96s-projects.vercel.app';
const DEFAULT_REPORT_PATH = path.resolve('scripts/isin-audit-report.json');

const CONCURRENCY = 4;
const BATCH_PAUSE_MS = 120;
const QUOTE_BATCH_SIZE = 40;
const MAX_RETRIES = 3;

const CATALOG_FILES = [
  { file: 'etfsEu.ts', exportName: 'ETFS_EU', format: 'object' },
  { file: 'etfsUs.ts', exportName: 'ETFS_US', format: 'object' },
  { file: 'stocksUs.ts', exportName: 'STOCKS_US', format: 'seed', seedInterface: 'UsStockSeed' },
  { file: 'stocksEu.ts', exportName: 'STOCKS_EU', format: 'seed', seedInterface: 'EuStockSeed' },
  { file: 'cryptoAndMetals.ts', exportName: 'CRYPTO_AND_METALS', format: 'object' },
  { file: 'dowJones30.ts', exportName: 'DOW_JONES_30_EXTRA', format: 'seed', seedInterface: 'DowSeed' },
  { file: 'euroStoxx50.ts', exportName: 'EURO_STOXX_50_EXTRA', format: 'seed', seedInterface: 'EuroStoxxSeed' },
  { file: 'nasdaq100Extra.ts', exportName: 'NASDAQ_100_EXTRA', format: 'seed', seedInterface: 'NasdaqExtraSeed' },
  { file: 'sp500Part1.ts', exportName: 'SP500_PART1', format: 'tuple', mapConst: 'SP500_PART1_VERIFIED_ISINS' },
  { file: 'sp500Part2.ts', exportName: 'SP500_PART2', format: 'tuple', mapConst: 'SP500_PART2_VERIFIED_ISINS' },
];

const SUFFIX_TO_MIC = {
  '.DE': 'XETR',
  '.PA': 'XPAR',
  '.AS': 'XAMS',
  '.MI': 'XMIL',
  '.MC': 'XMAD',
  '.SW': 'XSWX',
  '.BR': 'XBRU',
  '.HE': 'XHEL',
  '.LS': 'XLIS',
  '.VI': 'XWBO',
  '.L': 'XLON',
};

const COUNTRY_TO_EUR_MICS = {
  DE: ['XETR'],
  FR: ['XPAR', 'XETR'],
  NL: ['XAMS', 'XETR'],
  IT: ['XMIL', 'XETR'],
  ES: ['XMAD', 'XETR'],
  BE: ['XBRU', 'XETR'],
  FI: ['XHEL', 'XETR'],
  PT: ['XLIS', 'XETR'],
  AT: ['XWBO', 'XETR'],
  IE: ['XETR', 'XDUB'],
  CH: ['XETR', 'XSWX'],
  GB: ['XETR'],
};

const ISIN_FORMAT_REGEX = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
const BOND_SECTOR_SET = new Set(['CORP', 'GOVT', 'MUNI', 'MTGE', 'CURNCY', 'COMDTY', 'INDEX', 'PFD']);
const STOCK_PRIMARY_TYPES = new Set([
  'COMMON STOCK',
  'REIT',
  'MLP',
  'NY REG SHRS',
  'SHARES',
  'ORDINARY',
  'EQUITY',
  'LIMITED PARTNERSHIP',
]);
const STOCK_EXCLUDED_TYPES = new Set([
  'CANADIAN DR',
  'DEPOSITARY RECEIPT',
  'WARRANT',
  'OPTION',
  'RIGHT',
  'GLOBAL',
  'BOND',
  'NOTE',
  'OPEN-END FUND',
  'CLOSED-END FUND',
  'MUTUAL FUND',
  'ETF',
  'ETP',
  'ETN',
]);
const STOPWORDS = new Set([
  'inc', 'incorporated', 'corp', 'corporation', 'co', 'company', 'ltd', 'limited',
  'plc', 'ag', 'se', 'sa', 'nv', 'bv', 'spa', 'srl', 'group', 'holdings', 'kgaa',
  'holding', 'the', 'and', 'of', 'class', 'ord', 'shs', 'shares', 'common', 'stock',
  'new', 'intl', 'international', 'ucits', 'etf', 'usd', 'eur', 'acc', 'dist',
  'a', 'b', 'c',
]);

function parseArgs(argv) {
  const opts = {
    baseUrl: DEFAULT_BASE_URL,
    write: false,
    only: null,
    reportPath: DEFAULT_REPORT_PATH,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write') opts.write = true;
    else if (arg === '--dry-run') opts.write = false;
    else if (arg === '--base-url' && argv[i + 1]) opts.baseUrl = argv[++i];
    else if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice('--base-url='.length);
    else if (arg === '--only' && argv[i + 1]) opts.only = argv[++i];
    else if (arg.startsWith('--only=')) opts.only = arg.slice('--only='.length);
    else if (arg === '--report' && argv[i + 1]) opts.reportPath = path.resolve(argv[++i]);
    else if (arg.startsWith('--report=')) opts.reportPath = path.resolve(arg.slice('--report='.length));
  }
  opts.baseUrl = opts.baseUrl.replace(/\/+$/, '');
  return opts;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateIsinCheckDigit(raw) {
  const isin = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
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

function loadTsModule(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', transpiled);
  fn(
    (spec) => {
      if (spec.startsWith('.')) {
        return loadTsModule(path.resolve(path.dirname(filePath), `${spec}.ts`));
      }
      return {};
    },
    mod,
    mod.exports
  );
  return mod.exports;
}

function normalizeTickerKey(raw) {
  const t = String(raw ?? '').trim().toUpperCase();
  return t.endsWith('.US') ? t.slice(0, -3) : t;
}

function normalizeTickerCompact(raw) {
  const t = normalizeTickerKey(raw);
  const dotIdx = t.lastIndexOf('.');
  const stripped = dotIdx >= 0 && SUFFIX_TO_MIC[t.slice(dotIdx)] ? t.slice(0, dotIdx) : t;
  return stripped.replace(/[^A-Z0-9]/g, '');
}

function normalizeNameTokens(raw) {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/\/the\b/g, ' ')
    .replace(/-cdr\b/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((tok) => tok.trim())
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok));
}

function computeNameSimilarity(expectedName, candidateName) {
  const aTokens = normalizeNameTokens(expectedName);
  const bTokens = normalizeNameTokens(candidateName);
  if (aTokens.length === 0 || bTokens.length === 0) return 0;

  const bSet = new Set(bTokens);
  let overlap = 0;
  for (const tok of aTokens) {
    if (bSet.has(tok)) overlap += 1;
    else if (bTokens.some((b) => (b.length >= 3 && tok.startsWith(b)) || (tok.length >= 3 && b.startsWith(tok)))) {
      overlap += 0.65;
    }
  }
  const recall = overlap / aTokens.length;
  const aStr = aTokens.join(' ');
  const bStr = bTokens.join(' ');
  if (aStr === bStr) return 1;
  if (bStr.startsWith(aStr) || aStr.startsWith(bStr)) return Math.max(recall, 0.85);
  // Extra penalty if candidate contains lots of unrelated extra tokens vs expected
  const precision = overlap / Math.max(bTokens.length, 1);
  return recall * 0.8 + precision * 0.2;
}

function buildTickerAttempts(asset) {
  const attempts = [];
  const seen = new Set();
  const add = (ticker, mic) => {
    const t = String(ticker ?? '').trim().toUpperCase();
    if (!t) return;
    const key = `${t}|${mic || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    attempts.push({ ticker: t, mic: mic || undefined });
  };

  const expandVariants = (rawTicker) => {
    const base = normalizeTickerKey(rawTicker);
    if (!base) return [];
    const list = [base];
    if (base.includes('.')) {
      const suffix = base.slice(base.lastIndexOf('.'));
      if (!SUFFIX_TO_MIC[suffix]) {
        list.push(base.replace(/\./g, '-'));
        list.push(base.replace(/\./g, '/'));
        list.push(base.replace(/\./g, ''));
      }
    } else if (base.includes('-')) {
      list.push(base.replace(/-/g, '.'));
      list.push(base.replace(/-/g, '/'));
    }
    return Array.from(new Set(list));
  };

  const isUsAsset = asset.kind === 'stock_us' || asset.kind === 'etf_us';
  const allTickers = [asset.ticker, ...(asset.altTickers ?? [])];

  if (isUsAsset) {
    // mapper.sparcero.com deckt XNAS/XNYS nicht über ?mic= ab -> direkt ohne MIC abfragen!
    for (const raw of allTickers) {
      for (const v of expandVariants(raw)) {
        add(v, undefined);
      }
    }
    return attempts;
  }

  for (const raw of allTickers) {
    const upper = String(raw ?? '').trim().toUpperCase();
    const dotIdx = upper.lastIndexOf('.');
    const suffix = dotIdx >= 0 ? upper.slice(dotIdx) : '';
    const mappedMic = SUFFIX_TO_MIC[suffix];

    if (mappedMic) {
      const stripped = upper.slice(0, dotIdx);
      add(stripped, mappedMic);
      continue;
    }

    const variants = expandVariants(upper);
    const countryMics = COUNTRY_TO_EUR_MICS[asset.country] ?? ['XETR'];
    for (const mic of countryMics) {
      for (const v of variants) add(v, mic);
    }
  }
  for (const raw of allTickers) {
    for (const v of expandVariants(raw)) add(v, undefined);
  }
  return attempts;
}

function isBondLike(node) {
  const mkt = String(node.market_sector ?? '').toUpperCase();
  const secType = String(node.security_type ?? '').toUpperCase();
  const secType2 = String(node.security_type2 ?? '').toUpperCase();
  const ticker = String(node.ticker ?? '').trim();
  if (BOND_SECTOR_SET.has(mkt)) return true;
  if (secType2 === 'CORP' || secType2 === 'GOVT' || secType2 === 'MUNI') return true;
  if (secType === 'GLOBAL' && mkt !== 'EQUITY') return true;
  if (/\d+\s+\d{2}\/\d{2}\/\d{2}/.test(ticker) || /\d+\.\d+\s+\d{2}\/\d{2}\/\d{2}/.test(ticker)) {
    return true;
  }
  return false;
}

function extractCandidates(payload, sourceMode) {
  const map = new Map();

  const record = (node) => {
    if (!node || typeof node !== 'object') return;
    const rawIsin = node.isin ?? node.ISIN ?? node.figi_isin;
    if (typeof rawIsin !== 'string' || !validateIsinCheckDigit(rawIsin)) return;
    if (isBondLike(node)) return;

    const isin = rawIsin.trim().toUpperCase();
    const name = String(
      node.name ?? node.security_name ?? node.issuer_name ?? node.short_name ?? node.description ?? ''
    ).trim();
    const ticker = String(node.ticker ?? node.symbol ?? '').trim().toUpperCase();
    const marketSector = String(node.market_sector ?? '').toUpperCase();
    const securityType = String(node.security_type ?? node.type ?? '').toUpperCase();
    const securityType2 = String(node.security_type2 ?? '').toUpperCase();
    const exchCode = String(node.exch_code ?? '').toUpperCase();
    const mic = String(node.operating_mic ?? node.mic ?? '').toUpperCase() || undefined;
    const currency = String(node.currency ?? '').toUpperCase() || undefined;
    const listingCount = typeof node.listing_count === 'number' ? node.listing_count : 1;
    const current = node.current !== false;

    const prev = map.get(isin);
    if (!prev) {
      map.set(isin, {
        isin,
        name,
        ticker,
        marketSector,
        securityType,
        securityType2,
        exchCode,
        mic,
        currency,
        listingCount,
        hitCount: 1,
        current,
        sourceMode,
        fromExchangeTicker: Boolean(node.operating_mic || node.mic),
      });
    } else {
      prev.hitCount += 1;
      prev.listingCount = Math.max(prev.listingCount, listingCount);
      if (!prev.name && name) prev.name = name;
      if (!prev.ticker && ticker) prev.ticker = ticker;
      if (!prev.marketSector && marketSector) prev.marketSector = marketSector;
      if (!prev.securityType && securityType) prev.securityType = securityType;
      if (!prev.securityType2 && securityType2) prev.securityType2 = securityType2;
      if (!prev.exchCode && exchCode) prev.exchCode = exchCode;
      if (!prev.mic && mic) prev.mic = mic;
      if (!prev.currency && currency) prev.currency = currency;
      if (exchCode === 'US') prev.exchCode = 'US';
      if (current) prev.current = true;
      if (node.operating_mic || node.mic) prev.fromExchangeTicker = true;
    }
  };

  if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.tickers)) {
      for (const item of payload.tickers) record(item);
    }
    if (Array.isArray(payload.listings)) {
      for (const item of payload.listings) record(item);
    }
    if (Array.isArray(payload.results)) {
      for (const item of payload.results) record(item);
    }
    if (Array.isArray(payload.items)) {
      for (const item of payload.items) record(item);
    }
    if (Array.isArray(payload.data)) {
      for (const item of payload.data) record(item);
    } else if (payload.data && typeof payload.data === 'object') {
      for (const val of Object.values(payload.data)) {
        if (val && typeof val === 'object') {
          if (val.resolved && typeof val.resolved === 'object') {
            record({ isin: val.isin, listing_count: val.listing_count, ...val.resolved });
          } else {
            record(val);
          }
        }
      }
    }
    if (map.size === 0 && payload.isin) record(payload);
  }

  return Array.from(map.values());
}

function classifyCandidateFit(asset, cand) {
  const isEtf = asset.kind === 'etf_ucits' || asset.kind === 'etf_us';
  const secType = cand.securityType || '';
  const secType2 = cand.securityType2 || '';
  const nameUpper = String(cand.name ?? '').toUpperCase();

  if (isEtf) {
    const looksLikeEtf =
      secType === 'ETF' ||
      secType === 'ETP' ||
      secType2 === 'ETF' ||
      secType === 'OPEN-END FUND' ||
      cand.fromExchangeTicker;
    return looksLikeEtf ? 'primary' : 'secondary';
  }

  // Aktien (stock_us / stock_eu)
  if (
    STOCK_EXCLUDED_TYPES.has(secType) ||
    STOCK_EXCLUDED_TYPES.has(secType2) ||
    nameUpper.endsWith('-CDR') ||
    nameUpper.includes('BDR') ||
    nameUpper.includes('DEPOSITARY')
  ) {
    if (secType === 'ADR' || secType2 === 'ADR' || secType === 'NY REG SHRS') {
      return 'adr';
    }
    return 'excluded';
  }

  if (secType === 'ADR' || secType2 === 'ADR') return 'adr';
  if (
    cand.marketSector === 'EQUITY' &&
    (STOCK_PRIMARY_TYPES.has(secType) ||
      STOCK_PRIMARY_TYPES.has(secType2) ||
      cand.fromExchangeTicker ||
      !secType)
  ) {
    return 'primary';
  }
  if (cand.fromExchangeTicker && !STOCK_EXCLUDED_TYPES.has(secType)) {
    return 'primary';
  }
  return 'secondary';
}

function isTickerExactMatch(asset, cand) {
  const candComp = normalizeTickerCompact(cand.ticker);
  if (!candComp) return false;
  const all = [asset.ticker, ...(asset.altTickers ?? [])].map(normalizeTickerCompact);
  return all.includes(candComp);
}

async function fetchJsonWithRetry(url) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });

    if (response.status === 429 && attempt < MAX_RETRIES) {
      const retryAfterSec = Number(response.headers.get('retry-after') || '0');
      const delayMs =
        retryAfterSec > 0 ? retryAfterSec * 1000 : 500 * 2 ** (attempt - 1);
      await sleep(delayMs);
      continue;
    }

    if (!response.ok) {
      const bodyPreview = await response.text().catch(() => '');
      const err = new Error(`HTTP ${response.status} for ${url}`);
      err.status = response.status;
      err.body = bodyPreview.slice(0, 200);
      throw err;
    }

    return response.json();
  }
  throw new Error(`Exceeded retry attempts for ${url}`);
}

async function resolveAssetIsin(baseUrl, asset) {
  const attempts = buildTickerAttempts(asset);
  const collected = new Map();
  const isEtf = asset.kind === 'etf_ucits' || asset.kind === 'etf_us';

  const mergeCandidates = (candidates) => {
    for (const cand of candidates) {
      const fit = classifyCandidateFit(asset, cand);
      if (fit === 'excluded') continue;
      const nameScore = Math.max(
        computeNameSimilarity(asset.name, cand.name),
        computeNameSimilarity(asset.shortName, cand.name)
      );
      const exactTicker = isTickerExactMatch(asset, cand);
      const prev = collected.get(cand.isin);
      const enriched = { ...cand, fit, nameScore, exactTicker };
      if (!prev || enriched.nameScore > prev.nameScore || (prev.fit !== 'primary' && enriched.fit === 'primary')) {
        collected.set(cand.isin, enriched);
      }
    }
  };

  for (const att of attempts) {
    const qs = new URLSearchParams({ mode: 'ticker', q: att.ticker });
    if (att.mic) qs.set('mic', att.mic);
    try {
      const payload = await fetchJsonWithRetry(`${baseUrl}/api/resolve-isin?${qs.toString()}`);
      if (payload && payload.ok && payload.found && payload.data) {
        mergeCandidates(extractCandidates(payload.data, att.mic ? 'ticker_mic' : 'ticker'));
        const primaries = Array.from(collected.values()).filter(
          (c) => c.fit === 'primary' && c.nameScore >= 0.65 && (c.exactTicker || isEtf)
        );
        if (primaries.length === 1 && att.mic) break;
        if (primaries.length === 1 && !att.mic && primaries[0].listingCount >= 3) break;
      }
    } catch (err) {
      if (err.status === 503) throw err;
    }
    await sleep(40);
  }

  // Fallback über Firmennamen-Suche, falls Ticker leer war oder kein starker Treffer dabei war
  const hasStrongPrimary = Array.from(collected.values()).some(
    (c) => (c.fit === 'primary' || c.fit === 'adr') && c.nameScore >= 0.6
  );
  if (!hasStrongPrimary) {
    const cleanQuery = String(asset.name || asset.shortName)
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\b(Inc\.?|Corp\.?|Corporation|Ltd\.?|Limited|plc|AG|SE|S\.A\.?|N\.V\.?|B\.V\.?|S\.p\.A\.?|Group|Holdings?)\b/gi, ' ')
      .replace(/[,.]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);

    if (cleanQuery.length >= 2) {
      const qs = new URLSearchParams({ mode: 'search', q: cleanQuery });
      try {
        const payload = await fetchJsonWithRetry(`${baseUrl}/api/resolve-isin?${qs.toString()}`);
        if (payload && payload.ok && payload.found && payload.data) {
          mergeCandidates(extractCandidates(payload.data, 'search'));
        }
      } catch (err) {
        if (err.status === 503) throw err;
      }
    }
  }

  let candidates = Array.from(collected.values());
  if (candidates.length === 0) {
    return { status: 'not_found', candidates: [] };
  }

  // Bevorzuge primary (Common Stock/REIT/ETF) über ADR/secondary
  const primaryPool = candidates.filter((c) => c.fit === 'primary');
  if (primaryPool.length > 0) {
    candidates = primaryPool;
  } else {
    const adrPool = candidates.filter((c) => c.fit === 'adr');
    if (adrPool.length > 0) candidates = adrPool;
  }

  // Bei ETFs auf expliziter EU-Börse (z. B. XETR VWCE) darf der Name stark abgekürzt sein
  const strongPool = candidates.filter((c) => {
    if (isEtf && c.fromExchangeTicker && c.exactTicker && c.currency === 'EUR') return true;
    return c.nameScore >= 0.5 && (c.exactTicker || c.nameScore >= 0.72);
  });

  if (strongPool.length === 0) {
    candidates.sort((a, b) => b.nameScore - a.nameScore);
    return { status: 'ambiguous', reason: 'low_name_similarity', candidates };
  }

  // Bei US-Aktien exakten Ticker bevorzugen; bei identischem Namen exch_code === 'US' oder höchste Listing-Zahl
  strongPool.sort((a, b) => {
    const exactDiff = Number(b.exactTicker) - Number(a.exactTicker);
    if (exactDiff !== 0) return exactDiff;
    const isUsAsset = asset.kind === 'stock_us';
    if (isUsAsset) {
      const usDiff = Number(b.exchCode === 'US') - Number(a.exchCode === 'US');
      if (usDiff !== 0) return usDiff;
    }
    const scoreDiff = b.nameScore - a.nameScore;
    if (Math.abs(scoreDiff) >= 0.12) return scoreDiff;
    return b.listingCount - a.listingCount || b.hitCount - a.hitCount;
  });

  if (strongPool.length > 1) {
    const top = strongPool[0];
    const second = strongPool[1];
    // Wenn beide exakt den Ticker treffen oder fast gleich stark sind -> als ambiguous markieren!
    const bothExact = top.exactTicker && second.exactTicker;
    const closeScore = Math.abs(top.nameScore - second.nameScore) < 0.15;
    const hugeListingLead =
      top.listingCount >= Math.max(second.listingCount * 3, 20) &&
      (asset.kind === 'stock_us' ? top.exchCode === 'US' : true);

    if ((bothExact || closeScore) && !hugeListingLead) {
      // Ausnahme: EU-Heimatbörsen-Treffer vs unmapped ausländisches Zweitlisting
      if (!(top.fromExchangeTicker && !second.fromExchangeTicker && top.currency === 'EUR')) {
        return {
          status: 'ambiguous',
          reason: 'multiple_candidates',
          candidates: strongPool,
        };
      }
    }
  }

  return {
    status: 'candidate',
    candidate: strongPool[0],
    candidates: strongPool,
  };
}

async function fetchQuotesBatched(baseUrl, pairs) {
  const uniquePairs = Array.from(new Set(pairs));
  const out = {};
  for (let i = 0; i < uniquePairs.length; i += QUOTE_BATCH_SIZE) {
    const chunk = uniquePairs.slice(i, i + QUOTE_BATCH_SIZE);
    const url = `${baseUrl}/api/quotes?pairs=${encodeURIComponent(chunk.join(','))}`;
    const payload = await fetchJsonWithRetry(url);
    if (payload && payload.ok && payload.quotes && typeof payload.quotes === 'object') {
      Object.assign(out, payload.quotes);
    }
    if (i + QUOTE_BATCH_SIZE < uniquePairs.length) {
      await sleep(BATCH_PAUSE_MS);
    }
  }
  return out;
}

async function runWithConcurrency(items, worker) {
  const results = new Array(items.length);
  for (let i = 0; i < items.length; i += CONCURRENCY) {
    const slice = items.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(
      slice.map((item, offset) => worker(item, i + offset))
    );
    for (let j = 0; j < settled.length; j += 1) {
      results[i + j] = settled[j];
    }
    if (i + CONCURRENCY < items.length) {
      await sleep(BATCH_PAUSE_MS);
    }
    if ((i + CONCURRENCY) % 60 === 0 || i + CONCURRENCY >= items.length) {
      console.log(`  ... Stufe 1 Fortschritt: ${Math.min(i + CONCURRENCY, items.length)}/${items.length}`);
    }
  }
  return results;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function ensureSeedIsinSupport(content, seedInterface, eol) {
  // 1) interface *Seed { ... } um optionales isin?: string; ergänzen
  const ifaceRe = new RegExp(`(interface ${escapeRegExp(seedInterface)}\\s*\\{[\\s\\S]*?)(^\\})`, 'm');
  const ifaceMatch = content.match(ifaceRe);
  if (ifaceMatch && !/\bisin\?\s*:\s*string/.test(ifaceMatch[1])) {
    content = content.replace(
      ifaceRe,
      `$1  isin?: string;${eol}$2`
    );
  }

  // 2) Im .map()-Block isin: s.isin, ergänzen (nach ticker: s.ticker,)
  if (!/\bisin:\s*s\.isin\b/.test(content)) {
    content = content.replace(
      /^(\s*)(ticker:\s*s\.ticker,)/m,
      `$1$2${eol}$1isin: s.isin,`
    );
  }
  return content;
}

function applyVerifiedIsinsToObjectOrSeedFile(filePath, spec, entries) {
  let content = fs.readFileSync(filePath, 'utf8');
  const eol = content.includes('\r\n') ? '\r\n' : '\n';

  if (spec.format === 'seed' && spec.seedInterface) {
    content = ensureSeedIsinSupport(content, spec.seedInterface, eol);
  }

  let updated = 0;
  for (const { id, isin } of entries) {
    const blockRe = new RegExp(
      `(id:\\s*['"]${escapeRegExp(id)}['"],[\\s\\S]*?)(?=\\r?\\n\\s*\\},|\\r?\\n\\s*\\{)`,
      'm'
    );
    const match = content.match(blockRe);
    if (!match) continue;
    const block = match[1];
    if (/\bisin:\s*['"][A-Z0-9]{12}['"]/.test(block)) continue;

    let nextBlock;
    if (/\bisin:\s*undefined\s*,/.test(block)) {
      nextBlock = block.replace(/\bisin:\s*undefined\s*,/, `isin: '${isin}',`);
    } else if (/^(\s*)(ticker:\s*['"][^'"]+['"],)/m.test(block)) {
      nextBlock = block.replace(
        /^(\s*)(ticker:\s*['"][^'"]+['"],)/m,
        `$1$2${eol}$1isin: '${isin}',`
      );
    } else {
      nextBlock = `${block}${eol}    isin: '${isin}',`;
    }

    if (nextBlock !== block) {
      content = content.replace(block, nextBlock);
      updated += 1;
    }
  }

  if (updated > 0) {
    fs.writeFileSync(filePath, content, 'utf8');
  }
  return updated;
}

function applyVerifiedIsinsToTupleFile(filePath, mapConst, entries) {
  let content = fs.readFileSync(filePath, 'utf8');
  const eol = content.includes('\r\n') ? '\r\n' : '\n';

  const existingMapRe = new RegExp(
    `const ${mapConst}:\\s*Readonly<Record<string,\\s*string>>\\s*=\\s*\\{([\\s\\S]*?)\\};`
  );
  const mapEntries = new Map();
  const existingMatch = content.match(existingMapRe);
  if (existingMatch) {
    for (const m of existingMatch[1].matchAll(/['"]([^'"]+)['"]:\s*['"]([A-Z0-9]{12})['"]/g)) {
      mapEntries.set(m[1], m[2]);
    }
  }

  let added = 0;
  for (const { id, isin } of entries) {
    if (!mapEntries.has(id)) {
      mapEntries.set(id, isin);
      added += 1;
    }
  }
  if (added === 0) return 0;

  const sortedLines = Array.from(mapEntries.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, isin]) => `  '${id}': '${isin}',`)
    .join(eol);
  const mapBlock = `const ${mapConst}: Readonly<Record<string, string>> = {${eol}${sortedLines}${eol}};`;

  if (existingMatch) {
    content = content.replace(existingMapRe, mapBlock);
  } else {
    const exportAnchor = content.indexOf('export const SP500_PART');
    if (exportAnchor === -1) return 0;
    content = `${content.slice(0, exportAnchor)}${mapBlock}${eol}${eol}${content.slice(exportAnchor)}`;
    content = content.replace(
      /^(\s*)(ticker:\s*t\[1\],)/m,
      `$1$2${eol}$1isin: ${mapConst}[t[0]],`
    );
  }

  fs.writeFileSync(filePath, content, 'utf8');
  return added;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const selectedSpecs = opts.only
    ? CATALOG_FILES.filter((spec) => spec.file === opts.only || spec.file.includes(opts.only))
    : CATALOG_FILES;

  if (selectedSpecs.length === 0) {
    console.error(`Keine Katalogdatei passend zu --only "${opts.only}" gefunden.`);
    process.exit(1);
  }

  console.log(
    `[resolve-catalog-isins] Modus: ${opts.write ? 'WRITE (nur verified_eur)' : 'DRY-RUN'} | Base-URL: ${opts.baseUrl}`
  );

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: opts.baseUrl,
    mode: opts.write ? 'write' : 'dry-run',
    summary: {
      totalScanned: 0,
      alreadyHadIsin: 0,
      verified_eur: 0,
      resolved_no_eur: 0,
      ambiguous: 0,
      not_found: 0,
      skipped_spot: 0,
    },
    files: {},
    verified_eur: [],
    resolved_no_eur: [],
    ambiguous: [],
    not_found: [],
    skipped_spot: [],
  };

  const toResolve = [];

  for (const spec of selectedSpecs) {
    const filePath = path.join(CATALOG_DIR, spec.file);
    const mod = loadTsModule(filePath);
    const assets = mod[spec.exportName] || [];
    report.files[spec.file] = {
      total: assets.length,
      alreadyHadIsin: 0,
      missing: 0,
      verified_eur: 0,
      resolved_no_eur: 0,
      ambiguous: 0,
      not_found: 0,
      skipped_spot: 0,
    };

    for (const asset of assets) {
      report.summary.totalScanned += 1;
      if (typeof asset.isin === 'string' && asset.isin.trim().length > 0) {
        report.summary.alreadyHadIsin += 1;
        report.files[spec.file].alreadyHadIsin += 1;
        continue;
      }
      report.files[spec.file].missing += 1;
      if (asset.kind === 'crypto' || asset.kind === 'metal') {
        report.summary.skipped_spot += 1;
        report.files[spec.file].skipped_spot += 1;
        report.skipped_spot.push({
          file: spec.file,
          id: asset.id,
          ticker: asset.ticker,
          name: asset.name,
        });
        continue;
      }
      toResolve.push({ spec, asset });
    }
  }

  console.log(
    `[resolve-catalog-isins] Zu prüfen: ${toResolve.length} Positionen ohne ISIN (Spot übersprungen: ${report.summary.skipped_spot}).`
  );

  // Stufe 1: ISINs über /api/resolve-isin suchen
  const stage1Results = await runWithConcurrency(toResolve, async (item) => {
    const res = await resolveAssetIsin(opts.baseUrl, item.asset);
    return { ...item, res };
  });

  const candidatesForQuoteCheck = [];
  for (const item of stage1Results) {
    const { spec, asset, res } = item;
    if (res.status === 'not_found') {
      report.summary.not_found += 1;
      report.files[spec.file].not_found += 1;
      report.not_found.push({
        file: spec.file,
        id: asset.id,
        ticker: asset.ticker,
        name: asset.name,
      });
    } else if (res.status === 'ambiguous') {
      report.summary.ambiguous += 1;
      report.files[spec.file].ambiguous += 1;
      report.ambiguous.push({
        file: spec.file,
        id: asset.id,
        ticker: asset.ticker,
        name: asset.name,
        reason: res.reason,
        candidates: res.candidates.slice(0, 5).map((c) => ({
          isin: c.isin,
          ticker: c.ticker,
          name: c.name,
          securityType: c.securityType,
          exchCode: c.exchCode,
          listingCount: c.listingCount,
          nameScore: Number(c.nameScore.toFixed(3)),
        })),
      });
    } else {
      candidatesForQuoteCheck.push({ spec, asset, candidate: res.candidate });
    }
  }

  console.log(
    `[resolve-catalog-isins] Stufe 2: Prüfe ${candidatesForQuoteCheck.length} Kandidaten-ISINs live gegen /api/quotes ...`
  );

  // Stufe 2a: Alle Kandidaten gegen XETR:{ISIN} (inkl. TGAT/XFRA-Fallback in api/quotes.mjs) prüfen
  const xetrPairs = candidatesForQuoteCheck.map((c) => `XETR:${c.candidate.isin}`);
  const xetrQuotes =
    xetrPairs.length > 0 ? await fetchQuotesBatched(opts.baseUrl, xetrPairs) : {};

  // Stufe 2b: EU-Aktien ohne XETR-Treffer gegen ihre Heimat-EUR-Börse testen
  const euFallbackPairs = [];
  const euFallbackMap = new Map();
  for (const item of candidatesForQuoteCheck) {
    const q = xetrQuotes[`XETR:${item.candidate.isin}`];
    if (q && q.status === 'ok' && q.currency === 'EUR' && q.price > 0) continue;
    const homeMics = (COUNTRY_TO_EUR_MICS[item.asset.country] ?? []).filter(
      (m) => m !== 'XETR'
    );
    for (const mic of homeMics) {
      const pair = `${mic}:${item.candidate.isin}`;
      euFallbackPairs.push(pair);
      if (!euFallbackMap.has(item.asset.id)) euFallbackMap.set(item.asset.id, []);
      euFallbackMap.get(item.asset.id).push(pair);
    }
  }

  const euFallbackQuotes =
    euFallbackPairs.length > 0
      ? await fetchQuotesBatched(opts.baseUrl, euFallbackPairs)
      : {};

  const verifiedByFile = new Map();

  for (const item of candidatesForQuoteCheck) {
    const { spec, asset, candidate } = item;
    let bestQuote = xetrQuotes[`XETR:${candidate.isin}`];
    if (
      !bestQuote ||
      bestQuote.status !== 'ok' ||
      bestQuote.currency !== 'EUR' ||
      !(bestQuote.price > 0)
    ) {
      const fallbackPairs = euFallbackMap.get(asset.id) ?? [];
      for (const fp of fallbackPairs) {
        const fq = euFallbackQuotes[fp];
        if (fq && fq.status === 'ok' && fq.currency === 'EUR' && fq.price > 0) {
          bestQuote = fq;
          break;
        }
      }
    }

    if (
      bestQuote &&
      bestQuote.status === 'ok' &&
      bestQuote.currency === 'EUR' &&
      typeof bestQuote.price === 'number' &&
      bestQuote.price > 0
    ) {
      report.summary.verified_eur += 1;
      report.files[spec.file].verified_eur += 1;
      const entry = {
        file: spec.file,
        id: asset.id,
        ticker: asset.ticker,
        name: asset.name,
        isin: candidate.isin,
        matchedTicker: candidate.ticker,
        matchedName: candidate.name,
        securityType: candidate.securityType || undefined,
        nameScore: Number(candidate.nameScore.toFixed(3)),
        exchangeMic: bestQuote.exchangeMic,
        priceEur: bestQuote.price,
        fallbackUsed: Boolean(bestQuote.fallbackUsed),
      };
      report.verified_eur.push(entry);
      if (!verifiedByFile.has(spec.file)) verifiedByFile.set(spec.file, []);
      verifiedByFile.get(spec.file).push({ id: asset.id, isin: candidate.isin });
    } else {
      report.summary.resolved_no_eur += 1;
      report.files[spec.file].resolved_no_eur += 1;
      report.resolved_no_eur.push({
        file: spec.file,
        id: asset.id,
        ticker: asset.ticker,
        name: asset.name,
        isin: candidate.isin,
        matchedName: candidate.name,
        quoteStatus: bestQuote?.status ?? 'missing',
      });
    }
  }

  let totalWritten = 0;
  if (opts.write) {
    for (const spec of selectedSpecs) {
      const entries = verifiedByFile.get(spec.file);
      if (!entries || entries.length === 0) continue;
      const filePath = path.join(CATALOG_DIR, spec.file);
      const written =
        spec.format === 'tuple'
          ? applyVerifiedIsinsToTupleFile(filePath, spec.mapConst, entries)
          : applyVerifiedIsinsToObjectOrSeedFile(filePath, spec, entries);
      totalWritten += written;
      console.log(`[resolve-catalog-isins] ${spec.file}: ${written} ISINs geschrieben.`);
    }
  }

  fs.writeFileSync(opts.reportPath, JSON.stringify(report, null, 2), 'utf8');
  console.log('[resolve-catalog-isins] Zusammenfassung:', report.summary);
  console.log(`[resolve-catalog-isins] Bericht gespeichert: ${opts.reportPath}`);
  if (opts.write) {
    console.log(`[resolve-catalog-isins] Insgesamt geschrieben: ${totalWritten}`);
  }
}

main().catch((err) => {
  console.error('[resolve-catalog-isins] Fehler:', err.message);
  process.exit(1);
});
