import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import { formatEuroDe, formatPctDe } from './portfolioFormatters';

export type DistributionPerspective = 'typ' | 'positionen' | 'waehrung' | 'depot';

export const DIST_PALETTE = [
  '#e0937a', // ETFs / Kupfer
  '#d4bc94', // US-Aktien / Warmes Champagner-Sand
  '#7c98ad', // EU-Aktien / Schieferblau
  '#6fb896', // Krypto / Gedämpftes Salbei
  '#c49e58', // Edelmetalle / Gedämpftes Gold
  '#8a817c', // Reserve / Warmes Taupe
] as const;

export interface DistributionBucketItem {
  id: string;
  label: string;
  sublabel?: string;
  color: string;
  value: number;
  pct: number;
}

export interface PortfolioDistributionPanelProps {
  typeBuckets: DistributionBucketItem[];
  positionBuckets: DistributionBucketItem[];
  currencyBuckets: DistributionBucketItem[];
  accountBuckets: DistributionBucketItem[];
}

const PERSPECTIVES: readonly { id: DistributionPerspective; label: string }[] = [
  { id: 'typ', label: 'Typ' },
  { id: 'positionen', label: 'Positionen' },
  { id: 'waehrung', label: 'Währung' },
  { id: 'depot', label: 'Depot' },
];

export const PortfolioDistributionPanel: React.FC<
  PortfolioDistributionPanelProps
> = ({ typeBuckets, positionBuckets, currencyBuckets, accountBuckets }) => {
  const [perspective, setPerspective] = useState<DistributionPerspective>('typ');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [showEmpty, setShowEmpty] = useState<boolean>(false);
  const [showAllPos, setShowAllPos] = useState<boolean>(false);

  const {
    visibleActive,
    emptyBuckets,
    totalVal,
    summaryPrefix,
    summaryTokens,
    noteLine,
  } = useMemo(() => {
    const source =
      perspective === 'typ'
        ? typeBuckets
        : perspective === 'positionen'
          ? positionBuckets
          : perspective === 'waehrung'
            ? currencyBuckets
            : accountBuckets;

    const positive = [...source]
      .filter((b) => b.value > 0)
      .sort((a, b) => b.value - a.value);
    const empty = source.filter((b) => b.value <= 0);
    const total = positive.reduce((s, b) => s + b.value, 0);

    let displayPositive = positive;
    if (perspective === 'positionen' && !showAllPos && positive.length > 6) {
      const topSix = positive.slice(0, 6);
      const rest = positive.slice(6);
      const restVal = rest.reduce((s, b) => s + b.value, 0);
      displayPositive = [
        ...topSix,
        {
          id: '__other_positions__',
          label: `Sonstige (${rest.length})`,
          color: '#8a817c',
          value: restVal,
          pct: total > 0 ? (restVal / total) * 100 : 0,
        },
      ];
    }

    let prefix = '';
    let tokens: string[] = [];
    if (positive.length > 0) {
      const top1 = positive[0];
      if (perspective === 'positionen') {
        const top3Pct = positive.slice(0, 3).reduce((s, b) => s + b.pct, 0);
        prefix = 'Top-Position:';
        tokens =
          positive.length === 1
            ? [`${top1.label} (${formatPctDe(top1.pct, 1, 1)})`]
            : [
                `${top1.label} (${formatPctDe(top1.pct, 1, 1)})`,
                `Top ${Math.min(3, positive.length)}: ${formatPctDe(top3Pct, 1, 1)}`,
              ];
      } else if (positive.length === 1) {
        prefix = 'Schwerpunkt:';
        tokens = [`${formatPctDe(top1.pct, 1, 1)} in ${top1.label}`];
      } else {
        const top2 = positive[1];
        prefix = 'Schwerpunkt:';
        tokens = [
          `${top1.label} (${formatPctDe(top1.pct, 1, 1)})`,
          `${top2.label} (${formatPctDe(top2.pct, 1, 1)})`,
        ];
      }
    } else {
      prefix = 'Noch keine bewerteten Positionen.';
      tokens = [];
    }

    const note =
      perspective === 'waehrung'
        ? 'Basiswährung laut Katalog/Position (kein vollständiger ETF-Durchgriff).'
        : null;

    return {
      visibleActive: displayPositive,
      emptyBuckets: empty,
      totalVal: total,
      summaryPrefix: prefix,
      summaryTokens: tokens,
      noteLine: note,
    };
  }, [
    perspective,
    typeBuckets,
    positionBuckets,
    currencyBuckets,
    accountBuckets,
    showAllPos,
  ]);

  const maxRowValue = useMemo(
    () => Math.max(1, ...visibleActive.map((b) => b.value)),
    [visibleActive]
  );

  const canExpandPositions =
    perspective === 'positionen' &&
    positionBuckets.filter((b) => b.value > 0).length > 6;

  return (
    <div className="flex flex-col gap-4 py-2">
      {/* Schlanker Unterstrich-/Text-Umschalter + Gesamt + (i)-Icon rechtsbündig */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div
          className="flex flex-wrap items-center gap-4 text-xs"
          role="tablist"
          aria-label="Verteilungs-Perspektive"
        >
          {PERSPECTIVES.map((p) => {
            const active = perspective === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setPerspective(p.id);
                  setActiveKey(null);
                  setShowEmpty(false);
                }}
                className={`min-h-[30px] whitespace-nowrap border-b pb-0.5 font-medium transition cursor-pointer bg-transparent ${
                  active
                    ? 'border-[#e0937a]/85 text-[#f4ede3]'
                    : 'border-transparent text-[#efe7dd]/48 hover:text-[#efe7dd]/82'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex shrink-0 items-center gap-2 text-[11.5px] text-[#efe7dd]/55 tabular-nums ml-auto">
          <span>
            Gesamt: <strong className="text-[#f4ede3]/90">{formatEuroDe(totalVal)}</strong>
          </span>
          <InfoTooltip
            title="Verteilung"
            text="Zeigt, wie dein Depotwert aktuell auf Anlageklassen, Einzelpositionen, Währungen und Unter-Depots verteilt ist — inklusive Schwerpunkt-Hinweis, um Klumpenrisiken früh zu erkennen."
          />
        </div>
      </div>

      {/* Nüchterne Schwerpunkt-Zeile: jedes Paar mit whitespace-nowrap */}
      <p
        data-distribution-summary="true"
        className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs text-[#efe7dd]/72 tabular-nums leading-snug"
      >
        <span>{summaryPrefix}</span>
        {summaryTokens.map((tok, idx) => (
          <React.Fragment key={tok}>
            {idx > 0 && <span className="text-[#efe7dd]/35">·</span>}
            <span className="whitespace-nowrap">{tok}</span>
          </React.Fragment>
        ))}
        {noteLine && (
          <span className="text-[11px] text-[#efe7dd]/42">· {noteLine}</span>
        )}
      </p>

      {/* 100-%-Stapel-Leiste (12px hoch, feine 2px-Abstände, klar getrennte Farben) */}
      <div
        className="flex h-3 w-full items-stretch gap-[2px] overflow-hidden rounded-full bg-white/[0.05]"
        role="img"
        aria-label={`100-%-Verteilungsleiste nach ${perspective}`}
      >
        {visibleActive.map((b) => {
          const isDimmed = activeKey !== null && activeKey !== b.id;
          return (
            <button
              key={b.id}
              type="button"
              aria-label={`${b.label}: ${formatPctDe(b.pct, 1, 1)} (${formatEuroDe(b.value)})`}
              style={{
                width: `${Math.max(1.2, b.pct)}%`,
                backgroundColor: b.color,
              }}
              onMouseEnter={() => setActiveKey(b.id)}
              onMouseLeave={() => setActiveKey(null)}
              onFocus={() => setActiveKey(b.id)}
              onBlur={() => setActiveKey(null)}
              onClick={() =>
                setActiveKey((prev) => (prev === b.id ? null : b.id))
              }
              className={`h-full min-w-[4px] border-0 p-0 first:rounded-l-full last:rounded-r-full transition-opacity duration-200 cursor-pointer ${
                isDimmed ? 'opacity-30' : 'opacity-100'
              }`}
            />
          );
        })}
      </div>

      {/* Ausbalancierte Rang-Zeilen (Punkt & Zahl exakt auf einer Mittellinie, vollbreite 4px-Spur) */}
      <div className="text-xs tabular-nums">
        {visibleActive.map((b) => {
          const isActive = activeKey === b.id;
          const isDimmed = activeKey !== null && !isActive;
          const fillPct = maxRowValue > 0 ? (b.value / maxRowValue) * 100 : 0;
          return (
            <button
              key={b.id}
              type="button"
              onMouseEnter={() => setActiveKey(b.id)}
              onMouseLeave={() => setActiveKey(null)}
              onClick={() =>
                setActiveKey((prev) => (prev === b.id ? null : b.id))
              }
              className={`block w-full border-0 border-b border-white/[0.06] last:border-b-0 py-3 px-1 -mx-1 text-left bg-transparent rounded-md transition-all duration-150 cursor-pointer ${
                isActive ? 'bg-white/[0.03]' : ''
              } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
            >
              {/* Zeile 1: Farbpunkt + Name links, % + € rechts — exakt auf einer Mittellinie */}
              <span className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  <span className="truncate font-medium text-[#f4ede3]/92 leading-none">
                    {b.label}
                    {b.sublabel && (
                      <span className="ml-1.5 text-[11px] font-normal text-[#efe7dd]/45">
                        {b.sublabel}
                      </span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap leading-none text-[#efe7dd]/58">
                  <span className="mr-2.5 text-[11.5px]">
                    {formatPctDe(b.pct, 1, 1)}
                  </span>
                  <strong className="yc-privacy-masked font-semibold text-[#f4ede3]">
                    {formatEuroDe(b.value)}
                  </strong>
                </span>
              </span>

              {/* Zeile 2: vollbreite 4px-Hintergrund-Spur mit farbigem Füllbalken */}
              <span className="mt-2 block h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <span
                  className="block h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(1.5, fillPct)}%`,
                    backgroundColor: b.color,
                    opacity: isActive ? 1 : 0.82,
                  }}
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Aufklappbar bei > 6 Positionen */}
      {canExpandPositions && (
        <button
          type="button"
          onClick={() => setShowAllPos((prev) => !prev)}
          className="inline-flex min-h-[32px] self-start items-center gap-1.5 bg-transparent border-0 p-0 text-[11.5px] font-medium text-[#e0937a] hover:text-[#f4ede3] transition cursor-pointer"
        >
          <span>
            {showAllPos
              ? 'Nur Top 6 + Sonstige zeigen'
              : `Alle ${positionBuckets.filter((b) => b.value > 0).length} Positionen anzeigen`}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${
              showAllPos ? 'rotate-180' : ''
            }`}
          />
        </button>
      )}

      {/* Leere 0 €-Kategorien kompakt eingeklappt */}
      {emptyBuckets.length > 0 && perspective !== 'positionen' && (
        <div className="space-y-1.5 pt-0.5">
          <button
            type="button"
            aria-expanded={showEmpty}
            onClick={() => setShowEmpty((prev) => !prev)}
            className="inline-flex min-h-[32px] items-center gap-1.5 bg-transparent border-0 p-0 text-[11.5px] font-medium text-[#efe7dd]/48 hover:text-[#e0937a] transition cursor-pointer"
          >
            <span>
              {showEmpty
                ? `${emptyBuckets.length} leere ${
                    emptyBuckets.length === 1 ? 'Kategorie' : 'Kategorien'
                  } ausblenden`
                : `${emptyBuckets.length} weitere ${
                    emptyBuckets.length === 1 ? 'Kategorie' : 'Kategorien'
                  }: 0 € — alle anzeigen`}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                showEmpty ? 'rotate-180' : ''
              }`}
            />
          </button>
          {showEmpty && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 pt-0.5">
              {emptyBuckets.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 py-1.5 text-[11.5px] opacity-50 tabular-nums"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: b.color }}
                    />
                    <span className="truncate text-[#efe7dd]/75">{b.label}</span>
                  </span>
                  <span className="whitespace-nowrap text-[#efe7dd]/50">
                    0 € (0,0 %)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PortfolioDistributionPanel;
