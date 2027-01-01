/**
 * Zentraler Cross-Platform-Export- & Share-Helfer (Desktop, iOS Safari/Chrome/PWA,
 * Android Chrome/Samsung Internet/PWA).
 *
 * - Korrekte MIME-Types (PDF, XLSX, CSV mit UTF-8-BOM, ICS, HTML, JSON)
 * - Dateinamen-Normalisierung ohne Umlaute/Sonderzeichen
 * - Sichere Blob-URL-Lebensdauer (>= 120 s nach Download / Modal-Schließen)
 * - Desktop: sofortiger <a download>-Klick
 * - Mobil: direkter Web-Share nur bei schnellen Dateien (< 900 ms, kein PDF) mit
 *   aktiver User-Gesture; sonst ruhiges „Datei ist bereit“-Modal mit frischem Tipp!
 */

export const PDF_MIME = 'application/pdf';
export const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const CSV_MIME = 'text/csv;charset=utf-8';
export const ICS_MIME = 'text/calendar;charset=utf-8';
export const HTML_MIME = 'text/html;charset=utf-8';
export const JSON_MIME = 'application/json';

export type ExportFileKind = 'pdf' | 'xlsx' | 'csv' | 'ics' | 'html' | 'json';

export interface ExportEnvironment {
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isStandalonePwa: boolean;
  isInAppBrowser: boolean;
}

export interface ExportReadyPayload {
  blob: Blob;
  blobUrl: string;
  file: File;
  filename: string;
  mimeType: string;
  kind: ExportFileKind;
  sizeBytes: number;
  pageCount?: number;
  titleLabel?: string;
  isInAppBrowser: boolean;
  isIOS: boolean;
  isAndroid: boolean;
}

export interface ExportBlobOptions {
  blob: Blob;
  filename: string;
  mimeType: string;
  kind: ExportFileKind;
  pageCount?: number;
  titleLabel?: string;
  elapsedMs?: number;
  preferReadyModalOnMobile?: boolean;
}

const REVOKE_DELAY_MS = 120_000;

export function detectExportEnvironment(): ExportEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      isStandalonePwa: false,
      isInAppBrowser: false,
    };
  }
  const ua = navigator.userAgent || '';
  const maxTouch = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid;
  const isStandalonePwa = Boolean(
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
      (navigator as Navigator & { standalone?: boolean }).standalone
  );
  const isInAppBrowser =
    /Instagram|FBAN|FBAV|TikTok|BytedanceWebview|LinkedInApp/i.test(ua);

  return { isIOS, isAndroid, isMobile, isStandalonePwa, isInAppBrowser };
}

/**
 * Normalisiert Dateinamen plattformsicher ohne Umlaute/Sonderzeichen.
 * Beispiel: "Yagibasan-Capital_Finanz-Dossier_Müller_2027-01-01.pdf"
 * -> "Yagibasan-Capital_Finanz-Dossier_Mueller_2027-01-01.pdf"
 */
export function normalizeExportFilename(rawFilename: string): string {
  const trimmed = (rawFilename || 'Yagibasan-Export').trim();
  const lastDot = trimmed.lastIndexOf('.');
  const hasExt = lastDot > 0 && lastDot < trimmed.length - 1;
  const rawStem = hasExt ? trimmed.slice(0, lastDot) : trimmed;
  const rawExt = hasExt
    ? trimmed
        .slice(lastDot)
        .toLowerCase()
        .replace(/[^.a-z0-9]/g, '')
    : '';

  const translit = (s: string) =>
    s
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae')
      .replace(/Ö/g, 'Oe')
      .replace(/Ü/g, 'Ue')
      .replace(/ß/g, 'ss');

  const noDiacritics = translit(rawStem)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const cleanStem =
    noDiacritics
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_.]+|[-_.]+$/g, '')
      .slice(0, 120) || 'Yagibasan-Export';

  return `${cleanStem}${rawExt}`;
}

export function createCsvBlob(csvContent: string): Blob {
  const withBom = csvContent.startsWith('\uFEFF')
    ? csvContent
    : `\uFEFF${csvContent}`;
  return new Blob([withBom], { type: CSV_MIME });
}

export function formatFileSizeDE(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024));
    return `${kb} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export function scheduleBlobRevoke(url: string, delayMs = REVOKE_DELAY_MS): void {
  if (typeof window === 'undefined' || !url) return;
  window.setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // bereits freigegeben
    }
  }, delayMs);
}

export function triggerDesktopAnchorDownload(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.position = 'fixed';
  link.style.left = '-9999px';
  link.style.top = '0';
  document.body.appendChild(link);
  link.click();
  window.requestAnimationFrame(() => {
    try {
      document.body.removeChild(link);
    } catch {
      // bereits entfernt
    }
  });
  scheduleBlobRevoke(url, REVOKE_DELAY_MS);
  return url;
}

export function inferMimeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return PDF_MIME;
  if (lower.endsWith('.xlsx')) return XLSX_MIME;
  if (lower.endsWith('.csv')) return CSV_MIME;
  if (lower.endsWith('.ics')) return ICS_MIME;
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return HTML_MIME;
  if (lower.endsWith('.json')) return JSON_MIME;
  return 'application/octet-stream';
}

export function inferKindFromFilename(filename: string): ExportFileKind {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.ics')) return 'ics';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  return 'json';
}

/* ---------- Reaktiver Store für das ExportReadyModal ---------- */

type Listener = (state: ExportReadyPayload | null) => void;

let currentReadyState: ExportReadyPayload | null = null;
const readyListeners = new Set<Listener>();

function emitReadyState() {
  readyListeners.forEach((fn) => {
    try {
      fn(currentReadyState);
    } catch (err) {
      console.error('[mobileExport] Listener-Fehler:', err);
    }
  });
}

export function getExportReadyState(): ExportReadyPayload | null {
  return currentReadyState;
}

export function subscribeExportReadyState(listener: Listener): () => void {
  readyListeners.add(listener);
  return () => {
    readyListeners.delete(listener);
  };
}

export function closeExportReadyModal(): void {
  if (!currentReadyState) return;
  const oldUrl = currentReadyState.blobUrl;
  currentReadyState = null;
  emitReadyState();
  // Blob-URL noch mindestens 120 s am Leben lassen, falls ein Tab sie gerade öffnet
  scheduleBlobRevoke(oldUrl, REVOKE_DELAY_MS);
}

export function openExportReadyModal(payload: ExportReadyPayload): void {
  if (currentReadyState && currentReadyState.blobUrl !== payload.blobUrl) {
    scheduleBlobRevoke(currentReadyState.blobUrl, REVOKE_DELAY_MS);
  }
  currentReadyState = payload;
  emitReadyState();
}

function buildShareFile(blob: Blob, filename: string, mimeType: string): File {
  const cleanMime = mimeType.split(';')[0].trim() || 'application/octet-stream';
  try {
    return new File([blob], filename, {
      type: cleanMime,
      lastModified: Date.now(),
    });
  } catch {
    // Fallback für extrem alte WebViews
    return blob as unknown as File;
  }
}

type ShareCapableNavigator = Navigator & {
  canShare?: (data?: { files?: File[]; title?: string; text?: string; url?: string }) => boolean;
};

export function canUseNativeFileShare(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as ShareCapableNavigator;
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') {
    return false;
  }
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareExportFileWithGesture(
  payload: ExportReadyPayload
): Promise<'shared' | 'aborted' | 'unsupported' | 'failed'> {
  if (!canUseNativeFileShare(payload.file)) {
    return 'unsupported';
  }
  try {
    await navigator.share({
      files: [payload.file],
      title: payload.filename,
    });
    return 'shared';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') return 'aborted';
    console.warn('[mobileExport] navigator.share fehlgeschlagen:', err);
    return 'failed';
  }
}

export async function exportBlobCrossPlatform(
  options: ExportBlobOptions
): Promise<{
  mode: 'desktop-download' | 'native-share' | 'ready-modal' | 'share-aborted';
  filename: string;
  sizeBytes: number;
  blobUrl?: string;
}> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      mode: 'desktop-download',
      filename: options.filename,
      sizeBytes: options.blob.size,
    };
  }

  const env = detectExportEnvironment();
  const safeFilename = normalizeExportFilename(options.filename);
  const mimeType = options.mimeType || inferMimeFromFilename(safeFilename);
  const typedBlob =
    options.blob.type === mimeType
      ? options.blob
      : options.blob.slice(0, options.blob.size, mimeType);

  // Desktop: direkter Sofort-Download mit 120s verzögertem revokeObjectURL
  if (!env.isMobile) {
    const blobUrl = triggerDesktopAnchorDownload(typedBlob, safeFilename);
    return {
      mode: 'desktop-download',
      filename: safeFilename,
      sizeBytes: typedBlob.size,
      blobUrl,
    };
  }

  // Mobil (iOS Safari/Chrome/PWA & Android Chrome/Samsung Internet/PWA)
  const file = buildShareFile(typedBlob, safeFilename, mimeType);
  const shouldTryImmediateShare =
    !options.preferReadyModalOnMobile &&
    options.kind !== 'pdf' &&
    (options.elapsedMs ?? 0) < 900 &&
    !env.isInAppBrowser &&
    canUseNativeFileShare(file);

  if (shouldTryImmediateShare) {
    try {
      await navigator.share({
        files: [file],
        title: safeFilename,
      });
      return {
        mode: 'native-share',
        filename: safeFilename,
        sizeBytes: typedBlob.size,
      };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        return {
          mode: 'share-aborted',
          filename: safeFilename,
          sizeBytes: typedBlob.size,
        };
      }
      // NotAllowedError / User-Gesture abgelaufen -> ruhig das „Datei ist bereit“-Modal öffnen!
      console.warn('[mobileExport] Direkter Share-Fallback auf Modal:', err);
    }
  }

  const blobUrl = URL.createObjectURL(typedBlob);
  openExportReadyModal({
    blob: typedBlob,
    blobUrl,
    file,
    filename: safeFilename,
    mimeType,
    kind: options.kind,
    sizeBytes: typedBlob.size,
    pageCount: options.pageCount,
    titleLabel: options.titleLabel,
    isInAppBrowser: env.isInAppBrowser,
    isIOS: env.isIOS,
    isAndroid: env.isAndroid,
  });

  return {
    mode: 'ready-modal',
    filename: safeFilename,
    sizeBytes: typedBlob.size,
    blobUrl,
  };
}

/**
 * Synchroner Helfer speziell für JSON-Backup (bewahrt den synchronen Rückgabewert
 * von downloadBackupJson in backupEngine.ts, fixt aber das zu frühe revokeObjectURL
 * und öffnet auf Mobilgeräten ebenfalls sicher das Ready-Modal).
 */
export function exportBlobSync(
  blob: Blob,
  filename: string,
  mimeType: string,
  kind: ExportFileKind,
  titleLabel?: string
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const env = detectExportEnvironment();
  const safeFilename = normalizeExportFilename(filename);
  const typedBlob =
    blob.type === mimeType ? blob : blob.slice(0, blob.size, mimeType);

  if (!env.isMobile) {
    triggerDesktopAnchorDownload(typedBlob, safeFilename);
    return;
  }

  const blobUrl = URL.createObjectURL(typedBlob);
  const file = buildShareFile(typedBlob, safeFilename, mimeType);
  openExportReadyModal({
    blob: typedBlob,
    blobUrl,
    file,
    filename: safeFilename,
    mimeType,
    kind,
    sizeBytes: typedBlob.size,
    titleLabel,
    isInAppBrowser: env.isInAppBrowser,
    isIOS: env.isIOS,
    isAndroid: env.isAndroid,
  });
}

export function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
    } else {
      window.setTimeout(resolve, 0);
    }
  });
}
