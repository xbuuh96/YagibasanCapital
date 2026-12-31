import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import {
  formatEuroDe,
  formatSignedEuroDe,
  formatSignedPctDe,
} from './portfolioFormatters';

export type DriverMode = 'euro' | 'pct';

export interface DriverRowItem {
  id: string;
  ticker: string;
  title: string;
  costBasisEuro: number | null;
  marketValueEuro: number;
  gainEuro: number | null;
  gainPct: number | null;
}

export interface PortfolioDriversChartProps {
  rows: DriverRowItem[];
  totalCostBasisEuro: number;
  totalValueEuro: number;
  totalGainEuro: number;
  totalGainPct: number;
  hasKnownCost: boolean;
  missingBuyInCount: number;
}

export const PortfolioDriversChart: React.FC<PortfolioDriversChartProps> = ({
  rows,
  totalCostBasisEuro,
  totalValueEuro,
  totalGainEuro,
  totalGainPct,
  hasKnownCost,
  missingBuyInCount,
}) => {
  const [mode, setMode] = useState<DriverMode>('euro');
  const [showAll, setShowAll] = useState<boolean>(false);

  const { sorted, maxAbs } = useMemo(() => {
    const withVal = rows.filter(
      (r) =>
        (mode === 'euro' ? r.gainEuro !== null : r.gainPct !== null) &&
        Number.isFinite(mode === 'euro' ? r.gainEuro : r.gainPct)
    );
    const sortedList = [...withVal].sort((a, b) => {
      const va = (mode === 'euro' ? a.gainEuro : a.gainPct) ?? 0;
      const vb = (mode === 'euro' ? b.gainEuro : b.gainPct) ?? 0;
      return vb - va;
    });
    const peak = sortedList.reduce((m, r) => {
      const v = Math.abs((mode === 'euro' ? r.gainEuro : r.gainPct) ?? 0);
      return Math.max(m, v);
    }, 0);
    return { sorted: sortedList, maxAbs: peak };
  }, [rows, mode]);

  const displayed = useMemo(() => {
    if (showAll || sorted.length <= 6) return sorted;
    const topPos = sorted.filter(
      (r) => ((mode === 'euro' ? r.gainEuro : r.gainPct) ?? 0) > 0
    );
    const topNeg = sorted
      .filter((r) => ((mode === 'euro' ? r.gainEuro : r.gainPct) ?? 0) < 0)
      .reverse();
    const neutral = sorted.filter(
      (r) => Math.abs((mode === 'euro' ? r.gainEuro : r.gainPct) ?? 0) < 0.0001
    );
    const pick: DriverRowItem[] = [];
    const seen = new Set<string>();
    const add = (item: DriverRowItem) => {
      if (seen.has(item.id) || pick.length >= 6) return;
      seen.add(item.id);
      pick.push(item);
    };
    for (let i = 0; i < 3; i += 1) {
      if (topPos[i]) add(topPos[i]);
      if (topNeg[i]) add(topNeg[i]);
    }
    for (const item of sorted) add(item);
    for (const item of neutral) add(item);
    pick.sort((a, b) => {
      const va = (mode === 'euro' ? a.gainEuro : a.gainPct) ?? 0;
      const vb = (mode === 'euro' ? b.gainEuro : b.gainPct) ?? 0;
      return vb - va;
    });
    return pick;
  }, [sorted, showAll, mode]);

  const diffTone =
    totalGainEuro > 0.05
      ? 'text-[#6fb896]'
      : totalGainEuro < -0.05
        ? 'text-[#d97777]'
        : 'text-[#efe7dd]/72';

  return (
    <div className="flex flex-col gap-3 py-2">
      {/* Rahmenloser Toggle: € Beitrag | % Rendite + (i)-Icon rechtsbündig */}
      <div className="flex items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-4 text-xs"
          role="group"
          aria-label="Treiber-Ansicht"
        >
          <button
            type="button"
            onClick={() => setMode('euro')}
            className={`min-h-[30px] whitespace-nowrap border-b pb-0.5 font-medium transition cursor-pointer bg-transparent ${
              mode === 'euro'
                ? 'border-[#e0937a]/85 text-[#f4ede3]'
                : 'border-transparent text-[#efe7dd]/48 hover:text-[#efe7dd]/82'
            }`}
          >
            € Beitrag
          </button>
          <span className="h-3 w-px bg-white/[0.10]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setMode('pct')}
            className={`min-h-[30px] whitespace-nowrap border-b pb-0.5 font-medium transition cursor-pointer bg-transparent ${
              mode === 'pct'
                ? 'border-[#e0937a]/85 text-[#f4ede3]'
                : 'border-transparent text-[#efe7dd]/48 hover:text-[#efe7dd]/82'
            }`}
          >
            % Rendite
          </button>
        </div>

        <InfoTooltip
          title="Treiber (Gewinner & Verlierer)"
          text="Zeigt für jede Position den bisherigen Buchgewinn oder -verlust seit Kauf (Einstand vs. aktueller Wert). Grüne Balken rechts tragen die Rendite, rote Balken links bremsen sie — wahlweise in Euro (€ Beitrag) oder prozentual (% Rendite)."
        />
      </div>

      {/* Diverging 6px-Vergleichsspur um exakt zentrierte vertikale 0-Linie */}
      {displayed.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#efe7dd]/55">
          Ergänze den Ø-Kaufkurs (Buy-in) deiner Positionen, um Gewinner &amp; Verlierer zu vergleichen.
        </div>
      ) : (
        <div className="text-xs tabular-nums">
          {displayed.map((row) => {
            const val = (mode === 'euro' ? row.gainEuro : row.gainPct) ?? 0;
            const isNeutral =
              mode === 'euro' ? Math.abs(val) < 0.05 : Math.abs(val) < 0.01;
            const isPositive = !isNeutral && val > 0;
            const halfWidthPct =
              !isNeutral && maxAbs > 0
                ? Math.min(50, Math.max(2, (Math.abs(val) / maxAbs) * 50))
                : 0;
            const valueText =
              mode === 'euro'
                ? formatSignedEuroDe(val)
                : formatSignedPctDe(val, 1);
            const valueColor = isNeutral
              ? 'text-[#efe7dd]/65'
              : isPositive
                ? 'text-[#6fb896]'
                : 'text-[#d97777]';

            return (
              <div
                key={row.id}
                data-driver-row={
                  isNeutral ? 'neutral' : isPositive ? 'positive' : 'negative'
                }
                className="border-b border-white/[0.06] last:border-b-0 py-3.5"
              >
                {/* Zeile 1: Ticker + Name links, Wert rechts */}
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">
                    <strong className="mr-1.5 font-semibold text-[#f4ede3]">
                      {row.ticker}
                    </strong>
                    <span className="text-[11.5px] text-[#efe7dd]/50">
                      {row.title}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap font-semibold ${valueColor} ${
                      mode === 'euro' ? 'yc-privacy-masked' : ''
                    }`}
                  >
                    {valueText}
                  </span>
                </div>

                {/* Zeile 2: volle 6px-hohe Vergleichsspur mit exakt zentrierter 0-Linie */}
                <div className="mt-2.5 mb-0.5 relative h-1.5 w-full rounded-full bg-white/[0.06]">
                  {/* Feine vertikale 0-Linie */}
                  <span
                    data-driver-zero-line="true"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 -top-[3px] h-3 w-px -translate-x-1/2 bg-white/25"
                  />

                  {/* Gewinn-Balken von 50 % nach rechts */}
                  {!isNeutral && isPositive && (
                    <span
                      data-driver-bar="positive"
                      style={{
                        left: '50%',
                        width: `${halfWidthPct}%`,
                      }}
                      className="absolute top-0 h-full rounded-r-full bg-[#6fb896]"
                    />
                  )}

                  {/* Verlust-Balken von 50 % nach links */}
                  {!isNeutral && !isPositive && (
                    <span
                      data-driver-bar="negative"
                      style={{
                        right: '50%',
                        width: `${halfWidthPct}%`,
                      }}
                      className="absolute top-0 h-full rounded-l-full bg-[#d97777]"
                    />
                  )}

                  {/* Neutraler 7px-Punkt exakt zentriert auf der 0-Spur */}
                  {isNeutral && (
                    <span
                      data-driver-dot="neutral"
                      aria-hidden="true"
                      className="absolute left-1/2 top-1/2 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#efe7dd]/65"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Alle Positionen anzeigen bei > 6 */}
      {sorted.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="inline-flex min-h-[32px] self-start items-center gap-1.5 bg-transparent border-0 p-0 text-[11.5px] font-medium text-[#e0937a] hover:text-[#f4ede3] transition cursor-pointer"
        >
          <span>
            {showAll
              ? 'Nur Top-Beweger zeigen'
              : `Alle ${sorted.length} Positionen anzeigen`}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${
              showAll ? 'rotate-180' : ''
            }`}
          />
        </button>
      )}

      {/* Ruhige Abschlusszeile unten */}
      <div
        data-drivers-summary="true"
        className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11.5px] tabular-nums text-[#efe7dd]/60"
      >
        <span>
          {hasKnownCost ? (
            <>
              Einstand{' '}
              <strong className="yc-privacy-masked text-[#efe7dd]/88">
                {formatEuroDe(totalCostBasisEuro)}
              </strong>
              {' → Marktwert '}
              <strong className="yc-privacy-masked text-[#f4ede3]">
                {formatEuroDe(totalValueEuro)}
              </strong>
              {' · Differenz '}
              <strong className={diffTone}>
                <span className="yc-privacy-masked">
                  {formatSignedEuroDe(totalGainEuro)}
                </span>{' '}
                ({formatSignedPctDe(totalGainPct)})
              </strong>
            </>
          ) : (
            <span>Einstand noch nicht hinterlegt</span>
          )}
        </span>
        {missingBuyInCount > 0 && (
          <span className="text-[#d8a47f]/80">
            {missingBuyInCount} ohne Buy-in ausgeblendet
          </span>
        )}
      </div>
    </div>
  );
};

export default PortfolioDriversChart;
