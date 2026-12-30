import type { CatalogAsset, PortfolioPosition, SpotSymbol } from './types';

const VALID_SPOT_SYMBOLS = new Set<string>(['BTC', 'ETH', 'XAU', 'XAG']);

export type ExchangeMic =
  | 'XETR'
  | 'TGAT'
  | 'XFRA'
  | 'XSTU'
  | 'XPAR'
  | 'XAMS';

export interface ExchangeOption {
  mic: ExchangeMic;
  label: string;
  shortLabel: string;
}

export const EXCHANGE_OPTIONS: readonly ExchangeOption[] = [
  { mic: 'XETR', label: 'XETR · Xetra', shortLabel: 'Xetra' },
  { mic: 'TGAT', label: 'TGAT · Tradegate', shortLabel: 'Tradegate' },
  { mic: 'XFRA', label: 'XFRA · Frankfurt', shortLabel: 'Frankfurt' },
  { mic: 'XSTU', label: 'XSTU · Stuttgart', shortLabel: 'Stuttgart' },
  { mic: 'XPAR', label: 'XPAR · Paris', shortLabel: 'Paris' },
  { mic: 'XAMS', label: 'XAMS · Amsterdam', shortLabel: 'Amsterdam' },
];

const VALID_MICS = new Set<string>(EXCHANGE_OPTIONS.map((o) => o.mic));
const ISIN_FORMAT_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

export function normalizeIsin(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidIsinFormat(raw: string): boolean {
  return ISIN_FORMAT_RE.test(normalizeIsin(raw));
}

/**
 * Prüft die ISO-6166-Prüfziffer einer 12-stelligen ISIN (Luhn-Verfahren nach Buchstaben-Expansion A=10..Z=35).
 */
export function validateIsinCheckDigit(raw: string): boolean {
  const isin = normalizeIsin(raw);
  if (!ISIN_FORMAT_RE.test(isin)) return false;

  let expanded = '';
  for (let i = 0; i < isin.length; i++) {
    const code = isin.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      expanded += String(code - 55);
    } else if (code >= 48 && code <= 57) {
      expanded += isin[i];
    } else {
      return false;
    }
  }

  let sum = 0;
  let shouldDouble = false;
  for (let i = expanded.length - 1; i >= 0; i--) {
    let digit = expanded.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit = Math.floor(digit / 10) + (digit % 10);
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

export function isValidIsin(raw?: string | null): boolean {
  if (!raw) return false;
  return validateIsinCheckDigit(raw);
}

export function getIsinValidationMessage(raw: string): string | null {
  const norm = normalizeIsin(raw);
  if (!norm) return null;
  if (norm.length !== 12 || !ISIN_FORMAT_RE.test(norm)) {
    return 'Bitte eine 12-stellige ISIN eingeben (z. B. DE0007164600).';
  }
  if (!validateIsinCheckDigit(norm)) {
    return 'Die ISIN-Prüfziffer (ISO 6166) ist ungültig — bitte auf Zahlendreher prüfen.';
  }
  return null;
}

export function normalizeExchangeMic(raw?: string | null): ExchangeMic {
  if (!raw) return 'XETR';
  const upper = raw.trim().toUpperCase();
  if (upper === 'XETA') return 'XETR';
  if (VALID_MICS.has(upper)) return upper as ExchangeMic;
  return 'XETR';
}

export function getEffectivePositionIsin(
  pos: Pick<PortfolioPosition, 'isin' | 'customIsin'>,
  asset?: Pick<CatalogAsset, 'isin'> | null
): string | undefined {
  const candidates = [pos.isin, pos.customIsin, asset?.isin];
  for (const c of candidates) {
    if (typeof c === 'string') {
      const norm = normalizeIsin(c);
      if (validateIsinCheckDigit(norm)) return norm;
    }
  }
  return undefined;
}

export function isNonSecurityPosition(
  pos: Pick<PortfolioPosition, 'wealthGroup'>,
  asset?: Pick<CatalogAsset, 'kind'> | null
): boolean {
  if (asset?.kind === 'crypto' || asset?.kind === 'metal') return true;
  if (pos.wealthGroup === 'krypto' || pos.wealthGroup === 'edelmetalle') return true;
  return false;
}

export function isAutoQuoteEligible(
  pos: Pick<PortfolioPosition, 'isin' | 'customIsin' | 'inputMode' | 'quoteSource' | 'wealthGroup'>,
  asset?: Pick<CatalogAsset, 'isin' | 'kind'> | null
): boolean {
  if (pos.inputMode !== 'units') return false;
  if (pos.quoteSource === 'manual') return false;
  if (isNonSecurityPosition(pos, asset)) return false;
  return Boolean(getEffectivePositionIsin(pos, asset));
}

export function getPositionQuotePair(
  pos: Pick<PortfolioPosition, 'isin' | 'customIsin' | 'exchangeMic'>,
  asset?: Pick<CatalogAsset, 'isin'> | null
): string | null {
  const isin = getEffectivePositionIsin(pos, asset);
  if (!isin) return null;
  const mic = normalizeExchangeMic(pos.exchangeMic);
  return `${mic}:${isin}`;
}

export function getEffectiveSpotSymbol(
  pos: Pick<PortfolioPosition, 'spotSymbol'>,
  asset?: Pick<CatalogAsset, 'spotSymbol'> | null
): SpotSymbol | undefined {
  const candidate = pos.spotSymbol ?? asset?.spotSymbol;
  if (typeof candidate === 'string') {
    const upper = candidate.trim().toUpperCase();
    if (VALID_SPOT_SYMBOLS.has(upper)) return upper as SpotSymbol;
  }
  return undefined;
}

export function isAutoSpotEligible(
  pos: Pick<PortfolioPosition, 'inputMode' | 'quoteSource' | 'spotSymbol'>,
  asset?: Pick<CatalogAsset, 'spotSymbol'> | null
): boolean {
  if (pos.inputMode !== 'units') return false;
  if (pos.quoteSource === 'manual') return false;
  return Boolean(getEffectiveSpotSymbol(pos, asset));
}
