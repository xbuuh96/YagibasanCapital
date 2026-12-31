import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  FileText,
  Layers,
  Newspaper,
  Pencil,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_RULE,
} from '../../dashboardTheme';
import { getUcitsAlternatives } from '../catalog';
import { aggregatePortfolio, calcPositionMetrics } from '../portfolioMath';
import {
  computeNextTypicalMonth,
  getAssetNewsAndEvents,
} from '../providers/newsProvider';
import type {
  CatalogAsset,
  PortfolioAccount,
  PortfolioPosition,
  PortfolioSavingsPlanTemplate,
  PortfolioState,
  PortfolioTransaction,
} from '../types';
import { computePortfolioXRay } from '../xrayEngine';
import { AssetLedgerTab } from './AssetLedgerTab';
import { AssetLogoBadge, buildPositionLogoInput } from './AssetLogoBadge';
import { SinglePositionNewsSection } from './PortfolioNewsCard';
import {
  WEALTH_GROUP_LABELS,
  formatEuroDe,
  formatIsoDateDe,
  formatMonthsListDe,
  formatPctDe,
  formatPriceWithCurrency,
  formatSignedEuroDe,
  formatSignedPctDe,
  formatUnitsDe,
} from './portfolioFormatters';

export type AssetDetailTabId = 'stammdaten' | 'buchungen' | 'xray' | 'news';

export interface AssetDetailDrawerProps {
  isOpen: boolean;
  position: PortfolioPosition | null;
  asset?: CatalogAsset;
  account?: PortfolioAccount;
  fxUsdToEur: number;
  portfolioState?: PortfolioState;
  initialTab?: AssetDetailTabId;
  onUpdatePositionNote?: (positionId: string, nextNote: string) => void;
  onApplyLedgerChange?: (nextState: {
    transactions: PortfolioTransaction[];
    positions?: PortfolioPosition[];
    savingsPlans?: PortfolioSavingsPlanTemplate[];
    toastMessage: string;
  }) => void;
  onClose: () => void;
  onEditPosition: (position: PortfolioPosition) => void;
  onDeletePosition?: (position: PortfolioPosition) => void;
}

const REPLICATION_LABELS: Record<'physical' | 'sampling' | 'swap', string> = {
  physical: 'Physisch (vollständig)',
  sampling: 'Physisch (optimiertes Sampling)',
  swap: 'Synthetisch (Swap-basiert)',
};

const REGION_LABELS_DE: Record<string, string> = {
  us: 'USA',
  europe: 'Europa',
  em: 'Schwellenländer',
  japan: 'Japan',
  pacificExJapan: 'Pazifik ex Japan',
  other: 'Sonstige Regionen',
};

const SECTOR_LABELS_DE: Record<string, string> = {
  tech: 'Technologie / IT',
  financials: 'Finanzen',
  healthcare: 'Gesundheit',
  consumer: 'Konsumgüter',
  industrials: 'Industrie',
  communication: 'Kommunikation',
  energy: 'Energie',
  realEstate: 'Immobilien / REITs',
  materials: 'Grundstoffe',
  utilities: 'Versorger',
  other: 'Weitere Sektoren',
};

export const AssetDetailDrawer: React.FC<AssetDetailDrawerProps> = ({
  isOpen,
  position,
  asset,
  account,
  fxUsdToEur,
  portfolioState,
  initialTab = 'stammdaten',
  onUpdatePositionNote,
  onApplyLedgerChange,
  onClose,
  onEditPosition,
  onDeletePosition,
}) => {
  const [activeTab, setActiveTab] = useState<AssetDetailTabId>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, position?.id, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const metrics = useMemo(() => {
    if (!position) return null;
    return calcPositionMetrics(
      position,
      asset,
      fxUsdToEur,
      portfolioState?.transactions
    );
  }, [position, asset, fxUsdToEur, portfolioState?.transactions]);

  const newsAndEvents = useMemo(() => {
    if (!position) return null;
    if (asset) {
      const effectiveAsset = {
        ...asset,
        distPolicy: position.overrideDistPolicy ?? asset.distPolicy,
        dividendMonths:
          position.overrideDividendMonths &&
          position.overrideDividendMonths.length > 0
            ? position.overrideDividendMonths
            : asset.dividendMonths,
      };
      return getAssetNewsAndEvents(effectiveAsset);
    }
    const syntheticName = position.customName ?? 'Eigene Position';
    const syntheticTicker = position.customTicker ?? '';
    return getAssetNewsAndEvents({
      name: syntheticName,
      shortName: syntheticName,
      ticker: syntheticTicker,
      isin: position.customIsin,
      kind:
        position.wealthGroup === 'etfs'
          ? 'etf_ucits'
          : position.wealthGroup === 'krypto'
            ? 'crypto'
            : position.wealthGroup === 'edelmetalle'
              ? 'metal'
              : 'stock_eu',
      distPolicy:
        position.overrideDistPolicy ??
        (position.wealthGroup === 'etfs' ? 'acc' : 'none'),
      dividendMonths: position.overrideDividendMonths,
      typicalEarningsMonths: undefined,
      irUrl: undefined,
    });
  }, [position, asset]);

  const ucitsAlternatives = useMemo(
    () => (asset ? getUcitsAlternatives(asset) : []),
    [asset]
  );

  const depotLookThrough = useMemo(() => {
    if (!portfolioState || !position || !metrics) return null;
    const agg = aggregatePortfolio(portfolioState);
    const xray = computePortfolioXRay(portfolioState);
    const depotSharePct =
      agg.totalValueEuro > 0
        ? (metrics.marketValueEuro / agg.totalValueEuro) * 100
        : 0;
    const tickerUpper = (
      asset?.ticker ??
      position.customTicker ??
      ''
    )
      .trim()
      .toUpperCase();
    const matchedHolding =
      xray.allHoldings.find(
        (h) =>
          (asset?.id && h.catalogId === asset.id) ||
          (tickerUpper.length > 0 && h.ticker.toUpperCase() === tickerUpper)
      ) ?? null;
    return {
      totalDepotEuro: agg.totalValueEuro,
      depotSharePct,
      matchedHolding,
      maxSingleStockPct: portfolioState.ipsMaxSingleStockPct || 10,
    };
  }, [portfolioState, position, asset, metrics]);

  if (!isOpen || !position || !metrics || typeof document === 'undefined') {
    return null;
  }

  const displayName =
    asset?.name ?? position.customName ?? 'Eigene Depot-Position';
  const displayTicker = asset?.ticker ?? position.customTicker ?? 'MANUELL';
  const displayIsin = position.isin ?? asset?.isin ?? position.customIsin;
  const displayWkn = asset?.wkn;
  const isVerified = asset?.dataQuality === 'verified';
  const isEtf = asset
    ? asset.kind === 'etf_ucits' || asset.kind === 'etf_us'
    : position.wealthGroup === 'etfs';
  const hasExplicitTd =
    typeof position.overrideTdPct === 'number' ||
    typeof asset?.tdPct === 'number';
  const activeDivMonths =
    position.overrideDividendMonths && position.overrideDividendMonths.length > 0
      ? position.overrideDividendMonths
      : asset?.dividendMonths;
  const nextDivHint =
    metrics.effectiveDistPolicy === 'dist'
      ? computeNextTypicalMonth(activeDivMonths)
      : null;

  const yocPct =
    metrics.costBasisEuro !== null &&
    metrics.costBasisEuro > 0 &&
    metrics.expectedAnnualDividendEuro > 0
      ? (metrics.expectedAnnualDividendEuro / metrics.costBasisEuro) * 100
      : null;

  const regionEntries = asset?.regions
    ? Object.entries(asset.regions)
        .filter(([, v]) => typeof v === 'number' && v > 0)
        .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    : [];

  const sectorEntries = asset?.sectors
    ? Object.entries(asset.sectors)
        .filter(([, v]) => typeof v === 'number' && v > 0)
        .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    : [];

  return createPortal(
    <div
      className="wb-no-print fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Wertpapier-Details: ${displayName}`}
    >
      <style>{`
        .yc-detail-modal-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(224, 147, 122, 0.35) #111111;
        }
        .yc-detail-modal-scroll::-webkit-scrollbar {
          width: 8px;
        }
        .yc-detail-modal-scroll::-webkit-scrollbar-track {
          background: #111111;
          border-radius: 9999px;
        }
        .yc-detail-modal-scroll::-webkit-scrollbar-thumb {
          background: rgba(224, 147, 122, 0.35);
          border-radius: 9999px;
        }
        .yc-detail-modal-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(224, 147, 122, 0.55);
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] sm:max-h-[88vh] w-full max-w-3xl flex-col rounded-t-2xl sm:rounded-2xl border border-[#e0937a]/35 bg-[#121010] text-[#efe7dd] shadow-[0_25px_70px_rgba(0,0,0,0.92)]"
      >
        {/* Kopfbereich */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-6">
          <div className="flex items-start gap-3 min-w-0">
            <AssetLogoBadge
              asset={buildPositionLogoInput(position, asset)}
              size="lg"
              className="mt-0.5"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2 py-0.5 text-[10.5px] font-bold text-[#e0937a] tabular-nums">
                  {displayTicker}
                </span>
                {account && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-[#171514] px-2 py-0.5 text-[10px] text-[#efe7dd]/80">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: account.color }}
                    />
                    <span>{account.name}</span>
                  </span>
                )}
                {isVerified ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_POSITIVE.pill}`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    <span>Geprüfte Kern-Daten</span>
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_HINT.pill}`}
                  >
                    <span>Editierbare Basisdaten</span>
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd] leading-snug">
                {displayName}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#efe7dd]/60 tabular-nums">
                {[
                  displayIsin ? `ISIN ${displayIsin}` : null,
                  displayWkn ? `WKN ${displayWkn}` : null,
                  `Stand: ${
                    asset?.dataStand ?? formatIsoDateDe(position.lastUpdatedAt)
                  }`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Details schließen"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#181615] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 klare interne Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-[#151312] px-4 py-2.5 sm:px-6">
          {(
            [
              {
                id: 'stammdaten' as const,
                label: 'Stammdaten',
                Icon: FileText,
              },
              ...(portfolioState && onApplyLedgerChange
                ? [
                    {
                      id: 'buchungen' as const,
                      label: 'Buchungen & Tranchen',
                      Icon: BookOpen,
                    },
                  ]
                : []),
              {
                id: 'xray' as const,
                label: 'Top-10 & X-Ray',
                Icon: Layers,
              },
              {
                id: 'news' as const,
                label: 'Termine & News',
                Icon: Newspaper,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#111010] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#e0937a]" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollbarer Inhalt */}
        <div className="yc-detail-modal-scroll flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-5">
          {/* ================= TAB 1: STAMMDATEN ================= */}
          {activeTab === 'stammdaten' && (
            <>
              {asset?.isUsDomiciledPriipsWarning && (
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${STATUS_HINT.box}`}
                >
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>US-Domizil (PRIIPs / KID-Hinweis)</span>
                  </p>
                  <p className="text-[#efe7dd]/80 leading-relaxed">
                    US-domizilierte ETFs sind für Privatanleger in der EU meist
                    nicht regulär über Sparpläne handelbar.
                    {ucitsAlternatives.length > 0 &&
                      ` Geprüfte UCITS-Alternativen: ${ucitsAlternatives
                        .map((alt) => `${alt.shortName} (${alt.ticker})`)
                        .join(', ')}.`}
                  </p>
                </div>
              )}

              {/* Positions-Zusammenfassung */}
              <div className={`${SURFACE_DATA} p-4 space-y-3`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/55">
                      Deine Position {account ? `· ${account.name}` : ''}
                    </p>
                    <p className="yc-privacy-masked mt-1 font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd] tabular-nums">
                      {formatEuroDe(metrics.marketValueEuro)}
                    </p>
                  </div>
                  {metrics.hasKnownCostBasis &&
                    metrics.unrealizedGainEuro !== null &&
                    metrics.unrealizedGainPct !== null && (
                      <span
                        className={`yc-privacy-masked rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                          metrics.unrealizedGainEuro >= 0
                            ? STATUS_POSITIVE.pill
                            : STATUS_CAUTION.pill
                        }`}
                      >
                        {formatSignedEuroDe(metrics.unrealizedGainEuro)} (
                        {formatSignedPctDe(metrics.unrealizedGainPct)})
                      </span>
                    )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-t border-white/10 pt-3 text-xs tabular-nums">
                  <div>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Bestand / Kurs
                    </span>
                    <strong className="yc-privacy-masked mt-0.5 block text-[#efe7dd]">
                      {position.inputMode === 'units'
                        ? `${formatUnitsDe(
                            position.units
                          )} × ${formatPriceWithCurrency(
                            position.currentPrice,
                            position.priceCurrency
                          )}`
                        : 'Pauschalbetrag'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Einstand gesamt
                    </span>
                    <strong className="yc-privacy-masked mt-0.5 block text-[#efe7dd]">
                      {metrics.costBasisEuro !== null
                        ? formatEuroDe(metrics.costBasisEuro)
                        : '–'}
                    </strong>
                    {position.firstBuyDate && (
                      <span className="block text-[10px] text-[#efe7dd]/50">
                        seit {formatIsoDateDe(position.firstBuyDate)}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Erw. Ausschüttung
                    </span>
                    <strong className="yc-privacy-masked mt-0.5 block text-[#e0937a]">
                      {metrics.expectedAnnualDividendEuro > 0
                        ? `ca. ${formatEuroDe(
                            metrics.expectedAnnualDividendEuro
                          )} / J.`
                        : '0 € (thesaurierend / keine)'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Div.-Rendite / YoC
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {metrics.effectiveDividendYieldPct > 0
                        ? `ca. ${formatPctDe(
                            metrics.effectiveDividendYieldPct,
                            2,
                            2
                          )} p. a.`
                        : '0,00 %'}
                    </strong>
                    {yocPct !== null && (
                      <span className="block text-[10px] text-[#e0937a]">
                        YoC: ca. {formatPctDe(yocPct, 2, 2)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Stammdaten-Grid */}
              <div className="space-y-2.5">
                <h4 className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                  Stammdaten &amp; Modell-Annahmen
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs tabular-nums">
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Anlagegruppe
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {WEALTH_GROUP_LABELS[position.wealthGroup]}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Anbieter / Land
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd] truncate">
                      {[asset?.provider, asset?.country]
                        .filter(Boolean)
                        .join(' · ') || 'Individuell'}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Sektor / Fokus
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd] truncate">
                      {asset?.sector ?? (isEtf ? 'Breiter Marktindex' : '–')}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Währung (Fonds / Kurs)
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {asset?.currency ?? position.priceCurrency} /{' '}
                      {position.priceCurrency}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      TER (laufende Kosten)
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {isEtf || metrics.effectiveTerPct > 0
                        ? `${formatPctDe(metrics.effectiveTerPct, 2, 2)} p. a.`
                        : '0,00 % (Direktanlage)'}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      TD (hist. Tracking Diff.)
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {hasExplicitTd
                        ? `${formatPctDe(metrics.effectiveTdPct, 2, 2)} p. a.`
                        : isEtf
                          ? '– (optional editierbar)'
                          : '–'}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Ertragsverwendung
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {metrics.effectiveDistPolicy === 'acc'
                        ? 'Thesaurierend (Acc)'
                        : metrics.effectiveDistPolicy === 'dist'
                          ? `Ausschüttend (Dist${
                              metrics.effectiveDividendYieldPct > 0
                                ? ` · ca. ${formatPctDe(
                                    metrics.effectiveDividendYieldPct,
                                    2,
                                    2
                                  )}`
                                : ''
                            })`
                          : 'Keine Ausschüttung'}
                    </strong>
                  </div>
                  <div className={`sm:col-span-2 ${SURFACE_RULE} p-3`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Replikation / Bestandteile
                    </span>
                    <strong className="mt-0.5 block text-[#efe7dd]">
                      {asset?.replication
                        ? REPLICATION_LABELS[asset.replication]
                        : asset?.holdingsCount
                          ? `${new Intl.NumberFormat('de-DE').format(
                              asset.holdingsCount
                            )} Werte`
                          : 'Direktanlage'}
                      {asset?.holdingsCount && asset?.replication
                        ? ` · ${new Intl.NumberFormat('de-DE').format(
                            asset.holdingsCount
                          )} Titel${
                            asset.holdingsStand
                              ? ` (${asset.holdingsStand})`
                              : ''
                          }`
                        : ''}
                    </strong>
                  </div>
                  <div className={`sm:col-span-2 lg:col-span-3 ${SURFACE_RULE} p-3`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] text-[#efe7dd]/55">
                        Konservative Modell-Rendite (Projektion)
                      </span>
                      <strong className="text-sm text-[#e0937a]">
                        {formatPctDe(metrics.effectiveExpectedReturnPct, 1, 1)}{' '}
                        p. a.
                      </strong>
                    </div>
                    <p className="mt-1 text-[11px] text-[#efe7dd]/60 leading-relaxed">
                      Vorsichtige Langfrist-Annahme für Tab 07 (Projektion) —
                      historische 1J-/5J-/10J-Kursrallyes werden bewusst niemals
                      automatisch fortgeschrieben.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ================= TAB 2: TOP-10 & X-RAY ================= */}
          {activeTab === 'xray' && (
            <div className="space-y-4 tabular-nums">
              {/* Depot-Gewicht & Look-Through-Überschneidung */}
              {depotLookThrough && (
                <div className={`${SURFACE_DATA} p-4 space-y-2.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                      Einordnung in deinem Gesamt-Depot
                    </span>
                    <span className="rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#e0937a]">
                      Direktgewicht: ca.{' '}
                      {formatPctDe(depotLookThrough.depotSharePct, 1, 1)}
                    </span>
                  </div>

                  {!isEtf && depotLookThrough.matchedHolding ? (
                    <div className="space-y-1.5 text-xs text-[#efe7dd]/80 leading-relaxed">
                      <p>
                        Durchleuchtetes Gesamtgewicht im Depot (Direktbestand +
                        ETF-Anteile):{' '}
                        <strong className="text-[#efe7dd]">
                          ca.{' '}
                          {formatPctDe(
                            depotLookThrough.matchedHolding.totalPct,
                            2,
                            2
                          )}{' '}
                          (
                          <span className="yc-privacy-masked">
                            {formatEuroDe(
                              depotLookThrough.matchedHolding.totalEuro
                            )}
                          </span>
                          )
                        </strong>{' '}
                        — davon{' '}
                        {formatPctDe(
                          depotLookThrough.matchedHolding.directPct,
                          2,
                          2
                        )}{' '}
                        direkt und{' '}
                        {formatPctDe(
                          depotLookThrough.matchedHolding.viaEtfPct,
                          2,
                          2
                        )}{' '}
                        indirekt über deine ETFs (Obergrenze:{' '}
                        {depotLookThrough.maxSingleStockPct} %).
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#efe7dd]/70 leading-relaxed">
                      Diese Position macht{' '}
                      <strong className="yc-privacy-masked text-[#efe7dd]">
                        {formatEuroDe(metrics.marketValueEuro)}
                      </strong>{' '}
                      von insgesamt{' '}
                      <strong className="yc-privacy-masked text-[#efe7dd]">
                        {formatEuroDe(depotLookThrough.totalDepotEuro)}
                      </strong>{' '}
                      in deinem Depot-Tracker aus.
                    </p>
                  )}
                </div>
              )}

              {/* Top-10 Index-Positionen bei ETFs */}
              {asset?.topHoldings && asset.topHoldings.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                      <Layers className="h-3.5 w-3.5" />
                      <span>Top-Positionen im Index</span>
                    </h4>
                    {asset.holdingsStand && (
                      <span className="text-[10.5px] text-[#efe7dd]/55">
                        Stand: {asset.holdingsStand}
                      </span>
                    )}
                  </div>
                  <div className={`${SURFACE_DATA} p-4 space-y-2.5`}>
                    {asset.topHoldings.map((h) => {
                      const maxW = Math.max(
                        10,
                        asset.topHoldings?.[0]?.weightPct ?? 10
                      );
                      const barPct = Math.min(100, (h.weightPct / maxW) * 100);
                      const lookThroughEuro =
                        (metrics.marketValueEuro * h.weightPct) / 100;
                      return (
                        <div key={h.ticker} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[#efe7dd]/90">
                              <strong className="text-[#e0937a] mr-1.5">
                                {h.ticker}
                              </strong>
                              {h.name}
                            </span>
                            <span className="shrink-0 font-semibold text-[#efe7dd]/80">
                              ca. {formatPctDe(h.weightPct, 2, 2)}{' '}
                              <span className="yc-privacy-masked font-normal text-[#efe7dd]/50">
                                ({formatEuroDe(lookThroughEuro)})
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#c47a63] to-[#e0937a]"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : isEtf ? (
                <div className={`${SURFACE_RULE} p-4 text-xs text-[#efe7dd]/70 leading-relaxed`}>
                  Für diesen ETF sind aktuell keine Einzelgewichtungen der
                  Top-10-Positionen lokal hinterlegt
                  {asset?.holdingsCount
                    ? ` (Index umfasst ca. ${new Intl.NumberFormat(
                        'de-DE'
                      ).format(asset.holdingsCount)} Einzeltitel).`
                    : '.'}
                </div>
              ) : (
                /* Einzelaktie / Krypto / Edelmetall Struktur-Übersicht */
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className={`${SURFACE_RULE} p-3.5`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Herkunft / Domizil
                    </span>
                    <strong className="mt-1 block text-sm text-[#efe7dd]">
                      {asset?.country ?? 'Individuell'}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3.5`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Sektor / Branche
                    </span>
                    <strong className="mt-1 block text-sm text-[#efe7dd]">
                      {asset?.sector ?? 'Direktanlage'}
                    </strong>
                  </div>
                  <div className={`${SURFACE_RULE} p-3.5`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Anlageklasse
                    </span>
                    <strong className="mt-1 block text-sm text-[#e0937a]">
                      {WEALTH_GROUP_LABELS[position.wealthGroup]}
                    </strong>
                  </div>
                </div>
              )}

              {/* Regionen- & Sektoren-Aufschlüsselung (falls im Katalog vorhanden) */}
              {(regionEntries.length > 0 || sectorEntries.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {regionEntries.length > 0 && (
                    <div className={`${SURFACE_DATA} p-3.5 space-y-2`}>
                      <span className="block text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                        Regionen-Gewichtung (ca.)
                      </span>
                      {regionEntries.map(([key, val]) => (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between text-[#efe7dd]/80">
                            <span>{REGION_LABELS_DE[key] ?? key}</span>
                            <strong>
                              ca. {formatPctDe(Number(val), 1, 1)}
                            </strong>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-[#e0937a]"
                              style={{
                                width: `${Math.min(100, Number(val))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {sectorEntries.length > 0 && (
                    <div className={`${SURFACE_DATA} p-3.5 space-y-2`}>
                      <span className="block text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                        Sektoren-Gewichtung (ca.)
                      </span>
                      {sectorEntries.map(([key, val]) => (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between text-[#efe7dd]/80">
                            <span>{SECTOR_LABELS_DE[key] ?? key}</span>
                            <strong>
                              ca. {formatPctDe(Number(val), 1, 1)}
                            </strong>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-[#d4b37e]"
                              style={{
                                width: `${Math.min(100, Number(val))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: BUCHUNGEN & TRANCHEN ================= */}
          {activeTab === 'buchungen' && portfolioState && onApplyLedgerChange && (
            <AssetLedgerTab
              position={position}
              asset={asset}
              portfolioState={portfolioState}
              accounts={portfolioState.accounts}
              onApplyLedgerChange={onApplyLedgerChange}
            />
          )}

          {/* ================= TAB 3: TERMINE & NEWS ================= */}
          {activeTab === 'news' && (
            <div className="space-y-4">
              {/* Ruhiger Termin-Überblick */}
              <div className="space-y-2.5">
                <h4 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Ruhiger Termin-Überblick</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs tabular-nums">
                  <div className={`${SURFACE_RULE} p-3.5`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Nächste typ. Ausschüttung
                    </span>
                    <strong className="mt-1 block text-sm text-[#efe7dd]">
                      {nextDivHint
                        ? nextDivHint.labelDe
                        : metrics.effectiveDistPolicy === 'dist'
                          ? 'Monate individuell pflegbar'
                          : 'Thesaurierend / keine'}
                    </strong>
                    {metrics.effectiveDistPolicy === 'dist' && (
                      <span className="mt-0.5 block text-[10.5px] text-[#efe7dd]/55">
                        Turnus: {formatMonthsListDe(activeDivMonths)}
                      </span>
                    )}
                  </div>
                  <div className={`${SURFACE_RULE} p-3.5`}>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      Nächste typ. Quartalszahlen
                    </span>
                    <strong className="mt-1 block text-sm text-[#efe7dd]">
                      {newsAndEvents?.nextEarnings
                        ? newsAndEvents.nextEarnings.labelDe
                        : isEtf
                          ? 'Breiter Index (kein Einzeltermin)'
                          : '–'}
                    </strong>
                    {asset?.typicalEarningsMonths && (
                      <span className="mt-0.5 block text-[10.5px] text-[#efe7dd]/55">
                        Typisch:{' '}
                        {formatMonthsListDe(asset.typicalEarningsMonths)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Editorial- & Blog-Bereich für diesen Einzeltitel */}
              <div className={`${SURFACE_DATA} p-4 space-y-3`}>
                <h4 className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                  News-Blog &amp; Primärquellen ({displayTicker})
                </h4>
                <SinglePositionNewsSection
                  position={position}
                  asset={asset}
                  metrics={metrics}
                  onSaveNote={onUpdatePositionNote}
                />
                <p className="text-[11px] text-[#efe7dd]/55 leading-relaxed">
                  Kühler Kopf statt Schlagzeilen — externe Links öffnen erst
                  beim Klick, ohne Tracking durch das Dashboard.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Fußzeile */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 bg-[#151312] px-4 py-3.5 sm:px-6 rounded-b-none sm:rounded-b-2xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#0e0d0d] px-3.5 sm:px-4 text-xs font-semibold text-[#efe7dd]/80 hover:text-[#efe7dd] transition cursor-pointer"
            >
              Schließen
            </button>
            {onDeletePosition && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDeletePosition(position);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#c96a61]/40 bg-[#c96a61]/10 px-3.5 text-xs font-semibold text-[#e8a49d] hover:bg-[#c96a61]/20 transition cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Löschen</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditPosition(position);
            }}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Bearbeiten</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
