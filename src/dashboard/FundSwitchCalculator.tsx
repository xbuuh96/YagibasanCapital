import React, { useMemo, useState } from 'react';
import {
  SURFACE_TOOL,
  STATUS_CAUTION,
  STATUS_POSITIVE,
  STATUS_HINT,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { OptimisticReturnHint } from './MobileTabHelpers';
import {
  clamp,
  formatEuro,
  formatIntegerDE,
  formatAxisEuro,
  formatPercent,
  formatYearsMonths,
} from './KostenRoentgenParts';

const tightScaleMax = (rawMax: number): number => {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return 10000;
  const safe = Math.min(1e12, Math.max(1000, rawMax));
  const target = safe * 1.03;
  let step = 1000;
  if (target >= 50_000_000) step = Math.pow(10, Math.floor(Math.log10(target / 4)));
  else if (target >= 2_000_000) step = 500_000;
  else if (target >= 500_000) step = 100_000;
  else if (target >= 200_000) step = 50_000;
  else if (target >= 100_000) step = 20_000;
  else if (target >= 25_000) step = 10_000;
  else if (target >= 10_000) step = 5_000;
  return Math.ceil(target / step) * step;
};

export interface FundSwitchCalculatorProps {
  currentValue: number;
  onChangeCurrentValue: (v: number) => void;
  unrealizedGain: number;
  onChangeUnrealizedGain: (v: number) => void;
  oldFeePct: number;
  onChangeOldFeePct: (v: number) => void;
  newFeePct: number;
  onChangeNewFeePct: (v: number) => void;
  expectedReturnPct: number;
  onChangeExpectedReturnPct: (v: number) => void;
  freeAllowance: number;
  onChangeFreeAllowance: (v: number) => void;
  horizonYears: number;
  onChangeHorizonYears: (v: number) => void;
}

const EuroField: React.FC<{
  label: string;
  value: number;
  max?: number;
  tooltip?: { title: string; text: string };
  onChange: (v: number) => void;
}> = ({ label, value, max = 10_000_000, tooltip, onChange }) => (
  <label className="block min-w-0">
    <span className="flex h-5 items-center gap-1.5 text-[10.5px] font-medium text-[#efe7dd]/75">
      <span className="truncate">{label}</span>
      {tooltip && <InfoTooltip title={tooltip.title} text={tooltip.text} />}
    </span>
    <div className="relative mt-1">
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={formatIntegerDE(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^\d]/g, '');
          const num = digits === '' ? 0 : Number(digits);
          if (Number.isFinite(num)) onChange(clamp(num, 0, max));
        }}
        className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
      />
      <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-[#efe7dd]/55">
        €
      </span>
    </div>
  </label>
);

const PctField: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  accent?: boolean;
  onChange: (v: number) => void;
}> = ({ label, value, min = 0, max = 15, step = 0.05, accent = false, onChange }) => (
  <label className="block min-w-0">
    <span className="flex h-5 items-center text-[10.5px] font-medium text-[#efe7dd]/75 truncate">
      {label}
    </span>
    <div className="relative mt-1">
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value) || 0, min, max))}
        className={`wb-unit-input min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-3 pr-6 text-sm tabular-nums outline-none focus:border-[#e0937a] ${
          accent ? 'font-semibold text-[#e0937a]' : 'font-medium text-[#efe7dd]'
        }`}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[10.5px] text-[#efe7dd]/55">
        %
      </span>
    </div>
  </label>
);

export const FundSwitchCalculator: React.FC<FundSwitchCalculatorProps> = ({
  currentValue,
  onChangeCurrentValue,
  unrealizedGain,
  onChangeUnrealizedGain,
  oldFeePct,
  onChangeOldFeePct,
  newFeePct,
  onChangeNewFeePct,
  expectedReturnPct,
  onChangeExpectedReturnPct,
  freeAllowance,
  onChangeFreeAllowance,
  horizonYears,
  onChangeHorizonYears,
}) => {
  const [tfPct, setTfPct] = useState<number>(30);
  const [taxRatePct, setTaxRatePct] = useState<number>(26.375);
  const [includeEndTax, setIncludeEndTax] = useState<boolean>(false);
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  const safeValue = Math.max(0, currentValue);
  const safeGain = clamp(unrealizedGain, 0, safeValue);
  const safeHorizon = clamp(horizonYears, 5, 30);

  const sim = useMemo(() => {
    const tfFactor = 1 - tfPct / 100;
    const taxRate = clamp(taxRatePct, 0, 50) / 100;

    // Sofortige Verkaufssteuer bei Umschichtung
    const taxableNow = Math.max(0, safeGain * tfFactor - Math.max(0, freeAllowance));
    const immediateTax = taxableNow * taxRate;

    const costBasisKeep = Math.max(0, safeValue - safeGain);
    const startSwitch = Math.max(0, safeValue - immediateTax);
    const costBasisSwitch = startSwitch;

    const mKeep = Math.pow(1 + Math.max(-0.5, (expectedReturnPct - oldFeePct) / 100), 1 / 12) - 1;
    const mSwitch = Math.pow(1 + Math.max(-0.5, (expectedReturnPct - newFeePct) / 100), 1 / 12) - 1;

    let bKeepGross = safeValue;
    let bSwitchGross = startSwitch;

    const netAfterEndTax = (bal: number, basis: number): number => {
      if (!includeEndTax) return bal;
      const g = Math.max(0, bal - basis);
      return bal - g * tfFactor * taxRate;
    };

    const pts = [
      {
        year: 0,
        keep: netAfterEndTax(bKeepGross, costBasisKeep),
        switchVal: netAfterEndTax(bSwitchGross, costBasisSwitch),
      },
    ];

    let breakEvenMonths: number | null =
      netAfterEndTax(bSwitchGross, costBasisSwitch) >=
      netAfterEndTax(bKeepGross, costBasisKeep)
        ? 0
        : null;
    let breakEvenVal: number | null =
      breakEvenMonths === 0 ? netAfterEndTax(bSwitchGross, costBasisSwitch) : null;

    for (let y = 1; y <= safeHorizon; y += 1) {
      for (let m = 0; m < 12; m += 1) {
        bKeepGross *= 1 + mKeep;
        bSwitchGross *= 1 + mSwitch;
        if (breakEvenMonths === null) {
          const kv = netAfterEndTax(bKeepGross, costBasisKeep);
          const sv = netAfterEndTax(bSwitchGross, costBasisSwitch);
          if (sv >= kv) {
            breakEvenMonths = (y - 1) * 12 + m + 1;
            breakEvenVal = (kv + sv) / 2;
          }
        }
      }
      pts.push({
        year: y,
        keep: netAfterEndTax(bKeepGross, costBasisKeep),
        switchVal: netAfterEndTax(bSwitchGross, costBasisSwitch),
      });
    }

    const lastPt = pts[pts.length - 1];
    const diffEnd = lastPt.switchVal - lastPt.keep;

    return {
      immediateTax,
      pts,
      breakEvenMonths,
      breakEvenVal,
      diffEnd,
      last: lastPt,
    };
  }, [
    safeValue,
    safeGain,
    safeHorizon,
    tfPct,
    taxRatePct,
    freeAllowance,
    expectedReturnPct,
    oldFeePct,
    newFeePct,
    includeEndTax,
  ]);

  const yMax = tightScaleMax(
    Math.max(1000, ...sim.pts.map((p) => Math.max(p.keep, p.switchVal)))
  );
  const currentYear = new Date().getFullYear();
  const activePt =
    (hoveredYear !== null ? sim.pts.find((p) => p.year === hoveredYear) : undefined) ??
    sim.last;

  const breakEvenYearFrac =
    sim.breakEvenMonths !== null && sim.breakEvenMonths > 0
      ? sim.breakEvenMonths / 12
      : null;

  return (
    <div className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-5 sm:p-6 space-y-5`}>
      {/* Kopfzeile */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 border-b border-white/[0.08] pb-3.5">
        <div>
          <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            Umschichtungs-Check
          </p>
          <h4 className="wb-print-ink mt-1 font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
            Alt-Fonds behalten oder jetzt in ETF wechseln?
          </h4>
          <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
            Berechnet die sofortige Verkaufssteuer gegen die dauerhafte Gebühren-Ersparnis bis zum Break-even.
          </p>
        </div>

        {/* Mobile (< lg): ruhige 1-Zeilen-Switch-Reihe */}
        <button
          type="button"
          role="switch"
          aria-checked={includeEndTax}
          onClick={() => setIncludeEndTax((v) => !v)}
          className="wb-no-print lg:hidden flex min-h-[44px] w-full items-center justify-between gap-3 border-t border-white/[0.07] pt-2.5 text-left text-xs text-[#efe7dd]/80 cursor-pointer bg-transparent"
        >
          <span>Endsteuer berücksichtigen</span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
              includeEndTax
                ? 'border-[#e0937a]/70 bg-[#e0937a]/30'
                : 'border-white/15 bg-white/[0.08]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                includeEndTax
                  ? 'translate-x-6 bg-[#e0937a]'
                  : 'translate-x-1 bg-[#efe7dd]/60'
              }`}
            />
          </span>
        </button>

        {/* Desktop (lg+): unveränderter Toggle-Button */}
        <button
          type="button"
          onClick={() => setIncludeEndTax((v) => !v)}
          aria-pressed={includeEndTax}
          className={`wb-no-print hidden lg:inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
            includeEndTax
              ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#e0937a]'
              : 'border-white/[0.12] bg-[#0e0c0b] text-[#efe7dd]/70 hover:border-[#e0937a]/40'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              includeEndTax ? 'bg-[#e0937a]' : 'bg-[#efe7dd]/35'
            }`}
          />
          <span>Endsteuer berücksichtigen</span>
        </button>
      </div>

      {/* Eingaben (kompakt, 2 Reihen) */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 lg:gap-3">
          <EuroField
            label="Aktueller Fonds-Wert"
            value={currentValue}
            onChange={(v) => {
              onChangeCurrentValue(v);
              if (unrealizedGain > v) onChangeUnrealizedGain(v);
            }}
          />
          <EuroField
            label="Davon bisheriger Gewinn"
            value={safeGain}
            max={safeValue}
            onChange={(v) => onChangeUnrealizedGain(clamp(v, 0, safeValue))}
          />
          <div className="col-span-2 lg:col-span-1">
            <EuroField
              label="Freier Sparer-Pauschbetrag"
              value={freeAllowance}
              max={2000}
              tooltip={{
                title: 'Sparer-Pauschbetrag',
                text: 'Falls du deinen Pauschbetrag dieses Jahr noch nicht genutzt hast (1.000 € Einzelveranlagung / 2.000 € Zusammenveranlagung).',
              }}
              onChange={onChangeFreeAllowance}
            />
            <div className="wb-no-print mt-1.5 grid grid-cols-3 lg:flex gap-1.5">
              {[0, 1000, 2000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeFreeAllowance(preset)}
                  className={`min-h-[44px] lg:min-h-[28px] rounded-md border px-2.5 lg:px-2 text-[11px] lg:text-[10px] font-medium tabular-nums transition cursor-pointer ${
                    freeAllowance === preset
                      ? 'border-[#e0937a]/60 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/55 hover:text-[#efe7dd]'
                  }`}
                >
                  {formatIntegerDE(preset)} €
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <PctField
            label="Alt-Fonds Kosten p. a."
            value={oldFeePct}
            max={5}
            onChange={onChangeOldFeePct}
          />
          <PctField
            label="Neuer ETF Kosten p. a."
            value={newFeePct}
            max={3}
            accent
            onChange={onChangeNewFeePct}
          />
          <PctField
            label="Erwartete Brutto-Rendite"
            value={expectedReturnPct}
            min={0}
            max={999}
            step={0.1}
            onChange={onChangeExpectedReturnPct}
          />
          <label className="block min-w-0">
            <span className="flex h-5 items-center justify-between text-[10.5px] font-medium text-[#efe7dd]/75 tabular-nums">
              <span>Horizont</span>
              <strong className="text-[#efe7dd]">{safeHorizon} J.</strong>
            </span>
            <div className="mt-1 flex min-h-[44px] items-center rounded-lg border border-white/10 bg-[#0b0b0b] px-3">
              <input
                type="range"
                min={5}
                max={30}
                step={1}
                aria-label="Umschichtungs-Check Horizont"
                value={safeHorizon}
                onChange={(e) => onChangeHorizonYears(Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                    ((safeHorizon - 5) / 25) * 100
                  }%, #262321 ${((safeHorizon - 5) / 25) * 100}%, #262321 100%)`,
                }}
              />
            </div>
          </label>
        </div>
        <OptimisticReturnHint ratePct={expectedReturnPct} />

        {/* Steuer-Annahme-Zeile */}
        <div className="border-t border-white/[0.07] pt-3 space-y-2.5 lg:space-y-0 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-3 lg:rounded-lg lg:border lg:border-white/[0.07] lg:bg-[#0e0c0c]/80 lg:px-3 lg:py-2 text-[11px]">
          <div className="space-y-1.5 lg:space-y-0 lg:flex lg:flex-wrap lg:items-center lg:gap-1.5">
            <span className="block lg:inline text-[#efe7dd]/55 lg:mr-1">Teilfreistellung:</span>
            <div className="grid grid-cols-3 gap-2 lg:flex lg:flex-wrap lg:items-center lg:gap-1.5">
              {[
                { val: 30, label: '30 % Aktienfonds', mobileLabel: '30 % Aktien' },
                { val: 15, label: '15 % Mischfonds', mobileLabel: '15 % Misch' },
                { val: 0, label: '0 %', mobileLabel: '0 %' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setTfPct(opt.val)}
                  className={`min-h-[44px] lg:min-h-[30px] rounded-md border px-2 font-medium transition cursor-pointer whitespace-nowrap text-center ${
                    tfPct === opt.val
                      ? 'border-[#e0937a]/60 bg-[#e0937a]/15 text-[#e0937a]'
                      : 'border-white/10 bg-[#141212] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  <span className="lg:hidden">{opt.mobileLabel}</span>
                  <span className="hidden lg:inline">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex lg:inline-flex items-center justify-between lg:justify-start gap-2 text-[#efe7dd]/65 tabular-nums">
            <span>Abgeltungssteuer inkl. Soli:</span>
            <span className="inline-flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={45}
                step={0.05}
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(clamp(Number(e.target.value) || 0, 0, 45))}
                className="min-h-[44px] lg:min-h-[30px] w-20 rounded-md border border-white/15 bg-[#0b0b0b] px-2 text-right text-xs lg:text-[11px] text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
              <span>%</span>
            </span>
          </label>
        </div>
      </div>

      {/* 3 kompakte Ergebnis-Kacheln */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
        <div className={`col-span-2 sm:col-span-1 rounded-xl border ${STATUS_CAUTION.border} bg-[#130f0f] p-3.5`}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
            Sofortige Verkaufssteuer
          </p>
          <p className={`mt-1 font-serif-elegant text-xl font-bold ${STATUS_CAUTION.text}`}>
            {sim.immediateTax > 0 ? `\u2212${formatEuro(sim.immediateTax)}` : '0 €'}
          </p>
          <p className="text-[10.5px] text-[#efe7dd]/50">
            auf {formatEuro(safeGain)} Gewinn ({tfPct} % Teilfr.)
          </p>
        </div>

        <div className="rounded-xl border border-[#7ab093]/40 bg-[#7ab093]/[0.06] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
            Break-even (überholt nach)
          </p>
          <p className={`mt-1 font-serif-elegant text-xl font-bold ${STATUS_POSITIVE.text}`}>
            {sim.breakEvenMonths === 0
              ? 'Sofort'
              : sim.breakEvenMonths !== null
                ? formatYearsMonths(sim.breakEvenMonths)
                : `> ${safeHorizon} J.`}
          </p>
          <p className="text-[10.5px] text-[#efe7dd]/50">
            {oldFeePct > newFeePct
              ? `${(oldFeePct - newFeePct).toFixed(2).replace('.', ',')}\u00a0%-Pkt. p.\u00a0a. günstiger`
              : 'Kein Kostenvorteil eingestellt'}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.09] bg-[#0e0c0c] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
            Vorteil nach {safeHorizon} J.
          </p>
          <p
            className={`mt-1 font-serif-elegant text-xl font-bold ${
              sim.diffEnd >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
            }`}
          >
            {sim.diffEnd >= 0
              ? `+${formatEuro(sim.diffEnd)}`
              : `\u2212${formatEuro(Math.abs(sim.diffEnd))}`}
          </p>
          <p className="text-[10.5px] text-[#efe7dd]/50">
            Umschichten vs. Behalten ·{' '}
            <strong className="text-[#efe7dd]/70">
              {includeEndTax ? 'nach Endsteuer' : 'vor Endsteuer'}
            </strong>
          </p>
        </div>
      </div>

      {/* Schlanker 2-Linien-SVG-Chart */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] tabular-nums">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
              <span className="h-0.5 w-4 bg-[#e0937a]" /> Umschichten ({formatPercent(newFeePct, 2, 2)})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
              <span className="w-4 border-t border-dashed border-[#efe7dd]/60" /> Behalten ({formatPercent(oldFeePct, 2, 2)})
            </span>
            {breakEvenYearFrac !== null && (
              <span className={`inline-flex items-center gap-1.5 ${STATUS_POSITIVE.text}`}>
                <span className="h-2.5 w-0.5 bg-[#7ab093]" /> Break-even ({formatYearsMonths(sim.breakEvenMonths)})
              </span>
            )}
          </div>
          <span className="text-[#efe7dd]/60">
            {currentYear + activePt.year} (J{activePt.year}):{' '}
            <strong className="text-[#e0937a]">{formatEuro(activePt.switchVal)}</strong> vs.{' '}
            <strong className="text-[#efe7dd]/80">{formatEuro(activePt.keep)}</strong>
          </span>
        </div>

        <div className="flex items-stretch gap-2">
          <div className="flex w-12 sm:w-14 shrink-0 flex-col justify-between text-right text-[10px] text-[#efe7dd]/60 tabular-nums py-0.5">
            <span>{formatAxisEuro(yMax)}</span>
            <span>{formatAxisEuro(yMax * 0.5)}</span>
            <span>0 €</span>
          </div>
          <div
            className="relative flex-1 h-40 sm:h-48 min-w-0"
            onMouseLeave={() => setHoveredYear(null)}
          >
            <svg
              viewBox="0 0 600 180"
              preserveAspectRatio="none"
              className="block h-full w-full"
              role="img"
              aria-label="Vergleich Alt-Fonds behalten gegen in ETF umschichten"
            >
              <line x1={0} x2={600} y1={0} y2={0} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
              <line x1={0} x2={600} y1={90} y2={90} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
              <line x1={0} x2={600} y1={180} y2={180} stroke="rgba(255,255,255,0.1)" strokeWidth={1} />

              <path
                d={sim.pts
                  .map((p, i) => {
                    const x = (p.year / Math.max(1, safeHorizon)) * 600;
                    const y = 180 - clamp(p.keep / yMax, 0, 1) * 180;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="rgba(239,231,221,0.58)"
                strokeWidth={2}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={sim.pts
                  .map((p, i) => {
                    const x = (p.year / Math.max(1, safeHorizon)) * 600;
                    const y = 180 - clamp(p.switchVal / yMax, 0, 1) * 180;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="#e0937a"
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
              />

              {sim.pts.map((p) => {
                const slot = 600 / Math.max(1, sim.pts.length - 1);
                const cx = (p.year / Math.max(1, safeHorizon)) * 600;
                return (
                  <rect
                    key={p.year}
                    x={cx - slot / 2}
                    y={0}
                    width={slot}
                    height={180}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredYear(p.year)}
                    onClick={() => setHoveredYear(p.year)}
                  />
                );
              })}
            </svg>

            {breakEvenYearFrac !== null && (
              <>
                <div
                  className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#7ab093]/75"
                  style={{
                    left: `${clamp((breakEvenYearFrac / Math.max(1, safeHorizon)) * 100, 0, 100)}%`,
                  }}
                />
                {sim.breakEvenVal !== null && (
                  <span
                    aria-hidden="true"
                    title={`Break-even nach ${formatYearsMonths(sim.breakEvenMonths)}: ca. ${formatEuro(sim.breakEvenVal)}`}
                    className="pointer-events-none hidden lg:block absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#121010] bg-[#7ab093] shadow-[0_0_0_3px_rgba(122,176,147,0.22)]"
                    style={{
                      left: `${clamp((breakEvenYearFrac / Math.max(1, safeHorizon)) * 100, 0, 100)}%`,
                      top: `${clamp((1 - sim.breakEvenVal / yMax) * 100, 0, 100)}%`,
                    }}
                  />
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex justify-between pl-14 sm:pl-16 text-[10px] text-[#efe7dd]/60 tabular-nums">
          <span>{currentYear}</span>
          <span>
            {currentYear + Math.round(safeHorizon / 2)} (J{Math.round(safeHorizon / 2)})
          </span>
          <span>
            {currentYear + safeHorizon} (J{safeHorizon})
          </span>
        </div>
      </div>

      {/* 1-Satz-Empfehlung */}
      <p
        className={`border-l-2 pl-3 py-0.5 text-xs leading-relaxed lg:rounded-lg lg:border lg:px-3.5 lg:py-2.5 ${
          sim.breakEvenMonths !== null && sim.breakEvenMonths <= safeHorizon * 12
            ? `border-l-[#7ab093]/70 ${STATUS_POSITIVE.text} lg:border-[#7ab093]/30 lg:bg-[#7ab093]/[0.09]`
            : `border-l-[#d8a47f]/70 ${STATUS_HINT.text} lg:border-[#d8a47f]/25 lg:bg-[#d8a47f]/[0.07]`
        }`}
      >
        {oldFeePct <= newFeePct ? (
          'Der neue ETF ist aktuell nicht günstiger als der Alt-Fonds – eine Umschichtung lohnt sich aus Kostengründen nicht.'
        ) : sim.breakEvenMonths === 0 ? (
          'Durch den Sparer-Pauschbetrag oder fehlende Gewinne fällt kaum Steuer an – der günstigere ETF liegt sofort vorn.'
        ) : sim.breakEvenMonths !== null ? (
          <>
            Trotz ca. <strong>{formatEuro(sim.immediateTax)}</strong> Steuer holt der günstige ETF den Alt-Fonds nach rund{' '}
            <strong>{formatYearsMonths(sim.breakEvenMonths)}</strong> wieder ein — danach arbeitest du dauerhaft günstiger.
          </>
        ) : (
          <>
            Innerhalb von {safeHorizon} Jahren holt der Wechsel die ca.{' '}
            <strong>{formatEuro(sim.immediateTax)}</strong> Verkaufssteuer noch nicht auf – bei längerem Horizont steigt der Vorteil weiter.
          </>
        )}
      </p>

      <p className="text-[11px] leading-relaxed text-[#efe7dd]/75 border-l-2 border-[#e0937a]/45 pl-3">
        Wichtig: Wenn du einen bestehenden ETF nur zu einem anderen Broker mitnimmst, nutze einen kostenlosen{' '}
        <strong className="text-[#efe7dd]">Depotübertrag</strong> statt Verkauf – so fällt beim Wechsel typischerweise keine Verkaufssteuer an.
      </p>

      <p className="wb-print-muted text-[10.5px] leading-relaxed text-[#efe7dd]/55">
        Vereinfachte Modellrechnung zur allgemeinen Finanzbildung – Altbestände vor 2009, Vorabpauschale und Kirchensteuer bitte individuell prüfen; keine Steuerberatung.
      </p>
    </div>
  );
};
