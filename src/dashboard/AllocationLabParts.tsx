import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Info,
  ShieldCheck,
  TrendingDown,
  Undo2,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { CompactWarningBanner } from './CompactWarningBanner';
import { activateMobileZone } from './MobileTabHelpers';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { DashboardTabId } from './dashboardConfig';
import type { PositiveWealthGroup } from './WealthAllocationCard';

export type AllocImplementMode = 'dca' | 'lump';
export type AllocMap = Record<PositiveWealthGroup, number>;

export interface AllocBlockSpec {
  id: PositiveWealthGroup;
  name: string;
  shortName: string;
  color: string;
  expectedReturn: number;
  crashBeta: number;
  crashMaxCapPct: number;
  isGrowth: boolean;
  isLiquid: boolean;
}

/**
 * Exakt synchron zu Tab 08 (StresstestTab.tsx DEFAULT_STRESS_ASSET_BETAS & BUCKET_SPECS):
 * Notgroschen 0,00x · Reserve 0,00x · Welt-ETF 1,00x · Einzelaktien 1,15x · Krypto 1,60x
 */
export const ALLOC_BLOCK_ORDER: readonly PositiveWealthGroup[] = [
  'notgroschen',
  'reserve',
  'etfs',
  'einzelaktien',
  'krypto',
];

export const CRASH_SPECS_SYNC: Record<
  PositiveWealthGroup,
  { beta: number; maxCapPct: number }
> = {
  notgroschen: { beta: 0.0, maxCapPct: 0 },
  reserve: { beta: 0.0, maxCapPct: 50 },
  etfs: { beta: 1.0, maxCapPct: 95 },
  einzelaktien: { beta: 1.15, maxCapPct: 95 },
  krypto: { beta: 1.6, maxCapPct: 90 },
};

const MINUS = '\u2212';

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

export const roundAbsLoss = (rawLoss: number): number =>
  Math.round(Math.abs(rawLoss));

export const formatEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded < 0) {
    return `${MINUS}${new Intl.NumberFormat('de-DE', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(Math.abs(rounded))}`;
  }
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(rounded);
};

export const formatSignedEuro = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${formatEuro(rounded)}`;
  if (rounded < 0) return formatEuro(rounded);
  return formatEuro(0);
};

export const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string => {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(abs);
  const sign = value < 0 && Number(abs.toFixed(maxDigits)) > 0 ? MINUS : '';
  return `${sign}${formatted}\u00a0%`;
};

export const formatAxisK = (value: number): string => {
  const abs = Math.abs(value);
  const sign = value < 0 ? MINUS : '';
  if (abs >= 1_000_000) {
    const mio = abs / 1_000_000;
    return `${sign}${mio.toFixed(mio >= 10 ? 0 : 1).replace('.', ',')} Mio.`;
  }
  if (abs >= 1000) {
    return `${sign}${Math.round(abs / 1000).toLocaleString('de-DE')}k\u00a0€`;
  }
  return `${sign}${Math.round(abs)}\u00a0€`;
};

export interface CrashBreakdownItem {
  id: PositiveWealthGroup;
  startEuro: number;
  dropPct: number;
  roundedDropEuro: number;
  shareOfLossPct: number;
}

export interface CrashBreakdownResult {
  items: CrashBreakdownItem[];
  byId: Record<PositiveWealthGroup, CrashBreakdownItem>;
  totalDropEuro: number;
  totalDropPct: number;
}

/**
 * Gemeinsame Stresstest-Logik (-30 % Aktienmarkt) identisch zu Tab 08 (StresstestTab.tsx).
 * Jeder Asset-Verlust wird zuerst auf ganze Euro gerundet; der Gesamtverlust ist die exakte Summe.
 */
export const calcCrashBreakdown30 = (
  startCapital: number,
  alloc: AllocMap,
  marketDropPct = 30
): CrashBreakdownResult => {
  const totalPct = ALLOC_BLOCK_ORDER.reduce((s, id) => s + Math.max(0, alloc[id] ?? 0), 0);
  const denom = Math.max(1, totalPct);
  const roundedStart = roundAbsLoss(startCapital);

  const rawItems = ALLOC_BLOCK_ORDER.map((id) => {
    const startEuro = (Math.max(0, startCapital) * Math.max(0, alloc[id] ?? 0)) / denom;
    const spec = CRASH_SPECS_SYNC[id];
    const dropPct =
      id === 'notgroschen' || id === 'reserve'
        ? 0
        : clamp(marketDropPct * spec.beta, 0, spec.maxCapPct);
    const roundedDropEuro = roundAbsLoss(startEuro * (dropPct / 100));
    return { id, startEuro, dropPct, roundedDropEuro };
  });

  const totalDropEuro = rawItems.reduce((s, it) => s + it.roundedDropEuro, 0);
  const totalDropPct =
    roundedStart > 0 ? clamp((totalDropEuro / roundedStart) * 100, 0, 95) : 0;

  const items: CrashBreakdownItem[] = rawItems.map((it) => ({
    ...it,
    shareOfLossPct: totalDropEuro > 0 ? (it.roundedDropEuro / totalDropEuro) * 100 : 0,
  }));

  const byId = items.reduce(
    (acc, it) => {
      acc[it.id] = it;
      return acc;
    },
    {} as Record<PositiveWealthGroup, CrashBreakdownItem>
  );

  return { items, byId, totalDropEuro, totalDropPct };
};

export const getNiceAxis = (
  rawMin: number,
  rawMax: number,
  steps = 4
): { min: number; max: number; ticks: number[] } => {
  if (!Number.isFinite(rawMax) || rawMax <= rawMin) {
    return { min: 0, max: 100000, ticks: [0, 25000, 50000, 75000, 100000] };
  }
  const span = rawMax - rawMin;
  const roughStep = span / steps;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, roughStep))));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;
  const step = niceNorm * mag;
  const min = Math.floor(rawMin / step) * step;
  const max = Math.ceil(rawMax / step) * step;
  const ticks: number[] = [];
  for (let v = min; v <= max + step * 0.01; v += step) {
    ticks.push(Math.round(v));
  }
  return { min, max, ticks };
};

export interface EfficiencyPoint {
  id: string;
  label: string;
  shortLabel: string;
  alloc: AllocMap;
  dropPct: number;
  dropEuro: number;
  endValue: number;
  returnPct: number;
  color: string;
  kind: 'bench' | 'plan' | 'custom' | 'snapshotA';
  isHull?: boolean;
}

export interface EfficiencyCurveCardProps {
  points: EfficiencyPoint[];
  horizonYears: number;
  maxPainPct: number;
  planPresetLabel?: string | null;
  onLoadStrategy: (alloc: AllocMap) => void;
}

const formatShortSplit = (a: AllocMap): string =>
  `${a.notgroschen}/${a.reserve}/${a.etfs}/${a.einzelaktien}/${a.krypto}`;

export const EfficiencyCurveCard: React.FC<EfficiencyCurveCardProps> = ({
  points,
  horizonYears,
  maxPainPct,
  planPresetLabel,
  onLoadStrategy,
}) => {
  const [activeId, setActiveId] = useState<string>('custom');

  const planPt = points.find((p) => p.kind === 'plan') ?? null;
  const customPt = points.find((p) => p.kind === 'custom') ?? null;
  const etfPt = points.find((p) => p.id === 'bench-etf100') ?? null;
  const activePt =
    points.find((p) => p.id === activeId) ?? customPt ?? planPt ?? points[0];

  const maxDropSeen = Math.max(45, ...points.map((p) => p.dropPct));
  const xMax = maxDropSeen > 45.5 ? 50 : 45;
  const xTicks = useMemo(
    () => (xMax === 45 ? [0, 10, 20, 30, 40, 45] : [0, 10, 20, 30, 40, 50]),
    [xMax]
  );

  const yVals = points.map((p) => p.endValue);
  const yMinRaw = Math.max(0, Math.min(...yVals) * 0.9);
  const yMaxRaw = Math.max(10000, Math.max(...yVals) * 1.07);
  const yAxis = useMemo(() => getNiceAxis(yMinRaw, yMaxRaw, 4), [yMinRaw, yMaxRaw]);

  const svgW = 580;
  const svgH = 302;
  const padL = 22;
  const padR = 46;
  const padY = 22;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padY * 2;

  const toX = (dropPct: number) =>
    padL + (clamp(dropPct, 0, xMax) / Math.max(1, xMax)) * plotW;
  const toY = (val: number) => {
    const span = Math.max(1, yAxis.max - yAxis.min);
    return padY + plotH - (clamp(val - yAxis.min, 0, span) / span) * plotH;
  };

  // Hull line connecting benchmark strategies left -> right
  const hullPts = points
    .filter((p) => p.isHull)
    .sort((a, b) => a.dropPct - b.dropPct);
  const hullPath = hullPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.dropPct).toFixed(1)} ${toY(p.endValue).toFixed(1)}`)
    .join(' ');

  // Detect overlapping points so nothing is ever invisible
  const overlaps = useMemo(() => {
    const groups: { key: string; members: EfficiencyPoint[]; cx: number; cy: number }[] = [];
    points.forEach((pt) => {
      const px = toX(pt.dropPct);
      const py = toY(pt.endValue);
      const match = groups.find(
        (g) => Math.hypot(g.cx - px, g.cy - py) < 12
      );
      if (match) {
        match.members.push(pt);
      } else {
        groups.push({ key: pt.id, members: [pt], cx: px, cy: py });
      }
    });
    return groups.filter((g) => g.members.length >= 2);
  }, [points, yAxis.min, yAxis.max, xMax]);

  const planEqualsCustom =
    planPt !== null &&
    customPt !== null &&
    Math.abs(planPt.dropPct - customPt.dropPct) < 0.05 &&
    Math.abs(planPt.endValue - customPt.endValue) < 50;

  // Comparison against 100 % ETF
  const etfDiffRisk = customPt && etfPt ? customPt.dropPct - etfPt.dropPct : 0;
  const etfDiffEnd = customPt && etfPt ? customPt.endValue - etfPt.endValue : 0;

  // Active point mini-KPI metrics
  const activeEfficiency =
    activePt && activePt.dropPct > 0.05 ? activePt.returnPct / activePt.dropPct : null;
  const activeLimitBuffer = activePt ? maxPainPct - activePt.dropPct : null;
  const activeVsEtfEnd = activePt && etfPt ? activePt.endValue - etfPt.endValue : null;

  // Label offsets per benchmark id to keep SVG labels strictly collision-free
  const getLabelPos = (pt: EfficiencyPoint): { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' } => {
    if (pt.id === 'bench-cash') return { dx: 8, dy: 4, anchor: 'start' };
    if (pt.id === 'bench-safe') return { dx: 0, dy: 16, anchor: 'middle' };
    if (pt.id === 'bench-balanced') return { dx: -8, dy: 15, anchor: 'end' };
    if (pt.id === 'bench-etf100') return { dx: -8, dy: -12, anchor: 'end' };
    if (pt.id === 'bench-growth') return { dx: 8, dy: 15, anchor: 'start' };
    if (pt.id === 'bench-offensive') return { dx: -6, dy: -12, anchor: 'end' };
    return { dx: 0, dy: -12, anchor: 'middle' };
  };

  return (
    <div className={`${SURFACE_DATA} p-4 sm:p-5 space-y-3.5 h-full flex flex-col`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h4 className="wb-print-ink font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Effizienzkurve: Endwert vs. Crash-Schmerz
            </h4>
            <InfoTooltip
              title="Effizienzkurve einfach erklärt"
              text="Vergleicht 8 Strategien auf einer Skala: Links ist im Crash ruhiger, oben bringt mehr Endwert. Die gestrichelte Linie zeigt die effiziente Hüllkurve — klicke jeden Punkt an, um ihn direkt zu laden."
            />
          </div>
          <p className="text-xs text-[#efe7dd]/65">
            Verlust im {MINUS}30-%-Aktienmarkt-Crash vs. erwarteter Endwert nach {horizonYears} Jahren.
          </p>
        </div>
      </div>

      {/* SVG + gleichmäßige HTML-Achsen */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0e0d0d] p-3">
        {/* Eine einzige saubere Ideal-Zone-Beschriftung + dynamisches Deckungsgleich-Badge */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7ab093]/[0.28] bg-[#7ab093]/[0.08] px-2.5 py-0.5 font-medium text-[#7ab093]">
            Ideal-Zone: viel Endwert, wenig Verlust
          </span>
          {overlaps.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 font-medium text-[#efe7dd]/85">
              {overlaps.length === 1 && overlaps[0].members.length === 2 && planEqualsCustom
                ? planPresetLabel
                  ? `Plan = Anpassung = ${planPresetLabel}`
                  : 'Plan = Anpassung'
                : `${overlaps[0].members.length}× deckungsgleich: ${overlaps[0].members
                    .map((m) => m.shortLabel)
                    .join(', ')}${planEqualsCustom && planPresetLabel ? ` (= ${planPresetLabel})` : ''}`}
            </span>
          )}
        </div>

        <div className="grid grid-cols-[3.6rem_1fr] sm:grid-cols-[4.2rem_1fr] gap-2">
          {/* Y-Achse HTML */}
          <div className="relative text-right text-[10px] text-[#b8afa6] tabular-nums select-none">
            {yAxis.ticks.map((t) => (
              <span
                key={t}
                style={{ top: `${(toY(t) / svgH) * 100}%` }}
                className="absolute right-0 -translate-y-1/2 leading-none whitespace-nowrap"
              >
                {formatAxisK(t)}
              </span>
            ))}
          </div>

          {/* Plot SVG */}
          <div className="min-w-0">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="block h-auto w-full select-none overflow-visible"
              role="img"
              aria-label="Effizienzkurve Endwert gegen Crash-Schmerz mit 8 Strategien"
            >
              {/* Sanfte grünliche Eck-Zone oben links (kein leeres dunkles Rechteck!) */}
              <defs>
                <radialGradient id="idealCornerGrad" cx="0%" cy="0%" r="100%">
                  <stop offset="0%" stopColor="rgba(122,176,147,0.16)" />
                  <stop offset="100%" stopColor="rgba(122,176,147,0)" />
                </radialGradient>
              </defs>
              <rect
                x={padL}
                y={padY}
                width={plotW * 0.55}
                height={plotH * 0.55}
                fill="url(#idealCornerGrad)"
              />

              {/* Horizontal & vertical grid */}
              {yAxis.ticks.map((t) => (
                <line
                  key={`gy-${t}`}
                  x1={padL}
                  x2={svgW - padR}
                  y1={toY(t)}
                  y2={toY(t)}
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth={1}
                />
              ))}
              {xTicks.map((t) => (
                <line
                  key={`gx-${t}`}
                  x1={toX(t)}
                  x2={toX(t)}
                  y1={padY}
                  y2={svgH - padY}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth={1}
                />
              ))}

              {/* Effizienz-Hüllkurve (gestrichelt) */}
              {hullPath && (
                <path
                  d={hullPath}
                  fill="none"
                  stroke="rgba(239,231,221,0.22)"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                />
              )}

              {/* Schmerz-Limit vertical line */}
              {maxPainPct > 0 && maxPainPct <= xMax && (
                <line
                  x1={toX(maxPainPct)}
                  x2={toX(maxPainPct)}
                  y1={padY}
                  y2={svgH - padY}
                  stroke="rgba(201,106,97,0.55)"
                  strokeWidth={1.3}
                  strokeDasharray="4 3"
                />
              )}

              {/* Plan -> Custom connector line */}
              {planPt && customPt && !planEqualsCustom && (
                <line
                  x1={toX(planPt.dropPct)}
                  y1={toY(planPt.endValue)}
                  x2={toX(customPt.dropPct)}
                  y2={toY(customPt.endValue)}
                  stroke="#e0937a"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />
              )}

              {/* Benchmark points first */}
              {points
                .filter((p) => p.kind === 'bench' || p.kind === 'snapshotA')
                .map((pt) => {
                  const cx = toX(pt.dropPct);
                  const cy = toY(pt.endValue);
                  const isSelected = activePt?.id === pt.id;
                  const lp = getLabelPos(pt);
                  return (
                    <g
                      key={pt.id}
                      className="cursor-pointer"
                      onClick={() => setActiveId(pt.id)}
                    >
                      <circle cx={cx} cy={cy} r={14} fill="transparent" />
                      {isSelected && (
                        <circle cx={cx} cy={cy} r={10.5} fill={pt.color} opacity={0.24} />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={pt.kind === 'snapshotA' ? 6 : 5}
                        fill={pt.color}
                        stroke={isSelected ? '#efe7dd' : '#121010'}
                        strokeWidth={isSelected ? 1.8 : 1.5}
                      />
                      <text
                        x={cx + lp.dx}
                        y={cy + lp.dy}
                        textAnchor={lp.anchor}
                        fill={isSelected ? '#efe7dd' : 'rgba(239,231,221,0.68)'}
                        fontSize={9.5}
                        fontWeight={isSelected ? 700 : 500}
                        className="hidden sm:inline"
                      >
                        {pt.shortLabel}
                      </text>
                    </g>
                  );
                })}

              {/* Custom (Kupfer-Punkt mit Glow) */}
              {customPt && (
                <g
                  className="cursor-pointer"
                  onClick={() => setActiveId(customPt.id)}
                >
                  <circle
                    cx={toX(customPt.dropPct)}
                    cy={toY(customPt.endValue)}
                    r={16}
                    fill="transparent"
                  />
                  <circle
                    cx={toX(customPt.dropPct)}
                    cy={toY(customPt.endValue)}
                    r={activePt?.id === customPt.id ? 14 : 11}
                    fill="#e0937a"
                    opacity={activePt?.id === customPt.id ? 0.3 : 0.18}
                  />
                  <circle
                    cx={toX(customPt.dropPct)}
                    cy={toY(customPt.endValue)}
                    r={6.8}
                    fill="#e0937a"
                    stroke="#121010"
                    strokeWidth={1.8}
                  />
                </g>
              )}

              {/* Aktueller Plan (markanter Creme-Hohlring — IMMER sichtbar obenauf!) */}
              {planPt && (
                <g
                  className="cursor-pointer"
                  onClick={() => setActiveId(planPt.id)}
                >
                  {activePt?.id === planPt.id && (
                    <circle
                      cx={toX(planPt.dropPct)}
                      cy={toY(planPt.endValue)}
                      r={13}
                      fill="none"
                      stroke="#efe7dd"
                      strokeOpacity={0.35}
                      strokeWidth={2}
                    />
                  )}
                  <circle
                    cx={toX(planPt.dropPct)}
                    cy={toY(planPt.endValue)}
                    r={9.5}
                    fill="none"
                    stroke="#efe7dd"
                    strokeWidth={2.2}
                    pointerEvents={planEqualsCustom ? 'none' : 'stroke'}
                  />
                </g>
              )}
            </svg>
          </div>

          <div aria-hidden="true" />
          {/* Gleichmäßige X-Achse HTML (0 % / −10 % / −20 % / −30 % / −40 % / −45 %) */}
          <div className="relative h-4 text-[9.5px] sm:text-[10px] text-[#b8afa6] tabular-nums select-none">
            {xTicks.map((t) => {
              const pct = (toX(t) / svgW) * 100;
              const alignCls =
                t === 0
                  ? 'translate-x-0'
                  : t === xMax
                    ? '-translate-x-[35%]'
                    : t === 40 && xMax === 45
                      ? '-translate-x-[72%]'
                      : '-translate-x-1/2';
              return (
                <span
                  key={t}
                  style={{ left: `${pct}%` }}
                  className={`hidden sm:inline absolute top-0 whitespace-nowrap ${alignCls}`}
                >
                  {t === 0 ? '0\u00a0%' : `${MINUS}${t}\u00a0%`}
                </span>
              );
            })}
            {/* Mobile (< sm): reduzierte X-Achsen-Ticks ohne Überlappung */}
            {(xMax === 45 ? [0, 15, 30, 45] : [0, 15, 30, 50]).map((t) => {
              const pct = (toX(t) / svgW) * 100;
              const alignCls =
                t === 0
                  ? 'translate-x-0'
                  : t === xMax
                    ? '-translate-x-full'
                    : '-translate-x-1/2';
              return (
                <span
                  key={`m-${t}`}
                  style={{ left: `${pct}%` }}
                  className={`sm:hidden absolute top-0 whitespace-nowrap ${alignCls}`}
                >
                  {t === 0 ? '0\u00a0%' : `${MINUS}${t}\u00a0%`}
                </span>
              );
            })}
          </div>
        </div>
        <p className="mt-1 text-center text-[10px] text-[#efe7dd]/50">
          ← ruhiger · Rückgang im {MINUS}30-%-Markt-Crash · wilder →
        </p>
      </div>

      {/* Klickbare Strategie-Legende (mobil kompakte Chips, Desktop 4×2-Raster) */}
      <div className="flex flex-wrap gap-1.5 lg:grid lg:grid-cols-4">
        {points.map((pt) => {
          const isSelected = activePt?.id === pt.id;
          return (
            <button
              key={pt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setActiveId(pt.id)}
              className={`inline-flex min-h-[34px] lg:min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] lg:text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] shadow-[0_0_0_1px_rgba(224,147,122,0.28)]'
                  : 'border-white/[0.08] bg-[#121010] text-[#efe7dd]/[0.72] hover:border-white/25 hover:text-[#efe7dd]'
              }`}
            >
              {pt.kind === 'plan' ? (
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-[#efe7dd] bg-transparent" />
              ) : (
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: pt.color }}
                />
              )}
              <span>{pt.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Detail-Fokus-Zeile inkl. 1-Klick-Laden */}
      {activePt && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-[11.5px] tabular-nums ${SURFACE_RULE}`}
        >
          <div className="space-y-0.5 min-w-0">
            <div className="font-semibold text-[#efe7dd] flex flex-wrap items-center gap-1.5">
              {activePt.kind === 'plan' ? (
                <span className="h-2.5 w-2.5 rounded-full border-2 border-[#efe7dd]" />
              ) : (
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: activePt.color }}
                />
              )}
              <span>
                {activePt.kind === 'plan'
                  ? 'Dein aktueller Plan'
                  : activePt.kind === 'custom'
                    ? 'Deine Anpassung'
                    : activePt.label}
              </span>
              <span className="text-[10.5px] font-normal text-[#efe7dd]/55">
                ({formatShortSplit(activePt.alloc)} %)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[#efe7dd]/[0.78]">
              <span>
                Endwert: <strong className="text-[#efe7dd]">{formatEuro(activePt.endValue)}</strong>
              </span>
              <span>
                Crash ({MINUS}30&nbsp;%):{' '}
                <strong className={STATUS_CAUTION.text}>
                  {MINUS}{formatPercent(activePt.dropPct, 1, 1)} / {MINUS}{formatEuro(activePt.dropEuro)}
                </strong>
              </span>
              <span>
                Rendite: <strong className="text-[#e0937a]">{formatPercent(activePt.returnPct, 2, 2)}</strong>
              </span>
            </div>
            {activePt.kind === 'plan' && etfPt && (
              <p className="text-[10.5px] text-[#efe7dd]/60">
                Vs. <strong>100&nbsp;% ETF</strong>:{' '}
                <span className={activePt.endValue - etfPt.endValue >= 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                  {Math.abs(activePt.endValue - etfPt.endValue) < 50
                    ? '±0 €'
                    : formatSignedEuro(activePt.endValue - etfPt.endValue)}
                </span>
                {customPt && !planEqualsCustom && (
                  <>
                    {' '}· vs. <strong>Anpassung</strong>:{' '}
                    <span className={activePt.endValue - customPt.endValue >= 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                      {Math.abs(activePt.endValue - customPt.endValue) < 50
                        ? '±0 €'
                        : formatSignedEuro(activePt.endValue - customPt.endValue)}
                    </span>
                  </>
                )}
              </p>
            )}
            {activePt.kind === 'custom' && (planPt || etfPt) && (
              <p className="text-[10.5px] text-[#efe7dd]/60">
                {planPt && (
                  <>
                    Vs. <strong>Plan</strong>:{' '}
                    <span className={activePt.endValue - planPt.endValue >= 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                      {Math.abs(activePt.endValue - planPt.endValue) < 50
                        ? '±0 €'
                        : formatSignedEuro(activePt.endValue - planPt.endValue)}
                    </span>
                  </>
                )}
                {planPt && etfPt && ' · '}
                {etfPt && (
                  <>
                    vs. <strong>100&nbsp;% ETF</strong>:{' '}
                    <span className={activePt.endValue - etfPt.endValue >= 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                      {Math.abs(activePt.endValue - etfPt.endValue) < 50
                        ? '±0 €'
                        : formatSignedEuro(activePt.endValue - etfPt.endValue)}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>

          {activePt.kind !== 'custom' && (
            <button
              type="button"
              onClick={() => onLoadStrategy(activePt.alloc)}
              className="wb-no-print inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
            >
              <span>Diese Strategie in Slider laden</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Klartext-Vergleich gegen 100 % ETF + 3-Spalten-Mini-KPI-Leiste */}
      <div className="mt-auto space-y-2.5 pt-1">
        {customPt && etfPt && (
          <>
            <p className="lg:hidden text-[11px] leading-snug text-[#efe7dd]/[0.72] tabular-nums">
              vs. <strong>100&nbsp;% ETF</strong>:{' '}
              <strong className={etfDiffRisk <= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                {Math.abs(etfDiffRisk) < 0.05
                  ? 'gleiches Risiko'
                  : `${etfDiffRisk > 0 ? '+' : MINUS}${Math.abs(etfDiffRisk).toFixed(1).replace('.', ',')}\u00a0Pkt. Risiko`}
              </strong>
            </p>
            <p className="hidden lg:block text-[11.5px] leading-relaxed text-[#efe7dd]/[0.72] tabular-nums">
              Gegenüber <strong>100&nbsp;% ETF</strong> ({MINUS}{formatPercent(etfPt.dropPct, 1, 1)} Crash ·{' '}
              {formatEuro(etfPt.endValue)}) hat deine Anpassung{' '}
              <strong className={etfDiffRisk <= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text}>
                {Math.abs(etfDiffRisk) < 0.05
                  ? 'gleiches Risiko'
                  : `${etfDiffRisk > 0 ? '+' : MINUS}${formatPercent(Math.abs(etfDiffRisk), 1, 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')} Crash`}
              </strong>{' '}
              und{' '}
              <strong className={etfDiffEnd >= 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'}>
                {Math.abs(etfDiffEnd) < 50 ? '±0 €' : formatSignedEuro(etfDiffEnd)} Endwert
              </strong>
              .
            </p>
          </>
        )}

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 tabular-nums">
          <div className="rounded-xl border border-white/[0.08] bg-[#111010] p-2 sm:px-3 sm:py-2.5 min-w-0">
            <span className="block text-[9px] sm:text-[10px] uppercase tracking-normal sm:tracking-wider text-[#efe7dd]/[0.52] whitespace-nowrap">
              <span className="sm:hidden">Je 1&nbsp;% Risiko</span>
              <span className="hidden sm:inline">Rendite / 1&nbsp;% Crash</span>
            </span>
            <strong className="mt-0.5 block text-[13px] sm:text-sm font-bold text-[#e0937a] whitespace-nowrap">
              {activeEfficiency !== null
                ? `${activeEfficiency.toFixed(2).replace('.', ',')}\u00a0%`
                : '—'}
            </strong>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#111010] p-2 sm:px-3 sm:py-2.5 min-w-0">
            <span className="block text-[9px] sm:text-[10px] uppercase tracking-normal sm:tracking-wider text-[#efe7dd]/[0.52] whitespace-nowrap">
              <span className="sm:hidden">Limit-Puffer</span>
              <span className="hidden sm:inline">Puffer bis Limit</span>
            </span>
            <strong
              className={`mt-0.5 block text-[13px] sm:text-sm font-bold whitespace-nowrap ${
                activeLimitBuffer === null
                  ? 'text-[#efe7dd]/60'
                  : activeLimitBuffer >= -0.05
                    ? STATUS_POSITIVE.text
                    : STATUS_CAUTION.text
              }`}
            >
              {activeLimitBuffer === null
                ? '—'
                : Math.abs(activeLimitBuffer) < 0.05
                  ? '0,0\u00a0%-Pkt.'
                  : `${activeLimitBuffer > 0 ? '+' : MINUS}${formatPercent(Math.abs(activeLimitBuffer), 1, 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')}`}
            </strong>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#111010] p-2 sm:px-3 sm:py-2.5 min-w-0">
            <span className="block text-[9px] sm:text-[10px] uppercase tracking-normal sm:tracking-wider text-[#efe7dd]/[0.52] whitespace-nowrap">
              <span className="sm:hidden">vs. 100&nbsp;% ETF</span>
              <span className="hidden sm:inline">Abstand zu 100&nbsp;% ETF</span>
            </span>
            <strong
              className={`mt-0.5 block text-[13px] sm:text-sm font-bold whitespace-nowrap ${
                activeVsEtfEnd === null || Math.abs(activeVsEtfEnd) < 50
                  ? 'text-[#efe7dd]/75'
                  : activeVsEtfEnd > 0
                    ? STATUS_POSITIVE.text
                    : 'text-[#e0937a]'
              }`}
            >
              {activeVsEtfEnd === null
                ? '—'
                : Math.abs(activeVsEtfEnd) < 50
                  ? '±0 €'
                  : (
                    <>
                      <span className="sm:hidden">{formatAxisK(activeVsEtfEnd)}</span>
                      <span className="hidden sm:inline">{formatSignedEuro(activeVsEtfEnd)}</span>
                    </>
                  )}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface PainLimitCardProps {
  maxPainPct: number;
  onChangeMaxPainPct: (next: number) => void;
  startCapital: number;
  targetCapital: number;
  monthlyNet: number;
  safeDropPct: number;
  planDropPct: number;
  customDropPct: number;
  etf100DropPct: number;
  fitPreviewText: string | null;
  onFitToLimit: () => void;
}

const PAIN_QUICK_PILLS: readonly { value: number; label: string }[] = [
  { value: 15, label: 'Ruhig (−15 %)' },
  { value: 25, label: 'Ausgewogen (−25 %)' },
  { value: 35, label: 'Mutig (−35 %)' },
  { value: 45, label: 'Vollgas (−45 %)' },
];

export const PainLimitCard: React.FC<PainLimitCardProps> = ({
  maxPainPct,
  onChangeMaxPainPct,
  startCapital,
  targetCapital,
  monthlyNet,
  safeDropPct,
  planDropPct,
  customDropPct,
  etf100DropPct,
  fitPreviewText,
  onFitToLimit,
}) => {
  const [isOpenMobile, setIsOpenMobile] = useState<boolean>(false);
  const safeLimit = clamp(Math.round(maxPainPct), 10, 45);
  const startPainEuro = roundAbsLoss(startCapital * (safeLimit / 100));
  const targetPainEuro = roundAbsLoss(targetCapital * (safeLimit / 100));
  const startNetMonths = monthlyNet > 0 ? startPainEuro / monthlyNet : null;
  const targetNetMonths = monthlyNet > 0 ? targetPainEuro / monthlyNet : null;
  const planOk = planDropPct <= safeLimit + 0.05;
  const customOk = customDropPct <= safeLimit + 0.05;
  const bufferPct = Math.max(0, safeLimit - customDropPct);

  const thermoMax = 45;
  const toThermoPct = (v: number) => `${clamp((v / thermoMax) * 100, 0, 100)}%`;

  return (
    <div className={`${SURFACE_DATA} h-full flex flex-col justify-between ${isOpenMobile ? 'p-4 sm:p-5 gap-4' : 'p-0 lg:p-5 lg:gap-4'}`}>
      {/* Mobile (< lg): eingeklappte 1-Zeilen-Zusammenfassung */}
      <button
        type="button"
        aria-expanded={isOpenMobile}
        onClick={() => setIsOpenMobile((v) => !v)}
        className={`wb-no-print lg:hidden print:hidden flex min-h-[48px] w-full items-center justify-between gap-2 text-left text-[12px] font-semibold text-[#efe7dd] cursor-pointer ${
          isOpenMobile ? 'pb-3 border-b border-white/[0.08]' : 'px-4 py-3'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0 tabular-nums">
          <TrendingDown className="h-4 w-4 text-[#e0937a] shrink-0" />
          <span className="truncate">
            <span className="sm:hidden">Schmerz-Limit · {MINUS}{safeLimit}&nbsp;%</span>
            <span className="hidden sm:inline">Schmerz-Limit-Rechner · {MINUS}{safeLimit}&nbsp;%</span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
          <span className={`text-[11px] font-semibold ${customOk ? STATUS_POSITIVE.text : STATUS_CAUTION.text}`}>
            {customOk ? 'Im Limit ✓' : 'Über Limit'}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
              isOpenMobile ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      <div className={`${isOpenMobile ? 'space-y-3.5' : 'hidden lg:block lg:space-y-3.5 print:block'}`}>
        <div className="hidden lg:block print:block space-y-1">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-[#e0937a] shrink-0" />
            <h4 className="wb-print-ink font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Schmerz-Limit-Rechner
            </h4>
            <InfoTooltip
              title="Dein persönliches Schmerz-Limit"
              text="Bezieht sich auf dein gesamtes Depot inkl. Notgroschen und Reserve — nicht auf einen reinen Aktien-Crash allein. So erkennst du ehrlich, wann dein Bauchgefühl unruhig wird."
            />
          </div>
          <p className="text-xs text-[#efe7dd]/[0.68] leading-relaxed">
            Welchen Rückgang deines <strong>Gesamtdepots</strong> hältst du bei einem{' '}
            <strong>{MINUS}30-%-Aktienmarkt-Crash</strong> maximal aus? (Nicht zu verwechseln mit einem{' '}
            {MINUS}30-%-Aktiencrash allein — dein Cash federt ab.)
          </p>
        </div>

        {/* 4 Quick-Pills */}
        <div className="grid grid-cols-2 gap-1.5">
          {PAIN_QUICK_PILLS.map((pill) => {
            const active = safeLimit === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => onChangeMaxPainPct(pill.value)}
                className={`min-h-[44px] sm:min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                  active
                    ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#e0937a]'
                    : 'border-white/[0.08] bg-[#111010] text-[#efe7dd]/70 hover:border-[#e0937a]/35'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Slider */}
        <div className="rounded-xl border border-white/[0.09] bg-[#100f0f] p-3.5 space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <label htmlFor="pain-limit-slider" className="text-[#efe7dd]/80 font-medium">
              Maximales Depot-Minus
            </label>
            <span className="text-base font-bold text-[#e0937a] tabular-nums">
              {MINUS}{safeLimit}&nbsp;%
            </span>
          </div>
          <input
            id="pain-limit-slider"
            type="range"
            min={10}
            max={45}
            step={1}
            value={safeLimit}
            onChange={(e) => onChangeMaxPainPct(Number(e.target.value))}
            className="wb-slider"
            style={{
              background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((safeLimit - 10) / 35) * 100}%, #252220 ${((safeLimit - 10) / 35) * 100}%, #252220 100%)`,
            }}
          />
          <div className="flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
            <span>{MINUS}10 %</span>
            <span>{MINUS}25 %</span>
            <span>{MINUS}45 %</span>
          </div>
        </div>

        {/* NEU: Visuelles Risiko-Thermometer (0 % -> -45 %) */}
        <div className="rounded-xl border border-white/[0.08] bg-[#100f0f] px-3.5 py-3 space-y-2">
          <div className="flex items-center justify-between text-[10.5px] text-[#efe7dd]/65">
            <span className="font-semibold uppercase tracking-wider">Risiko-Thermometer</span>
            <span className="tabular-nums">0 % → {MINUS}45 %</span>
          </div>
          <div className="relative pt-5 pb-6">
            {/* Track */}
            <div className="h-2.5 w-full rounded-full bg-gradient-to-r from-[#7ab093] via-[#d8a47f] to-[#c96a61] opacity-85" />

            {/* Limit vertical line */}
            <div
              style={{ left: toThermoPct(safeLimit) }}
              className="absolute top-3 bottom-4 w-0.5 -translate-x-1/2 bg-[#efe7dd]"
            >
              <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-[#efe7dd] whitespace-nowrap">
                Limit
              </span>
            </div>

            {/* Marker: Sicherheit */}
            <div
              style={{ left: toThermoPct(safeDropPct) }}
              className="absolute top-[18px] -translate-x-1/2"
              title={`Sicherheit: −${formatPercent(safeDropPct, 1, 1)}`}
            >
              <span className="block h-3 w-3 rounded-full border-2 border-[#121010] bg-[#7ab093]" />
              <span className="absolute top-4 left-1/2 -translate-x-1/2 text-[9px] text-[#7ab093] whitespace-nowrap">
                Sich.
              </span>
            </div>

            {/* Marker: 100 % ETF */}
            <div
              style={{ left: toThermoPct(etf100DropPct) }}
              className="absolute top-[18px] -translate-x-1/2"
              title={`100 % ETF: −${formatPercent(etf100DropPct, 1, 1)}`}
            >
              <span className="block h-3 w-3 rounded-full border-2 border-[#121010] bg-[#8aa0b8]" />
              <span className="absolute top-4 left-1/2 -translate-x-1/2 text-[9px] text-[#8aa0b8] whitespace-nowrap">
                ETF
              </span>
            </div>

            {/* Marker: Plan (Hohlring) */}
            <div
              style={{ left: toThermoPct(planDropPct) }}
              className="absolute top-[17px] -translate-x-1/2"
              title={`Plan: −${formatPercent(planDropPct, 1, 1)}`}
            >
              <span className="block h-3.5 w-3.5 rounded-full border-2 border-[#efe7dd] bg-[#121010]/70" />
            </div>

            {/* Marker: Anpassung (Kupfer) */}
            <div
              style={{ left: toThermoPct(customDropPct) }}
              className="absolute top-[17px] -translate-x-1/2"
              title={`Anpassung: −${formatPercent(customDropPct, 1, 1)}`}
            >
              <span className="block h-3.5 w-3.5 rounded-full border-2 border-[#121010] bg-[#e0937a]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#efe7dd]/65 tabular-nums">
            <span><strong className="text-[#7ab093]">●</strong> Sich. {MINUS}{formatPercent(safeDropPct, 0)}</span>
            <span><strong className="text-[#efe7dd]">○</strong> Plan {MINUS}{formatPercent(planDropPct, 1)}</span>
            <span><strong className="text-[#e0937a]">●</strong> Neu {MINUS}{formatPercent(customDropPct, 1)}</span>
            <span><strong className="text-[#8aa0b8]">●</strong> ETF {MINUS}{formatPercent(etf100DropPct, 0)}</span>
          </div>
        </div>

        {/* Euro-Wirkung + Monats-Nettogehälter */}
        <div className="grid grid-cols-2 gap-2.5 tabular-nums">
          <div className="rounded-xl border border-white/[0.08] bg-[#111010] p-3">
            <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
              Auf {formatEuro(startCapital)} heute
            </span>
            <strong className="mt-1 block text-sm sm:text-base font-bold text-[#efe7dd]">
              {MINUS}{formatEuro(startPainEuro)}
            </strong>
            <span className="block text-[10px] text-[#efe7dd]/50 whitespace-nowrap">
              beim Limit ({MINUS}{safeLimit}{'\u00a0'}%)
            </span>
            {startNetMonths !== null && (
              <span className="block text-[10.5px] text-[#efe7dd]/60">
                ca. {startNetMonths.toFixed(1).replace('.', ',')} Mt.-Netto
              </span>
            )}
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#111010] p-3">
            <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
              Auf {formatEuro(targetCapital)} Ziel
            </span>
            <strong className="mt-1 block text-sm sm:text-base font-bold text-[#efe7dd]">
              {MINUS}{formatEuro(targetPainEuro)}
            </strong>
            <span className="block text-[10px] text-[#efe7dd]/50 whitespace-nowrap">
              beim Limit ({MINUS}{safeLimit}{'\u00a0'}%)
            </span>
            {targetNetMonths !== null && (
              <span className="block text-[10.5px] text-[#efe7dd]/60">
                ca. {targetNetMonths.toFixed(1).replace('.', ',')} Mt.-Netto ({(targetNetMonths / 12).toFixed(1).replace('.', ',')} J. Arbeit)
              </span>
            )}
          </div>
        </div>

        {/* Status-Ampeln — mobil nebeneinander grid-cols-2 */}
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:gap-1.5 text-xs tabular-nums">
          <div
            className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2 rounded-xl border px-2.5 lg:px-3 py-2 ${
              planOk
                ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg}`
                : `${STATUS_CAUTION.border} ${STATUS_CAUTION.bg}`
            }`}
          >
            <span className="text-[11px] lg:text-xs text-[#efe7dd]/90 truncate">
              <span className="lg:hidden">Plan: </span>
              <span className="hidden lg:inline">Aktueller Plan: </span>
              <strong>{MINUS}{formatPercent(planDropPct, 1, 1)}</strong>
            </span>
            <span className={`font-semibold text-[10.5px] lg:text-[11px] whitespace-nowrap ${planOk ? STATUS_POSITIVE.text : STATUS_CAUTION.text}`}>
              {planOk ? 'Im Limit ✓' : 'Über Limit'}
            </span>
          </div>
          <div
            className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2 rounded-xl border px-2.5 lg:px-3 py-2 ${
              customOk
                ? `${STATUS_POSITIVE.border} ${STATUS_POSITIVE.bg}`
                : `${STATUS_CAUTION.border} ${STATUS_CAUTION.bg}`
            }`}
          >
            <span className="text-[11px] lg:text-xs text-[#efe7dd]/90 truncate">
              <span className="lg:hidden">Neu: </span>
              <span className="hidden lg:inline">Deine Anpassung: </span>
              <strong>{MINUS}{formatPercent(customDropPct, 1, 1)}</strong>
            </span>
            <span className={`font-semibold text-[10.5px] lg:text-[11px] whitespace-nowrap ${customOk ? STATUS_POSITIVE.text : STATUS_CAUTION.text}`}>
              {customOk ? 'Im Limit ✓' : `+${formatPercent(customDropPct - safeLimit, 1, 1)} drüber`}
            </span>
          </div>
        </div>
      </div>

      {/* Spielraum / Vorschau + 1-Klick-Button */}
      <div className={`${isOpenMobile ? 'space-y-2' : 'hidden lg:block lg:space-y-2 print:block'}`}>
        {!customOk ? (
          <>
            {fitPreviewText && (
              <p className={`rounded-lg border px-3 py-2 text-[11px] leading-snug ${STATUS_HINT.border} ${STATUS_HINT.bg} text-[#efe7dd]/85`}>
                <strong className={STATUS_HINT.text}>Vorschau:</strong> {fitPreviewText}
              </p>
            )}
            <button
              type="button"
              onClick={onFitToLimit}
              className="wb-no-print flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e0937a] bg-[#e0937a]/[0.18] px-4 text-xs sm:text-sm font-semibold text-[#efe7dd] hover:bg-[#e0937a]/[0.28] transition cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-[#e0937a]" />
              <span>Aufteilung an Limit anpassen</span>
            </button>
          </>
        ) : (
          <div className="rounded-xl border border-white/[0.08] bg-[#100f0f] px-3 py-2.5 text-[11.5px] text-[#efe7dd]/75 tabular-nums">
            Du hast noch <strong className={STATUS_POSITIVE.text}>{formatPercent(bufferPct, 1, 1).replace('\u00a0%', '\u00a0%-Pkt.').replace(' %', ' %-Pkt.')}</strong>{' '}
            Risiko-Puffer bis zu deinem Limit. Dein Notgroschen bleibt dabei immer unberührt.
          </div>
        )}
      </div>
    </div>
  );
};

export interface ImplementationZoneCardProps {
  blocks: readonly AllocBlockSpec[];
  planAlloc: AllocMap;
  customAlloc: AllocMap;
  startCapital: number;
  monthlySavings: number;
  emergencyTargetEuro: number;
  customNotgroschenEuro: number;
  hasDiff: boolean;
  customTotalPct: number;
  implementMode: AllocImplementMode;
  onChangeImplementMode: (next: AllocImplementMode) => void;
  onLoadGrowthExample: () => void;
  onApplyToFundament: () => void;
  applyMessage: string | null;
  canUndoApply: boolean;
  onUndoApply: () => void;
  onNavigateTab: (tab: DashboardTabId) => void;
}

export const ImplementationZoneCard: React.FC<ImplementationZoneCardProps> = ({
  blocks,
  planAlloc,
  customAlloc,
  startCapital,
  monthlySavings,
  emergencyTargetEuro,
  customNotgroschenEuro,
  hasDiff,
  customTotalPct,
  implementMode,
  onChangeImplementMode,
  onLoadGrowthExample,
  onApplyToFundament,
  applyMessage,
  canUndoApply,
  onUndoApply,
  onNavigateTab,
}) => {
  const [showHowItWorksMobile, setShowHowItWorksMobile] = useState<boolean>(false);
  const denom = Math.max(1, customTotalPct);
  const planDenom = Math.max(
    1,
    blocks.reduce((s, b) => s + Math.max(0, planAlloc[b.id] ?? 0), 0)
  );

  const rows = useMemo(() => {
    return blocks.map((b) => {
      const currentPct = ((planAlloc[b.id] ?? 0) / planDenom) * 100;
      const targetPct = ((customAlloc[b.id] ?? 0) / denom) * 100;
      const currentEuro = Math.round((startCapital * currentPct) / 100);
      const targetEuro = Math.round((startCapital * targetPct) / 100);
      const deltaEuro = targetEuro - currentEuro;
      const absDiffPct = Math.abs(targetPct - currentPct);
      const relDiff = currentPct > 0 ? absDiffPct / currentPct : targetPct > 0 ? 1 : 0;
      const needsRebalance = absDiffPct >= 5 || (relDiff >= 0.25 && absDiffPct >= 1);
      return {
        block: b,
        currentPct,
        targetPct,
        currentEuro,
        targetEuro,
        deltaEuro,
        needsRebalance,
      };
    });
  }, [blocks, planAlloc, customAlloc, planDenom, denom, startCapital]);

  const underweightRows = rows.filter((r) => r.deltaEuro > 50);
  const totalBuyEuro = underweightRows.reduce((s, r) => s + r.deltaEuro, 0);
  const dcaMonthsTotal =
    monthlySavings > 0 ? Math.ceil(totalBuyEuro / monthlySavings) : null;

  const isCashBucket = (id: PositiveWealthGroup) => id === 'notgroschen' || id === 'reserve';
  const getDisplayName = (b: AllocBlockSpec) => (b.id === 'notgroschen' ? 'Notgroschen' : b.name);
  const getShortDisplayName = (b: AllocBlockSpec) =>
    b.id === 'notgroschen' ? 'Notgroschen' : b.id === 'reserve' ? 'Inv.-Reserve' : b.shortName;
  const sellsTaxableAsset = rows.some((r) => !isCashBucket(r.block.id) && r.deltaEuro < -50);

  const isEmergencyLow =
    emergencyTargetEuro > 0 && customNotgroschenEuro < emergencyTargetEuro;

  const footerLinks: readonly {
    tab: DashboardTabId;
    title: string;
    desc: string;
  }[] = [
    { tab: 'kosten', title: 'Kosten-Röntgen', desc: 'Fondskosten & Umschichtung prüfen' },
    { tab: 'stresstest', title: 'Stresstest', desc: 'Crash-Zeitmaschine & Job-Schock' },
    { tab: 'entnahme', title: 'Entnahme & Rente', desc: 'Reihenfolge-Risiko im Alter' },
    { tab: 'steuern', title: 'Steuern & FIFO', desc: 'Vorabpauschale & FIFO-Reihenfolge' },
  ];

  return (
    <div className="space-y-6">
      <section className={`wb-card wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-6 space-y-4 lg:space-y-5`}>
        <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
          Steuerschonend umsetzen &amp; übernehmen
        </h3>
        {/* Mobil (< lg): 3 Erklär-Boxen hinter 1 Zeile eingeklappt; Desktop (lg+) offen */}
        <button
          type="button"
          aria-expanded={showHowItWorksMobile}
          onClick={() => setShowHowItWorksMobile((v) => !v)}
          className="wb-no-print lg:hidden print:hidden flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#121010] px-3 py-2 text-left text-[11.5px] font-semibold text-[#efe7dd]/85 cursor-pointer"
        >
          <span className="truncate">So funktioniert’s: Weg A, Weg B &amp; 5/25-Regel</span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
              showHowItWorksMobile ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Dauerhaft sichtbare Klartext-Erklärung */}
        <div className={`${showHowItWorksMobile ? 'space-y-3' : 'hidden lg:block lg:space-y-3 print:block print:space-y-3'}`}>
          <p className="text-xs sm:text-sm leading-relaxed text-[#efe7dd]/[0.82]">
            Wenn du deine Aufteilung änderst und einfach Anteile verkaufst, fällt auf Gewinne oft sofort
            Abgeltungssteuer an. Deshalb zeigt dir dieser Bereich <strong>zwei kluge Wege</strong> ans Ziel:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className={`${SURFACE_DATA} p-3.5 space-y-1`}>
              <span className={`block text-[10.5px] font-bold uppercase tracking-wider ${STATUS_POSITIVE.text}`}>
                1 · Weg A (Empfohlen): Über Sparplan
              </span>
              <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                Du verkaufst <strong>0 €</strong>, sondern lenkst deine Sparrate vorübergehend in die zu
                kleinen Töpfe. Spart Steuern!
              </p>
            </div>
            <div className={`${SURFACE_DATA} p-3.5 space-y-1`}>
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#e0937a]">
                2 · Weg B: Sofort umschichten
              </span>
              <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                Die direkte Kauf-/Verkaufs-Liste für heute. Sinnvoll vor allem bei größeren Abweichungen
                (siehe 5/25-Regel).
              </p>
            </div>
            <div className={`${SURFACE_DATA} p-3.5 space-y-1`}>
              <span className={`block text-[10.5px] font-bold uppercase tracking-wider ${STATUS_HINT.text}`}>
                3 · 5/25-Regel (Abweichungsschwelle)
              </span>
              <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                Kleine Schwankungen ignorieren; meist erst handeln, wenn ein Asset mind.{' '}
                <strong>5 Prozentpunkte</strong> oder relativ <strong>25 %</strong> abweicht.
              </p>
            </div>
          </div>
        </div>

        {!hasDiff ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-white/[0.09] bg-[#111010] px-4 py-5 text-center space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#efe7dd]">
                  Aktuell entspricht deine Anpassung deinem Fundament-Plan
                </p>
                <p className="text-xs text-[#efe7dd]/65">
                  Verändere in Depot-Aufteilung (Z02) einen Regler oder teste direkt ein Beispiel.
                </p>
              </div>
              <div className="wb-no-print flex flex-col sm:flex-row items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onLoadGrowthExample}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-4 text-xs sm:text-sm font-semibold text-[#efe7dd] hover:bg-[#e0937a]/25 transition cursor-pointer whitespace-nowrap"
                >
                  <span className="lg:hidden print:hidden">Beispiel „Wachstum“ testen</span>
                  <span className="hidden lg:inline print:inline">Beispiel „Wachstum“ laden &amp; Umsetzungsplan sehen</span>
                  <ArrowRight className="h-4 w-4 text-[#e0937a]" />
                </button>
                <button
                  type="button"
                  onClick={() => activateMobileZone('stellschrauben-zone-02', { tabKey: 'stellschrauben' })}
                  className="print:hidden inline-flex min-h-[36px] items-center gap-1 text-[11.5px] font-semibold text-[#e0937a] hover:underline cursor-pointer bg-transparent border-0 whitespace-nowrap"
                >
                  ← Zu den Reglern (Z02)
                </button>
              </div>
            </div>

            {(applyMessage || canUndoApply) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.08] px-4 py-3 text-xs">
                <span className={`inline-flex items-center gap-2 font-medium ${STATUS_POSITIVE.text}`}>
                  <Check className="h-4 w-4 shrink-0" />
                  {applyMessage ?? 'Ziel-Aufteilung wurde in Fundament übernommen.'}
                </span>
                {canUndoApply && (
                  <button
                    type="button"
                    onClick={onUndoApply}
                    className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#121010] px-3 text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Rückgängig</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-t border-white/[0.08] pt-4">
              <div className="space-y-0.5">
                <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                  Dein persönlicher Umsetzungsplan
                </h3>
                <p className="text-xs text-[#efe7dd]/65">
                  Vergleiche den steuerschonenden Sparplan-Weg mit der direkten Orderliste.
                </p>
              </div>

              {/* 2-Tab Toggle (mobil schlankes grid-cols-2 Segmented Control) */}
              <div className="wb-no-print grid grid-cols-2 gap-1.5 lg:inline-flex lg:flex-row lg:w-auto lg:gap-0 rounded-xl border border-white/10 bg-[#0d0c0c] p-1">
                <button
                  type="button"
                  onClick={() => onChangeImplementMode('dca')}
                  className={`min-h-[46px] lg:min-h-[36px] rounded-lg px-2.5 lg:px-3 py-1 text-xs font-semibold transition cursor-pointer text-center ${
                    implementMode === 'dca'
                      ? 'border border-[#e0937a]/40 bg-[#e0937a]/[0.18] text-[#e0937a]'
                      : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  <span className="lg:hidden print:hidden block leading-tight">
                    <span className="block text-[11.5px] font-semibold">Weg A · Sparplan</span>
                    <span className="mt-0.5 block text-[10px] font-normal opacity-80">0 € Steuer</span>
                  </span>
                  <span className="hidden lg:inline print:inline">Weg A · Sparplan (0 € Steuer)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeImplementMode('lump')}
                  className={`min-h-[46px] lg:min-h-[36px] rounded-lg px-2.5 lg:px-3 py-1 text-xs font-semibold transition cursor-pointer text-center ${
                    implementMode === 'lump'
                      ? 'border border-[#e0937a]/40 bg-[#e0937a]/[0.18] text-[#e0937a]'
                      : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  <span className="lg:hidden print:hidden block leading-tight">
                    <span className="block text-[11.5px] font-semibold">Weg B · Orderliste</span>
                    <span className="mt-0.5 block text-[10px] font-normal opacity-80">Sofort umschichten</span>
                  </span>
                  <span className="hidden lg:inline print:inline">Weg B · Orderliste</span>
                </button>
              </div>
            </div>

            {implementMode === 'dca' ? (
              <div className="space-y-3">
                <div className={`rounded-xl border px-4 py-3 text-xs sm:text-sm text-[#efe7dd]/[0.82] ${SURFACE_RULE}`}>
                  <strong className={STATUS_POSITIVE.text}>Steuerschonender Weg:</strong> Mit deiner laufenden
                  Sparrate von <strong className="tabular-nums">{formatEuro(monthlySavings)}/Mt.</strong>{' '}
                  erreichst du die Wunsch-Verteilung ganz ohne Verkäufe in{' '}
                  <strong className="text-[#e0937a] tabular-nums">
                    {dcaMonthsTotal !== null ? `ca. ${dcaMonthsTotal} Monaten` : '— (Sparrate = 0 €)'}
                  </strong>
                  .
                </div>

                {/* Mobile (< sm): 1 kompakter divide-y-Block */}
                <div className="sm:hidden rounded-xl border border-white/[0.08] bg-[#141312] divide-y divide-white/[0.07] overflow-hidden tabular-nums">
                  {underweightRows.length === 0 ? (
                    <div className="px-4 py-4 text-center text-xs text-[#efe7dd]/60">
                      Keine nennenswerten Fehlbeträge über 50 €.
                    </div>
                  ) : (
                    underweightRows.map((r) => {
                      const shareOfNew = totalBuyEuro > 0 ? r.deltaEuro / totalBuyEuro : 0;
                      const assetMonths =
                        monthlySavings > 0
                          ? Math.ceil(r.deltaEuro / Math.max(1, monthlySavings * shareOfNew))
                          : null;
                      const progressPct =
                        r.targetEuro > 0
                          ? clamp((r.currentEuro / r.targetEuro) * 100, 0, 100)
                          : 100;
                      return (
                        <div
                          key={`m-uw-${r.block.id}`}
                          className="px-3.5 py-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[#efe7dd]">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: r.block.color }}
                              />
                              <span className="truncate">{getShortDisplayName(r.block)}</span>
                            </span>
                            <strong className={`shrink-0 whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                              +{formatEuro(r.deltaEuro)}
                            </strong>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${progressPct}%`,
                                backgroundColor: r.block.color,
                              }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/70">
                            <span className="whitespace-nowrap">
                              {formatEuro(r.currentEuro)} →{' '}
                              <strong className="text-[#e0937a]">{formatEuro(r.targetEuro)}</strong>
                            </span>
                            <span className="inline-flex items-center gap-2 whitespace-nowrap">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                  r.needsRebalance ? STATUS_HINT.pill : STATUS_POSITIVE.pill
                                }`}
                              >
                                {r.needsRebalance ? 'Handeln' : 'Passt ✓'}
                              </span>
                              <span>{assetMonths !== null ? `ca. ${assetMonths} Mt.` : '—'}</span>
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="hidden sm:block overflow-x-auto rounded-xl border border-white/[0.08]">
                  <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-white/[0.09] bg-[#111010] text-left text-[11px] uppercase tracking-wider text-[#efe7dd]/60">
                        <th className="px-4 py-2.5 font-semibold">Asset</th>
                        <th className="px-4 py-2.5 font-semibold">Ist € → Ziel €</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Fehlbetrag</th>
                        <th className="px-4 py-2.5 text-right font-semibold">5/25-Status</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Sparplan-Dauer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] bg-[#141312]">
                      {underweightRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-4 text-center text-xs text-[#efe7dd]/60">
                            Keine nennenswerten Fehlbeträge über 50 €.
                          </td>
                        </tr>
                      ) : (
                        underweightRows.map((r) => {
                          const shareOfNew = totalBuyEuro > 0 ? r.deltaEuro / totalBuyEuro : 0;
                          const assetMonths =
                            monthlySavings > 0
                              ? Math.ceil(r.deltaEuro / Math.max(1, monthlySavings * shareOfNew))
                              : null;
                          const progressPct =
                            r.targetEuro > 0
                              ? clamp((r.currentEuro / r.targetEuro) * 100, 0, 100)
                              : 100;
                          return (
                            <tr key={r.block.id}>
                              <td className="px-4 py-3 text-[#efe7dd] whitespace-nowrap">
                                <span className="inline-flex items-center gap-2">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: r.block.color }}
                                  />
                                  {getDisplayName(r.block)}
                                </span>
                              </td>
                              <td className="px-4 py-3 min-w-[150px]">
                                <div className="flex justify-between text-[11px] text-[#efe7dd]/70 mb-1">
                                  <span>{formatEuro(r.currentEuro)}</span>
                                  <strong className="text-[#e0937a]">{formatEuro(r.targetEuro)}</strong>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${progressPct}%`,
                                      backgroundColor: r.block.color,
                                    }}
                                  />
                                </div>
                              </td>
                              <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                                +{formatEuro(r.deltaEuro)}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <span
                                  className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    r.needsRebalance ? STATUS_HINT.pill : STATUS_POSITIVE.pill
                                  }`}
                                >
                                  {r.needsRebalance ? 'Handeln sinnvoll' : 'Passt ✓'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right text-[#efe7dd]/80 whitespace-nowrap">
                                {assetMonths !== null ? `ca. ${assetMonths} Mt.` : '—'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {sellsTaxableAsset ? (
                  <CompactWarningBanner
                    tone="hint"
                    summary="Verkäufe ggf. steuerpflichtig (FIFO)"
                    defaultOpenDesktop
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Bei Kursgewinnen auf ETFs, Einzelaktien oder Krypto werden älteste Anteile steuerlich zuerst verkauft (FIFO).
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('steuern')}
                        className="wb-no-print inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1 font-semibold text-[#e0937a] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <span>FIFO-Reihenfolge prüfen → Steuern &amp; FIFO</span>
                      </button>
                    </div>
                  </CompactWarningBanner>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-[#7ab093]/30 bg-[#7ab093]/[0.07] px-3.5 py-2.5 text-[11.5px] text-[#efe7dd]/85">
                    <ShieldCheck className={`h-4 w-4 shrink-0 ${STATUS_POSITIVE.text}`} />
                    <span>Nur Cash-Umschichtung · keine Abgeltungssteuer</span>
                  </div>
                )}

                {/* Mobile (< sm): 1 kompakter divide-y-Block */}
                <div className="sm:hidden rounded-xl border border-white/[0.08] bg-[#141312] divide-y divide-white/[0.07] overflow-hidden tabular-nums">
                  {rows.map((r) => {
                    const isBuy = r.deltaEuro > 50;
                    const isSell = r.deltaEuro < -50;
                    const isCash = isCashBucket(r.block.id);
                    const actionLabel = isBuy
                      ? isCash
                        ? `Aufstocken (+${formatEuro(r.deltaEuro)})`
                        : `Kaufen (+${formatEuro(r.deltaEuro)})`
                      : isSell
                        ? isCash
                          ? `Umschichten (${formatEuro(r.deltaEuro)})`
                          : `Verkaufen (${formatEuro(r.deltaEuro)})`
                        : 'Halten (±0 €)';
                    return (
                      <div
                        key={`m-row-${r.block.id}`}
                        className="px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-[#efe7dd]">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: r.block.color }}
                            />
                            <span className="truncate">{getShortDisplayName(r.block)}</span>
                          </span>
                          <strong
                            className={`shrink-0 whitespace-nowrap ${
                              isBuy
                                ? STATUS_POSITIVE.text
                                : isSell
                                  ? isCash
                                    ? STATUS_HINT.text
                                    : STATUS_CAUTION.text
                                  : 'text-[#efe7dd]/45'
                            }`}
                          >
                            {actionLabel}
                          </strong>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/70">
                          <span className="whitespace-nowrap">
                            {formatEuro(r.currentEuro)} →{' '}
                            <strong className="text-[#efe7dd]/90">{formatEuro(r.targetEuro)}</strong>
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                              r.needsRebalance ? STATUS_HINT.pill : STATUS_POSITIVE.pill
                            }`}
                          >
                            {r.needsRebalance ? (isCash ? 'Anpassen' : 'Handeln') : 'Passt ✓'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden sm:block overflow-x-auto rounded-xl border border-white/[0.08]">
                  <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-white/[0.09] bg-[#111010] text-left text-[11px] uppercase tracking-wider text-[#efe7dd]/60">
                        <th className="px-4 py-2.5 font-semibold">Asset</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Heute</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Ziel</th>
                        <th className="px-4 py-2.5 text-right font-semibold">5/25-Status</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Order</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] bg-[#141312]">
                      {rows.map((r) => {
                        const isBuy = r.deltaEuro > 50;
                        const isSell = r.deltaEuro < -50;
                        const isCash = isCashBucket(r.block.id);
                        return (
                          <tr key={r.block.id}>
                            <td className="px-4 py-3 text-[#efe7dd] whitespace-nowrap">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: r.block.color }}
                                />
                                {getDisplayName(r.block)}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right text-[#efe7dd]/75 whitespace-nowrap">
                              {formatEuro(r.currentEuro)}
                            </td>
                            <td className="px-4 py-3 text-right text-[#efe7dd]/90 whitespace-nowrap">
                              {formatEuro(r.targetEuro)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                  r.needsRebalance ? STATUS_HINT.pill : STATUS_POSITIVE.pill
                                }`}
                              >
                                {r.needsRebalance ? (isCash ? 'Anpassen' : 'Handeln sinnvoll') : 'Passt ✓'}
                              </span>
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                                isBuy
                                  ? STATUS_POSITIVE.text
                                  : isSell
                                    ? isCash
                                      ? STATUS_HINT.text
                                      : STATUS_CAUTION.text
                                    : 'text-[#efe7dd]/45'
                              }`}
                            >
                              {isBuy
                                ? isCash
                                  ? `Aufstocken (+${formatEuro(r.deltaEuro)})`
                                  : `Kaufen (+${formatEuro(r.deltaEuro)})`
                                : isSell
                                  ? isCash
                                    ? `Umschichten (${formatEuro(r.deltaEuro)})`
                                    : `Verkaufen (${formatEuro(r.deltaEuro)})`
                                  : 'Halten (±0 €)'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Kompakter 5/25-Tipp */}
            <div className="lg:hidden print:hidden flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#111010] px-3 py-2 text-[11px] text-[#efe7dd]/70">
              <span className="min-w-0 truncate">
                <strong className="text-[#efe7dd]/85">5/25-Regel:</strong> 1–2×/Jahr prüfen
              </span>
              <InfoTooltip
                title="Was bedeutet 5/25-Regel?"
                text="Prüfe dein Depot nur 1–2× pro Jahr in Ruhe und handle erst bei einem Status „Handeln“ (ab 5 Prozentpunkten oder relativ 25 % Abweichung)."
              />
            </div>
            <div className="hidden lg:flex print:flex items-start gap-2 rounded-xl border border-white/[0.07] bg-[#111010] px-3.5 py-2.5 text-[11.5px] text-[#efe7dd]/70">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <div className="flex-1 min-w-0 leading-relaxed">
                <strong className="text-[#efe7dd]/90">Tipp 5/25-Regel:</strong> Prüfe dein Depot nur 1–2× pro
                Jahr in Ruhe und handle erst bei einem Status „Handeln sinnvoll“.{' '}
                <InfoTooltip
                  title="Was bedeutet 5/25-Regel?"
                  text="Entweder weicht ein Asset um mindestens 5 Prozentpunkte ab (z. B. 50 % → 55 %) oder relativ um 25 % (z. B. 10 % → 12,5 %)."
                />
              </div>
            </div>

            {isEmergencyLow && (
              <div className="hidden lg:block print:block">
                <CompactWarningBanner
                  tone="caution"
                  summary={`Notgroschen zu niedrig: ${formatEuro(customNotgroschenEuro)} statt ${formatEuro(emergencyTargetEuro)}`}
                  defaultOpenDesktop
                >
                  Mit dieser Aufteilung läge dein Notgroschen bei{' '}
                  <strong className="tabular-nums">{formatEuro(customNotgroschenEuro)}</strong> — unter deinem
                  Ziel von <strong className="tabular-nums">{formatEuro(emergencyTargetEuro)}</strong>.
                </CompactWarningBanner>
              </div>
            )}

            {/* Übernahme-Button + Undo */}
            <div className="wb-no-print flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={customTotalPct !== 100}
                  title={
                    customTotalPct === 100
                      ? 'Ziel-Aufteilung in Tab 01 Fundament übernehmen'
                      : `Erst aktiv bei exakt 100 % Summe (aktuell ${customTotalPct} %)`
                  }
                  onClick={onApplyToFundament}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs sm:text-sm font-semibold transition ${
                    customTotalPct === 100
                      ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd] hover:bg-[#e0937a]/30 cursor-pointer'
                      : 'border-white/10 bg-[#141312] text-[#efe7dd]/40 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <Check className="h-4 w-4 text-[#e0937a]" />
                  <span>Ziel-Aufteilung in Fundament übernehmen</span>
                </button>

                {canUndoApply && (
                  <button
                    type="button"
                    onClick={onUndoApply}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#151413] px-3.5 text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Rückgängig</span>
                  </button>
                )}
              </div>

              {applyMessage && (
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_POSITIVE.text}`}>
                  <Check className="h-3.5 w-3.5" />
                  {applyMessage}
                </span>
              )}
            </div>
          </>
        )}
      </section>

      {/* Einmaliges Abschluss-Band: Vertiefend weiterrechnen */}
      <section className={`wb-no-print hidden lg:block print:block ${SURFACE_LEDGER} p-4 sm:p-5 space-y-3`}>
        <ZoneHeader title="Vertiefend weiterrechnen" className="pt-0" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {footerLinks.map((item) => (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className="group flex min-h-[56px] flex-col justify-between gap-1.5 rounded-xl border border-white/[0.08] bg-[#161514] px-3.5 py-3 text-left transition hover:border-[#e0937a]/35 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-semibold text-[#efe7dd] group-hover:text-[#e0937a] transition">
                  {item.title}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#efe7dd]/45 group-hover:text-[#e0937a] transition" />
              </div>
              <span className="text-[11px] leading-snug text-[#efe7dd]/60">
                {item.desc}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
