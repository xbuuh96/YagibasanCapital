import type { PortfolioPosition, WealthGroupTarget } from '../types';

const MINUS = '\u2212';
const NBSP = '\u00a0';

export const WEALTH_GROUP_LABELS: Record<WealthGroupTarget, string> = {
  etfs: 'ETFs',
  einzelaktien: 'Einzelaktien',
  krypto: 'Krypto',
  edelmetalle: 'Edelmetalle (Gold & Silber)',
  reserve: 'Reserve / Geldmarkt',
};

export function formatEuroDe(value: number, fractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(fractionDigits === 0 ? Math.round(Math.abs(safe)) : Math.abs(safe));
  const roundedCheck =
    fractionDigits === 0 ? Math.round(safe) : Math.round(safe * 100) / 100;
  const sign = roundedCheck < 0 ? MINUS : '';
  return `${sign}${absFormatted}${NBSP}€`;
}

export function formatSignedEuroDe(value: number, fractionDigits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded =
    fractionDigits === 0 ? Math.round(safe) : Math.round(safe * 100) / 100;
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Math.abs(rounded));
  if (rounded > 0) return `+${absFormatted}${NBSP}€`;
  if (rounded < 0) return `${MINUS}${absFormatted}${NBSP}€`;
  return `0${NBSP}€`;
}

export function formatPctDe(
  value: number,
  maxDecimals = 2,
  minDecimals = 2
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(safe * factor) / factor;
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(Math.abs(rounded));
  const sign = rounded < 0 ? MINUS : '';
  return `${sign}${absFormatted}${NBSP}%`;
}

export function formatSignedPctDe(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(safe * factor) / factor;
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(rounded));
  if (rounded > 0) return `+${absFormatted}${NBSP}%`;
  if (rounded < 0) return `${MINUS}${absFormatted}${NBSP}%`;
  return `0,0${NBSP}%`;
}

export function formatPriceWithCurrency(
  value: number | undefined,
  currency: 'EUR' | 'USD' | 'CHF' | 'GBP'
): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '–';
  const symbol =
    currency === 'USD'
      ? '$'
      : currency === 'CHF'
        ? 'CHF'
        : currency === 'GBP'
          ? '£'
          : '€';
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: value < 1 && value > 0 ? 4 : 2,
  }).format(value);
  return `${formatted}${NBSP}${symbol}`;
}

export function formatUnitsDe(units: number | undefined): string {
  if (typeof units !== 'number' || !Number.isFinite(units)) return '0';
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  }).format(units);
}

export function formatIsoDateDe(iso: string | null | undefined): string {
  if (!iso) return 'heute';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

/**
 * Parst deutsche und internationale Dezimalzahlen flexibel:
 * "68,92" -> 68.92, "68.92" -> 68.92, "1.250" -> 1250,
 * "1.250,50" -> 1250.5, "1.250.000" -> 1250000, "12.5" -> 12.5, "0.125" -> 0.125.
 */
export function parseFlexibleDecimal(raw: string): number | undefined {
  const cleaned = raw
    .trim()
    .replace(/[\s\u00a0]+/g, '')
    .replace(/(?:€|\$|£|%|CHF|EUR|USD|GBP)$/i, '');
  if (!cleaned) return undefined;
  const sign = cleaned.startsWith('-') || cleaned.startsWith(MINUS) ? -1 : 1;
  const unsigned = cleaned.replace(/^[-+\u2212]/, '');
  if (!unsigned) return undefined;

  let normalized = unsigned;
  const lastComma = unsigned.lastIndexOf(',');
  const lastDot = unsigned.lastIndexOf('.');

  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      // Deutsches Format: 1.250,50 / 1.250.000,75
      normalized = unsigned.replace(/\./g, '').replace(',', '.');
    } else {
      // Englisches Format: 1,250.50 / 1,250,000.75
      normalized = unsigned.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    if (/^\d{1,3}(,\d{3}){2,}$/.test(unsigned)) {
      normalized = unsigned.replace(/,/g, '');
    } else {
      normalized = unsigned.replace(',', '.');
    }
  } else if (lastDot >= 0) {
    // Mehrfache deutsche Tausendertrennzeichen: 1.250.000 -> 1250000
    if (/^\d{1,3}(\.\d{3}){2,}$/.test(unsigned)) {
      normalized = unsigned.replace(/\./g, '');
    } else if (/^[1-9]\d{0,2}\.\d{3}$/.test(unsigned)) {
      // Einzelner deutscher Tausenderpunkt ohne Komma: 1.250 -> 1250 (nicht 0.125 / 12.5!)
      normalized = unsigned.replace(/\./g, '');
    } else {
      normalized = unsigned;
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return undefined;
  return sign * parsed;
}

export function formatDecimalForInput(
  val: number | undefined,
  maxDecimals = 4
): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '';
  return new Intl.NumberFormat('de-DE', {
    useGrouping: false,
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(val);
}

export function formatThousandsIntInput(val: number | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '';
  return new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: 0,
  }).format(Math.round(val));
}

export function parseThousandsIntInput(raw: string): number | undefined {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const num = Number(digits);
  return Number.isFinite(num) ? num : undefined;
}

export const MONTH_SHORT_LABELS_DE: readonly string[] = [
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

export function formatMonthsListDe(months: readonly number[] | undefined): string {
  if (!months || months.length === 0) return '–';
  const sorted = Array.from(
    new Set(
      months
        .map((m) => Math.round(m))
        .filter((m) => m >= 1 && m <= 12)
    )
  ).sort((a, b) => a - b);
  if (sorted.length === 12) return 'Monatlich (Jan–Dez)';
  return sorted.map((m) => MONTH_SHORT_LABELS_DE[m - 1]).join(' · ');
}

export function getPositionDisplayTitle(
  pos: PortfolioPosition,
  catalogName?: string,
  catalogShortName?: string
): { title: string; fullName: string; ticker: string; isin?: string } {
  const title =
    catalogShortName ||
    pos.customName ||
    catalogName ||
    pos.customTicker ||
    'Eigene Position';
  const fullName = catalogName || pos.customName || title;
  const ticker = pos.customTicker || '';
  return {
    title,
    fullName,
    ticker,
    isin: pos.customIsin,
  };
}
