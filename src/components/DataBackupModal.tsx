import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  FileJson,
  Upload,
  X,
} from 'lucide-react';
import {
  formatBackupDateDE,
  getBackupStatusMeta,
} from '../dashboard/backupEngine';
import type {
  BackupParseResult,
  BackupPreviewInfo,
} from '../dashboard/backupEngine';

export interface DataBackupModalProps<TState> {
  isOpen: boolean;
  initialMode?: 'overview' | 'import';
  lastBackupDate: string | null;
  hasUserData: boolean;
  onClose: () => void;
  onExportBackup: () => void;
  onPreviewImport: (rawJson: string) => BackupParseResult<TState>;
  onApplyImport: (preview: BackupPreviewInfo<TState>) => void;
  onOpenSelectiveReset?: () => void;
}

export function DataBackupModal<TState>({
  isOpen,
  initialMode = 'overview',
  lastBackupDate,
  hasUserData,
  onClose,
  onExportBackup,
  onPreviewImport,
  onApplyImport,
  onOpenSelectiveReset,
}: DataBackupModalProps<TState>): React.ReactElement | null {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<BackupPreviewInfo<TState> | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setErrorMsg(null);
      setPreview(null);
      setSelectedFileName(null);
      setIsDragging(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Optionaler direkter File-Picker-Trigger beim Start über „Backup importieren“
    if (initialMode === 'import') {
      const t = window.setTimeout(() => {
        fileInputRef.current?.focus();
      }, 60);
      return () => {
        window.clearTimeout(t);
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', onKeyDown);
      };
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, initialMode, onClose]);

  if (!isOpen) return null;

  const status = getBackupStatusMeta(lastBackupDate, hasUserData);

  const processFile = (file: File) => {
    setErrorMsg(null);
    setPreview(null);
    if (!file.name.toLowerCase().endsWith('.json') && file.type && file.type !== 'application/json') {
      setErrorMsg('Bitte wähle eine gültige .json-Backup-Datei aus.');
      return;
    }
    setSelectedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onPreviewImport(text);
      if (result.ok) {
        setPreview(result.preview);
        setErrorMsg(null);
      } else {
        setPreview(null);
        setErrorMsg(result.message);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Die ausgewählte Datei konnte nicht gelesen werden.');
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const totalSnapDays = preview
    ? Math.max(preview.snapshotsCount, preview.wealthSnapshotsCount)
    : 0;

  return (
    <div
      className="wb-no-print print:hidden fixed inset-0 z-[75] flex items-end sm:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Daten sichern & Backup verwalten"
      data-backup-modal="true"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-md"
      />
      <div className="relative z-10 w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-t border-x border-b-0 border-white/[0.08] sm:border sm:border-[#e0937a]/20 bg-[#14100f] text-[#f4ede3] p-5 sm:p-6 pb-[calc(1.25rem_+_env(safe-area-inset-bottom))] shadow-[0_24px_60px_rgba(0,0,0,0.82)] space-y-4">
        {/* Kopf */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/20 bg-[#181311] text-[#e0937a]">
              <Database className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                Lokale Datensicherung
              </p>
              <h3 className="font-serif-elegant text-lg font-semibold text-[#f4ede3] leading-snug">
                Backup &amp; Wiederherstellung
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Backup-Dialog schließen"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#181311] text-[#b8aea5] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Aktueller Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#181311] px-3.5 py-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold tabular-nums ${
              status.hasBackup && !status.isOverdue90 && !status.isStale30
                ? 'text-[#6fb896]'
                : 'text-[#e0937a]'
            }`}
          >
            {status.hasBackup && !status.isOverdue90 && !status.isStale30 ? (
              <Check className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{status.label}</span>
          </span>
          <span className="text-[11px] text-[#8a817c]">Alle 13 Bereiche (.json)</span>
        </div>

        {status.hint && (
          <p className="text-xs leading-relaxed text-[#b8aea5]">{status.hint}</p>
        )}

        {/* Wenn eine gültige Vorschau geladen ist: Vorschau-Ansicht vor Übernahme */}
        {preview ? (
          <div className="space-y-3.5 rounded-xl border border-[#e0937a]/20 bg-[#181311] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f4ede3]">
              <FileJson className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <span className="truncate">{selectedFileName ?? 'Backup-Datei'}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="rounded-lg border border-white/[0.08] bg-[#14100f] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[#8a817c]">
                  Export-Datum
                </p>
                <p className="mt-0.5 font-semibold text-[#f4ede3]">
                  {preview.exportedAt ? formatBackupDateDE(preview.exportedAt) : 'unbekannt'}
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#14100f] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[#8a817c]">
                  Profilname
                </p>
                <p className="mt-0.5 font-semibold text-[#f4ede3] truncate">
                  {preview.profileName || '—'}
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#14100f] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[#8a817c]">
                  Depots / Positionen
                </p>
                <p className="mt-0.5 font-semibold text-[#f4ede3]">
                  {preview.accountsCount} / {preview.positionsCount}
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-[#14100f] px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[#8a817c]">
                  Verlauf / Buchungen
                </p>
                <p className="mt-0.5 font-semibold text-[#f4ede3]">
                  {totalSnapDays} Tage · {preview.tradeEventsCount}
                </p>
              </div>
              <div className="col-span-2 rounded-lg border border-white/[0.08] bg-[#14100f] px-3 py-2 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider text-[#8a817c]">
                  Checklisten-Fortschritt (16 Module)
                </span>
                <span className="font-semibold text-[#e0937a]">
                  {preview.checklistDone} / {preview.checklistTotal}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e0937a]/20 bg-[#e0937a]/[0.06] px-3 py-2 text-[11.5px] leading-relaxed text-[#b8aea5]">
              <span>Deine aktuellen lokalen Daten werden durch dieses Backup ersetzt.</span>
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#f4ede3] underline underline-offset-2 transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 whitespace-nowrap"
              >
                <Download className="h-3 w-3 shrink-0" />
                <span>Aktuellen Stand vorher sichern</span>
              </button>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setSelectedFileName(null);
                  setErrorMsg(null);
                }}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/[0.12] bg-transparent px-4 text-xs font-medium text-[#b8aea5] hover:border-white/25 hover:text-[#f4ede3] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                Abbrechen
              </button>
              <button
                type="button"
                data-backup-confirm-btn="true"
                onClick={() => {
                  onApplyImport(preview);
                  onClose();
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#f4ede3] transition cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <Check className="h-4 w-4 shrink-0" />
                <span>Backup übernehmen</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* 1-Klick-Export */}
            <button
              type="button"
              data-backup-export-btn="true"
              onClick={onExportBackup}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#f4ede3] transition cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>Backup jetzt sichern (.json)</span>
            </button>

            {/* Drag-&-Drop-Zone / Datei-Auswahl */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border border-dashed px-4 py-5 text-center transition ${
                isDragging
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.08]'
                  : 'border-white/[0.15] bg-[#181311]/70 hover:border-[#e0937a]/40'
              }`}
            >
              <Upload className="mx-auto h-5 w-5 text-[#e0937a]" />
              <p className="mt-2 text-xs font-semibold text-[#f4ede3]">
                Backup-Datei importieren
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#b8aea5]">
                Ziehe eine <code className="text-[#f4ede3]">.json</code>-Datei hierher oder wähle sie von deinem Gerät aus. Vor dem Übernehmen siehst du eine Vorschau.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.10] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <FileJson className="h-3.5 w-3.5 shrink-0" />
                <span>Datei auswählen</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
                data-backup-file-input="true"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-backup-error="true"
                className="flex items-start gap-2 rounded-xl border border-[#d97777]/35 bg-[#d97777]/[0.10] px-3.5 py-2.5 text-xs leading-relaxed text-[#d97777]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="border-t border-white/[0.08] pt-3 space-y-2">
              <p className="text-[11px] leading-relaxed text-[#8a817c]">
                Enthält Basisdaten, Kapitalverteilung, Depots, Positionen, Kauf-/Verkauf-Buchungen, Verlaufs-Snapshots, Checkliste, Notfall-Ordner und Notizen aus allen 13 Bereichen. Alles bleibt 100&nbsp;% lokal.
              </p>
              {onOpenSelectiveReset && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    data-backup-open-reset="true"
                    onClick={onOpenSelectiveReset}
                    className="text-[11px] font-medium text-[#8a817c] hover:text-[#e0937a] transition cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                  >
                    Bereiche zurücksetzen →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
