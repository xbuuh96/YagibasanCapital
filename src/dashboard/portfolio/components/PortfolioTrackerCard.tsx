import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  List,
  MoreVertical,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import { QuietSelect } from '../../QuietSelect';
import { getLocalTodayIso } from '../../dateUtils';
import type { WealthSnapshot } from '../../WealthSnapshotCard';
import type { DashboardTabId } from '../../dashboardConfig';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
  SURFACE_STAGE,
} from '../../dashboardTheme';
import { ALL_CATALOG_ASSETS, getCatalogAssetById } from '../catalog';
import {
  aggregatePortfolio,
  calcPortfolioTtwrorPct,
  calcPortfolioXirrPct,
  calcPositionMetrics,
} from '../portfolioMath';
import type { PositionMetrics } from '../portfolioMath';
import { DEFAULT_PORTFOLIO_ACCOUNTS } from '../portfolioStorage';
import {
  QUOTE_AUTO_REFRESH_INTERVAL_MS,
  QUOTE_MANUAL_COOLDOWN_MS,
  fetchCombinedQuotes,
  fetchUsdToEurFrankfurter,
  formatBerlinTimeLabel,
} from '../providers/quoteProvider';
import {
  getEffectiveSpotSymbol,
  getPositionQuotePair,
  isAutoQuoteEligible,
  isAutoSpotEligible,
} from '../isinUtils';
import type {
  CatalogAsset,
  PortfolioAccount,
  PortfolioPosition,
  PortfolioState,
  PortfolioSyncGroup,
} from '../types';
import { computePortfolioXRay } from '../xrayEngine';
import { AddPositionModal } from './AddPositionModal';
import { AssetDetailDrawer } from './AssetDetailDrawer';
import { AssetLogoBadge, buildPositionLogoInput } from './AssetLogoBadge';
import { DividendCalendarCard } from './DividendCalendarCard';
import { MonthlyUpdateModal } from './MonthlyUpdateModal';
import { PortfolioNewsCard } from './PortfolioNewsCard';
import { PortfolioXRayCard } from './PortfolioXRayCard';
import { PreBuySimulatorCard } from './PreBuySimulatorCard';
import {
  formatDecimalForInput,
  formatEuroDe,
  formatIsoDateDe,
  formatPctDe,
  formatPriceWithCurrency,
  formatSignedEuroDe,
  formatSignedPctDe,
  formatUnitsDe,
  parseFlexibleDecimal,
} from './portfolioFormatters';

type SortField = 'title' | 'value' | 'pl';
type SortDirection = 'asc' | 'desc';
type VisualTabId = 'costVsValue' | 'byType' | 'snapshots';
export type PortfolioSubTabId =
  | 'positions'
  | 'xray'
  | 'dividends'
  | 'simulator'
  | 'news';

const SUB_TAB_DESCRIPTIONS: Record<
  PortfolioSubTabId,
  { subtitle: string; tooltipTitle: string; tooltipText: string }
> = {
  positions: {
    subtitle:
      'Alle erfassten Wertpapiere mit Einstand, aktuellem Marktwert, Buchgewinn/-verlust (P/L) und direktem Zugriff auf das 3-Tab-Detail-Modal.',
    tooltipTitle: 'Positionen-Übersicht',
    tooltipText:
      'Sortierbare Bestandsliste deines gewählten Depots. Über „Details“ öffnest du Stammdaten, Top-10-Indexgewichte sowie Termine & News zum jeweiligen Titel.',
  },
  xray: {
    subtitle:
      'Durchleuchtet deine ETFs und Einzelaktien auf versteckte Doppelungen, Top-10-Einzeltitel, Regionen- & Tech-Quoten sowie deine IPS-Grundsätze.',
    tooltipTitle: 'Depot-X-Ray (Look-Through)',
    tooltipText:
      'Addiert direkte Aktienpositionen und indirekte ETF-Anteile (z. B. Apple oder Microsoft im Aktien-ETF), damit Klumpenrisiken sofort sichtbar werden.',
  },
  dividends: {
    subtitle:
      'Gestapelter 12-Monats-Cashflow nach Zahlern, persönliche Dividendenrendite & YoC, Alltags-Meilensteine und Live-Abgleich mit deinem Sparer-Pauschbetrag.',
    tooltipTitle: '12-Monats-Dividendenkalender',
    tooltipText:
      'Schätzt deine monatlichen Brutto-Ausschüttungen anhand der typischen Zahlungsmonate und prüft, wie viel deines Freistellungsauftrags bereits genutzt wird.',
  },
  simulator: {
    subtitle:
      'Prüfe vor einem Kauf live, wie sich Klumpenrisiko, USA-/Tech-Quote, laufende ETF-TER und jährlicher Ausschüttungs-Cashflow verändern würden.',
    tooltipTitle: 'Vor-dem-Kauf-Simulator',
    tooltipText:
      'Simuliert einen geplanten Zukauf unverbindlich gegen dein aktuelles Depot und deine Grundsätze aus Tab 12 — auf Wunsch mit 1-Klick-Übernahme.',
  },
  news: {
    subtitle:
      'Kühler Kopf statt Schlagzeilen: Nächste Ausschüttungs- & Quartalszahlen-Fenster, kuratierte Primärquellen ohne Tracking und eigene Positions-Vermerke.',
    tooltipTitle: 'News & Termine (Editorial-Cockpit)',
    tooltipText:
      'Bündelt kommende Berichts- und Dividendenmonate sowie direkte Recherche-Quellen (und optional einen kostenfreien 6h-gecachten Headline-Proxy).',
  },
};

const ACCOUNT_PALETTE: readonly string[] = [
  '#e0937a',
  '#d4b37e',
  '#c9b27e',
  '#a89b8d',
  '#c47a63',
  '#7ab093',
  '#efe7dd',
];

const DEFAULT_ACCOUNT_IDS = new Set(
  DEFAULT_PORTFOLIO_ACCOUNTS.map((a) => a.id)
);

function formatAxisKEuro(val: number): string {
  if (val <= 0) return '0 €';
  if (val >= 1000) {
    const k = val / 1000;
    const dec = k < 10 && k % 1 !== 0 ? 1 : 0;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(k)} k €`;
  }
  return `${Math.round(val)} €`;
}

export interface PortfolioTrackerCardProps {
  portfolioState: PortfolioState;
  snapshots: WealthSnapshot[];
  onChangePortfolio: (
    nextPortfolio: PortfolioState,
    opts?: { recordSnapshot?: boolean; enableSyncGroup?: PortfolioSyncGroup }
  ) => void;
  onToggleSyncGroup?: (group: PortfolioSyncGroup) => void;
  onUndoSync?: () => void;
  containerId?: string;
  pauschbetragEuro?: number;
  estimatedCashInterestEuro?: number;
  monthlyFixedEuro?: number;
  grossWealthEuro?: number;
  currentSingleStocksEuro?: number;
  currentCryptoEuro?: number;
  ipsMaxStockPct?: number;
  ipsMaxCryptoPct?: number;
  requestedSubTab?: PortfolioSubTabId;
  requestedSubTabNonce?: number;
  onNavigateTab?: (tab: DashboardTabId) => void;
  onNavigateToSteuernVorab?: () => void;
}

interface EnrichedPositionRow {
  position: PortfolioPosition;
  asset?: CatalogAsset;
  account?: PortfolioAccount;
  metrics: PositionMetrics;
  displayTitle: string;
  displayTicker: string;
}

export const PortfolioTrackerCard: React.FC<PortfolioTrackerCardProps> = ({
  portfolioState,
  snapshots,
  onChangePortfolio,
  containerId = 'fundament-portfolio-tracker',
  pauschbetragEuro = 1000,
  estimatedCashInterestEuro = 0,
  monthlyFixedEuro = 1500,
  grossWealthEuro,
  currentSingleStocksEuro,
  currentCryptoEuro,
  ipsMaxStockPct = 25,
  ipsMaxCryptoPct = 5,
  requestedSubTab,
  requestedSubTabNonce,
  onNavigateTab,
  onNavigateToSteuernVorab,
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [activeSubTab, setActiveSubTab] =
    useState<PortfolioSubTabId>('positions');
  const [isAddingAccount, setIsAddingAccount] = useState<boolean>(false);
  const [newAccountName, setNewAccountName] = useState<string>('');
  const [newAccountColor, setNewAccountColor] = useState<string>('#e0937a');

  const [visualTab, setVisualTab] = useState<VisualTabId>('costVsValue');
  const [sortField, setSortField] = useState<SortField>('value');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const [isFxLoading, setIsFxLoading] = useState<boolean>(false);
  const [fxStatusMsg, setFxStatusMsg] = useState<string>('');
  const [isEditingFx, setIsEditingFx] = useState<boolean>(false);
  const [fxDraftStr, setFxDraftStr] = useState<string>('');

  const [isQuotesLoading, setIsQuotesLoading] = useState<boolean>(false);
  const [quoteStatusMsg, setQuoteStatusMsg] = useState<string>('');
  const [quoteCooldownUntil, setQuoteCooldownUntil] = useState<number>(0);

  const portfolioStateRef = useRef<PortfolioState>(portfolioState);
  portfolioStateRef.current = portfolioState;
  const onChangePortfolioRef = useRef(onChangePortfolio);
  onChangePortfolioRef.current = onChangePortfolio;
  const autoSyncInFlightRef = useRef<boolean>(false);
  const lastAutoAttemptRef = useRef<Map<string, number>>(new Map());

  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingPosition, setEditingPosition] =
    useState<PortfolioPosition | null>(null);
  const [modalInitialAsset, setModalInitialAsset] =
    useState<CatalogAsset | null>(null);
  const [modalInitialQuery, setModalInitialQuery] = useState<string>('');
  const [modalInitialManual, setModalInitialManual] = useState<boolean>(false);
  const [modalInitialLumpSum, setModalInitialLumpSum] = useState<number | null>(
    null
  );

  useEffect(() => {
    if (requestedSubTab) {
      setActiveSubTab(requestedSubTab);
    }
  }, [requestedSubTab, requestedSubTabNonce]);

  const autoEligiblePositions = useMemo(
    () =>
      portfolioState.positions.filter((pos) => {
        const asset = getCatalogAssetById(pos.catalogId);
        return (
          isAutoQuoteEligible(pos, asset) || isAutoSpotEligible(pos, asset)
        );
      }),
    [portfolioState.positions]
  );

  const hasActiveAutoQuotes = autoEligiblePositions.length > 0;

  const activeAutoSources = useMemo(() => {
    let usesSparcero = false;
    let usesSpot = false;
    for (const pos of autoEligiblePositions) {
      const asset = getCatalogAssetById(pos.catalogId);
      if (isAutoSpotEligible(pos, asset)) {
        usesSpot = true;
      } else if (isAutoQuoteEligible(pos, asset)) {
        usesSparcero = true;
      }
    }
    return { usesSparcero, usesSpot };
  }, [autoEligiblePositions]);

  const latestAutoQuoteInfo = useMemo(() => {
    let latestIso: string | null = null;
    let latestIsoMs = 0;
    let latestTradeSec: number | null = null;
    for (const pos of autoEligiblePositions) {
      if (pos.lastQuoteAt) {
        const ms = Date.parse(pos.lastQuoteAt);
        if (!Number.isNaN(ms) && ms > latestIsoMs) {
          latestIsoMs = ms;
          latestIso = pos.lastQuoteAt;
        }
      }
      if (
        typeof pos.lastQuoteTradeAt === 'number' &&
        Number.isFinite(pos.lastQuoteTradeAt) &&
        (latestTradeSec === null || pos.lastQuoteTradeAt > latestTradeSec)
      ) {
        latestTradeSec = pos.lastQuoteTradeAt;
      }
    }
    return { latestIso, latestTradeSec };
  }, [autoEligiblePositions]);

  const runQuoteSync = useCallback(async (forceManual: boolean) => {
    const currentState = portfolioStateRef.current;
    const nowMs = Date.now();
    if (autoSyncInFlightRef.current) return;

    const candidates = currentState.positions.filter((pos) => {
      const asset = getCatalogAssetById(pos.catalogId);
      const secOk = isAutoQuoteEligible(pos, asset);
      const spotOk = isAutoSpotEligible(pos, asset);
      if (!secOk && !spotOk) return false;
      if (forceManual) return true;
      const lastMs = pos.lastQuoteAt ? Date.parse(pos.lastQuoteAt) : NaN;
      const isStale =
        Number.isNaN(lastMs) || nowMs - lastMs >= QUOTE_AUTO_REFRESH_INTERVAL_MS;
      if (!isStale) return false;
      const key = spotOk
        ? `SPOT:${getEffectiveSpotSymbol(pos, asset) ?? ''}`
        : getPositionQuotePair(pos, asset) ?? '';
      if (!key || key === 'SPOT:') return false;
      // Verhindert Endlos-Retries innerhalb von 5 Min. bei Offline/localhost/404
      const prevAttempt = lastAutoAttemptRef.current.get(key) ?? 0;
      return !pos.lastQuoteAt ? nowMs - prevAttempt > 15_000 : nowMs - prevAttempt > 5 * 60_000;
    });

    if (candidates.length === 0) return;

    const pairs = Array.from(
      new Set(
        candidates
          .filter((pos) => isAutoQuoteEligible(pos, getCatalogAssetById(pos.catalogId)))
          .map((pos) => getPositionQuotePair(pos, getCatalogAssetById(pos.catalogId)))
          .filter((p): p is string => Boolean(p))
      )
    ).sort();

    const spots = Array.from(
      new Set(
        candidates
          .filter((pos) => isAutoSpotEligible(pos, getCatalogAssetById(pos.catalogId)))
          .map((pos) => getEffectiveSpotSymbol(pos, getCatalogAssetById(pos.catalogId)))
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
      )
    ).sort();

    if (pairs.length === 0 && spots.length === 0) return;

    autoSyncInFlightRef.current = true;
    for (const pair of pairs) {
      lastAutoAttemptRef.current.set(pair, nowMs);
    }
    for (const sym of spots) {
      lastAutoAttemptRef.current.set(`SPOT:${sym}`, nowMs);
    }

    if (forceManual) {
      setIsQuotesLoading(true);
      setQuoteCooldownUntil(nowMs + QUOTE_MANUAL_COOLDOWN_MS);
      setQuoteStatusMsg('');
    } else {
      setIsQuotesLoading(true);
    }

    try {
      const result = await fetchCombinedQuotes({ pairs, spots });

      if (!result.ok) {
        if (forceManual) {
          if (result.reason === 'missing_key') {
            setQuoteStatusMsg(
              'Automatischer Kursabruf lokal nicht konfiguriert — gespeicherte Kurse bleiben aktiv.'
            );
          } else {
            setQuoteStatusMsg(
              'Kursdienst aktuell nicht erreichbar — letzter bekannter Stand bleibt aktiv.'
            );
          }
        }
        return;
      }

      const latestState = portfolioStateRef.current;
      const todayIso = getLocalTodayIso();
      let updatedCount = 0;
      let fallbackNoticeCount = 0;
      let didChangeAny = false;

      const nextPositions = latestState.positions.map((pos) => {
        const asset = getCatalogAssetById(pos.catalogId);
        // Manueller Schutz: niemals überschreiben, wenn Nutzer auf Manuell gestellt hat
        if (pos.quoteSource === 'manual') return pos;

        const isSpot = isAutoSpotEligible(pos, asset);
        if (isSpot) {
          const sym = getEffectiveSpotSymbol(pos, asset);
          if (!sym) return pos;
          const entry = result.spotQuotes[sym];
          if (
            !entry ||
            entry.status !== 'ok' ||
            typeof entry.priceEur !== 'number' ||
            !Number.isFinite(entry.priceEur) ||
            entry.priceEur <= 0
          ) {
            if (spots.includes(sym)) {
              fallbackNoticeCount += 1;
              didChangeAny = true;
              return {
                ...pos,
                lastQuoteAt: result.fetchedAt,
                dayChangePct: null,
                quoteStatus: 'error' as const,
              };
            }
            return pos;
          }

          updatedCount += 1;
          didChangeAny = true;
          const oldPrice = pos.currentPrice;
          const priceChanged =
            typeof oldPrice === 'number' &&
            oldPrice > 0 &&
            Math.abs(entry.priceEur - oldPrice) > 0.000001;

          return {
            ...pos,
            currentPrice: entry.priceEur,
            priceCurrency: 'EUR' as const,
            spotSymbol: sym,
            spotUnit: entry.unit,
            quoteOrigin: 'gold-api' as const,
            previousPrice: priceChanged ? oldPrice : pos.previousPrice,
            previousUpdatedAt: priceChanged ? pos.lastUpdatedAt : pos.previousUpdatedAt,
            lastUpdatedAt: todayIso,
            priceSource: 'api' as const,
            quoteSource: 'auto' as const,
            lastQuoteAt: result.fetchedAt,
            lastQuoteTradeAt:
              typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)
                ? entry.timestamp
                : pos.lastQuoteTradeAt,
            dayChangePct: null,
            quoteUnit: 'currency' as const,
            quoteStatus: 'ok' as const,
          };
        }

        if (!isAutoQuoteEligible(pos, asset)) {
          return pos;
        }
        const pair = getPositionQuotePair(pos, asset);
        if (!pair) return pos;
        const entry = result.quotes[pair];

        if (!entry || entry.status === 'missing') {
          if (result.sparceroStatus === 'missing_key' || result.sparceroStatus === 'upstream_error') {
            return pos;
          }
          fallbackNoticeCount += 1;
          didChangeAny = true;
          return {
            ...pos,
            lastQuoteAt: result.fetchedAt,
            dayChangePct: null,
            quoteStatus: 'missing' as const,
          };
        }

        if (entry.status === 'percent_unit') {
          fallbackNoticeCount += 1;
          didChangeAny = true;
          return {
            ...pos,
            lastQuoteAt: result.fetchedAt,
            dayChangePct: null,
            quoteUnit: 'percent' as const,
            quoteStatus: 'percent_unit' as const,
          };
        }

        if (entry.status === 'no_eur_price' || entry.currency !== 'EUR') {
          fallbackNoticeCount += 1;
          didChangeAny = true;
          return {
            ...pos,
            lastQuoteAt: result.fetchedAt,
            dayChangePct: null,
            quoteStatus: 'no_eur_price' as const,
          };
        }

        if (typeof entry.price !== 'number' || !Number.isFinite(entry.price) || entry.price <= 0) {
          fallbackNoticeCount += 1;
          return pos;
        }

        updatedCount += 1;
        didChangeAny = true;
        const oldPrice = pos.currentPrice;
        const priceChanged =
          typeof oldPrice === 'number' &&
          oldPrice > 0 &&
          Math.abs(entry.price - oldPrice) > 0.000001;

        return {
          ...pos,
          currentPrice: entry.price,
          priceCurrency: 'EUR' as const,
          exchangeMic: entry.exchangeMic || pos.exchangeMic,
          quoteOrigin: 'sparcero' as const,
          previousPrice: priceChanged ? oldPrice : pos.previousPrice,
          previousUpdatedAt: priceChanged ? pos.lastUpdatedAt : pos.previousUpdatedAt,
          lastUpdatedAt: todayIso,
          priceSource: 'api' as const,
          quoteSource: 'auto' as const,
          lastQuoteAt: result.fetchedAt,
          lastQuoteTradeAt:
            typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)
              ? entry.timestamp
              : pos.lastQuoteTradeAt,
          prevClose:
            typeof entry.prevClose === 'number' && Number.isFinite(entry.prevClose)
              ? entry.prevClose
              : null,
          dayChangePct:
            typeof entry.dayChangePct === 'number' && Number.isFinite(entry.dayChangePct)
              ? entry.dayChangePct
              : null,
          quoteUnit: 'currency' as const,
          quoteStatus: 'ok' as const,
        };
      });

      if (didChangeAny) {
        onChangePortfolioRef.current({
          ...latestState,
          positions: nextPositions,
        });
      }

      if (forceManual) {
        if (updatedCount > 0) {
          setQuoteStatusMsg(
            fallbackNoticeCount > 0
              ? `${updatedCount} Kurs${updatedCount === 1 ? '' : 'e'} aktualisiert · ${fallbackNoticeCount} Position${fallbackNoticeCount === 1 ? '' : 'en'} ohne EUR-Stückkurs (letzter Stand aktiv).`
              : `${updatedCount} Kurs${updatedCount === 1 ? '' : 'e'} aktualisiert.`
          );
        } else if (fallbackNoticeCount > 0) {
          setQuoteStatusMsg(
            'Kein neuer EUR-Kurs verfügbar — letzter bekannter Stand bleibt aktiv.'
          );
        }
      }
    } finally {
      autoSyncInFlightRef.current = false;
      setIsQuotesLoading(false);
    }
  }, []);

  const autoSyncSignature = useMemo(
    () =>
      autoEligiblePositions
        .map((p) => {
          const asset = getCatalogAssetById(p.catalogId);
          const key = isAutoSpotEligible(p, asset)
            ? `SPOT:${getEffectiveSpotSymbol(p, asset) ?? ''}`
            : getPositionQuotePair(p, asset) ?? '';
          return `${p.id}:${key}:${p.lastQuoteAt ? '1' : '0'}`;
        })
        .sort()
        .join('|'),
    [autoEligiblePositions]
  );

  useEffect(() => {
    if (!autoSyncSignature) return;
    void runQuoteSync(false);
  }, [autoSyncSignature, runQuoteSync]);

  useEffect(() => {
    if (typeof document === 'undefined' || !hasActiveAutoQuotes) return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runQuoteSync(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [hasActiveAutoQuotes, runQuoteSync]);

  useEffect(() => {
    if (quoteCooldownUntil <= 0) return;
    const remaining = quoteCooldownUntil - Date.now();
    if (remaining <= 0) {
      setQuoteCooldownUntil(0);
      return;
    }
    const timer = window.setTimeout(() => {
      setQuoteCooldownUntil(0);
    }, remaining);
    return () => {
      window.clearTimeout(timer);
    };
  }, [quoteCooldownUntil]);

  const handleManualRefreshQuotes = () => {
    if (isQuotesLoading || Date.now() < quoteCooldownUntil) return;
    void runQuoteSync(true);
  };

  const [isMonthlyModalOpen, setIsMonthlyModalOpen] = useState<boolean>(false);
  const [drawerPositionId, setDrawerPositionId] = useState<string | null>(null);
  const [guideOverride, setGuideOverride] = useState<boolean | null>(null);

  const [deletedUndo, setDeletedUndo] = useState<{
    position: PortfolioPosition;
    title: string;
  } | null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);
  const [showMoreHeroKpisMobile, setShowMoreHeroKpisMobile] = useState<boolean>(false);
  const [showVisualChartMobile, setShowVisualChartMobile] = useState<boolean>(false);

  const accountMap = useMemo(
    () => new Map(portfolioState.accounts.map((a) => [a.id, a])),
    [portfolioState.accounts]
  );

  const fullAgg = useMemo(
    () => aggregatePortfolio(portfolioState),
    [portfolioState]
  );

  const filteredPositions = useMemo(
    () =>
      selectedAccountId === 'all'
        ? portfolioState.positions
        : portfolioState.positions.filter(
            (p) => p.accountId === selectedAccountId
          ),
    [portfolioState.positions, selectedAccountId]
  );

  const filteredState = useMemo(
    (): PortfolioState =>
      selectedAccountId === 'all'
        ? portfolioState
        : { ...portfolioState, positions: filteredPositions },
    [portfolioState, selectedAccountId, filteredPositions]
  );

  const filteredAgg = useMemo(
    () => aggregatePortfolio(filteredState),
    [filteredState]
  );

  const enrichedRows = useMemo((): EnrichedPositionRow[] => {
    return filteredPositions.map((pos) => {
      const asset = getCatalogAssetById(pos.catalogId);
      const account = accountMap.get(pos.accountId);
      const metrics = calcPositionMetrics(
        pos,
        asset,
        portfolioState.fxUsdToEur
      );
      const displayTitle =
        asset?.shortName ?? pos.customName ?? asset?.name ?? 'Eigene Position';
      const displayTicker = asset?.ticker ?? pos.customTicker ?? 'MANUELL';
      return {
        position: pos,
        asset,
        account,
        metrics,
        displayTitle,
        displayTicker,
      };
    });
  }, [filteredPositions, accountMap, portfolioState.fxUsdToEur]);

  const sortedRows = useMemo(() => {
    const copy = [...enrichedRows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'title') {
        cmp = a.displayTitle.localeCompare(b.displayTitle, 'de');
      } else if (sortField === 'pl') {
        const aPl =
          a.metrics.hasKnownCostBasis && a.metrics.unrealizedGainEuro !== null
            ? a.metrics.unrealizedGainEuro
            : -Infinity;
        const bPl =
          b.metrics.hasKnownCostBasis && b.metrics.unrealizedGainEuro !== null
            ? b.metrics.unrealizedGainEuro
            : -Infinity;
        cmp = aPl - bPl;
      } else {
        cmp = a.metrics.marketValueEuro - b.metrics.marketValueEuro;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [enrichedRows, sortField, sortDir]);

  const hasKnownCostInView = useMemo(
    () => enrichedRows.some((r) => r.metrics.hasKnownCostBasis),
    [enrichedRows]
  );

  const hasEtfInView = useMemo(
    () =>
      enrichedRows.some((r) =>
        r.asset
          ? r.asset.kind === 'etf_ucits' || r.asset.kind === 'etf_us'
          : r.position.wealthGroup === 'etfs'
      ),
    [enrichedRows]
  );

  const hasExplicitTdInView = useMemo(
    () =>
      enrichedRows.some(
        (r) =>
          typeof r.position.overrideTdPct === 'number' ||
          typeof r.asset?.tdPct === 'number'
      ),
    [enrichedRows]
  );

  const etfAnnualCostEuro = useMemo(() => {
    let sum = 0;
    for (const row of enrichedRows) {
      const isEtf = row.asset
        ? row.asset.kind === 'etf_ucits' || row.asset.kind === 'etf_us'
        : row.position.wealthGroup === 'etfs';
      if (isEtf && row.metrics.marketValueEuro > 0) {
        sum +=
          (row.metrics.marketValueEuro * row.metrics.effectiveTerPct) / 100;
      }
    }
    return sum;
  }, [enrichedRows]);

  // Verteilung nach Typ (ETFs | US-Aktien | EU-Aktien | Krypto | Edelmetalle | Reserve)
  const typeDistribution = useMemo(() => {
    const buckets = [
      { id: 'etf', label: 'ETFs', color: '#e0937a', value: 0 },
      { id: 'stock_us', label: 'US-Aktien', color: '#c47a63', value: 0 },
      { id: 'stock_eu', label: 'EU-Aktien', color: '#d4b37e', value: 0 },
      { id: 'crypto', label: 'Krypto', color: '#7ab093', value: 0 },
      { id: 'metals', label: 'Edelmetalle', color: '#c9b27e', value: 0 },
      { id: 'reserve', label: 'Reserve', color: '#a89b8d', value: 0 },
    ];
    for (const row of enrichedRows) {
      const val = row.metrics.marketValueEuro;
      if (val <= 0) continue;
      if (
        row.position.wealthGroup === 'edelmetalle' ||
        row.asset?.kind === 'metal'
      ) {
        buckets[4].value += val;
      } else if (row.position.wealthGroup === 'reserve') {
        buckets[5].value += val;
      } else if (
        row.position.wealthGroup === 'krypto' ||
        row.asset?.kind === 'crypto'
      ) {
        buckets[3].value += val;
      } else if (row.asset?.kind === 'stock_us') {
        buckets[1].value += val;
      } else if (
        row.asset?.kind === 'stock_eu' ||
        row.position.wealthGroup === 'einzelaktien'
      ) {
        buckets[2].value += val;
      } else {
        buckets[0].value += val;
      }
    }
    const total = buckets.reduce((s, b) => s + b.value, 0);
    return buckets.map((b) => ({
      ...b,
      pct: total > 0 ? (b.value / total) * 100 : 0,
    }));
  }, [enrichedRows]);

  const xirrMetrics = useMemo(
    () => calcPortfolioXirrPct(filteredPositions, portfolioState.fxUsdToEur),
    [filteredPositions, portfolioState.fxUsdToEur]
  );

  const ttwrorMetrics = useMemo(
    () => calcPortfolioTtwrorPct(snapshots),
    [snapshots]
  );

  const xraySummary = useMemo(
    () =>
      computePortfolioXRay(portfolioState, {
        accountId: selectedAccountId,
      }),
    [portfolioState, selectedAccountId]
  );

  const xrayAlertCount =
    xraySummary.breachedSingleStocks.length +
    (xraySummary.exceedsUsLimit ? 1 : 0);

  const drawerRow = useMemo(
    () =>
      drawerPositionId
        ? portfolioState.positions.find((p) => p.id === drawerPositionId) ??
          null
        : null,
    [drawerPositionId, portfolioState.positions]
  );

  const handleSortClick = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'title' ? 'asc' : 'desc');
    }
  };

  const openCreateModal = (opts?: {
    asset?: CatalogAsset | null;
    query?: string;
    manual?: boolean;
    lumpSumEuro?: number | null;
  }) => {
    setEditingPosition(null);
    setModalInitialAsset(opts?.asset ?? null);
    setModalInitialQuery(opts?.query ?? '');
    setModalInitialManual(Boolean(opts?.manual));
    setModalInitialLumpSum(opts?.lumpSumEuro ?? null);
    setIsAddModalOpen(true);
  };

  const openEditModal = (pos: PortfolioPosition) => {
    setEditingPosition(pos);
    setModalInitialAsset(null);
    setModalInitialQuery('');
    setModalInitialManual(false);
    setModalInitialLumpSum(null);
    setIsAddModalOpen(true);
  };

  const handleSavePosition = (pos: PortfolioPosition, keepOpen: boolean) => {
    const exists = portfolioState.positions.some((p) => p.id === pos.id);
    const nextPositions = exists
      ? portfolioState.positions.map((p) => (p.id === pos.id ? pos : p))
      : [...portfolioState.positions, pos];

    onChangePortfolio({
      ...portfolioState,
      positions: nextPositions,
    });
    setDeletedUndo(null);

    if (!keepOpen) {
      setIsAddModalOpen(false);
      setEditingPosition(null);
    }
  };

  const handleUpdatePositionNote = (positionId: string, nextNote: string) => {
    const trimmed = nextNote.trim();
    onChangePortfolio({
      ...portfolioState,
      positions: portfolioState.positions.map((p) =>
        p.id === positionId ? { ...p, note: trimmed || undefined } : p
      ),
    });
  };

  const handleSetCurrentPricesAsBuyIn = () => {
    const targetIds = new Set(
      enrichedRows
        .filter((r) => !r.metrics.hasKnownCostBasis)
        .map((r) => r.position.id)
    );
    if (targetIds.size === 0) return;

    const nextPositions = portfolioState.positions.map((pos) => {
      if (!targetIds.has(pos.id)) return pos;
      if (pos.inputMode === 'lumpSum') {
        if (
          typeof pos.lumpSumValueEuro === 'number' &&
          pos.lumpSumValueEuro > 0
        ) {
          return { ...pos, lumpSumCostEuro: pos.lumpSumValueEuro };
        }
        return pos;
      }
      if (typeof pos.currentPrice === 'number' && pos.currentPrice > 0) {
        return {
          ...pos,
          avgBuyPrice: pos.currentPrice,
          buyCurrency: pos.priceCurrency,
        };
      }
      return pos;
    });

    onChangePortfolio({
      ...portfolioState,
      positions: nextPositions,
    });
    setDeletedUndo(null);
  };

  const handleDeletePosition = (row: EnrichedPositionRow) => {
    setDeletedUndo({ position: row.position, title: row.displayTitle });
    if (drawerPositionId === row.position.id) {
      setDrawerPositionId(null);
    }
    onChangePortfolio({
      ...portfolioState,
      positions: portfolioState.positions.filter(
        (p) => p.id !== row.position.id
      ),
    });
  };

  const handleUndoDelete = () => {
    if (!deletedUndo) return;
    onChangePortfolio({
      ...portfolioState,
      positions: [...portfolioState.positions, deletedUndo.position],
    });
    setDeletedUndo(null);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAccountName.trim();
    if (!trimmed) return;
    const newAcc: PortfolioAccount = {
      id: `acc-${Date.now()}`,
      name: trimmed,
      color: newAccountColor,
    };
    onChangePortfolio({
      ...portfolioState,
      accounts: [...portfolioState.accounts, newAcc],
    });
    setSelectedAccountId(newAcc.id);
    setNewAccountName('');
    setIsAddingAccount(false);
  };

  const handleDeleteEmptyAccount = (accId: string) => {
    if (DEFAULT_ACCOUNT_IDS.has(accId)) return;
    const hasPositions = portfolioState.positions.some(
      (p) => p.accountId === accId
    );
    if (hasPositions) return;
    onChangePortfolio({
      ...portfolioState,
      accounts: portfolioState.accounts.filter((a) => a.id !== accId),
    });
    setSelectedAccountId('all');
  };

  const handleRefreshFx = async () => {
    setIsFxLoading(true);
    setFxStatusMsg('');
    const res = await fetchUsdToEurFrankfurter();
    setIsFxLoading(false);
    if (res) {
      onChangePortfolio({
        ...portfolioState,
        fxUsdToEur: res.rate,
        fxLastUpdatedAt: res.date,
        fxSource: 'fx',
      });
      setFxStatusMsg(`EZB-Kurs übernommen (${formatIsoDateDe(res.date)})`);
    } else {
      setFxStatusMsg(
        'Offline / nicht erreichbar — gespeicherter Kurs bleibt aktiv.'
      );
    }
  };

  const handleSaveManualFx = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFlexibleDecimal(fxDraftStr);
    if (parsed !== undefined && parsed > 0.2 && parsed < 5.0) {
      onChangePortfolio({
        ...portfolioState,
        fxUsdToEur: Math.round(parsed * 10000) / 10000,
        fxLastUpdatedAt: getLocalTodayIso(),
        fxSource: 'manual',
      });
      setFxStatusMsg('Eigener Wechselkurs gespeichert.');
    }
    setIsEditingFx(false);
  };

  const lastStandLabel = fullAgg.lastPriceUpdateIso
    ? formatIsoDateDe(fullAgg.lastPriceUpdateIso)
    : 'Noch keine Kurse erfasst';

  const fxFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(portfolioState.fxUsdToEur);

  const fxSourceLabel =
    portfolioState.fxSource === 'fx'
      ? 'EZB'
      : portfolioState.fxSource === 'manual'
        ? 'Manuell'
        : 'Standard';

  const defaultModalAccount =
    selectedAccountId !== 'all'
      ? selectedAccountId
      : portfolioState.accounts[0]?.id ?? 'acc-main';

  const selectedCustomEmptyAccount =
    selectedAccountId !== 'all' &&
    !DEFAULT_ACCOUNT_IDS.has(selectedAccountId) &&
    filteredPositions.length === 0
      ? accountMap.get(selectedAccountId)
      : undefined;

  const isGuideOpen = guideOverride === true;

  const heroDivYieldPct =
    filteredAgg.totalValueEuro > 0
      ? (filteredAgg.expectedAnnualDividendEuro / filteredAgg.totalValueEuro) *
        100
      : 0;

  const heroYocPct =
    hasKnownCostInView &&
    filteredAgg.totalCostBasisEuro > 0 &&
    filteredAgg.expectedAnnualDividendEuro > 0
      ? (filteredAgg.expectedAnnualDividendEuro /
          filteredAgg.totalCostBasisEuro) *
        100
      : null;

  const hasPositions = portfolioState.positions.length > 0;

  return (
    <div
      id={containerId}
      className={`wb-card scroll-mt-24 ${SURFACE_STAGE} p-4 sm:p-6 space-y-5 sm:space-y-6`}
    >
      {/* 1) Gestapelter, ruhiger Kartenkopf — bei 0 Positionen schlanker ~1-Screen-Empty-State */}
      <div className="flex flex-col gap-3 border-b border-white/[0.09] pb-4">
        {/* Zeile 1: Eyebrow + kompaktes Status-Badge (Badge erst ab >= 1 Position) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.2em]">
          <span className="text-[#e0937a]">
            DEPOT-TRACKER · KOSTENLOS &amp; LOKAL
          </span>
          {hasPositions && (
            <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold tracking-normal normal-case text-[#efe7dd]/75 tabular-nums whitespace-nowrap">
              Stand: {lastStandLabel} (lokal)
            </span>
          )}
        </div>

        {/* Zeile 2: Titel + inline InfoTooltip direkt hinter dem Titel */}
        <div className="space-y-1">
          <h2 className="wb-print-ink flex flex-wrap items-center gap-2 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
            <span>Dein Portfolio auf einen Blick</span>
            <InfoTooltip
              title="Depot-Tracker (0-€-Prinzip)"
              text={`Bestände bleiben lokal im Browser. Für automatische Kurse werden nur die gewählten ISINs an den eigenen Kurs-Endpunkt (/api/quotes) übermittelt. Stammdaten für ${ALL_CATALOG_ASSETS.length} beliebte ETFs, Aktien, Krypto und Edelmetalle sind lokal hinterlegt.`}
            />
          </h2>

          {/* Zeile 3: Untertitel über volle Breite */}
          <p className="wb-print-muted text-xs sm:text-[13px] text-[#efe7dd]/65 leading-relaxed">
            {hasPositions
              ? 'Bestände bleiben lokal im Browser. Für automatische Kurse werden nur die gewählten ISINs an den eigenen Kurs-Endpunkt (/api/quotes) übermittelt.'
              : 'Bestände bleiben lokal im Browser. Für automatische Kurse werden nur die gewählten ISINs an den eigenen Kurs-Endpunkt (/api/quotes) übermittelt.'}
          </p>
        </div>

        {/* Zeile 4: Mobile 1-Zeilen-Aktionsleiste (+ Position | Update | ⋮) · Desktop unverändert */}
        {hasPositions && (
          <div className="wb-no-print flex lg:hidden items-center gap-2 pt-0.5 relative">
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#e0937a] px-3 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Position</span>
            </button>
            <button
              type="button"
              onClick={() => setIsMonthlyModalOpen(true)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 text-xs font-semibold text-[#f4ede3] hover:bg-[#e0937a]/[0.22] transition cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>Update</span>
            </button>
            <button
              type="button"
              aria-label="Weitere Depot-Aktionen"
              aria-expanded={mobileMoreOpen}
              onClick={() => setMobileMoreOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#14110f] text-[#f4ede3]/85 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {mobileMoreOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setMobileMoreOpen(false)}
                  className="fixed inset-0 z-40"
                />
                <div className="absolute right-0 top-[calc(100%+6px)] z-50 w-60 rounded-xl border border-[#e0937a]/30 bg-[#181412] p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.75)] space-y-0.5">
                  {hasActiveAutoQuotes && (
                    <button
                      type="button"
                      disabled={isQuotesLoading || Date.now() < quoteCooldownUntil}
                      onClick={() => {
                        setMobileMoreOpen(false);
                        handleManualRefreshQuotes();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] disabled:opacity-50 transition cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 shrink-0 text-[#7ab093] ${
                          isQuotesLoading ? 'animate-spin' : ''
                        }`}
                      />
                      <span className="truncate">Kurse aktualisieren</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isFxLoading}
                    onClick={() => {
                      setMobileMoreOpen(false);
                      handleRefreshFx();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer tabular-nums"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] ${
                        isFxLoading ? 'animate-spin' : ''
                      }`}
                    />
                    <span className="truncate">USD/EUR aktualisieren ({fxFormatted}&nbsp;€)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      setGuideOverride((prev) => !(prev ?? false));
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>{isGuideOpen ? 'Anleitung einklappen' : 'Anleitung anzeigen'}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        <div className={`wb-no-print ${hasPositions ? 'hidden lg:flex' : 'flex'} flex-wrap items-center gap-2.5 pt-0.5`}>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{hasPositions ? 'Position hinzufügen' : 'Erste Position anlegen'}</span>
          </button>

          {hasPositions && (
          <div className="inline-flex max-w-full min-w-0 items-center gap-1.5">
            <button
              type="button"
              title="Kurse aller Positionen schnell aktualisieren"
              onClick={() => setIsMonthlyModalOpen(true)}
              className="inline-flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 sm:px-3.5 py-1.5 text-left text-xs font-semibold leading-tight text-[#efe7dd] hover:bg-[#e0937a]/[0.22] transition sm:whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="truncate">Monats-Update (30 Sek.)</span>
            </button>
            <InfoTooltip
              title="Monats-Update (30 Sek.)"
              text="Öffnet eine kompakte Fokus-Liste aller Positionen: Neue Kurse eintippen, mit Enter zur nächsten Zeile springen und optional direkt einen Stichtag im Vermögensverlauf speichern."
            />
          </div>
          )}

          {hasPositions && hasActiveAutoQuotes && (
            <button
              type="button"
              onClick={handleManualRefreshQuotes}
              disabled={isQuotesLoading || Date.now() < quoteCooldownUntil}
              title="Automatische EUR-Kurse über /api/quotes aktualisieren (ca. 15 Min. verzögert)"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#7ab093]/35 bg-[#7ab093]/[0.08] px-3 text-xs font-medium text-[#efe7dd]/90 hover:border-[#7ab093]/65 hover:text-[#7ab093] disabled:opacity-55 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 text-[#7ab093] ${
                  isQuotesLoading ? 'animate-spin' : ''
                }`}
              />
              <span>{isQuotesLoading ? 'Aktualisiere…' : 'Kurse aktualisieren'}</span>
            </button>
          )}

          {hasPositions && (!isEditingFx ? (
            <div className="inline-flex max-w-full min-w-0 items-center gap-1.5">
              <div className="inline-flex max-w-full min-w-0 items-center rounded-xl border border-white/[0.12] bg-[#141211] text-[11px] tabular-nums">
                <button
                  type="button"
                  onClick={handleRefreshFx}
                  disabled={isFxLoading}
                  title={`USD/EUR aktualisieren (${fxFormatted} € · ${fxSourceLabel})`}
                  className="inline-flex min-h-[44px] min-w-0 items-center gap-1.5 px-2.5 sm:px-3 font-medium text-[#efe7dd]/80 hover:text-[#e0937a] transition cursor-pointer sm:whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] ${
                      isFxLoading ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="truncate">
                    <span className="lg:hidden">
                      USD/EUR aktualisieren
                      <span className="hidden sm:inline">
                        {' '}
                        ({fxFormatted} € · {fxSourceLabel})
                      </span>
                      <span className="sm:hidden"> · {fxFormatted} €</span>
                    </span>
                    <span className="hidden lg:inline">
                      USD/EUR: {fxFormatted}&nbsp;€
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFxDraftStr(
                      formatDecimalForInput(portfolioState.fxUsdToEur, 4)
                    );
                    setIsEditingFx(true);
                  }}
                  aria-label="USD/EUR-Wechselkurs manuell bearbeiten"
                  title="Wechselkurs manuell eingeben"
                  className="inline-flex min-h-[44px] min-w-[38px] shrink-0 items-center justify-center border-l border-white/10 px-2 text-[#efe7dd]/55 hover:text-[#e0937a] transition cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
              <InfoTooltip
                title="USD/EUR-Referenzkurs (EZB)"
                text="Ruft optional den öffentlichen EZB-Referenzkurs (1 USD in EUR) ab — ohne Übermittlung deiner Depotdaten. Alternativ kannst du den Wechselkurs per Stift-Symbol frei manuell setzen."
              />
            </div>
          ) : (
            <form
              onSubmit={handleSaveManualFx}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#141211] px-2.5 py-1 text-xs"
            >
              <span className="text-[11px] text-[#efe7dd]/65 whitespace-nowrap">
                1 $ =
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={fxDraftStr}
                onChange={(e) => setFxDraftStr(e.target.value)}
                aria-label="Manueller USD zu EUR Kurs"
                className="h-9 w-20 rounded-lg border border-white/15 bg-[#0b0b0b] px-2 text-xs tabular-nums text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
              <span className="text-[11px] text-[#efe7dd]/65">€</span>
              <button
                type="submit"
                className="min-h-[38px] rounded-lg bg-[#e0937a] px-2.5 text-[11px] font-bold text-[#141414] cursor-pointer"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setIsEditingFx(false)}
                className="min-h-[38px] px-1.5 text-[11px] text-[#efe7dd]/60 hover:text-[#efe7dd] cursor-pointer"
              >
                ×
              </button>
            </form>
          ))}
        </div>
      </div>

      {hasPositions && hasActiveAutoQuotes && (
        <div className="wb-no-print -mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/60 tabular-nums">
          <span className="inline-flex items-start gap-2">
            <span
              className="mt-[6px] h-1.5 w-1.5 rounded-full bg-[#7ab093] shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 leading-relaxed">
              {activeAutoSources.usesSparcero
                ? 'Kurse ca. 15 Min. verzögert'
                : 'Spot-Kurse'}
              {' · Stand: '}
              {formatBerlinTimeLabel(
                latestAutoQuoteInfo.latestTradeSec ?? latestAutoQuoteInfo.latestIso
              )}
              {activeAutoSources.usesSparcero ? ' · Data by Sparcero' : ''}
              {activeAutoSources.usesSpot
                ? ' · Spot: gold-api.com · FX: frankfurter.dev'
                : ''}
            </span>
          </span>
          {quoteStatusMsg && (
            <span className="text-[#e0937a]">{quoteStatusMsg}</span>
          )}
        </div>
      )}

      {hasPositions && fxStatusMsg && (
        <p className="wb-no-print -mt-3 text-[11px] text-[#e0937a] tabular-nums">
          {fxStatusMsg}
        </p>
      )}

      {/* Schlanker Empty-State bei 0 Positionen (~1 Bildschirm statt 3,5!) */}
      {!hasPositions ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Schnellstart · 3 typische Bausteine
            </p>
            <div className="wb-no-print flex flex-col divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#131110]">
              <button
                type="button"
                onClick={() =>
                  openCreateModal({
                    asset: getCatalogAssetById('etf-vwce') ?? null,
                  })
                }
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#e0937a]/[0.06] transition cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#f4ede3] leading-snug">
                    Vanguard FTSE All-World
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#efe7dd]/55 tabular-nums">
                    VWCE · ETF · Thesaurierend
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Anlegen</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openCreateModal({
                    asset: getCatalogAssetById('etf-iusa') ?? null,
                  })
                }
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#e0937a]/[0.06] transition cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#f4ede3] leading-snug">
                    iShares S&amp;P 500 Dist
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#efe7dd]/55 tabular-nums">
                    IUSA · ETF · Ausschüttend
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Anlegen</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openCreateModal({
                    asset: getCatalogAssetById('us-nvda') ?? null,
                    query: 'NVDA',
                  })
                }
                className="flex min-h-[58px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#e0937a]/[0.06] transition cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#f4ede3] leading-snug">
                    Einzelaktie
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#efe7dd]/55">
                    z.&nbsp;B. Nvidia, Alphabet, Apple
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Suchen</span>
                </span>
              </button>
            </div>
          </div>

          <p className="text-[11.5px] text-[#efe7dd]/60 leading-relaxed">
            Deine Fundament-Summen bleiben bis zur ersten Position unverändert.
          </p>

          <div className="wb-no-print pt-0.5">
            {!isGuideOpen ? (
              <button
                type="button"
                onClick={() => setGuideOverride(true)}
                aria-expanded={false}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-full border border-white/10 bg-[#141211] px-3.5 text-xs font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#e0937a]" />
                <span>Anleitung anzeigen</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#efe7dd]/55" />
              </button>
            ) : (
              <div className={`${SURFACE_RULE} p-3.5 space-y-2.5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>So funktioniert dein Depot-Cockpit</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuideOverride(false)}
                    aria-expanded={true}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-[#100f0f] px-2.5 text-[11px] font-semibold text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    <span>Einklappen</span>
                    <ChevronDown className="h-3.5 w-3.5 rotate-180 text-[#e0937a]" />
                  </button>
                </div>
                <ol className="space-y-1.5 text-xs leading-relaxed text-[#efe7dd]/70 list-decimal list-inside">
                  <li>Positionen aus {ALL_CATALOG_ASSETS.length} Katalog-Titeln oder manuell anlegen (0&nbsp;€).</li>
                  <li>X-Ray, Dividendenkalender, Kauf-Simulator &amp; Termine nutzen.</li>
                  <li>Automatischer Sync in „Kapitalverteilung“ ohne Doppelzählung.</li>
                </ol>
              </div>
            )}
          </div>
        </div>
      ) : (
      <>
      {/* Ruhige, aufklappbare Kurz-Anleitung (Desktop Pill; auf Mobil über ⋮-Menü erreichbar oder wenn offen) */}
      <div className={`wb-no-print ${isGuideOpen ? 'block' : 'hidden lg:block'}`}>
        {!isGuideOpen ? (
          <button
            type="button"
            onClick={() => setGuideOverride(true)}
            aria-expanded={false}
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-full border border-white/10 bg-[#141211] px-3.5 text-xs font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#e0937a]" />
            <span>Anleitung: So funktioniert dein Depot-Cockpit</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#efe7dd]/55" />
          </button>
        ) : (
          <div className={`${SURFACE_RULE} p-4 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>So funktioniert dein Depot-Cockpit</span>
              </span>
              <button
                type="button"
                onClick={() => setGuideOverride(false)}
                aria-expanded={true}
                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-white/10 bg-[#100f0f] px-2.5 text-[11px] font-semibold text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd] transition cursor-pointer"
              >
                <span>Anleitung einklappen</span>
                <ChevronDown className="h-3.5 w-3.5 rotate-180 text-[#e0937a]" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs leading-relaxed">
              <div className="rounded-xl border border-white/[0.07] bg-[#111010] p-3 space-y-1">
                <strong className="block text-[#efe7dd]">
                  1. Positionen pflegen (0 €)
                </strong>
                <p className="text-[#efe7dd]/65">
                  Manuell oder per Katalog ({ALL_CATALOG_ASSETS.length} Titel);
                  Kurse monatlich in 30 Sek. aktualisieren.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#111010] p-3 space-y-1">
                <strong className="block text-[#efe7dd]">
                  2. Analysieren &amp; verstehen
                </strong>
                <p className="text-[#efe7dd]/65">
                  Sub-Tabs für X-Ray, Dividendenkalender, Kauf-Simulator sowie
                  News &amp; Termine.
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#111010] p-3 space-y-1">
                <strong className="block text-[#efe7dd]">
                  3. Automatischer Sync
                </strong>
                <p className="text-[#efe7dd]/65">
                  Fließt doppelzählungsfrei in „Kapitalverteilung“ und alle
                  relevanten Tabs (03, 09, 10, 11, 12).
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2) Depot-Auswahl (Mobil: einzeiliges Dropdown; Desktop: Pills unverändert) + Konto anlegen */}
      <div className="wb-no-print space-y-2.5">
        {/* Mobil (< lg): QuietSelect Bottom-Sheet Dropdown */}
        <div className="flex lg:hidden items-center gap-2">
          <QuietSelect
            ariaLabel="Depot filtern"
            sheetTitle="Depot auswählen"
            value={selectedAccountId}
            onChange={(val) => setSelectedAccountId(val)}
            options={[
              {
                value: 'all',
                label: `Depot: Gesamt (${portfolioState.positions.length})`,
              },
              ...portfolioState.accounts.map((acc) => {
                const count = portfolioState.positions.filter(
                  (p) => p.accountId === acc.id
                ).length;
                return {
                  value: acc.id,
                  label: `${acc.name} (${count})`,
                };
              }),
            ]}
            className="flex-1 min-w-0"
            triggerClassName="border-[#e0937a]/35 bg-[#141211] text-xs font-semibold"
          />
          <button
            type="button"
            onClick={() => setIsAddingAccount((prev) => !prev)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-dashed border-[#e0937a]/45 bg-transparent px-3 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.12] transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Depot</span>
          </button>
        </div>
        {selectedCustomEmptyAccount && (
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() =>
                handleDeleteEmptyAccount(selectedCustomEmptyAccount.id)
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#141211] px-3 text-[11px] font-medium text-[#efe7dd]/65 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Leeres Depot „{selectedCustomEmptyAccount.name}“ löschen</span>
            </button>
          </div>
        )}

        {/* Desktop (lg+): Depot-Pills unverändert */}
        <div className="hidden lg:flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedAccountId('all')}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
              selectedAccountId === 'all'
                ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                : 'border-white/10 bg-[#141211] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
            }`}
          >
            <span>Gesamt</span>
            <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px]">
              {portfolioState.positions.length}
            </span>
          </button>

          {portfolioState.accounts.map((acc) => {
            const count = portfolioState.positions.filter(
              (p) => p.accountId === acc.id
            ).length;
            const active = selectedAccountId === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedAccountId(acc.id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
                  active
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#141211] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: acc.color }}
                />
                <span>{acc.name}</span>
                {count > 0 && (
                  <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px]">
                    {count}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsAddingAccount((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-dashed border-[#e0937a]/45 bg-transparent px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/[0.12] transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Depot</span>
          </button>

          {selectedCustomEmptyAccount && (
            <button
              type="button"
              onClick={() =>
                handleDeleteEmptyAccount(selectedCustomEmptyAccount.id)
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/10 bg-[#141211] px-3 text-[11px] font-medium text-[#efe7dd]/65 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Leeres Depot „{selectedCustomEmptyAccount.name}“ löschen</span>
            </button>
          )}
        </div>

        {isAddingAccount && (
          <form
            onSubmit={handleCreateAccount}
            className={`${SURFACE_DATA} flex flex-wrap items-center gap-2.5 p-3.5`}
          >
            <input
              type="text"
              value={newAccountName}
              onChange={(e) => setNewAccountName(e.target.value)}
              placeholder="Name des Depots (z. B. Scalable, Junior-Depot)…"
              className="min-h-[44px] flex-1 min-w-[180px] rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
            />
            <div className="flex items-center gap-1.5">
              {ACCOUNT_PALETTE.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setNewAccountColor(col)}
                  aria-label={`Farbe ${col}`}
                  className={`h-7 w-7 rounded-full border transition cursor-pointer ${
                    newAccountColor === col
                      ? 'scale-110 border-[#efe7dd] ring-2 ring-[#e0937a]/50'
                      : 'border-white/15 opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
            >
              Anlegen
            </button>
            <button
              type="button"
              onClick={() => setIsAddingAccount(false)}
              className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#0e0d0d] px-3 text-xs text-[#efe7dd]/75 hover:text-[#efe7dd] transition cursor-pointer"
            >
              Abbrechen
            </button>
          </form>
        )}
      </div>

      {/* 3) Hero-Kennzahl + 5 Sub-Tabs (Mobil direkt unterm Hero!) + Chart-Bereich */}
      <div className="flex flex-col lg:grid lg:grid-cols-12 gap-4 lg:items-stretch">
        {/* Links (order-1): Gesamt-Depotwert + ehrliche Performance-Kennzahlen + 3 Basis-KPIs */}
        <div
          className={`order-1 lg:col-span-7 ${SURFACE_DATA} p-4 sm:p-5 flex flex-col justify-between gap-3.5 lg:gap-4`}
        >
          <div className="space-y-2.5">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#efe7dd]/60">
                {selectedAccountId === 'all'
                  ? 'GESAMT-DEPOTWERT'
                  : `DEPOTWERT · ${
                      accountMap.get(selectedAccountId)?.name ?? 'Auswahl'
                    }`}
              </p>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
                <p className="font-serif-elegant text-3xl sm:text-4xl font-bold text-[#efe7dd] tabular-nums">
                  {formatEuroDe(filteredAgg.totalValueEuro)}
                </p>
                {hasKnownCostInView ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      filteredAgg.totalGainEuro >= 0
                        ? STATUS_POSITIVE.pill
                        : STATUS_CAUTION.pill
                    }`}
                  >
                    <span>{filteredAgg.totalGainEuro >= 0 ? '↗' : '↘'}</span>
                    <span>
                      {formatSignedEuroDe(filteredAgg.totalGainEuro)} (
                      {formatSignedPctDe(filteredAgg.totalGainPct)})
                    </span>
                  </span>
                ) : filteredAgg.hasLastUpdateDelta ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      filteredAgg.lastUpdateDeltaEuro >= 0
                        ? STATUS_POSITIVE.pill
                        : STATUS_CAUTION.pill
                    }`}
                  >
                    <span>
                      {filteredAgg.lastUpdateDeltaEuro >= 0 ? '↗' : '↘'}
                    </span>
                    <span>
                      {formatSignedEuroDe(filteredAgg.lastUpdateDeltaEuro)} (
                      {formatSignedPctDe(filteredAgg.lastUpdateDeltaPct)}) seit
                      Update
                    </span>
                  </span>
                ) : null}
              </div>
            </div>

            {filteredAgg.positionsMissingBuyInCount > 0 && (
              <div
                className={`wb-no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs tabular-nums ${STATUS_HINT.box}`}
              >
                <span>
                  Bei {filteredAgg.positionsMissingBuyInCount}{' '}
                  {filteredAgg.positionsMissingBuyInCount === 1
                    ? 'Position'
                    : 'Positionen'}{' '}
                  fehlt der Buy-in (für P/L &amp; Gesamtrendite).
                </span>
                <button
                  type="button"
                  onClick={handleSetCurrentPricesAsBuyIn}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-lg border border-[#e0937a]/50 bg-[#141211] px-3 text-[11px] font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5 text-[#e0937a]" />
                  <span>Heutige Kurse als Buy-in setzen</span>
                </button>
              </div>
            )}
          </div>

          {/* Kompakte 1-Zeilen-Info + Aufklappbare Zusatz-Kennzahlen nur auf Mobil (< lg) */}
          <div className="lg:hidden space-y-2 border-t border-white/[0.08] pt-2.5 text-[11.5px] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#efe7dd]/70">
              <span>
                Einstand{' '}
                <strong className="text-[#f4ede3]">
                  {hasKnownCostInView ? formatEuroDe(filteredAgg.totalCostBasisEuro) : '–'}
                </strong>
              </span>
              <span className="text-white/20">·</span>
              <span>
                Div. ca.{' '}
                <strong className="text-[#e0937a]">
                  {formatEuroDe(filteredAgg.expectedAnnualDividendEuro)}/J.
                </strong>
              </span>
            </div>
            <button
              type="button"
              aria-expanded={showMoreHeroKpisMobile}
              onClick={() => setShowMoreHeroKpisMobile((prev) => !prev)}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[11.5px] font-medium text-[#e0937a] bg-transparent border-0 p-0 cursor-pointer"
            >
              <span>Weitere Kennzahlen (IZF, TTWROR, TER)</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showMoreHeroKpisMobile ? 'rotate-180' : ''
                }`}
              />
            </button>
            {showMoreHeroKpisMobile && (
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div className="rounded-lg border border-white/[0.08] bg-[#14110f] px-2.5 py-2">
                  <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/50">
                    IZF p. a.
                  </span>
                  <strong className="mt-0.5 block text-[#f4ede3]">
                    {xirrMetrics.izfPct !== null
                      ? `${formatSignedPctDe(xirrMetrics.izfPct, 1)}`
                      : '–'}
                  </strong>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#14110f] px-2.5 py-2">
                  <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/50">
                    TTWROR
                  </span>
                  <strong className="mt-0.5 block text-[#f4ede3]">
                    {ttwrorMetrics.ttwrorPct !== null
                      ? formatSignedPctDe(ttwrorMetrics.ttwrorPct, 1)
                      : 'ab 2 T.'}
                  </strong>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#14110f] px-2.5 py-2">
                  <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/50">
                    ETF-TER
                  </span>
                  <strong className="mt-0.5 block text-[#f4ede3]">
                    {hasEtfInView ? formatPctDe(filteredAgg.weightedEtfTerPct, 2, 2) : '–'}
                  </strong>
                </div>
              </div>
            )}
          </div>

          {/* 3 ehrliche Performance-Kacheln: Desktop (>= lg) vollständig offen */}
          <div className="hidden lg:grid grid-cols-3 gap-2.5 tabular-nums text-xs">
            {/* 1. Gesamtrendite */}
            <div className={`${SURFACE_RULE} p-3 space-y-1`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                <span>Gesamtrendite</span>
                <InfoTooltip
                  title="Gesamtrendite (absolut & % seit Kauf)"
                  text="Dein gesamter Buchgewinn oder -verlust gegenüber deinem Einstandswert (vor Steuern). Im Gegensatz zu IZF und TTWROR spielt hier die Haltedauer keine Rolle."
                />
              </span>
              <strong
                className={`block text-sm font-bold ${
                  hasKnownCostInView
                    ? filteredAgg.totalGainEuro >= 0
                      ? STATUS_POSITIVE.text
                      : STATUS_CAUTION.text
                    : filteredAgg.hasLastUpdateDelta
                      ? filteredAgg.lastUpdateDeltaEuro >= 0
                        ? STATUS_POSITIVE.text
                        : STATUS_CAUTION.text
                      : 'text-[#efe7dd]/55'
                }`}
              >
                {hasKnownCostInView
                  ? `${formatSignedEuroDe(
                      filteredAgg.totalGainEuro
                    )} (${formatSignedPctDe(filteredAgg.totalGainPct)})`
                  : filteredAgg.hasLastUpdateDelta
                    ? `${formatSignedEuroDe(
                        filteredAgg.lastUpdateDeltaEuro
                      )} (${formatSignedPctDe(filteredAgg.lastUpdateDeltaPct)})`
                    : '–'}
              </strong>
              <span className="block text-[10.5px] text-[#efe7dd]/50">
                {!hasKnownCostInView && filteredAgg.hasLastUpdateDelta
                  ? 'Seit letztem Update (Buy-in fehlt)'
                  : filteredAgg.expectedAnnualDividendEuro > 0
                    ? `zuzügl. ca. ${formatEuroDe(
                        filteredAgg.expectedAnnualDividendEuro
                      )}/J. Div.`
                    : hasKnownCostInView
                      ? 'Buchgewinn vor Steuern'
                      : 'Buy-in für P/L ergänzen'}
              </span>
            </div>

            {/* 2. IZF p. a. (XIRR-Näherung) */}
            <div className={`${SURFACE_RULE} p-3 space-y-1`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                <span>IZF p. a. (ca.)</span>
                <InfoTooltip
                  title="IZF p. a. (Interner Zinsfuß / XIRR)"
                  text="Deine geld- und zeitgewichtete Jahresrendite auf Einmalkauf-Basis ab dem hinterlegten Kaufdatum (mind. 30 Tage Haltedauer). Zeigt, mit welchem festen Jahreszins dein investiertes Kapital auf den heutigen Wert gewachsen wäre."
                />
              </span>
              <strong
                className={`block text-sm font-bold ${
                  xirrMetrics.izfPct !== null
                    ? xirrMetrics.izfPct >= 0
                      ? STATUS_POSITIVE.text
                      : STATUS_CAUTION.text
                    : 'text-[#efe7dd]/55'
                }`}
              >
                {xirrMetrics.izfPct !== null
                  ? `ca. ${formatSignedPctDe(xirrMetrics.izfPct, 1)} p. a.`
                  : '–'}
              </strong>
              <span className="block text-[10.5px] text-[#efe7dd]/50">
                {xirrMetrics.izfPct !== null && xirrMetrics.earliestDate
                  ? `Einmalkauf-Basis ab ${formatIsoDateDe(
                      xirrMetrics.earliestDate
                    )}`
                  : 'Kaufdatum opt. (ab 30 T.)'}
              </span>
            </div>

            {/* 3. TTWROR (Zeitgewichtete Rendite) */}
            <div className={`${SURFACE_RULE} p-3 space-y-1`}>
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                <span>TTWROR</span>
                <InfoTooltip
                  title="TTWROR (Zeitgewichtete Rendite)"
                  text="Misst die reine Marktleistung deines Depots zwischen deinen gespeicherten Stichtagen (Snapshots / Monats-Updates an mindestens 2 verschiedenen Kalendertagen) und rechnet neue Einzahlungen heraus — ideal zum fairen Vergleich mit einem Welt-Index."
                />
              </span>
              <strong
                className={`block text-sm font-bold ${
                  ttwrorMetrics.ttwrorPct !== null
                    ? ttwrorMetrics.ttwrorPct >= 0
                      ? STATUS_POSITIVE.text
                      : STATUS_CAUTION.text
                    : 'text-[#efe7dd]/55'
                }`}
              >
                {ttwrorMetrics.ttwrorPct !== null
                  ? formatSignedPctDe(ttwrorMetrics.ttwrorPct, 1)
                  : 'Ab 2 versch. Tagen'}
              </strong>
              <span className="block text-[10.5px] text-[#efe7dd]/50">
                {ttwrorMetrics.ttwrorPct !== null
                  ? `Über ${ttwrorMetrics.snapshotCount} Depot-Stichtage`
                  : 'Über Verlaufs-Stände'}
              </span>
            </div>
          </div>

          <div className="hidden lg:grid grid-cols-3 gap-2.5 xl:gap-3 border-t border-white/10 pt-3.5 text-xs tabular-nums items-start">
            <div className="flex flex-col justify-start items-start gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] leading-4 text-[#efe7dd]/60">
                <span>Einstand / Investiert</span>
                <InfoTooltip
                  title="Einstand / Investiert"
                  text="Die Summe deiner ursprünglich investierten Kaufbeträge (auf Basis der Positionen mit hinterlegtem Ø-Kaufkurs bzw. Buy-in)."
                />
              </span>
              {hasKnownCostInView ? (
                <strong className="text-[#efe7dd] leading-5">
                  {formatEuroDe(filteredAgg.totalCostBasisEuro)}
                </strong>
              ) : filteredPositions.length > 0 ? (
                <button
                  type="button"
                  onClick={() => openEditModal(filteredPositions[0])}
                  className="wb-no-print min-h-[44px] sm:min-h-0 font-semibold text-[#d8a47f] hover:text-[#e0937a] underline underline-offset-2 cursor-pointer bg-transparent border-0 p-0 leading-5"
                >
                  Buy-in fehlt →
                </button>
              ) : (
                <strong className="text-[#efe7dd] leading-5">–</strong>
              )}
              <span className="text-[11px] text-[#efe7dd]/50">
                {hasKnownCostInView
                  ? `über ${filteredAgg.knownCostPositionsCount} ${
                      filteredAgg.knownCostPositionsCount === 1
                        ? 'Position'
                        : 'Positionen'
                    }`
                  : filteredPositions.length > 0
                    ? 'für P/L & Rendite ergänzen'
                    : 'noch keine Position'}
              </span>
            </div>

            <div className="flex flex-col justify-start items-start gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] leading-4 text-[#efe7dd]/60">
                <span>Gew. ETF-TER / TD</span>
                <InfoTooltip
                  title="Gewichtete ETF-Kostenquote (TER & TD)"
                  text="Volumengewichtete laufende Kostenquote deiner ETFs im gewählten Depot. Liegt eine historische Tracking Difference (TD) vor, wird sie daneben ausgewiesen."
                />
              </span>
              <strong className="text-[#efe7dd] leading-5">
                {hasEtfInView
                  ? `${formatPctDe(filteredAgg.weightedEtfTerPct, 2, 2)} · TD ${
                      hasExplicitTdInView
                        ? formatPctDe(filteredAgg.weightedEtfTdPct, 2, 2)
                        : '–'
                    }`
                  : '–'}
              </strong>
              <span className="text-[11px] text-[#efe7dd]/50">
                {hasEtfInView
                  ? `ca. ${formatEuroDe(etfAnnualCostEuro)}/J. ETF-Kosten`
                  : 'keine ETFs im Depot'}
              </span>
            </div>

            <div className="flex flex-col justify-start items-start gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] leading-4 text-[#efe7dd]/60">
                <span>Erw. Ausschüttung</span>
                <InfoTooltip
                  title="Erwartete Ausschüttung, Dividendenrendite & YoC"
                  text="Unverbindliche Schätzung deiner jährlichen Brutto-Dividenden und ETF-Ausschüttungen samt Gesamt-Dividendenrendite auf den aktuellen Depotwert (und YoC auf deinen Einstand). Ein Klick öffnet direkt den 12-Monats-Dividendenkalender."
                />
              </span>
              <button
                type="button"
                onClick={() => setActiveSubTab('dividends')}
                className="group inline-flex min-h-[44px] sm:min-h-0 flex-col justify-start items-start gap-1.5 text-left cursor-pointer bg-transparent border-0 p-0"
              >
                <strong className="inline-flex flex-wrap items-center gap-1.5 text-[#e0937a] group-hover:text-[#efe7dd] transition leading-5">
                  <span>ca. {formatEuroDe(filteredAgg.expectedAnnualDividendEuro)} / J.</span>
                  <span className="rounded border border-[#e0937a]/30 bg-[#e0937a]/10 px-1.5 py-0 text-[10.5px] leading-4 font-semibold text-[#e0937a]">
                    ca. {formatPctDe(heroDivYieldPct, 2, 2)} p. a.
                  </span>
                </strong>
                <span className="inline-flex flex-wrap items-center gap-1 text-[11px] text-[#efe7dd]/50 group-hover:text-[#e0937a] transition">
                  <span>
                    ca.{' '}
                    {formatEuroDe(filteredAgg.expectedAnnualDividendEuro / 12)}
                    /Mt.
                  </span>
                  {heroYocPct !== null && (
                    <span className="text-[#efe7dd]/70">
                      · YoC: ca. {formatPctDe(heroYocPct, 2, 2)}
                    </span>
                  )}
                  <span className="wb-no-print inline-flex items-center gap-0.5 font-semibold text-[#e0937a] underline underline-offset-2">
                    <span>→ zum Kalender</span>
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Rechts (order-3 auf Mobil, lg:order-2 auf Desktop): Kompakter Schnellstart / Visueller Vergleich */}
        <div
          className={`order-3 lg:order-2 lg:col-span-5 ${SURFACE_DATA} p-4 sm:p-5 flex flex-col justify-between space-y-4`}
        >
          {portfolioState.positions.length === 0 ? (
            <div className="flex flex-col justify-between h-full space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                  Schnellstart · 1-Klick-Katalog-Vorlagen
                </p>
                <p className="text-xs text-[#efe7dd]/75 leading-relaxed">
                  Wähle einen typischen Kern-Baustein oder durchsuche den Katalog nach ISIN,
                  WKN, Ticker oder Namen — Stammdaten wie TER und Ausschüttungsmonate werden sofort vorbelegt:
                </p>
              </div>

              <div className="wb-no-print flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openCreateModal({
                      asset: getCatalogAssetById('etf-iusa') ?? null,
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>iShares S&amp;P 500 Dist (IUSA)</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openCreateModal({
                      asset: getCatalogAssetById('etf-vwce') ?? null,
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Vanguard FTSE All-World (VWCE)</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openCreateModal({
                      asset: getCatalogAssetById('us-nvda') ?? null,
                      query: 'NVDA',
                    })
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#111010] px-3.5 py-2 text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-[#e0937a]" />
                  <span>Nvidia / Alphabet</span>
                </button>

                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#111010] px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:border-[#e0937a]/45 transition cursor-pointer"
                >
                  <span>Eigene Position suchen →</span>
                </button>
              </div>

              <p className={`${SURFACE_RULE} px-3.5 py-2.5 text-[11px] text-[#efe7dd]/65 leading-relaxed`}>
                Solange hier nichts aktiviert ist, bleiben deine bestehenden
                Fundament-Summen (30.000 €) zu 100 % unverändert.
              </p>
            </div>
          ) : filteredPositions.length === 0 ? (
            <div className="flex flex-col items-start justify-center h-full space-y-3 py-4">
              <p className="text-sm font-semibold text-[#efe7dd]">
                In diesem Depot sind noch keine Positionen hinterlegt.
              </p>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Position in diesem Depot anlegen</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mobil (< lg): Grafische Übersicht einklappbar, damit keine doppelte Liste über den Positionen steht */}
              <button
                type="button"
                aria-expanded={showVisualChartMobile}
                onClick={() => setShowVisualChartMobile((prev) => !prev)}
                className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
              >
                <span className="min-w-0 truncate text-[12.5px] font-semibold text-[#efe7dd]">
                  <span className="text-[#e0937a]">Grafische Übersicht</span>
                  <span className="text-[#efe7dd]/60 font-normal"> · Wert / Typ / Verlauf</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                    showVisualChartMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div className={`${showVisualChartMobile ? 'space-y-3.5' : 'hidden lg:block lg:space-y-3.5 print:block print:space-y-3.5'}`}>
              {/* Umschalter: Mobil schlankes 1-Zeilen-Segmented-Control (Wert | Typ | Verlauf); Desktop volle Pills */}
              <div className="wb-no-print">
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#14110f] p-1 lg:hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setVisualTab('costVsValue')}
                    className={`min-h-[38px] rounded-lg px-2 font-semibold transition cursor-pointer ${
                      visualTab === 'costVsValue'
                        ? 'bg-[#e0937a]/20 text-[#e0937a]'
                        : 'text-[#efe7dd]/65 hover:text-[#f4ede3]'
                    }`}
                  >
                    Wert
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualTab('byType')}
                    className={`min-h-[38px] rounded-lg px-2 font-semibold transition cursor-pointer ${
                      visualTab === 'byType'
                        ? 'bg-[#e0937a]/20 text-[#e0937a]'
                        : 'text-[#efe7dd]/65 hover:text-[#f4ede3]'
                    }`}
                  >
                    Typ
                  </button>
                  <button
                    type="button"
                    disabled={snapshots.length < 2}
                    onClick={() => {
                      if (snapshots.length >= 2) setVisualTab('snapshots');
                    }}
                    className={`min-h-[38px] rounded-lg px-2 font-semibold transition ${
                      snapshots.length < 2
                        ? 'text-[#efe7dd]/40 opacity-50 cursor-not-allowed'
                        : visualTab === 'snapshots'
                          ? 'bg-[#e0937a]/20 text-[#e0937a] cursor-pointer'
                          : 'text-[#efe7dd]/65 hover:text-[#f4ede3] cursor-pointer'
                    }`}
                  >
                    Verlauf
                  </button>
                </div>

                <div className="hidden lg:flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVisualTab('costVsValue')}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                        visualTab === 'costVsValue'
                          ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#100f0f] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      Einstand vs. Marktwert
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisualTab('byType')}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                        visualTab === 'byType'
                          ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#100f0f] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      Verteilung nach Typ
                    </button>
                    <button
                      type="button"
                      disabled={snapshots.length < 2}
                      title={
                        snapshots.length < 2
                          ? 'Erst aktiv ab mindestens 2 gespeicherten Ständen im Vermögensverlauf (Zone 04)'
                          : 'Verlauf aus deinen gespeicherten Vermögens-Ständen anzeigen'
                      }
                      onClick={() => {
                        if (snapshots.length >= 2) setVisualTab('snapshots');
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                        snapshots.length < 2
                          ? 'border-white/10 bg-[#100f0f] text-[#efe7dd]/50 opacity-45 cursor-not-allowed'
                          : visualTab === 'snapshots'
                            ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#efe7dd] cursor-pointer'
                            : 'border-white/10 bg-[#100f0f] text-[#efe7dd]/65 hover:text-[#efe7dd] cursor-pointer'
                      }`}
                    >
                      Verlauf aus Snapshots
                      {snapshots.length < 2 ? ' (ab 2 Ständen)' : ''}
                    </button>
                  </div>
                </div>
              </div>

              {visualTab === 'costVsValue' && (
                <div className="space-y-2.5">
                  {(() => {
                    const topRows = [...enrichedRows]
                      .sort(
                        (a, b) =>
                          b.metrics.marketValueEuro - a.metrics.marketValueEuro
                      )
                      .slice(0, 5);
                    const maxBar = Math.max(
                      1,
                      ...topRows.map((r) =>
                        Math.max(
                          r.metrics.marketValueEuro,
                          r.metrics.costBasisEuro ?? 0
                        )
                      )
                    );
                    return topRows.map((r) => {
                      const valPct =
                        (r.metrics.marketValueEuro / maxBar) * 100;
                      const costPct =
                        r.metrics.costBasisEuro !== null
                          ? (r.metrics.costBasisEuro / maxBar) * 100
                          : 0;
                      return (
                        <div
                          key={r.position.id}
                          className="space-y-1 text-xs tabular-nums"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-[#efe7dd]">
                              <strong className="text-[#e0937a] mr-1">
                                {r.displayTicker}
                              </strong>
                              {(r.metrics.effectiveDistPolicy === 'acc' ||
                                r.metrics.effectiveDistPolicy === 'dist') && (
                                <span className="mr-1.5 rounded border border-white/15 bg-white/[0.04] px-1 py-0 text-[9.5px] font-semibold text-[#efe7dd]/75">
                                  {r.metrics.effectiveDistPolicy === 'acc' ? 'Acc' : 'Dist'}
                                </span>
                              )}
                              {r.displayTitle}
                            </span>
                            <span className="shrink-0 flex items-center gap-2">
                              <strong className="text-[#efe7dd]">
                                {formatEuroDe(r.metrics.marketValueEuro)}
                              </strong>
                              {r.metrics.hasKnownCostBasis &&
                                r.metrics.unrealizedGainEuro !== null && (
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      r.metrics.unrealizedGainEuro >= 0
                                        ? STATUS_POSITIVE.text
                                        : STATUS_CAUTION.text
                                    }`}
                                  >
                                    {formatSignedEuroDe(
                                      r.metrics.unrealizedGainEuro
                                    )}
                                  </span>
                                )}
                            </span>
                          </div>

                          <div className="space-y-1">
                            {r.metrics.costBasisEuro !== null && (
                              <div className="flex items-center gap-2">
                                <span className="w-14 shrink-0 text-[10px] text-[#efe7dd]/50">
                                  Einstand
                                </span>
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                                  <div
                                    className="h-full rounded-full bg-[#efe7dd]/35"
                                    style={{ width: `${Math.max(2, costPct)}%` }}
                                  />
                                </div>
                              </div>
                            )}
                            <div className="flex items-center gap-2">
                              <span className="w-14 shrink-0 text-[10px] text-[#e0937a]/85">
                                Wert
                              </span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#c47a63] to-[#e0937a]"
                                  style={{ width: `${Math.max(2, valPct)}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                  {filteredAgg.positionsMissingBuyInCount > 0 && (
                    <p className="pt-1 text-[11px] text-[#d8a47f]/90 leading-relaxed">
                      Ergänze den Ø-Kaufkurs (Buy-in) für den
                      Einstand-vs.-Wert-Vergleich.
                    </p>
                  )}
                </div>
              )}

              {visualTab === 'byType' && (
                <div className="space-y-3.5 pt-1">
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06] gap-px">
                    {typeDistribution
                      .filter((b) => b.pct > 0)
                      .map((b) => (
                        <div
                          key={b.id}
                          style={{
                            width: `${b.pct}%`,
                            backgroundColor: b.color,
                          }}
                          className="h-full transition-all duration-300"
                        />
                      ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs tabular-nums">
                    {typeDistribution.map((b) => (
                      <div key={b.id} className={`${SURFACE_RULE} p-2.5`}>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: b.color }}
                          />
                          <span className="truncate text-[11px] text-[#efe7dd]/75">
                            {b.label}
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-[#efe7dd]">
                          {formatEuroDe(b.value)}{' '}
                          <span className="text-[10.5px] font-normal text-[#efe7dd]/55">
                            ({formatPctDe(b.pct, 1, 1)})
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {visualTab === 'snapshots' && snapshots.length >= 2 && (
                <div className="space-y-2">
                  {(() => {
                    const recent = snapshots.slice(-8);
                    const vals = recent.map((s) => Math.max(0, s.grossAssets));
                    const maxV = Math.max(1000, ...vals);
                    const niceMax = Math.ceil(maxV / 5000) * 5000;
                    const w = 420;
                    const h = 110;
                    const pts = recent.map((s, i) => {
                      const x =
                        recent.length > 1
                          ? 16 + (i / (recent.length - 1)) * (w - 32)
                          : w / 2;
                      const y =
                        h -
                        16 -
                        (Math.max(0, s.grossAssets) / Math.max(1, niceMax)) *
                          (h - 32);
                      return { x, y, snap: s };
                    });
                    const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
                    return (
                      <div>
                        <div className="flex items-center justify-between text-[10.5px] text-[#efe7dd]/55 tabular-nums mb-1">
                          <span>0 €</span>
                          <span>Max: {formatAxisKEuro(niceMax)}</span>
                        </div>
                        <svg
                          viewBox={`0 0 ${w} ${h}`}
                          className="h-28 w-full overflow-visible rounded-xl border border-white/10 bg-[#0e0d0d]"
                          role="img"
                          aria-label="Gespeicherte Stichtage aus dem Vermögensverlauf"
                        >
                          <polyline
                            fill="none"
                            stroke="#e0937a"
                            strokeWidth="2"
                            points={poly}
                          />
                          {pts.map((p) => (
                            <circle
                              key={p.snap.date}
                              cx={p.x}
                              cy={p.y}
                              r="4"
                              fill="#121010"
                              stroke="#e0937a"
                              strokeWidth="2"
                            />
                          ))}
                        </svg>
                        <div className="mt-1 flex justify-between text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                          <span>{formatIsoDateDe(recent[0].date)}</span>
                          <span>
                            Echte gespeicherte Stichtage (Bruttovermögen)
                          </span>
                          <span>
                            {formatIsoDateDe(recent[recent.length - 1].date)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
              </div>
            </div>
          )}
        </div>
      {/* 4) Kräftig akzentuierte 5-Sub-Tab-Hauptsteuerleiste (Mobil: direkt unter dem Hero via order-2; Desktop unverändert in Zeile 2!) */}
      <div className="wb-no-print order-2 lg:order-3 lg:col-span-12 space-y-2.5 lg:border-t lg:border-white/[0.08] lg:pt-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 lg:flex lg:flex-nowrap lg:items-center lg:gap-1.5 rounded-2xl border border-[#e0937a]/[0.22] bg-[#12100f] p-1.5">
          {/* 1. Positionen */}
          <button
            type="button"
            onClick={() => setActiveSubTab('positions')}
            className={`min-w-0 overflow-hidden inline-flex min-h-[44px] whitespace-nowrap lg:flex-1 lg:basis-auto justify-center items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-2.5 lg:px-2.5 xl:px-3.5 py-2 text-[11.5px] sm:text-xs lg:text-[13px] transition cursor-pointer tabular-nums ${
              activeSubTab === 'positions'
                ? 'border border-[#e0937a] bg-gradient-to-r from-[#e0937a] to-[#d08067] font-bold text-[#141414] shadow-[0_6px_18px_rgba(224,147,122,0.28)]'
                : 'border border-white/[0.10] bg-[#191716] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/55 hover:bg-[#1f1a18] hover:text-[#efe7dd]'
            }`}
          >
            <List
              className={`h-3.5 w-3.5 shrink-0 ${
                activeSubTab === 'positions'
                  ? 'text-[#141414]'
                  : 'text-[#e0937a]'
              }`}
            />
            <span className="truncate">Positionen</span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${
                activeSubTab === 'positions'
                  ? 'bg-[#141414]/20 font-bold text-[#141414]'
                  : 'border border-white/15 bg-white/[0.07] font-semibold text-[#efe7dd]/90'
              }`}
            >
              {filteredPositions.length}
            </span>
          </button>

          {/* 2. X-Ray */}
          <button
            type="button"
            onClick={() => setActiveSubTab('xray')}
            className={`min-w-0 overflow-hidden inline-flex min-h-[44px] whitespace-nowrap lg:flex-1 lg:basis-auto justify-center items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-2.5 lg:px-2.5 xl:px-3.5 py-2 text-[11.5px] sm:text-xs lg:text-[13px] transition cursor-pointer tabular-nums ${
              activeSubTab === 'xray'
                ? 'border border-[#e0937a] bg-gradient-to-r from-[#e0937a] to-[#d08067] font-bold text-[#141414] shadow-[0_6px_18px_rgba(224,147,122,0.28)]'
                : 'border border-white/[0.10] bg-[#191716] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/55 hover:bg-[#1f1a18] hover:text-[#efe7dd]'
            }`}
          >
            <Layers
              className={`h-3.5 w-3.5 shrink-0 ${
                activeSubTab === 'xray' ? 'text-[#141414]' : 'text-[#e0937a]'
              }`}
            />
            <span className="truncate">X-Ray</span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                activeSubTab === 'xray'
                  ? 'bg-[#141414]/20 text-[#141414]'
                  : xrayAlertCount > 0
                    ? `border ${STATUS_HINT.pill}`
                    : `border ${STATUS_POSITIVE.pill}`
              }`}
            >
              {xrayAlertCount > 0 ? `${xrayAlertCount}\u00a0!` : 'OK'}
            </span>
          </button>

          {/* 3. Dividenden */}
          <button
            type="button"
            onClick={() => setActiveSubTab('dividends')}
            className={`min-w-0 overflow-hidden inline-flex min-h-[44px] whitespace-nowrap lg:flex-1 lg:basis-auto justify-center items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-2.5 lg:px-2.5 xl:px-3.5 py-2 text-[11.5px] sm:text-xs lg:text-[13px] transition cursor-pointer tabular-nums ${
              activeSubTab === 'dividends'
                ? 'border border-[#e0937a] bg-gradient-to-r from-[#e0937a] to-[#d08067] font-bold text-[#141414] shadow-[0_6px_18px_rgba(224,147,122,0.28)]'
                : 'border border-white/[0.10] bg-[#191716] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/55 hover:bg-[#1f1a18] hover:text-[#efe7dd]'
            }`}
          >
            <Calendar
              className={`h-3.5 w-3.5 shrink-0 ${
                activeSubTab === 'dividends'
                  ? 'text-[#141414]'
                  : 'text-[#e0937a]'
              }`}
            />
            <span className="truncate">Dividenden</span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                activeSubTab === 'dividends'
                  ? 'bg-[#141414]/20 text-[#141414]'
                  : `border ${STATUS_POSITIVE.pill}`
              }`}
            >
              <span className="sm:hidden">{formatEuroDe(filteredAgg.expectedAnnualDividendEuro)}</span>
              <span className="hidden sm:inline">ca.&nbsp;{formatEuroDe(filteredAgg.expectedAnnualDividendEuro)}</span>
            </span>
          </button>

          {/* 4. Kauf-Simulator */}
          <button
            type="button"
            onClick={() => setActiveSubTab('simulator')}
            className={`min-w-0 overflow-hidden inline-flex min-h-[44px] whitespace-nowrap lg:flex-1 lg:basis-auto justify-center items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-2.5 lg:px-2.5 xl:px-3.5 py-2 text-[11.5px] sm:text-xs lg:text-[13px] transition cursor-pointer ${
              activeSubTab === 'simulator'
                ? 'border border-[#e0937a] bg-gradient-to-r from-[#e0937a] to-[#d08067] font-bold text-[#141414] shadow-[0_6px_18px_rgba(224,147,122,0.28)]'
                : 'border border-white/[0.10] bg-[#191716] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/55 hover:bg-[#1f1a18] hover:text-[#efe7dd]'
            }`}
          >
            <Sparkles
              className={`h-3.5 w-3.5 shrink-0 ${
                activeSubTab === 'simulator'
                  ? 'text-[#141414]'
                  : 'text-[#e0937a]'
              }`}
            />
            <span className="truncate">Kauf-Simulator</span>
            <span
              className={`hidden xl:inline shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${
                activeSubTab === 'simulator'
                  ? 'bg-[#141414]/20 font-bold text-[#141414]'
                  : 'border border-[#e0937a]/35 bg-[#e0937a]/[0.12] font-semibold text-[#e0937a]'
              }`}
            >
              Test
            </span>
          </button>

          {/* 5. News & Termine */}
          <button
            type="button"
            onClick={() => setActiveSubTab('news')}
            className={`col-span-2 sm:col-span-1 min-w-0 overflow-hidden inline-flex min-h-[44px] whitespace-nowrap lg:flex-1 lg:basis-auto justify-center items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-2.5 lg:px-2.5 xl:px-3.5 py-2 text-[11.5px] sm:text-xs lg:text-[13px] transition cursor-pointer tabular-nums ${
              activeSubTab === 'news'
                ? 'border border-[#e0937a] bg-gradient-to-r from-[#e0937a] to-[#d08067] font-bold text-[#141414] shadow-[0_6px_18px_rgba(224,147,122,0.28)]'
                : 'border border-white/[0.10] bg-[#191716] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/55 hover:bg-[#1f1a18] hover:text-[#efe7dd]'
            }`}
          >
            <Newspaper
              className={`h-3.5 w-3.5 shrink-0 ${
                activeSubTab === 'news' ? 'text-[#141414]' : 'text-[#e0937a]'
              }`}
            />
            <span className="truncate">News &amp; Termine</span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${
                activeSubTab === 'news'
                  ? 'bg-[#141414]/20 font-bold text-[#141414]'
                  : 'border border-[#e0937a]/30 bg-[#efe7dd]/[0.07] font-semibold text-[#efe7dd]/90'
              }`}
            >
              {filteredPositions.length}
            </span>
          </button>
        </div>

        {/* Ruhiger 1-Zeilen-Untertitel + InfoTooltip zum aktiven Sub-Tab */}
        <div className="hidden lg:flex items-center gap-1.5 px-0.5 text-xs text-[#efe7dd]/65">
          <span>{SUB_TAB_DESCRIPTIONS[activeSubTab].subtitle}</span>
          <InfoTooltip
            title={SUB_TAB_DESCRIPTIONS[activeSubTab].tooltipTitle}
            text={SUB_TAB_DESCRIPTIONS[activeSubTab].tooltipText}
          />
        </div>
      </div>
      </div>

      {/* Undo-Hinweis nach Löschen einer Position */}
      {deletedUndo && (
        <div className="wb-no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e0937a]/35 bg-[#181412] px-3.5 py-2.5 text-xs text-[#efe7dd]">
          <span>Position „{deletedUndo.title}“ wurde aus dem Depot entfernt.</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 cursor-pointer bg-transparent border-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Wiederherstellen</span>
          </button>
        </div>
      )}

      {/* Sub-Tab 1: Mobil 2-Zeilen-Kartenliste (0 px horiz. Scroll) · Desktop volle Tabelle unverändert */}
      {activeSubTab === 'positions' && sortedRows.length > 0 && (
        <div className={`${SURFACE_LEDGER} overflow-hidden`}>
          {/* Mobile native 2-Zeilen-Kartenliste (< lg) */}
          <div className="lg:hidden divide-y divide-white/[0.06] px-3.5">
            {sortedRows.map((row) => {
              const { position, asset, account, metrics } = row;
              const qtyLabel =
                position.inputMode === 'units' && position.units !== undefined
                  ? `${formatUnitsDe(position.units)} Stk.`
                  : 'Pauschal';
              const gainEuro = metrics.hasKnownCostBasis ? metrics.unrealizedGainEuro : null;
              const gainPct = metrics.hasKnownCostBasis ? metrics.unrealizedGainPct : null;
              const gainTone =
                gainEuro === null || Math.abs(gainEuro) < 0.01
                  ? 'text-[#efe7dd]/55'
                  : gainEuro > 0
                    ? STATUS_POSITIVE.text
                    : STATUS_CAUTION.text;

              const distLabel =
                metrics.effectiveDistPolicy === 'acc'
                  ? 'Acc'
                  : metrics.effectiveDistPolicy === 'dist'
                    ? 'Dist'
                    : null;
              const showDepotName = portfolioState.accounts.length > 1;

              return (
                <button
                  key={position.id}
                  type="button"
                  onClick={() => setDrawerPositionId(position.id)}
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 py-3 text-left bg-transparent border-0 cursor-pointer active:bg-white/[0.03] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <AssetLogoBadge
                      asset={buildPositionLogoInput(position, asset)}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-[#f4ede3] leading-snug">
                        {asset &&
                        (asset.kind === 'etf_ucits' || asset.kind === 'etf_us')
                          ? row.displayTitle
                              .replace(/\bFTSE\s+/i, '')
                              .replace(/\s+(?:Acc|Dist)$/i, '')
                          : row.displayTitle}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-[#efe7dd]/55 tabular-nums">
                        <strong className="font-semibold text-[#e0937a]/90">
                          {row.displayTicker}
                          {distLabel ? ` · ${distLabel}` : ''}
                        </strong>
                        {' · '}
                        {qtyLabel}
                        {showDepotName ? ` · ${account?.name ?? 'Hauptdepot'}` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                    <div className="text-right">
                      <span className="block text-[13.5px] font-bold text-[#f4ede3] leading-snug">
                        {formatEuroDe(metrics.marketValueEuro)}
                      </span>
                      <span className={`mt-0.5 block text-[11px] font-medium leading-tight ${gainTone}`}>
                        {gainEuro !== null && gainPct !== null
                          ? `${formatSignedEuroDe(gainEuro)} (${formatSignedPctDe(gainPct)})`
                          : '–'}
                      </span>
                      {typeof position.dayChangePct === 'number' &&
                      Number.isFinite(position.dayChangePct) ? (
                        <span
                          className={`mt-0.5 block text-[10px] font-medium leading-tight ${
                            position.dayChangePct >= 0
                              ? STATUS_POSITIVE.text
                              : STATUS_CAUTION.text
                          }`}
                        >
                          Tag {formatSignedPctDe(position.dayChangePct, 2)}
                        </span>
                      ) : position.quoteStatus === 'no_eur_price' ||
                        position.quoteStatus === 'percent_unit' ? (
                        <span className="mt-0.5 block text-[10px] text-[#efe7dd]/50 leading-tight">
                          Nicht als EUR-Stückkurs verfügbar
                        </span>
                      ) : position.quoteStatus === 'missing' ||
                        position.quoteStatus === 'error' ? (
                        <span className="mt-0.5 block text-[10px] text-[#efe7dd]/50 leading-tight">
                          Letzter bekannter Stand
                        </span>
                      ) : null}
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#efe7dd]/35" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop Tabelle (>= lg) — 100 % unverändert */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-white/10 bg-[#171514] text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/60">
                  <th className="px-4 py-2">
                    <button
                      type="button"
                      onClick={() => handleSortClick('title')}
                      className="inline-flex min-h-[44px] items-center gap-1 text-left font-bold uppercase tracking-[0.14em] text-[#efe7dd]/70 hover:text-[#e0937a] cursor-pointer bg-transparent border-0"
                    >
                      <span>Titel</span>
                      {sortField === 'title' ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-[#e0937a]" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[#e0937a]" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-45" />
                      )}
                    </button>
                  </th>
                  <th className="px-3 py-2">Depot</th>
                  <th className="px-3 py-2 text-right">
                    <div className="inline-flex min-h-[44px] items-center justify-end gap-1.5">
                      <span>Einstand</span>
                      <InfoTooltip
                        title="Einstand (Kaufwert)"
                        text="Dein gesamter Kaufwert in Euro samt durchschnittlichem Kaufkurs je Anteil."
                      />
                    </div>
                  </th>
                  <th className="px-3 py-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSortClick('value')}
                        className="inline-flex min-h-[44px] items-center justify-end gap-1 font-bold uppercase tracking-[0.14em] text-[#efe7dd]/70 hover:text-[#e0937a] cursor-pointer bg-transparent border-0"
                      >
                        <span>Position</span>
                        {sortField === 'value' ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-[#e0937a]" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-[#e0937a]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-45" />
                        )}
                      </button>
                      <InfoTooltip
                        title="Aktueller Positionswert"
                        text="Marktwert dieser Position in Euro zum zuletzt gepflegten Kurs und Stichtag."
                      />
                    </div>
                  </th>
                  <th className="px-3 py-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSortClick('pl')}
                        className="inline-flex min-h-[44px] items-center justify-end gap-1 font-bold uppercase tracking-[0.14em] text-[#efe7dd]/70 hover:text-[#e0937a] cursor-pointer bg-transparent border-0"
                      >
                        <span>P/L</span>
                        {sortField === 'pl' ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-[#e0937a]" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-[#e0937a]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-45" />
                        )}
                      </button>
                      <InfoTooltip
                        title="Buchgewinn / -verlust (P/L)"
                        text="Unrealisierter Gewinn oder Verlust gegenüber deinem Einstandswert in Euro und Prozent (vor Steuern)."
                      />
                    </div>
                  </th>
                  <th className="wb-no-print px-4 py-2 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {sortedRows.map((row) => {
                  const { position, asset, account, metrics } = row;
                  const isEtf = asset
                    ? asset.kind === 'etf_ucits' || asset.kind === 'etf_us'
                    : position.wealthGroup === 'etfs';
                  const isEditable =
                    !asset || asset.dataQuality === 'editable';

                  return (
                    <tr
                      key={position.id}
                      className="hover:bg-white/[0.025] transition-colors"
                    >
                      {/* 1. Titel */}
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDrawerPositionId(position.id)}
                          className="group flex min-h-[44px] w-full items-center gap-3 min-w-0 text-left cursor-pointer bg-transparent border-0 p-0"
                        >
                          <AssetLogoBadge
                            asset={buildPositionLogoInput(position, asset)}
                            size="md"
                          />
                          <div className="min-w-0">
                            <span className="block truncate text-xs sm:text-sm font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition">
                              {row.displayTitle}
                            </span>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="rounded border border-white/[0.12] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold text-[#e0937a]">
                                {row.displayTicker}
                              </span>
                              {position.inputMode === 'units' &&
                                position.units !== undefined && (
                                  <span className="rounded border border-white/10 bg-[#0d0c0c] px-1.5 py-0.5 text-[10px] text-[#efe7dd]/80">
                                    ×{formatUnitsDe(position.units)}
                                  </span>
                                )}
                              {(isEtf ||
                                metrics.effectiveDistPolicy === 'dist') && (
                                <span className="rounded border border-[#e0937a]/25 bg-[#e0937a]/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-[#e0937a]">
                                  {metrics.effectiveDistPolicy === 'acc'
                                    ? 'Acc'
                                    : 'Dist'}
                                </span>
                              )}
                              {isEtf && metrics.effectiveTerPct > 0 && (
                                <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-[#efe7dd]/70">
                                  TER {formatPctDe(metrics.effectiveTerPct, 2, 2)}
                                </span>
                              )}
                              {asset?.isUsDomiciledPriipsWarning && (
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${STATUS_HINT.pill}`}
                                >
                                  PRIIPs
                                </span>
                              )}
                              {isEditable && (
                                <span className="rounded border border-white/10 bg-white/[0.02] px-1.5 py-0.5 text-[9.5px] text-[#efe7dd]/50">
                                  Editierbar
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </td>

                      {/* 2. Depot */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0f0e0e] px-2.5 py-1 text-[11px] text-[#efe7dd]/80">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: account?.color ?? '#e0937a',
                            }}
                          />
                          <span>{account?.name ?? 'Hauptdepot'}</span>
                        </span>
                      </td>

                      {/* 3. Einstand */}
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {metrics.costBasisEuro !== null ? (
                          <div>
                            <span className="block font-medium text-[#efe7dd]">
                              {formatEuroDe(metrics.costBasisEuro)}
                            </span>
                            {position.inputMode === 'units' &&
                              position.avgBuyPrice !== undefined && (
                                <span className="block text-[10.5px] text-[#efe7dd]/55">
                                  Ø{' '}
                                  {formatPriceWithCurrency(
                                    position.avgBuyPrice,
                                    position.buyCurrency
                                  )}
                                </span>
                              )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditModal(position)}
                            className="wb-no-print inline-flex min-h-[44px] sm:min-h-[32px] items-center rounded-lg border border-[#d8a47f]/35 bg-[#d8a47f]/10 px-2.5 py-1 text-[11px] font-semibold text-[#d8a47f] hover:border-[#e0937a] hover:text-[#e0937a] transition cursor-pointer"
                          >
                            + Buy-in
                          </button>
                        )}
                      </td>

                      {/* 4. Position */}
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <span className="block font-semibold text-[#efe7dd]">
                          {formatEuroDe(metrics.marketValueEuro)}
                        </span>
                        <span className="block text-[10.5px] text-[#efe7dd]/55">
                          {position.inputMode === 'units'
                            ? position.currentPrice && position.currentPrice > 0
                              ? `${formatPriceWithCurrency(
                                  position.currentPrice,
                                  position.priceCurrency
                                )}${
                                  position.exchangeMic && position.priceSource === 'api'
                                    ? ` (${position.exchangeMic})`
                                    : ''
                                } · `
                              : isQuotesLoading &&
                                  position.quoteSource !== 'manual' &&
                                  !position.quoteStatus
                                ? 'Kurs lädt… · '
                                : '– · '
                            : ''}
                          Stand{' '}
                          {position.lastQuoteAt && position.priceSource === 'api'
                            ? formatBerlinTimeLabel(
                                position.lastQuoteTradeAt ?? position.lastQuoteAt
                              )
                            : formatIsoDateDe(position.lastUpdatedAt)}
                        </span>
                        {typeof position.dayChangePct === 'number' &&
                        Number.isFinite(position.dayChangePct) ? (
                          <span
                            className={`block text-[10px] font-medium ${
                              position.dayChangePct >= 0
                                ? STATUS_POSITIVE.text
                                : STATUS_CAUTION.text
                            }`}
                          >
                            Tag {formatSignedPctDe(position.dayChangePct, 2)}
                          </span>
                        ) : position.quoteStatus === 'no_eur_price' ||
                          position.quoteStatus === 'percent_unit' ? (
                          <span className="block text-[10px] text-[#efe7dd]/50">
                            Nicht als EUR-Stückkurs verfügbar
                          </span>
                        ) : position.quoteStatus === 'missing' ||
                          position.quoteStatus === 'error' ? (
                          <span className="block text-[10px] text-[#efe7dd]/50">
                            Letzter bekannter Stand
                          </span>
                        ) : null}
                      </td>

                      {/* 5. P/L */}
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {metrics.hasKnownCostBasis &&
                        metrics.unrealizedGainEuro !== null &&
                        metrics.unrealizedGainPct !== null ? (
                          <div
                            className={
                              metrics.unrealizedGainEuro >= 0
                                ? STATUS_POSITIVE.text
                                : STATUS_CAUTION.text
                            }
                          >
                            <span className="block font-semibold">
                              {formatSignedEuroDe(metrics.unrealizedGainEuro)}
                            </span>
                            <span className="block text-[10.5px]">
                              {formatSignedPctDe(metrics.unrealizedGainPct)}
                            </span>
                          </div>
                        ) : metrics.hasLastUpdateDelta &&
                          metrics.lastDeltaEuro !== null &&
                          metrics.lastDeltaPct !== null ? (
                          <div
                            className={
                              metrics.lastDeltaEuro >= 0
                                ? STATUS_POSITIVE.text
                                : STATUS_CAUTION.text
                            }
                          >
                            <span className="block font-semibold">
                              Update: {formatSignedEuroDe(metrics.lastDeltaEuro)}
                            </span>
                            <span className="block text-[10.5px]">
                              ({formatSignedPctDe(metrics.lastDeltaPct)})
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#efe7dd]/45">–</span>
                        )}
                      </td>

                      {/* 6. Aktionen */}
                      <td className="wb-no-print px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDrawerPositionId(position.id)}
                            aria-label={`Details, X-Ray & News zu ${row.displayTitle} öffnen`}
                            title="Stammdaten, Top-10 & News öffnen"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#151312] px-3 text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:bg-[#e0937a]/[0.12] hover:text-[#e0937a] transition cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 text-[#e0937a]" />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(position)}
                            aria-label={`Position bearbeiten: ${row.displayTitle}`}
                            title="Position bearbeiten"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#151312] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePosition(row)}
                            aria-label={`Position löschen: ${row.displayTitle}`}
                            title="Position löschen"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-[#151312] text-[#efe7dd]/65 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'positions' && sortedRows.length === 0 && (
        <div className={`${SURFACE_LEDGER} px-4 py-3.5 text-xs text-[#efe7dd]/60`}>
          Noch keine Positionen angelegt – nutze oben „Position hinzufügen“, eine
          der Schnellstart-Vorlagen oder teste einen Kauf vorab im Sub-Tab
          „Kauf-Simulator“.
        </div>
      )}

      {/* Sub-Tab 2: Mini-X-Ray */}
      {activeSubTab === 'xray' && (
        <PortfolioXRayCard
          portfolioState={portfolioState}
          selectedAccountId={selectedAccountId}
          accountLabel={
            selectedAccountId !== 'all'
              ? accountMap.get(selectedAccountId)?.name
              : undefined
          }
          onUpdateIpsLimits={(patch) =>
            onChangePortfolio({
              ...portfolioState,
              ...patch,
            })
          }
          onNavigateToRegeln={
            onNavigateTab ? () => onNavigateTab('regeln') : undefined
          }
          onOpenAddPosition={() => openCreateModal()}
        />
      )}

      {/* Sub-Tab 3: 12-Monats-Dividendenkalender */}
      {activeSubTab === 'dividends' && (
        <DividendCalendarCard
          portfolioState={portfolioState}
          selectedAccountId={selectedAccountId}
          accountLabel={
            selectedAccountId !== 'all'
              ? accountMap.get(selectedAccountId)?.name
              : undefined
          }
          pauschbetragEuro={pauschbetragEuro}
          estimatedCashInterestEuro={estimatedCashInterestEuro}
          monthlyFixedEuro={monthlyFixedEuro}
          onNavigateToSteuern={
            onNavigateToSteuernVorab
              ? onNavigateToSteuernVorab
              : onNavigateTab
                ? () => onNavigateTab('steuern')
                : undefined
          }
          onOpenAddPosition={() => openCreateModal()}
        />
      )}

      {/* Sub-Tab 4: Vor-dem-Kauf-Simulator */}
      {activeSubTab === 'simulator' && (
        <PreBuySimulatorCard
          portfolioState={portfolioState}
          grossWealthEuro={grossWealthEuro}
          currentSingleStocksEuro={currentSingleStocksEuro}
          currentCryptoEuro={currentCryptoEuro}
          ipsMaxStockPct={ipsMaxStockPct}
          ipsMaxCryptoPct={ipsMaxCryptoPct}
          onAdoptBuyToModal={(asset, amountEuro) => {
            setActiveSubTab('positions');
            openCreateModal({
              asset,
              query: asset.ticker,
              lumpSumEuro: amountEuro,
            });
          }}
        />
      )}

      {/* Sub-Tab 5: News & Termine (ruhiger Editorial-Blog) */}
      {activeSubTab === 'news' && (
        <PortfolioNewsCard
          portfolioState={portfolioState}
          selectedAccountId={selectedAccountId}
          accountLabel={
            selectedAccountId !== 'all'
              ? accountMap.get(selectedAccountId)?.name
              : undefined
          }
          onUpdatePositionNote={handleUpdatePositionNote}
          onOpenPositionDetails={(posId) => setDrawerPositionId(posId)}
          onOpenAddPosition={() => openCreateModal()}
        />
      )}
      </>
      )}

      {/* Modals & Detail-Drawer */}
      <AddPositionModal
        isOpen={isAddModalOpen}
        accounts={portfolioState.accounts}
        defaultAccountId={defaultModalAccount}
        fxUsdToEur={portfolioState.fxUsdToEur}
        syncGroups={portfolioState.syncGroups}
        editingPosition={editingPosition}
        initialAsset={modalInitialAsset}
        initialQuery={modalInitialQuery}
        initialManualMode={modalInitialManual}
        initialLumpSumEuro={modalInitialLumpSum}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingPosition(null);
          setModalInitialLumpSum(null);
        }}
        onSavePosition={handleSavePosition}
      />

      <MonthlyUpdateModal
        isOpen={isMonthlyModalOpen}
        positions={portfolioState.positions}
        accounts={portfolioState.accounts}
        fxUsdToEur={portfolioState.fxUsdToEur}
        onClose={() => setIsMonthlyModalOpen(false)}
        onApplyUpdates={(updatedPositions, recordSnapshot) => {
          onChangePortfolio(
            {
              ...portfolioState,
              positions: updatedPositions,
            },
            { recordSnapshot }
          );
        }}
      />

      <AssetDetailDrawer
        isOpen={drawerRow !== null}
        position={drawerRow}
        asset={drawerRow ? getCatalogAssetById(drawerRow.catalogId) : undefined}
        account={drawerRow ? accountMap.get(drawerRow.accountId) : undefined}
        fxUsdToEur={portfolioState.fxUsdToEur}
        portfolioState={portfolioState}
        onUpdatePositionNote={handleUpdatePositionNote}
        onClose={() => setDrawerPositionId(null)}
        onEditPosition={(pos) => openEditModal(pos)}
        onDeletePosition={(pos) => {
          const matched = enrichedRows.find((r) => r.position.id === pos.id);
          if (matched) handleDeletePosition(matched);
        }}
      />
    </div>
  );
};
