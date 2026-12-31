import React, { useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Download, Upload, Trash2 } from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { SURFACE_LEDGER, STATUS_HINT, STATUS_CAUTION, STATUS_POSITIVE } from './dashboardTheme';

export interface WealthSnapshot {
  date: string;
  netWorth: number;
  grossAssets: number;
  debts: number;
  monthlySavings: number;
  portfolioValueEuro?: number;
  portfolioCostBasisEuro?: number;
}

export interface WealthSnapshotCardProps {
  snapshots: WealthSnapshot[];
  currentSnapshot: WealthSnapshot;
  lastBackupDate: string | null;
  onSaveSnapshot: (snap: WealthSnapshot) => void;
  onDeleteSnapshot: (date: string) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  onOpenBackupModal?: (mode?: 'overview' | 'import') => void;
}

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatDateShort = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0].slice(2)}`;
};

const formatDateFull = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

export const WealthSnapshotCard: React.FC<WealthSnapshotCardProps> = ({
  snapshots,
  currentSnapshot,
  lastBackupDate,
  onSaveSnapshot,
  onDeleteSnapshot,
  onExportBackup,
  onImportBackup,
  onOpenBackupModal,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  const sorted = useMemo(
    () =>
      [...snapshots]
        .filter((s) => s && typeof s.date === 'string' && Number.isFinite(s.netWorth))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [snapshots]
  );

  const first = sorted.length > 0 ? sorted[0] : null;
  const latest = sorted.length > 0 ? sorted[sorted.length - 1] : null;
  const deltaEuro = first && latest ? latest.netWorth - first.netWorth : 0;
  const deltaPct =
    first && Math.abs(first.netWorth) > 0
      ? (deltaEuro / Math.abs(first.netWorth)) * 100
      : null;

  const chartData = useMemo(() => {
    if (sorted.length < 2) return null;
    const width = 640;
    const height = 160;
    const padX = 16;
    const padY = 18;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;
    const values = sorted.map((s) => s.netWorth);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = rawMax - rawMin;
    const minVal = span === 0 ? rawMin - Math.max(1000, Math.abs(rawMin) * 0.1) : rawMin - span * 0.12;
    const maxVal = span === 0 ? rawMax + Math.max(1000, Math.abs(rawMax) * 0.1) : rawMax + span * 0.12;
    const denom = Math.max(1, maxVal - minVal);

    const pts = sorted.map((s, idx) => {
      const x = padX + (idx / Math.max(1, sorted.length - 1)) * innerW;
      const y = padY + (1 - (s.netWorth - minVal) / denom) * innerH;
      return { ...s, x, y };
    });

    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

    return { width, height, padY, pts, linePath, areaPath, minVal, maxVal };
  }, [sorted]);

  const handleSaveClick = () => {
    const existsToday = sorted.some((s) => s.date === currentSnapshot.date);
    onSaveSnapshot(currentSnapshot);
    setFeedback({
      tone: 'ok',
      text: existsToday
        ? `Stand vom ${formatDateFull(currentSnapshot.date)} aktualisiert (${formatEuro(currentSnapshot.netWorth)}).`
        : `Stand vom ${formatDateFull(currentSnapshot.date)} gespeichert (${formatEuro(currentSnapshot.netWorth)}).`,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportBackup(text);
      setFeedback({ tone: result.ok ? 'ok' : 'warn', text: result.message });
    };
    reader.onerror = () => {
      setFeedback({ tone: 'warn', text: 'Die Datei konnte nicht gelesen werden.' });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className={`wb-card ${SURFACE_LEDGER} p-5 sm:p-6 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Vermögensverlauf &amp; Backup
            </h2>
            <InfoTooltip
              title="Vermögensverlauf & Backup"
              text="Speichert Stichtags-Werte ausschließlich lokal in deinem Browser. Mit dem JSON-Backup sicherst du deinen kompletten Stand für einen Gerätewechsel."
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#efe7dd]/50 tabular-nums">
            <span className="whitespace-nowrap">
              Letzter Stand:{' '}
              <span className={latest ? 'font-medium text-[#efe7dd]/85' : 'text-[#efe7dd]/50'}>
                {latest ? formatDateFull(latest.date) : 'noch nie'}
              </span>
            </span>
            <span aria-hidden="true" className="text-white/20">·</span>
            <span className="whitespace-nowrap">
              Letztes Backup:{' '}
              <span className={lastBackupDate ? 'font-medium text-[#efe7dd]/85' : 'text-[#efe7dd]/50'}>
                {lastBackupDate ? formatDateFull(lastBackupDate) : 'noch nie'}
              </span>
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSaveClick}
          className={`wb-no-print inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
            sorted.length === 0
              ? 'border-[#e0937a] bg-[#e0937a] text-[#141414] hover:bg-[#efe7dd]'
              : 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414]'
          }`}
        >
          <BookmarkPlus className="h-4 w-4 shrink-0" />
          <span>Aktuellen Stand speichern</span>
        </button>
      </div>

      {/* Feedback-Leiste */}
      {feedback && (
        <div
          className={`wb-no-print rounded-xl border px-3.5 py-2 text-xs ${
            feedback.tone === 'ok'
              ? STATUS_POSITIVE.box
              : STATUS_HINT.box
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Verlaufskurve oder ruhiger Leerhinweis */}
      {sorted.length < 2 ? (
        <div className="wb-print-bg-soft text-xs text-[#efe7dd]/65 leading-relaxed">
          {sorted.length === 0 ? (
            <p>
              Speichere deinen Stand z. B. einmal im Monat – ab 2 Einträgen entsteht hier deine echte Entwicklungskurve.
            </p>
          ) : (
            <p className="tabular-nums">
              1 Eintrag gespeichert ({formatDateFull(sorted[0].date)}:{' '}
              <strong className="text-[#efe7dd]">{formatEuro(sorted[0].netWorth)}</strong>). Ab dem 2. Eintrag erscheint
              deine echte Entwicklungskurve.
            </p>
          )}
        </div>
      ) : (
        chartData && (
          <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0c0c0c] p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
              <span className="text-[#efe7dd]/70">
                Nettovermögen · {formatDateFull(sorted[0].date)} – {formatDateFull(sorted[sorted.length - 1].date)}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                  deltaEuro >= 0
                    ? STATUS_POSITIVE.pill
                    : STATUS_CAUTION.pill
                }`}
              >
                {deltaEuro >= 0 ? '+' : ''}
                {formatEuro(deltaEuro)}
                {deltaPct !== null
                  ? ` (${deltaEuro >= 0 ? '+' : ''}${new Intl.NumberFormat('de-DE', {
                      maximumFractionDigits: 1,
                    }).format(deltaPct)} %)`
                  : ''}{' '}
                seit Start
              </span>
            </div>

            <div className="flex items-stretch gap-2">
              <div className="flex flex-col justify-between py-1 text-right text-[10px] text-[#efe7dd]/50 tabular-nums shrink-0 w-16">
                <span>{formatEuro(chartData.maxVal)}</span>
                <span>{formatEuro(chartData.minVal)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="relative h-32 sm:h-40 w-full">
                  <svg
                    viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                    className="h-full w-full"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="Entwicklungskurve deines gespeicherten Nettovermögens"
                  >
                    <defs>
                      <linearGradient id="ycSnapAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e0937a" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#e0937a" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="0"
                      y1={chartData.padY}
                      x2={chartData.width}
                      y2={chartData.padY}
                      stroke="rgba(255,255,255,0.06)"
                      strokeDasharray="4 4"
                      vectorEffect="non-scaling-stroke"
                    />
                    <line
                      x1="0"
                      y1={chartData.height - chartData.padY}
                      x2={chartData.width}
                      y2={chartData.height - chartData.padY}
                      stroke="rgba(255,255,255,0.08)"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path d={chartData.areaPath} fill="url(#ycSnapAreaGrad)" />
                    <path
                      d={chartData.linePath}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  {chartData.pts.map((pt) => (
                    <span
                      key={pt.date}
                      title={`${formatDateFull(pt.date)}: ${formatEuro(pt.netWorth)}`}
                      className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#f3c1ae] bg-[#151515] shadow-[0_0_8px_rgba(224,147,122,0.45)]"
                      style={{
                        left: `${(pt.x / chartData.width) * 100}%`,
                        top: `${(pt.y / chartData.height) * 100}%`,
                      }}
                    />
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums px-1">
                  <span>{formatDateShort(sorted[0].date)}</span>
                  {sorted.length > 2 && (
                    <span>{formatDateShort(sorted[Math.floor(sorted.length / 2)].date)}</span>
                  )}
                  <span>{formatDateShort(sorted[sorted.length - 1].date)}</span>
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* Kompakte Verlaufsliste (Datum · Nettovermögen · Veränderung · Löschen) */}
      {sorted.length > 0 && (
        <div className="divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-[#0d0d0d] overflow-hidden">
          {[...sorted].reverse().map((snap, revIdx) => {
            const origIdx = sorted.length - 1 - revIdx;
            const prevSnap = origIdx > 0 ? sorted[origIdx - 1] : null;
            const stepDelta = prevSnap ? snap.netWorth - prevSnap.netWorth : null;
            return (
              <div
                key={snap.date}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs tabular-nums"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
                  <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                    {formatDateFull(snap.date)}
                  </span>
                  <span className="text-[#e0937a] font-bold whitespace-nowrap">
                    {formatEuro(snap.netWorth)}
                  </span>
                  {stepDelta === null ? (
                    <span className="text-[11px] text-[#efe7dd]/50 whitespace-nowrap">
                      Startwert
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        stepDelta >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                      }`}
                    >
                      {stepDelta >= 0 ? '+' : ''}
                      {formatEuro(stepDelta)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSnapshot(snap.date)}
                  aria-label={`Eintrag vom ${formatDateFull(snap.date)} löschen`}
                  className="wb-no-print flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg text-[#efe7dd]/45 hover:bg-[#c96a61]/10 hover:text-[#c96a61] transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Backup Export / Import */}
      <div className="wb-no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
        <p className="text-[11px] text-[#efe7dd]/60 leading-relaxed">
          Alles bleibt lokal auf deinem Gerät – sichere deinen Stand als .json-Backup für Gerätewechsel.
        </p>
        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => {
              onExportBackup();
              setFeedback({ tone: 'ok', text: 'Backup als JSON-Datei heruntergeladen.' });
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#101010] px-3 text-xs font-medium text-[#efe7dd] hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>Backup sichern</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (onOpenBackupModal) {
                onOpenBackupModal('import');
              } else {
                fileInputRef.current?.click();
              }
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#101010] px-3 text-xs font-medium text-[#efe7dd] hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>Backup laden</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
};
