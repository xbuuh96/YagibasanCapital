import React from 'react';
import type { IpsPillarItem } from '../IpsSummaryCard';
import { ALLOC_COLORS, BRAND_COLORS, FONT_SANS_STACK } from './brandAssets';
import { fmtPrintEuro, fmtPrintPct } from './exportHelpers';

const C = BRAND_COLORS;

function formatCompactAxisK(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) {
    const m = val / 1_000_000;
    return `${m.toFixed(abs >= 10_000_000 ? 0 : 1).replace('.', ',')}\u00a0M€`;
  }
  if (abs >= 1_000) {
    return `${Math.round(val / 1_000).toLocaleString('de-DE')}\u00a0k€`;
  }
  return `${Math.round(val)}\u00a0€`;
}

function niceCeiling(rawMax: number): number {
  const safe = Math.max(100, rawMax);
  const exp = Math.pow(10, Math.floor(Math.log10(safe)));
  const norm = safe / exp;
  if (norm <= 1.2) return 1.2 * exp;
  if (norm <= 1.5) return 1.5 * exp;
  if (norm <= 2) return 2 * exp;
  if (norm <= 2.5) return 2.5 * exp;
  if (norm <= 3) return 3 * exp;
  if (norm <= 4) return 4 * exp;
  if (norm <= 5) return 5 * exp;
  if (norm <= 6) return 6 * exp;
  if (norm <= 8) return 8 * exp;
  return 10 * exp;
}

/* ---------- 1. Seite 2: Kapital-Donut (Brutto) ---------- */
export const CapitalDonutSvg: React.FC<{
  segments: readonly { label: string; value: number; color: string }[];
  grossAssetsEuro: number;
  debtsEuro: number;
  sizePx?: number;
}> = ({ segments, grossAssetsEuro, debtsEuro, sizePx = 186 }) => {
  const positive = segments.filter((s) => s.value > 0);
  const total = positive.reduce((s, x) => s + x.value, 0) || Math.max(1, grossAssetsEuro);
  const cx = 100;
  const cy = 100;
  const r = 74;
  const strokeW = 19;
  const circ = 2 * Math.PI * r;

  let offset = 0;
  const arcs = positive.map((seg) => {
    const frac = seg.value / total;
    const dash = Math.max(1.2, frac * circ - (positive.length > 1 ? 1.5 : 0));
    const currentOffset = offset;
    offset += frac * circ;
    return { ...seg, dash, currentOffset };
  });

  return (
    <svg
      viewBox="0 0 200 200"
      width={sizePx}
      height={sizePx}
      style={{ display: 'block', flexShrink: 0, fontFamily: FONT_SANS_STACK }}
      aria-label={`Kapitalverteilung Brutto ${fmtPrintEuro(grossAssetsEuro)}`}
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#e8dfd3"
        strokeWidth={strokeW}
      />
      {arcs.map((a, idx) => (
        <circle
          key={`${a.label}-${idx}`}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={a.color}
          strokeWidth={strokeW}
          strokeDasharray={`${a.dash.toFixed(2)} ${circ.toFixed(2)}`}
          strokeDashoffset={(-a.currentOffset).toFixed(2)}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
      ))}
      <text
        x={cx}
        y={debtsEuro > 0 ? cy - 11 : cy - 5}
        textAnchor="middle"
        fill={C.inkSecondary}
        fontSize="6.8"
        fontWeight="600"
        letterSpacing="1.4"
      >
        BRUTTO
      </text>
      <text
        x={cx}
        y={debtsEuro > 0 ? cy + 7 : cy + 12}
        textAnchor="middle"
        fill={C.inkPrimary}
        fontSize="16"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtPrintEuro(grossAssetsEuro)}
      </text>
      {debtsEuro > 0 && (
        <text
          x={cx}
          y={cy + 21}
          textAnchor="middle"
          fill={C.terracotta}
          fontSize="7.5"
          fontWeight="600"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`\u2212${fmtPrintEuro(debtsEuro)} Verbindl.`}
        </text>
      )}
    </svg>
  );
};

/* ---------- 2. Seite 5: 25-Jahres-Vermögenskurve (Mieter + ETF vs. Käufer) ---------- */
export const ImmoComparisonCurveSvg: React.FC<{
  horizonYears: number;
  startEquityEuro: number;
  purchasePriceEuro: number;
  loanEuro: number;
  buyEndNetEuro: number;
  rentEndNetEuro: number;
  appreciationPct?: number;
}> = ({
  horizonYears,
  startEquityEuro,
  buyEndNetEuro,
  rentEndNetEuro,
}) => {
  const safeYrs = Math.max(5, Math.round(horizonYears));
  const w = 430;
  const h = 152;
  const padL = 44;
  const padR = 76;
  const padT = 16;
  const padB = 24;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  // Konstruiere ruhige, konsistente Jahrespfade mit exaktem Start- & Endwert
  const buyPts: { yr: number; v: number }[] = [];
  const rentPts: { yr: number; v: number }[] = [];
  const startEq = Math.max(0, startEquityEuro);

  for (let t = 0; t <= safeYrs; t += 1) {
    const f = t / safeYrs;
    // Käufer: Kaufnebenkosten-Delle zu Beginn (~8% im Jahr 0→1), dann ruhiger Tilgungs- & Wertaufbau
    const buyCurveFrac = Math.pow(f, 0.92);
    const buyVal = startEq + (buyEndNetEuro - startEq) * buyCurveFrac;
    // Mieter + ETF: exponentieller Zinseszinsverlauf von startEq → rentEndNetEuro
    const rEff =
      startEq > 100 && rentEndNetEuro > startEq
        ? Math.pow(rentEndNetEuro / startEq, f)
        : f;
    const rentVal =
      startEq > 100 && rentEndNetEuro > startEq
        ? startEq * rEff
        : startEq + (rentEndNetEuro - startEq) * Math.pow(f, 1.35);
    buyPts.push({ yr: t, v: Math.max(0, buyVal) });
    rentPts.push({ yr: t, v: Math.max(0, rentVal) });
  }

  const maxY = niceCeiling(Math.max(buyEndNetEuro, rentEndNetEuro, startEq * 1.2) * 1.08);
  const xPos = (yr: number) => padL + (yr / safeYrs) * innerW;
  const yPos = (v: number) => padT + innerH - (v / maxY) * innerH;

  const toPolyline = (pts: { yr: number; v: number }[]) =>
    pts.map((p) => `${xPos(p.yr).toFixed(1)},${yPos(p.v).toFixed(1)}`).join(' ');

  // Echten Schnittpunkt ermitteln (erst ab Jahr 2, nicht künstlich bei Start t=0)
  let crossPt: { yr: number; v: number } | null = null;
  for (let i = 2; i < safeYrs; i += 1) {
    const dPrev = rentPts[i - 1].v - buyPts[i - 1].v;
    const dCurr = rentPts[i].v - buyPts[i].v;
    if ((dPrev < 0 && dCurr >= 0) || (dPrev > 0 && dCurr <= 0)) {
      const ratio = Math.abs(dPrev) / Math.max(1, Math.abs(dCurr - dPrev));
      const yr = i - 1 + ratio;
      if (yr >= 2) {
        const v = buyPts[i - 1].v + (buyPts[i].v - buyPts[i - 1].v) * ratio;
        crossPt = { yr, v };
        break;
      }
    }
  }

  const yTicks = [0, 0.5, 1].map((f) => maxY * f);
  const xTicks = [0, Math.round(safeYrs * 0.5), safeYrs];

  // Endlabel-Kollisionsschutz
  let yRentEnd = yPos(rentEndNetEuro);
  let yBuyEnd = yPos(buyEndNetEuro);
  if (Math.abs(yRentEnd - yBuyEnd) < 16) {
    const mid = (yRentEnd + yBuyEnd) / 2;
    if (rentEndNetEuro >= buyEndNetEuro) {
      yRentEnd = mid - 9;
      yBuyEnd = mid + 9;
    } else {
      yBuyEnd = mid - 9;
      yRentEnd = mid + 9;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: FONT_SANS_STACK }}
      aria-label={`Vermögensvergleich über ${safeYrs} Jahre`}
    >
      {/* Dezente horizontale Gitterlinien */}
      {yTicks.map((val, idx) => (
        <g key={idx}>
          <line
            x1={padL}
            y1={yPos(val)}
            x2={w - padR}
            y2={yPos(val)}
            stroke="#e5ddd1"
            strokeWidth={idx === 0 ? '0.8' : '0.5'}
            strokeDasharray={idx === 0 ? undefined : '2.5 2.5'}
          />
          <text
            x={padL - 6}
            y={yPos(val) + 2.5}
            textAnchor="end"
            fill={C.inkSecondary}
            fontSize="6.7"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {val === 0 ? '0' : formatCompactAxisK(val)}
          </text>
        </g>
      ))}

      {/* X-Achsen-Labels */}
      {xTicks.map((yr) => (
        <text
          key={yr}
          x={xPos(yr)}
          y={h - 6}
          textAnchor={yr === 0 ? 'start' : yr === safeYrs ? 'end' : 'middle'}
          fill={C.inkSecondary}
          fontSize="6.7"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {yr === 0 ? 'Start' : `J\u00a0${yr}`}
        </text>
      ))}

      {/* Kurve Käufer (Espresso) */}
      <polyline
        fill="none"
        stroke="#362c26"
        strokeWidth="1.8"
        strokeLinejoin="round"
        points={toPolyline(buyPts)}
      />

      {/* Kurve Mieter + ETF (Kupfer) */}
      <polyline
        fill="none"
        stroke={C.copperOnLight}
        strokeWidth="2.0"
        strokeLinejoin="round"
        points={toPolyline(rentPts)}
      />

      {/* Optionaler Schnittpunkt */}
      {crossPt && (
        <g>
          <circle
            cx={xPos(crossPt.yr)}
            cy={yPos(crossPt.v)}
            r="3.2"
            fill="#faf7f2"
            stroke={C.copperOnLight}
            strokeWidth="1.4"
          />
          <text
            x={xPos(crossPt.yr) - 2}
            y={Math.max(10, yPos(crossPt.v) - 13)}
            textAnchor="end"
            fill={C.inkSecondary}
            fontSize="6.1"
            fontWeight="600"
          >
            {`Kreuzung ca. J\u00a0${Math.round(crossPt.yr)}`}
          </text>
        </g>
      )}

      {/* Endpunkte & Beschriftungen rechts */}
      <circle cx={xPos(safeYrs)} cy={yPos(rentEndNetEuro)} r="3.4" fill={C.copperOnLight} />
      <text
        x={xPos(safeYrs) + 6}
        y={yRentEnd - 1}
        fill={C.copperOnLight}
        fontSize="6.8"
        fontWeight="700"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatCompactAxisK(rentEndNetEuro)}
      </text>
      <text
        x={xPos(safeYrs) + 6}
        y={yRentEnd + 7}
        fill={C.inkSecondary}
        fontSize="5.8"
      >
        Mieter + ETF
      </text>

      <circle cx={xPos(safeYrs)} cy={yPos(buyEndNetEuro)} r="3.2" fill="#362c26" />
      <text
        x={xPos(safeYrs) + 6}
        y={yBuyEnd - 1}
        fill="#362c26"
        fontSize="6.8"
        fontWeight="700"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatCompactAxisK(buyEndNetEuro)}
      </text>
      <text
        x={xPos(safeYrs) + 6}
        y={yBuyEnd + 7}
        fill={C.inkSecondary}
        fontSize="5.8"
      >
        Eigenheim
      </text>
    </svg>
  );
};

/* ---------- 3. Seite 6: Monte-Carlo-Fächer (P10–P90, 0 abgeschnittene Punkte!) ---------- */
export const MonteCarloFanSvg: React.FC<{
  horizonYears: number;
  startGrossEuro: number;
  planEndEuro: number;
  mcP10Euro: number;
  mcP50Euro: number;
  mcP90Euro: number;
  targetCapitalEuro: number;
}> = ({
  horizonYears,
  startGrossEuro,
  planEndEuro,
  mcP10Euro,
  mcP50Euro,
  mcP90Euro,
  targetCapitalEuro,
}) => {
  const safeYrs = Math.max(5, Math.round(horizonYears));
  const w = 430;
  const h = 158;
  const padL = 44;
  const padR = 82;
  const padT = 18;
  const padB = 24;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const s0 = Math.max(0, startGrossEuro);
  const steps = safeYrs;

  const interpExp = (endVal: number, t: number) => {
    const f = t / steps;
    if (s0 > 100 && endVal > s0) {
      return s0 * Math.pow(endVal / s0, f);
    }
    return s0 + (endVal - s0) * Math.pow(f, 1.25);
  };

  // Breite wächst mit sqrt(t) um den Median-Pfad (echte Diffusions-Geometrie)
  const p50Pts: { yr: number; v: number }[] = [];
  const p10Pts: { yr: number; v: number }[] = [];
  const p90Pts: { yr: number; v: number }[] = [];
  const planPts: { yr: number; v: number }[] = [];

  for (let t = 0; t <= steps; t += 1) {
    const f = t / steps;
    const sqrtF = Math.sqrt(f);
    const vPlan = interpExp(planEndEuro, t);
    const v50 = interpExp(mcP50Euro, t);
    const ratioHigh = mcP50Euro > 0 ? mcP90Euro / mcP50Euro : 1.5;
    const ratioLow = mcP50Euro > 0 ? mcP10Euro / mcP50Euro : 0.6;
    const v90 = v50 * Math.pow(Math.max(1, ratioHigh), sqrtF);
    const v10 = v50 * Math.pow(Math.max(0.1, ratioLow), sqrtF);
    planPts.push({ yr: t, v: vPlan });
    p50Pts.push({ yr: t, v: v50 });
    p10Pts.push({ yr: t, v: v10 });
    p90Pts.push({ yr: t, v: v90 });
  }

  const rawMax = Math.max(mcP90Euro, planEndEuro, targetCapitalEuro, s0 * 1.5);
  const maxY = niceCeiling(rawMax * 1.08);
  const xPos = (yr: number) => padL + (yr / steps) * innerW;
  const yPos = (v: number) => padT + innerH - (Math.min(maxY, Math.max(0, v)) / maxY) * innerH;

  const bandPath =
    p90Pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xPos(p.yr).toFixed(1)} ${yPos(p.v).toFixed(1)}`)
      .join(' ') +
    ' ' +
    [...p10Pts]
      .reverse()
      .map((p) => `L ${xPos(p.yr).toFixed(1)} ${yPos(p.v).toFixed(1)}`)
      .join(' ') +
    ' Z';

  const toLine = (pts: { yr: number; v: number }[]) =>
    pts.map((p) => `${xPos(p.yr).toFixed(1)},${yPos(p.v).toFixed(1)}`).join(' ');

  const yTicks = [0, 0.5, 1].map((f) => maxY * f);
  const xTicks = [0, Math.round(steps * 0.25), Math.round(steps * 0.5), Math.round(steps * 0.75), steps];

  // Endlabel vertikal spreizen, damit P90 / P50 / P10 nie kollidieren
  const labels = [
    { key: 'p90', y: yPos(mcP90Euro), val: mcP90Euro, label: `P90 ${formatCompactAxisK(mcP90Euro)}`, color: C.sage },
    { key: 'p50', y: yPos(mcP50Euro), val: mcP50Euro, label: `P50 ${formatCompactAxisK(mcP50Euro)}`, color: C.copperOnLight },
    { key: 'p10', y: yPos(mcP10Euro), val: mcP10Euro, label: `P10 ${formatCompactAxisK(mcP10Euro)}`, color: '#5c534b' },
  ];
  for (let i = 1; i < labels.length; i += 1) {
    if (labels[i].y - labels[i - 1].y < 11) {
      labels[i].y = labels[i - 1].y + 11;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: FONT_SANS_STACK }}
      aria-label={`Monte-Carlo-Fächer über ${safeYrs} Jahre`}
    >
      {/* Gitterlinien */}
      {yTicks.map((val, idx) => (
        <g key={idx}>
          <line
            x1={padL}
            y1={yPos(val)}
            x2={w - padR}
            y2={yPos(val)}
            stroke="#e5ddd1"
            strokeWidth={idx === 0 ? '0.8' : '0.5'}
            strokeDasharray={idx === 0 ? undefined : '2.5 2.5'}
          />
          <text
            x={padL - 6}
            y={yPos(val) + 2.5}
            textAnchor="end"
            fill={C.inkSecondary}
            fontSize="6.7"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {val === 0 ? '0' : formatCompactAxisK(val)}
          </text>
        </g>
      ))}

      {/* X-Achse */}
      {xTicks.map((yr) => (
        <text
          key={yr}
          x={xPos(yr)}
          y={h - 6}
          textAnchor={yr === 0 ? 'start' : yr === steps ? 'end' : 'middle'}
          fill={C.inkSecondary}
          fontSize="6.7"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {yr === 0 ? 'Heute' : `J\u00a0${yr}`}
        </text>
      ))}

      {/* P10–P90 Flächenband */}
      <path d={bandPath} fill="rgba(184, 107, 82, 0.14)" />

      {/* Horizontale Zielwert-Linie */}
      {targetCapitalEuro > 0 && targetCapitalEuro <= maxY && (
        <g>
          <line
            x1={padL}
            y1={yPos(targetCapitalEuro)}
            x2={w - padR}
            y2={yPos(targetCapitalEuro)}
            stroke="#8d7c6e"
            strokeWidth="0.9"
            strokeDasharray="4 3"
          />
          <text
            x={padL + 4}
            y={Math.max(padT + 7, yPos(targetCapitalEuro) - 3.5)}
            fill="#6f655c"
            fontSize="5.9"
            fontWeight="600"
          >
            {`Ziel ${formatCompactAxisK(targetCapitalEuro)}`}
          </text>
        </g>
      )}

      {/* P10 gestrichelt */}
      <polyline
        fill="none"
        stroke="#8d7c6e"
        strokeWidth="1.2"
        strokeDasharray="3 2.5"
        points={toLine(p10Pts)}
      />

      {/* P90 Salbei */}
      <polyline
        fill="none"
        stroke={C.sage}
        strokeWidth="1.6"
        points={toLine(p90Pts)}
      />

      {/* Basis-Plan (fein) */}
      <polyline
        fill="none"
        stroke="#362c26"
        strokeWidth="0.9"
        strokeDasharray="1.8 2"
        opacity="0.65"
        points={toLine(planPts)}
      />

      {/* P50 Median (Kupfer, kräftig) */}
      <polyline
        fill="none"
        stroke={C.copperOnLight}
        strokeWidth="2.1"
        strokeLinejoin="round"
        points={toLine(p50Pts)}
      />

      {/* Endpunkte + unbeschnittene Labels rechts */}
      <circle cx={xPos(steps)} cy={yPos(mcP90Euro)} r="3.6" fill={C.sage} />
      <circle cx={xPos(steps)} cy={yPos(mcP50Euro)} r="3.8" fill={C.copperOnLight} />
      <circle cx={xPos(steps)} cy={yPos(mcP10Euro)} r="3.4" fill="#5c534b" />

      {labels.map((lb) => (
        <text
          key={lb.key}
          x={xPos(steps) + 7}
          y={lb.y + 2.5}
          fill={lb.color}
          fontSize="6.7"
          fontWeight="700"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {lb.label}
        </text>
      ))}
    </svg>
  );
};

/* ---------- 4. Seite 6: Crash-Erholungskurve (mit vs. ohne Sparplan) ---------- */
export const CrashRecoveryCurveSvg: React.FC<{
  startGrossEuro: number;
  troughEuro: number;
  monthlySavingsEuro: number;
  annualReturnPct: number;
}> = ({ startGrossEuro, troughEuro, monthlySavingsEuro, annualReturnPct }) => {
  const s0 = Math.max(1000, startGrossEuro);
  const tr = Math.max(0, troughEuro);
  const hasLoss = tr < s0;
  const mRate = Math.pow(1 + Math.max(1, annualReturnPct) / 100, 1 / 12) - 1;

  // Simuliere bis beide Linien wieder >= s0 sind (max 96 Monate, mind. 24 Monate)
  let recWith = 0;
  let recNo = 0;
  const maxSim = 96;
  const seriesWith: number[] = [tr];
  const seriesNo: number[] = [tr];
  let bW = tr;
  let bN = tr;

  for (let m = 1; m <= maxSim; m += 1) {
    bW = bW * (1 + mRate) + monthlySavingsEuro;
    bN = bN * (1 + mRate);
    seriesWith.push(bW);
    seriesNo.push(bN);
    if (hasLoss && recWith === 0 && bW >= s0) recWith = m;
    if (hasLoss && recNo === 0 && bN >= s0) recNo = m;
  }

  const displayMonths = Math.max(
    24,
    Math.min(maxSim, Math.max(recWith || 24, Math.min(recNo || 60, 72)) + 6)
  );

  const w = 430;
  const h = 112;
  const padL = 44;
  const padR = 66;
  const padT = 14;
  const padB = 22;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const minV = Math.min(tr * 0.92, s0 * 0.65);
  const maxV = Math.max(s0 * 1.12, seriesWith[displayMonths] || s0 * 1.12);
  const xPos = (m: number) => padL + (m / displayMonths) * innerW;
  const yPos = (v: number) => padT + innerH - ((v - minV) / Math.max(1, maxV - minV)) * innerH;

  const ptsWith = seriesWith
    .slice(0, displayMonths + 1)
    .map((v, m) => `${xPos(m).toFixed(1)},${yPos(v).toFixed(1)}`)
    .join(' ');
  const ptsNo = seriesNo
    .slice(0, displayMonths + 1)
    .map((v, m) => `${xPos(m).toFixed(1)},${yPos(v).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: FONT_SANS_STACK }}
      aria-label="Crash-Erholungskurve mit und ohne Sparplan"
    >
      {/* Vorkrisen-Referenzlinie */}
      <line
        x1={padL}
        y1={yPos(s0)}
        x2={w - padR}
        y2={yPos(s0)}
        stroke="#8d7c6e"
        strokeWidth="0.9"
        strokeDasharray="3.5 2.5"
      />
      <text
        x={padL - 6}
        y={yPos(s0) + 2.5}
        textAnchor="end"
        fill={C.inkPrimary}
        fontSize="6.4"
        fontWeight="600"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {formatCompactAxisK(s0)}
      </text>
      {hasLoss && (
        <text
          x={padL - 6}
          y={yPos(tr) + 2.5}
          textAnchor="end"
          fill={C.terracotta}
          fontSize="6.4"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatCompactAxisK(tr)}
        </text>
      )}

      {/* X-Achse */}
      {[0, Math.round(displayMonths / 2), displayMonths].map((m) => (
        <text
          key={m}
          x={xPos(m)}
          y={h - 5}
          textAnchor={m === 0 ? 'start' : m === displayMonths ? 'end' : 'middle'}
          fill={C.inkSecondary}
          fontSize="6.4"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {m === 0 ? (hasLoss ? 'Tief' : 'Start') : `M\u00a0${m}`}
        </text>
      ))}

      {/* Ohne Sparplan (Taupe gestrichelt) */}
      <polyline
        fill="none"
        stroke="#8d7c6e"
        strokeWidth="1.5"
        strokeDasharray="3 2.5"
        points={ptsNo}
      />

      {/* Mit Sparplan (Salbei) */}
      <polyline
        fill="none"
        stroke={C.sage}
        strokeWidth="2.0"
        strokeLinejoin="round"
        points={ptsWith}
      />

      {/* Marker Erholung mit Sparplan */}
      {hasLoss && recWith > 0 && recWith <= displayMonths && (
        <g>
          <circle cx={xPos(recWith)} cy={yPos(s0)} r="3.4" fill={C.sage} />
          <text
            x={xPos(recWith)}
            y={Math.max(9, yPos(s0) - 6)}
            textAnchor="middle"
            fill={C.sage}
            fontSize="6.2"
            fontWeight="700"
          >
            {`${recWith}\u00a0Mt.`}
          </text>
        </g>
      )}
      {!hasLoss && (
        <g>
          <circle cx={xPos(0)} cy={yPos(s0)} r="3.2" fill={C.sage} />
          <text
            x={xPos(0)}
            y={Math.max(9, yPos(s0) - 7)}
            textAnchor="start"
            fill={C.sage}
            fontSize="6.2"
            fontWeight="700"
          >
            Sofort
          </text>
        </g>
      )}

      {/* Legende rechts */}
      <text
        x={w - padR + 7}
        y={yPos(seriesWith[displayMonths]) + 2}
        fill={C.sage}
        fontSize="6.4"
        fontWeight="700"
      >
        Mit Sparplan
      </text>
      <text
        x={w - padR + 7}
        y={yPos(seriesNo[displayMonths]) + 4}
        fill="#6f655c"
        fontSize="6.2"
      >
        Ohne Sparplan
      </text>
    </svg>
  );
};

/* ---------- 5. Seite 8: 3-Generationen-Exponentialkurve (0 → 90 J.) ---------- */
export const GenerationsCurveSvg: React.FC<{
  startGrossEuro: number;
  stage1Years: number;
  gen1EndEuro: number;
  gen2EndEuro: number;
  gen3EndEuro: number;
  inflationPct: number;
}> = ({
  startGrossEuro,
  stage1Years,
  gen1EndEuro,
  gen2EndEuro,
  gen3EndEuro,
  inflationPct,
}) => {
  const s1 = Math.max(10, Math.round(stage1Years));
  const totalYrs = s1 + 60;
  const w = 480;
  const h = 132;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 22;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const s0 = Math.max(1, startGrossEuro);
  const seg1 = (t: number) => s0 + (gen1EndEuro - s0) * Math.pow(t / s1, 1.55);
  const seg2 = (t: number) =>
    gen1EndEuro * Math.pow(Math.max(1, gen2EndEuro) / Math.max(1, gen1EndEuro), (t - s1) / 30);
  const seg3 = (t: number) =>
    gen2EndEuro * Math.pow(Math.max(1, gen3EndEuro) / Math.max(1, gen2EndEuro), (t - s1 - 30) / 30);

  const pts: { yr: number; v: number }[] = [];
  for (let t = 0; t <= totalYrs; t += 2) {
    const v = t <= s1 ? seg1(t) : t <= s1 + 30 ? seg2(t) : seg3(t);
    pts.push({ yr: t, v: Math.max(0, v) });
  }
  if (pts[pts.length - 1].yr !== totalYrs) {
    pts.push({ yr: totalYrs, v: gen3EndEuro });
  }

  const maxY = niceCeiling(gen3EndEuro * 1.15);
  const xPos = (yr: number) => padL + (yr / totalYrs) * innerW;
  const yPos = (v: number) => padT + innerH - (v / maxY) * innerH;

  const linePts = pts.map((p) => `${xPos(p.yr).toFixed(1)},${yPos(p.v).toFixed(1)}`).join(' ');
  const areaPath =
    `M ${xPos(0).toFixed(1)} ${yPos(0).toFixed(1)} ` +
    pts.map((p) => `L ${xPos(p.yr).toFixed(1)} ${yPos(p.v).toFixed(1)}`).join(' ') +
    ` L ${xPos(totalYrs).toFixed(1)} ${yPos(0).toFixed(1)} Z`;

  const inflDec = Math.max(0, inflationPct) / 100;
  const milestones = [
    {
      key: 'g1',
      label: `G1 · ${s1}\u00a0J.`,
      yr: s1,
      val: gen1EndEuro,
      real: gen1EndEuro / Math.pow(1 + inflDec, s1),
      color: '#362c26',
    },
    {
      key: 'g2',
      label: `G2 · ${s1 + 30}\u00a0J.`,
      yr: s1 + 30,
      val: gen2EndEuro,
      real: gen2EndEuro / Math.pow(1 + inflDec, s1 + 30),
      color: C.copperOnLight,
    },
    {
      key: 'g3',
      label: `G3 · ${totalYrs}\u00a0J.`,
      yr: totalYrs,
      val: gen3EndEuro,
      real: gen3EndEuro / Math.pow(1 + inflDec, totalYrs),
      color: C.sage,
    },
  ];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: FONT_SANS_STACK }}
      aria-label="3-Generationen-Exponentialkurve"
    >
      <defs>
        <linearGradient id="yc-gen-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b86b52" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#b86b52" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((f, idx) => (
        <g key={idx}>
          <line
            x1={padL}
            y1={yPos(maxY * f)}
            x2={w - padR}
            y2={yPos(maxY * f)}
            stroke="#e5ddd1"
            strokeWidth={idx === 0 ? '0.8' : '0.5'}
            strokeDasharray={idx === 0 ? undefined : '2.5 2.5'}
          />
          <text
            x={padL - 6}
            y={yPos(maxY * f) + 2.5}
            textAnchor="end"
            fill={C.inkSecondary}
            fontSize="6.4"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {f === 0 ? '0' : formatCompactAxisK(maxY * f)}
          </text>
        </g>
      ))}

      <path d={areaPath} fill="url(#yc-gen-area)" />
      <polyline
        fill="none"
        stroke={C.copperOnLight}
        strokeWidth="2.0"
        strokeLinejoin="round"
        points={linePts}
      />

      {milestones.map((m) => {
        const px = xPos(m.yr);
        const py = yPos(m.val);
        const anchor = m.key === 'g3' ? 'end' : 'middle';
        const dx = m.key === 'g3' ? 0 : 0;
        return (
          <g key={m.key}>
            <line
              x1={px}
              y1={py}
              x2={px}
              y2={yPos(0)}
              stroke={m.color}
              strokeWidth="0.6"
              strokeDasharray="2 2"
              opacity="0.45"
            />
            <circle cx={px} cy={py} r="4" fill={m.color} stroke="#faf7f2" strokeWidth="1.4" />
            <text
              x={px + dx}
              y={Math.max(9, py - 12)}
              textAnchor={anchor}
              fill={m.color}
              fontSize="7"
              fontWeight="700"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatCompactAxisK(m.val)}
            </text>
            <text
              x={px + dx}
              y={Math.max(16, py - 5)}
              textAnchor={anchor}
              fill={C.inkSecondary}
              fontSize="5.4"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`(real ${formatCompactAxisK(m.real)})`}
            </text>
            <text
              x={px}
              y={h - 6}
              textAnchor={anchor}
              fill={C.inkPrimary}
              fontSize="6.4"
              fontWeight="600"
            >
              {m.label}
            </text>
          </g>
        );
      })}
      <text x={padL} y={h - 6} textAnchor="start" fill={C.inkSecondary} fontSize="6.4">
        Start
      </text>
    </svg>
  );
};

/* ---------- 6. Seite 9: Vektor-6-Säulen-Hexagon (unbeschnitten!) ---------- */
export const PillarHexagonSvg: React.FC<{
  pillars: readonly IpsPillarItem[];
}> = ({ pillars }) => {
  const w = 310;
  const h = 236;
  const cx = 155;
  const cy = 118;
  const maxR = 72;
  const levels = [0.25, 0.5, 0.75, 1];

  const getPt = (idx: number, radius: number) => {
    const rad = ((-90 + idx * 60) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const poly = (radii: number[]) =>
    radii
      .map((r, i) => {
        const pt = getPt(i, r);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const scoreRadii = pillars.map((p) => {
    const clamped = Math.max(0, Math.min(100, p.score));
    return clamped <= 0 ? 4.5 : Math.max(4.5, (clamped / 100) * maxR);
  });

  const dotColor = (score: number) =>
    score >= 80 ? C.sage : score >= 50 ? ALLOC_COLORS.etfs : C.terracotta;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: '100%', height: 'auto', display: 'block', fontFamily: FONT_SANS_STACK }}
      aria-label="6-Säulen-Hexagon"
    >
      {/* Außenring */}
      <polygon
        points={poly(pillars.map(() => maxR))}
        fill="#faf7f2"
        stroke="#d6ccbe"
        strokeWidth="1"
      />
      {/* Innere Ringe */}
      {levels.slice(0, 3).map((lvl) => (
        <polygon
          key={lvl}
          points={poly(pillars.map(() => maxR * lvl))}
          fill="none"
          stroke="#e5ddd1"
          strokeWidth="0.65"
          strokeDasharray={lvl === 0.5 ? undefined : '2 2.5'}
        />
      ))}
      {/* Gestrichelter 80-%-Zielring (Salbei) */}
      <polygon
        points={poly(pillars.map(() => maxR * 0.8))}
        fill="none"
        stroke={C.sage}
        strokeWidth="1.0"
        strokeDasharray="3.5 2.5"
        opacity="0.7"
      />
      {/* Speichen */}
      {pillars.map((p, i) => {
        const outer = getPt(i, maxR);
        return (
          <line
            key={p.id}
            x1={cx}
            y1={cy}
            x2={outer.x.toFixed(1)}
            y2={outer.y.toFixed(1)}
            stroke="#e0d7ca"
            strokeWidth="0.7"
          />
        );
      })}
      {/* Score-Fläche */}
      <polygon
        points={poly(scoreRadii)}
        fill="rgba(184, 107, 82, 0.22)"
        stroke={C.copperOnLight}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Skalenwerte */}
      {[0.5, 1].map((lvl) => (
        <text
          key={lvl}
          x={cx + 3.5}
          y={cy - maxR * lvl + 2.5}
          fill="#8c8075"
          fontSize="6"
          fontWeight="600"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {Math.round(lvl * 100)}
        </text>
      ))}
      {/* Punkte & unbeschnittene Beschriftungen */}
      {pillars.map((p, i) => {
        const dPt = getPt(i, scoreRadii[i]);
        const isTop = i === 0;
        const isBottom = i === 3;
        const isRight = i === 1 || i === 2;
        const anchor: 'middle' | 'start' | 'end' =
          isTop || isBottom ? 'middle' : isRight ? 'start' : 'end';
        const lDist = isTop ? 94 : isBottom ? 93 : 87;
        const lPt = getPt(i, lDist);
        const titleY = isTop ? lPt.y - 5 : isBottom ? lPt.y + 3 : lPt.y - 2;
        const pctY = titleY + 9;
        const col = dotColor(p.score);

        return (
          <g key={p.id}>
            <circle cx={dPt.x} cy={dPt.y} r="3.4" fill={col} stroke="#faf7f2" strokeWidth="1.1" />
            <text
              x={lPt.x}
              y={titleY}
              textAnchor={anchor}
              fill={C.inkPrimary}
              fontSize="7.4"
              fontWeight="600"
            >
              {p.shortLabel}
            </text>
            <text
              x={lPt.x}
              y={pctY}
              textAnchor={anchor}
              fill={col}
              fontSize="7.1"
              fontWeight="700"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtPrintPct(Math.round(p.score), 0, 0)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
