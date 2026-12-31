import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Newspaper,
  Plus,
} from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import { QuietSelect } from '../../QuietSelect';
import {
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
} from '../../dashboardTheme';
import { getCatalogAssetById } from '../catalog';
import { calcPositionMetrics } from '../portfolioMath';
import type { PositionMetrics } from '../portfolioMath';
import {
  fetchPositionHeadlines,
  getAssetNewsAndEvents,
  getConfiguredNewsProxyUrl,
} from '../providers/newsProvider';
import type {
  AssetNewsAndEvents,
  PositionHeadlineArticle,
} from '../providers/newsProvider';
import type {
  CatalogAsset,
  PortfolioAccount,
  PortfolioPosition,
  PortfolioState,
} from '../types';
import { AssetLogoBadge, buildPositionLogoInput } from './AssetLogoBadge';
import {
  formatEuroDe,
  formatMonthsListDe,
  formatPctDe,
} from './portfolioFormatters';

interface EnrichedNewsEntry {
  position: PortfolioPosition;
  asset?: CatalogAsset;
  account?: PortfolioAccount;
  metrics: PositionMetrics;
  newsAndEvents: AssetNewsAndEvents;
  title: string;
  ticker: string;
  isEtf: boolean;
  isStock: boolean;
}

function buildNewsInfoForPosition(
  position: PortfolioPosition,
  asset: CatalogAsset | undefined
): AssetNewsAndEvents {
  if (asset) {
    return getAssetNewsAndEvents({
      ...asset,
      distPolicy: position.overrideDistPolicy ?? asset.distPolicy,
      dividendMonths:
        position.overrideDividendMonths &&
        position.overrideDividendMonths.length > 0
          ? position.overrideDividendMonths
          : asset.dividendMonths,
    });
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
          : 'stock_eu',
    distPolicy:
      position.overrideDistPolicy ??
      (position.wealthGroup === 'etfs' ? 'acc' : 'none'),
    dividendMonths: position.overrideDividendMonths,
    typicalEarningsMonths: undefined,
    irUrl: undefined,
  });
}

export interface SinglePositionNewsSectionProps {
  position: PortfolioPosition;
  asset?: CatalogAsset;
  metrics: PositionMetrics;
  onSaveNote?: (positionId: string, nextNote: string) => void;
  compact?: boolean;
}

/**
 * Wiederverwendbarer Editorial-Block für eine einzelne Position
 * (genutzt sowohl im Sub-Tab „News & Termine“ als auch in Tab 3 des Detail-Modals).
 */
export const SinglePositionNewsSection: React.FC<
  SinglePositionNewsSectionProps
> = ({ position, asset, metrics, onSaveNote, compact = false }) => {
  const proxyUrl = getConfiguredNewsProxyUrl();
  const [articles, setArticles] = useState<PositionHeadlineArticle[]>([]);
  const [isLoadingHeadlines, setIsLoadingHeadlines] = useState<boolean>(false);
  const [isNoteOpen, setIsNoteOpen] = useState<boolean>(
    Boolean(position.note && position.note.trim().length > 0)
  );
  const [noteDraft, setNoteDraft] = useState<string>(position.note ?? '');
  const [noteSavedToast, setNoteSavedToast] = useState<boolean>(false);

  useEffect(() => {
    setNoteDraft(position.note ?? '');
  }, [position.id, position.note]);

  const newsAndEvents = useMemo(
    () => buildNewsInfoForPosition(position, asset),
    [position, asset]
  );

  const searchQuery = useMemo(() => {
    const name = asset?.shortName ?? position.customName ?? '';
    const ticker = asset?.ticker ?? position.customTicker ?? '';
    return `${name} ${ticker}`.trim();
  }, [asset, position.customName, position.customTicker]);

  useEffect(() => {
    if (!proxyUrl || !searchQuery) {
      setArticles([]);
      return;
    }
    const ctrl = new AbortController();
    setIsLoadingHeadlines(true);
    fetchPositionHeadlines(searchQuery, {
      limit: 3,
      proxyUrl,
      signal: ctrl.signal,
    })
      .then((res) => {
        if (!ctrl.signal.aborted) {
          setArticles(res.articles);
          setIsLoadingHeadlines(false);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setArticles([]);
          setIsLoadingHeadlines(false);
        }
      });

    return () => ctrl.abort();
  }, [proxyUrl, searchQuery]);

  const handleSaveNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveNote) return;
    onSaveNote(position.id, noteDraft.trim());
    setNoteSavedToast(true);
    window.setTimeout(() => setNoteSavedToast(false), 2000);
  };

  return (
    <div className="space-y-3.5">
      {/* Modus A: Echte Proxy-Blog-Karten (nur wenn Proxy konfiguriert ist & Artikel liefert) */}
      {proxyUrl && isLoadingHeadlines && (
        <div className={`${SURFACE_RULE} px-3.5 py-2.5 text-xs text-[#efe7dd]/60`}>
          Lade aktuelle Schlagzeilen ruhig über deinen Proxy…
        </div>
      )}

      {articles.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {articles.map((art) => (
            <a
              key={art.id}
              href={art.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#111010] p-3.5 text-left transition hover:border-[#e0937a]/45"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                  <span className="font-semibold uppercase tracking-wider text-[#e0937a]">
                    {art.sourceName}
                  </span>
                  {art.publishedAt && <span>{art.publishedAt}</span>}
                </div>
                <p className="text-xs sm:text-[13px] font-semibold text-[#efe7dd] leading-snug group-hover:text-[#e0937a] transition">
                  {art.title}
                </p>
                {art.snippet && (
                  <p className="text-[11px] text-[#efe7dd]/65 leading-relaxed">
                    {art.snippet}
                  </p>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e0937a]">
                <span>Zum Originalartikel</span>
                <ExternalLink className="h-3 w-3" />
              </span>
            </a>
          ))}
        </div>
      )}

      {/* 1-Klick-Recherche-Karten (0 € · DSGVO-sauber, öffnen erst beim Klick) */}
      {newsAndEvents.links.length > 0 && (
        <div className="space-y-2">
          {!compact && (
            <span className="block text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[#efe7dd]/55">
              Direkt-Recherche (öffnet erst beim Klick)
            </span>
          )}
          <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap">
            {newsAndEvents.links.map((link) => (
              <a
                key={`${link.category}-${link.label}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] lg:min-h-[44px] w-full lg:w-auto items-center justify-between lg:justify-start gap-1.5 rounded-xl border border-white/[0.12] bg-[#171514] px-2.5 lg:px-3.5 py-2 text-[11px] sm:text-xs font-medium leading-tight text-[#efe7dd]/90 hover:border-[#e0937a]/50 hover:bg-[#e0937a]/10 hover:text-[#e0937a] transition"
              >
                <span className="min-w-0 leading-tight">{link.label}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Einklappbarer Bereich: Eigene Notiz / Kurzer News-Vermerk */}
      {onSaveNote && (
        <div className="rounded-xl border border-white/[0.08] bg-[#111010]">
          <button
            type="button"
            onClick={() => setIsNoteOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#efe7dd]/80 hover:text-[#efe7dd] cursor-pointer"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap">
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="truncate">Eigene Notiz / Vermerk</span>
              {position.note && (
                <span className="shrink-0 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                  Gespeichert
                </span>
              )}
            </span>
            {isNoteOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-[#e0937a]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-[#efe7dd]/50" />
            )}
          </button>

          {isNoteOpen && (
            <form
              onSubmit={handleSaveNoteSubmit}
              className="border-t border-white/[0.07] p-3 space-y-2.5"
            >
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="z. B. Quartalszahlen ruhig abwarten, Investment-These intakt, Nachkauf erst unter Kurs X…"
                aria-label="Eigene Positions-Notiz oder News-Vermerk"
                className="w-full rounded-xl border border-white/15 bg-[#0b0b0b] p-2.5 text-xs text-[#efe7dd] placeholder:text-[#efe7dd]/40 outline-none focus:border-[#e0937a]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-[#efe7dd]/50">
                  Wird lokal in deiner Position gespeichert.
                </span>
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/15 px-3 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {noteSavedToast ? 'Gespeichert ✓' : 'Vermerk speichern'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

type NewsKindFilter = 'all' | 'stocks' | 'etfs';

export interface PortfolioNewsCardProps {
  portfolioState: PortfolioState;
  selectedAccountId: string;
  accountLabel?: string;
  onUpdatePositionNote: (positionId: string, nextNote: string) => void;
  onOpenPositionDetails: (positionId: string) => void;
  onOpenAddPosition: () => void;
}

export const PortfolioNewsCard: React.FC<PortfolioNewsCardProps> = ({
  portfolioState,
  selectedAccountId,
  accountLabel,
  onUpdatePositionNote,
  onOpenPositionDetails,
  onOpenAddPosition,
}) => {
  const [kindFilter, setKindFilter] = useState<NewsKindFilter>('all');
  const [selectedPosId, setSelectedPosId] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [showAllEventsMobile, setShowAllEventsMobile] = useState<boolean>(false);
  const proxyUrl = getConfiguredNewsProxyUrl();
  const showAccountBadge = portfolioState.accounts.length > 1;

  const toggleExpanded = (posId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(posId)) next.delete(posId);
      else next.add(posId);
      return next;
    });
  };

  const accountMap = useMemo(
    () => new Map(portfolioState.accounts.map((a) => [a.id, a])),
    [portfolioState.accounts]
  );

  const activePositions = useMemo(
    () =>
      selectedAccountId === 'all'
        ? portfolioState.positions
        : portfolioState.positions.filter(
            (p) => p.accountId === selectedAccountId
          ),
    [portfolioState.positions, selectedAccountId]
  );

  const entries = useMemo((): EnrichedNewsEntry[] => {
    return activePositions.map((pos) => {
      const asset = getCatalogAssetById(pos.catalogId);
      const account = accountMap.get(pos.accountId);
      const metrics = calcPositionMetrics(
        pos,
        asset,
        portfolioState.fxUsdToEur
      );
      const newsAndEvents = buildNewsInfoForPosition(pos, asset);
      const title =
        asset?.shortName ?? pos.customName ?? asset?.name ?? 'Position';
      const ticker = asset?.ticker ?? pos.customTicker ?? 'MANUELL';
      const isEtf = asset
        ? asset.kind === 'etf_ucits' || asset.kind === 'etf_us'
        : pos.wealthGroup === 'etfs';
      const isStock = asset
        ? asset.kind === 'stock_us' || asset.kind === 'stock_eu'
        : pos.wealthGroup === 'einzelaktien';

      return {
        position: pos,
        asset,
        account,
        metrics,
        newsAndEvents,
        title,
        ticker,
        isEtf,
        isStock,
      };
    });
  }, [activePositions, accountMap, portfolioState.fxUsdToEur]);

  const stockCount = useMemo(
    () => entries.filter((e) => e.isStock).length,
    [entries]
  );
  const etfCount = useMemo(
    () => entries.filter((e) => e.isEtf).length,
    [entries]
  );

  const filteredEntries = useMemo(() => {
    if (selectedPosId !== 'all') {
      return entries.filter((e) => e.position.id === selectedPosId);
    }
    return entries.filter((e) => {
      if (kindFilter === 'stocks' && !e.isStock) return false;
      if (kindFilter === 'etfs' && !e.isEtf) return false;
      return true;
    });
  }, [entries, kindFilter, selectedPosId]);

  const upcomingEvents = useMemo(() => {
    const items: {
      id: string;
      positionId: string;
      ticker: string;
      title: string;
      compactLabel: string;
      kindLabel: 'Ausschüttung' | 'Quartalszahlen';
      monthLabel: string;
      monthsFromNow: number;
      detail: string;
    }[] = [];

    for (const e of filteredEntries) {
      const compactLabel = e.isEtf
        ? `${e.ticker} · ${
            e.metrics.effectiveDistPolicy === 'dist'
              ? 'Dist'
              : e.metrics.effectiveDistPolicy === 'acc'
                ? 'Acc'
                : e.title
          }`
        : `${e.ticker} · ${e.title}`;
      if (e.newsAndEvents.nextDividend) {
        items.push({
          id: `div-${e.position.id}`,
          positionId: e.position.id,
          ticker: e.ticker,
          title: e.title,
          compactLabel,
          kindLabel: 'Ausschüttung',
          monthLabel: e.newsAndEvents.nextDividend.labelDe,
          monthsFromNow: e.newsAndEvents.nextDividend.monthsFromNow,
          detail:
            e.metrics.expectedAnnualDividendEuro > 0
              ? `ca. ${formatEuroDe(
                  e.metrics.expectedAnnualDividendEuro
                )}/J. (${formatMonthsListDe(
                  e.position.overrideDividendMonths ?? e.asset?.dividendMonths
                )})`
              : `Turnus: ${formatMonthsListDe(
                  e.position.overrideDividendMonths ?? e.asset?.dividendMonths
                )}`,
        });
      }

      if (e.newsAndEvents.nextEarnings) {
        items.push({
          id: `earn-${e.position.id}`,
          positionId: e.position.id,
          ticker: e.ticker,
          title: e.title,
          compactLabel,
          kindLabel: 'Quartalszahlen',
          monthLabel: e.newsAndEvents.nextEarnings.labelDe,
          monthsFromNow: e.newsAndEvents.nextEarnings.monthsFromNow,
          detail: e.newsAndEvents.hasExplicitEarningsMonths
            ? 'Typischer Berichtsmonat'
            : 'Typisches Quartalsfenster',
        });
      }
    }

    return items.sort((a, b) => a.monthsFromNow - b.monthsFromNow).slice(0, 8);
  }, [filteredEntries]);

  if (entries.length === 0) {
    return (
      <div className={`${SURFACE_LEDGER} p-5 space-y-3`}>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
          News &amp; Termine · Kühler Kopf statt Schlagzeilen
        </p>
        <p className="text-xs sm:text-sm text-[#efe7dd]/75 leading-relaxed">
          Sobald du deine ersten Aktien oder ETFs anlegst, bündelt dieser
          Editorial-Bereich deine nächsten Ausschüttungs- und
          Quartalszahlen-Fenster, direkte Recherche-Quellen ohne Tracking sowie
          deine persönlichen Notizen.
        </p>
        <button
          type="button"
          onClick={onOpenAddPosition}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Erste Position anlegen</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`${SURFACE_LEDGER} p-4 sm:p-5 space-y-5`}>
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Newspaper className="h-4 w-4 text-[#e0937a]" />
            <h3 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              News &amp; Termine{accountLabel ? ` · ${accountLabel}` : ''}
            </h3>
            <InfoTooltip
              title="News & Termine"
              text="Bündelt typische Berichts- und Dividendenmonate sowie direkte Recherche-Quellen, die sich erst beim Klick öffnen – ohne Hintergrundabfragen."
            />
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                proxyUrl
                  ? STATUS_POSITIVE.pill
                  : 'border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]'
              }`}
            >
              {proxyUrl
                ? '0-€-Proxy aktiv (6h Cache)'
                : '100 % lokal · 0 Hintergrund-Requests'}
            </span>
          </div>
          <p className="text-xs text-[#efe7dd]/65">
            Typische Terminfenster, offizielle Quellen und deine eigenen Notizen
            – ohne Schlagzeilen-Lärm.
          </p>
        </div>
      </div>

      {/* 1) Filterleiste: Mobil Segmented-Control + QuietSelect; Desktop Pills */}
      <div className="wb-no-print space-y-2 lg:hidden">
        <div
          role="group"
          aria-label="Positionen nach Anlageart filtern"
          className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#111010] p-1"
        >
          {(
            [
              { id: 'all' as const, label: `Alle (${entries.length})` },
              { id: 'stocks' as const, label: `Aktien (${stockCount})` },
              { id: 'etfs' as const, label: `ETFs (${etfCount})` },
            ] as const
          ).map((seg) => {
            const active = kindFilter === seg.id && selectedPosId === 'all';
            return (
              <button
                key={seg.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setKindFilter(seg.id);
                  setSelectedPosId('all');
                }}
                className={`min-h-[44px] rounded-lg px-1.5 text-[11.5px] font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
                  active
                    ? 'border border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border border-transparent bg-transparent text-[#efe7dd]/70 hover:text-[#efe7dd]'
                }`}
              >
                {seg.label}
              </button>
            );
          })}
        </div>

        {entries.length > 1 && (
          <QuietSelect
            compact
            ariaLabel="Nach einzelnem Titel filtern"
            sheetTitle="Titel auswählen"
            value={selectedPosId}
            onChange={(val) => {
              setSelectedPosId(val);
              if (val !== 'all') setKindFilter('all');
            }}
            options={[
              { value: 'all', label: `Alle Titel (${entries.length})` },
              ...entries.map((entry) => ({
                value: entry.position.id,
                label: entry.isEtf
                  ? `${entry.ticker} · ${
                      entry.metrics.effectiveDistPolicy === 'dist'
                        ? 'Dist'
                        : entry.metrics.effectiveDistPolicy === 'acc'
                          ? 'Acc'
                          : entry.title
                    }`
                  : `${entry.ticker} · ${entry.title}`,
                sublabel: entry.asset?.name ?? entry.title,
              })),
            ]}
          />
        )}
      </div>

      <div className="wb-no-print hidden lg:flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all' as const, label: `Alle Positionen (${entries.length})` },
            { id: 'stocks' as const, label: `Nur Aktien (${stockCount})` },
            { id: 'etfs' as const, label: `Nur ETFs (${etfCount})` },
          ] as const
        ).map((pill) => {
          const active = kindFilter === pill.id && selectedPosId === 'all';
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                setKindFilter(pill.id);
                setSelectedPosId('all');
              }}
              className={`min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border-white/10 bg-[#141211] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
              }`}
            >
              {pill.label}
            </button>
          );
        })}

        {entries.length > 1 && (
          <span
            aria-hidden="true"
            className="inline-block h-4 w-px bg-white/10 mx-1"
          />
        )}

        {entries.map((entry) => {
          const active = selectedPosId === entry.position.id;
          return (
            <button
              key={entry.position.id}
              type="button"
              onClick={() => {
                setKindFilter('all');
                setSelectedPosId((prev) =>
                  prev === entry.position.id ? 'all' : entry.position.id
                );
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.22] text-[#e0937a]'
                  : 'border-white/10 bg-[#100f0f] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
              }`}
            >
              <span>{entry.ticker}</span>
            </button>
          );
        })}
      </div>

      {/* 2) Anstehende Termine (chronologisch ab aktuellem Monat) */}
      {upcomingEvents.length > 0 && (
        <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-3 tabular-nums`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className="flex min-w-0 items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              <Calendar className="h-4 w-4 shrink-0" />
              <span className="truncate lg:whitespace-normal">
                Typische Terminfenster
                <span className="hidden lg:inline"> (aktuell &amp; kommend)</span>
              </span>
            </h4>
            <InfoTooltip
              title="Typische Ausschüttungs- & Berichtsfenster"
              text="Zeigt auf Basis lokaler Katalogdaten die nächsten typischen Kalendermonate für Dividenden-Ausschüttungen und Quartalsberichte deiner Depot-Positionen (Orientierungswerte ohne Gewähr für exakte Ex-Tage)."
            />
          </div>

          {/* Mobile: ruhige, unbeschnittene Terminzeilen */}
          <div className="space-y-2 lg:hidden">
            {upcomingEvents.map((ev, idx) => (
              <button
                key={`mob-${ev.id}`}
                type="button"
                onClick={() => onOpenPositionDetails(ev.positionId)}
                className={`${SURFACE_RULE} w-full min-h-[54px] items-center justify-between gap-2.5 px-3 py-2.5 text-left transition hover:border-[#e0937a]/45 cursor-pointer ${
                  idx >= 3 && !showAllEventsMobile ? 'hidden' : 'flex'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-[#efe7dd] leading-snug">
                    {ev.compactLabel}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[#efe7dd]/55">
                    <span
                      className={
                        ev.kindLabel === 'Ausschüttung'
                          ? 'font-medium text-[#e0937a]'
                          : 'text-[#efe7dd]/65'
                      }
                    >
                      {ev.kindLabel}
                    </span>
                  </p>
                </div>
                <strong className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#efe7dd]">
                  {ev.monthLabel}
                </strong>
              </button>
            ))}
            {upcomingEvents.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllEventsMobile((prev) => !prev)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#121110] px-3 text-xs font-medium text-[#e0937a] hover:border-[#e0937a]/45 transition cursor-pointer"
              >
                <span>
                  {showAllEventsMobile
                    ? 'Weniger Termine anzeigen'
                    : `Alle ${upcomingEvents.length} Termine`}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    showAllEventsMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>

          {/* Desktop: unverändertes 4-Spalten-Raster */}
          <div className="hidden lg:grid grid-cols-4 gap-2.5">
            {upcomingEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenPositionDetails(ev.positionId)}
                className={`${SURFACE_RULE} flex min-h-[68px] flex-col justify-between p-3 text-left transition hover:border-[#e0937a]/45 cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                      ev.kindLabel === 'Ausschüttung'
                        ? 'border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]'
                        : 'border-white/[0.12] bg-white/[0.04] text-[#efe7dd]/80'
                    }`}
                  >
                    {ev.kindLabel}
                  </span>
                  <strong className="text-xs text-[#efe7dd] whitespace-nowrap">
                    {ev.monthLabel}
                  </strong>
                </div>
                <div className="mt-2">
                  <p className="truncate text-xs font-semibold text-[#efe7dd]">
                    <span className="text-[#e0937a] mr-1">{ev.ticker}</span>
                    {ev.title}
                  </p>
                  <p className="truncate text-[10.5px] text-[#efe7dd]/55">
                    {ev.detail}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3) Aktien- & ETF-News-Blog (Editorial-Kacheln je Position) */}
      <div className="space-y-2.5 lg:space-y-3.5">
        {filteredEntries.length === 0 ? (
          <div className={`${SURFACE_DATA} p-4 text-xs text-[#efe7dd]/60`}>
            Keine Positionen für diesen Filter gefunden.
          </div>
        ) : (
          filteredEntries.map((entry) => {
            const { position, asset, account, metrics, newsAndEvents } = entry;
            const isExpanded = expandedIds.has(position.id);
            const compactLabel = entry.isEtf
              ? `${entry.ticker} · ${
                  metrics.effectiveDistPolicy === 'dist'
                    ? 'Dist'
                    : metrics.effectiveDistPolicy === 'acc'
                      ? 'Acc'
                      : entry.title
                }`
              : `${entry.ticker} · ${entry.title}`;
            return (
              <article
                key={position.id}
                className={`${SURFACE_DATA} overflow-hidden lg:overflow-visible p-0 lg:p-5 lg:space-y-3.5`}
              >
                {/* Mobile: Kompakte 1-Zeilen-Accordion-Kopfzeile (< lg, standardmäßig zugeklappt) */}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpanded(position.id)}
                  className="wb-no-print lg:hidden flex min-h-[56px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-white/[0.02] cursor-pointer"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-2.5">
                    <AssetLogoBadge
                      asset={buildPositionLogoInput(position, asset)}
                      size="sm"
                    />
                    <span className="min-w-0 truncate text-[13px] font-semibold text-[#efe7dd]">
                      {compactLabel}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="whitespace-nowrap text-[13px] font-semibold text-[#efe7dd] tabular-nums">
                      {formatEuroDe(metrics.marketValueEuro)}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#e0937a]/85 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {/* Desktop: Unveränderter Kachel-Header */}
                <div className="hidden lg:flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AssetLogoBadge
                      asset={buildPositionLogoInput(position, asset)}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-1.5 py-0.5 text-[10px] font-bold text-[#e0937a] tabular-nums">
                          {entry.ticker}
                        </span>
                        {showAccountBadge && account && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#100f0f] px-2 py-0.5 text-[10px] text-[#efe7dd]/75">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: account.color }}
                            />
                            <span>{account.name}</span>
                          </span>
                        )}
                        <span className="text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                          Position: {formatEuroDe(metrics.marketValueEuro)}
                        </span>
                      </div>
                      <h4 className="mt-1 font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd] leading-snug">
                        {asset?.name ?? entry.title}
                      </h4>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenPositionDetails(position.id)}
                    className="wb-no-print inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#141211] px-3 text-xs font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                  >
                    <span>Alle Stammdaten</span>
                  </button>
                </div>

                {/* Aufgeklappter Inhalt (Mobil nur bei Tap, Desktop immer offen) */}
                <div
                  className={
                    isExpanded
                      ? 'block border-t border-white/[0.08] p-3.5 space-y-3 lg:border-t-0 lg:p-0 lg:space-y-3.5'
                      : 'hidden lg:block lg:space-y-3.5'
                  }
                >
                  {/* Mobil: Vollständiger Titel + Depot-Badge (falls > 1 Depot) + Stammdaten-Button */}
                  <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#efe7dd]/85 leading-snug">
                        {asset?.name ?? entry.title}
                      </p>
                      {showAccountBadge && account && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#100f0f] px-2 py-0.5 text-[10px] text-[#efe7dd]/75">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: account.color }}
                          />
                          <span>{account.name}</span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenPositionDetails(position.id)}
                      className="wb-no-print inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#141211] px-3 text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                    >
                      <span>Alle Stammdaten</span>
                    </button>
                  </div>

                  {/* Aktuelle Lage-Zeile */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#efe7dd]/75 tabular-nums">
                    <span>
                      <strong className="text-[#efe7dd]">Ausschüttung:</strong>{' '}
                      {newsAndEvents.nextDividend
                        ? `nächstes Fenster ${newsAndEvents.nextDividend.labelDe}${
                            metrics.effectiveDividendYieldPct > 0
                              ? ` (ca. ${formatPctDe(
                                  metrics.effectiveDividendYieldPct,
                                  2,
                                  2
                                )} p. a.)`
                              : ''
                          }`
                        : metrics.effectiveDistPolicy === 'acc'
                          ? 'Thesaurierend (Acc)'
                          : 'Keine Bardividende'}
                    </span>

                    {entry.isStock && newsAndEvents.nextEarnings && (
                      <span>
                        <strong className="text-[#efe7dd]">Quartalsbericht:</strong>{' '}
                        typ. {newsAndEvents.nextEarnings.labelDe}
                      </span>
                    )}

                    {entry.isEtf && (
                      <span>
                        <strong className="text-[#efe7dd]">Laufende TER:</strong>{' '}
                        {metrics.effectiveTerPct > 0
                          ? `${formatPctDe(metrics.effectiveTerPct, 2, 2)} p. a.`
                          : 'individuell editierbar'}
                      </span>
                    )}
                  </div>

                  {/* Blog-Karten / Recherche-Karten + eigene Notiz */}
                  <SinglePositionNewsSection
                    position={position}
                    asset={asset}
                    metrics={metrics}
                    onSaveNote={onUpdatePositionNote}
                  />
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
