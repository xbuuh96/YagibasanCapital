import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  PortfolioAutoSnapshot,
  PortfolioPosition,
  PortfolioTradeEvent,
  PortfolioTransaction,
} from '../types';
import {
  computeLedgerTtwrorSeries,
  deriveTradeEventsFromTransactions,
} from '../portfolioLedger';
import { getBerlinDateIso } from '../portfolioStorage';
import {
  formatEuroDe,
  formatIsoDateDe,
  formatSignedEuroDe,
  formatSignedPctDe,
  formatUnitsDe,
} from './portfolioFormatters';

export type HistoryRangeId = '1T' | '1W' | '1M' | 'YTD' | '1J' | 'Max';
export type HistoryModeId = 'performance' | 'value';

export const HISTORY_RANGES: readonly HistoryRangeId[] = [
  '1T',
  '1W',
  '1M',
  'YTD',
  '1J',
  'Max',
];

export const HISTORY_RANGE_LABELS: Record<HistoryRangeId, string> = {
  '1T': '1 Tag',
  '1W': '1 Woche',
  '1M': '1 Monat',
  YTD: 'YTD',
  '1J': '1 Jahr',
  Max: 'Gesamt',
};

export interface AdjustedHistoryPoint {
  key: string;
  ts: string;
  date: string;
  label: string;
  totalValueEuro: number;
  totalCostBasisEuro: number;
  stepCashflowEuro: number;
  cumReturnPct: number;
  cumGainEuro: number;
  trades: PortfolioTradeEvent[];
}

export interface AdjustedHistorySeries {
  points: AdjustedHistoryPoint[];
  periodPct: number;
  periodEur: number;
  mood: 'positive' | 'negative' | 'neutral';
}

interface PlottedPoint extends AdjustedHistoryPoint {
  x: number;
  yMain: number;
  yCost: number;
}

function formatShortDateDe(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  return `${m[3]}.${m[2]}.`;
}

export function formatPointLabel(snap: Pick<PortfolioAutoSnapshot, 'ts' | 'date'>, intraday: boolean): string {
  if (intraday) {
    try {
      const dt = new Date(snap.ts);
      if (!Number.isNaN(dt.getTime())) {
        const hhmm = new Intl.DateTimeFormat('de-DE', {
          timeZone: 'Europe/Berlin',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }).format(dt);
        return `${hhmm} Uhr`;
      }
    } catch {
      // ignore
    }
  }
  return formatIsoDateDe(snap.date);
}

function formatAxisEuroCompact(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 1,
    }).format(v / 1_000_000)} Mio. €`;
  }
  if (abs >= 10_000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 1,
    }).format(v / 1000)}k €`;
  }
  return formatEuroDe(v);
}

function formatWhisperPct(v: number): string {
  return formatSignedPctDe(v, Math.abs(v) >= 10 ? 1 : 2);
}

function formatQtyDe(v: number): string {
  return formatUnitsDe(Math.abs(v));
}

export function getCutoffIso(range: HistoryRangeId, todayIso: string): string | null {
  if (range === 'Max') return null;
  if (range === '1T') return todayIso;
  const parts = todayIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (range === 'YTD') {
    return `${parts[0]}-01-01`;
  }
  if (range === '1W') dt.setUTCDate(dt.getUTCDate() - 7);
  else if (range === '1M') dt.setUTCDate(dt.getUTCDate() - 30);
  else if (range === '1J') dt.setUTCDate(dt.getUTCDate() - 365);
  return dt.toISOString().slice(0, 10);
}

/**
 * Monotone kubische Interpolation (Fritsch–Carlson) — geschwungen & edel,
 * garantiert OHNE Überschwinger über echte Hoch-/Tiefpunkte hinaus!
 */
function buildSmoothPath(pts: readonly { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const dxi = Math.max(0.0001, pts[i + 1].x - pts[i].x);
    const dyi = pts[i + 1].y - pts[i].y;
    dx.push(dxi);
    dy.push(dyi);
    m.push(dyi / dxi);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (m[i - 1] + m[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    if (Math.abs(m[i]) < 1e-9) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const sq = a * a + b * b;
      if (sq > 9) {
        const t = 3 / Math.sqrt(sq);
        tangents[i] = t * a * m[i];
        tangents[i + 1] = t * b * m[i];
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const c1x = pts[i].x + dx[i] / 3;
    const c1y = pts[i].y + (tangents[i] * dx[i]) / 3;
    const c2x = pts[i + 1].x - dx[i] / 3;
    const c2y = pts[i + 1].y - (tangents[i + 1] * dx[i]) / 3;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  return d;
}

export function mergeAllTrades(
  tradeEvents: readonly PortfolioTradeEvent[],
  positions: readonly PortfolioPosition[]
): PortfolioTradeEvent[] {
  const explicitKeys = new Set(
    tradeEvents.map((ev) => `${ev.type}|${ev.assetId}|${ev.date}`)
  );
  const merged: PortfolioTradeEvent[] = [...tradeEvents];
  for (const pos of positions) {
    if (!pos.firstBuyDate) continue;
    const key = `buy|${pos.id}|${pos.firstBuyDate}`;
    if (explicitKeys.has(key)) continue;
    const qty =
      pos.inputMode === 'units' && typeof pos.units === 'number' && pos.units > 0
        ? pos.units
        : 1;
    merged.push({
      id: `implicit-buy-${pos.id}`,
      type: 'buy',
      date: pos.firstBuyDate,
      assetId: pos.id,
      symbol: pos.customTicker ?? pos.spotSymbol ?? pos.isin ?? 'POS',
      name: pos.customName ?? pos.customTicker ?? 'Position',
      quantityDelta: qty,
      priceEur: pos.avgBuyPrice,
    });
  }
  merged.sort((a, b) => (a.ts ?? a.date).localeCompare(b.ts ?? b.date));
  return merged;
}

export function buildAdjustedSeriesFromLedger(params: {
  snapshots: readonly PortfolioAutoSnapshot[];
  transactions: readonly PortfolioTransaction[];
  positions: readonly PortfolioPosition[];
  accountId: string;
  range: HistoryRangeId;
  todayIso: string;
  liveValueEuro: number;
  liveCostBasisEuro: number;
}): AdjustedHistorySeries {
  const {
    snapshots,
    transactions,
    positions,
    accountId,
    range,
    todayIso,
    liveValueEuro,
    liveCostBasisEuro,
  } = params;

  const cutoffDateIso = getCutoffIso(range, todayIso);
  const res = computeLedgerTtwrorSeries({
    snapshots,
    transactions,
    positions,
    accountId,
    cutoffDateIso,
    todayIso,
    liveValueEuro,
    liveCostBasisEuro,
    intradayOnly: range === '1T',
  });

  const allTrades = deriveTradeEventsFromTransactions(
    transactions,
    accountId === 'all'
      ? positions
      : positions.filter((p) => p.accountId === accountId)
  );
  const usedTradeIds = new Set<string>();

  const points: AdjustedHistoryPoint[] = res.points.map((pt, idx) => {
    const prevPt = idx > 0 ? res.points[idx - 1] : null;
    const trades = allTrades.filter((ev) => {
      if (usedTradeIds.has(ev.id)) return false;
      if (!prevPt) {
        if (ev.date !== pt.date) return false;
        if (ev.ts && range === '1T' && ev.ts > pt.ts) return false;
        if (res.points.length > 1 && ev.ts && ev.ts > pt.ts) return false;
        return true;
      }
      if (ev.ts) return ev.ts > prevPt.ts && ev.ts <= pt.ts;
      return ev.date > prevPt.date && ev.date <= pt.date;
    });
    for (const ev of trades) usedTradeIds.add(ev.id);

    return {
      key: pt.key,
      ts: pt.ts,
      date: pt.date,
      label: formatPointLabel({ ts: pt.ts, date: pt.date }, range === '1T'),
      totalValueEuro: pt.totalValueEuro,
      totalCostBasisEuro: pt.totalCostBasisEuro,
      stepCashflowEuro: pt.stepCashflowEuro,
      cumReturnPct: pt.cumReturnPct,
      cumGainEuro: pt.cumGainEuro,
      trades,
    };
  });

  const lastPt = points[points.length - 1];
  const periodPct = lastPt ? lastPt.cumReturnPct : 0;
  const periodEur = lastPt ? lastPt.cumGainEuro : 0;
  const mood: 'positive' | 'negative' | 'neutral' =
    periodPct > 0.005 || periodEur > 0.05
      ? 'positive'
      : periodPct < -0.005 || periodEur < -0.05
        ? 'negative'
        : 'neutral';

  return { points, periodPct, periodEur, mood };
}

/**
 * Cashflow-bereinigte Rendite-Reihe (Fallback für Alt-Aufrufer ohne Ledger).
 *   denom = MW_{t-1} + max(CF_t, 0)
 *   r_t   = denom > 0 ? (MW_t - MW_{t-1} - CF_t) / denom : 0
 *   index_t = index_{t-1} * (1 + r_t)
 */
export function computeCashflowAdjustedSeries(
  rawSnapshots: readonly PortfolioAutoSnapshot[],
  allTrades: readonly PortfolioTradeEvent[],
  range: HistoryRangeId,
  todayIso: string,
  liveValueEuro: number,
  liveCostBasisEuro: number
): AdjustedHistorySeries {
  const sorted = [...rawSnapshots]
    .filter(
      (s) =>
        typeof s.totalValueEuro === 'number' &&
        Number.isFinite(s.totalValueEuro) &&
        s.totalValueEuro >= 0
    )
    .sort((a, b) => a.ts.localeCompare(b.ts));

  const cutoff = getCutoffIso(range, todayIso);
  let filtered: PortfolioAutoSnapshot[];

  if (range === '1T') {
    const todayPoints = sorted.filter((s) => s.date === todayIso);
    if (todayPoints.length >= 2) {
      filtered = todayPoints;
    } else if (todayPoints.length === 1) {
      filtered = todayPoints;
    } else {
      filtered = [];
    }
  } else if (cutoff) {
    filtered = sorted.filter((s) => s.date >= cutoff);
    if (filtered.length === 0 && sorted.length > 0) {
      filtered = [sorted[sorted.length - 1]];
    }
  } else {
    filtered = sorted;
  }

  // Fallback auf aktuellen Stand, wenn noch kein Snapshot vorliegt
  if (filtered.length === 0 && liveValueEuro > 0) {
    filtered = [
      {
        ts: new Date().toISOString(),
        date: todayIso,
        totalValueEuro: Math.round(liveValueEuro * 100) / 100,
        totalCostBasisEuro: Math.round(liveCostBasisEuro * 100) / 100,
      },
    ];
  }

  if (filtered.length === 0) {
    return { points: [], periodPct: 0, periodEur: 0, mood: 'neutral' };
  }

  // 1. Punkt bildet die Start-Basis (0 € / 0,0 % — Alt-Positionen niemals als Periodengewinn!)
  const first = filtered[0];
  const usedTradeIds = new Set<string>();
  const tradesAtFirst = allTrades.filter((ev) => {
    if (ev.date !== first.date) return false;
    if (ev.ts && range === '1T' && ev.ts > first.ts) return false;
    if (filtered.length > 1 && ev.ts && ev.ts > first.ts) return false;
    return true;
  });
  for (const ev of tradesAtFirst) usedTradeIds.add(ev.id);

  let index = 1;
  let cumGainEuro = 0;

  const points: AdjustedHistoryPoint[] = [
    {
      key: `${first.ts}-0`,
      ts: first.ts,
      date: first.date,
      label: formatPointLabel(first, range === '1T'),
      totalValueEuro: first.totalValueEuro,
      totalCostBasisEuro: first.totalCostBasisEuro,
      stepCashflowEuro: 0,
      cumReturnPct: 0,
      cumGainEuro: 0,
      trades: tradesAtFirst,
    },
  ];

  for (let i = 1; i < filtered.length; i += 1) {
    const prev = filtered[i - 1];
    const snap = filtered[i];

    const stepTrades = allTrades.filter((ev) => {
      if (usedTradeIds.has(ev.id)) return false;
      if (ev.ts) {
        return ev.ts > prev.ts && ev.ts <= snap.ts;
      }
      return ev.date > prev.date && ev.date <= snap.date;
    });
    for (const ev of stepTrades) usedTradeIds.add(ev.id);

    const pricedTrades = stepTrades.filter(
      (ev) =>
        typeof ev.priceEur === 'number' &&
        Number.isFinite(ev.priceEur) &&
        ev.priceEur > 0
    );
    const deltaCost = snap.totalCostBasisEuro - prev.totalCostBasisEuro;
    let stepCashflowEuro = deltaCost;
    if (pricedTrades.length > 0 && pricedTrades.length === stepTrades.length) {
      stepCashflowEuro = pricedTrades.reduce((sum, ev) => {
        const amount = (ev.priceEur ?? 0) * ev.quantityDelta;
        return sum + (ev.type === 'buy' ? amount : -amount);
      }, 0);
    }

    const deltaMarket = snap.totalValueEuro - prev.totalValueEuro;
    const rawStepPnl = deltaMarket - stepCashflowEuro;
    const isPureCashflowNoise =
      stepTrades.length > 0 &&
      Math.abs(rawStepPnl) <=
        Math.max(0.5, Math.abs(stepCashflowEuro) * 0.0002);
    const stepPnl = isPureCashflowNoise ? 0 : rawStepPnl;

    const denom = prev.totalValueEuro + Math.max(stepCashflowEuro, 0);
    const r = denom > 0 ? stepPnl / denom : 0;

    const safeR = Number.isFinite(r) && r > -0.99 && r < 10 ? r : 0;
    index *= 1 + safeR;
    cumGainEuro += stepPnl;

    points.push({
      key: `${snap.ts}-${i}`,
      ts: snap.ts,
      date: snap.date,
      label: formatPointLabel(snap, range === '1T'),
      totalValueEuro: snap.totalValueEuro,
      totalCostBasisEuro: snap.totalCostBasisEuro,
      stepCashflowEuro: Math.round(stepCashflowEuro * 100) / 100,
      cumReturnPct: Math.round((index - 1) * 10000) / 100,
      cumGainEuro: Math.round(cumGainEuro * 100) / 100,
      trades: stepTrades,
    });
  }

  const lastPt = points[points.length - 1];
  const periodPct = lastPt.cumReturnPct;
  const periodEur = lastPt.cumGainEuro;
  const mood: 'positive' | 'negative' | 'neutral' =
    periodPct > 0.005 || periodEur > 0.05
      ? 'positive'
      : periodPct < -0.005 || periodEur < -0.05
        ? 'negative'
        : 'neutral';

  return { points, periodPct, periodEur, mood };
}

export interface PortfolioHistoryChartProps {
  snapshots: readonly PortfolioAutoSnapshot[];
  tradeEvents: readonly PortfolioTradeEvent[];
  positions: readonly PortfolioPosition[];
  currentValueEuro: number;
  currentCostBasisEuro: number;
  range: HistoryRangeId;
  mode: HistoryModeId;
  /** Optional: vorab berechnete Reihe, damit Hero-Header & Chart 100 % synchron sind. */
  series?: AdjustedHistorySeries;
  /** Optional: meldet den beim Hover/Touch fokussierten Punkt live an den Hero-Kopf. */
  onScrubPoint?: (point: AdjustedHistoryPoint | null) => void;
}

export const PortfolioHistoryChart: React.FC<PortfolioHistoryChartProps> = ({
  snapshots,
  tradeEvents,
  positions,
  currentValueEuro,
  currentCostBasisEuro,
  range,
  mode,
  series,
  onScrubPoint,
}) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [tradesExpanded, setTradesExpanded] = useState<boolean>(false);
  const [measuredWidth, setMeasuredWidth] = useState<number>(640);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const lastScrubIdxRef = useRef<number | null>(null);

  useEffect(() => {
    setTradesExpanded(false);
    setActiveIdx(null);
    lastScrubIdxRef.current = null;
    onScrubPoint?.(null);
  }, [range, mode, onScrubPoint]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = (w: number) => {
      if (Number.isFinite(w) && w >= 180) {
        setMeasuredWidth(Math.round(w));
      }
    };
    update(el.getBoundingClientRect().width);
    if (typeof ResizeObserver !== 'function') {
      const onResize = () => update(el.getBoundingClientRect().width);
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (typeof w === 'number') update(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const todayIso = getBerlinDateIso();

  const fallbackAdjusted = useMemo(() => {
    if (series) return series;
    const allTrades = mergeAllTrades(tradeEvents, positions);
    return computeCashflowAdjustedSeries(
      snapshots,
      allTrades,
      range,
      todayIso,
      currentValueEuro,
      currentCostBasisEuro
    );
  }, [series, snapshots, tradeEvents, positions, range, todayIso, currentValueEuro, currentCostBasisEuro]);

  const adjusted = series ?? fallbackAdjusted;

  // Rand-zu-Rand-SVG: KEIN Raster, KEINE Y-Achsenspalte!
  const isCompactWidth = measuredWidth < 520;
  const W = Math.max(280, measuredWidth);
  const H = isCompactWidth ? 232 : 276;
  const PAD_X = isCompactWidth ? 10 : 12;
  const PAD_T = 28;
  const PAD_B = 34;
  const PLOT_W = Math.max(80, W - PAD_X * 2);
  const PLOT_H = Math.max(80, H - PAD_T - PAD_B);

  const {
    plottedPoints,
    zeroY,
    hasMovement,
    peakInfo,
    troughInfo,
    lastCostY,
  } = useMemo(() => {
    const pts = adjusted.points;
    if (pts.length === 0) {
      return {
        plottedPoints: [] as PlottedPoint[],
        zeroY: null as number | null,
        hasMovement: false,
        peakInfo: null as { x: number; y: number; label: string; anchor: 'start' | 'middle' | 'end' } | null,
        troughInfo: null as { x: number; y: number; label: string; anchor: 'start' | 'middle' | 'end' } | null,
        lastCostY: null as number | null,
      };
    }

    let lo: number;
    let hi: number;
    let moving = false;

    if (mode === 'performance') {
      const vals = pts.map((p) => p.cumReturnPct);
      const rawMin = Math.min(...vals);
      const rawMax = Math.max(...vals);
      moving = pts.length >= 2 && rawMax - rawMin > 0.01;
      const baseMin = Math.min(0, rawMin);
      const baseMax = Math.max(0, rawMax);
      const span = baseMax - baseMin;
      if (!moving || span < 0.05) {
        lo = -1;
        hi = 1;
      } else {
        const pad = span * 0.22;
        lo = baseMin - pad;
        hi = baseMax + pad;
      }
    } else {
      const mainVals = pts.map((p) => p.totalValueEuro);
      const rawMainMin = Math.min(...mainVals);
      const rawMainMax = Math.max(...mainVals);
      moving = pts.length >= 2 && rawMainMax - rawMainMin > 0.5;
      const allVals: number[] = [...mainVals];
      for (const p of pts) {
        if (p.totalCostBasisEuro > 0) allVals.push(p.totalCostBasisEuro);
      }
      const rawMin = Math.min(...allVals);
      const rawMax = Math.max(...allVals);
      const span = rawMax - rawMin;
      if (span < 1) {
        const base = Math.max(rawMax, 100);
        const pad = Math.max(base * 0.05, 10);
        lo = Math.max(0, base - pad);
        hi = base + pad;
      } else {
        const pad = span * 0.18;
        lo = Math.max(0, rawMin - pad);
        hi = rawMax + pad;
      }
    }

    const denom = Math.max(0.0001, hi - lo);
    const toY = (v: number) => PAD_T + PLOT_H - ((v - lo) / denom) * PLOT_H;

    const plotted: PlottedPoint[] = pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? W - PAD_X - Math.min(20, PLOT_W * 0.08)
          : PAD_X + (idx / (pts.length - 1)) * PLOT_W;
      const mainVal = mode === 'performance' ? p.cumReturnPct : p.totalValueEuro;
      return {
        ...p,
        x,
        yMain: toY(mainVal),
        yCost:
          p.totalCostBasisEuro > 0
            ? toY(p.totalCostBasisEuro)
            : toY(p.totalValueEuro),
      };
    });

    const clampLabel = (pt: PlottedPoint) => {
      if (pt.x < 56) return { x: 14, anchor: 'start' as const };
      if (pt.x > W - 56) return { x: W - 14, anchor: 'end' as const };
      return { x: pt.x, anchor: 'middle' as const };
    };

    let peak: { x: number; y: number; label: string; anchor: 'start' | 'middle' | 'end' } | null = null;
    let trough: { x: number; y: number; label: string; anchor: 'start' | 'middle' | 'end' } | null = null;

    if (moving) {
      let maxPt = plotted[0];
      let minPt = plotted[0];
      for (const p of plotted) {
        const v = mode === 'performance' ? p.cumReturnPct : p.totalValueEuro;
        const maxV = mode === 'performance' ? maxPt.cumReturnPct : maxPt.totalValueEuro;
        const minV = mode === 'performance' ? minPt.cumReturnPct : minPt.totalValueEuro;
        if (v > maxV) maxPt = p;
        if (v < minV) minPt = p;
      }
      const maxPos = clampLabel(maxPt);
      const minPos = clampLabel(minPt);
      peak = {
        x: maxPos.x,
        y: Math.max(14, maxPt.yMain - 10),
        label:
          mode === 'performance'
            ? formatWhisperPct(maxPt.cumReturnPct)
            : formatAxisEuroCompact(maxPt.totalValueEuro),
        anchor: maxPos.anchor,
      };
      trough = {
        x: minPos.x,
        y: Math.min(H - 18, minPt.yMain + 18),
        label:
          mode === 'performance'
            ? formatWhisperPct(minPt.cumReturnPct)
            : formatAxisEuroCompact(minPt.totalValueEuro),
        anchor: minPos.anchor,
      };
    }

    const zY = mode === 'performance' && lo <= 0 && hi >= 0 ? toY(0) : null;
    const costPts = plotted.filter((p) => p.totalCostBasisEuro > 0);
    const lCostY = costPts.length >= 2 ? costPts[costPts.length - 1].yCost : null;

    return {
      plottedPoints: plotted,
      zeroY: zY,
      hasMovement: moving,
      peakInfo: peak,
      troughInfo: trough,
      lastCostY: lCostY,
    };
  }, [adjusted.points, mode, W, H, PAD_X, PAD_T, PLOT_W, PLOT_H]);

  const strokeColor = '#e0937a';

  const linePath = useMemo(
    () => buildSmoothPath(plottedPoints.map((p) => ({ x: p.x, y: p.yMain }))),
    [plottedPoints]
  );

  const costPath = useMemo(() => {
    const costPts = plottedPoints.filter((p) => p.totalCostBasisEuro > 0);
    if (costPts.length < 2) return '';
    return costPts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yCost.toFixed(1)}`)
      .join(' ');
  }, [plottedPoints]);

  const areaPath = useMemo(() => {
    if (plottedPoints.length < 2 || !linePath) return '';
    const last = plottedPoints[plottedPoints.length - 1];
    const first = plottedPoints[0];
    const base = H - PAD_B;
    return `${linePath} L ${last.x.toFixed(1)} ${base.toFixed(1)} L ${first.x.toFixed(1)} ${base.toFixed(1)} Z`;
  }, [plottedPoints, linePath, H, PAD_B]);

  const gradId = `yc-seamless-area-${mode}-copper`;
  const lastPoint = plottedPoints.length > 0 ? plottedPoints[plottedPoints.length - 1] : null;
  const scrubPoint =
    activeIdx !== null && activeIdx >= 0 && activeIdx < plottedPoints.length
      ? plottedPoints[activeIdx]
      : null;

  const setScrubIndex = (nextIdx: number | null) => {
    if (lastScrubIdxRef.current === nextIdx) return;
    lastScrubIdxRef.current = nextIdx;
    setActiveIdx(nextIdx);
    if (nextIdx === null || !plottedPoints[nextIdx]) {
      onScrubPoint?.(null);
    } else {
      onScrubPoint?.(plottedPoints[nextIdx]);
    }
  };

  const handleClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || plottedPoints.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = clientX - rect.left;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < plottedPoints.length; i += 1) {
      const d = Math.abs(plottedPoints[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    setScrubIndex(best);
  };

  const uniqueDates = new Set(plottedPoints.map((p) => p.date));
  const showEdgeDates = uniqueDates.size >= 2 && plottedPoints.length >= 2;
  const startDateLabel = showEdgeDates ? plottedPoints[0].label : '';
  const endDateLabel = showEdgeDates ? plottedPoints[plottedPoints.length - 1].label : '';

  // Trades für die rahmenlose Einzeilen-Infoleiste unter dem Chart
  const infoPoint = scrubPoint ?? lastPoint;
  const infoTrades = useMemo(() => {
    if (!infoPoint) return [];
    if (scrubPoint) return infoPoint.trades;
    if (infoPoint.trades.length > 0) return infoPoint.trades;
    // Sonst letzter vorhandener Trade im gewählten Zeitraum (ruhig im Ruhezustand)
    for (let i = plottedPoints.length - 1; i >= 0; i -= 1) {
      if (plottedPoints[i].trades.length > 0) return plottedPoints[i].trades;
    }
    return [];
  }, [infoPoint, scrubPoint, plottedPoints]);

  const infoTradeDate = infoTrades[0]?.date ? formatShortDateDe(infoTrades[0].date) : '';
  const visibleInfoTrades = tradesExpanded ? infoTrades : infoTrades.slice(0, 1);
  const hiddenInfoTradesCount = Math.max(0, infoTrades.length - visibleInfoTrades.length);
  const isDayOneState = plottedPoints.length < 2;

  return (
    <div className="flex flex-col">
      {/* Vollbreiter, rahmenloser Rand-zu-Rand-Chart direkt auf der Hero-Fläche */}
      <div
        ref={containerRef}
        data-chart-mood={adjusted.mood}
        data-chart-mode={mode}
        className="relative -mx-4 sm:-mx-6 overflow-hidden select-none"
      >
        <svg
          ref={svgRef}
          width={W}
          height={H}
          className="block w-full touch-pan-y select-none cursor-crosshair"
          style={{ height: `${H}px` }}
          role="img"
          aria-label={`Cashflow-bereinigter Depotverlauf (${range}, ${mode === 'performance' ? 'Performance in Prozent' : 'Depotwert in Euro'})`}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse' || e.buttons > 0 || e.pointerType === 'touch') {
              handleClientX(e.clientX);
            }
          }}
          onPointerDown={(e) => handleClientX(e.clientX)}
          onPointerUp={(e) => {
            if (e.pointerType !== 'mouse') setScrubIndex(null);
          }}
          onPointerCancel={() => setScrubIndex(null)}
          onPointerLeave={() => setScrubIndex(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e0937a" stopOpacity="0.18" />
              <stop offset="50%" stopColor="#c97a60" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#0e0c0b" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Einzige hauchdünne Referenzlinie: 0,0 % (Performance) */}
          {mode === 'performance' && zeroY !== null && (
            <g>
              <line
                x1={0}
                y1={zeroY}
                x2={W}
                y2={zeroY}
                stroke="rgba(239,231,221,0.18)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <text
                x={W - 14}
                y={zeroY - 6}
                textAnchor="end"
                fill="rgba(239,231,221,0.36)"
                fontSize="10.5"
                fontFamily="Inter, system-ui, sans-serif"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                0 %
              </text>
            </g>
          )}

          {/* Einstand-Linie (Depotwert-Modus) — Label mit sicherem Innenabstand & ohne Kollision */}
          {mode === 'value' && costPath && (
            <g>
              <path
                d={costPath}
                fill="none"
                stroke="rgba(239,231,221,0.28)"
                strokeWidth="1.25"
                strokeDasharray="3 4"
              />
              {lastCostY !== null && (() => {
                const nearMain = lastPoint !== null && Math.abs(lastCostY - lastPoint.yMain) < 22;
                const preferBelow =
                  lastPoint !== null
                    ? lastCostY >= lastPoint.yMain
                    : lastCostY < H / 2;
                let labelY = nearMain
                  ? preferBelow
                    ? lastCostY + 15
                    : lastCostY - 8
                  : lastCostY - 6;
                // Kollision mit Hoch-/Tief-Flüsterlabel rechts vermeiden
                if (
                  peakInfo &&
                  peakInfo.anchor === 'end' &&
                  Math.abs(labelY - peakInfo.y) < 14
                ) {
                  labelY = lastCostY + 15;
                }
                if (
                  troughInfo &&
                  troughInfo.anchor === 'end' &&
                  Math.abs(labelY - troughInfo.y) < 14
                ) {
                  labelY = lastCostY - 8;
                }
                labelY = Math.max(16, Math.min(H - 24, labelY));
                const labelX = Math.max(64, W - 20);
                return (
                  <text
                    data-einstand-label="true"
                    x={labelX}
                    y={labelY}
                    textAnchor="end"
                    fill="rgba(239,231,221,0.52)"
                    fontSize="10.5"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    Einstand
                  </text>
                );
              })()}
            </g>
          )}

          {/* Ruhiger Tag-1-Zustand: volle horizontale Linie ohne leere Gitterbox */}
          {isDayOneState && lastPoint && mode === 'value' && (
            <line
              x1={0}
              y1={lastPoint.yMain}
              x2={lastPoint.x}
              y2={lastPoint.yMain}
              stroke="rgba(224,147,122,0.38)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}

          {/* Tag-1 Performance-Linie bis zum Startpunkt */}
          {isDayOneState && lastPoint && mode === 'performance' && (
            <line
              x1={0}
              y1={lastPoint.yMain}
              x2={lastPoint.x}
              y2={lastPoint.yMain}
              stroke="rgba(224,147,122,0.45)"
              strokeWidth="1.6"
            />
          )}

          {/* Sanfter Flächenverlauf unter der Kurve */}
          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

          {/* Hauptkurve (monotone Glättung, 1.9px, ohne Raster/Kasten) */}
          {plottedPoints.length >= 2 && (
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="1.95"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Extremwert-Flüsterzahlen (nur Hoch & Tief bei echter Bewegung) */}
          {hasMovement && peakInfo && (
            <text
              x={peakInfo.x}
              y={peakInfo.y}
              textAnchor={peakInfo.anchor}
              fill="rgba(239,231,221,0.48)"
              fontSize="10.5"
              fontWeight="500"
              fontFamily="Inter, system-ui, sans-serif"
              className={mode === 'value' ? 'yc-privacy-masked' : ''}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {peakInfo.label}
            </text>
          )}
          {hasMovement && troughInfo && (
            <text
              x={troughInfo.x}
              y={troughInfo.y}
              textAnchor={troughInfo.anchor}
              fill="rgba(239,231,221,0.46)"
              fontSize="10.5"
              fontWeight="500"
              fontFamily="Inter, system-ui, sans-serif"
              className={mode === 'value' ? 'yc-privacy-masked' : ''}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {troughInfo.label}
            </text>
          )}

          {/* Kauf- & Verkauf-Pünktchen: fein & ruhig (3.5px + zarter dunkler Halo) */}
          {plottedPoints.map((pt) => {
            if (pt.trades.length === 0) return null;
            const hasBuy = pt.trades.some((t) => t.type === 'buy');
            const hasSell = pt.trades.some((t) => t.type === 'sell');
            const both = hasBuy && hasSell;
            return (
              <g key={`tr-${pt.key}`}>
                {hasBuy && (
                  <circle
                    data-trade-marker="buy"
                    cx={pt.x}
                    cy={both ? pt.yMain - 6 : pt.yMain}
                    r="3.5"
                    fill="#6fb896"
                    stroke="#0e0c0b"
                    strokeWidth="1.5"
                  />
                )}
                {hasSell && (
                  <circle
                    data-trade-marker="sell"
                    cx={pt.x}
                    cy={both ? pt.yMain + 6 : pt.yMain}
                    r="3.5"
                    fill="#d97777"
                    stroke="#0e0c0b"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}

          {/* Scrub-Hairline (nur beim Hover/Touch-Drag) */}
          {scrubPoint && (
            <g>
              <line
                x1={scrubPoint.x}
                y1={10}
                x2={scrubPoint.x}
                y2={H - 22}
                stroke="rgba(224,147,122,0.35)"
                strokeWidth="1"
              />
              <circle
                cx={scrubPoint.x}
                cy={scrubPoint.yMain}
                r="8"
                fill={strokeColor}
                fillOpacity="0.24"
              />
              <circle
                cx={scrubPoint.x}
                cy={scrubPoint.yMain}
                r="4"
                fill={strokeColor}
                stroke="#0e0c0b"
                strokeWidth="1.6"
              />
            </g>
          )}

          {/* Sanfter Live-Halo am rechten Endpunkt (keine dicke Zielscheibe!) */}
          {!scrubPoint && lastPoint && (
            <g>
              <circle
                cx={lastPoint.x}
                cy={lastPoint.yMain}
                r="9"
                fill={strokeColor}
                fillOpacity="0.22"
              />
              <circle
                cx={lastPoint.x}
                cy={lastPoint.yMain}
                r="3.6"
                fill={strokeColor}
                stroke="#0e0c0b"
                strokeWidth="1.4"
              />
            </g>
          )}

          {/* Extrem dezente Start- & End-Datums-Flüsterlabels (ab >= 2 Tagen) */}
          {showEdgeDates && (
            <>
              <text
                x={14}
                y={H - 8}
                textAnchor="start"
                fill="rgba(239,231,221,0.36)"
                fontSize="10.5"
                fontFamily="Inter, system-ui, sans-serif"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {startDateLabel}
              </text>
              <text
                x={W - 14}
                y={H - 8}
                textAnchor="end"
                fill="rgba(239,231,221,0.36)"
                fontSize="10.5"
                fontFamily="Inter, system-ui, sans-serif"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {endDateLabel}
              </text>
            </>
          )}
        </svg>
      </div>

      {/* Aufgeräumte Fußzeile: Desktop = letzte Buchung links + Kauf/Verkauf rechts · Mobil = nur Kauf/Verkauf */}
      <div
        data-chart-tooltip="true"
        className="flex min-h-[24px] items-center justify-between gap-x-4 gap-y-1 pt-1 text-[11.5px] tabular-nums text-[#efe7dd]/60"
      >
        <div className="hidden lg:flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          {infoTrades.length > 0 ? (
            <>
              {infoTradeDate && (
                <span className="text-[#efe7dd]/42">{infoTradeDate} ·</span>
              )}
              {visibleInfoTrades.map((tr) => (
                <span
                  key={tr.id}
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    tr.type === 'buy' ? 'text-[#6fb896]' : 'text-[#d97777]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      tr.type === 'buy' ? 'bg-[#6fb896]' : 'bg-[#d97777]'
                    }`}
                  />
                  <span>
                    {tr.type === 'buy' ? 'Kauf' : 'Verkauf'}: {tr.symbol} (
                    {tr.type === 'buy' ? '+' : '\u2212'}
                    {formatQtyDe(tr.quantityDelta)} Stk.)
                  </span>
                </span>
              ))}
              {hiddenInfoTradesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTradesExpanded(true)}
                  className="text-[11px] font-medium text-[#e0937a] hover:text-[#efe7dd] bg-transparent border-0 p-0 cursor-pointer"
                >
                  +{hiddenInfoTradesCount} weitere
                </button>
              )}
              {tradesExpanded && infoTrades.length > 1 && (
                <button
                  type="button"
                  onClick={() => setTradesExpanded(false)}
                  className="text-[11px] font-medium text-[#efe7dd]/48 hover:text-[#efe7dd] bg-transparent border-0 p-0 cursor-pointer"
                >
                  Weniger
                </button>
              )}
            </>
          ) : scrubPoint ? (
            <span className="text-[#efe7dd]/48">
              {scrubPoint.label} · Einstand{' '}
              <span className="yc-privacy-masked">
                {formatEuroDe(scrubPoint.totalCostBasisEuro)}
              </span>
            </span>
          ) : null}
        </div>

        <div className="inline-flex shrink-0 items-center gap-3 text-[11px] text-[#efe7dd]/46 lg:ml-auto">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6fb896]" />
            <span>Kauf</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#d97777]" />
            <span>Verkauf</span>
          </span>
        </div>
      </div>
    </div>
  );
};

export default PortfolioHistoryChart;
