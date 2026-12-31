import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RefreshCw, X } from 'lucide-react';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_RULE,
} from '../../dashboardTheme';
import { getCatalogAssetById } from '../catalog';
import { getLocalTodayIso } from '../../dateUtils';
import { calcPositionMetrics } from '../portfolioMath';
import type { PortfolioAccount, PortfolioPosition } from '../types';
import { AssetLogoBadge, buildPositionLogoInput } from './AssetLogoBadge';
import {
  formatDecimalForInput,
  formatEuroDe,
  formatPriceWithCurrency,
  formatSignedEuroDe,
  formatSignedPctDe,
  formatUnitsDe,
  parseFlexibleDecimal,
} from './portfolioFormatters';

export interface MonthlyUpdateModalProps {
  isOpen: boolean;
  positions: PortfolioPosition[];
  accounts: PortfolioAccount[];
  fxUsdToEur: number;
  onClose: () => void;
  onApplyUpdates: (
    updatedPositions: PortfolioPosition[],
    recordSnapshot: boolean,
    adoptedBuyInIds?: string[]
  ) => void;
}

function positionHasBuyIn(pos: PortfolioPosition): boolean {
  if (pos.inputMode === 'lumpSum') {
    return (
      typeof pos.lumpSumCostEuro === 'number' &&
      Number.isFinite(pos.lumpSumCostEuro) &&
      pos.lumpSumCostEuro > 0
    );
  }
  return (
    typeof pos.avgBuyPrice === 'number' &&
    Number.isFinite(pos.avgBuyPrice) &&
    pos.avgBuyPrice > 0
  );
}

export const MonthlyUpdateModal: React.FC<MonthlyUpdateModalProps> = ({
  isOpen,
  positions,
  accounts,
  fxUsdToEur,
  onClose,
  onApplyUpdates,
}) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);

  const wasOpenRef = useRef<boolean>(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [adoptOldAsBuyIn, setAdoptOldAsBuyIn] = useState<
    Record<string, boolean>
  >({});
  const [recordSnapshot, setRecordSnapshot] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    const initial: Record<string, string> = {};
    for (const pos of positions) {
      initial[pos.id] =
        pos.inputMode === 'units'
          ? formatDecimalForInput(pos.currentPrice, 4)
          : formatDecimalForInput(pos.lumpSumValueEuro, 2);
    }
    setDraftInputs(initial);
    setAdoptOldAsBuyIn({});
    setRecordSnapshot(true);

    const focusTimer = window.setTimeout(() => {
      const firstInput = inputRefs.current[0];
      if (firstInput) {
        firstInput.focus();
        firstInput.select();
      }
    }, 45);

    return () => {
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, positions]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const missingBuyInPositions = useMemo(
    () => positions.filter((p) => !positionHasBuyIn(p)),
    [positions]
  );

  const allMissingSelectedForBuyIn =
    missingBuyInPositions.length > 0 &&
    missingBuyInPositions.every((p) => Boolean(adoptOldAsBuyIn[p.id]));

  const handleToggleAllMissingBuyIn = () => {
    if (allMissingSelectedForBuyIn) {
      setAdoptOldAsBuyIn({});
    } else {
      const next: Record<string, boolean> = {};
      for (const p of missingBuyInPositions) {
        next[p.id] = true;
      }
      setAdoptOldAsBuyIn(next);
    }
  };

  const previewPositions = useMemo(() => {
    const todayIso = getLocalTodayIso();
    return positions.map((pos) => {
      const raw = draftInputs[pos.id] ?? '';
      const parsed = parseFlexibleDecimal(raw);
      const shouldAdoptBuyIn =
        !positionHasBuyIn(pos) && Boolean(adoptOldAsBuyIn[pos.id]);

      if (pos.inputMode === 'units') {
        const oldPrice = pos.currentPrice;
        const nextBuyPatch =
          shouldAdoptBuyIn && typeof oldPrice === 'number' && oldPrice > 0
            ? {
                avgBuyPrice: oldPrice,
                buyCurrency: pos.priceCurrency,
              }
            : {};

        if (parsed === undefined || parsed < 0) {
          return shouldAdoptBuyIn ? { ...pos, ...nextBuyPatch } : pos;
        }

        const priceChanged =
          typeof oldPrice === 'number' &&
          oldPrice > 0 &&
          Math.abs(parsed - oldPrice) > 0.000001;

        return {
          ...pos,
          ...nextBuyPatch,
          currentPrice: parsed,
          previousPrice: priceChanged ? oldPrice : pos.previousPrice,
          previousPriceCurrency: priceChanged
            ? pos.priceCurrency
            : pos.previousPriceCurrency,
          previousUnits: priceChanged ? pos.units : pos.previousUnits,
          previousUpdatedAt: priceChanged
            ? pos.lastUpdatedAt
            : pos.previousUpdatedAt,
          lastUpdatedAt: priceChanged ? todayIso : pos.lastUpdatedAt,
          priceSource: priceChanged ? ('manual' as const) : pos.priceSource,
          quoteSource: priceChanged ? ('manual' as const) : pos.quoteSource,
          dayChangePct: priceChanged ? null : pos.dayChangePct,
          quoteStatus: priceChanged ? undefined : pos.quoteStatus,
        };
      }

      const oldVal = pos.lumpSumValueEuro;
      const nextLumpBuyPatch =
        shouldAdoptBuyIn && typeof oldVal === 'number' && oldVal > 0
          ? {
              lumpSumCostEuro: oldVal,
            }
          : {};

      if (parsed === undefined || parsed < 0) {
        return shouldAdoptBuyIn ? { ...pos, ...nextLumpBuyPatch } : pos;
      }

      const lumpChanged =
        typeof oldVal === 'number' &&
        oldVal > 0 &&
        Math.abs(parsed - oldVal) > 0.005;

      return {
        ...pos,
        ...nextLumpBuyPatch,
        lumpSumValueEuro: parsed,
        previousLumpSumValueEuro: lumpChanged
          ? oldVal
          : pos.previousLumpSumValueEuro,
        previousUpdatedAt: lumpChanged
          ? pos.lastUpdatedAt
          : pos.previousUpdatedAt,
        lastUpdatedAt: lumpChanged ? todayIso : pos.lastUpdatedAt,
        priceSource: 'manual' as const,
      };
    });
  }, [positions, draftInputs, adoptOldAsBuyIn]);

  const totals = useMemo(() => {
    let oldEuro = 0;
    let newEuro = 0;
    positions.forEach((oldPos, idx) => {
      const asset = getCatalogAssetById(oldPos.catalogId);
      oldEuro += calcPositionMetrics(oldPos, asset, fxUsdToEur).marketValueEuro;
      const newPos = previewPositions[idx] ?? oldPos;
      newEuro += calcPositionMetrics(newPos, asset, fxUsdToEur).marketValueEuro;
    });
    const deltaEuro = newEuro - oldEuro;
    const deltaPct = oldEuro > 0 ? (deltaEuro / oldEuro) * 100 : 0;
    return { oldEuro, newEuro, deltaEuro, deltaPct };
  }, [positions, previewPositions, fxUsdToEur]);

  const handleApply = () => {
    const adoptedBuyInIds = positions
      .filter((p) => !positionHasBuyIn(p) && Boolean(adoptOldAsBuyIn[p.id]))
      .map((p) => p.id);
    onApplyUpdates(previewPositions, recordSnapshot, adoptedBuyInIds);
    onClose();
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="wb-no-print fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="30-Sekunden-Monats-Update"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[94vh] sm:max-h-[88vh] w-full sm:max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#e0937a]/35 bg-[#131110] text-[#efe7dd] shadow-[0_24px_70px_rgba(0,0,0,0.92)]"
      >
        {/* Kopfbereich */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              KASSENSTURZ · 30-SEKUNDEN-MONATS-UPDATE
            </p>
            <h3 className="mt-0.5 font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Alle Kurse &amp; Stände in einem Rutsch pflegen
            </h3>
            <p className="mt-0.5 text-xs text-[#efe7dd]/65">
              Mit{' '}
              <kbd className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[10px]">
                Enter
              </kbd>{' '}
              springst du direkt in die nächste Position. Dein Ø-Kaufkurs
              (Buy-in) bleibt geschützt.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Modal schließen"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#181615] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live-Summen-Leiste */}
        <div className="border-b border-white/10 bg-[#171413] px-5 py-3.5 sm:px-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#efe7dd]/65">
                Bisher:{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuroDe(totals.oldEuro)}
                </strong>
              </span>
              <span className="text-[#e0937a]">→</span>
              <span className="text-[#efe7dd]/80">
                Neu:{' '}
                <strong className="font-serif-elegant text-base sm:text-lg text-[#efe7dd]">
                  {formatEuroDe(totals.newEuro)}
                </strong>
              </span>
            </div>

            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                Math.round(totals.deltaEuro) > 0
                  ? STATUS_POSITIVE.pill
                  : Math.round(totals.deltaEuro) < 0
                    ? STATUS_CAUTION.pill
                    : 'border-white/15 bg-white/[0.05] text-[#efe7dd]/70'
              }`}
            >
              {formatSignedEuroDe(totals.deltaEuro)} (
              {formatSignedPctDe(totals.deltaPct)})
            </span>
          </div>

          {/* 1-Klick-Hilfe, falls Positionen noch keinen Buy-in haben */}
          {missingBuyInPositions.length > 0 && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                allMissingSelectedForBuyIn
                  ? STATUS_POSITIVE.box
                  : STATUS_HINT.box
              }`}
            >
              <span>
                {allMissingSelectedForBuyIn
                  ? `✓ Bisherige Kurse (${missingBuyInPositions.length}) werden beim Speichern als Buy-in hinterlegt.`
                  : `Bei ${missingBuyInPositions.length} ${
                      missingBuyInPositions.length === 1
                        ? 'Position fehlt'
                        : 'Positionen fehlt'
                    } noch der Buy-in (Einstand).`}
              </span>
              <button
                type="button"
                onClick={handleToggleAllMissingBuyIn}
                className="inline-flex min-h-[40px] sm:min-h-[32px] items-center gap-1.5 rounded-lg border border-[#e0937a]/50 bg-[#141211] px-3 text-[11px] font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 text-[#e0937a]" />
                <span>
                  {allMissingSelectedForBuyIn
                    ? 'Auswahl aufheben'
                    : 'Bisherige Kurse als Einstand setzen'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Fokus-Liste aller Positionen */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-2.5">
          {positions.map((pos, idx) => {
            const asset = getCatalogAssetById(pos.catalogId);
            const acc = accountMap.get(pos.accountId);
            const title =
              asset?.shortName ?? pos.customName ?? 'Eigene Position';
            const ticker = asset?.ticker ?? pos.customTicker ?? 'MANUELL';
            const unitSuffix =
              pos.inputMode === 'units'
                ? pos.priceCurrency === 'USD'
                  ? '$'
                  : '€'
                : '€';

            const oldDisplay =
              pos.inputMode === 'units'
                ? formatPriceWithCurrency(pos.currentPrice, pos.priceCurrency)
                : formatEuroDe(pos.lumpSumValueEuro ?? 0);

            const hasBuyIn = positionHasBuyIn(pos);
            const rowAdoptsBuyIn = !hasBuyIn && Boolean(adoptOldAsBuyIn[pos.id]);

            return (
              <div
                key={pos.id}
                className={`${SURFACE_DATA} flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AssetLogoBadge
                    asset={buildPositionLogoInput(pos, asset)}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs sm:text-sm font-semibold text-[#efe7dd]">
                        {title}
                      </span>
                      <span className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold text-[#e0937a] tabular-nums">
                        {ticker}
                      </span>
                      {acc && (
                        <span className="text-[10.5px] text-[#efe7dd]/55">
                          · {acc.name}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#efe7dd]/60 tabular-nums">
                      {pos.inputMode === 'units'
                        ? `${formatUnitsDe(
                            pos.units
                          )} Stk. · Bisheriger Kurs: ${oldDisplay}`
                        : `Pauschalwert · Bisher: ${oldDisplay}`}
                      {hasBuyIn &&
                        pos.inputMode === 'units' &&
                        pos.avgBuyPrice !== undefined && (
                          <span className="text-[#efe7dd]/45">
                            {' '}
                            · Buy-in:{' '}
                            {formatPriceWithCurrency(
                              pos.avgBuyPrice,
                              pos.buyCurrency
                            )}
                          </span>
                        )}
                    </p>
                    {!hasBuyIn && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdoptOldAsBuyIn((prev) => ({
                            ...prev,
                            [pos.id]: !prev[pos.id],
                          }))
                        }
                        className={`mt-1 inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition cursor-pointer ${
                          rowAdoptsBuyIn
                            ? STATUS_POSITIVE.pill
                            : 'border-[#d8a47f]/35 bg-[#d8a47f]/10 text-[#d8a47f] hover:border-[#e0937a]'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        <span>
                          {rowAdoptsBuyIn
                            ? `Buy-in wird auf ${oldDisplay} gesetzt`
                            : 'Bisherigen Kurs als Buy-in setzen'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 sm:w-48 shrink-0">
                  <span className="sr-only">
                    Neuer Kurs oder Wert für {title}
                  </span>
                  <div className="relative w-full">
                    <input
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="decimal"
                      aria-label={`Neuer Kurs oder Wert für ${title}`}
                      value={draftInputs[pos.id] ?? ''}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        setDraftInputs((prev) => ({
                          ...prev,
                          [pos.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const nextEl = inputRefs.current[idx + 1];
                          if (nextEl) {
                            nextEl.focus();
                            nextEl.select();
                          } else {
                            submitButtonRef.current?.focus();
                          }
                        }
                      }}
                      placeholder="Neuer Kurs / Wert"
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-9 text-sm font-semibold tabular-nums text-[#efe7dd] outline-none transition focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-[#efe7dd]/55">
                      {unitSuffix}
                    </span>
                  </div>
                </label>
              </div>
            );
          })}

          {/* Gestylte Quiet-Luxury-Kupfer-Checkbox für Vermögensverlauf-Snapshot */}
          <button
            type="button"
            role="checkbox"
            aria-checked={recordSnapshot}
            onClick={() => setRecordSnapshot((prev) => !prev)}
            className={`${SURFACE_RULE} mt-2 flex min-h-[48px] w-full items-center gap-3 px-3.5 py-2.5 text-left text-xs text-[#efe7dd]/90 hover:border-[#e0937a]/45 transition cursor-pointer select-none`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                recordSnapshot
                  ? 'border-[#e0937a] bg-[#e0937a] text-[#141414]'
                  : 'border-white/25 bg-[#0b0b0b] text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5 stroke-[2.8]" />
            </span>
            <span>
              Auch als neuen Punkt im <strong>Vermögensverlauf (Tab 01)</strong>{' '}
              speichern
            </span>
          </button>
        </div>

        {/* Fußzeile */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#151312] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#0e0d0d] px-4 text-xs font-semibold text-[#efe7dd]/80 hover:text-[#efe7dd] transition cursor-pointer"
          >
            Abbrechen
          </button>
          <button
            ref={submitButtonRef}
            type="button"
            onClick={handleApply}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#e0937a] px-5 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <Check className="h-4 w-4 -ml-1" />
            <span>Alle Kurse übernehmen</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
