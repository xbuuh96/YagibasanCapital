import { getPublicIconPngAsset } from './SingleDocChrome';

const CHART_W = 2400;
const CHART_H = 1200;

const C = {
  bg: '#FAF6F0',
  border: '#DED5C8',
  grid: '#E6DDD1',
  axis: '#BFB3A3',
  ink: '#120E0C',
  muted: '#6F655C',
  copper: '#C97A60',
  copperDark: '#A85C43',
  sage: '#3C6650',
  terracotta: '#9C473F',
  taupe: '#9C8F82',
  creamFill: 'rgba(156, 143, 130, 0.14)',
  crashBand: 'rgba(156, 71, 63, 0.08)',
} as const;

function niceMax(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 100000;
  const exp = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / exp;
  const niceF = f <= 1 ? 1 : f <= 1.25 ? 1.25 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10;
  return niceF * exp;
}

function fmtK(v: number): string {
  const abs = Math.abs(v);
  if (abs === 0) return '0 €';
  if (abs >= 1000) {
    const k = v / 1000;
    const str = new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: abs >= 100000 ? 0 : abs >= 10000 ? 0 : 1,
    }).format(Math.abs(k));
    return `${v < 0 ? '\u2212' : ''}${str} k €`;
  }
  return `${Math.round(v)} €`;
}

function fmtEuroFull(v: number): string {
  const r = Math.round(v);
  const abs = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.abs(r));
  return `${r < 0 ? '\u2212' : ''}${abs} €`;
}

async function createChartCanvas(): Promise<{
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = CHART_W;
  canvas.height = CHART_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm ivory paper background
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, CHART_W, CHART_H);

  // Subtle printable 3.5 % Yagibasan watermark monogram inside chart background
  try {
    const icon = await getPublicIconPngAsset(520);
    if (icon) {
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('icon'));
        img.src = icon.dataUrl;
      });
      const drawH = 680;
      const drawW = Math.round(drawH * (icon.width / icon.height));
      ctx.save();
      ctx.globalAlpha = 0.038;
      ctx.filter = 'brightness(0.32) sepia(0.32) saturate(0.65)';
      ctx.drawImage(img, CHART_W - drawW - 140, Math.round((CHART_H - drawH) / 2) + 20, drawW, drawH);
      ctx.restore();
    }
  } catch {
    // Graceful fallback without watermark
  }

  // Crisp subtle frame
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, CHART_W - 3, CHART_H - 3);

  return { canvas, ctx };
}

function drawTitleAndLegend(
  ctx: CanvasRenderingContext2D,
  title: string,
  subtitle: string,
  legend: readonly { label: string; color: string; style?: 'line' | 'dash' | 'box' }[]
): void {
  ctx.fillStyle = C.ink;
  ctx.font = '600 42px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, 110, 58);

  ctx.fillStyle = C.muted;
  ctx.font = '400 28px "Segoe UI", sans-serif';
  ctx.fillText(subtitle, 110, 114);

  // Legend top-right
  let cursorX = CHART_W - 110;
  ctx.font = '600 26px "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  for (let i = legend.length - 1; i >= 0; i -= 1) {
    const item = legend[i];
    const tw = ctx.measureText(item.label).width;
    ctx.textAlign = 'right';
    ctx.fillStyle = C.ink;
    ctx.fillText(item.label, cursorX, 88);
    cursorX -= tw + 16;

    if (item.style === 'box') {
      ctx.fillStyle = item.color;
      ctx.fillRect(cursorX - 28, 76, 28, 24);
      cursorX -= 64;
    } else if (item.style === 'dash') {
      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 6;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(cursorX - 42, 88);
      ctx.lineTo(cursorX, 88);
      ctx.stroke();
      ctx.restore();
      cursorX -= 78;
    } else {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cursorX - 42, 88);
      ctx.lineTo(cursorX, 88);
      ctx.stroke();
      cursorX -= 78;
    }
  }
}

/* ---------- 1. TILGUNGSPLAN CHART (Restschuld + gestapelte Zinsen/Tilgung) ---------- */
export async function renderTilgungsplanChartPng(params: {
  initialLoan: number;
  fixedYears: number;
  rows: readonly { year: number; interestYear: number; principalYear: number; extraYear: number; endDebt: number }[];
}): Promise<string | null> {
  const created = await createChartCanvas();
  if (!created || params.rows.length === 0) return null;
  const { canvas, ctx } = created;

  const { initialLoan, fixedYears, rows } = params;
  drawTitleAndLegend(
    ctx,
    'Restschuld & Jahresleistung',
    `Entwicklung über ${rows.length} Jahre (Zinsanteil vs. Tilgung)`,
    [
      { label: 'Restschuld', color: C.ink, style: 'line' },
      { label: 'Tilgung', color: C.sage, style: 'box' },
      { label: 'Zinsen', color: C.terracotta, style: 'box' },
    ]
  );

  const padL = 170;
  const padR = 160;
  const padT = 200;
  const padB = 115;
  const plotW = CHART_W - padL - padR;
  const plotH = CHART_H - padT - padB;

  const maxDebt = niceMax(Math.max(initialLoan, ...rows.map((r) => r.endDebt)) * 1.05);
  const maxAnnual = niceMax(Math.max(...rows.map((r) => r.interestYear + r.principalYear + r.extraYear)) * 1.18);

  const n = rows.length;
  const stepX = plotW / n;
  const barW = Math.max(18, stepX * 0.62);

  // Horizontal grid lines (debt axis)
  const ticks = 4;
  ctx.font = '500 25px "Segoe UI", sans-serif';
  for (let i = 0; i <= ticks; i += 1) {
    const f = i / ticks;
    const y = padT + plotH - f * plotH;
    ctx.strokeStyle = i === 0 ? C.axis : C.grid;
    ctx.lineWidth = i === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(CHART_W - padR, y);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(fmtK(maxDebt * f), padL - 22, y);

    ctx.textAlign = 'left';
    ctx.fillText(fmtK(maxAnnual * f), CHART_W - padR + 22, y);
  }

  // Stacked bars (Zinsen bottom terracotta, Tilgung top sage)
  rows.forEach((r, idx) => {
    const cx = padL + idx * stepX + stepX / 2;
    const x = cx - barW / 2;
    const intH = (r.interestYear / maxAnnual) * plotH;
    const prinH = ((r.principalYear + r.extraYear) / maxAnnual) * plotH;

    ctx.fillStyle = 'rgba(156, 71, 63, 0.72)';
    ctx.fillRect(x, padT + plotH - intH, barW, intH);

    ctx.fillStyle = 'rgba(60, 102, 80, 0.74)';
    ctx.fillRect(x, padT + plotH - intH - prinH, barW, prinH);

    // X labels
    if (n <= 15 || r.year === 1 || r.year % 5 === 0 || r.year === n) {
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '500 24px "Segoe UI", sans-serif';
      ctx.fillText(`J${r.year}`, cx, padT + plotH + 22);
    }
  });

  // Zinsbindung marker
  if (fixedYears > 0 && fixedYears < n) {
    const mx = padL + fixedYears * stepX;
    ctx.save();
    ctx.strokeStyle = C.copper;
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(mx, padT);
    ctx.lineTo(mx, padT + plotH);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = C.copperDark;
    ctx.font = '600 24px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Ende Zinsbindung (J${fixedYears})`, mx, padT - 12);
  }

  // Restschuld line (Espresso)
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(padL, padT + plotH - (initialLoan / maxDebt) * plotH);
  rows.forEach((r, idx) => {
    const px = padL + (idx + 0.5) * stepX;
    const py = padT + plotH - (Math.max(0, r.endDebt) / maxDebt) * plotH;
    ctx.lineTo(px, py);
  });
  ctx.stroke();

  // Subtle axis labels
  ctx.fillStyle = C.muted;
  ctx.font = '600 21px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Linke Achse: Restschuld', padL, padT - 14);
  ctx.textAlign = 'right';
  ctx.fillText('Rechte Achse: Jahresleistung', CHART_W - padR, padT - 14);

  return canvas.toDataURL('image/png');
}

/* ---------- 2. PROJEKTION CHART (3 Szenarien + Eingezahlt + Zielkapital) ---------- */
export async function renderProjektionChartPng(params: {
  startCapitalEuro: number;
  targetCapitalEuro: number;
  rows: readonly { year: number; cumulativeContribEuro: number; lowEuro: number; planEuro: number; highEuro: number }[];
}): Promise<string | null> {
  const created = await createChartCanvas();
  if (!created || params.rows.length === 0) return null;
  const { canvas, ctx } = created;

  const { startCapitalEuro, targetCapitalEuro, rows } = params;
  drawTitleAndLegend(
    ctx,
    'Vermögens-Projektion · 3 Szenarien',
    `Entwicklung über ${rows.length} Jahre im Vergleich zu Einzahlungen`,
    [
      { label: 'Optimistisch (+2 %-Pkt.)', color: C.sage, style: 'line' },
      { label: 'Basis-Plan', color: C.copper, style: 'line' },
      { label: 'Vorsichtig (−2 %-Pkt.)', color: C.taupe, style: 'dash' },
    ]
  );

  const padL = 175;
  const padR = 230;
  const padT = 200;
  const padB = 115;
  const plotW = CHART_W - padL - padR;
  const plotH = CHART_H - padT - padB;

  const rawMax = Math.max(
    targetCapitalEuro,
    ...rows.map((r) => Math.max(r.highEuro, r.planEuro, r.cumulativeContribEuro))
  );
  const maxY = niceMax(rawMax * 1.08);
  const n = rows.length;
  const xAt = (yr: number) => padL + (yr / n) * plotW;
  const yAt = (v: number) => padT + plotH - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH;

  // Grid
  const ticks = 4;
  ctx.font = '500 25px "Segoe UI", sans-serif';
  for (let i = 0; i <= ticks; i += 1) {
    const f = i / ticks;
    const y = padT + plotH - f * plotH;
    ctx.strokeStyle = i === 0 ? C.axis : C.grid;
    ctx.lineWidth = i === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(CHART_W - padR, y);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(fmtK(maxY * f), padL - 22, y);
  }

  // X labels
  rows.forEach((r) => {
    if (r.year === 1 || r.year % 5 === 0 || r.year === n) {
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '500 24px "Segoe UI", sans-serif';
      ctx.fillText(`J${r.year}`, xAt(r.year), padT + plotH + 22);
    }
  });
  ctx.fillText('Start', xAt(0), padT + plotH + 22);

  // Shaded Eingezahlt area
  ctx.fillStyle = C.creamFill;
  ctx.beginPath();
  ctx.moveTo(xAt(0), yAt(0));
  ctx.lineTo(xAt(0), yAt(startCapitalEuro));
  rows.forEach((r) => ctx.lineTo(xAt(r.year), yAt(r.cumulativeContribEuro)));
  ctx.lineTo(xAt(n), yAt(0));
  ctx.closePath();
  ctx.fill();

  // Zielkapital dashed line
  if (targetCapitalEuro > 0 && targetCapitalEuro <= maxY) {
    const ty = yAt(targetCapitalEuro);
    ctx.save();
    ctx.strokeStyle = C.ink;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3.5;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.moveTo(padL, ty);
    ctx.lineTo(CHART_W - padR, ty);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = C.ink;
    ctx.font = '600 23px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Ziel: ${fmtEuroFull(targetCapitalEuro)}`, padL + 16, ty - 10);
  }

  const drawSeries = (vals: number[], color: string, width: number, dashed = false) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(xAt(0), yAt(startCapitalEuro));
    vals.forEach((v, idx) => ctx.lineTo(xAt(idx + 1), yAt(v)));
    ctx.stroke();
    ctx.restore();
  };

  drawSeries(rows.map((r) => r.lowEuro), C.taupe, 6, true);
  drawSeries(rows.map((r) => r.highEuro), C.sage, 8, false);
  drawSeries(rows.map((r) => r.planEuro), C.copper, 10, false);

  // End labels (spaced so never overlapping)
  const last = rows[rows.length - 1];
  const labels = [
    { y: yAt(last.highEuro), text: fmtK(last.highEuro), color: C.sage },
    { y: yAt(last.planEuro), text: fmtK(last.planEuro), color: C.copperDark },
    { y: yAt(last.lowEuro), text: fmtK(last.lowEuro), color: C.taupe },
    { y: yAt(last.cumulativeContribEuro), text: `Einz. ${fmtK(last.cumulativeContribEuro)}`, color: C.muted },
  ].sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i += 1) {
    if (labels[i].y - labels[i - 1].y < 42) labels[i].y = labels[i - 1].y + 42;
  }
  ctx.font = '700 26px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  labels.forEach((lb) => {
    ctx.fillStyle = lb.color;
    ctx.fillText(lb.text, xAt(n) + 22, lb.y);
  });

  // End dots
  [
    { v: last.highEuro, col: C.sage },
    { v: last.planEuro, col: C.copper },
    { v: last.lowEuro, col: C.taupe },
  ].forEach((d) => {
    ctx.fillStyle = d.col;
    ctx.beginPath();
    ctx.arc(xAt(n), yAt(d.v), 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 4;
    ctx.stroke();
  });

  return canvas.toDataURL('image/png');
}

/* ---------- 3. ENTNAHME-VERLAUF CHART (Mit 3-Töpfen vs. Ohne 3-Töpfe + Crash-Zone) ---------- */
export async function renderEntnahmeChartPng(params: {
  startCapitalEuro: number;
  startAge: number;
  rows: readonly {
    year: number;
    marketReturnDecimal: number;
    primaryEndBalanceEuro: number;
    bucketsEndBalanceEuro: number;
  }[];
}): Promise<string | null> {
  const created = await createChartCanvas();
  if (!created || params.rows.length === 0) return null;
  const { canvas, ctx } = created;

  const { startCapitalEuro, startAge, rows } = params;
  const last = rows[rows.length - 1];
  const diff = last.bucketsEndBalanceEuro - last.primaryEndBalanceEuro;

  drawTitleAndLegend(
    ctx,
    'Entnahme-Verlauf · 3-Töpfe-Effekt',
    `Alter ${startAge} → ${startAge + rows.length} · End-Differenz: ${diff >= 0 ? '+' : ''}${fmtEuroFull(diff)}`,
    [
      { label: 'Mit 3-Töpfen', color: C.sage, style: 'line' },
      { label: 'Ohne 3-Töpfe', color: C.copper, style: 'line' },
    ]
  );

  const padL = 175;
  const padR = 230;
  const padT = 200;
  const padB = 115;
  const plotW = CHART_W - padL - padR;
  const plotH = CHART_H - padT - padB;

  const rawMax = Math.max(
    startCapitalEuro,
    ...rows.map((r) => Math.max(r.primaryEndBalanceEuro, r.bucketsEndBalanceEuro))
  );
  const maxY = niceMax(rawMax * 1.1);
  const n = rows.length;
  const xAt = (yr: number) => padL + (yr / n) * plotW;
  const yAt = (v: number) => padT + plotH - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH;

  // Crash zone (all negative years, typically J1-J2)
  rows.forEach((r) => {
    if (r.marketReturnDecimal < 0) {
      const x0 = xAt(r.year - 1);
      const x1 = xAt(r.year);
      ctx.fillStyle = C.crashBand;
      ctx.fillRect(x0, padT, x1 - x0, plotH);
    }
  });
  const firstNeg = rows.find((r) => r.marketReturnDecimal < 0);
  if (firstNeg) {
    ctx.fillStyle = C.terracotta;
    ctx.font = '600 23px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Crash-Phase', xAt(firstNeg.year - 1) + 8, padT - 12);
  }

  // Grid
  const ticks = 4;
  ctx.font = '500 25px "Segoe UI", sans-serif';
  for (let i = 0; i <= ticks; i += 1) {
    const f = i / ticks;
    const y = padT + plotH - f * plotH;
    ctx.strokeStyle = i === 0 ? C.axis : C.grid;
    ctx.lineWidth = i === 0 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(CHART_W - padR, y);
    ctx.stroke();

    ctx.fillStyle = C.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(fmtK(maxY * f), padL - 22, y);
  }

  rows.forEach((r) => {
    if (r.year === 1 || r.year % 5 === 0 || r.year === n) {
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '500 24px "Segoe UI", sans-serif';
      ctx.fillText(`J${r.year}`, xAt(r.year), padT + plotH + 22);
    }
  });
  ctx.fillText('Start', xAt(0), padT + plotH + 22);

  const drawCurve = (vals: number[], color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xAt(0), yAt(startCapitalEuro));
    vals.forEach((v, idx) => ctx.lineTo(xAt(idx + 1), yAt(v)));
    ctx.stroke();
  };

  drawCurve(rows.map((r) => r.primaryEndBalanceEuro), C.copper, 8.5);
  drawCurve(rows.map((r) => r.bucketsEndBalanceEuro), C.sage, 9.5);

  // End dots + labels
  const labels = [
    { y: yAt(last.bucketsEndBalanceEuro), text: `3-Töpfe ${fmtK(last.bucketsEndBalanceEuro)}`, color: C.sage },
    { y: yAt(last.primaryEndBalanceEuro), text: `Ohne ${fmtK(last.primaryEndBalanceEuro)}`, color: C.copperDark },
  ].sort((a, b) => a.y - b.y);
  if (labels[1].y - labels[0].y < 46) labels[1].y = labels[0].y + 46;

  ctx.font = '700 25px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  labels.forEach((lb) => {
    ctx.fillStyle = lb.color;
    ctx.fillText(lb.text, xAt(n) + 20, lb.y);
  });

  [
    { v: last.bucketsEndBalanceEuro, col: C.sage },
    { v: last.primaryEndBalanceEuro, col: C.copper },
  ].forEach((d) => {
    ctx.fillStyle = d.col;
    ctx.beginPath();
    ctx.arc(xAt(n), yAt(d.v), 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.bg;
    ctx.lineWidth = 4;
    ctx.stroke();
  });

  return canvas.toDataURL('image/png');
}
