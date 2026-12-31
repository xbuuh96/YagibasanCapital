import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  HelpCircle,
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
  Upload,
  X,
} from 'lucide-react';
import { useToast } from '../../../components/ToastProvider';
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
} from '../../dashboardTheme';
import { ALL_CATALOG_ASSETS, getCatalogAssetById } from '../catalog';
import {
  aggregatePortfolio,
  calcPositionMetrics,
} from '../portfolioMath';
import type { PositionMetrics } from '../portfolioMath';
import {
  calcLedgerXirrPct,
  computeLedgerTtwrorSeries,
  computePortfolioLedger,
  deriveTradeEventsFromTransactions,
  getFxRateToEur,
  getNextTxSeq,
  makeTxId,
  removeTransactionAtomic,
  syncPositionFieldsFromLedger,
} from '../portfolioLedger';
import {
  DEFAULT_PORTFOLIO_ACCOUNTS,
  buildSnapshotPositionsMap,
  getBerlinDateIso,
  upsertAutoSnapshot,
} from '../portfolioStorage';
import {
  QUOTE_AUTO_REFRESH_INTERVAL_MS,
  QUOTE_MANUAL_COOLDOWN_MS,
  fetchCombinedQuotes,
  fetchFxRates,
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
  PortfolioSavingsPlanTemplate,
  PortfolioState,
  PortfolioSyncGroup,
  PortfolioTransaction,
} from '../types';
import { computePortfolioXRay } from '../xrayEngine';
import { AddPositionModal } from './AddPositionModal';
import type { InitialLedgerMeta } from './AddPositionModal';
import { AssetDetailDrawer } from './AssetDetailDrawer';
import type { AssetDetailTabId } from './AssetDetailDrawer';
import { AssetLogoBadge, buildPositionLogoInput } from './AssetLogoBadge';
import { DividendCalendarCard } from './DividendCalendarCard';
import { MonthlyUpdateModal } from './MonthlyUpdateModal';
import {
  HISTORY_RANGES,
  HISTORY_RANGE_LABELS,
  PortfolioHistoryChart,
  buildAdjustedSeriesFromLedger,
} from './PortfolioHistoryChart';
import type {
  AdjustedHistoryPoint,
  HistoryModeId,
  HistoryRangeId,
} from './PortfolioHistoryChart';
import { PortfolioNewsCard } from './PortfolioNewsCard';
import { PortfolioDistributionPanel } from './PortfolioDistributionPanel';
import { DIST_PALETTE } from './PortfolioDistributionPanel';
import type { DistributionBucketItem } from './PortfolioDistributionPanel';
import { PortfolioDriversChart } from './PortfolioDriversChart';
import type { DriverRowItem } from './PortfolioDriversChart';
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

type SortField = 'title' | 'value' | 'pl' | 'returnPct';
type SortDirection = 'asc' | 'desc';
type PositionTimeframe = 'day' | 'week' | 'month' | 'year' | 'all';
type VisualTabId = 'costVsValue' | 'byType' | 'snapshots';

const POSITION_TIMEFRAMES: readonly { id: PositionTimeframe; label: string }[] = [
  { id: 'day', label: 'Tag' },
  { id: 'week', label: 'Woche' },
  { id: 'month', label: 'Monat' },
  { id: 'year', label: 'Jahr' },
  { id: 'all', label: 'Seit Kauf' },
];

interface PeriodMetric {
  gainEur: number | null;
  gainPct: number | null;
  missingHint: string | null;
}

function getTimeframeCutoffDate(
  timeframe: Exclude<PositionTimeframe, 'all'>,
  todayIso: string
): string {
  const parts = todayIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return todayIso;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (timeframe === 'day') {
    dt.setUTCDate(dt.getUTCDate() - 1);
  } else if (timeframe === 'week') {
    dt.setUTCDate(dt.getUTCDate() - 7);
  } else if (timeframe === 'month') {
    dt.setUTCDate(dt.getUTCDate() - 30);
  } else if (timeframe === 'year') {
    return `${parts[0]}-01-01`;
  }
  return dt.toISOString().slice(0, 10);
}

function calcPositionPeriodMetric(
  row: EnrichedPositionRow,
  timeframe: PositionTimeframe,
  snapshots: readonly { date: string; ts: string; positions?: Record<string, { priceEur: number; quantity: number }> }[],
  todayIso: string
): PeriodMetric {
  const { position, metrics } = row;
  if (timeframe === 'all') {
    if (
      metrics.hasKnownCostBasis &&
      metrics.unrealizedGainEuro !== null &&
      metrics.unrealizedGainPct !== null
    ) {
      return {
        gainEur: metrics.unrealizedGainEuro,
        gainPct: metrics.unrealizedGainPct,
        missingHint: null,
      };
    }
    return { gainEur: null, gainPct: null, missingHint: 'Buy-in fehlt' };
  }

  const qtyNow =
    position.inputMode === 'units' &&
    typeof position.units === 'number' &&
    Number.isFinite(position.units) &&
    position.units > 0
      ? position.units
      : 1;
  const priceNowEur = qtyNow > 0 ? metrics.marketValueEuro / qtyNow : 0;

  if (timeframe === 'day') {
    if (
      typeof position.dayChangePct === 'number' &&
      Number.isFinite(position.dayChangePct)
    ) {
      const pct = position.dayChangePct;
      let eur: number;
      if (
        typeof position.prevClose === 'number' &&
        Number.isFinite(position.prevClose) &&
        position.prevClose > 0 &&
        position.inputMode === 'units' &&
        position.priceCurrency === 'EUR'
      ) {
        eur = qtyNow * (priceNowEur - position.prevClose);
      } else {
        const denom = 1 + pct / 100;
        eur = denom > 0 ? metrics.marketValueEuro - metrics.marketValueEuro / denom : 0;
      }
      return { gainEur: eur, gainPct: pct, missingHint: null };
    }
    // Fallback auf Vortags-Snapshot
    const pastWithPos = [...snapshots]
      .filter(
        (s) =>
          s.date < todayIso &&
          s.positions &&
          s.positions[position.id] &&
          s.positions[position.id].priceEur > 0
      )
      .sort((a, b) => b.ts.localeCompare(a.ts));
    if (pastWithPos.length > 0 && priceNowEur > 0) {
      const startPrice = pastWithPos[0].positions![position.id].priceEur;
      return {
        gainEur: qtyNow * (priceNowEur - startPrice),
        gainPct: (priceNowEur / startPrice - 1) * 100,
        missingHint: null,
      };
    }
    return { gainEur: null, gainPct: null, missingHint: 'kein Vortag' };
  }

  const cutoff = getTimeframeCutoffDate(timeframe, todayIso);
  const matching = [...snapshots]
    .filter(
      (s) =>
        s.date <= cutoff &&
        s.date < todayIso &&
        s.positions &&
        s.positions[position.id] &&
        s.positions[position.id].priceEur > 0
    )
    .sort((a, b) => b.ts.localeCompare(a.ts));

  // Für YTD auch ersten verfügbaren Snapshot des aktuellen Jahres vor heute prüfen
  let refSnap = matching[0];
  if (!refSnap && timeframe === 'year') {
    const yearStart = `${todayIso.slice(0, 4)}-01-01`;
    const firstOfYear = [...snapshots]
      .filter(
        (s) =>
          s.date >= yearStart &&
          s.date < todayIso &&
          s.positions &&
          s.positions[position.id] &&
          s.positions[position.id].priceEur > 0
      )
      .sort((a, b) => a.ts.localeCompare(b.ts));
    refSnap = firstOfYear[0];
  }

  if (refSnap && priceNowEur > 0) {
    const startPrice = refSnap.positions![position.id].priceEur;
    return {
      gainEur: qtyNow * (priceNowEur - startPrice),
      gainPct: (priceNowEur / startPrice - 1) * 100,
      missingHint: null,
    };
  }

  return {
    gainEur: null,
    gainPct: null,
    missingHint:
      timeframe === 'week'
        ? 'ab 7 T. Verlauf'
        : timeframe === 'month'
          ? 'ab 30 T. Verlauf'
          : 'ab Jahresbeginn',
  };
}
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
      'Alle Wertpapiere mit Einstand, Marktwert, Gewinn/Verlust und Details.',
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
      'Simuliert einen geplanten Zukauf unverbindlich gegen dein aktuelles Depot und deine Grundsätze aus Tab 13 — auf Wunsch mit 1-Klick-Übernahme.',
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
  onExportBackup?: () => void;
  onOpenBackupImport?: () => void;
  externalAddAsset?: CatalogAsset | null;
  externalAddNonce?: number;
  externalRefreshNonce?: number;
  externalOpenPositionId?: string | null;
  externalOpenPositionNonce?: number;
  externalOpenFxNonce?: number;
  onSyncErrorChange?: (error: string | null) => void;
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
  onExportBackup,
  onOpenBackupImport,
  externalAddAsset,
  externalAddNonce,
  externalRefreshNonce,
  externalOpenPositionId,
  externalOpenPositionNonce,
  externalOpenFxNonce,
  onSyncErrorChange,
}) => {
  const { showToast } = useToast();
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [activeSubTab, setActiveSubTab] =
    useState<PortfolioSubTabId>('positions');
  const [isAddingAccount, setIsAddingAccount] = useState<boolean>(false);
  const [newAccountName, setNewAccountName] = useState<string>('');
  const [newAccountColor, setNewAccountColor] = useState<string>('#e0937a');

  const [visualTab, setVisualTab] = useState<VisualTabId>('snapshots');
  const [historyRange, setHistoryRange] = useState<HistoryRangeId>('1M');
  const [historyMode, setHistoryMode] = useState<HistoryModeId>('performance');
  const [sortField, setSortField] = useState<SortField>('value');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [positionTimeframe, setPositionTimeframe] = useState<PositionTimeframe>('all');

  const [isFxLoading, setIsFxLoading] = useState<boolean>(false);
  const [isEditingFx, setIsEditingFx] = useState<boolean>(false);
  const [fxDraftStr, setFxDraftStr] = useState<string>('');

  const [isQuotesLoading, setIsQuotesLoading] = useState<boolean>(false);
  const [quoteCooldownUntil, setQuoteCooldownUntil] = useState<number>(0);

  const reportSyncError = useCallback(
    (msg: string | null) => {
      onSyncErrorChange?.(msg);
    },
    [onSyncErrorChange]
  );

  const portfolioStateRef = useRef<PortfolioState>(portfolioState);
  portfolioStateRef.current = portfolioState;
  const onChangePortfolioRef = useRef(onChangePortfolio);
  onChangePortfolioRef.current = onChangePortfolio;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const autoSyncInFlightRef = useRef<boolean>(false);
  const lastAutoAttemptRef = useRef<Map<string, number>>(new Map());
  const fxAutoAttemptedRef = useRef<boolean>(false);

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
      if (pos.isClosed) return false;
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
    } else {
      setIsQuotesLoading(true);
    }

    try {
      const result = await fetchCombinedQuotes({
        pairs,
        spots,
        forceRefresh: forceManual,
      });

      if (!result.ok) {
        const errMsg =
          result.reason === 'missing_key'
            ? 'Automatischer Kursabruf lokal nicht konfiguriert — gespeicherte Kurse bleiben aktiv.'
            : 'Kursdienst aktuell nicht erreichbar — letzter bekannter Stand bleibt aktiv.';
        reportSyncError(errMsg);
        if (forceManual) {
          showToastRef.current({
            message: errMsg,
            tone: 'error',
            durationMs: 6000,
          });
        }
        return;
      }

      if (result.sparceroStatus === 'upstream_error' || result.sparceroStatus === 'missing_key') {
        const errMsg =
          result.sparceroStatus === 'missing_key'
            ? 'Automatischer Kursabruf lokal nicht konfiguriert — gespeicherte Kurse bleiben aktiv.'
            : 'Kursdienst aktuell nicht erreichbar — letzter bekannter Stand bleibt aktiv.';
        reportSyncError(errMsg);
        if (forceManual && spots.length === 0) {
          showToastRef.current({
            message: errMsg,
            tone: 'error',
            durationMs: 6000,
          });
          return;
        }
      } else {
        reportSyncError(null);
      }

      const latestState = portfolioStateRef.current;
      const todayIso = getLocalTodayIso();
      let changedCount = 0;
      let unchangedCount = 0;
      let fallbackNoticeCount = 0;
      let latestSparceroTradeSecInBatch: number | null = null;
      let latestSpotTradeSecInBatch: number | null = null;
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
              if (pos.quoteStatus !== 'error') {
                didChangeAny = true;
                return {
                  ...pos,
                  dayChangePct: null,
                  quoteStatus: 'error' as const,
                };
              }
            }
            return pos;
          }

          const oldPrice = pos.currentPrice;
          const priceChanged =
            typeof oldPrice !== 'number' ||
            oldPrice <= 0 ||
            Math.abs(entry.priceEur - oldPrice) > 0.000001;
          const nextTradeTs =
            typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)
              ? entry.timestamp
              : pos.lastQuoteTradeAt;
          const tradeTsChanged =
            typeof nextTradeTs === 'number' && typeof pos.lastQuoteTradeAt === 'number'
              ? Math.abs(nextTradeTs - pos.lastQuoteTradeAt) > 1
              : nextTradeTs !== pos.lastQuoteTradeAt;
          const statusChanged = pos.quoteStatus !== 'ok';
          const fetchAtChanged = pos.lastQuoteAt !== result.fetchedAt;

          if (
            typeof nextTradeTs === 'number' &&
            Number.isFinite(nextTradeTs) &&
            (latestSpotTradeSecInBatch === null || nextTradeTs > latestSpotTradeSecInBatch)
          ) {
            latestSpotTradeSecInBatch = nextTradeTs;
          }

          if (priceChanged || tradeTsChanged || statusChanged) {
            changedCount += 1;
          } else {
            unchangedCount += 1;
          }
          if (!priceChanged && !tradeTsChanged && !statusChanged && !fetchAtChanged) {
            return pos;
          }
          didChangeAny = true;

          return {
            ...pos,
            currentPrice: entry.priceEur,
            priceCurrency: 'EUR' as const,
            spotSymbol: sym,
            spotUnit: entry.unit,
            quoteOrigin: 'gold-api' as const,
            previousPrice:
              typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
                ? oldPrice
                : pos.previousPrice,
            previousPriceCurrency:
              typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
                ? pos.priceCurrency
                : pos.previousPriceCurrency,
            previousUnits:
              typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
                ? pos.units
                : pos.previousUnits,
            previousUpdatedAt:
              typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
                ? pos.lastUpdatedAt
                : pos.previousUpdatedAt,
            lastUpdatedAt: priceChanged || tradeTsChanged ? todayIso : pos.lastUpdatedAt,
            priceSource: 'api' as const,
            quoteSource: 'auto' as const,
            lastQuoteAt: result.fetchedAt,
            lastQuoteTradeAt: nextTradeTs,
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
          if (pos.quoteStatus !== 'missing') {
            didChangeAny = true;
            return {
              ...pos,
              dayChangePct: null,
              quoteStatus: 'missing' as const,
            };
          }
          return pos;
        }

        if (entry.status === 'percent_unit') {
          fallbackNoticeCount += 1;
          if (pos.quoteStatus !== 'percent_unit' || pos.quoteUnit !== 'percent') {
            didChangeAny = true;
            return {
              ...pos,
              dayChangePct: null,
              quoteUnit: 'percent' as const,
              quoteStatus: 'percent_unit' as const,
            };
          }
          return pos;
        }

        if (entry.status === 'no_eur_price' || entry.currency !== 'EUR') {
          fallbackNoticeCount += 1;
          if (pos.quoteStatus !== 'no_eur_price') {
            didChangeAny = true;
            return {
              ...pos,
              dayChangePct: null,
              quoteStatus: 'no_eur_price' as const,
            };
          }
          return pos;
        }

        if (typeof entry.price !== 'number' || !Number.isFinite(entry.price) || entry.price <= 0) {
          fallbackNoticeCount += 1;
          return pos;
        }

        const oldPrice = pos.currentPrice;
        const priceChanged =
          typeof oldPrice !== 'number' ||
          oldPrice <= 0 ||
          Math.abs(entry.price - oldPrice) > 0.000001;
        const nextMic = entry.exchangeMic || pos.lastQuoteMic || pos.exchangeMic;
        const nextTradeTs =
          typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)
            ? entry.timestamp
            : pos.lastQuoteTradeAt;
        const nextPrevClose =
          typeof entry.prevClose === 'number' && Number.isFinite(entry.prevClose)
            ? entry.prevClose
            : null;
        const nextDayChangePct =
          typeof entry.dayChangePct === 'number' && Number.isFinite(entry.dayChangePct)
            ? entry.dayChangePct
            : null;

        const micChanged = nextMic !== pos.lastQuoteMic;
        const tradeTsChanged =
          typeof nextTradeTs === 'number' && typeof pos.lastQuoteTradeAt === 'number'
            ? Math.abs(nextTradeTs - pos.lastQuoteTradeAt) > 1
            : nextTradeTs !== pos.lastQuoteTradeAt;
        const dayChangeChanged =
          nextDayChangePct !== null && typeof pos.dayChangePct === 'number'
            ? Math.abs(nextDayChangePct - pos.dayChangePct) > 0.0005
            : nextDayChangePct !== (pos.dayChangePct ?? null);
        const statusChanged = pos.quoteStatus !== 'ok';
        const fetchAtChanged = pos.lastQuoteAt !== result.fetchedAt;

        if (
          typeof nextTradeTs === 'number' &&
          Number.isFinite(nextTradeTs) &&
          (latestSparceroTradeSecInBatch === null ||
            nextTradeTs > latestSparceroTradeSecInBatch)
        ) {
          latestSparceroTradeSecInBatch = nextTradeTs;
        }

        if (priceChanged || tradeTsChanged || micChanged || statusChanged) {
          changedCount += 1;
        } else {
          unchangedCount += 1;
        }

        if (
          !priceChanged &&
          !tradeTsChanged &&
          !micChanged &&
          !dayChangeChanged &&
          !statusChanged &&
          !fetchAtChanged
        ) {
          return pos;
        }
        didChangeAny = true;

        return {
          ...pos,
          currentPrice: entry.price,
          priceCurrency: 'EUR' as const,
          // Bevorzugten Stamm-Handelsplatz (z. B. XETR) NICHT mit Abend-Fallback überschreiben!
          lastQuoteMic: nextMic,
          quoteOrigin: 'sparcero' as const,
          previousPrice:
            typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
              ? oldPrice
              : pos.previousPrice,
          previousPriceCurrency:
            typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
              ? pos.priceCurrency
              : pos.previousPriceCurrency,
          previousUnits:
            typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
              ? pos.units
              : pos.previousUnits,
          previousUpdatedAt:
            typeof oldPrice === 'number' && oldPrice > 0 && priceChanged
              ? pos.lastUpdatedAt
              : pos.previousUpdatedAt,
          lastUpdatedAt: priceChanged || tradeTsChanged ? todayIso : pos.lastUpdatedAt,
          priceSource: 'api' as const,
          quoteSource: 'auto' as const,
          lastQuoteAt: result.fetchedAt,
          lastQuoteTradeAt: nextTradeTs,
          prevClose: nextPrevClose,
          dayChangePct: nextDayChangePct,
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
        if (changedCount > 0) {
          const msg =
            fallbackNoticeCount > 0
              ? `${changedCount} Kurs${changedCount === 1 ? '' : 'e'} aktualisiert · ${fallbackNoticeCount} ohne EUR-Stückkurs.`
              : `${changedCount} Kurs${changedCount === 1 ? '' : 'e'} aktualisiert.`;
          showToastRef.current({
            message: msg,
            tone: 'positive',
            durationMs: 3800,
          });
        } else if (unchangedCount > 0) {
          const standParts: string[] = [];
          if (latestSparceroTradeSecInBatch !== null) {
            standParts.push(
              `Börse: ${formatBerlinTimeLabel(latestSparceroTradeSecInBatch)}`
            );
          }
          if (latestSpotTradeSecInBatch !== null) {
            standParts.push(
              `Krypto/Gold: ${formatBerlinTimeLabel(latestSpotTradeSecInBatch)}`
            );
          }
          const standHint =
            standParts.length > 0 ? ` (${standParts.join(' · ')})` : '';
          showToastRef.current({
            message:
              fallbackNoticeCount > 0
                ? `Keine neuen Kurse${standHint} · ${fallbackNoticeCount} ohne EUR-Stückkurs.`
                : `Alle Kurse bereits aktuell${standHint}.`,
            tone: 'default',
            durationMs: 4200,
          });
        } else if (fallbackNoticeCount > 0) {
          showToastRef.current({
            message:
              'Kein neuer EUR-Kurs verfügbar — letzter bekannter Stand bleibt aktiv.',
            tone: 'default',
            durationMs: 4500,
          });
        }
      }
    } finally {
      autoSyncInFlightRef.current = false;
      setIsQuotesLoading(false);
    }
  }, [reportSyncError]);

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
  const [drawerInitialTab, setDrawerInitialTab] =
    useState<AssetDetailTabId>('stammdaten');
  const [showClosedPositions, setShowClosedPositions] = useState<boolean>(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState<boolean>(false);

  const lastExtFxNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!externalOpenFxNonce || externalOpenFxNonce === lastExtFxNonceRef.current) {
      return;
    }
    lastExtFxNonceRef.current = externalOpenFxNonce;
    setFxDraftStr(formatDecimalForInput(portfolioStateRef.current.fxUsdToEur, 4));
    setIsEditingFx(true);
  }, [externalOpenFxNonce]);

  const lastExtAddNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!externalAddNonce || externalAddNonce === lastExtAddNonceRef.current) return;
    lastExtAddNonceRef.current = externalAddNonce;
    setEditingPosition(null);
    setModalInitialAsset(externalAddAsset ?? null);
    setModalInitialQuery('');
    setModalInitialManual(false);
    setModalInitialLumpSum(null);
    setIsAddModalOpen(true);
  }, [externalAddNonce, externalAddAsset]);

  const lastExtRefreshNonceRef = useRef<number>(0);
  useEffect(() => {
    if (
      !externalRefreshNonce ||
      externalRefreshNonce === lastExtRefreshNonceRef.current
    ) {
      return;
    }
    lastExtRefreshNonceRef.current = externalRefreshNonce;
    if (!isQuotesLoading && Date.now() >= quoteCooldownUntil) {
      void runQuoteSync(true);
    }
  }, [externalRefreshNonce, isQuotesLoading, quoteCooldownUntil, runQuoteSync]);

  const lastExtOpenPosNonceRef = useRef<number>(0);
  useEffect(() => {
    if (
      !externalOpenPositionNonce ||
      externalOpenPositionNonce === lastExtOpenPosNonceRef.current
    ) {
      return;
    }
    lastExtOpenPosNonceRef.current = externalOpenPositionNonce;
    if (externalOpenPositionId) {
      setActiveSubTab('positions');
      setDrawerPositionId(externalOpenPositionId);
    }
  }, [externalOpenPositionNonce, externalOpenPositionId]);

  const [moreMenuAnchor, setMoreMenuAnchor] = useState<'desktop' | 'mobile' | null>(null);
  const [showMoreHeroKpisMobile, setShowMoreHeroKpisMobile] = useState<boolean>(false);
  const [scrubPoint, setScrubPoint] = useState<AdjustedHistoryPoint | null>(null);
  const handleScrubPoint = useCallback((pt: AdjustedHistoryPoint | null) => {
    setScrubPoint(pt);
  }, []);

  useEffect(() => {
    if (!moreMenuAnchor && !isGuideModalOpen && !isEditingFx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (moreMenuAnchor) {
          e.stopPropagation();
          setMoreMenuAnchor(null);
        } else if (isEditingFx) {
          e.stopPropagation();
          setIsEditingFx(false);
        } else if (isGuideModalOpen) {
          e.stopPropagation();
          setIsGuideModalOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreMenuAnchor, isGuideModalOpen, isEditingFx]);

  useEffect(() => {
    if (!isGuideModalOpen && !isEditingFx) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isGuideModalOpen, isEditingFx]);

  const accountMap = useMemo(
    () => new Map(portfolioState.accounts.map((a) => [a.id, a])),
    [portfolioState.accounts]
  );

  const fullAgg = useMemo(
    () => aggregatePortfolio(portfolioState),
    [portfolioState]
  );

  const allAccountPositions = useMemo(
    () =>
      selectedAccountId === 'all'
        ? portfolioState.positions
        : portfolioState.positions.filter(
            (p) => p.accountId === selectedAccountId
          ),
    [portfolioState.positions, selectedAccountId]
  );

  const filteredPositions = useMemo(
    () => allAccountPositions.filter((p) => !p.isClosed),
    [allAccountPositions]
  );

  const closedPositionsInView = useMemo(
    () => allAccountPositions.filter((p) => Boolean(p.isClosed)),
    [allAccountPositions]
  );

  const filteredState = useMemo(
    (): PortfolioState =>
      selectedAccountId === 'all'
        ? portfolioState
        : { ...portfolioState, positions: allAccountPositions },
    [portfolioState, selectedAccountId, allAccountPositions]
  );

  const filteredAgg = useMemo(
    () => aggregatePortfolio(filteredState),
    [filteredState]
  );

  const filteredLedger = useMemo(
    () => computePortfolioLedger(portfolioState, selectedAccountId),
    [portfolioState, selectedAccountId]
  );

  const enrichedRows = useMemo((): EnrichedPositionRow[] => {
    return filteredPositions.map((pos) => {
      const asset = getCatalogAssetById(pos.catalogId);
      const account = accountMap.get(pos.accountId);
      const metrics = calcPositionMetrics(
        pos,
        asset,
        portfolioState.fxUsdToEur,
        portfolioState.transactions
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
  }, [
    filteredPositions,
    accountMap,
    portfolioState.fxUsdToEur,
    portfolioState.transactions,
  ]);

  const todayBerlinIso = getBerlinDateIso();

  const periodMetricById = useMemo(() => {
    const map = new Map<string, PeriodMetric>();
    const autoSnaps = portfolioState.portfolioSnapshots ?? [];
    for (const row of enrichedRows) {
      map.set(
        row.position.id,
        calcPositionPeriodMetric(row, positionTimeframe, autoSnaps, todayBerlinIso)
      );
    }
    return map;
  }, [enrichedRows, positionTimeframe, portfolioState.portfolioSnapshots, todayBerlinIso]);

  const sortedRows = useMemo(() => {
    const copy = [...enrichedRows];
    copy.sort((a, b) => {
      if (sortField === 'title') {
        const cmp = a.displayTitle.localeCompare(b.displayTitle, 'de');
        return sortDir === 'asc' ? cmp : -cmp;
      }
      if (sortField === 'pl' || sortField === 'returnPct') {
        const ma = periodMetricById.get(a.position.id);
        const mb = periodMetricById.get(b.position.id);
        const va = sortField === 'returnPct' ? ma?.gainPct ?? null : ma?.gainEur ?? null;
        const vb = sortField === 'returnPct' ? mb?.gainPct ?? null : mb?.gainEur ?? null;
        // Fehlende Werte immer ans Ende sortieren
        if (va === null && vb === null) return b.metrics.marketValueEuro - a.metrics.marketValueEuro;
        if (va === null) return 1;
        if (vb === null) return -1;
        const cmp = va - vb;
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const cmp = a.metrics.marketValueEuro - b.metrics.marketValueEuro;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [enrichedRows, sortField, sortDir, periodMetricById]);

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
  const typeDistribution = useMemo((): DistributionBucketItem[] => {
    const buckets = [
      { id: 'etf', label: 'ETFs', color: '#e0937a', value: 0 },
      { id: 'stock_us', label: 'US-Aktien', color: '#d4bc94', value: 0 },
      { id: 'stock_eu', label: 'EU-Aktien', color: '#7c98ad', value: 0 },
      { id: 'crypto', label: 'Krypto', color: '#6fb896', value: 0 },
      { id: 'metals', label: 'Edelmetalle', color: '#c49e58', value: 0 },
      { id: 'reserve', label: 'Reserve', color: '#8a817c', value: 0 },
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

  const positionDistribution = useMemo((): DistributionBucketItem[] => {
    const sorted = [...enrichedRows]
      .filter((r) => r.metrics.marketValueEuro > 0)
      .sort((a, b) => b.metrics.marketValueEuro - a.metrics.marketValueEuro);
    const total = sorted.reduce((s, r) => s + r.metrics.marketValueEuro, 0);
    return sorted.map((r, idx) => ({
      id: r.position.id,
      label: r.displayTicker,
      sublabel: r.displayTitle,
      color: DIST_PALETTE[idx % DIST_PALETTE.length],
      value: r.metrics.marketValueEuro,
      pct: total > 0 ? (r.metrics.marketValueEuro / total) * 100 : 0,
    }));
  }, [enrichedRows]);

  const currencyDistribution = useMemo((): DistributionBucketItem[] => {
    const sums = new Map<string, number>();
    for (const row of enrichedRows) {
      const val = row.metrics.marketValueEuro;
      if (val <= 0) continue;
      // Reale Basiswährung aus Katalog bzw. Positionsobjekt
      const cur = row.asset?.currency ?? row.position.priceCurrency ?? 'EUR';
      sums.set(cur, (sums.get(cur) ?? 0) + val);
    }
    const total = Array.from(sums.values()).reduce((s, v) => s + v, 0);
    const labelMap: Record<string, string> = {
      EUR: 'EUR (Euro)',
      USD: 'USD (US-Dollar)',
      CHF: 'CHF (Schweizer Franken)',
    };
    const colorMap: Record<string, string> = {
      EUR: '#e0937a',
      USD: '#d4bc94',
      CHF: '#7c98ad',
    };
    return Array.from(sums.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([cur, value], idx) => ({
        id: `cur-${cur}`,
        label: labelMap[cur] ?? cur,
        color: colorMap[cur] ?? DIST_PALETTE[idx % DIST_PALETTE.length],
        value,
        pct: total > 0 ? (value / total) * 100 : 0,
      }));
  }, [enrichedRows]);

  const accountDistribution = useMemo((): DistributionBucketItem[] => {
    const total = enrichedRows.reduce(
      (s, r) => s + Math.max(0, r.metrics.marketValueEuro),
      0
    );
    return portfolioState.accounts.map((acc, idx) => {
      const value = enrichedRows
        .filter((r) => r.position.accountId === acc.id)
        .reduce((s, r) => s + Math.max(0, r.metrics.marketValueEuro), 0);
      return {
        id: acc.id,
        label: acc.name,
        color: acc.color || DIST_PALETTE[idx % DIST_PALETTE.length],
        value,
        pct: total > 0 ? (value / total) * 100 : 0,
      };
    });
  }, [enrichedRows, portfolioState.accounts]);

  const driverRows = useMemo((): DriverRowItem[] => {
    return enrichedRows.map((r) => ({
      id: r.position.id,
      ticker: r.displayTicker,
      title: r.displayTitle,
      costBasisEuro: r.metrics.costBasisEuro,
      marketValueEuro: r.metrics.marketValueEuro,
      gainEuro:
        r.metrics.hasKnownCostBasis && r.metrics.unrealizedGainEuro !== null
          ? r.metrics.unrealizedGainEuro
          : null,
      gainPct:
        r.metrics.hasKnownCostBasis && r.metrics.unrealizedGainPct !== null
          ? r.metrics.unrealizedGainPct
          : null,
    }));
  }, [enrichedRows]);

  const xirrMetrics = useMemo(
    () =>
      calcLedgerXirrPct({
        positions: portfolioState.positions,
        transactions: portfolioState.transactions ?? [],
        fxUsdToEur: portfolioState.fxUsdToEur,
        accountId: selectedAccountId,
        todayIso: todayBerlinIso,
      }),
    [
      portfolioState.positions,
      portfolioState.transactions,
      portfolioState.fxUsdToEur,
      selectedAccountId,
      todayBerlinIso,
    ]
  );

  const ttwrorMetrics = useMemo(
    () =>
      computeLedgerTtwrorSeries({
        snapshots: portfolioState.portfolioSnapshots ?? [],
        transactions: portfolioState.transactions ?? [],
        positions: portfolioState.positions,
        accountId: selectedAccountId,
        todayIso: todayBerlinIso,
        liveValueEuro: filteredAgg.totalValueEuro,
        liveCostBasisEuro: filteredAgg.totalCostBasisEuro,
      }),
    [
      portfolioState.portfolioSnapshots,
      portfolioState.transactions,
      portfolioState.positions,
      selectedAccountId,
      todayBerlinIso,
      filteredAgg.totalValueEuro,
      filteredAgg.totalCostBasisEuro,
    ]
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

  const handleSavePosition = (
    pos: PortfolioPosition,
    keepOpen: boolean,
    initialLedgerMeta?: InitialLedgerMeta
  ) => {
    const prevPos = portfolioState.positions.find((p) => p.id === pos.id);
    const exists = Boolean(prevPos);
    const now = new Date();
    const nowIso = now.toISOString();
    const todayIso = getBerlinDateIso(now);

    let nextTxs = [...(portfolioState.transactions ?? [])];
    let nextSavingsPlans = portfolioState.savingsPlans
      ? [...portfolioState.savingsPlans]
      : [];

    const isLump = pos.inputMode === 'lumpSum';
    const qty = isLump
      ? 1
      : typeof pos.units === 'number' && pos.units > 0
        ? pos.units
        : 0;
    const buyCur = isLump ? 'EUR' : pos.buyCurrency || 'EUR';
    const hasBuyIn = isLump
      ? typeof pos.lumpSumCostEuro === 'number' && pos.lumpSumCostEuro > 0
      : typeof pos.avgBuyPrice === 'number' && pos.avgBuyPrice > 0;
    const priceOrig = hasBuyIn
      ? isLump
        ? pos.lumpSumCostEuro!
        : pos.avgBuyPrice!
      : 0;
    const feeEur = Math.max(0, initialLedgerMeta?.feeEur ?? 0);

    const existingPosTxs = nextTxs.filter((t) => t.positionId === pos.id);
    if (!exists || existingPosTxs.length === 0) {
      if (qty > 0) {
        const fxRate =
          buyCur === 'EUR'
            ? 1
            : initialLedgerMeta?.fxRateToEur && initialLedgerMeta.fxRateToEur > 0
              ? initialLedgerMeta.fxRateToEur
              : getFxRateToEur(buyCur, portfolioState.fxUsdToEur);
        const grossAmountEur = hasBuyIn
          ? initialLedgerMeta?.grossAmountEur && initialLedgerMeta.grossAmountEur > 0
            ? initialLedgerMeta.grossAmountEur
            : isLump
              ? pos.lumpSumCostEuro!
              : qty * pos.avgBuyPrice! * fxRate
          : 0;
        const txDate = pos.firstBuyDate ?? todayIso;
        const posAsset = getCatalogAssetById(pos.catalogId);
        const entryMvEur = calcPositionMetrics(
          pos,
          posAsset,
          portfolioState.fxUsdToEur
        ).marketValueEuro;
        const hasExistingGainAtEntry =
          hasBuyIn &&
          entryMvEur > 0 &&
          Math.abs(entryMvEur - (grossAmountEur + feeEur)) > 0.5;
        nextTxs.push({
          id: makeTxId('tx'),
          positionId: pos.id,
          accountId: pos.accountId,
          type: 'buy',
          date: txDate,
          seq: getNextTxSeq(nextTxs, txDate),
          ts: nowIso,
          createdAt: nowIso,
          quantity: Math.round(qty * 1_000_000) / 1_000_000,
          priceOriginal: Math.round(priceOrig * 10000) / 10000,
          currency: buyCur,
          fxRateToEur: Math.round(fxRate * 1_000_000) / 1_000_000,
          grossAmountEur: Math.round(grossAmountEur * 100) / 100,
          ...(hasExistingGainAtEntry
            ? { entryMarketValueEur: Math.round(entryMvEur * 100) / 100 }
            : {}),
          feeEur: Math.round(feeEur * 100) / 100,
          taxEur: 0,
          origin: 'manual',
          ...(hasBuyIn ? {} : { missingCostBasis: true }),
        });
      }
      if (!exists && initialLedgerMeta?.savingsPlan) {
        nextSavingsPlans.push({
          id: `sp-${Date.now().toString(36)}`,
          positionId: pos.id,
          accountId: pos.accountId,
          amountEur: initialLedgerMeta.savingsPlan.amountEur,
          feeEur: initialLedgerMeta.savingsPlan.feeEur,
          cadence: initialLedgerMeta.savingsPlan.cadence,
          executionDay: initialLedgerMeta.savingsPlan.executionDay,
          startDate: pos.firstBuyDate ?? todayIso,
          active: true,
        });
      }
    } else if (
      existingPosTxs.length === 1 &&
      (existingPosTxs[0].type === 'buy' || existingPosTxs[0].type === 'savings_plan')
    ) {
      const origTx = existingPosTxs[0];
      const fxRate =
        buyCur === 'EUR'
          ? 1
          : initialLedgerMeta?.fxRateToEur && initialLedgerMeta.fxRateToEur > 0
            ? initialLedgerMeta.fxRateToEur
            : origTx.currency === buyCur && origTx.fxRateToEur > 0
              ? origTx.fxRateToEur
              : getFxRateToEur(buyCur, portfolioState.fxUsdToEur);
      const grossAmountEur = hasBuyIn
        ? initialLedgerMeta?.grossAmountEur && initialLedgerMeta.grossAmountEur > 0
          ? initialLedgerMeta.grossAmountEur
          : isLump
            ? pos.lumpSumCostEuro!
            : qty * pos.avgBuyPrice! * fxRate
        : 0;
      nextTxs = nextTxs.map((t) =>
        t.id === origTx.id
          ? {
              ...t,
              accountId: pos.accountId,
              date: pos.firstBuyDate ?? origTx.date,
              quantity: Math.round(qty * 1_000_000) / 1_000_000,
              priceOriginal: Math.round(priceOrig * 10000) / 10000,
              currency: buyCur,
              fxRateToEur: Math.round(fxRate * 1_000_000) / 1_000_000,
              grossAmountEur: Math.round(grossAmountEur * 100) / 100,
              feeEur:
                initialLedgerMeta?.feeEur !== undefined
                  ? Math.round(initialLedgerMeta.feeEur * 100) / 100
                  : origTx.feeEur,
              missingCostBasis: hasBuyIn ? false : true,
              ...(initialLedgerMeta?.fxRateToEur ? { fxEstimatedOnMigration: false } : {}),
            }
          : t
      );
    }

    const syncedPos = syncPositionFieldsFromLedger(
      pos,
      nextTxs,
      portfolioState.fxUsdToEur
    );
    const nextPositions = exists
      ? portfolioState.positions.map((p) => (p.id === pos.id ? syncedPos : p))
      : [...portfolioState.positions, syncedPos];

    const nextTradeEvents = deriveTradeEventsFromTransactions(
      nextTxs,
      nextPositions
    );

    const nextAgg = aggregatePortfolio({
      ...portfolioState,
      positions: nextPositions,
      transactions: nextTxs,
    });
    const nextSnaps =
      nextAgg.totalValueEuro > 0 ||
      (portfolioState.portfolioSnapshots?.length ?? 0) > 0
        ? upsertAutoSnapshot(
            portfolioState.portfolioSnapshots,
            {
              ts: nowIso,
              date: todayIso,
              totalValueEuro: nextAgg.totalValueEuro,
              totalCostBasisEuro: nextAgg.totalCostBasisEuro,
              intraday: true,
              positions: buildSnapshotPositionsMap({
                positions: nextPositions,
                fxUsdToEur: portfolioState.fxUsdToEur,
                transactions: nextTxs,
              }),
            },
            todayIso
          )
        : null;

    onChangePortfolio({
      ...portfolioState,
      positions: nextPositions,
      ...(nextTxs.length > 0 ? { transactions: nextTxs } : {}),
      ...(nextSavingsPlans.length > 0 ? { savingsPlans: nextSavingsPlans } : {}),
      ...(nextTradeEvents.length > 0 ? { tradeEvents: nextTradeEvents } : {}),
      ...(nextSnaps ? { portfolioSnapshots: nextSnaps } : {}),
    });
    showToast({
      message: exists ? 'Position aktualisiert.' : 'Position hinzugefügt.',
      tone: 'positive',
      durationMs: 3000,
    });

    if (!keepOpen) {
      setIsAddModalOpen(false);
      setEditingPosition(null);
    }
  };

  const handleApplyLedgerChange = (change: {
    transactions: PortfolioTransaction[];
    positions?: PortfolioPosition[];
    savingsPlans?: PortfolioSavingsPlanTemplate[];
    toastMessage: string;
  }) => {
    const basePositions = change.positions ?? portfolioState.positions;
    const syncedPositions = basePositions.map((p) =>
      syncPositionFieldsFromLedger(
        p,
        change.transactions,
        portfolioState.fxUsdToEur
      )
    );
    const nextTradeEvents = deriveTradeEventsFromTransactions(
      change.transactions,
      syncedPositions
    );
    const now = new Date();
    const nowIso = now.toISOString();
    const todayIso = getBerlinDateIso(now);
    const nextAgg = aggregatePortfolio({
      ...portfolioState,
      positions: syncedPositions,
      transactions: change.transactions,
    });
    const nextSnaps =
      nextAgg.totalValueEuro > 0 ||
      (portfolioState.portfolioSnapshots?.length ?? 0) > 0
        ? upsertAutoSnapshot(
            portfolioState.portfolioSnapshots,
            {
              ts: nowIso,
              date: todayIso,
              totalValueEuro: nextAgg.totalValueEuro,
              totalCostBasisEuro: nextAgg.totalCostBasisEuro,
              intraday: true,
              positions: buildSnapshotPositionsMap({
                positions: syncedPositions,
                fxUsdToEur: portfolioState.fxUsdToEur,
                transactions: change.transactions,
              }),
            },
            todayIso
          )
        : null;

    onChangePortfolio({
      ...portfolioState,
      positions: syncedPositions,
      transactions: change.transactions,
      ...(change.savingsPlans !== undefined
        ? { savingsPlans: change.savingsPlans }
        : {}),
      tradeEvents: nextTradeEvents,
      ...(nextSnaps ? { portfolioSnapshots: nextSnaps } : {}),
    });
    showToast({
      message: change.toastMessage,
      tone: 'positive',
      durationMs: 3200,
    });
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

    // Auch fehlende Eröffnungsbuchungen im Ledger direkt in place aktualisieren (kein Scheinverlust in TTWROR!)
    const posMap = new Map(nextPositions.map((p) => [p.id, p]));
    const nextTxs = (portfolioState.transactions ?? []).map((tx) => {
      if (!targetIds.has(tx.positionId) || !tx.missingCostBasis) return tx;
      const p = posMap.get(tx.positionId);
      if (!p) return tx;
      if (p.inputMode === 'lumpSum' && p.lumpSumCostEuro && p.lumpSumCostEuro > 0) {
        return {
          ...tx,
          priceOriginal: p.lumpSumCostEuro,
          currency: 'EUR' as const,
          fxRateToEur: 1,
          grossAmountEur: p.lumpSumCostEuro,
          missingCostBasis: false,
        };
      }
      if (p.inputMode === 'units' && p.avgBuyPrice && p.avgBuyPrice > 0) {
        const fx = getFxRateToEur(p.buyCurrency, portfolioState.fxUsdToEur);
        return {
          ...tx,
          priceOriginal: p.avgBuyPrice,
          currency: p.buyCurrency,
          fxRateToEur: fx,
          grossAmountEur: Math.round(tx.quantity * p.avgBuyPrice * fx * 100) / 100,
          missingCostBasis: false,
        };
      }
      return tx;
    });

    onChangePortfolio({
      ...portfolioState,
      positions: nextPositions,
      ...(nextTxs.length > 0 ? { transactions: nextTxs } : {}),
    });
    showToast({
      message: 'Heutige Kurse als Buy-in übernommen.',
      tone: 'positive',
      durationMs: 3500,
    });
  };

  const handleDeletePosition = (row: EnrichedPositionRow) => {
    const deletedSnapshot = row.position;
    const origTxs = portfolioState.transactions ?? [];
    const deletedTxs = origTxs.filter((t) => t.positionId === row.position.id);
    if (drawerPositionId === row.position.id) {
      setDrawerPositionId(null);
    }
    const remaining = portfolioState.positions.filter(
      (p) => p.id !== row.position.id
    );
    let nextTxs = [...origTxs];
    for (const tx of deletedTxs) {
      const removed = removeTransactionAtomic(nextTxs, tx.id);
      nextTxs = removed.nextTransactions;
    }
    const syncedRemaining = remaining.map((p) =>
      syncPositionFieldsFromLedger(p, nextTxs, portfolioState.fxUsdToEur)
    );
    const nextTradeEvents = deriveTradeEventsFromTransactions(
      nextTxs,
      syncedRemaining
    );

    // WICHTIG:
    // - Bei einem echten Komplettverkauf (`sell`) bleibt die Position mit `isClosed: true` und allen Buchungen + Snapshots erhalten!
    // - Wird hingegen eine versehentlich angelegte Position über den Papierkorb komplett gelöscht:
    //   * Solange noch andere (aktive ODER verkaufte) Positionen / Buchungen existieren, bleiben `portfolioSnapshots` erhalten.
    //   * Nur wenn wirklich 0 Positionen UND 0 Buchungen übrig sind, werden verwaiste Snapshots bereinigt,
    //     damit ein späterer Neustart sauber bei 0 € (0,0 %) ohne Geister-Kurve beginnt.
    const prevSnaps = portfolioState.portfolioSnapshots ?? [];
    const nextSnaps =
      syncedRemaining.length === 0 && nextTxs.length === 0
        ? undefined
        : prevSnaps.length > 0
          ? prevSnaps.map((s) => {
              if (!s.positions || !(row.position.id in s.positions)) return s;
              const copyPos = { ...s.positions };
              delete copyPos[row.position.id];
              return { ...s, positions: copyPos };
            })
          : undefined;

    onChangePortfolio({
      ...portfolioState,
      positions: syncedRemaining,
      transactions: nextTxs,
      tradeEvents: nextTradeEvents,
      portfolioSnapshots: nextSnaps,
    });
    showToast({
      message: `Position „${row.displayTitle}“ entfernt.`,
      actionLabel: 'Wiederherstellen',
      durationMs: 8000,
      onAction: () => {
        const latest = portfolioStateRef.current;
        if (latest.positions.some((p) => p.id === deletedSnapshot.id)) return;
        const mergedTxs = [...(latest.transactions ?? [])];
        const seen = new Set(mergedTxs.map((t) => t.id));
        for (const tx of deletedTxs) {
          if (!seen.has(tx.id)) mergedTxs.push(tx);
        }
        onChangePortfolioRef.current({
          ...latest,
          positions: [...latest.positions, deletedSnapshot],
          transactions: mergedTxs,
          tradeEvents: deriveTradeEventsFromTransactions(
            mergedTxs,
            [...latest.positions, deletedSnapshot]
          ),
          ...(prevSnaps.length > 0 && !latest.portfolioSnapshots
            ? { portfolioSnapshots: prevSnaps }
            : {}),
        });
      },
    });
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

  const handleRefreshFx = useCallback(
    async (silentAuto = false) => {
      if (!silentAuto) {
        setIsFxLoading(true);
      }
      const rates = await fetchFxRates(['USD']);
      const usd = rates?.USD;
      if (!silentAuto) setIsFxLoading(false);

      if (
        usd &&
        usd.status === 'ok' &&
        typeof usd.rateToEur === 'number' &&
        Number.isFinite(usd.rateToEur) &&
        usd.rateToEur > 0.2 &&
        usd.rateToEur < 5.0
      ) {
        const rounded = Math.round(usd.rateToEur * 10000) / 10000;
        const latest = portfolioStateRef.current;
        if (silentAuto && latest.fxSource === 'manual') return;
        const nextDate = usd.date ?? getBerlinDateIso();
        onChangePortfolioRef.current({
          ...latest,
          fxUsdToEur: rounded,
          fxLastUpdatedAt: nextDate,
          fxSource: 'fx',
        });
        reportSyncError(null);
        if (!silentAuto) {
          showToastRef.current({
            message: `Wechselkurs übernommen (${formatIsoDateDe(nextDate)} · frankfurter.dev)`,
            tone: 'positive',
            durationMs: 3800,
          });
        }
      } else if (!silentAuto) {
        const errMsg =
          'Wechselkurs nicht erreichbar — gespeicherter Kurs bleibt aktiv.';
        reportSyncError(errMsg);
        showToastRef.current({
          message: errMsg,
          tone: 'error',
          durationMs: 6000,
        });
      }
    },
    [reportSyncError]
  );

  // Automatisches USD/EUR-Update über frankfurter.dev (ohne manuellen Override zu überschreiben)
  useEffect(() => {
    if (fxAutoAttemptedRef.current) return;
    if (portfolioState.fxSource === 'manual') return;
    const todayBerlin = getBerlinDateIso();
    if (
      portfolioState.fxSource === 'fx' &&
      portfolioState.fxLastUpdatedAt === todayBerlin
    ) {
      return;
    }
    fxAutoAttemptedRef.current = true;
    void handleRefreshFx(true);
  }, [portfolioState.fxSource, portfolioState.fxLastUpdatedAt, handleRefreshFx]);

  // Automatische Tages- & Intraday-Snapshots (nur wenn >= 1 Position vorhanden)
  useEffect(() => {
    if (portfolioState.positions.length === 0) return;
    if (fullAgg.totalValueEuro <= 0) return;
    const now = new Date();
    const todayBerlin = getBerlinDateIso(now);
    const updated = upsertAutoSnapshot(
      portfolioStateRef.current.portfolioSnapshots,
      {
        ts: now.toISOString(),
        date: todayBerlin,
        totalValueEuro: fullAgg.totalValueEuro,
        totalCostBasisEuro: fullAgg.totalCostBasisEuro,
        intraday: true,
        positions: buildSnapshotPositionsMap(portfolioStateRef.current),
      },
      todayBerlin
    );
    if (!updated) return;
    onChangePortfolioRef.current({
      ...portfolioStateRef.current,
      portfolioSnapshots: updated,
    });
  }, [
    portfolioState.positions.length,
    fullAgg.totalValueEuro,
    fullAgg.totalCostBasisEuro,
  ]);

  const handleSaveManualFx = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFlexibleDecimal(fxDraftStr);
    if (parsed !== undefined && parsed > 0.2 && parsed < 5.0) {
      onChangePortfolio({
        ...portfolioState,
        fxUsdToEur: Math.round(parsed * 10000) / 10000,
        fxLastUpdatedAt: getBerlinDateIso(),
        fxSource: 'manual',
      });
      showToast({
        message: 'Eigener Wechselkurs gespeichert.',
        tone: 'positive',
        durationMs: 3500,
      });
    }
    setIsEditingFx(false);
  };

  const handleResetFxToAuto = () => {
    setIsEditingFx(false);
    fxAutoAttemptedRef.current = false;
    onChangePortfolio({
      ...portfolioState,
      fxSource: 'default',
    });
    void handleRefreshFx(false);
  };

  const fxCompactFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(portfolioState.fxUsdToEur);

  const fxFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(portfolioState.fxUsdToEur);

  const fxShortMode =
    portfolioState.fxSource === 'fx'
      ? 'Auto'
      : portfolioState.fxSource === 'manual'
        ? 'Manuell'
        : 'Cache';

  const fxSourceLabel =
    portfolioState.fxSource === 'fx'
      ? 'Auto · frankfurter.dev'
      : portfolioState.fxSource === 'manual'
        ? 'Manuell'
        : 'Zwischengespeichert';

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

  const dividendAnnualMergedEuro = useMemo(() => {
    const currentYear = Number(getLocalTodayIso().slice(0, 4));
    const allTxs = portfolioState.transactions ?? [];
    const actualByKey = new Map<string, number>();
    for (const tx of allTxs) {
      if (tx.type !== 'dividend' || tx.grossAmountEur <= 0) continue;
      if (!/^\d{4}-\d{2}/.test(tx.date)) continue;
      const ym = tx.date.slice(0, 7);
      if (Number(ym.slice(0, 4)) !== currentYear) continue;
      const key = `${tx.positionId}|${ym}`;
      actualByKey.set(key, (actualByKey.get(key) ?? 0) + tx.grossAmountEur);
    }

    let total = 0;
    for (const pos of portfolioState.positions) {
      if (selectedAccountId !== 'all' && pos.accountId !== selectedAccountId) {
        continue;
      }
      const asset = getCatalogAssetById(pos.catalogId);
      const m = calcPositionMetrics(
        pos,
        asset,
        portfolioState.fxUsdToEur,
        allTxs
      );
      const merged = [...m.dividendMonthlySchedule];
      let posHasActual = false;
      for (let idx = 0; idx < 12; idx += 1) {
        const ym = `${currentYear}-${String(idx + 1).padStart(2, '0')}`;
        const act = actualByKey.get(`${pos.id}|${ym}`);
        if (act !== undefined) {
          merged[idx] = act;
          posHasActual = true;
        } else if (pos.isClosed) {
          merged[idx] = 0;
        }
      }
      const annual = posHasActual
        ? merged.reduce((s, v) => s + v, 0)
        : pos.isClosed
          ? 0
          : m.expectedAnnualDividendEuro;
      if (annual > 0.01) {
        total += annual;
      }
    }
    return total;
  }, [portfolioState, selectedAccountId]);

  const heroDivYieldPct =
    filteredAgg.totalValueEuro > 0
      ? (dividendAnnualMergedEuro / filteredAgg.totalValueEuro) * 100
      : 0;

  const heroYocPct =
    hasKnownCostInView &&
    filteredAgg.totalCostBasisEuro > 0 &&
    dividendAnnualMergedEuro > 0
      ? (dividendAnnualMergedEuro / filteredAgg.totalCostBasisEuro) * 100
      : null;

  const renderMoreMenu = (anchor: 'desktop' | 'mobile') => {
    if (moreMenuAnchor !== anchor) return null;
    return (
      <>
        <div
          aria-hidden="true"
          onClick={() => setMoreMenuAnchor(null)}
          className="fixed inset-0 z-40"
        />
        <div
          role="menu"
          aria-label="Weitere Depot-Optionen"
          data-depot-more-menu="true"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-[min(288px,calc(100vw-24px))] rounded-xl border border-[#e0937a]/20 bg-[#14100f] p-1.5 shadow-[0_18px_42px_rgba(0,0,0,0.75)] backdrop-blur-md space-y-0.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMoreMenuAnchor(null);
              setIsMonthlyModalOpen(true);
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>Monats-Update (30 Sek.)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMoreMenuAnchor(null);
              setFxDraftStr(formatDecimalForInput(portfolioState.fxUsdToEur, 4));
              setIsEditingFx(true);
            }}
            className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer tabular-nums"
          >
            <span className="inline-flex min-w-0 items-center gap-2.5">
              <Pencil className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="truncate">
                USD/EUR: {fxCompactFormatted}&nbsp;€ ({fxShortMode})
              </span>
            </span>
            {portfolioState.fxSource === 'fx' && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6fb896]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMoreMenuAnchor(null);
              setIsGuideModalOpen(true);
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>Anleitung &amp; Cockpit-Tipps</span>
          </button>

          {(onExportBackup || onOpenBackupImport || selectedCustomEmptyAccount) && (
            <div className="my-1 border-t border-white/[0.08] pt-1 space-y-0.5">
              {onExportBackup && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuAnchor(null);
                    onExportBackup();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Backup exportieren (.json)</span>
                </button>
              )}
              {onOpenBackupImport && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuAnchor(null);
                    onOpenBackupImport();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium text-[#f4ede3] hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Backup importieren (.json)</span>
                </button>
              )}
              {selectedCustomEmptyAccount && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreMenuAnchor(null);
                    handleDeleteEmptyAccount(selectedCustomEmptyAccount.id);
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium text-[#f0b7b7] hover:bg-[#d97777]/[0.10] transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0 text-[#d97777]" />
                  <span className="truncate">
                    Depot „{selectedCustomEmptyAccount.name}“ löschen
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </>
    );
  };

  const hasPositions = portfolioState.positions.length > 0;

  return (
    <div
      id={containerId}
      className="wb-card scroll-mt-24 space-y-3 sm:space-y-3.5"
    >
      {/* 1) Ruhiger Kopf (Desktop: 2 Ebenen wie 04/13 · Mobil: Hero-first ohne doppelten Titel!) */}
      <div>
        {/* Desktop Ebene 1 (lg+): Editorial-Kopf (Kicker + Serif-Titel + (?) + ruhiger Einzeiler) */}
        <div className="hidden lg:block">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            02 · DEPOT
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <h2 className="wb-print-ink font-serif-elegant text-2xl font-semibold leading-tight text-[#efe7dd]">
              Dein Portfolio
            </h2>
            <button
              type="button"
              onClick={() => setIsGuideModalOpen(true)}
              aria-label="Anleitung öffnen"
              title="Anleitung & Cockpit-Tipps"
              className="wb-no-print inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#8a817c] hover:border-white/[0.08] hover:bg-white/[0.03] hover:text-[#e0937a] transition cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 text-[13px] text-[#8a817c]">
            Alle Positionen, Depots und Renditen an einem Ort.
          </p>
        </div>

        {/* Desktop Ebene 2 (lg+): Werkzeug-Leiste direkt über der Hero-Card (Depot-Tabs links · Aktionen rechts auf 1 Mittellinie!) */}
        <div className="wb-no-print hidden lg:flex items-center justify-between gap-4 mt-4 mb-3">
          {hasPositions ? (
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <button
                type="button"
                onClick={() => setSelectedAccountId('all')}
                className={`inline-flex h-9 items-center gap-1.5 border-b pb-0.5 font-medium transition cursor-pointer whitespace-nowrap tabular-nums bg-transparent ${
                  selectedAccountId === 'all'
                    ? 'border-[#e0937a] text-[#f4ede3]'
                    : 'border-transparent text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
                }`}
              >
                <span>Gesamt</span>
                <span className="text-[10.5px] text-[#efe7dd]/45">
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
                    className={`inline-flex h-9 items-center gap-1.5 border-b pb-0.5 font-medium transition cursor-pointer whitespace-nowrap tabular-nums bg-transparent ${
                      active
                        ? 'border-[#e0937a] text-[#f4ede3]'
                        : 'border-transparent text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: acc.color }}
                    />
                    <span>{acc.name}</span>
                    {count > 0 && (
                      <span className="text-[10.5px] text-[#efe7dd]/45">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIsAddingAccount((prev) => !prev)}
                className="inline-flex h-9 items-center gap-1 pb-0.5 bg-transparent border-0 text-xs font-medium text-[#e0937a]/85 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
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
                  className="inline-flex h-9 items-center gap-1.5 bg-transparent border-0 text-[11px] font-medium text-[#efe7dd]/50 hover:text-[#d97777] transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Leeres Depot „{selectedCustomEmptyAccount.name}“ löschen</span>
                </button>
              )}
            </div>
          ) : (
            <div />
          )}

          <div className="relative flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#e0937a] px-3.5 text-xs font-semibold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>{hasPositions ? 'Position' : 'Erste Position'}</span>
            </button>

            {hasPositions && (
              <button
                type="button"
                disabled={isQuotesLoading || Date.now() < quoteCooldownUntil}
                onClick={
                  hasActiveAutoQuotes
                    ? handleManualRefreshQuotes
                    : () => void handleRefreshFx(false)
                }
                aria-label="Kurse aktualisieren"
                title={
                  hasActiveAutoQuotes
                    ? 'Kurse aktualisieren'
                    : 'Wechselkurs aktualisieren'
                }
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#efe7dd]/80 hover:border-[#e0937a]/30 hover:bg-white/[0.04] hover:text-[#e0937a] disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isQuotesLoading || isFxLoading ? 'animate-spin text-[#e0937a]' : ''
                  }`}
                />
              </button>
            )}

            <button
              type="button"
              aria-label="Weitere Depot-Optionen"
              aria-expanded={moreMenuAnchor === 'desktop'}
              onClick={() =>
                setMoreMenuAnchor((prev) => (prev === 'desktop' ? null : 'desktop'))
              }
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#efe7dd]/80 hover:border-[#e0937a]/30 hover:bg-white/[0.04] hover:text-[#e0937a] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {renderMoreMenu('desktop')}
          </div>
        </div>

        {/* Mobil (< lg): eine einzige kompakte Zeile (~40px) — Depot-Dropdown inkl. + Neues Depot links · [+] [↻] [⋮] rechts */}
        <div className="wb-no-print relative flex lg:hidden min-h-[40px] mb-3 items-center justify-between gap-2">
          <QuietSelect
            ariaLabel="Depot filtern"
            sheetTitle="Depot auswählen"
            value={selectedAccountId}
            onChange={(val) => {
              if (val === '__new_account__') {
                setIsAddingAccount(true);
              } else {
                setSelectedAccountId(val);
              }
            }}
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
              {
                value: '__new_account__',
                label: '+ Neues Depot',
                separatorBefore: true,
                accent: true,
              },
            ]}
            className="min-w-0 flex-1 max-w-[232px]"
            triggerClassName="!h-9 !min-h-[36px] rounded-lg border-white/[0.08] bg-white/[0.02] px-2.5 text-xs font-medium text-[#efe7dd]/90"
          />

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => openCreateModal()}
              aria-label="Position hinzufügen"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e0937a] text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <Plus className="h-4 w-4" />
            </button>

            {hasPositions && (
              <button
                type="button"
                disabled={isQuotesLoading || Date.now() < quoteCooldownUntil}
                onClick={
                  hasActiveAutoQuotes
                    ? handleManualRefreshQuotes
                    : () => void handleRefreshFx(false)
                }
                aria-label="Kurse aktualisieren"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#efe7dd]/80 hover:border-[#e0937a]/30 hover:text-[#e0937a] disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isQuotesLoading || isFxLoading ? 'animate-spin text-[#e0937a]' : ''
                  }`}
                />
              </button>
            )}

            <button
              type="button"
              aria-label="Weitere Depot-Optionen"
              aria-expanded={moreMenuAnchor === 'mobile'}
              onClick={() =>
                setMoreMenuAnchor((prev) => (prev === 'mobile' ? null : 'mobile'))
              }
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#efe7dd]/80 hover:border-[#e0937a]/30 hover:text-[#e0937a] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>
          {renderMoreMenu('mobile')}
        </div>

        {/* Inline-Formular zum Anlegen eines neuen Unter-Depots */}
        {isAddingAccount && (
          <form
            onSubmit={handleCreateAccount}
            className={`${SURFACE_DATA} wb-no-print mb-3 flex flex-wrap items-center gap-2.5 p-3`}
          >
            <input
              type="text"
              value={newAccountName}
              onChange={(e) => setNewAccountName(e.target.value)}
              placeholder="Name des Depots (z. B. Scalable, Junior-Depot)…"
              className="min-h-[40px] flex-1 min-w-[180px] rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
            />
            <div className="flex items-center gap-1.5">
              {ACCOUNT_PALETTE.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setNewAccountColor(col)}
                  aria-label={`Farbe ${col}`}
                  className={`h-6 w-6 rounded-full border transition cursor-pointer ${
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
              className="min-h-[38px] rounded-lg bg-[#e0937a] px-3.5 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
            >
              Anlegen
            </button>
            <button
              type="button"
              onClick={() => setIsAddingAccount(false)}
              className="min-h-[38px] rounded-lg border border-white/[0.12] bg-[#0e0d0d] px-3 text-xs text-[#efe7dd]/75 hover:text-[#efe7dd] transition cursor-pointer"
            >
              Abbrechen
            </button>
          </form>
        )}
      </div>

      {/* Schlanker Empty-State bei 0 Positionen (~1 Bildschirm statt 3,5!) */}
      {!hasPositions ? (
        <div className="rounded-2xl border border-white/[0.06] bg-[#0e0c0b] p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
              Schnellstart · 3 typische Bausteine
            </p>
            <p className="text-xs text-[#b8aea5]">
              Wähle einen Baustein oder lege oben rechts eine eigene Position an. Bestände bleiben lokal im Browser.
            </p>
          </div>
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <p className="text-[11.5px] text-[#efe7dd]/55 leading-relaxed">
              Deine Fundament-Summen bleiben bis zur ersten Position unverändert.
            </p>
            <button
              type="button"
              onClick={() => setIsGuideModalOpen(true)}
              className="wb-no-print inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 text-xs font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/35 hover:text-[#e0937a] transition cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Anleitung</span>
            </button>
          </div>
        </div>
      ) : (
      <>

      {/* 3) Nahtlose Quiet-Luxury Hero-Fläche (1 Außenrahmen, edler Top-Left-Ambient-Glow, 0 Box-in-Box!) */}
      {(() => {
        const heroSeries = buildAdjustedSeriesFromLedger({
          snapshots: portfolioState.portfolioSnapshots ?? [],
          transactions: portfolioState.transactions ?? [],
          positions: portfolioState.positions,
          accountId: selectedAccountId,
          range: historyRange,
          todayIso: todayBerlinIso,
          liveValueEuro: filteredAgg.totalValueEuro,
          liveCostBasisEuro: filteredAgg.totalCostBasisEuro,
        });

        const displayValue = scrubPoint
          ? scrubPoint.totalValueEuro
          : filteredAgg.totalValueEuro;
        const displayPeriodEur = scrubPoint
          ? scrubPoint.cumGainEuro
          : heroSeries.periodEur;
        const displayPeriodPct = scrubPoint
          ? scrubPoint.cumReturnPct
          : heroSeries.periodPct;
        const displayMood: 'positive' | 'negative' | 'neutral' = scrubPoint
          ? scrubPoint.cumReturnPct > 0.005 || scrubPoint.cumGainEuro > 0.05
            ? 'positive'
            : scrubPoint.cumReturnPct < -0.005 || scrubPoint.cumGainEuro < -0.05
              ? 'negative'
              : 'neutral'
          : heroSeries.mood;
        const displayPeriodLabel = scrubPoint
          ? scrubPoint.label
          : HISTORY_RANGE_LABELS[historyRange];

        const ambientGlowStyle: React.CSSProperties = {
          backgroundImage:
            'radial-gradient(ellipse 82% 66% at 0% 0%, rgba(201, 122, 96, 0.09) 0%, rgba(201, 122, 96, 0.03) 34%, rgba(14, 12, 11, 0) 60%)',
        };

        const periodColorClass =
          displayMood === 'positive'
            ? 'text-[#6fb896]'
            : displayMood === 'negative'
              ? 'text-[#d97777]'
              : 'text-[#efe7dd]/72';
        const periodArrow =
          displayMood === 'positive'
            ? '↗'
            : displayMood === 'negative'
              ? '↘'
              : '→';

        return (
          <div
            data-hero-mood={displayMood}
            style={ambientGlowStyle}
            className="relative overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0e0c0b] px-4 pt-4 pb-3 sm:px-6 sm:pt-5 sm:pb-3.5 transition-all duration-500 flex flex-col gap-3"
          >
            {/* Hero-Kopfzeile direkt im oberen linken Lichtkegel */}
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#efe7dd]/52">
                  {selectedAccountId === 'all'
                    ? 'GESAMT-DEPOTWERT'
                    : `DEPOTWERT · ${
                        accountMap.get(selectedAccountId)?.name ?? 'Auswahl'
                      }`}
                  {scrubPoint && (
                    <span className="ml-2 font-medium normal-case tracking-normal text-[#e0937a]/85 tabular-nums">
                      · {scrubPoint.label}
                    </span>
                  )}
                </p>

                <p
                  data-hero-value="true"
                  className="yc-privacy-masked mt-1.5 font-serif-elegant text-[36px] sm:text-[44px] font-semibold tracking-tight text-[#f4ede3] tabular-nums leading-[1.04]"
                >
                  {formatEuroDe(displayValue)}
                </p>

                {/* Perioden-Zeile: Mobil sauber 2 Zeilen (kein verwaister Punkt!) · Desktop 1 Zeile */}
                <div className="mt-2 flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2 text-[12.5px] tabular-nums">
                  <span
                    data-chart-period-summary="true"
                    className={`inline-flex items-center gap-1 font-semibold ${periodColorClass}`}
                  >
                    <span>{periodArrow}</span>
                    <span>
                      <span className="yc-privacy-masked">
                        {formatSignedEuroDe(displayPeriodEur)}
                      </span>{' '}
                      ({formatSignedPctDe(displayPeriodPct)})
                    </span>
                    <span className="font-normal text-[#efe7dd]/48">
                      · {displayPeriodLabel}
                    </span>
                  </span>
                  <span className="hidden sm:inline text-white/18">·</span>
                  <span className="inline-flex flex-wrap items-center gap-x-2 text-[11.5px] text-[#efe7dd]/55">
                    <span>
                      Einstand{' '}
                      <span className="yc-privacy-masked text-[#efe7dd]/82">
                        {hasKnownCostInView
                          ? formatEuroDe(filteredAgg.totalCostBasisEuro)
                          : '–'}
                      </span>
                    </span>
                    <span className="text-white/18">·</span>
                    <span>
                      Div. ca.{' '}
                      <span className="yc-privacy-masked text-[#e0937a]/90">
                        {formatEuroDe(dividendAnnualMergedEuro)}/J.
                      </span>
                    </span>
                  </span>
                </div>
              </div>

              {/* Desktop (lg+): Unterstrich-Tabs direkt rechts auf derselben Kopf-Ebene (0 Kasten!) */}
              {filteredPositions.length > 0 && (
                <div
                  className="wb-no-print hidden lg:flex shrink-0 items-center gap-5 border-b border-white/[0.06] self-start pt-1"
                  role="tablist"
                  aria-label="Depot-Visualisierung"
                >
                  {(
                    [
                      { id: 'snapshots' as const, label: 'Chart', title: 'Performance & Depotwert' },
                      { id: 'byType' as const, label: 'Verteilung', title: 'Verteilung nach Typ, Position, Währung & Depot' },
                      { id: 'costVsValue' as const, label: 'Treiber', title: 'Gewinner & Verlierer (€ Beitrag & % Rendite)' },
                    ] as const
                  ).map((t) => {
                    const active = visualTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        title={t.title}
                        aria-selected={active}
                        onClick={() => setVisualTab(t.id)}
                        className={`relative -mb-px min-h-[34px] whitespace-nowrap border-b pb-1.5 text-[12.5px] font-medium transition cursor-pointer bg-transparent ${
                          active
                            ? 'border-[#e0937a] text-[#f4ede3]'
                            : 'border-transparent text-[#efe7dd]/50 hover:text-[#efe7dd]/85'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {filteredAgg.positionsMissingBuyInCount > 0 && (
              <div className="wb-no-print flex flex-wrap items-center gap-x-3 gap-y-1.5 border-l-2 border-[#e0937a]/45 pl-3 text-xs tabular-nums text-[#efe7dd]/70">
                <span>
                  Bei {filteredAgg.positionsMissingBuyInCount}{' '}
                  {filteredAgg.positionsMissingBuyInCount === 1
                    ? 'Position'
                    : 'Positionen'}{' '}
                  fehlt der Buy-in.
                </span>
                <button
                  type="button"
                  onClick={handleSetCurrentPricesAsBuyIn}
                  className="inline-flex min-h-[32px] items-center gap-1.5 bg-transparent border-0 p-0 text-[11.5px] font-semibold text-[#e0937a] hover:text-[#f4ede3] transition cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Heutige Kurse als Buy-in setzen</span>
                </button>
              </div>
            )}

            {filteredPositions.length === 0 ? (
              <div className="flex flex-col items-start justify-center space-y-3 border-t border-white/[0.06] py-8">
                <p className="text-sm font-medium text-[#efe7dd]">
                  In diesem Depot sind noch keine Positionen hinterlegt.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#e0937a]/15 px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer border-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Position in diesem Depot anlegen</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {/* Mobil (< lg): ruhiges grid-cols-3 Unterstrich-Register (0 Kasten, 0 Scrollbar!) */}
                <div
                  className="wb-no-print grid lg:hidden grid-cols-3 border-b border-white/[0.06]"
                  role="tablist"
                  aria-label="Depot-Visualisierung"
                >
                  {(
                    [
                      { id: 'snapshots' as const, label: 'Chart', title: 'Performance & Depotwert' },
                      { id: 'byType' as const, label: 'Verteilung', title: 'Verteilung nach Typ, Position, Währung & Depot' },
                      { id: 'costVsValue' as const, label: 'Treiber', title: 'Gewinner & Verlierer (€ Beitrag & % Rendite)' },
                    ] as const
                  ).map((t) => {
                    const active = visualTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        title={t.title}
                        aria-selected={active}
                        onClick={() => setVisualTab(t.id)}
                        className={`-mb-px min-h-[38px] whitespace-nowrap border-b text-xs font-medium transition cursor-pointer bg-transparent ${
                          active
                            ? 'border-[#e0937a] text-[#f4ede3]'
                            : 'border-transparent text-[#efe7dd]/50 hover:text-[#efe7dd]/80'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {/* Schlanke Chart-Kontrollzeile (OHNE 2 extra Rahmen-Kästen!) */}
                {visualTab === 'snapshots' && (
                  <div className="wb-no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
                    {/* Performance (i) · Depotwert (i) — schlichter Text-Toggle */}
                    <div
                      className="inline-flex items-center gap-4 text-xs"
                      role="group"
                      aria-label="Chart-Ansicht"
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setHistoryMode('performance')}
                          className={`min-h-[30px] whitespace-nowrap border-b pb-0.5 font-medium transition cursor-pointer bg-transparent ${
                            historyMode === 'performance'
                              ? 'border-[#e0937a]/85 text-[#f4ede3]'
                              : 'border-transparent text-[#efe7dd]/48 hover:text-[#efe7dd]/80'
                          }`}
                        >
                          Performance
                        </button>
                        <InfoTooltip
                          title="Performance (cashflow-bereinigt)"
                          text="Zeigt die zeitgewichtete, cashflow-bereinigte Wertentwicklung (TTWROR in %) sowie den reinen Kursgewinn in Euro. Einzahlungen, Sparpläne und Zukäufe werden herausgerechnet — so siehst du allein die tatsächliche Entwicklung deiner Anlagen. Ab dem 2. Kursstand wächst der Verlauf automatisch."
                        />
                      </div>
                      <span className="h-3 w-px bg-white/[0.10]" aria-hidden="true" />
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setHistoryMode('value')}
                          className={`min-h-[30px] whitespace-nowrap border-b pb-0.5 font-medium transition cursor-pointer bg-transparent ${
                            historyMode === 'value'
                              ? 'border-[#e0937a]/85 text-[#f4ede3]'
                              : 'border-transparent text-[#efe7dd]/48 hover:text-[#efe7dd]/80'
                          }`}
                        >
                          Depotwert
                        </button>
                        <InfoTooltip
                          title="Depotwert inkl. Einzahlungen"
                          text="Zeigt den gesamten Marktwert deines Depots in Euro inklusive aller Einzahlungen, Sparpläne und Zukäufe. Die gestrichelte Linie markiert dein investiertes Kapital (Einstand) — der Abstand entspricht deinem Buchgewinn oder -verlust. Die Perioden-Kennzahl oben weist weiterhin die bereinigte Wertentwicklung ohne Kapitalzuflüsse aus."
                        />
                      </div>
                    </div>

                    {/* 1T  1W  1M  YTD  1J  Max — rahmenlose Text-Tabs */}
                    <div
                      className="grid w-full grid-cols-6 gap-1 lg:flex lg:w-auto lg:items-center lg:gap-1 text-xs"
                      role="group"
                      aria-label="Zeitraum für Verlaufschart"
                    >
                      {HISTORY_RANGES.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setHistoryRange(r)}
                          className={`min-h-[30px] lg:min-w-[38px] whitespace-nowrap rounded-full px-1.5 lg:px-2.5 text-[11.5px] font-medium transition cursor-pointer border-0 ${
                            historyRange === r
                              ? 'bg-[#e0937a]/[0.16] text-[#f4ede3]'
                              : 'bg-transparent text-[#efe7dd]/46 hover:text-[#efe7dd]/82'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Konsistente Höhe für Chart / Verteilung / Einstand */}
                <div
                  key={visualTab}
                  className="yc-tab-enter lg:min-h-[314px] flex flex-col justify-center"
                >
                  {visualTab === 'snapshots' && (
                    <PortfolioHistoryChart
                      snapshots={portfolioState.portfolioSnapshots ?? []}
                      tradeEvents={portfolioState.tradeEvents ?? []}
                      positions={portfolioState.positions}
                      currentValueEuro={filteredAgg.totalValueEuro}
                      currentCostBasisEuro={filteredAgg.totalCostBasisEuro}
                      range={historyRange}
                      mode={historyMode}
                      series={heroSeries}
                      onScrubPoint={handleScrubPoint}
                    />
                  )}

                  {visualTab === 'byType' && (
                    <PortfolioDistributionPanel
                      typeBuckets={typeDistribution}
                      positionBuckets={positionDistribution}
                      currencyBuckets={currencyDistribution}
                      accountBuckets={accountDistribution}
                    />
                  )}

                  {visualTab === 'costVsValue' && (
                    <PortfolioDriversChart
                      rows={driverRows}
                      totalCostBasisEuro={filteredAgg.totalCostBasisEuro}
                      totalValueEuro={filteredAgg.totalValueEuro}
                      totalGainEuro={filteredAgg.totalGainEuro}
                      totalGainPct={filteredAgg.totalGainPct}
                      hasKnownCost={hasKnownCostInView}
                      missingBuyInCount={filteredAgg.positionsMissingBuyInCount}
                    />
                  )}
                </div>
              </div>
            )}

            {/* Desktop (lg+): nahtlose 6-Spalten-Kennzahlen-Zeile (nur Hairlines, 0 Kacheln!) */}
            <div className="hidden lg:grid grid-cols-6 divide-x divide-white/[0.06] border-t border-white/[0.06] pt-3.5 text-xs tabular-nums">
              {/* 1. Rendite */}
              <div className="pr-3 space-y-0.5 min-w-0">
                <span className="flex items-center gap-1 text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#efe7dd]/48 whitespace-nowrap">
                  <span>Rendite</span>
                  <InfoTooltip
                    title="Gesamtrendite (Total Return vor Steuern)"
                    text="Zeigt deinen gesamten Ertrag vor Steuern (nach Ordergebühren): offener Buchgewinn plus realisierte Gewinne/Verluste (auch verkaufter Positionen) und gebuchte Brutto-Dividenden."
                  />
                </span>
                {(() => {
                  const showTotalReturn =
                    hasKnownCostInView || filteredLedger.hasAnyRealizedOrDividend;
                  const retEur = filteredLedger.hasAnyRealizedOrDividend
                    ? filteredLedger.totalReturnPreTaxEur
                    : filteredAgg.totalGainEuro;
                  const denomCost =
                    filteredAgg.totalCostBasisEuro > 0
                      ? filteredAgg.totalCostBasisEuro
                      : filteredLedger.totalOpenCostBasisEur;
                  const retPct =
                    denomCost > 0
                      ? (retEur / denomCost) * 100
                      : filteredAgg.totalGainPct;
                  return (
                    <>
                      <strong
                        className={`block truncate text-[13px] font-semibold ${
                          showTotalReturn
                            ? retEur > 0.05
                              ? 'text-[#6fb896]'
                              : retEur < -0.05
                                ? 'text-[#d97777]'
                                : 'text-[#f4ede3]'
                            : 'text-[#efe7dd]/48'
                        }`}
                      >
                        {showTotalReturn ? (
                          <>
                            <span className="yc-privacy-masked">
                              {formatSignedEuroDe(retEur)}
                            </span>
                            {denomCost > 0 ? ` (${formatSignedPctDe(retPct)})` : ''}
                          </>
                        ) : (
                          '–'
                        )}
                      </strong>
                      <span className="block truncate text-[10.5px] text-[#efe7dd]/42">
                        {showTotalReturn
                          ? filteredLedger.hasAnyRealizedOrDividend
                            ? 'Total Return v. St.'
                            : 'vor Steuern'
                          : 'Buy-in fehlt'}
                      </span>
                    </>
                  );
                })()}
              </div>

              {/* 2. IZF p. a. */}
              <div className="px-3 space-y-0.5 min-w-0">
                <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/48">
                  <span className="truncate">IZF p. a.</span>
                  <InfoTooltip
                    title="IZF p. a. (Interner Zinsfuß / XIRR)"
                    text="Exakte geld- und zeitgewichtete Jahresrendite (ACT/365,25, vor Steuern) über jede einzelne Buchung: Käufe, Sparplanraten, Verkaufserlöse, Brutto-Dividenden und heutiger Depotwert (inkl. geschlossener Positionen, ab 30 Tagen). Positionen ohne Einstand werden übersprungen."
                  />
                </span>
                <strong
                  className={`block truncate text-[13px] font-semibold ${
                    xirrMetrics.izfPct !== null
                      ? xirrMetrics.izfPct >= 0
                        ? 'text-[#6fb896]'
                        : 'text-[#d97777]'
                      : 'text-[#efe7dd]/48'
                  }`}
                >
                  {xirrMetrics.izfPct !== null
                    ? `${formatSignedPctDe(xirrMetrics.izfPct, 1)}`
                    : '–'}
                </strong>
                <span className="block truncate text-[10.5px] text-[#efe7dd]/42">
                  {xirrMetrics.izfPct !== null && xirrMetrics.earliestDate
                    ? `ab ${formatIsoDateDe(xirrMetrics.earliestDate)}`
                    : 'ab 30 Tagen'}
                </span>
              </div>

              {/* 3. TTWROR */}
              <div className="px-3 space-y-0.5 min-w-0">
                <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/48">
                  <span className="truncate">TTWROR</span>
                  <InfoTooltip
                    title="TTWROR (Zeitgewichtete Rendite)"
                    text="Misst die reine Marktleistung vor Steuern (inkl. Brutto-Dividenden, nach Ordergebühren) über deine gespeicherten Kursstände und rechnet echte Ein-/Auszahlungen (Modified Dietz) sauber heraus. Migrierte Eröffnungsbestände erzeugen keinen Scheingewinn oder -verlust."
                  />
                </span>
                <strong
                  className={`block truncate text-[13px] font-semibold ${
                    ttwrorMetrics.ttwrorPct !== null
                      ? ttwrorMetrics.ttwrorPct >= 0
                        ? 'text-[#6fb896]'
                        : 'text-[#d97777]'
                      : 'text-[#efe7dd]/48'
                  }`}
                >
                  {ttwrorMetrics.ttwrorPct !== null
                    ? formatSignedPctDe(ttwrorMetrics.ttwrorPct, 1)
                    : 'ab 2 Tagen'}
                </strong>
                <span className="block truncate text-[10.5px] text-[#efe7dd]/42">
                  {ttwrorMetrics.ttwrorPct !== null
                    ? `${ttwrorMetrics.snapshotCount} Stichtage`
                    : 'Auto-Snapshots'}
                </span>
              </div>

              {/* 4. Einstand */}
              <div className="px-3 space-y-0.5 min-w-0">
                <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/48">
                  <span className="truncate">Einstand</span>
                  <InfoTooltip
                    title="Einstand / Investiert"
                    text="Die Summe deiner ursprünglich investierten Kaufbeträge (auf Basis der Positionen mit hinterlegtem Ø-Kaufkurs bzw. Buy-in)."
                  />
                </span>
                {hasKnownCostInView ? (
                  <strong className="yc-privacy-masked block truncate text-[13px] font-semibold text-[#f4ede3]">
                    {formatEuroDe(filteredAgg.totalCostBasisEuro)}
                  </strong>
                ) : filteredPositions.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => openEditModal(filteredPositions[0])}
                    className="wb-no-print text-left font-medium text-[#d8a47f] hover:text-[#e0937a] underline underline-offset-2 cursor-pointer bg-transparent border-0 p-0 text-[12.5px]"
                  >
                    Buy-in fehlt →
                  </button>
                ) : (
                  <strong className="block text-[13px] font-semibold text-[#efe7dd]/48">
                    –
                  </strong>
                )}
                <span className="block truncate text-[10.5px] text-[#efe7dd]/42">
                  {hasKnownCostInView
                    ? `${filteredAgg.knownCostPositionsCount} ${
                        filteredAgg.knownCostPositionsCount === 1
                          ? 'Position'
                          : 'Positionen'
                      }`
                    : 'ergänzen'}
                </span>
              </div>

              {/* 5. Gew. ETF-TER / TD */}
              <div className="px-3 space-y-0.5 min-w-0">
                <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/48">
                  <span className="truncate">ETF-TER / TD</span>
                  <InfoTooltip
                    title="Gewichtete ETF-Kostenquote (TER & TD)"
                    text="Volumengewichtete laufende Kostenquote deiner ETFs im gewählten Depot. Liegt eine historische Tracking Difference (TD) vor, wird sie daneben ausgewiesen."
                  />
                </span>
                <strong className="block truncate text-[13px] font-semibold text-[#f4ede3]">
                  {hasEtfInView
                    ? `${formatPctDe(filteredAgg.weightedEtfTerPct, 2, 2)}${
                        hasExplicitTdInView
                          ? ` · ${formatPctDe(filteredAgg.weightedEtfTdPct, 2, 2)}`
                          : ''
                      }`
                    : '–'}
                </strong>
                <span className="block truncate text-[10.5px] text-[#efe7dd]/42">
                  {hasEtfInView
                    ? `ca. ${formatEuroDe(etfAnnualCostEuro)}/J.`
                    : 'keine ETFs'}
                </span>
              </div>

              {/* 6. Erw. Ausschüttung */}
              <div className="pl-3 space-y-0.5 min-w-0">
                <span className="flex items-center gap-1 text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#efe7dd]/48 whitespace-nowrap">
                  <span>Dividende</span>
                  <InfoTooltip
                    title="Erwartete Ausschüttung, Dividendenrendite & YoC"
                    text="Unverbindliche Schätzung deiner jährlichen Brutto-Dividenden und ETF-Ausschüttungen samt Rendite auf den aktuellen Depotwert (und YoC auf deinen Einstand)."
                  />
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('dividends')}
                  className="group block w-full text-left cursor-pointer bg-transparent border-0 p-0"
                >
                  <strong className="block truncate text-[13px] font-semibold text-[#e0937a] group-hover:text-[#f4ede3] transition">
                    <span className="yc-privacy-masked">
                      {formatEuroDe(dividendAnnualMergedEuro)}/J.
                    </span>{' '}
                    <span className="text-[11px] font-normal text-[#e0937a]/75">
                      ({formatPctDe(heroDivYieldPct, 2, 2)})
                    </span>
                  </strong>
                  <span className="block truncate text-[10.5px] text-[#efe7dd]/42 group-hover:text-[#e0937a] transition">
                    {heroYocPct !== null
                      ? `YoC ${formatPctDe(heroYocPct, 2, 2)} →`
                      : '→ Kalender'}
                  </span>
                </button>
              </div>
            </div>

            {/* Mobil (< lg): schlichte, rahmenlose Zeile unter derselben 1px-Trennlinie */}
            <div className="lg:hidden border-t border-white/[0.06] pt-2.5 space-y-2 text-[11.5px] tabular-nums">
              <button
                type="button"
                aria-expanded={showMoreHeroKpisMobile}
                onClick={() => setShowMoreHeroKpisMobile((prev) => !prev)}
                className="inline-flex min-h-[34px] w-full items-center justify-between gap-2 text-[11.5px] font-medium text-[#efe7dd]/62 hover:text-[#e0937a] transition bg-transparent border-0 p-0 cursor-pointer"
              >
                <span>Weitere Kennzahlen (IZF, TTWROR, TER)</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-[#e0937a]/80 transition-transform duration-200 ${
                    showMoreHeroKpisMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {showMoreHeroKpisMobile && (
                <div className="grid grid-cols-3 divide-x divide-white/[0.06] pt-1 text-[11.5px]">
                  <div className="pr-2">
                    <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/45">
                      IZF p. a.
                    </span>
                    <strong className="mt-0.5 block font-semibold text-[#f4ede3]">
                      {xirrMetrics.izfPct !== null
                        ? formatSignedPctDe(xirrMetrics.izfPct, 1)
                        : '–'}
                    </strong>
                  </div>
                  <div className="px-2.5">
                    <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/45">
                      TTWROR
                    </span>
                    <strong className="mt-0.5 block font-semibold text-[#f4ede3]">
                      {ttwrorMetrics.ttwrorPct !== null
                        ? formatSignedPctDe(ttwrorMetrics.ttwrorPct, 1)
                        : 'ab 2 T.'}
                    </strong>
                  </div>
                  <div className="pl-2.5">
                    <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/45">
                      ETF-TER
                    </span>
                    <strong className="mt-0.5 block font-semibold text-[#f4ede3]">
                      {hasEtfInView
                        ? formatPctDe(filteredAgg.weightedEtfTerPct, 2, 2)
                        : '–'}
                    </strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* 4) Ruhige, einzeilige 5-Sub-Tab-Leiste: Mobil (< sm) alle 5 Kurz-Namen komplett sichtbar · Desktop mit Badges */}
      <div className="wb-no-print space-y-2.5 pt-1">
        <div
          role="tablist"
          aria-label="Depot-Bereiche"
          data-depot-subtabs="true"
          className="flex items-center justify-between gap-1 sm:justify-start sm:gap-6 border-b border-white/[0.08] whitespace-nowrap"
        >
          {/* 1. Positionen */}
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'positions'}
            onClick={() => setActiveSubTab('positions')}
            className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border-b-2 px-0.5 sm:px-0 pb-2 text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] transition cursor-pointer bg-transparent tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
              activeSubTab === 'positions'
                ? 'border-[#e0937a] font-semibold text-[#f4ede3]'
                : 'border-transparent font-medium text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
            }`}
          >
            <span>Positionen</span>
            <span className="hidden sm:inline text-[11px] text-[#efe7dd]/45">
              {filteredPositions.length}
            </span>
          </button>

          {/* 2. X-Ray */}
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'xray'}
            onClick={() => setActiveSubTab('xray')}
            className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1 sm:gap-1.5 border-b-2 px-0.5 sm:px-0 pb-2 text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] transition cursor-pointer bg-transparent tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
              activeSubTab === 'xray'
                ? 'border-[#e0937a] font-semibold text-[#f4ede3]'
                : 'border-transparent font-medium text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
            }`}
          >
            <span>X-Ray</span>
            {xrayAlertCount > 0 && (
              <span
                aria-hidden="true"
                className="sm:hidden h-1.5 w-1.5 shrink-0 rounded-full bg-[#e0937a]"
              />
            )}
            <span
              className={`hidden sm:inline rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                xrayAlertCount > 0
                  ? 'bg-[#d8a47f]/[0.14] text-[#d8a47f]'
                  : 'bg-[#6fb896]/[0.12] text-[#6fb896]'
              }`}
            >
              {xrayAlertCount > 0 ? `${xrayAlertCount}\u00a0!` : 'OK'}
            </span>
          </button>

          {/* 3. Dividenden */}
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'dividends'}
            onClick={() => setActiveSubTab('dividends')}
            className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border-b-2 px-0.5 sm:px-0 pb-2 text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] transition cursor-pointer bg-transparent tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
              activeSubTab === 'dividends'
                ? 'border-[#e0937a] font-semibold text-[#f4ede3]'
                : 'border-transparent font-medium text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
            }`}
          >
            <span>Dividenden</span>
            <span className="hidden sm:inline yc-privacy-masked text-[11px] font-medium text-[#6fb896]/90">
              ca.&nbsp;{formatEuroDe(dividendAnnualMergedEuro)}
            </span>
          </button>

          {/* 4. Kauf-Simulator / Mobil: Simulator */}
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'simulator'}
            onClick={() => setActiveSubTab('simulator')}
            className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border-b-2 px-0.5 sm:px-0 pb-2 text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] transition cursor-pointer bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
              activeSubTab === 'simulator'
                ? 'border-[#e0937a] font-semibold text-[#f4ede3]'
                : 'border-transparent font-medium text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
            }`}
          >
            <span className="sm:hidden">Simulator</span>
            <span className="hidden sm:inline">Kauf-Simulator</span>
            <span className="hidden sm:inline rounded-full bg-[#e0937a]/[0.12] px-1.5 py-0.2 text-[10px] font-semibold text-[#e0937a]">
              Test
            </span>
          </button>

          {/* 5. News & Termine / Mobil: News */}
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'news'}
            onClick={() => setActiveSubTab('news')}
            className={`relative inline-flex min-h-[40px] shrink-0 items-center gap-1.5 border-b-2 px-0.5 sm:px-0 pb-2 text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] transition cursor-pointer bg-transparent tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
              activeSubTab === 'news'
                ? 'border-[#e0937a] font-semibold text-[#f4ede3]'
                : 'border-transparent font-medium text-[#efe7dd]/52 hover:text-[#efe7dd]/85'
            }`}
          >
            <span className="sm:hidden">News</span>
            <span className="hidden sm:inline">News &amp; Termine</span>
            <span className="hidden sm:inline text-[11px] text-[#efe7dd]/45">
              {filteredPositions.length}
            </span>
          </button>
        </div>

        {/* Ruhiger 1-Zeilen-Untertitel + InfoTooltip nur für Positionen (einziger Tab ohne Karten-Überschrift) */}
        {activeSubTab === 'positions' && (
          <div className="hidden lg:flex items-center gap-1.5 px-0.5 text-xs text-[#efe7dd]/58">
            <span>{SUB_TAB_DESCRIPTIONS.positions.subtitle}</span>
            <InfoTooltip
              title={SUB_TAB_DESCRIPTIONS.positions.tooltipTitle}
              text={SUB_TAB_DESCRIPTIONS.positions.tooltipText}
            />
          </div>
        )}
      </div>

      {/* Sub-Tab 1: Sortier- & Zeitraumleiste + Mobil 2-Zeilen-Kartenliste · Desktop Tabelle */}
      {activeSubTab === 'positions' && sortedRows.length > 0 && (
        <div className="space-y-2.5">
          {/* Sortierung & Zeitraum über der Positionsliste */}
          <div className="wb-no-print">
            {/* Desktop (>= md): einzeilige ruhige Leiste */}
            <div className="hidden md:flex flex-wrap items-center justify-between gap-3 px-0.5 text-xs">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium text-[#efe7dd]/45">
                  Sortieren:
                </span>
                {(
                  [
                    { id: 'value' as const, label: 'Größe' },
                    { id: 'returnPct' as const, label: 'Rendite %' },
                    { id: 'gainEur' as const, label: 'Gewinn €' },
                  ] as const
                ).map((opt) => {
                  const mappedField: SortField =
                    opt.id === 'gainEur' ? 'pl' : opt.id;
                  const active = sortField === mappedField;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSortClick(mappedField)}
                      className={`min-h-[30px] whitespace-nowrap border-b pb-0.5 font-medium transition cursor-pointer bg-transparent ${
                        active
                          ? 'border-[#e0937a]/85 text-[#f4ede3]'
                          : 'border-transparent text-[#efe7dd]/50 hover:text-[#efe7dd]/85'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                  }
                  aria-label={
                    sortDir === 'desc'
                      ? 'Sortierrichtung: absteigend (umkehren)'
                      : 'Sortierrichtung: aufsteigend (umkehren)'
                  }
                  title={
                    sortDir === 'desc'
                      ? 'Größte/Beste zuerst'
                      : 'Kleinste/Schwächste zuerst'
                  }
                  className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-md text-[#e0937a] hover:bg-white/[0.05] transition cursor-pointer bg-transparent border-0"
                >
                  {sortDir === 'desc' ? '↓' : '↑'}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-[#efe7dd]/45">
                  Zeitraum:
                </span>
                {POSITION_TIMEFRAMES.map((tf) => {
                  const active = positionTimeframe === tf.id;
                  return (
                    <button
                      key={tf.id}
                      type="button"
                      onClick={() => setPositionTimeframe(tf.id)}
                      className={`min-h-[28px] whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition cursor-pointer border-0 ${
                        active
                          ? 'bg-[#e0937a]/[0.16] text-[#f4ede3]'
                          : 'bg-transparent text-[#efe7dd]/48 hover:text-[#efe7dd]/85'
                      }`}
                    >
                      {tf.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobil (< md): zwei gleich breite schlichte Dropdowns nebeneinander (0 Umbruch, 0 Scroll!) */}
            <div className="flex md:hidden items-center gap-2">
              <div className="flex flex-1 min-w-0 items-center gap-1">
                <QuietSelect
                  ariaLabel="Positionen sortieren"
                  sheetTitle="Sortieren nach"
                  value={sortField === 'pl' ? 'gainEur' : sortField === 'title' ? 'value' : sortField}
                  onChange={(val) => {
                    if (val === 'gainEur') setSortField('pl');
                    else if (val === 'returnPct') setSortField('returnPct');
                    else setSortField('value');
                  }}
                  options={[
                    { value: 'value', label: `Größe ${sortDir === 'desc' ? '↓' : '↑'}` },
                    { value: 'returnPct', label: `Rendite % ${sortDir === 'desc' ? '↓' : '↑'}` },
                    { value: 'gainEur', label: `Gewinn € ${sortDir === 'desc' ? '↓' : '↑'}` },
                  ]}
                  className="flex-1 min-w-0"
                  triggerClassName="border-white/[0.10] bg-[#141211] text-xs font-medium min-h-[40px]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                  }
                  aria-label="Sortierrichtung umkehren"
                  className="inline-flex min-h-[40px] min-w-[36px] shrink-0 items-center justify-center rounded-xl border border-white/[0.10] bg-[#141211] text-xs font-semibold text-[#e0937a] cursor-pointer"
                >
                  {sortDir === 'desc' ? '↓' : '↑'}
                </button>
              </div>
              <QuietSelect
                ariaLabel="Zeitraum wählen"
                sheetTitle="Zeitraum für Kennzahl"
                value={positionTimeframe}
                onChange={(val) => setPositionTimeframe(val as PositionTimeframe)}
                options={POSITION_TIMEFRAMES.map((tf) => ({
                  value: tf.id,
                  label: tf.label,
                }))}
                className="flex-1 min-w-0"
                triggerClassName="border-white/[0.10] bg-[#141211] text-xs font-medium min-h-[40px]"
              />
            </div>
          </div>

          <div className={`${SURFACE_LEDGER} overflow-hidden`}>
          {/* Mobile native 2-Zeilen-Kartenliste (< lg) */}
          <div className="lg:hidden divide-y divide-white/[0.06] px-3.5">
            {sortedRows.map((row) => {
              const { position, asset, account, metrics } = row;
              const qtyLabel =
                position.inputMode === 'units' && position.units !== undefined
                  ? `${formatUnitsDe(position.units)} Stk.`
                  : 'Pauschal';
              const pm = periodMetricById.get(position.id);
              const gainEuro = pm?.gainEur ?? null;
              const gainPct = pm?.gainPct ?? null;
              const gainTone =
                gainEuro === null || Math.abs(gainEuro) < 0.01
                  ? 'text-[#efe7dd]/50'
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
                      <span className="yc-privacy-masked block text-[13.5px] font-bold text-[#f4ede3] leading-snug">
                        {formatEuroDe(metrics.marketValueEuro)}
                      </span>
                      <span className={`mt-0.5 block text-[11px] font-medium leading-tight ${gainTone}`}>
                        {gainEuro !== null && gainPct !== null ? (
                          <>
                            <span className="yc-privacy-masked">
                              {formatSignedEuroDe(gainEuro)}
                            </span>{' '}
                            ({formatSignedPctDe(gainPct)})
                          </>
                        ) : (
                          '—'
                        )}
                      </span>
                      {gainEuro === null && pm?.missingHint ? (
                        <span className="mt-0.5 block text-[10px] text-[#efe7dd]/42 leading-tight">
                          {pm.missingHint}
                        </span>
                      ) : positionTimeframe === 'all' &&
                        typeof position.dayChangePct === 'number' &&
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
                  <th className="px-2.5 py-2">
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
                  <th className="px-2 py-2">Depot</th>
                  <th className="px-2 py-2 text-right">
                    <div className="inline-flex min-h-[44px] items-center justify-end gap-1">
                      <span>Einstand</span>
                      <InfoTooltip
                        title="Einstand (Kaufwert)"
                        text="Dein gesamter Kaufwert in Euro samt durchschnittlichem Kaufkurs je Anteil."
                      />
                    </div>
                  </th>
                  <th className="px-2 py-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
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
                  <th className="px-2 py-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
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
                  <th className="wb-no-print px-2.5 py-2 text-right">Aktionen</th>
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
                      <td className="px-2.5 py-3 max-w-[205px]">
                        <button
                          type="button"
                          onClick={() => setDrawerPositionId(position.id)}
                          className="group flex min-h-[44px] w-full items-center gap-2.5 min-w-0 text-left cursor-pointer bg-transparent border-0 p-0"
                        >
                          <AssetLogoBadge
                            asset={buildPositionLogoInput(position, asset)}
                            size="md"
                          />
                          <div className="min-w-0">
                            <span className="block truncate text-xs sm:text-sm font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition">
                              {row.displayTitle}
                            </span>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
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
                      <td className="px-2 py-3 whitespace-nowrap">
                        <span className="inline-flex max-w-[105px] items-center gap-1.5 rounded-full border border-white/10 bg-[#0f0e0e] px-2 py-0.5 text-[10.5px] text-[#efe7dd]/80">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: account?.color ?? '#e0937a',
                            }}
                          />
                          <span className="truncate">{account?.name ?? 'Hauptdepot'}</span>
                        </span>
                      </td>

                      {/* 3. Einstand */}
                      <td className="px-2 py-3 text-right whitespace-nowrap">
                        {metrics.costBasisEuro !== null ? (
                          <div>
                            <span className="yc-privacy-masked block font-medium text-[#efe7dd]">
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
                      <td className="px-2 py-3 text-right">
                        <span className="yc-privacy-masked block font-semibold text-[#efe7dd] whitespace-nowrap">
                          {formatEuroDe(metrics.marketValueEuro)}
                        </span>
                        <span
                          className="block text-[10.5px] leading-tight text-[#efe7dd]/55"
                          title={
                            position.lastQuoteAt && position.priceSource === 'api'
                              ? `Abgerufen: ${formatBerlinTimeLabel(position.lastQuoteAt)} · Kursstand: ${formatBerlinTimeLabel(
                                  position.lastQuoteTradeAt ?? position.lastQuoteAt
                                )}${
                                  position.lastQuoteMic || position.exchangeMic
                                    ? ` · ${position.lastQuoteMic || position.exchangeMic}`
                                    : ''
                                }`
                              : undefined
                          }
                        >
                          <span className="block whitespace-nowrap">
                            {position.inputMode === 'units'
                              ? position.currentPrice && position.currentPrice > 0
                                ? `${formatPriceWithCurrency(
                                    position.currentPrice,
                                    position.priceCurrency
                                  )}${
                                    (position.lastQuoteMic || position.exchangeMic) &&
                                    position.priceSource === 'api'
                                      ? ` (${position.lastQuoteMic || position.exchangeMic})`
                                      : ''
                                  }`
                                : isQuotesLoading &&
                                    position.quoteSource !== 'manual' &&
                                    !position.quoteStatus
                                  ? 'Kurs lädt…'
                                  : '–'
                              : ''}
                          </span>
                          <span className="block whitespace-nowrap">
                            {position.lastQuoteAt && position.priceSource === 'api'
                              ? `Kurs ${formatBerlinTimeLabel(
                                  position.lastQuoteTradeAt ?? position.lastQuoteAt
                                )}`
                              : `Stand ${formatIsoDateDe(position.lastUpdatedAt)}`}
                          </span>
                        </span>
                        {typeof position.dayChangePct === 'number' &&
                        Number.isFinite(position.dayChangePct) ? (
                          <span
                            className={`block whitespace-nowrap text-[10px] font-medium ${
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

                      {/* 5. P/L (aktiver Zeitraum) */}
                      <td className="px-2 py-3 text-right whitespace-nowrap">
                        {(() => {
                          const pm = periodMetricById.get(position.id);
                          if (
                            pm &&
                            pm.gainEur !== null &&
                            pm.gainPct !== null
                          ) {
                            return (
                              <div
                                className={
                                  Math.abs(pm.gainEur) < 0.01
                                    ? 'text-[#efe7dd]/70'
                                    : pm.gainEur > 0
                                      ? STATUS_POSITIVE.text
                                      : STATUS_CAUTION.text
                                }
                              >
                                <span className="yc-privacy-masked block font-semibold">
                                  {formatSignedEuroDe(pm.gainEur)}
                                </span>
                                <span className="block text-[10.5px]">
                                  {formatSignedPctDe(pm.gainPct)}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <div className="text-[#efe7dd]/45">
                              <span className="block font-medium">—</span>
                              {pm?.missingHint && (
                                <span className="block text-[10px] text-[#efe7dd]/38">
                                  {pm.missingHint}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* 6. Aktionen */}
                      <td className="wb-no-print px-2.5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDrawerPositionId(position.id)}
                            aria-label={`Details, X-Ray & News zu ${row.displayTitle} öffnen`}
                            title="Stammdaten, Top-10 & News öffnen"
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-white/[0.12] bg-[#151312] px-2 text-[11.5px] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:bg-[#e0937a]/[0.12] hover:text-[#e0937a] transition cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5 text-[#e0937a]" />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(position)}
                            aria-label={`Position bearbeiten: ${row.displayTitle}`}
                            title="Position bearbeiten"
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-white/10 bg-[#151312] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePosition(row)}
                            aria-label={`Position löschen: ${row.displayTitle}`}
                            title="Position löschen"
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-white/10 bg-[#151312] text-[#efe7dd]/65 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="wb-no-print border-t border-white/[0.06] px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex min-h-[36px] items-center gap-1.5 bg-transparent border-0 p-0 text-xs font-medium text-[#e0937a]/90 hover:text-[#f4ede3] transition cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Position hinzufügen</span>
            </button>
          </div>
          </div>
        </div>
      )}

      {activeSubTab === 'positions' && sortedRows.length === 0 && (
        <div className={`${SURFACE_LEDGER} px-4 py-3.5 text-xs text-[#efe7dd]/60`}>
          Noch keine aktiven Positionen angelegt – nutze oben „Position hinzufügen“,
          eine der Schnellstart-Vorlagen oder teste einen Kauf vorab im Sub-Tab
          „Kauf-Simulator“.
        </div>
      )}

      {/* Unauffälliger Zugang zu vollständig verkauften Positionen (0 Pixel wenn leer!) */}
      {activeSubTab === 'positions' && closedPositionsInView.length > 0 && (
        <div className="wb-no-print pt-1">
          <button
            type="button"
            onClick={() => setShowClosedPositions((prev) => !prev)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-transparent border-0 px-1 text-[11.5px] font-medium text-[#efe7dd]/55 hover:text-[#e0937a] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 transition cursor-pointer"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showClosedPositions ? 'rotate-180' : ''
              }`}
            />
            <span>
              Verkaufte Positionen ({closedPositionsInView.length}){' '}
              {showClosedPositions ? 'ausblenden' : 'einblenden'}
            </span>
          </button>
          {showClosedPositions && (
            <div className={`mt-2 ${SURFACE_LEDGER} divide-y divide-white/[0.06] px-3.5 py-1 text-xs tabular-nums`}>
              {closedPositionsInView.map((pos) => {
                const asset = getCatalogAssetById(pos.catalogId);
                const ticker = asset?.ticker ?? pos.customTicker ?? 'POS';
                const title =
                  asset?.shortName ?? pos.customName ?? asset?.name ?? ticker;
                const ledger = filteredLedger.byPosition.get(pos.id);
                return (
                  <div
                    key={pos.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#e0937a] mr-1.5">
                        {ticker}
                      </span>
                      <span className="text-[#efe7dd]/80">{title}</span>
                      <span className="block text-[10.5px] text-[#efe7dd]/50 yc-privacy-masked">
                        Realisiert:{' '}
                        {ledger
                          ? formatSignedEuroDe(ledger.realizedGainPreTaxEur, 2)
                          : '0 €'}
                        {ledger && ledger.dividends.grossEur > 0
                          ? ` · Dividenden ${formatEuroDe(ledger.dividends.grossEur, 2)}`
                          : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerInitialTab('buchungen');
                        setDrawerPositionId(pos.id);
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#151312] px-2.5 text-[11px] font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[#e0937a]" />
                      <span>Buchungen</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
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
        existingTransactions={portfolioState.transactions ?? []}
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
        positions={filteredPositions}
        accounts={portfolioState.accounts}
        fxUsdToEur={portfolioState.fxUsdToEur}
        onClose={() => setIsMonthlyModalOpen(false)}
        onApplyUpdates={(updatedPositions, recordSnapshot, adoptedBuyInIds) => {
          const updMap = new Map(updatedPositions.map((p) => [p.id, p]));
          const nextPositions = portfolioState.positions.map(
            (p) => updMap.get(p.id) ?? p
          );
          const adoptedSet = new Set(adoptedBuyInIds ?? []);
          const nextTxs =
            adoptedSet.size > 0
              ? (portfolioState.transactions ?? []).map((tx) => {
                  if (!adoptedSet.has(tx.positionId) || !tx.missingCostBasis) {
                    return tx;
                  }
                  const p = updMap.get(tx.positionId);
                  if (!p) return tx;
                  if (p.inputMode === 'lumpSum' && p.lumpSumCostEuro && p.lumpSumCostEuro > 0) {
                    return {
                      ...tx,
                      priceOriginal: p.lumpSumCostEuro,
                      currency: 'EUR' as const,
                      fxRateToEur: 1,
                      grossAmountEur: p.lumpSumCostEuro,
                      missingCostBasis: false,
                    };
                  }
                  if (p.inputMode === 'units' && p.avgBuyPrice && p.avgBuyPrice > 0) {
                    const fx = getFxRateToEur(p.buyCurrency, portfolioState.fxUsdToEur);
                    return {
                      ...tx,
                      priceOriginal: p.avgBuyPrice,
                      currency: p.buyCurrency,
                      fxRateToEur: fx,
                      grossAmountEur:
                        Math.round(tx.quantity * p.avgBuyPrice * fx * 100) / 100,
                      missingCostBasis: false,
                    };
                  }
                  return tx;
                })
              : portfolioState.transactions;
          onChangePortfolio(
            {
              ...portfolioState,
              positions: nextPositions,
              ...(nextTxs ? { transactions: nextTxs } : {}),
            },
            { recordSnapshot }
          );
          showToast({
            message: 'Monats-Update gespeichert.',
            tone: 'positive',
            durationMs: 3500,
          });
        }}
      />

      {/* Ruhiges Anleitung-Modal per Portal (verdunkelt Navbar, Sidebar & Bottom-Bar!) */}
      {isGuideModalOpen &&
        typeof document !== 'undefined' &&
        (createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Anleitung & Cockpit-Tipps"
            data-guide-modal="true"
            className="wb-no-print fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 sm:p-6 backdrop-blur-sm"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setIsGuideModalOpen(false);
            }}
          >
            <div className="w-full max-w-[680px] max-h-[calc(100dvh-2rem)] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-[#e0937a]/20 bg-[#14100f] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[#f4ede3] shadow-[0_24px_60px_rgba(0,0,0,0.75)] space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                    02 · DEPOT · KURZANLEITUNG
                  </p>
                  <h3 className="mt-1 font-serif-elegant text-xl font-semibold text-[#f4ede3]">
                    So funktioniert dein Depot-Cockpit
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Anleitung schließen"
                  onClick={() => setIsGuideModalOpen(false)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#b8aea5] hover:border-[#e0937a]/35 hover:text-[#f4ede3] transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs leading-relaxed">
                <div className="rounded-xl border border-white/[0.07] bg-[#181311] p-3.5 space-y-1.5">
                  <strong className="block text-[#f4ede3]">
                    1. Kurse &amp; Automatik
                  </strong>
                  <p className="text-[#b8aea5]">
                    Katalog ({ALL_CATALOG_ASSETS.length} Titel): Sparcero (ca. 15 Min. verzögert · Cache 1 Std.), gold-api.com (BTC, ETH, Gold, Silber) und frankfurter.dev (FX · 4 Std.) laden automatisch auf <span className="text-[#f4ede3]">Auto</span>. Manuelle Overrides bleiben geschützt.
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#181311] p-3.5 space-y-1.5">
                  <strong className="block text-[#f4ede3]">
                    2. Chart &amp; Kennzahlen
                  </strong>
                  <p className="text-[#b8aea5]">
                    Schalte zwischen <span className="text-[#f4ede3]">Performance</span> (cashflow-bereinigt) und <span className="text-[#f4ede3]">Depotwert</span> (inkl. Einstand-Linie) über 1T–Max. Snapshots entstehen automatisch; IZF p. a. ab 30 Tagen mit Kaufdatum.
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-[#181311] p-3.5 space-y-1.5">
                  <strong className="block text-[#f4ede3]">
                    3. Werkzeuge &amp; Sync
                  </strong>
                  <p className="text-[#b8aea5]">
                    Monats-Update, USD/EUR-Kurs und JSON-Backup liegen gesammelt im <span className="text-[#f4ede3]">⋮-Menü</span>. Bestände bleiben lokal im Browser und speisen alle weiteren Bereiche doppelzählungsfrei.
                  </p>
                </div>
              </div>
            </div>
          </div>,
          document.body
        ) as unknown as React.ReactNode)}

      {/* Ruhiges USD/EUR-Wechselkurs-Modal per Portal */}
      {isEditingFx &&
        typeof document !== 'undefined' &&
        (createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="USD/EUR-Wechselkurs einstellen"
            data-fx-modal="true"
            className="wb-no-print fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-4 sm:p-6 backdrop-blur-sm"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setIsEditingFx(false);
            }}
          >
            <div className="w-full max-w-[400px] max-h-[calc(100dvh-2rem)] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-[#e0937a]/20 bg-[#14100f] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[#f4ede3] shadow-[0_24px_60px_rgba(0,0,0,0.75)] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                    WECHSELKURS
                  </p>
                  <h3 className="mt-1 font-serif-elegant text-lg font-semibold text-[#f4ede3]">
                    USD / EUR Referenzkurs
                  </h3>
                  <p className="mt-1 text-xs text-[#b8aea5] tabular-nums">
                    Aktuell: 1 USD = {fxFormatted}&nbsp;€ ({fxSourceLabel})
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Wechselkurs-Dialog schließen"
                  onClick={() => setIsEditingFx(false)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#b8aea5] hover:border-[#e0937a]/35 hover:text-[#f4ede3] transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isFxLoading}
                onClick={() => {
                  setIsEditingFx(false);
                  void handleRefreshFx(false);
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/[0.10] px-3 text-xs font-semibold text-[#f4ede3] hover:bg-[#e0937a]/[0.18] disabled:opacity-55 transition cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#e0937a] ${
                    isFxLoading ? 'animate-spin' : ''
                  }`}
                />
                <span>Automatisch von frankfurter.dev übernehmen</span>
              </button>

              <form
                onSubmit={handleSaveManualFx}
                className="border-t border-white/[0.08] pt-3.5 space-y-2.5"
              >
                <label className="block text-xs text-[#b8aea5]">
                  Oder eigenen Kurs festlegen (1 USD in EUR):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={fxDraftStr}
                    onChange={(e) => setFxDraftStr(e.target.value)}
                    aria-label="Manueller USD zu EUR Kurs"
                    className="h-10 flex-1 rounded-lg border border-white/15 bg-[#0e0c0b] px-3 text-xs tabular-nums text-[#f4ede3] outline-none focus:border-[#e0937a]"
                  />
                  <span className="text-xs text-[#b8aea5]">€</span>
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
                  >
                    Speichern
                  </button>
                </div>
                {portfolioState.fxSource === 'manual' && (
                  <button
                    type="button"
                    onClick={handleResetFxToAuto}
                    className="text-xs font-medium text-[#6fb896] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Zurück auf Auto (frankfurter.dev)
                  </button>
                )}
              </form>
            </div>
          </div>,
          document.body
        ) as unknown as React.ReactNode)}

      <AssetDetailDrawer
        isOpen={drawerRow !== null}
        position={drawerRow}
        asset={drawerRow ? getCatalogAssetById(drawerRow.catalogId) : undefined}
        account={drawerRow ? accountMap.get(drawerRow.accountId) : undefined}
        fxUsdToEur={portfolioState.fxUsdToEur}
        portfolioState={portfolioState}
        initialTab={drawerInitialTab}
        onUpdatePositionNote={handleUpdatePositionNote}
        onApplyLedgerChange={handleApplyLedgerChange}
        onClose={() => {
          setDrawerPositionId(null);
          setDrawerInitialTab('stammdaten');
        }}
        onEditPosition={(pos) => openEditModal(pos)}
        onDeletePosition={(pos) => {
          const matched = enrichedRows.find((r) => r.position.id === pos.id);
          if (matched) {
            handleDeletePosition(matched);
          } else {
            const asset = getCatalogAssetById(pos.catalogId);
            handleDeletePosition({
              position: pos,
              asset,
              account: accountMap.get(pos.accountId),
              metrics: calcPositionMetrics(
                pos,
                asset,
                portfolioState.fxUsdToEur,
                portfolioState.transactions
              ),
              displayTitle:
                asset?.shortName ?? pos.customName ?? asset?.name ?? 'Position',
              displayTicker: asset?.ticker ?? pos.customTicker ?? 'POS',
            });
          }
        }}
      />
    </div>
  );
};
