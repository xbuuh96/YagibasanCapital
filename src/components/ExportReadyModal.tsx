import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  ExternalLink,
  FileCheck2,
  Share2,
  X,
} from 'lucide-react';
import {
  canUseNativeFileShare,
  closeExportReadyModal,
  formatFileSizeDE,
  getExportReadyState,
  shareExportFileWithGesture,
  subscribeExportReadyState,
} from '../utils/mobileExport';
import type { ExportReadyPayload } from '../utils/mobileExport';

/**
 * Ruhiges Quiet-Luxury „Datei ist bereit“-Modal für iOS (Safari, Chrome, PWA),
 * Android (Chrome, Samsung Internet, PWA) und In-App-Browser.
 * Löst das User-Gesture-Problem bei mehrseitigen PDFs und blob:-Downloads zuverlässig.
 */
export const ExportReadyModal: React.FC = () => {
  const [payload, setPayload] = useState<ExportReadyPayload | null>(() =>
    getExportReadyState()
  );
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState<boolean>(false);

  useEffect(() => {
    return subscribeExportReadyState((next) => {
      setPayload(next);
      setShareHint(null);
      setShareBusy(false);
    });
  }, []);

  useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeExportReadyModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload]);

  if (!payload || typeof document === 'undefined') return null;

  const supportsFileShare = canUseNativeFileShare(payload.file);
  const pageLabel =
    typeof payload.pageCount === 'number' && payload.pageCount > 0
      ? payload.pageCount === 1
        ? '1 Seite'
        : `${payload.pageCount} Seiten`
      : null;
  const sizeLabel = formatFileSizeDE(payload.sizeBytes);
  const kindLabel =
    payload.kind === 'pdf'
      ? 'PDF'
      : payload.kind === 'xlsx'
        ? 'Excel (.xlsx)'
        : payload.kind === 'csv'
          ? 'CSV'
          : payload.kind === 'ics'
            ? 'Kalender (.ics)'
            : payload.kind === 'json'
              ? 'Backup (.json)'
              : 'Datei';

  const handlePrimaryShare = async () => {
    if (shareBusy) return;
    setShareHint(null);

    if (!supportsFileShare) {
      // Fallback: In neuem Tab öffnen (lässt iOS Safari PDF-Viewer inkl. Teilen-Symbol erscheinen)
      const opened = window.open(payload.blobUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        setShareHint(
          'Dein Browser unterstützt direktes Teilen hier nicht. Nutze „Im Browser öffnen“ oder „Direkt herunterladen“.'
        );
      }
      return;
    }

    setShareBusy(true);
    try {
      const outcome = await shareExportFileWithGesture(payload);
      if (outcome === 'failed') {
        setShareHint(
          'Das Teilen-Menü konnte nicht geöffnet werden. Tippe auf „Im Browser öffnen“ oder „Direkt herunterladen“.'
        );
      } else if (outcome === 'unsupported') {
        setShareHint(
          'Nutze „Im Browser öffnen“ (PDF-Ansicht mit Speichern-Symbol) oder „Direkt herunterladen“.'
        );
      }
    } finally {
      setShareBusy(false);
    }
  };

  return createPortal(
    <div
      className="wb-no-print fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yc-export-ready-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeExportReadyModal();
      }}
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#e0937a]/30 bg-[#14100f] text-[#efe7dd] shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[#e0937a]/70 to-transparent"
        />

        <div className="p-5 sm:p-6 space-y-4">
          {/* Kopfzeile */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  Export · {kindLabel}
                </p>
                <h2
                  id="yc-export-ready-title"
                  className="font-serif-elegant text-xl font-semibold text-[#f4ede3] leading-tight"
                >
                  Datei ist bereit
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={closeExportReadyModal}
              aria-label="Export-Fenster schließen"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#c4bbb0] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Datei-Info-Streifen */}
          <div className="rounded-xl border border-white/[0.08] bg-[#181311] px-3.5 py-3 space-y-1">
            {payload.titleLabel && (
              <p className="text-[11px] font-medium text-[#e0937a]/90 truncate">
                {payload.titleLabel}
              </p>
            )}
            <p className="text-xs font-medium text-[#f4ede3] break-all leading-snug">
              {payload.filename}
            </p>
            <p className="text-[11px] text-[#9b9389] tabular-nums">
              {pageLabel ? `${pageLabel} · ${sizeLabel}` : sizeLabel}
              {payload.isIOS
                ? ' · Tippe auf „Speichern / Teilen“ → „In Dateien sichern“'
                : payload.isAndroid
                  ? ' · Teilen oder lokal speichern'
                  : ''}
            </p>
          </div>

          {/* In-App-Browser Warnhinweis */}
          {payload.isInAppBrowser && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.08] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#f3c1ae]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#e0937a]" />
              <span>
                Hinweis: In-App-Browser blockieren Downloads oft. Öffne die Seite
                über das Menü in Safari (iPhone) bzw. Chrome (Android).
              </span>
            </div>
          )}

          {shareHint && (
            <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11.5px] text-[#d6cec3] leading-snug">
              {shareHint}
            </p>
          )}

          {/* Aktionen */}
          <div className="space-y-2.5 pt-0.5">
            <button
              type="button"
              onClick={handlePrimaryShare}
              disabled={shareBusy}
              className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-4 py-3 text-xs sm:text-sm font-bold text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.28)] hover:bg-[#f4ede3] transition cursor-pointer disabled:opacity-60"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>{shareBusy ? 'Menü wird geöffnet …' : 'Speichern / Teilen'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>

            <a
              href={payload.blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e0937a]/40 bg-transparent px-4 py-2.5 text-xs font-semibold text-[#f4ede3] hover:border-[#e0937a] hover:bg-[#e0937a]/10 transition"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>Im Browser öffnen</span>
            </a>

            <div className="flex justify-center pt-0.5">
              <a
                href={payload.blobUrl}
                download={payload.filename}
                className="inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-medium text-[#b8aea5] hover:text-[#e9a892] transition"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Direkt herunterladen</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ExportReadyModal;
