import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  Download,
  Lock,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  ResetSectionDescriptor,
  ResetSectionId,
} from '../dashboard/resetEngine';

export interface SelectiveResetModalProps {
  isOpen: boolean;
  sections: readonly ResetSectionDescriptor[];
  onClose: () => void;
  /**
   * Führt das Zurücksetzen der gewählten Bereiche aus.
   * Wenn `downloadBackupFirst` true ist, muss zuerst der Backup-Export ausgeführt werden —
   * schlägt dieser fehl, bricht das Modal ab und löscht nichts!
   */
  onConfirmReset: (
    selectedIds: ResetSectionId[],
    opts: { downloadBackupFirst: boolean }
  ) => { ok: boolean; errorMessage?: string };
}

export const SelectiveResetModal: React.FC<SelectiveResetModalProps> = ({
  isOpen,
  sections,
  onClose,
  onConfirmReset,
}) => {
  const [selected, setSelected] = useState<Set<ResetSectionId>>(new Set());
  const [downloadBackupFirst, setDownloadBackupFirst] = useState<boolean>(true);
  const [confirmText, setConfirmText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelected(new Set());
      setDownloadBackupFirst(true);
      setConfirmText('');
      setErrorMsg(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Capture-Phase, damit Escape zuerst NUR das obere Reset-Modal schließt
    // (z. B. wenn es über DataBackupModal geöffnet wurde).
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen, onClose]);

  const tabSections = useMemo(
    () => sections.filter((s) => s.group === 'tabs'),
    [sections]
  );
  const extraSections = useMemo(
    () => sections.filter((s) => s.group === 'extras'),
    [sections]
  );

  const selectedList = useMemo(() => Array.from(selected), [selected]);
  const isWordValid = confirmText.trim().toUpperCase() === 'ZURÜCKSETZEN';
  const canSubmit = selectedList.length > 0 && isWordValid;

  if (!isOpen || typeof document === 'undefined') return null;

  const toggleId = (id: ResetSectionId) => {
    setErrorMsg(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectWithData = () => {
    setErrorMsg(null);
    const next = new Set<ResetSectionId>();
    for (const sec of sections) {
      if (!sec.isDerivedOnly && sec.hasData) {
        next.add(sec.id);
      }
    }
    setSelected(next);
  };

  const handleClearSelection = () => {
    setErrorMsg(null);
    setSelected(new Set());
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    setErrorMsg(null);
    const res = onConfirmReset(selectedList, { downloadBackupFirst });
    if (!res.ok) {
      setErrorMsg(
        res.errorMessage ??
          'Backup-Export fehlgeschlagen. Aus Sicherheitsgründen wurden keine Daten gelöscht.'
      );
      return;
    }
    onClose();
  };

  const renderRow = (sec: ResetSectionDescriptor) => {
    const isChecked = selected.has(sec.id);
    const isDisabled = Boolean(sec.isDerivedOnly);
    const showFundamentNote =
      sec.id === 'fundament' &&
      sec.dependencyHint &&
      (!selected.has('depot') || !selected.has('immobilie'));
    const showDepNote =
      sec.id !== 'fundament' && sec.dependencyHint && isChecked;

    return (
      <div
        key={sec.id}
        className={`rounded-xl border px-3 py-2.5 transition ${
          isDisabled
            ? 'border-white/[0.06] bg-[#100e0d]/70 opacity-60'
            : isChecked
              ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.07]'
              : 'border-white/[0.08] bg-[#181311]/75 hover:border-white/20'
        }`}
      >
        <label
          className={`flex items-start gap-2.5 ${
            isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          <input
            type="checkbox"
            checked={isChecked}
            disabled={isDisabled}
            data-reset-checkbox={sec.id}
            onChange={() => {
              if (!isDisabled) toggleId(sec.id);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#e0937a] cursor-pointer disabled:cursor-not-allowed"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span className="text-xs font-semibold text-[#f4ede3] leading-snug">
                {sec.num && (
                  <span className="mr-1.5 font-semibold text-[#e0937a] tabular-nums">
                    {sec.num}
                  </span>
                )}
                {sec.label}
              </span>
              {sec.isDerivedOnly ? (
                <span className="text-[10px] text-[#8a817c]">
                  automatisch berechnet
                </span>
              ) : sec.hasData ? (
                <span className="rounded-full border border-[#e0937a]/25 bg-[#e0937a]/[0.08] px-1.5 py-0.2 text-[9.5px] font-medium text-[#e0937a]">
                  Daten
                </span>
              ) : (
                <span className="text-[10px] text-[#8a817c]">Standard</span>
              )}
            </div>
            <p className="text-[11px] leading-snug text-[#b8aea5] tabular-nums">
              {sec.summary}
              {sec.maskedValueLabel && (
                <>
                  {' · '}
                  <span className="yc-privacy-masked text-[#f4ede3]/90">
                    {sec.maskedValueLabel}
                  </span>
                </>
              )}
            </p>
            {(showFundamentNote || showDepNote) && (
              <p className="pt-0.5 text-[10.5px] leading-snug text-[#d8a47f]">
                {sec.dependencyHint}
              </p>
            )}
          </div>
        </label>
      </div>
    );
  };

  return createPortal(
    <div
      className="wb-no-print print:hidden fixed inset-0 z-[120] flex items-end sm:items-center justify-center font-['Montserrat',sans-serif]"
      role="dialog"
      aria-modal="true"
      aria-label="Bereiche gezielt zurücksetzen"
      data-selective-reset-modal="true"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
      />
      <div className="relative z-10 flex w-full sm:max-w-xl max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border-t border-x border-b-0 border-white/[0.08] sm:border sm:border-[#e0937a]/20 bg-[#14100f] text-[#f4ede3] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        {/* Kopf (fix) */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-white/[0.08] px-5 pt-5 pb-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/25 bg-[#181311] text-[#e0937a]">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                Sicherheits-Center
              </p>
              <h3 className="font-serif-elegant text-lg font-semibold text-[#f4ede3] leading-snug">
                Bereiche zurücksetzen
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zurücksetzen-Dialog schließen"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#181311] text-[#b8aea5] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollbarer Mittelteil */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <p className="text-[#8a817c]">
              Nur einen einzelnen Titel entfernen? Das geht einzeln per Papierkorb in{' '}
              <strong className="text-[#b8aea5]">02 Depot</strong>.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                data-reset-select-all-data="true"
                onClick={handleSelectWithData}
                className="text-[#e0937a] hover:text-[#f4ede3] underline underline-offset-2 transition cursor-pointer border-0 bg-transparent p-0 font-medium"
              >
                Alle mit Daten auswählen
              </button>
              <button
                type="button"
                data-reset-clear-selection="true"
                onClick={handleClearSelection}
                className="text-[#b8aea5] hover:text-[#f4ede3] transition cursor-pointer border-0 bg-transparent p-0"
              >
                Auswahl leeren
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a817c]">
              Bereiche 01–13
            </p>
            <div className="space-y-1.5">{tabSections.map(renderRow)}</div>
          </div>

          <div className="space-y-1.5 pt-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a817c]">
              Profil &amp; Extras
            </p>
            <div className="space-y-1.5">{extraSections.map(renderRow)}</div>
            <p className="flex items-center gap-1.5 pt-1 text-[10.5px] text-[#8a817c]">
              <Lock className="h-3 w-3 shrink-0 text-[#e0937a]/70" />
              <span>
                Das <strong className="text-[#b8aea5]">Sperren</strong>-Passwort bleibt beim Zurücksetzen unangetastet.
              </span>
            </p>
          </div>
        </div>

        {/* Fixierte Sicherheits-Bremse unten */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#110e0d] px-5 py-4 sm:px-6 pb-[calc(1rem_+_env(safe-area-inset-bottom))] space-y-3">
          <p className="text-xs text-[#b8aea5] tabular-nums">
            <strong
              className={
                selectedList.length > 0 ? 'text-[#e0937a]' : 'text-[#f4ede3]'
              }
            >
              {selectedList.length}{' '}
              {selectedList.length === 1
                ? 'ausgewählter Bereich wird'
                : 'ausgewählte Bereiche werden'}
            </strong>{' '}
            unwiderruflich zurückgesetzt.
          </p>

          <label className="flex items-center gap-2 text-[11.5px] text-[#f4ede3]/90 cursor-pointer">
            <input
              type="checkbox"
              checked={downloadBackupFirst}
              data-reset-backup-checkbox="true"
              onChange={(e) => {
                setErrorMsg(null);
                setDownloadBackupFirst(e.target.checked);
              }}
              className="h-4 w-4 shrink-0 rounded accent-[#e0937a] cursor-pointer"
            />
            <span className="inline-flex items-center gap-1.5 leading-snug">
              <Download className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>Vor dem Löschen automatisch vollständiges Backup (.json) herunterladen</span>
            </span>
          </label>

          <div className="space-y-1">
            <label
              htmlFor="yc-reset-confirm-input"
              className="block text-[11px] text-[#b8aea5]"
            >
              Tippe <strong className="text-[#f4ede3] tracking-wider">ZURÜCKSETZEN</strong> zur Bestätigung
            </label>
            <input
              id="yc-reset-confirm-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={confirmText}
              data-reset-confirm-input="true"
              placeholder="ZURÜCKSETZEN"
              onChange={(e) => {
                setErrorMsg(null);
                setConfirmText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs font-semibold tracking-wide text-[#f4ede3] placeholder:text-[#8a817c]/55 outline-none focus:border-[#e0937a]"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              data-reset-error="true"
              className="flex items-start gap-2 rounded-xl border border-[#d97777]/35 bg-[#d97777]/[0.10] px-3 py-2 text-[11.5px] leading-snug text-[#d97777]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/[0.12] bg-transparent px-4 text-xs font-medium text-[#b8aea5] hover:border-white/25 hover:text-[#f4ede3] transition cursor-pointer"
            >
              Abbrechen
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              data-reset-confirm-btn="true"
              onClick={handleSubmit}
              className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
                canSubmit
                  ? 'bg-[#e0937a] text-[#141414] hover:bg-[#f4ede3] cursor-pointer border-0'
                  : 'border border-white/10 bg-white/[0.05] text-[#8a817c] cursor-not-allowed'
              }`}
            >
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>
                {selectedList.length > 0
                  ? `${selectedList.length} ${selectedList.length === 1 ? 'Bereich' : 'Bereiche'} zurücksetzen`
                  : 'Zurücksetzen'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
