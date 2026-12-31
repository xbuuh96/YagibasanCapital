import React, { useMemo, useState } from 'react';
import { ChevronDown, RefreshCw, RotateCcw } from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import {
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
} from '../../dashboardTheme';
import { getCatalogAssetById } from '../catalog';
import { isAutoQuoteEligible, isAutoSpotEligible } from '../isinUtils';
import { formatBerlinTimeLabel } from '../providers/quoteProvider';
import {
  DONUT_SINGLE_ITEMS_LIMIT,
  aggregatePortfolio,
  resolveEffectiveDonutSyncMode,
} from '../portfolioMath';
import type {
  DonutSyncMode,
  PortfolioState,
  PortfolioSyncGroup,
} from '../types';
import { formatEuroDe } from './portfolioFormatters';

const SYNC_GROUP_CONFIG: readonly {
  group: PortfolioSyncGroup;
  label: string;
}[] = [
  { group: 'etfs', label: 'ETFs' },
  { group: 'einzelaktien', label: 'Einzelaktien' },
  { group: 'krypto', label: 'Krypto' },
  { group: 'edelmetalle', label: 'Edelmetalle' },
];

export interface PortfolioSyncAccordionProps {
  portfolioState: PortfolioState;
  onChangePortfolio: (nextPortfolio: PortfolioState) => void;
  onToggleSyncGroup: (group: PortfolioSyncGroup) => void;
  onUndoSync: () => void;
  lastSyncError?: string | null;
  onOpenFxEditor?: () => void;
}

export const PortfolioSyncAccordion: React.FC<PortfolioSyncAccordionProps> = ({
  portfolioState,
  onChangePortfolio,
  onToggleSyncGroup,
  onUndoSync,
  lastSyncError,
  onOpenFxEditor,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);

  const fullAgg = useMemo(
    () => aggregatePortfolio(portfolioState),
    [portfolioState]
  );

  const activeSyncedLabels = useMemo(() => {
    const list: string[] = [];
    for (const { group, label } of SYNC_GROUP_CONFIG) {
      if (portfolioState.syncGroups[group]) {
        list.push(label);
      }
    }
    return list;
  }, [portfolioState.syncGroups]);

  const anySyncActive = activeSyncedLabels.length > 0;
  const effectiveDonutMode = resolveEffectiveDonutSyncMode(portfolioState);
  const canUndoSync =
    anySyncActive && portfolioState.preSyncBackupWealthItems !== null;

  const handleSetDonutSyncMode = (nextMode: DonutSyncMode) => {
    onChangePortfolio({
      ...portfolioState,
      donutSyncMode: nextMode,
    });
  };

  const fxRateCompact = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(portfolioState.fxUsdToEur);

  const fxModeText =
    portfolioState.fxSource === 'fx'
      ? 'Auto'
      : portfolioState.fxSource === 'manual'
        ? 'Manuell'
        : 'Cache';

  const sourceStatusText = useMemo(() => {
    let usesSparcero = false;
    let usesSpot = false;
    let latestIso: string | undefined;
    let latestSparceroTradeSec: number | undefined;
    let latestSpotTradeSec: number | undefined;
    for (const pos of portfolioState.positions) {
      const asset = getCatalogAssetById(pos.catalogId);
      const isSpot = isAutoSpotEligible(pos, asset);
      const isQuote = isAutoQuoteEligible(pos, asset);
      if (!isSpot && !isQuote) continue;
      if (isSpot) usesSpot = true;
      else usesSparcero = true;
      if (pos.lastQuoteAt && (!latestIso || pos.lastQuoteAt > latestIso)) {
        latestIso = pos.lastQuoteAt;
      }
      if (
        typeof pos.lastQuoteTradeAt === 'number' &&
        Number.isFinite(pos.lastQuoteTradeAt)
      ) {
        if (isSpot) {
          if (!latestSpotTradeSec || pos.lastQuoteTradeAt > latestSpotTradeSec) {
            latestSpotTradeSec = pos.lastQuoteTradeAt;
          }
        } else if (
          !latestSparceroTradeSec ||
          pos.lastQuoteTradeAt > latestSparceroTradeSec
        ) {
          latestSparceroTradeSec = pos.lastQuoteTradeAt;
        }
      }
    }
    if (!usesSparcero && !usesSpot) return null;
    const fetchedLabel = latestIso ? formatBerlinTimeLabel(latestIso) : null;
    const parts: string[] = [];
    if (fetchedLabel) parts.push(`Abgerufen: ${fetchedLabel}`);
    if (usesSparcero && latestSparceroTradeSec) {
      parts.push(`Börse: ${formatBerlinTimeLabel(latestSparceroTradeSec)}`);
    } else if (usesSparcero) {
      parts.push('Börse: –');
    }
    if (usesSpot && latestSpotTradeSec) {
      parts.push(`Krypto/Gold: ${formatBerlinTimeLabel(latestSpotTradeSec)}`);
    } else if (usesSpot) {
      parts.push('Krypto/Gold: –');
    }
    if (usesSparcero) {
      parts.push('ca. 15 Min. verzögert');
      parts.push('Data by Sparcero');
    }
    if (usesSpot) parts.push('Spot: gold-api.com');
    return parts.join(' · ');
  }, [portfolioState.positions]);

  const statusBadge = lastSyncError
    ? {
        label: 'Abruf-Hinweis',
        cls: 'border-[#d97777]/45 bg-[#d97777]/[0.12] text-[#f0b7b7]',
      }
    : anySyncActive
      ? {
          label: `Auto-Sync: ${activeSyncedLabels.length} aktiv (${activeSyncedLabels.join(
            ', '
          )})`,
          cls: STATUS_POSITIVE.pill,
        }
      : portfolioState.positions.length > 0
        ? {
            label: `Pausiert (${portfolioState.positions.length} Pos.)`,
            cls: STATUS_HINT.pill,
          }
        : {
            label: 'Inaktiv (0 Positionen)',
            cls: 'border-white/[0.12] bg-white/[0.04] text-[#efe7dd]/65',
          };

  return (
    <div className={`wb-no-print ${SURFACE_DATA} overflow-hidden`}>
      {/* Kompakte, ruhige Kopfzeile (Mobil 1-zeilig; standardmäßig eingeklappt) */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 sm:px-5 sm:py-2.5">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex min-h-[44px] sm:min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              anySyncActive
                ? 'bg-[#7ab093]'
                : portfolioState.positions.length > 0
                  ? 'bg-[#d8a47f]'
                  : 'bg-[#efe7dd]/35'
            }`}
          />
          <RefreshCw className="hidden sm:block h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
          <span className="truncate text-xs font-semibold text-[#f4ede3] hover:text-[#e0937a] transition">
            <span className="sm:hidden">Sync &amp; Abruf · {anySyncActive ? `${activeSyncedLabels.length} aktiv` : 'pausiert'}</span>
            <span className="hidden sm:inline">Synchronisation &amp; Kursabruf</span>
          </span>
          <span
            className={`hidden sm:inline-flex shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${statusBadge.cls}`}
          >
            {statusBadge.label}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="hidden sm:inline-flex">
            <InfoTooltip
              title="Automatischer Doppelzählungs-Schutz & Donut"
              text={`Sobald du in einer Gruppe eine Position anlegst, ersetzt dein echter Depot-Stand den bisherigen Pauschalposten in „Kapitalverteilung“ automatisch 1:1 (jederzeit per Klick pausierbar oder rückgängig machbar). Bis ${DONUT_SINGLE_ITEMS_LIMIT} Positionen erscheinen deine Einzeltitel standardmäßig direkt im Donut.`}
            />
          </span>

          {canUndoSync && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUndoSync();
              }}
              aria-label="Synchronisation rückgängig machen"
              className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-[#e0937a]/45 bg-[#151312] px-2.5 sm:px-3 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Rückgängig</span>
            </button>
          )}

          <button
            type="button"
            aria-expanded={isOpen}
            aria-label="Synchronisation und Donut-Einstellungen umschalten"
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#121010] px-2 sm:px-3 text-xs font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
          >
            <span className="hidden sm:inline">Einstellungen</span>
            <ChevronDown
              className={`h-4 w-4 sm:h-3.5 sm:w-3.5 transition-transform duration-200 ${
                isOpen ? 'rotate-180 text-[#e0937a]' : 'text-[#efe7dd]/55'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Aufgeklappter Bereich */}
      {isOpen && (
        <div className="border-t border-white/[0.08] bg-[#131211] px-4 py-4 sm:px-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <span className="text-xs text-[#efe7dd]/70">
              Steuere pro Anlageklasse, welche Gruppen aus dem Depot-Tracker
              live in „Kapitalverteilung“ gespiegelt werden:
            </span>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#efe7dd]/55 mr-0.5">Im Donut:</span>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0d0c0c] p-0.5">
                <button
                  type="button"
                  onClick={() => handleSetDonutSyncMode('items')}
                  className={`min-h-[44px] sm:min-h-[32px] rounded-lg px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                    effectiveDonutMode === 'items'
                      ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  Nach Einzeltitel
                </button>
                <button
                  type="button"
                  onClick={() => handleSetDonutSyncMode('groups')}
                  className={`min-h-[44px] sm:min-h-[32px] rounded-lg px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                    effectiveDonutMode === 'groups'
                      ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  Nach Anlageklasse
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {SYNC_GROUP_CONFIG.map(({ group, label }) => {
              const isSynced = portfolioState.syncGroups[group];
              const groupEuro = fullAgg.byGroup[group];
              const isInactiveEmpty = !isSynced && groupEuro <= 0;

              return (
                <button
                  key={group}
                  type="button"
                  disabled={isInactiveEmpty}
                  title={
                    isInactiveEmpty
                      ? `Inaktiv, weil aktuell keine ${label}-Position im Depot-Tracker hinterlegt ist`
                      : isSynced
                        ? `${label}-Synchronisation pausieren`
                        : `${label}-Synchronisation aktivieren`
                  }
                  onClick={() => {
                    if (!isInactiveEmpty) onToggleSyncGroup(group);
                  }}
                  className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition tabular-nums ${
                    isInactiveEmpty
                      ? 'border-white/10 bg-[#100f0f] text-[#efe7dd]/55 opacity-45 cursor-not-allowed'
                      : isSynced
                        ? 'border-[#7ab093]/45 bg-[#7ab093]/[0.10] text-[#efe7dd] cursor-pointer'
                        : 'border-white/[0.12] bg-[#161413] text-[#efe7dd]/85 hover:border-[#e0937a]/45 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block font-semibold text-[#efe7dd] whitespace-nowrap">
                      {label}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[#efe7dd]/65 whitespace-nowrap">
                      {isSynced
                        ? `Sync aktiv · ${formatEuroDe(groupEuro)}`
                        : groupEuro > 0
                          ? `Pausiert · ${formatEuroDe(groupEuro)}`
                          : `Tracker: ${formatEuroDe(groupEuro)} · inaktiv`}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                      isSynced
                        ? STATUS_POSITIVE.pill
                        : groupEuro > 0
                          ? STATUS_HINT.pill
                          : 'border-white/15 bg-white/[0.04] text-[#efe7dd]/60'
                    }`}
                  >
                    {isSynced
                      ? 'Auto-Sync ✓'
                      : groupEuro > 0
                        ? 'Pausiert'
                        : 'Leer'}
                  </span>
                </button>
              );
            })}
          </div>

          {fullAgg.byGroup.reserve > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.10] bg-[#161413] px-3.5 py-2.5 text-xs tabular-nums">
              <div className="min-w-0">
                <span className="font-semibold text-[#efe7dd]">
                  Geldmarkt / Reserve
                </span>{' '}
                <span className="text-[11px] text-[#efe7dd]/65">
                  · Additiv aus Depot: {formatEuroDe(fullAgg.byGroup.reserve)}
                </span>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                  portfolioState.syncPausedGroups?.reserve
                    ? STATUS_HINT.pill
                    : STATUS_POSITIVE.pill
                }`}
              >
                {portfolioState.syncPausedGroups?.reserve
                  ? 'Pausiert'
                  : 'Additiv ✓'}
              </span>
            </div>
          )}

          {lastSyncError && (
            <div className="rounded-xl border border-[#d97777]/35 bg-[#d97777]/[0.08] px-3.5 py-2.5 text-xs text-[#f0b7b7]">
              <strong>Kursabruf-Hinweis:</strong> {lastSyncError}
            </div>
          )}

          {onOpenFxEditor && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#161413] px-3.5 py-2.5 text-xs">
              <span className="text-[#efe7dd]/75 tabular-nums">
                Wechselkurs: <strong className="text-[#f4ede3]">USD/EUR {fxRateCompact}&nbsp;€</strong> ({fxModeText})
              </span>
              <button
                type="button"
                onClick={onOpenFxEditor}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-white/[0.10] bg-[#110f0e] px-3 text-xs font-medium text-[#e0937a] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer whitespace-nowrap"
              >
                USD/EUR anpassen
              </button>
            </div>
          )}

          {anySyncActive && (
            <div
              className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${STATUS_POSITIVE.box}`}
            >
              <span className="min-w-0 leading-relaxed">
                <strong>Live-Synchronisation aktiv:</strong> Synchronisierte
                Depot-Gruppen ersetzen ihre bisherigen Pauschalwerte in
                „Kapitalverteilung“ und Tab 01–13 doppelzählungsfrei.
              </span>
              <button
                type="button"
                onClick={onUndoSync}
                className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 self-start sm:self-center items-center gap-1.5 rounded-lg border border-[#e0937a]/45 bg-[#151312] px-3.5 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Rückgängig</span>
              </button>
            </div>
          )}
        </div>
      )}

      {sourceStatusText && (
        <div
          data-sync-source-status="true"
          className="border-t border-white/[0.06] px-3.5 py-2 sm:px-5 text-[11px] leading-snug text-[#8a817c] tabular-nums"
        >
          {sourceStatusText}
        </div>
      )}
    </div>
  );
};
