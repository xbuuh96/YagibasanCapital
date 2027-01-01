import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  ArrowDown,
  Printer,
  AlertTriangle,
  SlidersHorizontal,
  Check,
  Compass,
  Copy,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import { InfoTooltip } from './InfoTooltip';
import { SyncBadge } from './SyncBadge';
import { CompactWarningBanner } from './CompactWarningBanner';
import { scrollToZoneWithOffset } from './MobileTabHelpers';
import { PrintIpsDocument } from './exports/PrintIpsDocument';
import {
  SURFACE_STAGE,
  SURFACE_CONTROL,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';

export type IpsRebalanceCadence = 'halfyear' | 'yearly';
export type IpsCoolDownHours = 24 | 72;

export interface IpsPillarBreakdownItem {
  id: string;
  label: string;
  currentText: string;
  missingText: string;
  earned: number;
  max: number;
  status: 'ok' | 'partial' | 'open';
  jumpLabel?: string;
  targetTab?: DashboardTabId;
  scrollToId?: string;
  scrollToChapterPrefix?: '01' | '02' | '03' | '04';
  isDefaultNote?: boolean;
}

export interface IpsPillarItem {
  id: string;
  num: string;
  shortLabel: string;
  title: string;
  score: number;
  summaryLine: string;
  isPrefilledHint?: boolean;
  breakdown: readonly IpsPillarBreakdownItem[];
  reason: string;
  nextStep: string;
  targetTab: DashboardTabId;
  jumpLabel: string;
}

export interface IpsGuardrailsState {
  ipsMaxStockPct: number;
  ipsMaxCryptoPct: number;
  ipsRebalanceBandPct: number;
  ipsRebalanceCadence: IpsRebalanceCadence;
  ipsCoolDownHours: IpsCoolDownHours;
  ipsBrokerNote: string;
}

export interface IpsRecentDecisionItem {
  id: string;
  date: string;
  title: string;
  reason: string;
}

export interface IpsSummaryData {
  ownerName: string;
  age: number;
  targetAge: number;
  netWorthEuro: number;
  grossAssetsEuro?: number;
  debtsEuro?: number;
  targetCapitalEuro: number;
  monthlySavingsEuro: number;
  savingsRatePct: number;
  emergencyTargetEuro: number;
  emergencyTargetMonths: number;
  notgroschenPct: number;
  reservePct: number;
  liquidPct: number;
  etfsPct: number;
  stocksPct: number;
  cryptoPct: number;
  stressDropPct: number;
  stressNote: string;
  retireSwrPct: number;
  retireExitAge: number;
  retirePensionAge: number;
  fifoStrategyLabel: string;
  fsaTotalEuro: number;
  fsaLimitEuro: number;
  efDoneCount: number;
  efTotalCount: number;
  manifestSigned: boolean;
  effectiveManifestDate: string;
  manifestPrinciples: readonly { num: string; title: string; text: string }[];
}

export interface IpsSummaryCardProps {
  isUnlocked: boolean;
  pillars: readonly IpsPillarItem[];
  overallScore: number;
  summary: IpsSummaryData;
  guardrails: IpsGuardrailsState;
  recentDecisions?: readonly IpsRecentDecisionItem[];
  onPatchGuardrails: (patch: Partial<IpsGuardrailsState>) => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  onJumpToModulesChapter?: (chapterPrefix: '01' | '02' | '03' | '04') => void;
  onPrintIps: () => void;
  isExportingIpsPdf?: boolean;
}

const fmtEuro = (val: number): string =>
  `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(val))}\u00a0€`;

const fmtCompactK = (val: number): string => {
  const rounded = Math.round(val);
  if (Math.abs(rounded) >= 1_000_000) {
    return `${(rounded / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (Math.abs(rounded) >= 1000) {
    const k = rounded / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1).replace('.', ',')}k`;
  }
  return String(rounded);
};

const fmtPct = (val: number, digits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(val)}\u00a0%`;

const formatDateDE = (iso: string): string => {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
};

const clampNum = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const getScoreTone = (score: number) => {
  if (score >= 80) return STATUS_POSITIVE;
  if (score >= 50) return STATUS_HINT;
  return STATUS_CAUTION;
};

const getScoreBarColor = (score: number): string => {
  if (score >= 80) return '#7ab093';
  if (score >= 50) return '#e0937a';
  return '#c96a61';
};

const scrollToIdWithOffset = (id: string) => {
  scrollToZoneWithOffset(id);
};

interface GuardrailNumberInputProps {
  id: string;
  label: React.ReactNode;
  tooltipTitle: string;
  tooltipText: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}

const GuardrailNumberInput: React.FC<GuardrailNumberInputProps> = ({
  id,
  label,
  tooltipTitle,
  tooltipText,
  value,
  min,
  max,
  onChange,
}) => {
  const [draft, setDraft] = useState<string>(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-1.5">
        <label
          htmlFor={id}
          className="text-[11px] font-medium text-[#efe7dd]/80 leading-snug"
        >
          {label}
        </label>
        <InfoTooltip title={tooltipTitle} text={tooltipText} />
      </div>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          value={draft}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw.trim() === '') return;
            const parsed = Number(raw);
            if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
              onChange(Math.round(parsed));
            }
          }}
          onBlur={() => {
            const parsed = Number(draft);
            const safe = Number.isFinite(parsed)
              ? clampNum(Math.round(parsed), min, max)
              : value;
            setDraft(String(safe));
            if (safe !== value) onChange(safe);
          }}
          className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] pl-3.5 pr-10 text-sm font-semibold text-[#efe7dd] tabular-nums outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs font-semibold text-[#efe7dd]/60"
        >
          %
        </span>
      </div>
      <p className="text-[10.5px] text-[#efe7dd]/50 tabular-nums">
        Korridor: {min}–{max}{'\u00a0'}%
      </p>
    </div>
  );
};

export const IpsSummaryCard: React.FC<IpsSummaryCardProps> = ({
  isUnlocked,
  pillars,
  overallScore,
  summary,
  guardrails,
  recentDecisions = [],
  onPatchGuardrails,
  onNavigateTab,
  onJumpToModulesChapter,
  onPrintIps,
  isExportingIpsPdf = false,
}) => {
  const [selectedPillarId, setSelectedPillarId] = useState<string>(
    () => pillars[0]?.id ?? 'basis'
  );
  const [ipsCopied, setIpsCopied] = useState<boolean>(false);

  const selectedPillar =
    pillars.find((p) => p.id === selectedPillarId) ?? pillars[0];

  const lowestPillar = useMemo(
    () =>
      pillars.reduce(
        (min, p) => (p.score < min.score ? p : min),
        pillars[0]
      ),
    [pillars]
  );

  const bestNextBreakdownItem = useMemo(() => {
    if (!selectedPillar) return null;
    const incomplete = selectedPillar.breakdown.filter((b) => b.earned < b.max);
    if (incomplete.length === 0) return null;
    return incomplete.reduce((best, cur) =>
      cur.max - cur.earned > best.max - best.earned ? cur : best
    );
  }, [selectedPillar]);

  const overallTone = getScoreTone(overallScore);

  const stockExceeded = summary.stocksPct > guardrails.ipsMaxStockPct;
  const cryptoExceeded = summary.cryptoPct > guardrails.ipsMaxCryptoPct;
  const hasAllocWarning = stockExceeded || cryptoExceeded;

  const allocWarningParts: string[] = [];
  if (stockExceeded) {
    allocWarningParts.push(
      `Einzelaktien: ${fmtPct(summary.stocksPct, 0)} > ${fmtPct(guardrails.ipsMaxStockPct, 0)} Limit`
    );
  }
  if (cryptoExceeded) {
    allocWarningParts.push(
      `Krypto: ${fmtPct(summary.cryptoPct, 0)} > ${fmtPct(guardrails.ipsMaxCryptoPct, 0)} Limit`
    );
  }
  const allocWarningSummary = `IPS-Obergrenze überschritten (${allocWarningParts.join(' · ')})`;

  const shortFifoLabel =
    summary.fifoStrategyLabel === 'Mehr-ETF-Splitting'
      ? 'Mehr-ETF'
      : summary.fifoStrategyLabel === 'Teildepot-Übertrag'
        ? 'Teildepot'
        : summary.fifoStrategyLabel === 'Klassisch (1 ETF)'
          ? '1 ETF'
          : summary.fifoStrategyLabel;

  const trimmedStressNote = summary.stressNote.trim();
  const shortStressExcerpt =
    trimmedStressNote.length === 0
      ? 'Noch kein persönlicher Notfallzettel in Tab 08 hinterlegt.'
      : trimmedStressNote.length <= 125
        ? trimmedStressNote
        : `${trimmedStressNote
            .slice(0, 125)
            .replace(/\s+\S*$/, '')
            .replace(
              /(?:\s+(?:und|oder|aber|sowie|aus|in|im|am|an|auf|zu|zum|zur|von|vom|mit|für|bei|nach|vor|über|unter|als|wie|dass|der|die|das|den|dem|des|ein|eine|einer|einem|einen))+$/i,
              ''
            )
            .trimEnd()} …`;

  const cadenceLabel =
    guardrails.ipsRebalanceCadence === 'halfyear'
      ? `ab ±${guardrails.ipsRebalanceBandPct}\u00a0% Abweichung · halbjährlich`
      : `ab ±${guardrails.ipsRebalanceBandPct}\u00a0% Abweichung · jährlich`;

  const displayOwner = summary.ownerName.trim() || 'Persönlicher Anlageplan';

  const allocSegments = useMemo(
    () => [
      { id: 'notgroschen', label: 'Notgroschen', pct: summary.notgroschenPct, color: '#e5dcd0' },
      { id: 'reserve', label: 'Reserve', pct: summary.reservePct, color: '#a89b8d' },
      { id: 'etfs', label: 'ETFs', pct: summary.etfsPct, color: '#e0937a' },
      { id: 'einzelaktien', label: 'Einzelaktien', pct: summary.stocksPct, color: '#c47a63' },
      { id: 'krypto', label: 'Krypto', pct: summary.cryptoPct, color: '#d4b37e' },
    ],
    [
      summary.notgroschenPct,
      summary.reservePct,
      summary.etfsPct,
      summary.stocksPct,
      summary.cryptoPct,
    ]
  );

  // --- IPS als Text in die Zwischenablage kopieren ---
  const handleCopyIpsText = async () => {
    const lines: string[] = [
      `VERBINDLICHE ANLAGESTRATEGIE (IPS) – ${displayOwner.toUpperCase()}`,
      `Stand: ${summary.effectiveManifestDate} · Yagibasan-Score: ${overallScore} %`,
      '',
      '6-SÄULEN-YAGIBASAN-SCORE:',
      ...pillars.map((p) => `• ${p.num} ${p.title}: ${p.score} %`),
      '',
      'RAHMEN- & DEPOTREGELN (TABS 01–11):',
      `• Status & Ziel: ${fmtEuro(summary.netWorthEuro)} → Ziel ${fmtEuro(summary.targetCapitalEuro)} (Alter ${summary.age} → ${summary.targetAge})`,
      `• Monatliches System: ${fmtEuro(summary.monthlySavingsEuro)}/Mt. (${summary.savingsRatePct.toFixed(1).replace('.', ',')} % Sparquote) · Notgroschen-Ziel ${fmtEuro(summary.emergencyTargetEuro)} (${summary.emergencyTargetMonths} Mt.)`,
      `• Ziel-Allokation: Cash ${summary.liquidPct} % (${summary.notgroschenPct} % Notgroschen / ${summary.reservePct} % Reserve) · ETFs ${summary.etfsPct} % · Einzelaktien ${summary.stocksPct} % (max. ${guardrails.ipsMaxStockPct} %) · Krypto ${summary.cryptoPct} % (max. ${guardrails.ipsMaxCryptoPct} %)`,
      `• Rebalancing & Ausführung: ab ±${guardrails.ipsRebalanceBandPct} % Abweichung (${guardrails.ipsRebalanceCadence === 'halfyear' ? 'halbjährlich' : 'jährlich'}, vorrangig über Sparraten) · Cool-down vor Verkauf: ${guardrails.ipsCoolDownHours} Std.${guardrails.ipsBrokerNote.trim() ? ` · Broker/Notiz: ${guardrails.ipsBrokerNote.trim()}` : ''}`,
      `• Crash-Spielregel (−${summary.stressDropPct} %-Test): ${shortStressExcerpt}`,
      `• Entnahme-Plan: ${summary.retireSwrPct.toFixed(1).replace('.', ',')} % Quote · Ausstieg Alter ${summary.retireExitAge} · Gesetzliche Rente ab ${summary.retirePensionAge}`,
      `• Steuer & Nachlass: FIFO-Weg ${summary.fifoStrategyLabel} · FSA ${fmtEuro(summary.fsaTotalEuro)} / ${fmtEuro(summary.fsaLimitEuro)} · Notfall-Ordner ${summary.efDoneCount}/${summary.efTotalCount}`,
      '',
      `INVESTMENT-MANIFEST (${summary.manifestSigned ? `Bestätigt am ${summary.effectiveManifestDate}` : 'Noch nicht bestätigt'}):`,
      ...summary.manifestPrinciples.map((p) => `${p.num}. ${p.title}: ${p.text}`),
    ];

    if (recentDecisions.length > 0) {
      lines.push('', 'JÜNGSTE LEIT-ENTSCHEIDUNGEN:');
      recentDecisions.slice(0, 3).forEach((d) => {
        lines.push(
          `• ${formatDateDE(d.date)} – ${d.title}${d.reason ? `: ${d.reason}` : ''}`
        );
      });
    }

    const text = lines.join('\n');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setIpsCopied(true);
      window.setTimeout(() => setIpsCopied(false), 2200);
    } catch {
      // Fallback still
    }
  };

  // --- SVG 6-Säulen-Hexagon Geometrie (420 × 334, null Clipping auch auf 360px) ---
  const svgW = 420;
  const svgH = 334;
  const cx = 210;
  const cy = 167;
  const maxR = 96;
  const ringLevels = [0.25, 0.5, 0.75, 1];

  const getPoint = (idx: number, radius: number) => {
    const angleRad = ((-90 + idx * 60) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(angleRad),
      y: cy + radius * Math.sin(angleRad),
    };
  };

  const buildPolygonPoints = (radii: number[]): string =>
    radii
      .map((r, idx) => {
        const pt = getPoint(idx, r);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const outerRingPoints = buildPolygonPoints(pillars.map(() => maxR));
  const target80RingPoints = buildPolygonPoints(pillars.map(() => maxR * 0.8));
  const dataRadii = pillars.map((p) =>
    p.score <= 0 ? 6 : Math.max(6, (clampNum(p.score, 0, 100) / 100) * maxR)
  );
  const dataPolygonPoints = buildPolygonPoints(dataRadii);

  const handleBreakdownJump = (item: IpsPillarBreakdownItem) => {
    if (item.scrollToChapterPrefix && onJumpToModulesChapter) {
      onJumpToModulesChapter(item.scrollToChapterPrefix);
    } else if (item.scrollToId) {
      scrollToIdWithOffset(item.scrollToId);
    } else if (item.targetTab) {
      onNavigateTab(item.targetTab);
    } else if (selectedPillar) {
      onNavigateTab(selectedPillar.targetTab);
    }
  };

  const topDecisions = recentDecisions.slice(0, 3);

  return (
    <>
      <div id="ips-hexagon-zone" className="scroll-mt-24 space-y-5">
        {/* ======================== EBENE A: SYMMETRISCHE TOP-REIHE ======================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* A1. LINKS: 6-Säulen-Hexagon + ruhige Legende + 2×3-Auswahl-Grid */}
          <div
            className={`wb-card wb-print-bg-soft order-1 lg:order-1 lg:col-span-5 flex flex-col ${SURFACE_STAGE} p-5 sm:p-6 gap-4`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-[#e0937a]/20 pb-3.5">
              <div>
                <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  Yagibasan-Score · 6 Säulen
                </p>
                <h3 className="wb-print-ink mt-1 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
                  <span>6-Säulen-Hexagon</span>{' '}
                  <span className="inline-block align-middle ml-1">
                    <InfoTooltip
                      title="Yagibasan-Score (0–100 %)"
                      text="Der Yagibasan-Score misst deinen Umsetzungsstand über alle 6 Säulen — kein Bonitäts- oder SCHUFA-Score. Er wertet deine Angaben aus Tabs 01–11 deterministisch aus; der gestrichelte Salbei-Ring markiert die 80-%-Zielzone."
                    />
                  </span>
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${overallTone.pill}`}
              >
                <span>Gesamt: {fmtPct(overallScore, 0)}</span>
              </span>
            </div>

            {/* Minimalistisches Hexagon-SVG ohne Zentrum-KPI (0-%-Punkt ehrlich nah am Ursprung) */}
            <div className="space-y-2">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0b0a0a] px-2 py-2">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  role="img"
                  aria-label={`Yagibasan-Score Hexagon: Gesamt ${overallScore} Prozent über 6 Säulen`}
                  className="mx-auto block w-full max-w-[420px] h-auto select-none"
                >
                  <defs>
                    <radialGradient id="yc-ips-hex-fill" cx="50%" cy="50%" r="58%">
                      <stop offset="0%" stopColor="#f3b69f" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#e0937a" stopOpacity="0.14" />
                    </radialGradient>
                    <filter
                      id="yc-ips-hex-glow"
                      x="-20%"
                      y="-20%"
                      width="140%"
                      height="140%"
                    >
                      <feDropShadow
                        dx="0"
                        dy="0"
                        stdDeviation="3.5"
                        floodColor="#e0937a"
                        floodOpacity="0.32"
                      />
                    </filter>
                  </defs>

                  {/* Äußere mattschwarze Grundfläche (100 %) */}
                  <polygon
                    points={outerRingPoints}
                    fill="#100e0e"
                    stroke="rgba(239,231,221,0.16)"
                    strokeWidth="1.2"
                  />

                  {/* Innere konzentrische Ringe (25 / 50 / 75 %) */}
                  {ringLevels.slice(0, 3).map((lvl) => (
                    <polygon
                      key={lvl}
                      points={buildPolygonPoints(pillars.map(() => maxR * lvl))}
                      fill="none"
                      stroke="rgba(239,231,221,0.11)"
                      strokeWidth="1"
                      strokeDasharray={lvl === 0.5 ? undefined : '2.5 3'}
                    />
                  ))}

                  {/* Gestrichelter 80-%-Zielring in Salbei (#7ab093) */}
                  <polygon
                    points={target80RingPoints}
                    fill="none"
                    stroke="rgba(122,176,147,0.48)"
                    strokeWidth="1.25"
                    strokeDasharray="4 3"
                  />

                  {/* 6 Speichen (aktive Säule hervorgehoben) */}
                  {pillars.map((p, idx) => {
                    const outerPt = getPoint(idx, maxR);
                    const isSelected = selectedPillar?.id === p.id;
                    const spokeColor = getScoreBarColor(p.score);
                    return (
                      <line
                        key={p.id}
                        x1={cx}
                        y1={cy}
                        x2={outerPt.x.toFixed(1)}
                        y2={outerPt.y.toFixed(1)}
                        stroke={isSelected ? spokeColor : 'rgba(239,231,221,0.11)'}
                        strokeOpacity={isSelected ? 0.65 : 1}
                        strokeWidth={isSelected ? 1.7 : 1}
                      />
                    );
                  })}

                  {/* Gefüllte Kupfer-Fläche des echten Reifegrads mit sanftem Glow */}
                  <polygon
                    points={dataPolygonPoints}
                    fill="url(#yc-ips-hex-fill)"
                    stroke="#e0937a"
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                    filter="url(#yc-ips-hex-glow)"
                  />

                  {/* Gut lesbare Skala (25 / 50 / 75 / 100) entlang der oberen Speiche */}
                  {ringLevels.map((lvl) => {
                    const scaleY = cy - maxR * lvl;
                    return (
                      <text
                        key={lvl}
                        x={cx + 5}
                        y={scaleY + 3}
                        fill="rgba(239,231,221,0.46)"
                        fontSize="8.5"
                        fontWeight="600"
                        paintOrder="stroke"
                        stroke="#0b0a0a"
                        strokeWidth="2.5"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {Math.round(lvl * 100)}
                      </text>
                    );
                  })}

                  {/* Feiner geometrischer Ursprungspunkt */}
                  <circle cx={cx} cy={cy} r={2} fill="rgba(239,231,221,0.28)" />

                  {/* Statusfarbige Datenpunkte & klickbare Außen-Labels (labelDist = 117) */}
                  {pillars.map((pillar, idx) => {
                    const dataPt = getPoint(idx, dataRadii[idx]);
                    const vertexPt = getPoint(idx, maxR);
                    const isSelected = selectedPillar?.id === pillar.id;
                    const pointColor = getScoreBarColor(pillar.score);

                    const isTop = idx === 0;
                    const isBottom = idx === 3;
                    const isRight = idx === 1 || idx === 2;
                    const textAnchor: 'middle' | 'start' | 'end' =
                      isTop || isBottom ? 'middle' : isRight ? 'start' : 'end';

                    const labelDist = isTop ? 122 : 117;
                    const labelPt = getPoint(idx, labelDist);
                    const titleY = isTop
                      ? labelPt.y - 11
                      : isBottom
                        ? labelPt.y + 5
                        : labelPt.y - 4;
                    const scoreY = isTop
                      ? labelPt.y + 4
                      : isBottom
                        ? labelPt.y + 20
                        : labelPt.y + 12;

                    return (
                      <g
                        key={pillar.id}
                        onClick={() => setSelectedPillarId(pillar.id)}
                        className="cursor-pointer"
                      >
                        {/* Dezenter Eckpunkt auf dem 100-%-Ring */}
                        <circle
                          cx={vertexPt.x}
                          cy={vertexPt.y}
                          r={isSelected ? 3.2 : 2.1}
                          fill={isSelected ? pointColor : 'rgba(239,231,221,0.24)'}
                        />
                        {/* Fokus-Außenring um den gewählten Datenpunkt */}
                        {isSelected && (
                          <circle
                            cx={dataPt.x}
                            cy={dataPt.y}
                            r={7.5}
                            fill="none"
                            stroke={pointColor}
                            strokeOpacity="0.55"
                            strokeWidth="1.6"
                          />
                        )}
                        {/* Statusfarbiger Datenpunkt (immer exakt auf dataPt — 0 % bleibt ehrlich nah am Ursprung) */}
                        <circle
                          cx={dataPt.x}
                          cy={dataPt.y}
                          r={isSelected ? 5 : 4}
                          fill={pointColor}
                          stroke="#efe7dd"
                          strokeWidth={isSelected ? 1.6 : 1.1}
                        />
                        {/* Großzügige Klickfläche um das Label */}
                        <circle
                          cx={labelPt.x}
                          cy={labelPt.y}
                          r={24}
                          fill="transparent"
                        />
                        <text
                          x={labelPt.x}
                          y={titleY}
                          textAnchor={textAnchor}
                          fill={isSelected ? '#e0937a' : '#efe7dd'}
                          fontSize="11"
                          fontWeight={isSelected ? '700' : '600'}
                        >
                          {pillar.shortLabel}
                        </text>
                        <text
                          x={labelPt.x}
                          y={scoreY}
                          textAnchor={textAnchor}
                          fill={isSelected ? pointColor : 'rgba(239,231,221,0.72)'}
                          fontSize="10.5"
                          fontWeight="700"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {pillar.score}{'\u00a0'}%
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Ruhige 1-Zeilen-Legende direkt unter dem SVG */}
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[#efe7dd]/60">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#7ab093]" />
                  <span>≥ 80{'\u00a0'}% stark</span>
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#e0937a]" />
                  <span>50–79{'\u00a0'}% Ausbau</span>
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#c96a61]" />
                  <span>&lt; 50{'\u00a0'}% Fokus</span>
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className="inline-block w-3 border-t border-dashed border-[#7ab093]"
                  />
                  <span>80-%-Ziel</span>
                </span>
              </div>
            </div>

            {/* Mobil & Tablet (< lg): kompakter divide-y-Block statt 6 Einzelkarten */}
            <div
              className="lg:hidden mt-auto divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/[0.08] bg-[#141312]"
              role="list"
              aria-label="6 Säulen des Yagibasan-Scores"
            >
              {pillars.map((pillar) => {
                const isSelected = selectedPillar?.id === pillar.id;
                const tone = getScoreTone(pillar.score);
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setSelectedPillarId(pillar.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[42px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#e0937a]/[0.10] shadow-[inset_2px_0_0_#e0937a]'
                        : 'hover:bg-[#191614]'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#efe7dd] whitespace-nowrap">
                      <span className="text-[#e0937a] mr-1.5 tabular-nums">
                        {pillar.num}
                      </span>
                      {pillar.shortLabel}
                    </span>
                    <span className="flex items-center gap-2.5 shrink-0">
                      <span className={`text-xs font-bold tabular-nums whitespace-nowrap ${tone.text}`}>
                        {fmtPct(pillar.score, 0)}
                      </span>
                      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-white/[0.08] shrink-0">
                        <span
                          className="block h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(pillar.score > 0 ? 4 : 0, pillar.score)}%`,
                            backgroundColor: getScoreBarColor(pillar.score),
                          }}
                        />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop (lg+): unverändertes 2×3-Auswahl-Grid */}
            <div
              className="hidden lg:grid lg:grid-cols-2 gap-2 mt-auto"
              role="list"
              aria-label="6 Säulen des Yagibasan-Scores"
            >
              {pillars.map((pillar) => {
                const isSelected = selectedPillar?.id === pillar.id;
                const tone = getScoreTone(pillar.score);
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setSelectedPillarId(pillar.id)}
                    aria-pressed={isSelected}
                    className={`w-full min-h-[48px] rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-[#e0937a]/60 bg-[#e0937a]/[0.10]'
                        : 'border-white/[0.08] bg-[#141312] hover:border-[#e0937a]/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                        <span className="text-[#e0937a] mr-1.5 tabular-nums">
                          {pillar.num}
                        </span>
                        {pillar.shortLabel}
                      </span>
                      <span className={`font-bold tabular-nums shrink-0 ${tone.text}`}>
                        {fmtPct(pillar.score, 0)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(pillar.score > 0 ? 3 : 0, pillar.score)}%`,
                          backgroundColor: getScoreBarColor(pillar.score),
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* A2. RECHTS: Verbindliche Anlagestrategie (IPS) */}
          <div
            className={`wb-card wb-print-bg-soft order-3 lg:order-2 lg:col-span-7 flex flex-col ${SURFACE_CONTROL} p-5 sm:p-6 gap-4`}
          >
            {/* Aufgeräumter 4-Zeilen-Header über volle Breite (kein xl:flex-row Quetschen!) */}
            <div className="flex flex-col gap-3 border-b border-white/[0.09] pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  Investment Policy Statement · Live aus Tabs 01–12
                </p>
                <SyncBadge
                  mode="live"
                  sourceLabel="Live aus mehreren Bereichen"
                  detail="01 Fundament · 08 Stresstest · 10 Entnahme & Rente · 11 Steuern & FIFO · 12 Vermächtnis"
                />
              </div>

              <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd] leading-tight">
                <span>Verbindliche Anlagestrategie (IPS)</span>{' '}
                <span className="inline-block align-middle ml-1">
                  <InfoTooltip
                    title="Verbindliche Anlagestrategie (IPS)"
                    text="Bündelt deine wichtigsten Kennzahlen und Spielregeln automatisch auf einem Blatt, damit du in ruhigen wie turbulenten Marktphasen nach klaren Grundsätzen statt nach Schlagzeilen handelst."
                  />
                </span>
              </h3>

              <p className="wb-print-muted text-xs text-[#efe7dd]/65 leading-relaxed">
                Automatisch befüllt aus deinem gesamten Dashboard – ergänzt um deine 4
                persönlichen Grundsätze.
              </p>

              <div className="wb-no-print grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center lg:gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={onPrintIps}
                  disabled={isExportingIpsPdf}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a] bg-[#e0937a] px-3 lg:px-4 py-2 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] hover:border-[#efe7dd] transition cursor-pointer whitespace-nowrap disabled:opacity-70 disabled:cursor-wait"
                >
                  {isExportingIpsPdf ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      <span>PDF wird erstellt …</span>
                    </>
                  ) : (
                    <>
                      <Printer className="h-4 w-4 shrink-0" />
                      <span className="lg:hidden">IPS &amp; PDF</span>
                      <span className="hidden lg:inline">IPS &amp; Manifest drucken / PDF</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyIpsText}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 lg:px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    ipsCopied
                      ? STATUS_POSITIVE.pill
                      : 'border-white/[0.12] bg-[#100f0f] text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#e0937a]'
                  }`}
                >
                  {ipsCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span className="lg:hidden">Kopiert ✓</span>
                      <span className="hidden lg:inline">IPS kopiert ✓</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                      <span className="lg:hidden">Text kopieren</span>
                      <span className="hidden lg:inline">IPS als Text kopieren</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Aufgewertetes Summary-Raster (Mobil kompaktes 2-Spalten-Tear-Sheet) */}
            <div className="grid grid-cols-2 gap-2.5 lg:gap-3 tabular-nums flex-1 content-between">
              {/* 1. Status & Ziel */}
              <div className={`${SURFACE_RULE} p-3 lg:p-3.5 space-y-0.5 lg:space-y-1`}>
                <p className="text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.14em] lg:tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
                  Status &amp; Ziel
                </p>
                <p className="lg:hidden text-[13px] font-semibold text-[#efe7dd] leading-snug whitespace-nowrap">
                  {fmtCompactK(summary.netWorthEuro)} → {fmtCompactK(summary.targetCapitalEuro)}{'\u00a0'}€
                </p>
                <p className="hidden lg:block text-sm font-semibold text-[#efe7dd] leading-snug">
                  {displayOwner} · {fmtEuro(summary.netWorthEuro)} → Ziel{' '}
                  {fmtEuro(summary.targetCapitalEuro)}
                </p>
                <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 whitespace-nowrap">
                  <span className="lg:hidden">
                    A{summary.age} → A{summary.targetAge}
                  </span>
                  <span className="hidden lg:inline">
                    Alter {summary.age} · Zielalter {summary.targetAge}
                  </span>
                </p>
              </div>

              {/* 2. Monatliches System */}
              <div className={`${SURFACE_RULE} p-3 lg:p-3.5 space-y-0.5 lg:space-y-1`}>
                <p className="text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.14em] lg:tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
                  <span className="lg:hidden">Monatl. System</span>
                  <span className="hidden lg:inline">Monatliches System</span>
                </p>
                <p className="lg:hidden text-[13px] font-semibold text-[#efe7dd] leading-snug whitespace-nowrap">
                  {fmtEuro(summary.monthlySavingsEuro)} · {fmtPct(summary.savingsRatePct, 1)}
                </p>
                <p className="hidden lg:block text-sm font-semibold text-[#efe7dd] leading-snug">
                  {fmtEuro(summary.monthlySavingsEuro)}/Mt. (
                  {fmtPct(summary.savingsRatePct, 1)} Sparquote)
                </p>
                <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 whitespace-nowrap">
                  <span className="lg:hidden">
                    NG-Ziel {fmtEuro(summary.emergencyTargetEuro)}
                  </span>
                  <span className="hidden lg:inline">
                    Notgroschen-Ziel {fmtEuro(summary.emergencyTargetEuro)} (
                    {summary.emergencyTargetMonths} Mt.)
                  </span>
                </p>
              </div>

              {/* 3. Ziel-Allokation (Kern & Risiko) mit 5-Segment-Balken & 5-Punkt-Legende */}
              <div className={`${SURFACE_RULE} col-span-2 p-3 lg:p-3.5 space-y-2 lg:space-y-2.5`}>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.14em] lg:tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
                    <span className="lg:hidden">Ziel-Allokation</span>
                    <span className="hidden lg:inline">Ziel-Allokation (Kern &amp; Risiko)</span>
                  </p>
                  <span className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/60 whitespace-nowrap">
                    {summary.notgroschenPct}/{summary.reservePct}/
                    {summary.etfsPct}/{summary.stocksPct}/{summary.cryptoPct}
                    {'\u00a0'}%
                  </span>
                </div>

                {/* Ruhiger 5-Segment-Balken */}
                <div
                  role="img"
                  aria-label={`Ziel-Allokation: ${allocSegments
                    .map((s) => `${s.label} ${s.pct} Prozent`)
                    .join(', ')}`}
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06] gap-px"
                >
                  {allocSegments.map((seg) =>
                    seg.pct > 0 ? (
                      <div
                        key={seg.id}
                        title={`${seg.label}: ${seg.pct} %`}
                        style={{
                          width: `${seg.pct}%`,
                          backgroundColor: seg.color,
                        }}
                        className="h-full transition-all duration-300"
                      />
                    ) : null
                  )}
                </div>

                {/* Kompakte 5-Punkt-Legende */}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] lg:text-[11px] text-[#efe7dd]/75">
                  {allocSegments.map((seg) => (
                    <span
                      key={seg.id}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>
                        {seg.label}{' '}
                        <strong className="text-[#efe7dd] font-semibold">
                          {fmtPct(seg.pct, 0)}
                        </strong>
                      </span>
                    </span>
                  ))}
                </div>

                {hasAllocWarning && (
                  <CompactWarningBanner
                    tone="hint"
                    summary={allocWarningSummary}
                  >
                    <div className="space-y-0.5">
                      {stockExceeded && (
                        <p>
                          <strong>Obergrenzen-Hinweis Einzelaktien:</strong> Dein
                          Ziel-Anteil von {fmtPct(summary.stocksPct, 0)} liegt über
                          deiner IPS-Obergrenze von max.{' '}
                          {fmtPct(guardrails.ipsMaxStockPct, 0)}.
                        </p>
                      )}
                      {cryptoExceeded && (
                        <p>
                          <strong>Obergrenzen-Hinweis Krypto:</strong> Dein Ziel-Anteil
                          von {fmtPct(summary.cryptoPct, 0)} liegt über deiner
                          IPS-Obergrenze von max.{' '}
                          {fmtPct(guardrails.ipsMaxCryptoPct, 0)}.
                        </p>
                      )}
                    </div>
                  </CompactWarningBanner>
                )}
              </div>

              {/* 4. Crash-Spielregel (Tab 08) mit wortgrenzensauberer Kürzung */}
              <div className={`${SURFACE_RULE} p-3 lg:p-3.5 space-y-0.5 lg:space-y-1`}>
                <p className="text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.14em] lg:tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
                  <span className="lg:hidden">Crash-Regel</span>
                  <span className="hidden lg:inline">Crash-Spielregel (Tab 08)</span>
                </p>
                <p className="lg:hidden text-[13px] font-semibold text-[#efe7dd] whitespace-nowrap">
                  {'\u2212'}{fmtPct(summary.stressDropPct, 0)} · {guardrails.ipsCoolDownHours}{'\u00a0'}Std.
                </p>
                <p className="hidden lg:block text-sm font-semibold text-[#efe7dd]">
                  {'\u2212'}
                  {fmtPct(summary.stressDropPct, 0)}-Test · Cool-down:{' '}
                  {guardrails.ipsCoolDownHours}{'\u00a0'}Std.
                </p>
                <p className="hidden lg:block text-[11px] leading-snug text-[#efe7dd]/65">
                  „{shortStressExcerpt}“
                </p>
                <p className="lg:hidden text-[10.5px] text-[#efe7dd]/55 whitespace-nowrap">
                  Tab 08 · Cool-down
                </p>
              </div>

              {/* 5. Entnahme-Plan (Tab 10) — ohne Rebalancing-Zusatz */}
              <div className={`${SURFACE_RULE} p-3 lg:p-3.5 space-y-0.5 lg:space-y-1`}>
                <p className="text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.14em] lg:tracking-[0.16em] text-[#e0937a] whitespace-nowrap">
                  <span className="lg:hidden">Entnahme-Plan</span>
                  <span className="hidden lg:inline">Entnahme-Plan (Tab 10)</span>
                </p>
                <p className="lg:hidden text-[13px] font-semibold text-[#efe7dd] whitespace-nowrap">
                  {fmtPct(summary.retireSwrPct, 1)} · A{summary.retireExitAge}
                </p>
                <p className="hidden lg:block text-sm font-semibold text-[#efe7dd]">
                  {fmtPct(summary.retireSwrPct, 1)} Quote · Ausstieg{' '}
                  {summary.retireExitAge}
                </p>
                <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 whitespace-nowrap">
                  <span className="lg:hidden">
                    Rente ab A{summary.retirePensionAge}
                  </span>
                  <span className="hidden lg:inline">
                    Gesetzliche Rente ab Alter {summary.retirePensionAge}
                  </span>
                </p>
              </div>

              {/* 6. Steuer, Nachlass & Rebalancing */}
              <div className="col-span-2 space-y-2">
                {/* Mobil (< lg): 2-Spalten-Paar + 1 ruhige Fußzeile */}
                <div className="lg:hidden grid grid-cols-2 gap-2.5">
                  <div className={`${SURFACE_RULE} p-3 space-y-0.5`}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
                      FIFO-Weg
                    </p>
                    <p className="text-[13px] font-semibold text-[#efe7dd] whitespace-nowrap">
                      {shortFifoLabel}
                    </p>
                  </div>
                  <div className={`${SURFACE_RULE} p-3 space-y-0.5`}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
                      FSA verteilt
                    </p>
                    <p className="text-[13px] font-semibold text-[#efe7dd] whitespace-nowrap">
                      {new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(summary.fsaTotalEuro))}{'\u00a0'}/{'\u00a0'}{fmtEuro(summary.fsaLimitEuro)}
                    </p>
                  </div>
                </div>

                {/* Desktop (lg+): unveränderte 3 Mini-Kacheln */}
                <div className="hidden lg:grid lg:grid-cols-3 gap-2.5">
                  <div className={`${SURFACE_RULE} p-3 space-y-1`}>
                    <p className="flex items-center justify-between gap-1.5 whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                      <span>FIFO-WEG</span>
                      <span className="text-[9px] font-medium normal-case tracking-normal text-[#efe7dd]/45">
                        Tab 11
                      </span>
                    </p>
                    <p className="text-xs sm:text-[13px] font-semibold text-[#efe7dd]">
                      {summary.fifoStrategyLabel}
                    </p>
                  </div>

                  <div className={`${SURFACE_RULE} p-3 space-y-1`}>
                    <p className="flex items-center justify-between gap-1.5 whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                      <span>FSA VERTEILT</span>
                      <span className="text-[9px] font-medium normal-case tracking-normal text-[#efe7dd]/45">
                        Tab 11
                      </span>
                    </p>
                    <p className="text-xs sm:text-[13px] font-semibold text-[#efe7dd] whitespace-nowrap">
                      {fmtEuro(summary.fsaTotalEuro)} / {fmtEuro(summary.fsaLimitEuro)}
                    </p>
                  </div>

                  <div className={`${SURFACE_RULE} p-3 space-y-1`}>
                    <p className="flex items-center justify-between gap-1.5 whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                      <span>NOTFALL-ORDNER</span>
                      <span className="text-[9px] font-medium normal-case tracking-normal text-[#efe7dd]/45">
                        Tab 12
                      </span>
                    </p>
                    <p
                      className={`text-xs sm:text-[13px] font-semibold ${
                        summary.efTotalCount > 0 &&
                        summary.efDoneCount === summary.efTotalCount
                          ? STATUS_POSITIVE.text
                          : 'text-[#efe7dd]'
                      }`}
                    >
                      {summary.efDoneCount} / {summary.efTotalCount} erledigt
                    </p>
                  </div>
                </div>

                {/* Mobil (< lg): 1 ruhige Tear-Sheet-Fußzeile */}
                <div className="lg:hidden flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-xl border border-white/[0.06] bg-[#121110] px-3 py-1.5 text-[10.5px] text-[#efe7dd]/65">
                  <span className="leading-snug">
                    Notfall-Ordner:{' '}
                    <strong className="text-[#efe7dd]/90 font-semibold whitespace-nowrap">
                      {summary.efDoneCount}/{summary.efTotalCount}
                    </strong>
                    {' · '}
                    Rebalancing:{' '}
                    <strong className="text-[#efe7dd]/90 font-semibold whitespace-nowrap">
                      ±{guardrails.ipsRebalanceBandPct}{'\u00a0'}% ·{' '}
                      {guardrails.ipsRebalanceCadence === 'halfyear' ? 'halbj.' : 'jährlich'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToIdWithOffset('ips-guardrails-zone')}
                    className="wb-no-print inline-flex min-h-[36px] shrink-0 items-center gap-1 text-[10.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
                  >
                    <span>4 Grundsätze</span>
                    <ArrowDown className="h-3 w-3 shrink-0" />
                  </button>
                </div>

                {/* Desktop (lg+): unveränderte Meta-Zeile */}
                <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#121110] px-3.5 py-1 text-[11px] text-[#efe7dd]/65">
                  <span>
                    Rebalancing:{' '}
                    <strong className="text-[#efe7dd]/90 font-semibold">
                      {cadenceLabel}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToIdWithOffset('ips-guardrails-zone')}
                    className="wb-no-print inline-flex min-h-[44px] -my-1 items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
                  >
                    <span>4 Grundsätze unten</span>
                    <ArrowDown className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* EBENE B: VOLLE BREITE — DETAILLIERTES PUNKTEKONTO (auf Mobil direkt unter den 6 Säulen-Buttons!) */}
          {selectedPillar && (
            <div
              className={`wb-card wb-print-bg-soft order-2 lg:order-3 lg:col-span-12 ${SURFACE_STAGE} p-5 sm:p-6 space-y-4`}
            >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-white/[0.08] pb-3.5">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  <h4 className="font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                    <span className="text-[#e0937a] mr-1.5">{selectedPillar.num} ·</span>
                    {selectedPillar.title}
                  </h4>
                  <span className="text-xs font-bold text-[#efe7dd]">
                    {selectedPillar.score} / 100 Pkt.
                  </span>
                  {selectedPillar.score >= 100 ? (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${STATUS_POSITIVE.pill}`}
                    >
                      Vollständig ✓
                    </span>
                  ) : (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${getScoreTone(selectedPillar.score).pill}`}
                    >
                      Noch {100 - selectedPillar.score} Pkt. offen
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                  {selectedPillar.summaryLine}
                </p>
              </div>

              {lowestPillar && (
                <button
                  type="button"
                  onClick={() => setSelectedPillarId(lowestPillar.id)}
                  title={
                    selectedPillar.id === lowestPillar.id
                      ? `Größte Lücke (${lowestPillar.num} · ${lowestPillar.title}) ist bereits geöffnet`
                      : `Zu ${lowestPillar.num} · ${lowestPillar.title} (${lowestPillar.score} %) wechseln`
                  }
                  className={`wb-no-print inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                    selectedPillar.id === lowestPillar.id
                      ? 'border-white/[0.10] bg-[#141312] text-[#efe7dd]/60 opacity-45 cursor-default'
                      : 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] cursor-pointer'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Größte Lücke öffnen</span>
                </button>
              )}
            </div>

            {selectedPillar.isPrefilledHint && (
              <p
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-snug ${STATUS_HINT.box}`}
              >
                Hinweis: Einzelne Standardwerte aus dem Beispiel-Profil zählen bereits mit –
                prüfe sie mit deinen eigenen Zahlen.
              </p>
            )}

            {/* Mobil & Tablet (< lg): 1 kompakter divide-y-Block */}
            <div className="lg:hidden divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/[0.08] bg-[#131211]">
              {selectedPillar.breakdown.map((item) => {
                const dotSymbol =
                  item.status === 'ok' ? '●' : item.status === 'partial' ? '◐' : '○';
                const dotColorClass =
                  item.status === 'ok'
                    ? STATUS_POSITIVE.text
                    : item.status === 'partial'
                      ? STATUS_HINT.text
                      : STATUS_CAUTION.text;

                return (
                  <div key={item.id} className="px-3.5 py-2.5 space-y-1">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 text-xs leading-none shrink-0 ${dotColorClass}`}
                        >
                          {dotSymbol}
                        </span>
                        <span className="font-semibold text-[#efe7dd] leading-snug">
                          {item.label}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 font-bold tabular-nums text-[11px] whitespace-nowrap ${dotColorClass}`}
                      >
                        {item.earned} / {item.max}{'\u00a0'}Pkt.
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-2 pl-4">
                      <div className="min-w-0 space-y-0.5 text-[11px] leading-snug">
                        <p className="text-[#efe7dd]/65 tabular-nums">
                          Ist: {item.currentText}
                        </p>
                        {item.earned < item.max && (
                          <p className="text-[#efe7dd]/55">
                            <span className="font-semibold text-[#d8a47f]">Fehlt noch:</span>{' '}
                            {item.missingText}
                          </p>
                        )}
                      </div>

                      {item.earned < item.max && item.jumpLabel ? (
                        <button
                          type="button"
                          onClick={() => handleBreakdownJump(item)}
                          className="wb-no-print inline-flex min-h-[36px] shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
                        >
                          <span>{item.jumpLabel}</span>
                          {item.scrollToId === 'ips-guardrails-zone' ? (
                            <ArrowDown className="h-3 w-3 shrink-0" />
                          ) : (
                            <ArrowRight className="h-3 w-3 shrink-0" />
                          )}
                        </button>
                      ) : item.earned >= item.max ? (
                        <span className="shrink-0 text-[10.5px] font-medium text-[#7ab093]/80 whitespace-nowrap">
                          Erfüllt ✓
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}

              {/* 1-Zeilen-Fußzeile innerhalb derselben Karte */}
              <div className="wb-no-print flex items-center justify-between gap-2 bg-[#151210] px-3.5 py-2 text-xs">
                {bestNextBreakdownItem ? (
                  <>
                    <span className="text-[#efe7dd]/75 tabular-nums truncate">
                      <strong className="text-[#efe7dd]">Nächster Schritt:</strong>{' '}
                      +{bestNextBreakdownItem.max - bestNextBreakdownItem.earned}{'\u00a0'}Pkt.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleBreakdownJump(bestNextBreakdownItem)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
                    >
                      <span>{bestNextBreakdownItem.jumpLabel ?? selectedPillar.jumpLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(selectedPillar.targetTab)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-[11.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
                  >
                    <Compass className="h-3.5 w-3.5 shrink-0" />
                    <span>{selectedPillar.jumpLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {/* Desktop (lg+): unverändertes Kriterien-Raster */}
            <div
              className={`hidden lg:grid gap-2.5 ${
                selectedPillar.breakdown.length === 3
                  ? 'md:grid-cols-3'
                  : 'md:grid-cols-2'
              }`}
            >
              {selectedPillar.breakdown.map((item, idx) => {
                const isLastOddInTwoCol =
                  selectedPillar.breakdown.length !== 3 &&
                  selectedPillar.breakdown.length % 2 === 1 &&
                  idx === selectedPillar.breakdown.length - 1;
                const dotSymbol =
                  item.status === 'ok' ? '●' : item.status === 'partial' ? '◐' : '○';
                const dotColorClass =
                  item.status === 'ok'
                    ? STATUS_POSITIVE.text
                    : item.status === 'partial'
                      ? STATUS_HINT.text
                      : STATUS_CAUTION.text;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border border-white/[0.07] bg-[#131211] px-3.5 py-3 flex flex-col justify-between gap-2 ${
                      isLastOddInTwoCol ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5 text-xs">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 text-xs leading-none shrink-0 ${dotColorClass}`}
                        >
                          {dotSymbol}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-[#efe7dd] leading-snug">
                              {item.label}
                            </p>
                            {item.isDefaultNote && (
                              <span
                                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${STATUS_HINT.pill}`}
                              >
                                Standardwert
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                            Ist: {item.currentText}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-bold tabular-nums text-[11px] whitespace-nowrap ${dotColorClass}`}
                      >
                        {item.earned} / {item.max}{'\u00a0'}Pkt.
                      </span>
                    </div>

                    {item.earned < item.max ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pl-4 pt-1 border-t border-white/[0.05]">
                        <p className="text-[11px] leading-snug text-[#efe7dd]/70">
                          <strong className="text-[#d8a47f]">Fehlt noch:</strong>{' '}
                          {item.missingText}
                        </p>
                        {item.jumpLabel && (
                          <button
                            type="button"
                            onClick={() => handleBreakdownJump(item)}
                            className="wb-no-print self-start sm:self-center inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                          >
                            {item.scrollToId === 'ips-guardrails-zone' ? (
                              <ArrowDown className="h-3 w-3 shrink-0" />
                            ) : (
                              <ArrowRight className="h-3 w-3 shrink-0" />
                            )}
                            <span>{item.jumpLabel}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="pl-4 pt-1 border-t border-white/[0.05]">
                        <span className="text-[11px] font-medium text-[#7ab093]/75">
                          Erfüllt ✓
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop (lg+): Empfohlener nächster Klick */}
            {bestNextBreakdownItem ? (
              <div className="hidden lg:flex wb-no-print flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e0937a]/25 bg-[#151210] px-3.5 py-2.5">
                <span className="text-xs text-[#efe7dd]/75 tabular-nums">
                  <strong className="text-[#efe7dd]">Empfohlener nächster Klick:</strong>{' '}
                  +{bestNextBreakdownItem.max - bestNextBreakdownItem.earned}{'\u00a0'}Pkt. möglich
                </span>
                <button
                  type="button"
                  onClick={() => handleBreakdownJump(bestNextBreakdownItem)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {bestNextBreakdownItem.jumpLabel ?? selectedPillar.jumpLabel}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            ) : (
              <div className="hidden lg:block wb-no-print pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateTab(selectedPillar.targetTab);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" />
                  <span>{selectedPillar.jumpLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            )}
          </div>
        )}
        </div>

        {/* ======================== EBENE C: VOLLE BREITE — 4 PERSÖNLICHE IPS-LEITPLANKEN ======================== */}
        <div
          id="ips-guardrails-zone"
          className={`wb-card wb-print-bg-soft scroll-mt-24 ${SURFACE_CONTROL} p-5 sm:p-6 space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#e0937a] shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold uppercase tracking-[0.16em] text-[#efe7dd]">
                Deine 4 persönlichen IPS-Grundsätze
              </h4>
            </div>
            <span className="text-[11px] text-[#efe7dd]/55">
              Live im Regel- &amp; Druckblatt
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4 items-start">
            {/* 1. Max. Einzelaktien-Anteil */}
            <GuardrailNumberInput
              id="ips-max-stock-pct"
              label={
                <>
                  <span className="lg:hidden">Max. Einzelaktien</span>
                  <span className="hidden lg:inline">Max. Einzelaktien-Anteil (%)</span>
                </>
              }
              tooltipTitle="Obergrenze Einzelaktien"
              tooltipText="Deckelt dein Konzentrationsrisiko in einzelnen Unternehmen gegenüber deinem breit gestreuten ETF-Kern (Empfehlungs-Korridor 10–50 %)."
              value={guardrails.ipsMaxStockPct}
              min={10}
              max={50}
              onChange={(v) => onPatchGuardrails({ ipsMaxStockPct: v })}
            />

            {/* 2. Max. Krypto-Anteil */}
            <GuardrailNumberInput
              id="ips-max-crypto-pct"
              label={
                <>
                  <span className="lg:hidden">Max. Krypto</span>
                  <span className="hidden lg:inline">Max. Krypto-Anteil (%)</span>
                </>
              }
              tooltipTitle="Obergrenze Krypto"
              tooltipText="Begrenzt hochvolatile digitale Assets auf einen Anteil, dessen starke Kursschwankungen deinen Gesamtplan nicht gefährden (0–30 %)."
              value={guardrails.ipsMaxCryptoPct}
              min={0}
              max={30}
              onChange={(v) => onPatchGuardrails({ ipsMaxCryptoPct: v })}
            />

            {/* 3. Rebalancing-Regel (Band & Rhythmus) */}
            <div className="col-span-2 lg:col-span-1 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#efe7dd]/80">
                  Rebalancing-Regel
                </span>
                <InfoTooltip
                  title="Abweichungsschwelle & Prüfrhythmus"
                  text="Bestimmt deine absolute Abweichungsschwelle (±3 %, ±5 % oder ±10 % – live gekoppelt mit dem Sparraten-Verteiler in Zone 04 · Sparraten) sowie deinen festen Prüftermin pro Jahr oder Halbjahr."
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {([3, 5, 10] as const).map((band) => {
                  const active = guardrails.ipsRebalanceBandPct === band;
                  return (
                    <button
                      key={band}
                      type="button"
                      onClick={() =>
                        onPatchGuardrails({ ipsRebalanceBandPct: band })
                      }
                      aria-pressed={active}
                      className={`flex min-h-[44px] items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                      }`}
                    >
                      ±{band}{'\u00a0'}%
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'yearly' as const, label: 'Jährlich' },
                    { id: 'halfyear' as const, label: 'Halbjährlich' },
                  ] as const
                ).map((opt) => {
                  const active = guardrails.ipsRebalanceCadence === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onPatchGuardrails({ ipsRebalanceCadence: opt.id })
                      }
                      aria-pressed={active}
                      className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && (
                        <Check className="h-3.5 w-3.5 text-[#e0937a] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Bedenkzeit vor Verkauf */}
            <div className="col-span-2 lg:col-span-1 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-[#efe7dd]/80">
                  Bedenkzeit vor Verkauf
                </span>
                <InfoTooltip
                  title="Cool-down vor ungeplanten Verkäufen"
                  text="Schützt vor impulsiven Entscheidungen nach Schlagzeilen oder Kursrücksetzern: Zwischen Impuls und Verkaufsorder liegt immer eine feste Mindest-Schlafpause."
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([24, 72] as const).map((hrs) => {
                  const active = guardrails.ipsCoolDownHours === hrs;
                  return (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => onPatchGuardrails({ ipsCoolDownHours: hrs })}
                      aria-pressed={active}
                      className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                          : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span>{hrs} Std.</span>
                      {active && (
                        <Check className="h-3.5 w-3.5 text-[#e0937a] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/50">
                Verbindliche Mindestpause vor jedem außerplanmäßigen Verkauf.
              </p>
            </div>
          </div>

          {/* Volle Breite: Haupt-Broker / Ausführungs-Notiz */}
          <div className="w-full pt-1">
            <label
              htmlFor="ips-broker-note"
              className="block text-[11px] font-medium text-[#efe7dd]/75"
            >
              Haupt-Broker / Ausführungs-Notiz (optional)
            </label>
            <input
              id="ips-broker-note"
              type="text"
              maxLength={140}
              placeholder="z. B. ING · Sparplan am 2."
              value={guardrails.ipsBrokerNote}
              onChange={(e) => onPatchGuardrails({ ipsBrokerNote: e.target.value })}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] px-3.5 text-xs text-[#efe7dd] outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25"
            />
          </div>
        </div>
      </div>

      {/* EIGENES 1-SEITEN-A4-PORTAL FÜR DEN IPS-DRUCK (Quiet-Luxury Urkunde mit Vektor-Logo) */}
      <PrintIpsDocument
        isUnlocked={isUnlocked}
        pillars={pillars}
        overallScore={overallScore}
        summary={summary}
        guardrails={guardrails}
        recentDecisions={recentDecisions}
      />
    </>
  );
};

export default IpsSummaryCard;
