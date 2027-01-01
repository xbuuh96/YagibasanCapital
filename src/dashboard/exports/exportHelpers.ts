import { formatDateDE, getLocalTodayIso } from '../dateUtils';

export type PrintDocumentMode = 'dossier' | 'ips' | 'emergency' | 'crash';

/**
 * Erzeugt einen sauberen, dateisystemfreundlichen Namens-Slug ohne Sonderzeichen.
 * Beispiel: "Max Müller" -> "Max-Mueller", "" -> "Persoenlich".
 */
export function buildOwnerNameSlug(rawName?: string | null): string {
  const trimmed = (rawName ?? '').trim();
  if (!trimmed) return 'Persoenlich';

  const normalized = trimmed
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  return normalized || 'Persoenlich';
}

export function buildExportFileBaseName(
  docKind:
    | 'Finanz-Dossier'
    | 'Anlagestrategie-IPS'
    | 'Notfall-Ordner'
    | 'Crash-Notfallzettel'
    | 'Tilgungsplan'
    | 'Projektion'
    | 'Entnahme-Verlauf',
  ownerName?: string | null,
  isoDate?: string
): string {
  const slug = buildOwnerNameSlug(ownerName);
  const safeIso =
    isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : getLocalTodayIso();
  return `Yagibasan-Capital_${docKind}_${slug}_${safeIso}`;
}

let activePrintCleanup: (() => void) | null = null;

/**
 * Setzt vor window.print() exakt den eindeutigen PDF-Dateinamen als document.title
 * sowie data-print-mode auf document.body und stellt beides danach zuverlässig wieder her.
 */
export function printWithTitle(
  docTitle: string,
  mode: PrintDocumentMode
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (activePrintCleanup) {
    activePrintCleanup();
  }

  const originalTitle = document.title;
  document.title = docTitle;
  document.body.setAttribute('data-print-mode', mode);

  let cleaned = false;
  let fallbackTimer: number | null = null;
  let postCallTimer: number | null = null;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (postCallTimer !== null) {
      window.clearTimeout(postCallTimer);
      postCallTimer = null;
    }
    document.body.removeAttribute('data-print-mode');
    document.title = originalTitle;
    window.removeEventListener('afterprint', cleanup);
    if (activePrintCleanup === cleanup) {
      activePrintCleanup = null;
    }
  };

  activePrintCleanup = cleanup;
  window.addEventListener('afterprint', cleanup);
  fallbackTimer = window.setTimeout(cleanup, 60_000);

  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      try {
        window.print();
      } finally {
        postCallTimer = window.setTimeout(cleanup, 1500);
      }
    }, 40);
  });
}

/**
 * Formatiert Euro-Beträge mit echtem typografischem Minus und geschütztem Leerzeichen,
 * damit "€" niemals allein in der nächsten Zeile landet.
 */
export function fmtPrintEuro(value: number): string {
  if (!Number.isFinite(value)) return '0\u00a0€';
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `\u2212${absFormatted}\u00a0€` : `${absFormatted}\u00a0€`;
}

export function fmtPrintEuroPerMonth(value: number): string {
  return `${fmtPrintEuro(value)}/Mt.`;
}

export function fmtPrintSignedEuro(value: number): string {
  if (!Number.isFinite(value)) return '0\u00a0€';
  const rounded = Math.round(value);
  const absFormatted = new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  if (rounded > 0) return `+${absFormatted}\u00a0€`;
  if (rounded < 0) return `\u2212${absFormatted}\u00a0€`;
  return '0\u00a0€';
}

export function fmtPrintPct(
  value: number,
  maxDecimals = 2,
  minDecimals = 1
): string {
  if (!Number.isFinite(value)) return '0,0\u00a0%';
  const sign = value < 0 ? '\u2212' : '';
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  }).format(Math.abs(value));
  return `${sign}${absFormatted}\u00a0%`;
}

/**
 * Liest den Live-Krypto-Grenzwert ohne fragwürdigen Hartkodierungs-Fallback.
 */
export function sanitizeMaxCryptoPct(value?: number | null): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

export function fmtPrintDate(iso?: string | null): string {
  return formatDateDE(iso || getLocalTodayIso());
}

/**
 * Bereinigt Familien- & Güterstand für die Ausgabe:
 * - Ledig -> exakt "Ledig" (ohne doppelte Klammerung)
 * - Verheiratet -> "Verheiratet · Zugewinn" bzw. "Verheiratet · Gütertrennung"
 */
export function formatFamilyAndRegime(
  maritalLabel: string,
  gueterstandLabel?: string | null
): string {
  const m = (maritalLabel || '').trim();
  const g = (gueterstandLabel || '').trim();
  const isSingle =
    /^ledig/i.test(m) ||
    !g ||
    g.startsWith('–') ||
    g.startsWith('-') ||
    /ledig/i.test(g);
  if (isSingle) {
    return 'Ledig';
  }
  const shortRegime = /trenn/i.test(g) ? 'Gütertrennung' : 'Zugewinn';
  return `Verheiratet · ${shortRegime}`;
}

/**
 * Formatiert Bundesland + GrESt sauber einzeilig mit geschützten Leerzeichen:
 * z. B. "Nordrhein-Westfalen (6,5 % GrESt)" -> "Nordrhein-Westfalen · 6,5\u00a0%\u00a0GrESt"
 */
export function formatBundeslandClean(raw: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return 'Deutschland';
  const match = cleaned.match(/^(.+?)\s*\(\s*([\d,.\s]+%?)\s*GrESt\s*\)\s*$/i);
  if (match) {
    const stateName = match[1].trim();
    const rateClean = match[2].replace(/\s*%/g, '').trim();
    return `${stateName} · ${rateClean}\u00a0%\u00a0GrESt`;
  }
  return cleaned.replace(/\s+%\s+/g, '\u00a0%\u00a0');
}

import {
  exportBlobCrossPlatform,
  inferKindFromFilename,
  inferMimeFromFilename,
} from '../../utils/mobileExport';

export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const mimeType = blob.type || inferMimeFromFilename(filename);
  const kind = inferKindFromFilename(filename);
  void exportBlobCrossPlatform({
    blob,
    filename,
    mimeType,
    kind,
    elapsedMs: 0,
  });
}
