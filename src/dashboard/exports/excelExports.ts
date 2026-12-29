import type * as ExcelJSTypes from 'exceljs';
import type { AmortizationRow } from '../AmortizationScheduleCard';
import { getLocalTodayIso } from '../dateUtils';
import {
  renderEntnahmeChartPng,
  renderProjektionChartPng,
  renderTilgungsplanChartPng,
} from './excelCharts';
import {
  buildExportFileBaseName,
  triggerBlobDownload,
} from './exportHelpers';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Verbindliche Quiet-Luxury-Farben (ARGB) — 1:1 abgestimmt auf Strategischer Vermögensplan
 */
const ARGB = {
  bannerBg: 'FF120E0C',     // Tiefes Espresso
  headerBg: 'FF211A16',     // Dunkler Tabellenkopf
  subHeadBg: 'FF2E2520',    // Zartes Espresso-Subhead
  copper: 'FFE0937A',       // Gebürstetes Kupfer (auf Dunkel)
  copperLine: 'FFC97A60',   // Kupfer-Trennlinie
  copperDark: 'FFA85C43',   // Tiefes Kupfer (auf Hell)
  cream: 'FFF4EDE3',        // Warmes Elfenbein (Text auf Dunkel)
  parchment: 'FFF3ECE3',    // Pergament (Labels / Summen)
  ivorySoft: 'FFFAF6F0',    // Warmes Elfenbein (KPI-Karten / Zebra)
  inputBg: 'FFFFFDF8',      // Helles Creme (editierbare Eingabezelle!)
  inputBorder: 'FFC9A98D',  // Feiner Kupfer-Beige-Rahmen für Eingaben
  mutedCream: 'FFB8A99A',   // Gedämpfte Meta-Schrift im Banner
  paperWhite: 'FFFFFFFF',
  borderFine: 'FFD8CFC3',   // Feines Taupe
  borderRow: 'FFE4DCD0',    // Ultra-feine Zeilenlinie
  inkPrimary: 'FF120E0C',   // Tiefes Espresso
  inkMuted: 'FF6F655C',     // Warmes Sekundär-Taupe
  sage: 'FF3C6650',         // Gedämpftes Salbei (positiv)
  sageBg: 'FFEEF5F1',       // Zarter Salbei-Schleier (Ziel erreicht)
  terracotta: 'FF9C473F',   // Gedämpftes Terrakotta (negativ / Crash / Zins)
  crashBg: 'FFFBF2EF',      // Zarter Terrakotta-Schleier (Crash-Jahre)
  rateResetBg: 'FFF6ECE2',  // Zarter Kupfer-Schleier (Anschlussfinanzierung)
} as const;

// KEIN Standard-Excel-[Red]! Farbsteuerung über echte Zell-Textfarben (#9C473F / #3C6650 / #120E0C).
const NUM_FMT_EURO = '#,##0 "€";\u2212#,##0 "€";0 "€"';
const NUM_FMT_EURO_POS = '#,##0 "€"';
const NUM_FMT_EURO_AVG = '"Ø "#,##0 "€"';
const NUM_FMT_PCT_2 = '0.00%';
const NUM_FMT_PCT_1 = '0.0%';
const NUM_FMT_PCT_SIGNED_2 = '+0.00%;\u22120.00%;0.00%';
const NUM_FMT_INT = '0';
const NUM_FMT_YEAR = '0" J."';
const NUM_FMT_DATE = 'dd.mm.yyyy';

const FONT_NAME = 'Segoe UI';
const FONT_SERIF = 'Georgia';

/**
 * Zeitzonensicheres UTC-Mittagsdatum (fixt den CET-Drift 28.12. 23:00 -> garantiert 29.12.2026!).
 */
function parseIsoToUtcNoonDate(iso?: string): Date {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  }
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0));
}

function formatUtcDateDE(dateObj: Date): string {
  const dd = String(dateObj.getUTCDate()).padStart(2, '0');
  const mm = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = dateObj.getUTCFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function colLetter(col: number): string {
  let n = col;
  let out = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Excel-kompatible Annuitätenfunktion PMT (Monatliche Zahlung als positiver Betrag)
 */
function calcPmt(rate: number, nper: number, pv: number): number {
  if (nper <= 0) return 0;
  if (Math.abs(rate) < 1e-12) return pv / nper;
  return (pv * rate) / (1 - Math.pow(1 + rate, -nper));
}

/**
 * Excel-kompatible Endwertfunktion FV (positive Rückgabe der Restschuld bzw. des Kapitals)
 */
function calcFvLoan(rate: number, nper: number, pmtPayment: number, pvDebt: number): number {
  if (Math.abs(rate) < 1e-12) return pvDebt - pmtPayment * nper;
  const pow = Math.pow(1 + rate, nper);
  return pvDebt * pow - pmtPayment * ((pow - 1) / rate);
}

function calcFvInvest(rate: number, nper: number, monthlyContrib: number, pvStart: number): number {
  if (Math.abs(rate) < 1e-12) return pvStart + monthlyContrib * nper;
  const pow = Math.pow(1 + rate, nper);
  return pvStart * pow + monthlyContrib * ((pow - 1) / rate);
}

async function createWorkbookInstance(meta: {
  title: string;
  subject: string;
  dateObj: Date;
}): Promise<ExcelJSTypes.Workbook> {
  const mod = await import('exceljs');
  const WorkbookCtor =
    (mod as unknown as { Workbook?: typeof ExcelJSTypes.Workbook }).Workbook ??
    (mod as unknown as { default?: { Workbook?: typeof ExcelJSTypes.Workbook } })
      .default?.Workbook;
  if (!WorkbookCtor) {
    throw new Error('ExcelJS Workbook-Konstruktor konnte nicht geladen werden.');
  }
  const wb = new WorkbookCtor();
  wb.creator = 'Yagibasan Capital';
  wb.lastModifiedBy = 'Yagibasan Capital';
  wb.company = 'Yagibasan Capital';
  wb.title = meta.title;
  wb.subject = meta.subject;
  wb.description =
    'Unverbindliche Modellrechnung zur allgemeinen Finanzbildung — keine Anlage-, Rechts- oder Steuerberatung.';
  wb.created = meta.dateObj;
  wb.modified = meta.dateObj;
  // Blatt 1 ("Übersicht") ist beim Öffnen IMMER das aktive Blatt!
  wb.views = [
    {
      x: 0,
      y: 0,
      width: 10000,
      height: 20000,
      firstSheet: 0,
      activeTab: 0,
      visibility: 'visible',
    },
  ];
  return wb;
}

/**
 * Lädt die beiden echten High-Res-PNG-Dateien aus /public/ (8192×8192 px RGBA, UNVERÄNDERT,
 * null Canvas-Downsampling, null text-rendering!) für die verlustfreie Einbettung in ExcelJS.
 * Zuschnitt der transparenten Ränder erfolgt nicht-destruktiv über OOXML <a:srcRect>!
 */
const ICON_PUBLIC_PATH = '/Icon_Verlauf_HighRes.png';
const WORDMARK_PUBLIC_PATH = '/YAGIBASAN_CAPITAL_Verlauf_HighRes.png';

// Exakte nicht-destruktive <a:srcRect>-Zuschnittswerte (1/1000-% der 8192×8192 PNGs)
const ICON_SRC_RECT = { l: 23438, t: 8594, r: 23828, b: 8594 }; // opaker Bereich 4320×6784 px
// Reiner „YAGIBASAN CAPITAL“-Ausschnitt (OHNE unteren Untertitel ab y=5148; 681 px leerer Abstand!):
const WM_CROP_X = 468;
const WM_CROP_Y = 2751;
const WM_CROP_W = 7204;
const WM_CROP_H = 1755;
const WORDMARK_SRC_RECT = {
  l: Math.round((WM_CROP_X / 8192) * 100000),
  t: Math.round((WM_CROP_Y / 8192) * 100000),
  r: Math.round(((8192 - (WM_CROP_X + WM_CROP_W)) / 8192) * 100000),
  b: Math.round(((8192 - (WM_CROP_Y + WM_CROP_H)) / 8192) * 100000),
};

const workbookLogoMeta = new WeakMap<
  ExcelJSTypes.Workbook,
  { iconId: number; wordmarkId: number; wordmarkIsPreCropped: boolean }
>();

let cachedPublicPngBytesPromise: Promise<{
  iconBytes: Uint8Array;
  wordmarkBytes: Uint8Array;
  wordmarkIsPreCropped: boolean;
} | null> | null = null;

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunk))
    );
  }
  return btoa(binary);
}

/**
 * Schneidet im Browser die Untertitel-Zeile (y=5148..5396) in voller nativer Breite (7204×1755 px)
 * physisch aus einer In-Memory-Kopie von /public/YAGIBASAN_CAPITAL_Verlauf_HighRes.png heraus,
 * sodass public/ 100 % unverändert bleibt UND xl/media/image2.png 0 Untertitel-Pixel enthält!
 */
async function cropWordmarkWithoutTagline(rawWmBytes: Uint8Array): Promise<{
  bytes: Uint8Array;
  cropped: boolean;
}> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { bytes: rawWmBytes, cropped: false };
  }
  try {
    const blob = new Blob([rawWmBytes.buffer as ArrayBuffer], { type: 'image/png' });
    const blobUrl = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.decoding = 'async';
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('wm-load'));
        img.src = blobUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = WM_CROP_W;
      canvas.height = WM_CROP_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { bytes: rawWmBytes, cropped: false };
      ctx.clearRect(0, 0, WM_CROP_W, WM_CROP_H);
      ctx.drawImage(
        img,
        WM_CROP_X,
        WM_CROP_Y,
        WM_CROP_W,
        WM_CROP_H,
        0,
        0,
        WM_CROP_W,
        WM_CROP_H
      );
      const outBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob((b) => res(b), 'image/png')
      );
      if (!outBlob) return { bytes: rawWmBytes, cropped: false };
      return { bytes: new Uint8Array(await outBlob.arrayBuffer()), cropped: true };
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  } catch {
    return { bytes: rawWmBytes, cropped: false };
  }
}

async function loadRawPublicBrandPngs(): Promise<{
  iconBytes: Uint8Array;
  wordmarkBytes: Uint8Array;
  wordmarkIsPreCropped: boolean;
} | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  if (cachedPublicPngBytesPromise) return cachedPublicPngBytesPromise;

  cachedPublicPngBytesPromise = (async () => {
    try {
      const [iconRes, wmRes] = await Promise.all([
        fetch(ICON_PUBLIC_PATH),
        fetch(WORDMARK_PUBLIC_PATH),
      ]);
      if (!iconRes.ok || !wmRes.ok) return null;
      const [iconBuf, wmBuf] = await Promise.all([
        iconRes.arrayBuffer(),
        wmRes.arrayBuffer(),
      ]);
      const iconBytes = new Uint8Array(iconBuf);
      const wmCropped = await cropWordmarkWithoutTagline(new Uint8Array(wmBuf));
      return {
        iconBytes,
        wordmarkBytes: wmCropped.bytes,
        wordmarkIsPreCropped: wmCropped.cropped,
      };
    } catch {
      cachedPublicPngBytesPromise = null;
      return null;
    }
  })();

  return cachedPublicPngBytesPromise;
}

/**
 * Registriert beide High-Res-PNGs genau EINMAL pro Workbook (Deduplizierung!)
 */
export async function ensureWorkbookBrandImages(
  workbook: ExcelJSTypes.Workbook,
  overrideBytes?: {
    iconBytes: Uint8Array;
    wordmarkBytes: Uint8Array;
    wordmarkIsPreCropped?: boolean;
  }
): Promise<{ iconId: number; wordmarkId: number } | null> {
  const existing = workbookLogoMeta.get(workbook);
  if (existing) return existing;

  const raw = overrideBytes
    ? {
        iconBytes: overrideBytes.iconBytes,
        wordmarkBytes: overrideBytes.wordmarkBytes,
        wordmarkIsPreCropped: Boolean(overrideBytes.wordmarkIsPreCropped),
      }
    : await loadRawPublicBrandPngs();
  if (!raw) return null;

  const iconId = workbook.addImage({
    base64: uint8ToBase64(raw.iconBytes),
    extension: 'png',
  });
  const wordmarkId = workbook.addImage({
    base64: uint8ToBase64(raw.wordmarkBytes),
    extension: 'png',
  });
  const meta = {
    iconId,
    wordmarkId,
    wordmarkIsPreCropped: raw.wordmarkIsPreCropped,
  };
  workbookLogoMeta.set(workbook, meta);
  return meta;
}

/**
 * Entfernt ExcelJS-Standard-Calibri aus xl/styles.xml und xl/theme/theme1.xml
 * und ergänzt nicht-destruktive <a:srcRect>-Zuschnitte + picLocks noChangeAspect="1"
 * für die beiden nativen 8192×8192 Brand-PNGs in xl/media/.
 */
export async function finalizeWorkbookBuffer(
  workbook: ExcelJSTypes.Workbook
): Promise<Uint8Array> {
  const rawBuffer = await workbook.xlsx.writeBuffer();
  try {
    const jszipMod = await import('jszip');
    const JSZip =
      (jszipMod as unknown as { default?: typeof import('jszip') }).default ??
      jszipMod;
    const zip = await JSZip.loadAsync(rawBuffer as ArrayBuffer);

    const stylesFile = zip.file('xl/styles.xml');
    if (stylesFile) {
      const stylesXml = await stylesFile.async('string');
      zip.file(
        'xl/styles.xml',
        stylesXml.replace(/<name val="Calibri"\s*\/>/g, `<name val="${FONT_NAME}"/>`)
      );
    }

    const themeFile = zip.file('xl/theme/theme1.xml');
    if (themeFile) {
      const themeXml = await themeFile.async('string');
      zip.file(
        'xl/theme/theme1.xml',
        themeXml
          .replace(/typeface="Calibri"/g, `typeface="${FONT_NAME}"`)
          .replace(/typeface="Cambria"/g, `typeface="${FONT_SERIF}"`)
      );
    }

    // Bestimme die echten xl/media/imageN.png-Dateinamen der beiden deduplizierten Brand-PNGs
    const logoMeta = workbookLogoMeta.get(workbook);
    const mediaCropByTarget = new Map<string, typeof ICON_SRC_RECT | null>();
    if (logoMeta) {
      const iconTarget = `image${logoMeta.iconId + 1}.png`;
      const wmTarget = `image${logoMeta.wordmarkId + 1}.png`;
      mediaCropByTarget.set(iconTarget, ICON_SRC_RECT);
      // Wenn Wortmarke bereits physisch auf 7204×1755 px zugeschnitten ist -> kein doppeltes srcRect!
      mediaCropByTarget.set(
        wmTarget,
        logoMeta.wordmarkIsPreCropped ? null : WORDMARK_SRC_RECT
      );
    }

    if (mediaCropByTarget.size > 0) {
      const drawingPaths = Object.keys(zip.files).filter((p) =>
        /^xl\/drawings\/drawing\d+\.xml$/.test(p)
      );
      for (const dPath of drawingPaths) {
        const relsPath = dPath.replace(
          /xl\/drawings\/(drawing\d+\.xml)/,
          'xl/drawings/_rels/$1.rels'
        );
        const relsFile = zip.file(relsPath);
        const dFile = zip.file(dPath);
        if (!relsFile || !dFile) continue;

        const relsXml = await relsFile.async('string');
        const rIdToCrop = new Map<string, typeof ICON_SRC_RECT | null>();
        const relRegex = /<Relationship[^>]*Id="([^"]+)"[^>]*Target="[^"]*\/(image\d+\.png)"/g;
        let m: RegExpExecArray | null;
        while ((m = relRegex.exec(relsXml)) !== null) {
          if (mediaCropByTarget.has(m[2])) {
            rIdToCrop.set(m[1], mediaCropByTarget.get(m[2]) ?? null);
          }
        }
        if (rIdToCrop.size === 0) continue;

        let dXml = await dFile.async('string');
        dXml = dXml.replace(/<xdr:pic>([\s\S]*?)<\/xdr:pic>/g, (fullPic) => {
          const blipMatch = fullPic.match(/r:embed="([^"]+)"/);
          if (!blipMatch || !rIdToCrop.has(blipMatch[1])) return fullPic;
          const crop = rIdToCrop.get(blipMatch[1]) ?? null;

          let updated = fullPic;
          if (!updated.includes('noChangeAspect="1"')) {
            updated = updated.replace(
              /<xdr:cNvPicPr\s*\/>/,
              '<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>'
            );
            updated = updated.replace(
              /<xdr:cNvPicPr>([\s\S]*?)<\/xdr:cNvPicPr>/,
              (mPr, inner) =>
                inner.includes('picLocks')
                  ? mPr
                  : `<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/>${inner}</xdr:cNvPicPr>`
            );
          }
          if (crop) {
            const srcRectXml = `<a:srcRect l="${crop.l}" t="${crop.t}" r="${crop.r}" b="${crop.b}"/>`;
            if (/<a:srcRect[^/]*\/>/.test(updated)) {
              updated = updated.replace(/<a:srcRect[^/]*\/>/, srcRectXml);
            } else {
              updated = updated.replace(
                /(<a:blip[^>]*\/>|<a:blip[^>]*>[\s\S]*?<\/a:blip>)/,
                `$1${srcRectXml}`
              );
            }
          }
          return updated;
        });

        zip.file(dPath, dXml);
      }
    }

    return await zip.generateAsync({ type: 'uint8array' });
  } catch {
    return new Uint8Array(rawBuffer as ArrayBuffer);
  }
}

async function downloadWorkbook(
  workbook: ExcelJSTypes.Workbook,
  filename: string
): Promise<void> {
  const bytes = await finalizeWorkbookBuffer(workbook);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: XLSX_MIME });
  triggerBlobDownload(blob, filename);
}

/* ---------- Gemeinsame Private-Bank-UI-Bausteine (0-Scroll!) ---------- */

async function paintEspressoBanner(options: {
  workbook: ExcelJSTypes.Workbook;
  sheet: ExcelJSTypes.Worksheet;
  colCount: number;
  title: string;
  subtitle: string;
  rightMeta: string;
  row1H?: number;
  row2H?: number;
  skipLogo?: boolean;
}): Promise<void> {
  const {
    workbook,
    sheet,
    colCount,
    title,
    subtitle,
    rightMeta,
    row1H = 24,
    row2H = 20,
    skipLogo = false,
  } = options;

  const lastCol = colLetter(colCount);
  sheet.getRow(1).height = row1H;
  sheet.getRow(2).height = row2H;

  for (let r = 1; r <= 2; r += 1) {
    for (let c = 1; c <= colCount; c += 1) {
      const cell = sheet.getRow(r).getCell(c);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: ARGB.bannerBg },
      };
      if (r === 2) {
        cell.border = {
          bottom: { style: 'medium', color: { argb: ARGB.copperLine } },
        };
      }
    }
  }

  // Logo-Zelle links (volle Breite über 4 Spalten, nichts gequetscht!)
  sheet.mergeCells('A1:D2');
  const titleStartCol = 5;
  const rightStartCol = Math.max(titleStartCol + 2, colCount - 4);

  sheet.mergeCells(1, titleStartCol, 1, rightStartCol - 1);
  sheet.mergeCells(2, titleStartCol, 2, rightStartCol - 1);
  sheet.mergeCells(1, rightStartCol, 2, colCount);

  // Kupfer-Bodenlinie & nahtlose Espresso-Füllung NACH mergeCells setzen -> 100 % durchgehend von A bis letzte Spalte!
  for (let r = 1; r <= 2; r += 1) {
    for (let c = 1; c <= colCount; c += 1) {
      const cell = sheet.getRow(r).getCell(c);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: ARGB.bannerBg },
      };
      cell.border =
        r === 2
          ? { bottom: { style: 'medium', color: { argb: ARGB.copperLine } } }
          : {};
    }
  }

  if (!skipLogo) {
    const brandIds = await ensureWorkbookBrandImages(workbook);
    if (brandIds) {
      // Berechne exakte native Seitenverhältnisse:
      // Asset 1 = Kupfer-Icon (4320:6784), Asset 2 = reines YAGIBASAN CAPITAL (7204:1755, OHNE Tagline!)
      const iconH = Math.min(36, Math.round((row1H + row2H) * 0.78));
      const iconW = Math.round(iconH * (4320 / 6784));
      const wmH = Math.round(iconH * 0.68);
      const wmW = Math.round(wmH * (WM_CROP_W / WM_CROP_H));

      const bannerPxH = Math.round((row1H + row2H) * 1.3333);
      const iconTopPx = Math.max(2, Math.round((bannerPxH - iconH) / 2));
      const wmTopPx = Math.max(2, Math.round((bannerPxH - wmH) / 2));
      const row1Px = Math.round(row1H * 1.3333);
      const row2Px = Math.round(row2H * 1.3333);

      const toRowFrac = (px: number) =>
        px <= row1Px ? px / Math.max(1, row1Px) : 1 + (px - row1Px) / Math.max(1, row2Px);

      // Asset 1: High-Res Icon-PNG (links im Espresso-Banner)
      sheet.addImage(brandIds.iconId, {
        tl: { col: 0.12, row: toRowFrac(iconTopPx) } as unknown as ExcelJSTypes.Anchor,
        ext: { width: iconW, height: iconH },
        editAs: 'oneCell',
      });

      // Asset 2: High-Res Wortmarken-PNG direkt rechts neben dem Icon (0 Überlappung mit E1:E2!)
      const col1Px = Math.round((sheet.getColumn(1).width || 10) * 7.2);
      const col2Px = Math.round((sheet.getColumn(2).width || 10) * 7.2);
      const wmLeftPx = Math.round(0.12 * col1Px) + iconW + 9;
      const wmColFrac =
        wmLeftPx < col1Px
          ? wmLeftPx / Math.max(1, col1Px)
          : 1 + (wmLeftPx - col1Px) / Math.max(1, col2Px);

      sheet.addImage(brandIds.wordmarkId, {
        tl: { col: wmColFrac, row: toRowFrac(wmTopPx) } as unknown as ExcelJSTypes.Anchor,
        ext: { width: wmW, height: wmH },
        editAs: 'oneCell',
      });
    }
  } else {
    const logoFallback = sheet.getCell('A1');
    logoFallback.value = '';
  }

  const tCell = sheet.getCell(1, titleStartCol);
  tCell.value = title;
  tCell.font = { name: FONT_SERIF, size: 14, bold: true, color: { argb: ARGB.copper } };
  tCell.alignment = { vertical: 'bottom', horizontal: 'left' };

  const sCell = sheet.getCell(2, titleStartCol);
  sCell.value = subtitle;
  sCell.font = { name: FONT_NAME, size: 8.5, color: { argb: ARGB.mutedCream } };
  sCell.alignment = { vertical: 'top', horizontal: 'left' };

  const rCell = sheet.getCell(1, rightStartCol);
  rCell.value = rightMeta;
  rCell.font = { name: FONT_NAME, size: 8.5, color: { argb: ARGB.cream } };
  rCell.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };

  // Clean print header (secondary safety)
  sheet.headerFooter = {
    oddHeader: `&R&"${FONT_NAME},Regular"&7.5&K6F655CYagibasan Capital · ${title}`,
    oddFooter: `&L&"${FONT_NAME},Bold"&7.5&KA85C43Yagibasan Capital · Werte für Generationen&C&"${FONT_NAME},Regular"&7.5&K6F655Cyagibasan-capital.de · Allgemeine Finanzbildung&R&"${FONT_NAME},Regular"&7.5&K120E0CSeite &P von &N`,
  };
  void lastCol;
}

function paintKpiCard(
  sheet: ExcelJSTypes.Worksheet,
  startCol: number,
  endCol: number,
  label: string,
  value: ExcelJSTypes.CellValue,
  numFmt: string,
  subline: string,
  accentArgb: string = ARGB.copperLine,
  valueColorArgb: string = ARGB.inkPrimary
): void {
  sheet.mergeCells(4, startCol, 4, endCol);
  sheet.mergeCells(5, startCol, 5, endCol);
  sheet.mergeCells(6, startCol, 6, endCol);

  for (let r = 4; r <= 6; r += 1) {
    for (let c = startCol; c <= endCol; c += 1) {
      const cell = sheet.getRow(r).getCell(c);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: ARGB.ivorySoft },
      };
      cell.border = {
        top: r === 4 ? { style: 'medium', color: { argb: accentArgb } } : undefined,
        bottom: r === 6 ? { style: 'thin', color: { argb: ARGB.borderFine } } : undefined,
        left:
          c === startCol
            ? { style: startCol > 1 ? 'thick' : 'thin', color: { argb: startCol > 1 ? ARGB.paperWhite : ARGB.borderRow } }
            : undefined,
        right:
          c === endCol
            ? { style: 'thin', color: { argb: ARGB.borderRow } }
            : undefined,
      };
    }
  }

  const lCell = sheet.getRow(4).getCell(startCol);
  lCell.value = label.toUpperCase();
  lCell.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.inkMuted } };
  lCell.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };

  const vCell = sheet.getRow(5).getCell(startCol);
  vCell.value = value;
  vCell.numFmt = numFmt;
  vCell.font = { name: FONT_SERIF, size: 16.5, bold: true, color: { argb: valueColorArgb } };
  vCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const sCell = sheet.getRow(6).getCell(startCol);
  sCell.value = subline;
  sCell.font = { name: FONT_NAME, size: 7.5, color: { argb: ARGB.inkMuted } };
  sCell.alignment = { vertical: 'top', horizontal: 'left', indent: 1 };
}

function paintSheetFooter(
  sheet: ExcelJSTypes.Worksheet,
  rowNum: number,
  colCount: number,
  dateDE: string,
  pageLabel: string
): void {
  const row = sheet.getRow(rowNum);
  row.height = 18;
  const leftEnd = Math.min(4, colCount);
  const rightStart = Math.max(leftEnd + 2, colCount - 2);
  sheet.mergeCells(rowNum, 1, rowNum, leftEnd);
  sheet.mergeCells(rowNum, leftEnd + 1, rowNum, rightStart - 1);
  sheet.mergeCells(rowNum, rightStart, rowNum, colCount);

  for (let c = 1; c <= colCount; c += 1) {
    row.getCell(c).border = {
      top: { style: 'thin', color: { argb: ARGB.borderFine } },
    };
    row.getCell(c).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: ARGB.paperWhite },
    };
  }

  const l = row.getCell(1);
  l.value = 'Yagibasan Capital · Werte für Generationen';
  l.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.copperDark } };
  l.alignment = { vertical: 'middle', horizontal: 'left' };

  const m = row.getCell(leftEnd + 1);
  m.value = 'yagibasan-capital.de · Allgemeine Finanzbildung – keine Anlage-, Rechts- oder Steuerberatung';
  m.font = { name: FONT_NAME, size: 7.2, color: { argb: ARGB.inkMuted } };
  m.alignment = { vertical: 'middle', horizontal: 'center' };

  const r = row.getCell(rightStart);
  r.value = `${dateDE} · ${pageLabel}`;
  r.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.inkPrimary } };
  r.alignment = { vertical: 'middle', horizontal: 'right' };
}

function configureZeroScrollSheet(
  sheet: ExcelJSTypes.Worksheet,
  colCount: number,
  lastRow: number,
  zoomScale: number
): void {
  sheet.views = [{ showGridLines: false, zoomScale }];
  sheet.pageSetup = {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 1,
    horizontalCentered: true,
    verticalCentered: true,
    printArea: `A1:${colLetter(colCount)}${lastRow}`,
    margins: {
      left: 0.28,
      right: 0.28,
      top: 0.3,
      bottom: 0.32,
      header: 0.12,
      footer: 0.14,
    },
  };
}

function paintSplitHeaderPair(
  sheet: ExcelJSTypes.Worksheet,
  rowNum: number,
  startCol: number,
  headers: readonly { label: string; align: 'left' | 'center' | 'right' }[]
): void {
  headers.forEach((h, i) => {
    const cell = sheet.getRow(rowNum).getCell(startCol + i);
    cell.value = h.label;
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: ARGB.headerBg },
    };
    cell.font = { name: FONT_NAME, size: 8, bold: true, color: { argb: ARGB.cream } };
    cell.alignment = { vertical: 'middle', horizontal: h.align, wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: ARGB.copperLine } },
      bottom: { style: 'medium', color: { argb: ARGB.copperLine } },
    };
  });
}

function paintRightInputRow(
  sheet: ExcelJSTypes.Worksheet,
  rowNum: number,
  labelStart: number,
  labelEnd: number,
  valStart: number,
  valEnd: number,
  label: string,
  value: ExcelJSTypes.CellValue,
  numFmt: string,
  isEditable: boolean
): void {
  sheet.mergeCells(rowNum, labelStart, rowNum, labelEnd);
  sheet.mergeCells(rowNum, valStart, rowNum, valEnd);
  for (let c = labelStart; c <= labelEnd; c += 1) {
    const cell = sheet.getRow(rowNum).getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.parchment } };
    cell.border = { bottom: { style: 'hair', color: { argb: ARGB.borderFine } } };
  }
  const l = sheet.getRow(rowNum).getCell(labelStart);
  l.value = label;
  l.font = { name: FONT_NAME, size: 8.5, color: { argb: ARGB.inkMuted } };
  l.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  for (let c = valStart; c <= valEnd; c += 1) {
    const cell = sheet.getRow(rowNum).getCell(c);
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isEditable ? ARGB.inputBg : ARGB.ivorySoft },
    };
    cell.border = isEditable
      ? {
          top: { style: 'thin', color: { argb: ARGB.inputBorder } },
          bottom: { style: 'thin', color: { argb: ARGB.inputBorder } },
          left: c === valStart ? { style: 'thin', color: { argb: ARGB.inputBorder } } : undefined,
          right: c === valEnd ? { style: 'thin', color: { argb: ARGB.inputBorder } } : undefined,
        }
      : { bottom: { style: 'hair', color: { argb: ARGB.borderFine } } };
  }
  const v = sheet.getRow(rowNum).getCell(valStart);
  v.value = value;
  v.numFmt = numFmt;
  v.font = {
    name: FONT_NAME,
    size: 9,
    bold: true,
    color: { argb: isEditable ? ARGB.copperDark : ARGB.inkPrimary },
  };
  v.alignment = { vertical: 'middle', horizontal: 'right' };
}

/* ==========================================================================
   1. TILGUNGSPLAN (.xlsx) — 0-Scroll Private-Bank-Edition
   ========================================================================== */

export interface ExportTilgungsplanParams {
  ownerName?: string | null;
  dateIso?: string;
  rows: readonly AmortizationRow[];
  horizonYears: number;
  initialLoan: number;
  totalInterestPaidModel: number;
  fixedYears: number;
  loanType: 'fullPayoff' | 'constant';
  initialRepaymentPct?: number;
  followupRatePct?: number;
}

export async function buildTilgungsplanWorkbook(
  params: ExportTilgungsplanParams,
  options?: { skipLogo?: boolean }
): Promise<ExcelJSTypes.Workbook> {
  const {
    ownerName,
    dateIso = getLocalTodayIso(),
    rows,
    horizonYears,
    initialLoan,
    fixedYears,
    loanType,
  } = params;

  const dateObj = parseIsoToUtcNoonDate(dateIso);
  const dateDE = formatUtcDateDE(dateObj);
  const cleanOwner = (ownerName ?? '').trim() || 'Persönliche Modellrechnung';
  const docTitle = `Immobilien-Tilgungsplan (J1–J${horizonYears})`;

  const wb = await createWorkbookInstance({
    title: `Yagibasan Capital — ${docTitle}`,
    subject: docTitle,
    dateObj,
  });

  // Parameter sauber aus Modell ableiten (exakt zu den live Excel-Formeln!)
  const startRateDecimal = (rows[0]?.ratePct ?? 3.5) / 100;
  const resetRow = rows.find((r) => r.isRateReset);
  const followRateDecimal = resetRow ? resetRow.ratePct / 100 : startRateDecimal;
  const safeFixedYears = fixedYears > 0 ? fixedYears : horizonYears;
  const derivedInitRateAnnual = rows[0] ? (rows[0].monthlyRate * 12) / Math.max(1, initialLoan) : startRateDecimal + 0.02;
  const initRepayDecimal =
    typeof params.initialRepaymentPct === 'number' && params.initialRepaymentPct > 0
      ? params.initialRepaymentPct / 100
      : Math.max(0, derivedInitRateAnnual - startRateDecimal);

  // Live-Referenz-Simulation (100 % identisch zu unseren Excel FV/PMT-Formeln!)
  const simRows: {
    year: number;
    calYear: number;
    rate: number;
    monthlyRate: number;
    interest: number;
    principal: number;
    extra: number;
    endDebt: number;
    isReset: boolean;
  }[] = [];
  let prevDebt = initialLoan;
  let totalInterestSim = 0;
  let totalPrincipalSim = 0;
  let totalExtraSim = 0;

  for (let i = 0; i < horizonYears; i += 1) {
    const y = i + 1;
    const calYear = rows[i]?.calendarYear ?? dateObj.getUTCFullYear() + y;
    const extra = rows[i]?.extraYear ?? 0;
    const isReset = y === safeFixedYears + 1 && safeFixedYears < horizonYears;
    const rate = y <= safeFixedYears ? startRateDecimal : followRateDecimal;
    const remMonths = Math.max(1, (horizonYears - y + 1) * 12);

    const mRate =
      prevDebt <= 0
        ? 0
        : y <= safeFixedYears
          ? (initialLoan * (startRateDecimal + initRepayDecimal)) / 12
          : loanType === 'constant'
            ? (initialLoan * (startRateDecimal + initRepayDecimal)) / 12
            : calcPmt(followRateDecimal / 12, remMonths, prevDebt);

    const fvAfterYear = prevDebt <= 0 ? 0 : calcFvLoan(rate / 12, 12, mRate, prevDebt);
    const principal = prevDebt <= 0 ? 0 : Math.min(prevDebt, Math.max(0, prevDebt - Math.max(0, fvAfterYear)));
    const interest =
      prevDebt <= 0
        ? 0
        : fvAfterYear < -0.5
          ? Math.max(0, prevDebt * (rate / 2))
          : Math.max(0, mRate * 12 - principal);
    const endDebt = Math.max(0, prevDebt - principal - extra);

    totalInterestSim += interest;
    totalPrincipalSim += principal;
    totalExtraSim += extra;

    simRows.push({
      year: y,
      calYear,
      rate,
      monthlyRate: mRate,
      interest,
      principal,
      extra,
      endDebt,
      isReset,
    });
    prevDebt = endDebt;
  }

  // Sheets in verbindlicher Reihenfolge: 1. Übersicht (aktiv!), 2. Tilgungsplan
  const ov = wb.addWorksheet('Übersicht', {
    properties: { tabColor: { argb: ARGB.bannerBg }, defaultRowHeight: 19 },
  });
  const ds = wb.addWorksheet('Tilgungsplan', {
    properties: { tabColor: { argb: ARGB.copperLine }, defaultRowHeight: 16.5 },
  });

  // -------- BLATT 2: TILGUNGSPLAN (Nebeneinander-Split J1–J13 | J14–J25) --------
  const splitAt = Math.ceil(horizonYears / 2); // 13 für 25 J.
  const dsCols = 17; // A..H (8) | I (gutter) | J..Q (8)
  const dsWidths = [10.5, 6.5, 8.8, 11.2, 11.2, 11.2, 11.2, 12.2, 2.5, 10.5, 6.5, 8.8, 11.2, 11.2, 11.2, 11.2, 12.2];
  dsWidths.forEach((w, i) => {
    ds.getColumn(i + 1).width = w;
  });

  await paintEspressoBanner({
    workbook: wb,
    sheet: ds,
    colCount: dsCols,
    title: docTitle,
    subtitle: 'Alle Formeln aktiv · Spalte „Sondertilgung“ ist frei editierbar',
    rightMeta: `Mandant: ${cleanOwner}\nStand: ${dateDE}`,
    row1H: 22,
    row2H: 18,
    skipLogo: options?.skipLogo,
  });

  ds.getRow(3).height = 6;

  // Kompaktes 1-zeiliges Parameter-Band (live verknüpft mit Übersicht!)
  const pRow = ds.getRow(4);
  pRow.height = 19;
  const paramSpecs: { s: number; e: number; txt: ExcelJSTypes.CellValue; fmt?: string; bold?: boolean; bg?: string; color?: string }[] = [
    { s: 1, e: 2, txt: 'Darlehen:', color: ARGB.inkMuted, bg: ARGB.parchment },
    { s: 3, e: 3, txt: { formula: `'Übersicht'!L9`, result: initialLoan }, fmt: NUM_FMT_EURO_POS, bold: true, bg: ARGB.ivorySoft },
    { s: 4, e: 4, txt: 'Startzins:', color: ARGB.inkMuted, bg: ARGB.parchment },
    { s: 5, e: 5, txt: { formula: `'Übersicht'!L10`, result: startRateDecimal }, fmt: NUM_FMT_PCT_2, bold: true, bg: ARGB.ivorySoft },
    { s: 6, e: 6, txt: 'Anf.-Tilgung:', color: ARGB.inkMuted, bg: ARGB.parchment },
    { s: 7, e: 7, txt: { formula: `'Übersicht'!L11`, result: initRepayDecimal }, fmt: NUM_FMT_PCT_2, bold: true, bg: ARGB.ivorySoft },
    { s: 8, e: 8, txt: `Zinsb.: ${safeFixedYears} J.`, bold: true, bg: ARGB.ivorySoft },
    { s: 10, e: 11, txt: 'Anschlusszins:', color: ARGB.inkMuted, bg: ARGB.parchment },
    { s: 12, e: 12, txt: { formula: `'Übersicht'!L13`, result: followRateDecimal }, fmt: NUM_FMT_PCT_2, bold: true, bg: ARGB.ivorySoft, color: ARGB.copperDark },
    { s: 13, e: 14, txt: 'Erstelldatum:', color: ARGB.inkMuted, bg: ARGB.parchment },
    { s: 15, e: 15, txt: dateObj, fmt: NUM_FMT_DATE, bold: true, bg: ARGB.ivorySoft },
    { s: 16, e: 17, txt: loanType === 'constant' ? 'Konst. Rate' : `Volltilg. J${horizonYears}`, bold: true, bg: ARGB.ivorySoft },
  ];
  paramSpecs.forEach((ps) => {
    if (ps.e > ps.s) ds.mergeCells(4, ps.s, 4, ps.e);
    for (let c = ps.s; c <= ps.e; c += 1) {
      const cell = pRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ps.bg ?? ARGB.ivorySoft } };
      cell.border = {
        top: { style: 'thin', color: { argb: ARGB.borderFine } },
        bottom: { style: 'thin', color: { argb: ARGB.borderFine } },
      };
    }
    const v = pRow.getCell(ps.s);
    v.value = ps.txt;
    if (ps.fmt) v.numFmt = ps.fmt;
    v.font = { name: FONT_NAME, size: 8.5, bold: Boolean(ps.bold), color: { argb: ps.color ?? ARGB.inkPrimary } };
    v.alignment = { vertical: 'middle', horizontal: ps.fmt ? 'right' : 'left' };
  });

  ds.getRow(5).height = 7;

  const dsHdrs = [
    { label: 'Jahr', align: 'left' as const },
    { label: 'Kal.', align: 'center' as const },
    { label: 'Zins\np. a.', align: 'right' as const },
    { label: 'Rate /\nMt.', align: 'right' as const },
    { label: 'Zinsen /\nJahr', align: 'right' as const },
    { label: 'Tilgung /\nJahr', align: 'right' as const },
    { label: 'Sondertilg.\n(Eingabe)', align: 'right' as const },
    { label: 'Restschuld\nEnde J.', align: 'right' as const },
  ];
  ds.getRow(6).height = 26;
  paintSplitHeaderPair(ds, 6, 1, dsHdrs);
  paintSplitHeaderPair(ds, 6, 10, dsHdrs);

  const cellCoordsByYear: {
    r: number;
    rateCol: string;
    mRateCol: string;
    intCol: string;
    prinCol: string;
    extraCol: string;
    debtCol: string;
  }[] = [];

  for (let i = 0; i < splitAt; i += 1) {
    ds.getRow(7 + i).height = 16.5;
  }

  simRows.forEach((sr, idx) => {
    const isLeft = idx < splitAt;
    const rowIdx = isLeft ? 7 + idx : 7 + (idx - splitAt);
    const colStart = isLeft ? 1 : 10;

    const rateCol = colLetter(colStart + 2);
    const mRateCol = colLetter(colStart + 3);
    const intCol = colLetter(colStart + 4);
    const prinCol = colLetter(colStart + 5);
    const extraCol = colLetter(colStart + 6);
    const debtCol = colLetter(colStart + 7);
    cellCoordsByYear.push({ r: rowIdx, rateCol, mRateCol, intCol, prinCol, extraCol, debtCol });

    const prevRef =
      idx === 0
        ? `'Übersicht'!$L$9`
        : `${cellCoordsByYear[idx - 1].debtCol}${cellCoordsByYear[idx - 1].r}`;

    const remMonths = Math.max(1, (horizonYears - sr.year + 1) * 12);
    const row = ds.getRow(rowIdx);

    row.getCell(colStart).value = sr.isReset ? `J${sr.year} · Ans.` : `J${sr.year}`;
    row.getCell(colStart + 1).value = sr.calYear;

    // ECHTE dynamische Excel-Formeln (null Magic-Numbers!)
    row.getCell(colStart + 2).value = {
      formula: `IF(${sr.year}<='Übersicht'!$L$12,'Übersicht'!$L$10,'Übersicht'!$L$13)`,
      result: sr.rate,
    };
    const rateRef = `${rateCol}${rowIdx}`;
    const mRateRef = `${mRateCol}${rowIdx}`;
    const prinRef = `${prinCol}${rowIdx}`;
    const extraRef = `${extraCol}${rowIdx}`;

    const initAnnualFormula = `'Übersicht'!$L$9*('Übersicht'!$L$10+'Übersicht'!$L$11)/12`;
    row.getCell(colStart + 3).value = {
      formula:
        loanType === 'constant'
          ? `IF(${prevRef}<=0,0,${initAnnualFormula})`
          : `IF(${prevRef}<=0,0,IF(${sr.year}<='Übersicht'!$L$12,${initAnnualFormula},PMT(${rateRef}/12,${remMonths},-${prevRef})))`,
      result: sr.monthlyRate,
    };

    const fvExpr = `FV(${rateRef}/12,12,${mRateRef},-${prevRef})`;
    row.getCell(colStart + 5).value = {
      formula: `IF(${prevRef}<=0,0,MIN(${prevRef},MAX(0,${prevRef}-MAX(0,${fvExpr}))))`,
      result: sr.principal,
    };
    row.getCell(colStart + 4).value = {
      formula: `IF(${prevRef}<=0,0,MAX(0,IF(${fvExpr}<-0.5,${prevRef}*${rateRef}/2,${mRateRef}*12-${prinRef})))`,
      result: sr.interest,
    };
    row.getCell(colStart + 6).value = sr.extra; // EDITIERBARE Eingabezelle!
    row.getCell(colStart + 7).value = {
      formula: `MAX(0,${prevRef}-${prinRef}-${extraRef})`,
      result: sr.endDebt,
    };

    row.getCell(colStart + 1).numFmt = NUM_FMT_INT;
    row.getCell(colStart + 2).numFmt = NUM_FMT_PCT_2;
    for (let k = 3; k <= 7; k += 1) {
      row.getCell(colStart + k).numFmt = NUM_FMT_EURO;
    }

    const rowBg = sr.isReset
      ? ARGB.rateResetBg
      : (isLeft ? idx : idx - splitAt) % 2 === 1
        ? ARGB.ivorySoft
        : ARGB.paperWhite;

    for (let k = 0; k < 8; k += 1) {
      const cell = row.getCell(colStart + k);
      const isInput = k === 6;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isInput ? ARGB.inputBg : rowBg },
      };
      cell.border = isInput
        ? {
            top: { style: 'hair', color: { argb: ARGB.inputBorder } },
            bottom: { style: 'hair', color: { argb: ARGB.inputBorder } },
            left: { style: 'hair', color: { argb: ARGB.inputBorder } },
            right: { style: 'hair', color: { argb: ARGB.inputBorder } },
          }
        : { bottom: { style: 'hair', color: { argb: ARGB.borderRow } } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: k === 0 ? 'left' : k === 1 ? 'center' : 'right',
      };
      cell.font = {
        name: FONT_NAME,
        size: 8.5,
        bold: k === 0 || k === 7 || sr.isReset,
        color: {
          argb:
            k === 4
              ? ARGB.terracotta
              : k === 5
                ? ARGB.sage
                : isInput
                  ? ARGB.copperDark
                  : ARGB.inkPrimary,
        },
      };
    }
  });

  // Summenzeile direkt rechts unter J25 (Zeile 19 bei 25 Jahren!)
  const rightCount = horizonYears - splitAt;
  const sumRowNum = 7 + rightCount;
  const leftLastRow = 7 + splitAt - 1;
  const rightLastRow = sumRowNum - 1;
  const sumRow = ds.getRow(sumRowNum);
  sumRow.height = 18;

  sumRow.getCell(10).value = `Summe J1–J${horizonYears}`;
  ds.mergeCells(sumRowNum, 10, sumRowNum, 13);
  sumRow.getCell(14).value = {
    formula: `SUM(E7:E${leftLastRow})+SUM(N7:N${rightLastRow})`,
    result: totalInterestSim,
  };
  sumRow.getCell(15).value = {
    formula: `SUM(F7:F${leftLastRow})+SUM(O7:O${rightLastRow})`,
    result: totalPrincipalSim,
  };
  sumRow.getCell(16).value = {
    formula: `SUM(G7:G${leftLastRow})+SUM(P7:P${rightLastRow})`,
    result: totalExtraSim,
  };
  sumRow.getCell(17).value = {
    formula: `Q${rightLastRow}`,
    result: simRows[simRows.length - 1]?.endDebt ?? 0,
  };
  for (let c = 14; c <= 17; c += 1) sumRow.getCell(c).numFmt = NUM_FMT_EURO;
  for (let c = 10; c <= 17; c += 1) {
    const cell = sumRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.parchment } };
    cell.border = {
      top: { style: 'thin', color: { argb: ARGB.copperLine } },
      bottom: { style: 'double', color: { argb: ARGB.inkPrimary } },
    };
    cell.font = {
      name: FONT_NAME,
      size: 8.5,
      bold: true,
      color: { argb: c === 14 ? ARGB.terracotta : c === 15 ? ARGB.sage : ARGB.inkPrimary },
    };
    cell.alignment = { vertical: 'middle', horizontal: c === 10 ? 'left' : 'right' };
  }

  ds.getRow(leftLastRow + 1).height = 8;
  const dsNoteRow = leftLastRow + 2;
  ds.mergeCells(dsNoteRow, 1, dsNoteRow, dsCols);
  ds.getRow(dsNoteRow).height = 15;
  const dsNote = ds.getRow(dsNoteRow).getCell(1);
  dsNote.value = `Hinweis: Monatsgenaue Annuitätenformeln (FV / PMT). Sondertilgungen in Spalte G/P (hellcreme) aktualisieren Zinsen, Anschlussrate ab J${safeFixedYears + 1} und Endschuld live.`;
  dsNote.font = { name: FONT_NAME, size: 7.5, italic: true, color: { argb: ARGB.inkMuted } };
  dsNote.alignment = { vertical: 'middle', horizontal: 'left' };

  const dsFooterRow = dsNoteRow + 1;
  paintSheetFooter(ds, dsFooterRow, dsCols, dateDE, 'Blatt 2 von 2');
  configureZeroScrollSheet(ds, dsCols, dsFooterRow, 92);

  // -------- BLATT 1: ÜBERSICHT (AKTIV, 0 SCROLLEN!) --------
  const ovCols = 14;
  const ovWidths = [12, 12, 12, 2.2, 12, 12, 12, 2.2, 12, 14, 10, 14, 12, 12];
  ovWidths.forEach((w, i) => {
    ov.getColumn(i + 1).width = w;
  });

  await paintEspressoBanner({
    workbook: wb,
    sheet: ov,
    colCount: ovCols,
    title: docTitle,
    subtitle: 'Executive-Übersicht · Alle Kennzahlen & Annahmen live verknüpft',
    rightMeta: `Mandant: ${cleanOwner}\nStand: ${dateDE} · ${loanType === 'constant' ? 'Konst. Rate' : `Volltilgung J${horizonYears}`}`,
    skipLogo: options?.skipLogo,
  });

  ov.getRow(3).height = 8;
  ov.getRow(4).height = 15;
  ov.getRow(5).height = 26;
  ov.getRow(6).height = 16;

  const fixedIdx = Math.min(simRows.length - 1, Math.max(0, safeFixedYears - 1));
  const fixedCoord = cellCoordsByYear[fixedIdx];

  paintKpiCard(
    ov, 1, 3, 'Darlehensbetrag',
    { formula: `'Übersicht'!L9`, result: initialLoan }, NUM_FMT_EURO_POS,
    `Laufzeit ${horizonYears} Jahre`, ARGB.inkPrimary
  );
  paintKpiCard(
    ov, 4, 7, 'Summe Zinsen',
    { formula: `'Tilgungsplan'!N${sumRowNum}`, result: totalInterestSim }, NUM_FMT_EURO_POS,
    'Gesamte Zinsbelastung', ARGB.terracotta, ARGB.terracotta
  );
  paintKpiCard(
    ov, 8, 11, 'Gesamtkosten',
    { formula: `'Übersicht'!L9+'Tilgungsplan'!N${sumRowNum}`, result: initialLoan + totalInterestSim }, NUM_FMT_EURO_POS,
    'Darlehen + Zinsen', ARGB.copperLine, ARGB.copperDark
  );
  paintKpiCard(
    ov, 12, 14, `Rest Ende J${safeFixedYears}`,
    { formula: `'Tilgungsplan'!${fixedCoord.debtCol}${fixedCoord.r}`, result: simRows[fixedIdx]?.endDebt ?? 0 }, NUM_FMT_EURO_POS,
    'Nach Zinsbindung', ARGB.sage
  );

  ov.getRow(7).height = 9;
  for (let r = 8; r <= 19; r += 1) ov.getRow(r).height = 19.5;

  // Links (A8:H19): Gestochen scharfes 2400×1200 Chart-PNG mit druckbarem 3.5 %-Wasserzeichen!
  if (!options?.skipLogo) {
    const chartPng = await renderTilgungsplanChartPng({
      initialLoan,
      fixedYears: safeFixedYears,
      rows: simRows.map((sr) => ({
        year: sr.year,
        interestYear: sr.interest,
        principalYear: sr.principal,
        extraYear: sr.extra,
        endDebt: sr.endDebt,
      })),
    });
    if (chartPng) {
      const cId = wb.addImage({
        base64: chartPng.replace(/^data:image\/png;base64,/, ''),
        extension: 'png',
      });
      ov.addImage(cId, 'A8:H19');
    }
  } else {
    ov.mergeCells('A8:H19');
    const ph = ov.getCell('A8');
    ph.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.ivorySoft } };
    ph.value = 'Chart: Restschuld & Jahresleistung (2400×1200 px, 300 DPI)';
    ph.alignment = { vertical: 'middle', horizontal: 'center' };
  }

  // Rechts (J8:N19): Editierbare Annahmen + Live-Meilensteine
  ov.mergeCells('J8:N8');
  const ah = ov.getCell('J8');
  ah.value = 'ANNAHMEN (HELLCREME = EDITIERBAR)';
  ah.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.headerBg } };
  ah.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.cream } };
  ah.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ah.border = { bottom: { style: 'medium', color: { argb: ARGB.copperLine } } };

  paintRightInputRow(ov, 9, 10, 11, 12, 14, 'Darlehen (€)', initialLoan, NUM_FMT_EURO_POS, true);
  paintRightInputRow(ov, 10, 10, 11, 12, 14, 'Startzins p. a.', startRateDecimal, NUM_FMT_PCT_2, true);
  paintRightInputRow(ov, 11, 10, 11, 12, 14, 'Anfangstilgung p. a.', initRepayDecimal, NUM_FMT_PCT_2, true);
  paintRightInputRow(ov, 12, 10, 11, 12, 14, 'Zinsbindung (Jahre)', safeFixedYears, NUM_FMT_YEAR, true);
  paintRightInputRow(ov, 13, 10, 11, 12, 14, 'Anschlusszins p. a.', followRateDecimal, NUM_FMT_PCT_2, true);

  ov.getRow(14).height = 10;

  // Meilensteine (J15:N19)
  const mHdr = [
    { c: 10, txt: 'Jahr', al: 'left' as const },
    { c: 11, txt: 'Rate/Mt.', al: 'right' as const },
    { c: 12, txt: 'Zinsen/J.', al: 'right' as const },
    { c: 13, txt: 'Tilgung', al: 'right' as const },
    { c: 14, txt: 'Restschuld', al: 'right' as const },
  ];
  mHdr.forEach((h) => {
    const cell = ov.getRow(15).getCell(h.c);
    cell.value = h.txt;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.subHeadBg } };
    cell.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.cream } };
    cell.alignment = { vertical: 'middle', horizontal: h.al };
    cell.border = { bottom: { style: 'thin', color: { argb: ARGB.copperLine } } };
  });

  const mileYears = Array.from(
    new Set([1, safeFixedYears, Math.min(horizonYears, safeFixedYears + 1), horizonYears])
  ).sort((a, b) => a - b).slice(0, 4);

  mileYears.forEach((yr, mi) => {
    const rNum = 16 + mi;
    const cInfo = cellCoordsByYear[yr - 1];
    const sItem = simRows[yr - 1];
    const bg = sItem.isReset ? ARGB.rateResetBg : mi % 2 === 1 ? ARGB.ivorySoft : ARGB.paperWhite;

    const specs: { c: number; val: ExcelJSTypes.CellValue; fmt?: string; color?: string; bold?: boolean }[] = [
      { c: 10, val: sItem.isReset ? `J${yr} · Ans.` : `J${yr}`, bold: true },
      { c: 11, val: { formula: `'Tilgungsplan'!${cInfo.mRateCol}${cInfo.r}`, result: sItem.monthlyRate }, fmt: NUM_FMT_EURO },
      { c: 12, val: { formula: `'Tilgungsplan'!${cInfo.intCol}${cInfo.r}`, result: sItem.interest }, fmt: NUM_FMT_EURO, color: ARGB.terracotta },
      { c: 13, val: { formula: `'Tilgungsplan'!${cInfo.prinCol}${cInfo.r}`, result: sItem.principal }, fmt: NUM_FMT_EURO, color: ARGB.sage },
      { c: 14, val: { formula: `'Tilgungsplan'!${cInfo.debtCol}${cInfo.r}`, result: sItem.endDebt }, fmt: NUM_FMT_EURO, bold: true },
    ];
    specs.forEach((sp) => {
      const cell = ov.getRow(rNum).getCell(sp.c);
      cell.value = sp.val;
      if (sp.fmt) cell.numFmt = sp.fmt;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = { bottom: { style: 'hair', color: { argb: ARGB.borderRow } } };
      cell.font = { name: FONT_NAME, size: 8.5, bold: Boolean(sp.bold), color: { argb: sp.color ?? ARGB.inkPrimary } };
      cell.alignment = { vertical: 'middle', horizontal: sp.c === 10 ? 'left' : 'right' };
    });
  });

  ov.getRow(20).height = 7;
  ov.mergeCells('A21:N21');
  ov.getRow(21).height = 17;
  const ovMethod = ov.getCell('A21');
  ovMethod.value = `Methodik: Monatsgenaue Annuitätenrechnung (FV / PMT). Ändern Sie Darlehen, Zinsen, Zinsbindung oder Sondertilgungen (Blatt „Tilgungsplan“) — alle Werte & KPIs berechnen sich live neu.`;
  ovMethod.font = { name: FONT_NAME, size: 7.5, italic: true, color: { argb: ARGB.inkMuted } };
  ovMethod.alignment = { vertical: 'middle', horizontal: 'left' };

  paintSheetFooter(ov, 22, ovCols, dateDE, 'Blatt 1 von 2');
  configureZeroScrollSheet(ov, ovCols, 22, 95);

  return wb;
}

export async function exportTilgungsplanXlsx(
  params: ExportTilgungsplanParams
): Promise<string> {
  const dateIso = params.dateIso ?? getLocalTodayIso();
  const wb = await buildTilgungsplanWorkbook({ ...params, dateIso });
  const filename = `${buildExportFileBaseName('Tilgungsplan', params.ownerName, dateIso)}.xlsx`;
  await downloadWorkbook(wb, filename);
  return filename;
}

/* ==========================================================================
   2. PROJEKTION (.xlsx) — 0-Scroll Private-Bank-Edition
   ========================================================================== */

export interface ProjektionXlsxRow {
  year: number;
  calendarYear: number;
  age: number;
  monthlySaveEuro: number;
  annualContributionEuro: number;
  cumulativeContribEuro: number;
  lowEuro: number;
  planEuro: number;
  highEuro: number;
  investedSharePct: number;
}

export interface ExportProjektionParams {
  ownerName?: string | null;
  dateIso?: string;
  horizonYears: number;
  startCapitalEuro: number;
  targetCapitalEuro: number;
  baseReturnPct: number;
  inflationPct: number;
  isRealView: boolean;
  growthModelLabel: string;
  rows: readonly ProjektionXlsxRow[];
}

export async function buildProjektionWorkbook(
  params: ExportProjektionParams,
  options?: { skipLogo?: boolean }
): Promise<ExcelJSTypes.Workbook> {
  const {
    ownerName,
    dateIso = getLocalTodayIso(),
    horizonYears,
    startCapitalEuro,
    targetCapitalEuro,
    baseReturnPct,
    inflationPct,
    isRealView,
    growthModelLabel,
    rows,
  } = params;

  const dateObj = parseIsoToUtcNoonDate(dateIso);
  const dateDE = formatUtcDateDE(dateObj);
  const cleanOwner = (ownerName ?? '').trim() || 'Persönliche Modellrechnung';
  const docTitle = `Vermögens-Projektion (J1–J${horizonYears})`;
  const exactBaseDec = baseReturnPct / 100; // exakt ungerundet (z. B. 0.05575!)
  const inflationLabel = isRealView
    ? `Kaufkraft (${inflationPct.toFixed(1).replace('.', ',')} % Infl.)`
    : 'Nominal (vor Steuern)';

  const wb = await createWorkbookInstance({
    title: `Yagibasan Capital — ${docTitle}`,
    subject: docTitle,
    dateObj,
  });

  // Exakte Live-Simulation (100 % identisch zu Excel FV()-Formeln!)
  const simRows: {
    year: number;
    age: number;
    mSave: number;
    cumContrib: number;
    low: number;
    plan: number;
    high: number;
    gain: number;
  }[] = [];
  let prevCum = startCapitalEuro;
  let prevLow = startCapitalEuro;
  let prevMid = startCapitalEuro;
  let prevHigh = startCapitalEuro;

  const mLow = Math.pow(1 + (exactBaseDec - 0.02), 1 / 12) - 1;
  const mMid = Math.pow(1 + exactBaseDec, 1 / 12) - 1;
  const mHigh = Math.pow(1 + (exactBaseDec + 0.02), 1 / 12) - 1;

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const mSave = r.monthlySaveEuro;
    const cum = prevCum + mSave * 12;
    const low = calcFvInvest(mLow, 12, mSave, prevLow);
    const plan = calcFvInvest(mMid, 12, mSave, prevMid);
    const high = calcFvInvest(mHigh, 12, mSave, prevHigh);
    simRows.push({ year: r.year, age: r.age, mSave, cumContrib: cum, low, plan, high, gain: plan - cum });
    prevCum = cum;
    prevLow = low;
    prevMid = plan;
    prevHigh = high;
  }

  const last = simRows[simRows.length - 1];

  const ov = wb.addWorksheet('Übersicht', {
    properties: { tabColor: { argb: ARGB.bannerBg }, defaultRowHeight: 19 },
  });
  const ds = wb.addWorksheet('Projektion', {
    properties: { tabColor: { argb: ARGB.copperLine }, defaultRowHeight: 16.5 },
  });

  // -------- BLATT 2: PROJEKTION (Nebeneinander-Split J1–J13 | J14–J26) --------
  const splitAt = Math.ceil(simRows.length / 2); // 13 bei 26 J.
  const dsCols = 17; // A..H (8) | I (gutter) | J..Q (8)
  const dsWidths = [7.5, 5.8, 10.6, 11.4, 11.6, 11.6, 11.6, 11.4, 2.5, 7.5, 5.8, 10.6, 11.4, 11.6, 11.6, 11.6, 11.4];
  dsWidths.forEach((w, i) => {
    ds.getColumn(i + 1).width = w;
  });

  await paintEspressoBanner({
    workbook: wb,
    sheet: ds,
    colCount: dsCols,
    title: docTitle,
    subtitle: 'Alle 3 Szenarien live per FV() · Spalte „Sparrate“ ist frei editierbar',
    rightMeta: `Mandant: ${cleanOwner}\nStand: ${dateDE}`,
    row1H: 22,
    row2H: 18,
    skipLogo: options?.skipLogo,
  });

  ds.getRow(3).height = 6;

  // 1-zeiliges Parameter-Band
  const pRow = ds.getRow(4);
  pRow.height = 19;
  const pSpecs: { s: number; e: number; txt: ExcelJSTypes.CellValue; fmt?: string; bold?: boolean; bg: string; color?: string }[] = [
    { s: 1, e: 2, txt: 'Startkapital:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 3, e: 3, txt: { formula: `'Übersicht'!L9`, result: startCapitalEuro }, fmt: NUM_FMT_EURO_POS, bold: true, bg: ARGB.ivorySoft },
    { s: 4, e: 4, txt: 'Zielkapital:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 5, e: 5, txt: { formula: `'Übersicht'!L10`, result: targetCapitalEuro }, fmt: NUM_FMT_EURO_POS, bold: true, bg: ARGB.ivorySoft, color: ARGB.sage },
    { s: 6, e: 6, txt: 'Basis-Rend.:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 7, e: 7, txt: { formula: `'Übersicht'!L11`, result: exactBaseDec }, fmt: NUM_FMT_PCT_2, bold: true, bg: ARGB.ivorySoft, color: ARGB.copperDark },
    { s: 8, e: 8, txt: `${horizonYears} J.`, bold: true, bg: ARGB.ivorySoft },
    { s: 10, e: 11, txt: 'Darstellung:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 12, e: 13, txt: inflationLabel, bold: true, bg: ARGB.ivorySoft },
    { s: 14, e: 14, txt: 'Modell:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 15, e: 17, txt: growthModelLabel, bold: true, bg: ARGB.ivorySoft },
  ];
  pSpecs.forEach((ps) => {
    if (ps.e > ps.s) ds.mergeCells(4, ps.s, 4, ps.e);
    for (let c = ps.s; c <= ps.e; c += 1) {
      const cell = pRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ps.bg } };
      cell.border = {
        top: { style: 'thin', color: { argb: ARGB.borderFine } },
        bottom: { style: 'thin', color: { argb: ARGB.borderFine } },
      };
    }
    const v = pRow.getCell(ps.s);
    v.value = ps.txt;
    if (ps.fmt) v.numFmt = ps.fmt;
    v.font = { name: FONT_NAME, size: 8.5, bold: Boolean(ps.bold), color: { argb: ps.color ?? ARGB.inkPrimary } };
    v.alignment = { vertical: 'middle', horizontal: ps.fmt ? 'right' : 'left' };
  });

  ds.getRow(5).height = 7;

  const dsHdrs = [
    { label: 'Jahr', align: 'left' as const },
    { label: 'Alter', align: 'center' as const },
    { label: 'Sparrate\n/ Mt.', align: 'right' as const },
    { label: 'Eingezahlt\nkum.', align: 'right' as const },
    { label: 'Vorsichtig\n(\u22122\u00a0%-Pkt.)', align: 'right' as const },
    { label: 'Basis-\nPlan', align: 'right' as const },
    { label: 'Optimist.\n(+2\u00a0%-Pkt.)', align: 'right' as const },
    { label: 'Zuwachs\n(Basis)', align: 'right' as const },
  ];
  ds.getRow(6).height = 26;
  paintSplitHeaderPair(ds, 6, 1, dsHdrs);
  paintSplitHeaderPair(ds, 6, 10, dsHdrs);

  const projCoords: {
    r: number;
    saveRef: string;
    cumRef: string;
    lowRef: string;
    midRef: string;
    highRef: string;
    gainRef: string;
  }[] = [];

  for (let i = 0; i < splitAt; i += 1) {
    ds.getRow(7 + i).height = 16.5;
  }

  simRows.forEach((sr, idx) => {
    const isLeft = idx < splitAt;
    const rowIdx = isLeft ? 7 + idx : 7 + (idx - splitAt);
    const colStart = isLeft ? 1 : 10;

    const saveRef = `${colLetter(colStart + 2)}${rowIdx}`;
    const cumRef = `${colLetter(colStart + 3)}${rowIdx}`;
    const lowRef = `${colLetter(colStart + 4)}${rowIdx}`;
    const midRef = `${colLetter(colStart + 5)}${rowIdx}`;
    const highRef = `${colLetter(colStart + 6)}${rowIdx}`;
    const gainRef = `${colLetter(colStart + 7)}${rowIdx}`;
    projCoords.push({ r: rowIdx, saveRef, cumRef, lowRef, midRef, highRef, gainRef });

    const prevCumRef = idx === 0 ? `'Übersicht'!$L$9` : projCoords[idx - 1].cumRef;
    const prevLowRef = idx === 0 ? `'Übersicht'!$L$9` : projCoords[idx - 1].lowRef;
    const prevMidRef = idx === 0 ? `'Übersicht'!$L$9` : projCoords[idx - 1].midRef;
    const prevHighRef = idx === 0 ? `'Übersicht'!$L$9` : projCoords[idx - 1].highRef;

    const row = ds.getRow(rowIdx);
    row.getCell(colStart).value = `J${sr.year}`;
    row.getCell(colStart + 1).value = Math.round(sr.age);
    row.getCell(colStart + 2).value = sr.mSave; // EDITIERBAR!
    row.getCell(colStart + 3).value = {
      formula: `${prevCumRef}+${saveRef}*12`,
      result: sr.cumContrib,
    };
    row.getCell(colStart + 4).value = {
      formula: `FV((1+'Übersicht'!$L$11-0.02)^(1/12)-1,12,-${saveRef},-${prevLowRef})`,
      result: sr.low,
    };
    row.getCell(colStart + 5).value = {
      formula: `FV((1+'Übersicht'!$L$11)^(1/12)-1,12,-${saveRef},-${prevMidRef})`,
      result: sr.plan,
    };
    row.getCell(colStart + 6).value = {
      formula: `FV((1+'Übersicht'!$L$11+0.02)^(1/12)-1,12,-${saveRef},-${prevHighRef})`,
      result: sr.high,
    };
    row.getCell(colStart + 7).value = {
      formula: `${midRef}-${cumRef}`,
      result: sr.gain,
    };

    row.getCell(colStart + 1).numFmt = NUM_FMT_INT;
    for (let k = 2; k <= 7; k += 1) row.getCell(colStart + k).numFmt = NUM_FMT_EURO;

    const targetHit = targetCapitalEuro > 0 && sr.plan >= targetCapitalEuro;
    const bg = (isLeft ? idx : idx - splitAt) % 2 === 1 ? ARGB.ivorySoft : ARGB.paperWhite;

    for (let k = 0; k < 8; k += 1) {
      const cell = row.getCell(colStart + k);
      const isInput = k === 2;
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isInput ? ARGB.inputBg : targetHit && k === 5 ? ARGB.sageBg : bg },
      };
      cell.border = isInput
        ? {
            top: { style: 'hair', color: { argb: ARGB.inputBorder } },
            bottom: { style: 'hair', color: { argb: ARGB.inputBorder } },
            left: { style: 'hair', color: { argb: ARGB.inputBorder } },
            right: { style: 'hair', color: { argb: ARGB.inputBorder } },
          }
        : { bottom: { style: 'hair', color: { argb: ARGB.borderRow } } };
      cell.alignment = { vertical: 'middle', horizontal: k === 0 ? 'left' : k === 1 ? 'center' : 'right' };
      cell.font = {
        name: FONT_NAME,
        size: 8.5,
        bold: k === 0 || k === 5,
        color: {
          argb: isInput
            ? ARGB.copperDark
            : k === 5
              ? targetHit
                ? ARGB.sage
                : ARGB.copperDark
              : k === 6 || (k === 7 && sr.gain >= 0)
                ? ARGB.sage
                : ARGB.inkPrimary,
        },
      };
    }
  });

  // Endstand & Wertzuwachs Zeile direkt unterhalb der Split-Tabelle
  const lastCoord = projCoords[projCoords.length - 1];
  const endRowNum = 7 + splitAt;
  const gainRowNum = endRowNum + 1;
  ds.getRow(endRowNum).height = 17.5;
  ds.getRow(gainRowNum).height = 17.5;

  ds.mergeCells(endRowNum, 10, endRowNum, 12);
  ds.getRow(endRowNum).getCell(10).value = `Endstand J${horizonYears}`;
  ds.getRow(endRowNum).getCell(13).value = { formula: lastCoord.cumRef, result: last.cumContrib };
  ds.getRow(endRowNum).getCell(14).value = { formula: lastCoord.lowRef, result: last.low };
  ds.getRow(endRowNum).getCell(15).value = { formula: lastCoord.midRef, result: last.plan };
  ds.getRow(endRowNum).getCell(16).value = { formula: lastCoord.highRef, result: last.high };
  ds.getRow(endRowNum).getCell(17).value = { formula: `O${endRowNum}-M${endRowNum}`, result: last.gain };
  for (let c = 13; c <= 17; c += 1) ds.getRow(endRowNum).getCell(c).numFmt = NUM_FMT_EURO;
  for (let c = 10; c <= 17; c += 1) {
    const cell = ds.getRow(endRowNum).getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.parchment } };
    cell.border = { top: { style: 'thin', color: { argb: ARGB.copperLine } }, bottom: { style: 'thin', color: { argb: ARGB.borderFine } } };
    cell.font = { name: FONT_NAME, size: 8.5, bold: true, color: { argb: c === 15 ? ARGB.copperDark : c >= 16 ? ARGB.sage : ARGB.inkPrimary } };
    cell.alignment = { vertical: 'middle', horizontal: c === 10 ? 'left' : 'right' };
  }

  ds.mergeCells(gainRowNum, 10, gainRowNum, 13);
  ds.getRow(gainRowNum).getCell(10).value = 'Wertzuwachs alle Szenarien:';
  ds.getRow(gainRowNum).getCell(14).value = { formula: `N${endRowNum}-M${endRowNum}`, result: last.low - last.cumContrib };
  ds.getRow(gainRowNum).getCell(15).value = { formula: `O${endRowNum}-M${endRowNum}`, result: last.plan - last.cumContrib };
  ds.getRow(gainRowNum).getCell(16).value = { formula: `P${endRowNum}-M${endRowNum}`, result: last.high - last.cumContrib };
  ds.getRow(gainRowNum).getCell(17).value = 'Zinseszins';
  for (let c = 14; c <= 16; c += 1) ds.getRow(gainRowNum).getCell(c).numFmt = NUM_FMT_EURO;
  for (let c = 10; c <= 17; c += 1) {
    const cell = ds.getRow(gainRowNum).getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.ivorySoft } };
    cell.border = { bottom: { style: 'double', color: { argb: ARGB.inkPrimary } } };
    cell.font = { name: FONT_NAME, size: 8, italic: c < 14 || c === 17, bold: c >= 14 && c <= 16, color: { argb: c === 15 ? ARGB.copperDark : c === 16 ? ARGB.sage : ARGB.inkMuted } };
    cell.alignment = { vertical: 'middle', horizontal: c === 10 ? 'left' : 'right' };
  }

  // Linker Bereich neben Summenzeilen: Hinweis
  ds.mergeCells(endRowNum, 1, gainRowNum, 8);
  const pHint = ds.getRow(endRowNum).getCell(1);
  pHint.value = 'Hinweis: Alle 3 Szenarien rechnen live per monatlichem Zinseszins (FV). Sparraten (hellcreme) sowie Startkapital / Zielkapital / Basis-Rendite (Blatt „Übersicht“) sind frei editierbar.';
  pHint.font = { name: FONT_NAME, size: 7.5, italic: true, color: { argb: ARGB.inkMuted } };
  pHint.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };

  // Bedingte Formatierung: Basis-Plan >= Zielkapital -> Salbei
  ds.addConditionalFormatting({
    ref: `F7:F${7 + splitAt - 1}`,
    rules: [
      {
        type: 'expression',
        priority: 1,
        formulae: [`F7>='Übersicht'!$L$10`],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: ARGB.sageBg } },
          font: { bold: true, color: { argb: ARGB.sage } },
        },
      },
    ],
  });
  ds.addConditionalFormatting({
    ref: `O7:O${7 + (simRows.length - splitAt) - 1}`,
    rules: [
      {
        type: 'expression',
        priority: 2,
        formulae: [`O7>='Übersicht'!$L$10`],
        style: {
          fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: ARGB.sageBg } },
          font: { bold: true, color: { argb: ARGB.sage } },
        },
      },
    ],
  });

  const dsFooterRow = gainRowNum + 1;
  paintSheetFooter(ds, dsFooterRow, dsCols, dateDE, 'Blatt 2 von 2');
  configureZeroScrollSheet(ds, dsCols, dsFooterRow, 90);

  // -------- BLATT 1: ÜBERSICHT (AKTIV, 0 SCROLLEN!) --------
  const ovCols = 14;
  const ovWidths = [12, 12, 12, 2.2, 12, 12, 12, 2.2, 11, 13, 10.5, 13.5, 13, 13];
  ovWidths.forEach((w, i) => {
    ov.getColumn(i + 1).width = w;
  });

  await paintEspressoBanner({
    workbook: wb,
    sheet: ov,
    colCount: ovCols,
    title: docTitle,
    subtitle: 'Executive-Übersicht · 3 Szenarien mit Live-Zinseszins-Formeln',
    rightMeta: `Mandant: ${cleanOwner}\nStand: ${dateDE} · ${inflationLabel}`,
    skipLogo: options?.skipLogo,
  });

  ov.getRow(3).height = 8;
  ov.getRow(4).height = 15;
  ov.getRow(5).height = 26;
  ov.getRow(6).height = 16;

  paintKpiCard(ov, 1, 3, 'Startkapital', { formula: `'Übersicht'!L9`, result: startCapitalEuro }, NUM_FMT_EURO_POS, 'Anfangsbestand', ARGB.inkPrimary);
  paintKpiCard(ov, 4, 7, 'Eingezahlt kum.', { formula: `'Projektion'!M${endRowNum}`, result: last.cumContrib }, NUM_FMT_EURO_POS, `Inkl. Sparraten (${horizonYears} J.)`, ARGB.borderFine);
  paintKpiCard(ov, 8, 11, 'Endwert Basis-Plan', { formula: `'Projektion'!O${endRowNum}`, result: last.plan }, NUM_FMT_EURO_POS, 'Bei Basis-Rendite', ARGB.copperLine, ARGB.copperDark);
  paintKpiCard(ov, 12, 14, 'Wertzuwachs Basis', { formula: `'Projektion'!O${gainRowNum}`, result: last.gain }, NUM_FMT_EURO_POS, 'Zinseszinseffekt', ARGB.sage, ARGB.sage);

  ov.getRow(7).height = 9;
  for (let r = 8; r <= 19; r += 1) ov.getRow(r).height = 19.5;

  if (!options?.skipLogo) {
    const chartPng = await renderProjektionChartPng({
      startCapitalEuro,
      targetCapitalEuro,
      rows: simRows.map((sr) => ({
        year: sr.year,
        cumulativeContribEuro: sr.cumContrib,
        lowEuro: sr.low,
        planEuro: sr.plan,
        highEuro: sr.high,
      })),
    });
    if (chartPng) {
      const cId = wb.addImage({
        base64: chartPng.replace(/^data:image\/png;base64,/, ''),
        extension: 'png',
      });
      ov.addImage(cId, 'A8:H19');
    }
  } else {
    ov.mergeCells('A8:H19');
    ov.getCell('A8').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.ivorySoft } };
    ov.getCell('A8').value = 'Chart: Vermögens-Projektion · 3 Szenarien (2400×1200 px, 300 DPI)';
    ov.getCell('A8').alignment = { vertical: 'middle', horizontal: 'center' };
  }

  ov.mergeCells('J8:N8');
  const ah = ov.getCell('J8');
  ah.value = 'ANNAHMEN (HELLCREME = EDITIERBAR)';
  ah.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.headerBg } };
  ah.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.cream } };
  ah.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ah.border = { bottom: { style: 'medium', color: { argb: ARGB.copperLine } } };

  paintRightInputRow(ov, 9, 10, 11, 12, 14, 'Startkapital (€)', startCapitalEuro, NUM_FMT_EURO_POS, true);
  paintRightInputRow(ov, 10, 10, 11, 12, 14, 'Zielkapital (€)', targetCapitalEuro, NUM_FMT_EURO_POS, true);
  paintRightInputRow(ov, 11, 10, 11, 12, 14, 'Basis-Rendite p. a.', exactBaseDec, NUM_FMT_PCT_2, true);
  paintRightInputRow(ov, 12, 10, 11, 12, 14, 'Horizont (Jahre)', horizonYears, NUM_FMT_YEAR, false);
  paintRightInputRow(ov, 13, 10, 11, 12, 14, 'Darstellung', isRealView ? 'Kaufkraft' : 'Nominal', '@', false);

  ov.getRow(14).height = 10;

  [
    { c: 10, txt: 'Jahr', al: 'left' as const },
    { c: 11, txt: 'Einz. kum.', al: 'right' as const },
    { c: 12, txt: 'Vorsichtig', al: 'right' as const },
    { c: 13, txt: 'Basis-Plan', al: 'right' as const },
    { c: 14, txt: 'Optimist.', al: 'right' as const },
  ].forEach((h) => {
    const cell = ov.getRow(15).getCell(h.c);
    cell.value = h.txt;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.subHeadBg } };
    cell.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.cream } };
    cell.alignment = { vertical: 'middle', horizontal: h.al };
    cell.border = { bottom: { style: 'thin', color: { argb: ARGB.copperLine } } };
  });

  const mileYears = Array.from(
    new Set([1, Math.min(10, simRows.length), Math.min(20, simRows.length), simRows.length])
  ).sort((a, b) => a - b).slice(0, 4);

  mileYears.forEach((yr, mi) => {
    const rNum = 16 + mi;
    const cInfo = projCoords[yr - 1];
    const sItem = simRows[yr - 1];
    const bg = mi % 2 === 1 ? ARGB.ivorySoft : ARGB.paperWhite;

    [
      { c: 10, val: `J${yr} (${Math.round(sItem.age)} J.)`, bold: true },
      { c: 11, val: { formula: `'Projektion'!${cInfo.cumRef}`, result: sItem.cumContrib }, fmt: NUM_FMT_EURO },
      { c: 12, val: { formula: `'Projektion'!${cInfo.lowRef}`, result: sItem.low }, fmt: NUM_FMT_EURO },
      { c: 13, val: { formula: `'Projektion'!${cInfo.midRef}`, result: sItem.plan }, fmt: NUM_FMT_EURO, color: ARGB.copperDark, bold: true },
      { c: 14, val: { formula: `'Projektion'!${cInfo.highRef}`, result: sItem.high }, fmt: NUM_FMT_EURO, color: ARGB.sage },
    ].forEach((sp) => {
      const cell = ov.getRow(rNum).getCell(sp.c);
      cell.value = sp.val;
      if (sp.fmt) cell.numFmt = sp.fmt;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = { bottom: { style: 'hair', color: { argb: ARGB.borderRow } } };
      cell.font = { name: FONT_NAME, size: 8.5, bold: Boolean(sp.bold), color: { argb: sp.color ?? ARGB.inkPrimary } };
      cell.alignment = { vertical: 'middle', horizontal: sp.c === 10 ? 'left' : 'right' };
    });
  });

  ov.getRow(20).height = 7;
  ov.mergeCells('A21:N21');
  ov.getRow(21).height = 17;
  const ovM = ov.getCell('A21');
  ovM.value = `Methodik: Monatlicher Zinseszins via FV() für alle 3 Szenarien (Basis-Rendite ${(exactBaseDec * 100).toFixed(3).replace('.', ',')} % exakt). Ändern Sie Start-/Zielkapital, Rendite oder Sparraten für sofortige Neuberechnung.`;
  ovM.font = { name: FONT_NAME, size: 7.5, italic: true, color: { argb: ARGB.inkMuted } };
  ovM.alignment = { vertical: 'middle', horizontal: 'left' };

  paintSheetFooter(ov, 22, ovCols, dateDE, 'Blatt 1 von 2');
  configureZeroScrollSheet(ov, ovCols, 22, 95);

  return wb;
}

export async function exportProjektionXlsx(
  params: ExportProjektionParams
): Promise<string> {
  const dateIso = params.dateIso ?? getLocalTodayIso();
  const wb = await buildProjektionWorkbook({ ...params, dateIso });
  const filename = `${buildExportFileBaseName('Projektion', params.ownerName, dateIso)}.xlsx`;
  await downloadWorkbook(wb, filename);
  return filename;
}

/* ==========================================================================
   3. ENTNAHME-VERLAUF (.xlsx) — 0-Scroll Private-Bank-Edition
   ========================================================================== */

export interface EntnahmeXlsxRow {
  year: number;
  ageRangeLabel: string;
  marketReturnDecimal: number;
  withdrawalAnnualEuro: number;
  withdrawalMonthlyEuro: number;
  primaryEndBalanceEuro: number;
  bucketsEndBalanceEuro: number;
  cashBucketEndEuro: number;
  reserveBucketEndEuro?: number;
  equityBucketEndEuro?: number;
}

export interface ExportEntnahmeParams {
  ownerName?: string | null;
  dateIso?: string;
  durationYears: number;
  startAge: number;
  startCapitalEuro: number;
  swrPct: number;
  strategyLabel: string;
  primaryLineLabel: string;
  isRealView: boolean;
  inflationPct: number;
  crashDropPct?: number;
  crashYear?: number;
  rows: readonly EntnahmeXlsxRow[];
}

export async function buildEntnahmeVerlaufWorkbook(
  params: ExportEntnahmeParams,
  options?: { skipLogo?: boolean }
): Promise<ExcelJSTypes.Workbook> {
  const {
    ownerName,
    dateIso = getLocalTodayIso(),
    durationYears,
    startAge,
    startCapitalEuro,
    swrPct,
    strategyLabel,
    isRealView,
    inflationPct,
    rows,
  } = params;

  const dateObj = parseIsoToUtcNoonDate(dateIso);
  const dateDE = formatUtcDateDE(dateObj);
  const cleanOwner = (ownerName ?? '').trim() || 'Persönliche Modellrechnung';
  const docTitle = `Entnahme-Verlauf (${startAge} → ${startAge + durationYears} J.)`;
  const swrDec = swrPct / 100;
  const inflDec = inflationPct / 100;

  // Feste Topf-Parameter — exakt 1:1 zu Tab 09 (2 J. Cash @ 1,5 % · 4 J. Reserve @ 2,5 % · Rest Kern @ Marktrendite)
  const rCash = 0.015;
  const rRes = 0.025;
  const cashYears = 2;
  const resYears = 4;

  const wb = await createWorkbookInstance({
    title: `Yagibasan Capital — ${docTitle}`,
    subject: docTitle,
    dateObj,
  });

  // Live-Referenz-Simulation (100 % identisch zu Excel-Formeln auf verstecktem Blatt "Berechnung"!)
  const n = rows.length;
  const wd1Init = startCapitalEuro * swrDec;
  let b1Init = Math.min(startCapitalEuro, wd1Init * cashYears);
  let b2Init = Math.min(Math.max(0, startCapitalEuro - b1Init), wd1Init * resYears);
  let b3Init = Math.max(0, startCapitalEuro - b1Init - b2Init);

  const simRows: {
    year: number;
    ageRange: string;
    mktRet: number;
    lnGrowth: number;
    wdAnn: number;
    wdMo: number;
    primEnd: number;
    b1End: number;
    b2End: number;
    b3End: number;
    buckEnd: number;
  }[] = [];

  let primPrev = startCapitalEuro;
  let b1Prev = b1Init;
  let b2Prev = b2Init;
  let b3Prev = b3Init;
  let equityHighWater = b3Init;
  let lnSum = 0;

  for (let i = 0; i < n; i += 1) {
    const r = rows[i];
    const mktRet = r.marketReturnDecimal;
    const wdAnn = i === 0 ? startCapitalEuro * swrDec : simRows[i - 1].wdAnn * (1 + inflDec);
    const primEnd = Math.max(0, (primPrev - wdAnn) * (1 + mktRet));

    // Topf-Wasserfall: T1 -> T2 -> T3
    const take1 = Math.min(b1Prev, wdAnn);
    const rem1 = wdAnn - take1;
    const take2 = Math.min(b2Prev, rem1);
    const rem2 = rem1 - take2;
    const take3 = Math.min(b3Prev, rem2);

    let b1 = Math.max(0, (b1Prev - take1) * (1 + rCash));
    let b2 = Math.max(0, (b2Prev - take2) * (1 + rRes));
    let b3 = Math.max(0, (b3Prev - take3) * (1 + mktRet));

    // Exakte Tab-09-Auffüllregel („upYear“):
    // - Positives Jahr & Topf 3 über bisherigem Hoch -> max. 30 % / Überschuss bis Ziel-T1 (2 J.)
    // - Minusjahr & T1 < Jahresbedarf -> aus Reserve T2 auffüllen
    const targetT1 = wdAnn * cashYears;
    if (mktRet > 0 && b3 > equityHighWater) {
      const surplusAbovePeak = b3 - equityHighWater;
      const needCash = Math.max(0, targetT1 - b1);
      const pullCash = Math.min(b3 * 0.3, Math.min(needCash, surplusAbovePeak));
      b1 += pullCash;
      b3 -= pullCash;
    } else if (b1 < wdAnn && b2 > 0 && mktRet <= 0) {
      const shift = Math.min(b2, Math.max(0, wdAnn - b1));
      b1 += shift;
      b2 -= shift;
    }
    equityHighWater = Math.max(equityHighWater, b3);

    const lnVal = 1 + mktRet > 0 ? Math.log(1 + mktRet) : 0;
    lnSum += lnVal;

    simRows.push({
      year: r.year,
      ageRange: r.ageRangeLabel,
      mktRet,
      lnGrowth: lnVal,
      wdAnn,
      wdMo: wdAnn / 12,
      primEnd,
      b1End: b1,
      b2End: b2,
      b3End: b3,
      buckEnd: b1 + b2 + b3,
    });
    primPrev = primEnd;
    b1Prev = b1;
    b2Prev = b2;
    b3Prev = b3;
  }

  const geomMean = n > 0 ? Math.exp(lnSum / n) - 1 : 0;
  const last = simRows[simRows.length - 1];
  const avgWdMo = n > 0 ? simRows.reduce((s, r) => s + r.wdMo, 0) / n : 0;
  const sumWdAnn = simRows.reduce((s, r) => s + r.wdAnn, 0);

  // Blätter: 1. Übersicht (aktiv!), 2. Entnahme-Verlauf, 3. Berechnung (hidden!)
  const ov = wb.addWorksheet('Übersicht', {
    properties: { tabColor: { argb: ARGB.bannerBg }, defaultRowHeight: 19 },
  });
  const ds = wb.addWorksheet('Entnahme-Verlauf', {
    properties: { tabColor: { argb: ARGB.copperLine }, defaultRowHeight: 16 },
  });
  const calc = wb.addWorksheet('Berechnung', {
    state: 'hidden',
    properties: { tabColor: { argb: 'FF9C8F82' }, defaultRowHeight: 16 },
  });

  // -------- BLATT 2: ENTNAHME-VERLAUF (Split J1–J15 | J16–J30) --------
  const splitAt = Math.ceil(n / 2); // 15 bei 30 J.
  const dsCols = 17; // A..H (8) | I (gutter) | J..Q (8)
  const dsWidths = [7.2, 9.6, 8.8, 10.6, 12.2, 12.2, 11, 11.4, 2.4, 7.2, 9.6, 8.8, 10.6, 12.2, 12.2, 11, 11.4];
  dsWidths.forEach((w, i) => {
    ds.getColumn(i + 1).width = w;
  });

  await paintEspressoBanner({
    workbook: wb,
    sheet: ds,
    colCount: dsCols,
    title: docTitle,
    subtitle: '3-Töpfe-Simulation live auf Blatt „Berechnung“ · Marktrenditen editierbar',
    rightMeta: `Mandant: ${cleanOwner}\nStand: ${dateDE}`,
    row1H: 22,
    row2H: 18,
    skipLogo: options?.skipLogo,
  });

  ds.getRow(3).height = 5.5;

  const pRow = ds.getRow(4);
  pRow.height = 18.5;
  [
    { s: 1, e: 2, txt: 'Startkapital:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 3, e: 3, txt: { formula: `'Übersicht'!L9`, result: startCapitalEuro }, fmt: NUM_FMT_EURO_POS, bold: true, bg: ARGB.ivorySoft },
    { s: 4, e: 4, txt: 'Quote:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 5, e: 5, txt: { formula: `'Übersicht'!L10`, result: swrDec }, fmt: NUM_FMT_PCT_1, bold: true, bg: ARGB.ivorySoft, color: ARGB.copperDark },
    { s: 6, e: 6, txt: 'Inflation:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 7, e: 7, txt: { formula: `'Übersicht'!L11`, result: inflDec }, fmt: NUM_FMT_PCT_1, bold: true, bg: ARGB.ivorySoft },
    { s: 8, e: 8, txt: isRealView ? 'Kaufkraft' : 'Nominal', bold: true, bg: ARGB.ivorySoft },
    { s: 10, e: 11, txt: 'Strategie:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 12, e: 14, txt: strategyLabel, bold: true, bg: ARGB.ivorySoft },
    { s: 15, e: 15, txt: 'Datum:', bg: ARGB.parchment, color: ARGB.inkMuted },
    { s: 16, e: 17, txt: dateObj, fmt: NUM_FMT_DATE, bold: true, bg: ARGB.ivorySoft },
  ].forEach((ps) => {
    if (ps.e > ps.s) ds.mergeCells(4, ps.s, 4, ps.e);
    for (let c = ps.s; c <= ps.e; c += 1) {
      const cell = pRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ps.bg } };
      cell.border = { top: { style: 'thin', color: { argb: ARGB.borderFine } }, bottom: { style: 'thin', color: { argb: ARGB.borderFine } } };
    }
    const v = pRow.getCell(ps.s);
    v.value = ps.txt;
    if (ps.fmt) v.numFmt = ps.fmt;
    v.font = { name: FONT_NAME, size: 8.3, bold: Boolean(ps.bold), color: { argb: ps.color ?? ARGB.inkPrimary } };
    v.alignment = { vertical: 'middle', horizontal: ps.fmt ? 'right' : 'left' };
  });

  ds.getRow(5).height = 6;
  ds.getRow(6).height = 25;

  const dsHdrs = [
    { label: 'Jahr', align: 'left' as const },
    { label: 'Alter', align: 'center' as const },
    { label: 'Rendite\n(Eingabe)', align: 'right' as const },
    { label: 'Entn. /\nMt.', align: 'right' as const },
    { label: 'Ohne\n3-Töpfe', align: 'right' as const },
    { label: 'Mit\n3-Töpfen', align: 'right' as const },
    { label: 'Topf 1\nCash', align: 'right' as const },
    { label: 'Topf 2+3\nRes.+Kern', align: 'right' as const },
  ];
  paintSplitHeaderPair(ds, 6, 1, dsHdrs);
  paintSplitHeaderPair(ds, 6, 10, dsHdrs);

  for (let i = 0; i < splitAt; i += 1) {
    ds.getRow(7 + i).height = 15.8;
  }

  // -------- HIDDEN BERECHNUNG SHEET (1:1 zu Tab 09 „upYear“, 100 % Excel-kompatibel!) --------
  calc.getRow(1).getCell(1).value = 'Live-Berechnungsblatt — Exakte Tab-09 3-Töpfe-Strategie (upYear) & Geometrisches Mittel';
  calc.getRow(2).values = [
    'Jahr', 'LN(1+r)', 'Rendite', 'Entnahme/J.', 'Ohne 3-Töpfe',
    'T1 vor', 'T2 vor', 'T3 vor', 'Take1', 'Take2', 'Take3',
    'T1 gewachsen', 'T2 gewachsen', 'T3 gewachsen', 'Fill1 (upYear)', 'Shift2→1 (Crash)',
    'T1 Ende', 'T2 Ende', 'T3 Ende', 'Mit 3-Töpfen', 'T3 High-Water',
  ];
  // Initialer Equity High-Water-Mark in Zeile 2? Nein — sicher als eigene Zelle U2 vermeiden (Text); Start-HWM inline in U-Formel von cr=3!

  const entCoords: { r: number; retRef: string; wdMoRef: string; primRef: string; buckRef: string }[] = [];

  simRows.forEach((sr, idx) => {
    const cr = 3 + idx;
    const isLeft = idx < splitAt;
    const dr = isLeft ? 7 + idx : 7 + (idx - splitAt);
    const colStart = isLeft ? 1 : 10;
    const retRef = `${colLetter(colStart + 2)}${dr}`;
    entCoords.push({
      r: dr,
      retRef,
      wdMoRef: `${colLetter(colStart + 3)}${dr}`,
      primRef: `${colLetter(colStart + 4)}${dr}`,
      buckRef: `${colLetter(colStart + 5)}${dr}`,
    });

    const cRow = calc.getRow(cr);
    cRow.getCell(1).value = sr.year;
    cRow.getCell(2).value = { formula: `IF(1+C${cr}>0,LN(1+C${cr}),0)`, result: sr.lnGrowth };
    cRow.getCell(3).value = { formula: `'Entnahme-Verlauf'!${retRef}`, result: sr.mktRet };
    cRow.getCell(4).value = {
      formula: idx === 0 ? `'Übersicht'!$L$9*'Übersicht'!$L$10` : `D${cr - 1}*(1+'Übersicht'!$L$11)`,
      result: sr.wdAnn,
    };
    const prevPrim = idx === 0 ? `'Übersicht'!$L$9` : `E${cr - 1}`;
    cRow.getCell(5).value = { formula: `MAX(0,(${prevPrim}-D${cr})*(1+C${cr}))`, result: sr.primEnd };

    const t1Pre = idx === 0 ? `MIN('Übersicht'!$L$9,D3*'Übersicht'!$L$12)` : `Q${cr - 1}`;
    const t2Pre = idx === 0 ? `MIN(MAX(0,'Übersicht'!$L$9-F3),D3*'Übersicht'!$L$13)` : `R${cr - 1}`;
    const t3Pre = idx === 0 ? `MAX(0,'Übersicht'!$L$9-F3-G3)` : `S${cr - 1}`;

    cRow.getCell(6).value = { formula: t1Pre, result: idx === 0 ? b1Init : simRows[idx - 1].b1End };
    cRow.getCell(7).value = { formula: t2Pre, result: idx === 0 ? b2Init : simRows[idx - 1].b2End };
    cRow.getCell(8).value = { formula: t3Pre, result: idx === 0 ? b3Init : simRows[idx - 1].b3End };
    cRow.getCell(9).value = { formula: `MIN(F${cr},D${cr})`, result: 0 };
    cRow.getCell(10).value = { formula: `MIN(G${cr},D${cr}-I${cr})`, result: 0 };
    cRow.getCell(11).value = { formula: `MIN(H${cr},D${cr}-I${cr}-J${cr})`, result: 0 };
    cRow.getCell(12).value = { formula: `MAX(0,(F${cr}-I${cr})*(1+${rCash}))`, result: 0 };
    cRow.getCell(13).value = { formula: `MAX(0,(G${cr}-J${cr})*(1+${rRes}))`, result: 0 };
    cRow.getCell(14).value = { formula: `MAX(0,(H${cr}-K${cr})*(1+C${cr}))`, result: 0 };
    const prevHwmRef = idx === 0 ? `H3` : `U${cr - 1}`;
    // Exakte Tab-09 upYear Auffüll-Formel:
    cRow.getCell(15).value = {
      formula: `IF(AND(C${cr}>0,N${cr}>${prevHwmRef}),MIN(N${cr}*0.3,MIN(MAX(0,D${cr}*'Übersicht'!$L$12-L${cr}),N${cr}-${prevHwmRef})),0)`,
      result: 0,
    };
    cRow.getCell(16).value = {
      formula: `IF(AND(C${cr}<=0,L${cr}<D${cr},M${cr}>0),MIN(M${cr},MAX(0,D${cr}-L${cr})),0)`,
      result: 0,
    };
    cRow.getCell(17).value = { formula: `L${cr}+O${cr}+P${cr}`, result: sr.b1End };
    cRow.getCell(18).value = { formula: `MAX(0,M${cr}-P${cr})`, result: sr.b2End };
    cRow.getCell(19).value = { formula: `MAX(0,N${cr}-O${cr})`, result: sr.b3End };
    cRow.getCell(20).value = { formula: `Q${cr}+R${cr}+S${cr}`, result: sr.buckEnd };
    cRow.getCell(21).value = { formula: `MAX(${prevHwmRef},S${cr})`, result: 0 };

    // Sichtbare Zeile auf Blatt "Entnahme-Verlauf"
    const dRow = ds.getRow(dr);
    dRow.getCell(colStart).value = `J${sr.year}`;
    dRow.getCell(colStart + 1).value = sr.ageRange;
    dRow.getCell(colStart + 2).value = sr.mktRet; // EDITIERBAR!
    dRow.getCell(colStart + 3).value = { formula: `Berechnung!D${cr}/12`, result: sr.wdMo };
    dRow.getCell(colStart + 4).value = { formula: `Berechnung!E${cr}`, result: sr.primEnd };
    dRow.getCell(colStart + 5).value = { formula: `Berechnung!T${cr}`, result: sr.buckEnd };
    dRow.getCell(colStart + 6).value = { formula: `Berechnung!Q${cr}`, result: sr.b1End };
    dRow.getCell(colStart + 7).value = { formula: `Berechnung!R${cr}+Berechnung!S${cr}`, result: sr.b2End + sr.b3End };

    dRow.getCell(colStart + 2).numFmt = NUM_FMT_PCT_SIGNED_2;
    for (let k = 3; k <= 7; k += 1) dRow.getCell(colStart + k).numFmt = NUM_FMT_EURO;

    const isCrash = sr.mktRet < 0;
    const bg = isCrash ? ARGB.crashBg : (isLeft ? idx : idx - splitAt) % 2 === 1 ? ARGB.ivorySoft : ARGB.paperWhite;

    for (let k = 0; k < 8; k += 1) {
      const cell = dRow.getCell(colStart + k);
      const isInput = k === 2;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isInput ? (isCrash ? ARGB.crashBg : ARGB.inputBg) : bg } };
      cell.border = isInput
        ? {
            top: { style: 'hair', color: { argb: ARGB.inputBorder } },
            bottom: { style: 'hair', color: { argb: ARGB.inputBorder } },
            left: { style: 'hair', color: { argb: ARGB.inputBorder } },
            right: { style: 'hair', color: { argb: ARGB.inputBorder } },
          }
        : { bottom: { style: 'hair', color: { argb: ARGB.borderRow } } };
      cell.alignment = { vertical: 'middle', horizontal: k === 0 ? 'left' : k === 1 ? 'center' : 'right' };
      cell.font = {
        name: FONT_NAME,
        size: 8.3,
        bold: k === 0 || k === 4 || k === 5,
        color: {
          argb:
            k === 2
              ? isCrash
                ? ARGB.terracotta
                : ARGB.sage
              : k === 4
                ? sr.primEnd <= 0
                  ? ARGB.terracotta
                  : ARGB.copperDark
                : k === 5
                  ? sr.buckEnd <= 0
                    ? ARGB.terracotta
                    : ARGB.sage
                  : isCrash && k === 0
                    ? ARGB.terracotta
                    : ARGB.inkPrimary,
        },
      };
    }
  });

  // Summen auf Berechnung-Blatt (geometrisches Mittel!)
  const calcLast = 2 + n;
  const calcSumRow = calcLast + 1;
  calc.getRow(calcSumRow).getCell(1).value = 'Geom. Ø Rendite';
  calc.getRow(calcSumRow).getCell(2).value = {
    formula: `EXP(AVERAGE(B3:B${calcLast}))-1`,
    result: geomMean,
  };
  calc.getRow(calcSumRow).getCell(4).value = {
    formula: `SUM(D3:D${calcLast})`,
    result: sumWdAnn,
  };
  calc.getRow(calcSumRow).getCell(5).value = {
    formula: `AVERAGE(D3:D${calcLast})/12`,
    result: avgWdMo,
  };

  // Sichtbare Zusammenfassungszeile unten auf Entnahme-Verlauf
  const dsSumRowNum = 7 + splitAt;
  ds.getRow(dsSumRowNum).height = 19;
  ds.mergeCells(dsSumRowNum, 1, dsSumRowNum, 2);
  ds.getRow(dsSumRowNum).getCell(1).value = 'Ø geom. / Ende:';
  ds.getRow(dsSumRowNum).getCell(3).value = { formula: `Berechnung!B${calcSumRow}`, result: geomMean };
  ds.getRow(dsSumRowNum).getCell(3).numFmt = NUM_FMT_PCT_SIGNED_2;
  ds.getRow(dsSumRowNum).getCell(4).value = { formula: `Berechnung!E${calcSumRow}`, result: avgWdMo };
  ds.getRow(dsSumRowNum).getCell(4).numFmt = NUM_FMT_EURO_AVG;
  ds.getRow(dsSumRowNum).getCell(5).value = { formula: `Berechnung!E${calcLast}`, result: last.primEnd };
  ds.getRow(dsSumRowNum).getCell(5).numFmt = NUM_FMT_EURO;
  ds.getRow(dsSumRowNum).getCell(6).value = { formula: `Berechnung!T${calcLast}`, result: last.buckEnd };
  ds.getRow(dsSumRowNum).getCell(6).numFmt = NUM_FMT_EURO;
  ds.mergeCells(dsSumRowNum, 7, dsSumRowNum, 8);
  ds.getRow(dsSumRowNum).getCell(7).value = { formula: `F${dsSumRowNum}-E${dsSumRowNum}`, result: last.buckEnd - last.primEnd };
  ds.getRow(dsSumRowNum).getCell(7).numFmt = NUM_FMT_EURO;

  for (let c = 1; c <= 8; c += 1) {
    const cell = ds.getRow(dsSumRowNum).getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.parchment } };
    cell.border = { top: { style: 'thin', color: { argb: ARGB.copperLine } }, bottom: { style: 'double', color: { argb: ARGB.inkPrimary } } };
    cell.font = {
      name: FONT_NAME,
      size: 8.3,
      bold: true,
      color: { argb: c === 5 ? ARGB.copperDark : c >= 6 ? ARGB.sage : ARGB.inkPrimary },
    };
    cell.alignment = { vertical: 'middle', horizontal: c <= 2 ? 'left' : 'right' };
  }

  ds.mergeCells(dsSumRowNum, 10, dsSumRowNum, 17);
  const eHint = ds.getRow(dsSumRowNum).getCell(10);
  eHint.value = 'Vorteil 3-Töpfe (Zelle G22) · Alle 30 Jahre rechnen live über Blatt „Berechnung“ (Topf 1: 1,5 %, Topf 2: 2,5 %, Topf 3: Marktrendite).';
  eHint.font = { name: FONT_NAME, size: 7.5, italic: true, color: { argb: ARGB.inkMuted } };
  eHint.alignment = { vertical: 'middle', horizontal: 'left' };

  const dsFooterRow = dsSumRowNum + 1;
  paintSheetFooter(ds, dsFooterRow, dsCols, dateDE, 'Blatt 2 von 2');
  configureZeroScrollSheet(ds, dsCols, dsFooterRow, 89);

  // -------- BLATT 1: ÜBERSICHT (AKTIV, 0 SCROLLEN!) --------
  const ovCols = 14;
  const ovWidths = [12, 12, 12, 2.2, 12, 12, 12, 2.2, 11, 13, 10.5, 13.5, 13, 13];
  ovWidths.forEach((w, i) => {
    ov.getColumn(i + 1).width = w;
  });

  await paintEspressoBanner({
    workbook: wb,
    sheet: ov,
    colCount: ovCols,
    title: docTitle,
    subtitle: 'Executive-Übersicht · 3-Töpfe-Strategie vs. Crash in Jahr 1',
    rightMeta: `Mandant: ${cleanOwner}\nStand: ${dateDE} · ${isRealView ? 'Kaufkraft' : 'Nominal'}`,
    skipLogo: options?.skipLogo,
  });

  ov.getRow(3).height = 8;
  ov.getRow(4).height = 15;
  ov.getRow(5).height = 26;
  ov.getRow(6).height = 16;

  paintKpiCard(ov, 1, 3, 'Startkapital', { formula: `'Übersicht'!L9`, result: startCapitalEuro }, NUM_FMT_EURO_POS, `Quote ${(swrPct).toFixed(1).replace('.', ',')} % · Infl. ${inflationPct.toFixed(1).replace('.', ',')} %`, ARGB.inkPrimary);
  paintKpiCard(ov, 4, 7, 'Ø Rendite (geom.)', { formula: `Berechnung!B${calcSumRow}`, result: geomMean }, NUM_FMT_PCT_SIGNED_2, 'Echte Zinseszins-Rendite', ARGB.copperLine, ARGB.copperDark);
  paintKpiCard(ov, 8, 11, 'Ohne 3-Töpfe (Ende)', { formula: `Berechnung!E${calcLast}`, result: last.primEnd }, NUM_FMT_EURO, 'Crash direkt in Jahr 1', ARGB.terracotta, last.primEnd <= 0 ? ARGB.terracotta : ARGB.copperDark);
  paintKpiCard(ov, 12, 14, 'Mit 3-Töpfen (Ende)', { formula: `Berechnung!T${calcLast}`, result: last.buckEnd }, NUM_FMT_EURO, `Vorteil: ${last.buckEnd - last.primEnd >= 0 ? '+' : '\u2212'}${Math.abs(Math.round(last.buckEnd - last.primEnd)).toLocaleString('de-DE')} €`, ARGB.sage, ARGB.sage);

  ov.getRow(7).height = 9;
  for (let r = 8; r <= 19; r += 1) ov.getRow(r).height = 19.5;

  if (!options?.skipLogo) {
    const chartPng = await renderEntnahmeChartPng({
      startCapitalEuro,
      startAge,
      rows: simRows.map((sr) => ({
        year: sr.year,
        marketReturnDecimal: sr.mktRet,
        primaryEndBalanceEuro: sr.primEnd,
        bucketsEndBalanceEuro: sr.buckEnd,
      })),
    });
    if (chartPng) {
      const cId = wb.addImage({
        base64: chartPng.replace(/^data:image\/png;base64,/, ''),
        extension: 'png',
      });
      ov.addImage(cId, 'A8:H19');
    }
  } else {
    ov.mergeCells('A8:H19');
    ov.getCell('A8').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.ivorySoft } };
    ov.getCell('A8').value = 'Chart: Entnahme-Verlauf · 3-Töpfe-Effekt (2400×1200 px, 300 DPI)';
    ov.getCell('A8').alignment = { vertical: 'middle', horizontal: 'center' };
  }

  ov.mergeCells('J8:N8');
  const ah = ov.getCell('J8');
  ah.value = 'ANNAHMEN (HELLCREME = EDITIERBAR)';
  ah.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.headerBg } };
  ah.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.cream } };
  ah.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ah.border = { bottom: { style: 'medium', color: { argb: ARGB.copperLine } } };

  paintRightInputRow(ov, 9, 10, 11, 12, 14, 'Startkapital (€)', startCapitalEuro, NUM_FMT_EURO_POS, true);
  paintRightInputRow(ov, 10, 10, 11, 12, 14, 'Entnahmequote', swrDec, NUM_FMT_PCT_1, true);
  paintRightInputRow(ov, 11, 10, 11, 12, 14, 'Inflation p. a.', inflDec, NUM_FMT_PCT_1, true);
  paintRightInputRow(ov, 12, 10, 11, 12, 14, 'Topf 1 Cash (J.)', cashYears, NUM_FMT_YEAR, true);
  paintRightInputRow(ov, 13, 10, 11, 12, 14, 'Topf 2 Reserve (J.)', resYears, NUM_FMT_YEAR, true);

  ov.getRow(14).height = 10;

  [
    { c: 10, txt: 'Jahr', al: 'left' as const },
    { c: 11, txt: 'Rendite', al: 'right' as const },
    { c: 12, txt: 'Entn./Mt.', al: 'right' as const },
    { c: 13, txt: 'Ohne 3-T.', al: 'right' as const },
    { c: 14, txt: 'Mit 3-T.', al: 'right' as const },
  ].forEach((h) => {
    const cell = ov.getRow(15).getCell(h.c);
    cell.value = h.txt;
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ARGB.subHeadBg } };
    cell.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: ARGB.cream } };
    cell.alignment = { vertical: 'middle', horizontal: h.al };
    cell.border = { bottom: { style: 'thin', color: { argb: ARGB.copperLine } } };
  });

  const mileYears = Array.from(new Set([1, Math.min(2, n), Math.min(15, n), n])).sort((a, b) => a - b).slice(0, 4);
  mileYears.forEach((yr, mi) => {
    const rNum = 16 + mi;
    const cInfo = entCoords[yr - 1];
    const sItem = simRows[yr - 1];
    const isCrash = sItem.mktRet < 0;
    const bg = isCrash ? ARGB.crashBg : mi % 2 === 1 ? ARGB.ivorySoft : ARGB.paperWhite;

    [
      { c: 10, val: `J${yr} (${sItem.ageRange})`, bold: true },
      { c: 11, val: { formula: `'Entnahme-Verlauf'!${cInfo.retRef}`, result: sItem.mktRet }, fmt: NUM_FMT_PCT_SIGNED_2, color: isCrash ? ARGB.terracotta : ARGB.sage },
      { c: 12, val: { formula: `'Entnahme-Verlauf'!${cInfo.wdMoRef}`, result: sItem.wdMo }, fmt: NUM_FMT_EURO },
      { c: 13, val: { formula: `'Entnahme-Verlauf'!${cInfo.primRef}`, result: sItem.primEnd }, fmt: NUM_FMT_EURO, color: ARGB.copperDark },
      { c: 14, val: { formula: `'Entnahme-Verlauf'!${cInfo.buckRef}`, result: sItem.buckEnd }, fmt: NUM_FMT_EURO, color: ARGB.sage, bold: true },
    ].forEach((sp) => {
      const cell = ov.getRow(rNum).getCell(sp.c);
      cell.value = sp.val;
      if (sp.fmt) cell.numFmt = sp.fmt;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = { bottom: { style: 'hair', color: { argb: ARGB.borderRow } } };
      cell.font = { name: FONT_NAME, size: 8.3, bold: Boolean(sp.bold), color: { argb: sp.color ?? ARGB.inkPrimary } };
      cell.alignment = { vertical: 'middle', horizontal: sp.c === 10 ? 'left' : 'right' };
    });
  });

  ov.getRow(20).height = 7;
  ov.mergeCells('A21:N21');
  ov.getRow(21).height = 17;
  const ovM = ov.getCell('A21');
  ovM.value = 'Methodik: Exakte 3-Töpfe-Logik wie in Tab 09 (upYear: 2 J. Cash @ 1,5 %, 4 J. Reserve @ 2,5 %, Rest Kern). Auffüllung von T1 nur in Plusjahren aus Überschüssen über T3-Hoch (max. 30 %); in Minusjahren stützt T2. Geom. Ø via LN/EXP.';
  ovM.font = { name: FONT_NAME, size: 7.5, italic: true, color: { argb: ARGB.inkMuted } };
  ovM.alignment = { vertical: 'middle', horizontal: 'left' };

  paintSheetFooter(ov, 22, ovCols, dateDE, 'Blatt 1 von 2');
  configureZeroScrollSheet(ov, ovCols, 22, 95);

  return wb;
}

export async function exportEntnahmeVerlaufXlsx(
  params: ExportEntnahmeParams
): Promise<string> {
  const dateIso = params.dateIso ?? getLocalTodayIso();
  const wb = await buildEntnahmeVerlaufWorkbook({ ...params, dateIso });
  const filename = `${buildExportFileBaseName(
    'Entnahme-Verlauf',
    params.ownerName,
    dateIso
  )}.xlsx`;
  await downloadWorkbook(wb, filename);
  return filename;
}
