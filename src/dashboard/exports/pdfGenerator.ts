/**
 * Schneller, speichersicherer Client-PDF-Generator (Desktop, iOS Safari/PWA & Android).
 *
 * - Lädt `html2canvas` erst bei Klick per dynamischem `import()` (1× Auto-Retry bei Glitch)
 * - Kein zusätzliches `jspdf` nötig: eigener ISO-PDF-1.4-Assembler bettet die
 *   hochauflösenden JPEG-A4-Seiten verlustarm per `/Filter /DCTDecode` ein.
 * - Nutzt ausschließlich vorab offline optimierte PNGs in /public/ (< 46 KB, 0 Runtime-Crop,
 *   0 Mutation von `img.src` → kein `html2canvas` `currentSrc`-Revert auf 8192×8192!)
 * - Isoliert jede Seite vor dem Capture auf `top: 0` mit `scrollX: 0, scrollY: 0`,
 *   validiert jedes gerenderte Canvas/JPEG und fällt bei Bedarf automatisch auf `scale * 0.75` zurück.
 */

import {
  PDF_MIME,
  detectExportEnvironment,
  exportBlobCrossPlatform,
  yieldToUi,
} from '../../utils/mobileExport';
import { ensurePrintBrandAssetsReady } from './brandAssets';
import type { PrintDocumentMode } from './exportHelpers';

export interface PdfProgress {
  current: number;
  total: number;
}

export interface ExportPortalToPdfOptions {
  mode: PrintDocumentMode;
  baseName: string;
  titleLabel?: string;
  onProgress?: (progress: PdfProgress) => void;
}

export interface ExportPortalToPdfResult {
  filename: string;
  sizeBytes: number;
  pageCount: number;
  elapsedMs: number;
  deliveryMode: 'desktop-download' | 'native-share' | 'ready-modal' | 'share-aborted';
}

interface JpegPageEntry {
  bytes: Uint8Array;
  width: number;
  height: number;
}

type PdfExportError = Error & { pdfStepLabel?: string };

const PORTAL_ID_BY_MODE: Record<PrintDocumentMode, string> = {
  dossier: 'yc-print-dossier-root',
  ips: 'yc-print-ips-root',
  emergency: 'yc-print-emergency-root',
  crash: 'yc-print-crash-root',
};

const MAX_CANVAS_PIXELS = 6_000_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => window.setTimeout(() => resolve(fallback), ms)),
  ]);
}

function attachStepLabel(err: unknown, stepLabel: string): PdfExportError {
  const errorObj: PdfExportError =
    err instanceof Error ? (err as PdfExportError) : new Error(String(err));
  errorObj.pdfStepLabel = stepLabel;
  return errorObj;
}

export function formatPdfExportErrorToast(err: unknown): string {
  const stepLabel =
    err && typeof err === 'object' && 'pdfStepLabel' in err
      ? String((err as PdfExportError).pdfStepLabel || '').trim()
      : '';
  if (stepLabel) {
    return `PDF konnte nicht erstellt werden (${stepLabel}) – bitte erneut versuchen.`;
  }
  return 'PDF konnte nicht erstellt werden – bitte erneut versuchen.';
}

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function escapePdfString(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7e]/g, ' ');
}

/**
 * ISO-PDF-1.4-Assembler für A4-Hochformat (595.28 × 841.89 pt) mit eingebetteten
 * JPEG-XObjects (`/DCTDecode`). 100 % browser-nativ, 0 externe Abhängigkeiten.
 */
function assembleJpegPagesToPdfBlob(
  pages: readonly JpegPageEntry[],
  meta: { title: string }
): Blob {
  const A4_W = 595.28;
  const A4_H = 841.89;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // index 0 = free obj
  let byteOffset = 0;

  const pushBytes = (arr: Uint8Array) => {
    chunks.push(arr);
    byteOffset += arr.length;
  };
  const pushText = (s: string) => pushBytes(asciiBytes(s));

  pushBytes(
    new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
      0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
    ])
  );

  // Objekt-Nummern:
  // 1: Catalog, 2: Pages, 3: Info
  // Je Seite i (0-basiert): imgId = 4 + i*3, contentId = 5 + i*3, pageId = 6 + i*3
  const pageIds = pages.map((_, i) => 6 + i * 3);

  const startObj = (objNum: number) => {
    offsets[objNum] = byteOffset;
    pushText(`${objNum} 0 obj\n`);
  };

  startObj(1);
  pushText('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  pushText(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  const now = new Date();
  const pdfDate = `D:${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(
    now.getUTCDate()
  ).padStart(2, '0')}${String(now.getUTCHours()).padStart(2, '0')}${String(
    now.getUTCMinutes()
  ).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}Z`;

  startObj(3);
  pushText(
    `<< /Title (${escapePdfString(meta.title)}) /Creator (Yagibasan Capital) /Producer (Yagibasan Capital PDF Engine) /CreationDate (${pdfDate}) >>\nendobj\n`
  );

  for (let i = 0; i < pages.length; i += 1) {
    const p = pages[i];
    const imgId = 4 + i * 3;
    const contentId = 5 + i * 3;
    const pageId = 6 + i * 3;

    startObj(imgId);
    pushText(
      `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`
    );
    pushBytes(p.bytes);
    pushText('\nendstream\nendobj\n');

    const drawCmd = `q\n${A4_W.toFixed(2)} 0 0 ${A4_H.toFixed(2)} 0 0 cm\n/Im${i} Do\nQ\n`;
    const drawBytes = asciiBytes(drawCmd);

    startObj(contentId);
    pushText(`<< /Length ${drawBytes.length} >>\nstream\n`);
    pushBytes(drawBytes);
    pushText('endstream\nendobj\n');

    startObj(pageId);
    pushText(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W.toFixed(2)} ${A4_H.toFixed(2)}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
  }

  const totalObjs = 4 + pages.length * 3;
  const xrefOffset = byteOffset;
  pushText(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let n = 1; n < totalObjs; n += 1) {
    const off = offsets[n] ?? 0;
    pushText(`${String(off).padStart(10, '0')} 00000 n \n`);
  }
  pushText(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: PDF_MIME });
}

function isValidJpegBytes(bytes: Uint8Array): boolean {
  return bytes.length > 1024 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function canvasToJpegBytes(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const fallbackToDataUrl = () => {
      try {
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (!dataUrl || !dataUrl.startsWith('data:image/jpeg;base64,')) {
          reject(new Error('Leeres oder ungültiges JPEG-Canvas-Ergebnis.'));
          return;
        }
        const b64 = dataUrl.slice('data:image/jpeg;base64,'.length);
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
        resolve(out);
      } catch (err) {
        reject(err);
      }
    };

    if (typeof canvas.toBlob === 'function') {
      try {
        canvas.toBlob(
          async (blob) => {
            if (!blob || blob.size === 0) {
              fallbackToDataUrl();
              return;
            }
            try {
              const buf = await blob.arrayBuffer();
              const bytes = new Uint8Array(buf);
              if (!isValidJpegBytes(bytes)) {
                fallbackToDataUrl();
                return;
              }
              resolve(bytes);
            } catch {
              fallbackToDataUrl();
            }
          },
          'image/jpeg',
          quality
        );
        return;
      } catch {
        fallbackToDataUrl();
        return;
      }
    }
    fallbackToDataUrl();
  });
}

function isCrossOriginExternalUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('/')) {
    return false;
  }
  if (!/^https?:\/\//i.test(rawUrl)) return false;
  try {
    return new URL(rawUrl, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

async function importHtml2CanvasWithRetry(): Promise<typeof import('html2canvas').default> {
  try {
    const mod = await import('html2canvas');
    return (mod.default || mod) as typeof import('html2canvas').default;
  } catch (firstErr) {
    console.warn('[PDF-Export] html2canvas Chunk-Retry nach Fehler:', firstErr);
    await sleep(250);
    const mod = await import('html2canvas');
    return (mod.default || mod) as typeof import('html2canvas').default;
  }
}

interface SavedSvgState {
  el: SVGSVGElement;
  prevW: string | null;
  prevH: string | null;
}

/**
 * Setzt auf allen Inline-SVGs explizite Pixel-Attribute (`width`/`height`),
 * weil `html2canvas` sonst SVGs mit `width: 100%; height: auto` teils verzerrt oder auslässt.
 */
function lockSvgDimensions(portalEl: HTMLElement): SavedSvgState[] {
  const saved: SavedSvgState[] = [];
  const svgs = Array.from(portalEl.querySelectorAll<SVGSVGElement>('svg'));
  for (const svg of svgs) {
    const r = svg.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    saved.push({
      el: svg,
      prevW: svg.getAttribute('width'),
      prevH: svg.getAttribute('height'),
    });
    svg.setAttribute('width', String(Math.round(r.width)));
    svg.setAttribute('height', String(Math.round(r.height)));
  }
  return saved;
}

function restoreSvgDimensions(saved: SavedSvgState[]): void {
  for (const s of saved) {
    if (s.prevW === null) s.el.removeAttribute('width');
    else s.el.setAttribute('width', s.prevW);
    if (s.prevH === null) s.el.removeAttribute('height');
    else s.el.setAttribute('height', s.prevH);
  }
}

async function waitForPortalImages(portalEl: HTMLElement): Promise<void> {
  const imgs = Array.from(portalEl.querySelectorAll<HTMLImageElement>('img'));
  await Promise.all(
    imgs.map((img) => {
      const rawSrc = img.getAttribute('src') || '';
      if (!rawSrc || isCrossOriginExternalUrl(rawSrc)) return Promise.resolve();
      const loadWait = new Promise<void>((resolve) => {
        if (img.complete && img.naturalWidth > 0) {
          resolve();
          return;
        }
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
      const decodeWait = loadWait.then(() =>
        typeof img.decode === 'function' ? img.decode().catch(() => {}) : undefined
      );
      return withTimeout(decodeWait, 2000, undefined);
    })
  );
}

export async function exportPortalToPdf(
  options: ExportPortalToPdfOptions
): Promise<ExportPortalToPdfResult> {
  const { mode, baseName, titleLabel, onProgress } = options;
  let step = 'Initialisierung';
  let currentPage = 0;
  let totalPages = 0;
  let portalEl: HTMLElement | null = null;
  let pages: HTMLElement[] = [];
  let savedSvgs: SavedSvgState[] = [];

  try {
    step = 'Druckansicht';
    portalEl = document.getElementById(PORTAL_ID_BY_MODE[mode]);
    if (!portalEl) {
      throw new Error('Die Druckansicht ist noch nicht bereit. Bitte kurz warten und erneut versuchen.');
    }
    const activePortal = portalEl;

    const t0 = performance.now();
    // UI-Frame sofort freigeben, damit der Lade-Spinner auf Handy & Desktop direkt erscheint!
    await yieldToUi();

    step = 'Modul-Laden';
    const fontsReadyPromise: Promise<void> =
      document.fonts && typeof document.fonts.ready?.then === 'function'
        ? withTimeout(document.fonts.ready.then(() => undefined), 1500, undefined)
        : Promise.resolve();
    const html2canvasPromise = importHtml2CanvasWithRetry();
    await Promise.all([
      html2canvasPromise.then(() => undefined),
      ensurePrintBrandAssetsReady().then(() => undefined),
      fontsReadyPromise,
    ]);
    const html2canvas = await html2canvasPromise;

    const env = detectExportEnvironment();
    // iOS Safari Canvas-Limit ~16.7 MP -> wir bleiben sicher unter 2.5 MP (Mobil) bzw. 3.6 MP (Desktop)!
    const useMobileScale = env.isMobile || window.innerWidth < 768;
    const baseScale = useMobileScale ? 1.65 : 2.0;
    const jpegQuality = useMobileScale ? 0.90 : 0.92;

    step = 'Layout-Vorbereitung';
    activePortal.classList.add('yc-pdf-capture-active');
    await yieldToUi();
    await waitForPortalImages(activePortal);
    await yieldToUi();

    pages = Array.from(activePortal.querySelectorAll<HTMLElement>('.yc-print-page'));
    if (pages.length === 0) {
      throw new Error('Keine exportierbaren Seiten gefunden.');
    }
    totalPages = pages.length;

    savedSvgs = lockSvgDimensions(activePortal);

    const renderPageAtScale = async (
      pageEl: HTMLElement,
      targetW: number,
      targetH: number,
      bgColor: string,
      renderScale: number
    ): Promise<JpegPageEntry> => {
      const canvas = await html2canvas(pageEl, {
        scale: renderScale,
        backgroundColor: bgColor,
        useCORS: true,
        allowTaint: false,
        logging: false,
        width: targetW,
        height: targetH,
        scrollX: 0,
        scrollY: 0,
        windowWidth: Math.max(1200, targetW),
        windowHeight: Math.max(1200, targetH),
        ignoreElements: (el) => {
          const tag = el.tagName;
          if (tag === 'SCRIPT' || tag === 'NOSCRIPT' || tag === 'IFRAME' || tag === 'VIDEO' || tag === 'AUDIO') {
            return true;
          }
          if (el.parentElement === document.body && el !== activePortal) return true;
          if (el !== pageEl && el.classList && el.classList.contains('yc-print-page')) {
            return true;
          }
          if (tag === 'LINK') {
            const rel = (el.getAttribute('rel') || '').toLowerCase();
            const href = el.getAttribute('href') || '';
            if (rel.includes('stylesheet') && isCrossOriginExternalUrl(href)) {
              return true;
            }
          }
          if (tag === 'IMG') {
            const src = el.getAttribute('src') || '';
            if (isCrossOriginExternalUrl(src)) {
              return true;
            }
          }
          return false;
        },
        onclone: (clonedDoc) => {
          // Sicherstellen, dass kein aktiver Privatsphäre-Blur oder Dark-Reader-Injections das PDF stören
          clonedDoc.documentElement.removeAttribute('data-privacy');
          clonedDoc
            .querySelectorAll('style.darkreader, style[data-darkreader-mode]')
            .forEach((node) => node.remove());

          // Root-Fix für html2canvas 1.4.1 Range.setEnd IndexSizeError bei deutschem 'ß' in text-transform: uppercase/lowercase
          // ('ß'.toUpperCase() === 'SS' -> String wächst um +1 UTF-16-Codeunit, Range.setEnd wirft IndexSizeError!)
          const view = clonedDoc.defaultView;
          const targetPortal = clonedDoc.getElementById(activePortal.id) || clonedDoc.body;
          if (view && targetPortal) {
            const parentsToFlatten = new Map<HTMLElement, 'uppercase' | 'lowercase'>();
            const walker = clonedDoc.createTreeWalker(targetPortal, NodeFilter.SHOW_TEXT);
            let tNode = walker.nextNode() as Text | null;
            while (tNode) {
              const raw = tNode.data;
              const parent = tNode.parentElement;
              if (raw && parent && !parentsToFlatten.has(parent)) {
                const tt = view.getComputedStyle(parent).textTransform;
                if (tt === 'uppercase' && raw.toUpperCase().length !== raw.length) {
                  parentsToFlatten.set(parent, 'uppercase');
                } else if (tt === 'lowercase' && raw.toLowerCase().length !== raw.length) {
                  parentsToFlatten.set(parent, 'lowercase');
                }
              }
              tNode = walker.nextNode() as Text | null;
            }
            parentsToFlatten.forEach((modeType, el) => {
              const subWalker = clonedDoc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
              let subNode = subWalker.nextNode() as Text | null;
              while (subNode) {
                if (subNode.data) {
                  const subParent = subNode.parentElement;
                  const subTt = subParent ? view.getComputedStyle(subParent).textTransform : modeType;
                  if (subTt === 'uppercase') {
                    subNode.data = subNode.data.toUpperCase();
                  } else if (subTt === 'lowercase') {
                    subNode.data = subNode.data.toLowerCase();
                  }
                }
                subNode = subWalker.nextNode() as Text | null;
              }
              el.style.textTransform = 'none';
            });
          }
        },
      });

      const outW = canvas.width;
      const outH = canvas.height;
      try {
        if (outW <= 0 || outH <= 0 || outW * outH > MAX_CANVAS_PIXELS) {
          throw new Error(`Ungültige Canvas-Größe (${outW}×${outH}).`);
        }
        const bytes = await canvasToJpegBytes(canvas, jpegQuality);
        if (!isValidJpegBytes(bytes)) {
          throw new Error(`Ungültige JPEG-Ausgabe (${bytes.length} Bytes).`);
        }
        return { bytes, width: outW, height: outH };
      } finally {
        // Canvas-Speicher nach jeder Seite sofort freigeben (entscheidend auf iPhones!)
        canvas.width = 0;
        canvas.height = 0;
      }
    };

    const jpegPages: JpegPageEntry[] = [];
    for (let i = 0; i < pages.length; i += 1) {
      currentPage = i + 1;
      step = `Seite ${currentPage} / Rendering`;
      onProgress?.({ current: currentPage, total: totalPages });

      // Isoliere aktive Seite am oberen Rand (top: 0), damit Scroll-Positionen & große Seitenstapel nie stören
      for (let j = 0; j < pages.length; j += 1) {
        pages[j].style.display = j === i ? '' : 'none';
      }
      await yieldToUi();

      const pageEl = pages[i];
      const pageRect = pageEl.getBoundingClientRect();
      const targetW = Math.max(700, Math.round(pageRect.width || 794));
      const targetH = Math.max(1000, Math.round(pageRect.height || 1123));
      const bgColor = pageEl.classList.contains('yc-print-page--espresso-cover')
        ? '#090808'
        : pageEl.classList.contains('yc-print-page--flush-top')
          ? '#f6f1e9'
          : '#fcfaf7';

      try {
        const entry = await renderPageAtScale(pageEl, targetW, targetH, bgColor, baseScale);
        jpegPages.push(entry);
      } catch (pageErr) {
        const fallbackScale = Math.max(1.0, Number((baseScale * 0.75).toFixed(2)));
        console.warn(`[PDF-Export] Fallback-Scale (${fallbackScale}x) für Seite ${currentPage}/${totalPages}:`, pageErr);
        const entry = await renderPageAtScale(pageEl, targetW, targetH, bgColor, fallbackScale);
        jpegPages.push(entry);
      }
    }

    for (let j = 0; j < pages.length; j += 1) {
      pages[j].style.display = '';
    }

    step = 'PDF-Assembler';
    const pdfBlob = assembleJpegPagesToPdfBlob(jpegPages, { title: baseName });
    if (pdfBlob.size <= 2048) {
      throw new Error(`Erzeugte PDF-Datei ist unerwartet klein (${pdfBlob.size} Bytes).`);
    }
    const elapsedMs = Math.round(performance.now() - t0);
    const filename = `${baseName}.pdf`;

    step = 'Datei-Übergabe';
    const delivery = await exportBlobCrossPlatform({
      blob: pdfBlob,
      filename,
      mimeType: PDF_MIME,
      kind: 'pdf',
      pageCount: jpegPages.length,
      titleLabel,
      elapsedMs,
      preferReadyModalOnMobile: true,
    });

    return {
      filename: delivery.filename,
      sizeBytes: delivery.sizeBytes,
      pageCount: jpegPages.length,
      elapsedMs,
      deliveryMode: delivery.mode,
    };
  } catch (err) {
    console.error('[PDF-Export]', {
      mode,
      step,
      page: currentPage > 0 ? `${currentPage}/${totalPages}` : null,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    throw attachStepLabel(err, step);
  } finally {
    for (let j = 0; j < pages.length; j += 1) {
      pages[j].style.display = '';
    }
    restoreSvgDimensions(savedSvgs);
    if (portalEl) {
      portalEl.classList.remove('yc-pdf-capture-active');
    }
  }
}
