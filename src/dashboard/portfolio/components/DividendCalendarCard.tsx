import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Globe,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import {
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
} from '../../dashboardTheme';
import { getCatalogAssetById } from '../catalog';
import { collectActualDividendsByYearMonth } from '../portfolioLedger';
import { aggregatePortfolio, calcPositionMetrics } from '../portfolioMath';
import type { CatalogAsset, PortfolioPosition, PortfolioState } from '../types';
import { AssetLogoBadge, buildPositionLogoInput } from './AssetLogoBadge';
import {
  MONTH_SHORT_LABELS_DE,
  formatEuroDe,
  formatPctDe,
} from './portfolioFormatters';

const MONTH_INITIALS_DE: readonly string[] = [
  'J',
  'F',
  'M',
  'A',
  'M',
  'J',
  'J',
  'A',
  'S',
  'O',
  'N',
  'D',
];

const MONTH_FULL_NAMES_DE: readonly string[] = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

/**
 * Ruhige, markenkonforme Quiet-Luxury-Palette für gestapelte Ausschüttungs-Balken
 * (kein Gelb/Amber, kein Neon, harmonisch auf Anthrazit #121010).
 */
export const DIVIDEND_STACK_PALETTE: readonly string[] = [
  '#e0937a',
  '#efe7dd',
  '#d4b37e',
  '#7ab093',
  '#c47a63',
  '#a89b8d',
  '#9b8578',
  '#86939a',
];

function getNiceDividendAxis(rawMax: number): { max: number; ticks: number[] } {
  if (!Number.isFinite(rawMax) || rawMax <= 0) {
    return { max: 100, ticks: [100, 50, 0] };
  }
  const targetSteps = 3;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, roughStep))));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;
  const step = Math.max(5, Math.round(niceNorm * mag));
  const count = Math.max(2, Math.ceil(rawMax / step));
  const max = step * count;
  const ticks: number[] = [];
  for (let i = count; i >= 0; i -= 1) {
    ticks.push(step * i);
  }
  return { max, ticks };
}

function formatAxisEuroClean(val: number): string {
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

export interface DividendCalendarCardProps {
  portfolioState: PortfolioState;
  selectedAccountId: string;
  accountLabel?: string;
  pauschbetragEuro: number;
  estimatedCashInterestEuro?: number;
  monthlyFixedEuro?: number;
  onNavigateToSteuern?: () => void;
  onOpenAddPosition: () => void;
}

interface PayerLegendItem {
  positionId: string;
  position: PortfolioPosition;
  asset?: CatalogAsset;
  title: string;
  ticker: string;
  annualEuro: number;
  yieldPct: number;
  color: string;
  orderIdx: number;
}

interface MonthPayerItem {
  position: PortfolioPosition;
  asset?: CatalogAsset;
  title: string;
  ticker: string;
  amountEuro: number;
  yieldPct: number;
  color: string;
  orderIdx: number;
  isActual?: boolean;
  withholdingTaxEur?: number;
  domesticTaxEur?: number;
  netAmountEuro?: number;
}

export const DividendCalendarCard: React.FC<DividendCalendarCardProps> = ({
  portfolioState,
  selectedAccountId,
  accountLabel,
  pauschbetragEuro,
  estimatedCashInterestEuro = 0,
  monthlyFixedEuro = 1500,
  onNavigateToSteuern,
  onOpenAddPosition,
}) => {
  const activePositions = useMemo(
    () =>
      selectedAccountId === 'all'
        ? portfolioState.positions
        : portfolioState.positions.filter(
            (p) => p.accountId === selectedAccountId
          ),
    [portfolioState.positions, selectedAccountId]
  );

  const fullAgg = useMemo(
    () => aggregatePortfolio(portfolioState),
    [portfolioState]
  );

  const viewState = useMemo(
    (): PortfolioState =>
      selectedAccountId === 'all'
        ? portfolioState
        : { ...portfolioState, positions: activePositions },
    [portfolioState, selectedAccountId, activePositions]
  );

  const viewAgg = useMemo(() => aggregatePortfolio(viewState), [viewState]);

  const calendarData = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const accountPosIds = new Set(activePositions.map((p) => p.id));
    // Strikter YYYY-MM-Abgleich — keine jahresübergreifende Überschreibung!
    const actualByKey = collectActualDividendsByYearMonth(
      portfolioState.transactions ?? [],
      accountPosIds,
      currentYear
    );

    const monthlyTotals = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const monthlyHasActual = Array.from({ length: 12 }, () => false);
    let ytdActualGrossEur = 0;
    let ytdActualWithholdingEur = 0;
    let ytdActualDomesticTaxEur = 0;
    let ytdActualNetEur = 0;
    let ytdActualCount = 0;

    for (const entry of Array.from(actualByKey.values())) {
      ytdActualGrossEur += entry.grossEur;
      ytdActualWithholdingEur += entry.withholdingTaxEur;
      ytdActualDomesticTaxEur += entry.domesticTaxEur;
      ytdActualNetEur += entry.netEur;
      ytdActualCount += entry.count;
    }

    const rawPayingEntries: {
      pos: PortfolioPosition;
      asset?: CatalogAsset;
      title: string;
      ticker: string;
      annualEuro: number;
      yieldPct: number;
      schedule: number[];
      isUsWithholding: boolean;
    }[] = [];

    let hasKnownCostInView = false;

    for (const pos of activePositions) {
      const asset = getCatalogAssetById(pos.catalogId);
      const m = calcPositionMetrics(
        pos,
        asset,
        portfolioState.fxUsdToEur,
        portfolioState.transactions
      );
      if (m.hasKnownCostBasis) {
        hasKnownCostInView = true;
      }

      // Prüfe, ob diese (ggf. bereits geschlossene!) Position im laufenden Jahr echte Ist-Dividenden hat
      let actualSumForPos = 0;
      const mergedSchedule = [...m.dividendMonthlySchedule];
      let posHasActual = false;
      for (let idx = 0; idx < 12; idx += 1) {
        const ym = `${currentYear}-${String(idx + 1).padStart(2, '0')}`;
        const act = actualByKey.get(`${pos.id}|${ym}`);
        if (act) {
          mergedSchedule[idx] = act.grossEur;
          actualSumForPos += act.grossEur;
          posHasActual = true;
          monthlyHasActual[idx] = true;
        } else if (pos.isClosed) {
          mergedSchedule[idx] = 0;
        }
      }

      const annualEuro = posHasActual
        ? mergedSchedule.reduce((s, v) => s + v, 0)
        : m.expectedAnnualDividendEuro;

      if (annualEuro <= 0.01 && (m.marketValueEuro <= 0 || m.expectedAnnualDividendEuro <= 0)) {
        continue;
      }

      const title =
        asset?.shortName ?? pos.customName ?? asset?.name ?? 'Position';
      const ticker = asset?.ticker ?? pos.customTicker ?? 'DIV';
      const isUsWithholding = Boolean(
        asset &&
          (asset.country === 'USA' ||
            asset.kind === 'stock_us' ||
            asset.kind === 'etf_us')
      );

      rawPayingEntries.push({
        pos,
        asset,
        title,
        ticker,
        annualEuro: annualEuro > 0 ? annualEuro : actualSumForPos,
        yieldPct: m.effectiveDividendYieldPct,
        schedule: mergedSchedule,
        isUsWithholding,
      });
    }

    // Deterministische Sortierung für stabile, kollisionsfreie Farbzuweisung über alle 12 Monate
    rawPayingEntries.sort((a, b) => {
      if (Math.abs(b.annualEuro - a.annualEuro) > 0.001) {
        return b.annualEuro - a.annualEuro;
      }
      const keyA = a.asset?.id ?? a.pos.id;
      const keyB = b.asset?.id ?? b.pos.id;
      return keyA.localeCompare(keyB);
    });

    const allPayers: PayerLegendItem[] = rawPayingEntries.map((entry, idx) => ({
      positionId: entry.pos.id,
      position: entry.pos,
      asset: entry.asset,
      title: entry.title,
      ticker: entry.ticker,
      annualEuro: entry.annualEuro,
      yieldPct: entry.yieldPct,
      color: DIVIDEND_STACK_PALETTE[idx % DIVIDEND_STACK_PALETTE.length],
      orderIdx: idx,
    }));

    const payersByMonth: MonthPayerItem[][] = Array.from(
      { length: 12 },
      () => []
    );

    rawPayingEntries.forEach((entry, orderIdx) => {
      const color =
        DIVIDEND_STACK_PALETTE[orderIdx % DIVIDEND_STACK_PALETTE.length];
      for (let idx = 0; idx < 12; idx += 1) {
        const amt = entry.schedule[idx];
        if (amt > 0.01) {
          const ym = `${currentYear}-${String(idx + 1).padStart(2, '0')}`;
          const act = actualByKey.get(`${entry.pos.id}|${ym}`);
          monthlyTotals[idx] += amt;
          payersByMonth[idx].push({
            position: entry.pos,
            asset: entry.asset,
            title: entry.title,
            ticker: entry.ticker,
            amountEuro: amt,
            yieldPct: entry.yieldPct,
            color,
            orderIdx,
            ...(act
              ? {
                  isActual: true,
                  withholdingTaxEur: act.withholdingTaxEur,
                  domesticTaxEur: act.domesticTaxEur,
                  netAmountEuro: act.netEur,
                }
              : {}),
          });
        }
      }
    });

    // Im Stack: konsistente Reihenfolge (größter Jahreszahler unten im Balken)
    for (const list of payersByMonth) {
      list.sort((a, b) => a.orderIdx - b.orderIdx);
    }

    const annualTotal = monthlyTotals.reduce((s, v) => s + v, 0);
    const nowMonthIdx = new Date().getMonth(); // 0..11

    let nextPayoutMonthIdx: number | null = null;
    for (let offset = 0; offset < 12; offset += 1) {
      const candidate = (nowMonthIdx + offset) % 12;
      if (monthlyTotals[candidate] > 0.01) {
        nextPayoutMonthIdx = candidate;
        break;
      }
    }

    const hasUsDividendPayer = rawPayingEntries.some(
      (e) => e.isUsWithholding && e.annualEuro > 0.01
    );

    return {
      currentYear,
      monthlyTotals,
      monthlyHasActual,
      payersByMonth,
      allPayers,
      annualTotal,
      nextPayoutMonthIdx,
      nowMonthIdx,
      hasUsDividendPayer,
      hasKnownCostInView,
      ytdActualGrossEur,
      ytdActualWithholdingEur,
      ytdActualDomesticTaxEur,
      ytdActualNetEur,
      ytdActualCount,
    };
  }, [activePositions, portfolioState.fxUsdToEur, portfolioState.transactions]);

  // Getrennte Pin- & Hover-Zustände, damit der nächste Zahlungs-Monat (z. B. Dez) stabil vorselektiert bleibt
  const [pinnedMonthIdx, setPinnedMonthIdx] = useState<number | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [highlightedPosId, setHighlightedPosId] = useState<string | null>(null);
  const [usTaxNoteOpenMobile, setUsTaxNoteOpenMobile] = useState<boolean>(false);

  if (activePositions.length === 0) {
    return (
      <div className={`${SURFACE_LEDGER} p-5 space-y-3`}>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
          12-Monats-Dividendenkalender
        </p>
        <p className="text-xs sm:text-sm text-[#efe7dd]/75 leading-relaxed">
          Hinterlege ausschüttende ETFs oder Dividenden-Aktien (z. B. IUSA,
          Allianz, Realty Income), um deinen geschätzten Cashflow über alle 12
          Kalendermonate und die Auslastung deines Sparer-Pauschbetrags zu sehen.
        </p>
        <button
          type="button"
          onClick={onOpenAddPosition}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Ausschütter hinzufügen</span>
        </button>
      </div>
    );
  }

  const effectiveSelectedMonth =
    hoveredMonthIdx ??
    pinnedMonthIdx ??
    calendarData.nextPayoutMonthIdx ??
    calendarData.nowMonthIdx;

  // Für die Detailbox: absteigend nach Monatsbetrag sortieren
  const selectedMonthPayers = [...(calendarData.payersByMonth[effectiveSelectedMonth] ?? [])].sort(
    (a, b) => b.amountEuro - a.amountEuro
  );
  const selectedMonthTotal =
    calendarData.monthlyTotals[effectiveSelectedMonth] ?? 0;

  const maxMonthVal = Math.max(0, ...calendarData.monthlyTotals);
  const axis = getNiceDividendAxis(maxMonthVal);

  // Gesamt-Dividendenrendite & Yield on Cost (YoC) im gewählten Depot
  const portfolioDivYieldPct =
    viewAgg.totalValueEuro > 0
      ? (calendarData.annualTotal / viewAgg.totalValueEuro) * 100
      : 0;
  const portfolioYocPct =
    calendarData.hasKnownCostInView && viewAgg.totalCostBasisEuro > 0
      ? (calendarData.annualTotal / viewAgg.totalCostBasisEuro) * 100
      : null;

  const monthlyAvgEuro = calendarData.annualTotal / 12;
  const safeMonthlyFixed = Math.max(100, Math.round(monthlyFixedEuro || 1500));

  const cashflowMilestones = [
    { id: 'mobile', label: 'Handytarif', targetEuro: 30 },
    { id: 'internet', label: 'Internet', targetEuro: 45 },
    { id: 'groceries', label: 'Wocheneinkauf', targetEuro: 300 },
    { id: 'fixed', label: 'Fixkosten', targetEuro: safeMonthlyFixed },
  ];

  // Sparer-Pauschbetrag-Check (immer über das Gesamtdepot + echte Tagesgeld-/Reservezinsen)
  const safeFsa = Math.max(1000, pauschbetragEuro || 1000);
  const safeCashInterest = Math.max(0, estimatedCashInterestEuro || 0);
  const totalEstimatedErtraege =
    fullAgg.expectedAnnualDividendEuro + safeCashInterest;
  const fsaUsedPct = Math.min(100, (totalEstimatedErtraege / safeFsa) * 100);
  const fsaRemainingEuro = safeFsa - totalEstimatedErtraege;

  return (
    <div className={`${SURFACE_LEDGER} p-4 sm:p-5 space-y-5`}>
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Calendar className="h-4 w-4 text-[#e0937a]" />
            <h3 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              12-Monats-Ausschüttungskalender
              {accountLabel ? ` · ${accountLabel}` : ''}
            </h3>
            <InfoTooltip
              title="12-Monats-Dividendenkalender"
              text="Schätzt deine monatlichen Brutto-Ausschüttungen anhand der typischen Zahlungsmonate und prüft, wie viel deines Freistellungsauftrags bereits genutzt wird."
            />
            <span className="hidden lg:inline-flex rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a]">
              ca.-Richtwerte (editierbar, vor Steuern &amp; Teilfreistellung)
            </span>
          </div>
          <span className="lg:hidden inline-flex w-fit whitespace-nowrap mt-2 mb-3 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a]">
            ca.-Richtwerte · vor Steuern
          </span>
          <p className="text-xs text-[#efe7dd]/65">
            Voraussichtliche Brutto-Ausschüttungen nach Zahlern und typischen
            Monaten.
          </p>
        </div>
      </div>

      {/* 1) 4 klare KPI-Karten inkl. DIVIDENDENRENDITE & YoC */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 tabular-nums">
        <div className={`${SURFACE_DATA} p-3 sm:p-3.5`}>
          <span className="flex items-center gap-1 text-[10px] sm:text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55 leading-tight">
            <span className="lg:hidden whitespace-nowrap">Pro Jahr</span>
            <span className="hidden lg:inline truncate">Jahres-Ausschüttung</span>
            <InfoTooltip
              title="Erwartete Jahres-Ausschüttung"
              text="Summe aller geschätzten Brutto-Dividenden und ETF-Ausschüttungen im gewählten Depot (unverbindlicher Richtwert vor Abgeltungsteuer, Quellensteuer und 30 % Aktien-ETF-Teilfreistellung)."
            />
          </span>
          <p className="yc-privacy-masked mt-1 font-serif-elegant text-[17px] sm:text-2xl font-bold text-[#e0937a] whitespace-nowrap">
            ca. {formatEuroDe(calendarData.annualTotal)}
          </p>
          <span className="text-[10.5px] sm:text-[11px] text-[#efe7dd]/55">
            pro Jahr (brutto)
          </span>
        </div>

        <div className={`${SURFACE_DATA} p-3 sm:p-3.5`}>
          <span className="flex items-center gap-1 text-[10px] sm:text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55 leading-tight">
            <span className="lg:hidden whitespace-nowrap">Rendite</span>
            <span className="hidden lg:inline truncate">Dividendenrendite</span>
            <InfoTooltip
              title="Dividendenrendite & Yield on Cost (YoC)"
              text="Die aktuelle Dividendenrendite setzt deine Jahres-Ausschüttung ins Verhältnis zum heutigen Depotwert. Die persönliche Einstandsrendite (YoC) misst sie an deinem ursprünglichen Kaufwert."
            />
          </span>
          <p className="mt-1 font-serif-elegant text-[17px] sm:text-2xl font-bold text-[#efe7dd] whitespace-nowrap">
            ca. {formatPctDe(portfolioDivYieldPct, 2, 2)}
          </p>
          <span
            className={`block truncate text-[10.5px] sm:text-[11px] ${
              portfolioYocPct !== null
                ? 'text-[#e0937a] font-medium'
                : 'text-[#efe7dd]/55'
            }`}
          >
            {portfolioYocPct !== null
              ? `YoC: ca. ${formatPctDe(portfolioYocPct, 2, 2)}`
              : 'Einstand für YoC ergänzen'}
          </span>
        </div>

        <div className={`${SURFACE_DATA} p-3 sm:p-3.5`}>
          <span className="block text-[10px] sm:text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55 leading-tight">
            Ø pro Monat
          </span>
          <p className="yc-privacy-masked mt-1 font-serif-elegant text-[17px] sm:text-2xl font-bold text-[#efe7dd] whitespace-nowrap">
            ca. {formatEuroDe(monthlyAvgEuro)}
          </p>
          <span className="text-[10.5px] sm:text-[11px] text-[#efe7dd]/55">
            Monats-Schnitt
          </span>
        </div>

        <div className={`${SURFACE_DATA} p-3 sm:p-3.5`}>
          <span className="block text-[10px] sm:text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55 leading-tight">
            {calendarData.nextPayoutMonthIdx === calendarData.nowMonthIdx
              ? 'Aktueller Monat'
              : 'Nächster Monat'}
          </span>
          <p className="mt-1 font-serif-elegant text-[17px] sm:text-2xl font-bold text-[#efe7dd] truncate">
            {calendarData.nextPayoutMonthIdx !== null
              ? MONTH_FULL_NAMES_DE[calendarData.nextPayoutMonthIdx]
              : '– (nur Acc)'}
          </p>
          <span className="yc-privacy-masked text-[10.5px] sm:text-[11px] text-[#e0937a] whitespace-nowrap">
            {calendarData.nextPayoutMonthIdx !== null
              ? `ca. ${formatEuroDe(
                  calendarData.monthlyTotals[calendarData.nextPayoutMonthIdx]
                )} erwartet`
              : 'Thesaurierer'}
          </span>
        </div>
      </div>

      {/* 2) 12-Monats-Stacked-Balkenchart (Jan-Dez) — Mobil volle Breite ohne Y-Spalte! */}
      <div className="lg:rounded-2xl lg:border lg:border-white/[0.09] lg:bg-[#161514] px-0 sm:px-1 lg:p-4 space-y-3.5 sm:space-y-4 tabular-nums">
        <div className="flex gap-0 lg:gap-3.5 items-stretch">
          {/* HTML-Y-Achse nur Desktop (lg+) */}
          <div className="hidden lg:flex flex-col justify-between pb-11 text-right text-[10px] text-[#efe7dd]/50 shrink-0 w-12 select-none">
            {axis.ticks.map((t) => (
              <span key={t} className="leading-none">
                {formatAxisEuroClean(t)}
              </span>
            ))}
          </div>

          {/* 12 Monats-Säulen */}
          <div
            className="flex-1 min-w-0"
            onMouseLeave={() => setHoveredMonthIdx(null)}
          >
            <div className="relative h-44 sm:h-48 border-b border-white/[0.12] flex items-end gap-[2px] sm:gap-1.5 lg:gap-2 pt-5">
              {/* Dezente horizontale Hilfslinien + mobile Inline-Y-Labels über den Linien */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-5 bottom-0 flex flex-col justify-between"
              >
                {axis.ticks.slice(0, -1).map((t) => (
                  <div
                    key={t}
                    className="relative w-full border-t border-dashed border-white/[0.07]"
                  >
                    <span className="lg:hidden absolute left-0 -top-3.5 text-[9px] text-[#efe7dd]/45 leading-none tabular-nums">
                      {formatAxisEuroClean(t)}
                    </span>
                  </div>
                ))}
                <div />
              </div>

              {MONTH_SHORT_LABELS_DE.map((mLabel, idx) => {
                const val = calendarData.monthlyTotals[idx];
                const segments = calendarData.payersByMonth[idx] ?? [];
                const heightPct =
                  axis.max > 0 ? Math.min(100, (val / axis.max) * 100) : 0;
                const isSelected = effectiveSelectedMonth === idx;

                return (
                  <button
                    key={mLabel}
                    type="button"
                    onClick={() => setPinnedMonthIdx(idx)}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    aria-pressed={isSelected}
                    aria-label={`${MONTH_FULL_NAMES_DE[idx]}: ca. ${formatEuroDe(
                      val
                    )}`}
                    className="group relative z-10 flex h-full flex-1 min-w-0 flex-col items-center justify-end focus:outline-none cursor-pointer bg-transparent border-0 p-0"
                  >
                    <div className="flex w-full flex-1 flex-col items-center justify-end px-[1px] sm:px-0.5">
                      {val <= 0 ? (
                        <div className="h-[2px] w-full max-w-[30px] rounded-t-sm bg-white/[0.12]" />
                      ) : (
                        <>
                          <span
                            className={`mb-1 text-[9px] sm:text-[9.5px] font-semibold leading-none tabular-nums whitespace-nowrap ${
                              isSelected ? 'text-[#e0937a]' : 'text-[#efe7dd]/65'
                            }`}
                          >
                            {Math.round(val)} €
                          </span>
                          <div
                            style={{
                              height: `${Math.max(6, heightPct)}%`,
                            }}
                            className={`flex w-full max-w-[30px] flex-col-reverse overflow-hidden rounded-t-md gap-px transition-all duration-200 ${
                              isSelected
                                ? 'ring-1 ring-[#e0937a]/75 shadow-[0_0_14px_rgba(224,147,122,0.32)] opacity-100'
                                : 'opacity-85 group-hover:opacity-100'
                            }`}
                          >
                            {segments.map((seg) => {
                              const segPct =
                                val > 0 ? (seg.amountEuro / val) * 100 : 0;
                              const isDimmed =
                                highlightedPosId !== null &&
                                highlightedPosId !== seg.position.id;
                              const isHighlighted =
                                highlightedPosId === seg.position.id;
                              return (
                                <div
                                  key={seg.position.id}
                                  title={`${seg.ticker}: ca. ${formatEuroDe(
                                    seg.amountEuro
                                  )}`}
                                  style={{
                                    height: `${segPct}%`,
                                    minHeight: '2px',
                                    backgroundColor: seg.color,
                                  }}
                                  className={`w-full transition-opacity duration-150 ${
                                    isDimmed
                                      ? 'opacity-30'
                                      : isHighlighted
                                        ? 'opacity-100 brightness-110'
                                        : 'opacity-100'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* X-Achsen-Labels: < sm = 1 Buchstabe + runde Kupfer-Pille nur auf aktivem Buchstaben! */}
            <div className="flex items-center gap-[2px] sm:gap-1.5 lg:gap-2 pt-1.5">
              {MONTH_SHORT_LABELS_DE.map((mLabel, idx) => {
                const isSelected = effectiveSelectedMonth === idx;
                const isCurrentMonth = calendarData.nowMonthIdx === idx;
                return (
                  <button
                    key={mLabel}
                    type="button"
                    onClick={() => setPinnedMonthIdx(idx)}
                    title={
                      isCurrentMonth
                        ? `${MONTH_FULL_NAMES_DE[idx]} (aktueller Monat)`
                        : MONTH_FULL_NAMES_DE[idx]
                    }
                    className="min-h-[38px] flex-1 min-w-0 flex items-center justify-center bg-transparent border-0 p-0 cursor-pointer focus:outline-none"
                  >
                    {/* Mobil (< sm): 1 Buchstabe mit runder Kupfer-Markierung */}
                    <span
                      className={`sm:hidden w-6 h-6 rounded-full mx-auto flex items-center justify-center text-[11px] font-semibold leading-none transition ${
                        isSelected
                          ? 'bg-[#e0937a]/20 border border-[#e0937a]/60 text-[#e0937a]'
                          : isCurrentMonth
                            ? 'text-[#efe7dd] underline decoration-[#e0937a]/65 underline-offset-4'
                            : 'text-[#efe7dd]/60'
                      }`}
                    >
                      {MONTH_INITIALS_DE[idx]}
                    </span>
                    {/* Tablet & Desktop (sm+): Kurzname */}
                    <span
                      className={`hidden sm:inline-flex min-h-[30px] w-full items-center justify-center rounded-md text-center text-[11px] font-semibold transition leading-tight ${
                        isSelected
                          ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#e0937a]'
                          : isCurrentMonth
                            ? 'text-[#efe7dd] underline decoration-[#e0937a]/65 underline-offset-4'
                            : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {mLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Ruhige Positions-Farblegende (ab 2 Zahlern) — kompakt */}
        {calendarData.allPayers.length >= 2 && (
          <div className="wb-no-print border-t border-white/[0.07] pt-3">
            {/* Mobil (< lg): Eyebrow über sauber ausgerichtetem 2-Spalten-Raster */}
            <div className="lg:hidden space-y-2">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/50">
                Zahler
              </span>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                {calendarData.allPayers.map((payer) => {
                  const active = highlightedPosId === payer.positionId;
                  return (
                    <button
                      key={payer.positionId}
                      type="button"
                      onClick={() =>
                        setHighlightedPosId((prev) =>
                          prev === payer.positionId ? null : payer.positionId
                        )
                      }
                      className={`inline-flex min-h-[36px] w-full sm:w-auto items-center justify-between gap-2 rounded-full border px-2.5 py-1 text-[11px] transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                          : 'border-white/10 bg-[#111010] text-[#efe7dd]/80 hover:border-[#e0937a]/40'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className="h-2 w-2 rounded-full shrink-0 border border-black/30"
                          style={{ backgroundColor: payer.color }}
                        />
                        <strong className="font-semibold text-[#efe7dd] truncate">
                          {payer.ticker}
                        </strong>
                      </span>
                      <span className="shrink-0 text-[#efe7dd]/55 tabular-nums whitespace-nowrap">
                        ca. {formatEuroDe(payer.annualEuro)}/J.
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Desktop (lg+): unverändert */}
            <div className="hidden lg:flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/50 mr-0.5">
                Zahler:
              </span>
              {calendarData.allPayers.map((payer) => {
                const active = highlightedPosId === payer.positionId;
                return (
                  <button
                    key={payer.positionId}
                    type="button"
                    onClick={() =>
                      setHighlightedPosId((prev) =>
                        prev === payer.positionId ? null : payer.positionId
                      )
                    }
                    onMouseEnter={() => setHighlightedPosId(payer.positionId)}
                    onMouseLeave={() => setHighlightedPosId(null)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                        : 'border-white/10 bg-[#111010] text-[#efe7dd]/80 hover:border-[#e0937a]/40'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0 border border-black/30"
                      style={{ backgroundColor: payer.color }}
                    />
                    <strong className="font-semibold text-[#efe7dd]">
                      {payer.ticker}
                    </strong>
                    <span className="text-[#efe7dd]/55 tabular-nums">
                      ca. {formatEuroDe(payer.annualEuro)}/J.
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Monats-Detailbox */}
        <div className={`${SURFACE_RULE} p-3 sm:p-3.5 space-y-2.5`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-[#efe7dd]">
                {MONTH_FULL_NAMES_DE[effectiveSelectedMonth]} {calendarData.currentYear} ·
                Einzel-Ausschüttungen
              </strong>
              {calendarData.ytdActualCount > 0 && (
                <span className="yc-privacy-masked text-[10.5px] text-[#6fb896] tabular-nums">
                  Ist {calendarData.currentYear}: Brutto {formatEuroDe(calendarData.ytdActualGrossEur, 2)} · Netto {formatEuroDe(calendarData.ytdActualNetEur, 2)}
                </span>
              )}
            </div>
            <span className="yc-privacy-masked font-bold text-[#e0937a] whitespace-nowrap tabular-nums">
              Gesamt: {calendarData.monthlyHasActual[effectiveSelectedMonth] ? '' : 'ca. '}{formatEuroDe(selectedMonthTotal, calendarData.monthlyHasActual[effectiveSelectedMonth] ? 2 : 0)}
            </span>
          </div>

          {selectedMonthPayers.length === 0 ? (
            <p className="text-xs text-[#efe7dd]/55">
              In diesem Monat sind für deine aktuellen Positionen keine
              Ausschüttungen hinterlegt.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedMonthPayers.map((payer) => {
                const shareOfMonthPct =
                  selectedMonthTotal > 0
                    ? (payer.amountEuro / selectedMonthTotal) * 100
                    : 0;
                return (
                  <div
                    key={payer.position.id}
                    className="rounded-lg border border-white/[0.07] bg-[#111010] px-3 py-2 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="h-2 w-2 rounded-full shrink-0 border border-black/30"
                          style={{ backgroundColor: payer.color }}
                          aria-hidden="true"
                        />
                        <AssetLogoBadge
                          asset={buildPositionLogoInput(
                            payer.position,
                            payer.asset
                          )}
                          size="sm"
                        />
                        <span className="lg:hidden font-semibold text-[#efe7dd] whitespace-nowrap">
                          {payer.ticker}
                        </span>
                        <span className="hidden lg:inline min-w-0 truncate font-semibold text-[#efe7dd]">
                          <span className="text-[#e0937a] mr-1">{payer.ticker}</span>
                          · {payer.title}
                        </span>
                      </div>
                      <strong className="yc-privacy-masked shrink-0 whitespace-nowrap text-[#e0937a] tabular-nums">
                        {payer.isActual ? '' : 'ca. '}
                        {formatEuroDe(payer.amountEuro, payer.isActual ? 2 : 0)}
                      </strong>
                    </div>
                    <div className="lg:hidden pl-11 flex flex-wrap items-center gap-1.5 text-[11px] text-[#efe7dd]/55 leading-snug tabular-nums">
                      <span
                        className={`rounded-full border px-1.5 py-0.2 text-[9px] font-semibold ${
                          payer.isActual ? STATUS_POSITIVE.pill : STATUS_HINT.pill
                        }`}
                      >
                        {payer.isActual ? 'Ist' : 'Prognose'}
                      </span>
                      <span className="text-[#efe7dd]/65">{payer.title}</span>
                      {payer.isActual && typeof payer.netAmountEuro === 'number' ? (
                        <span className="yc-privacy-masked">
                          · Netto {formatEuroDe(payer.netAmountEuro, 2)}
                        </span>
                      ) : (
                        <span>
                          · ca. {formatPctDe(payer.yieldPct, 2, 2)} · {formatPctDe(shareOfMonthPct, 0, 0)}
                        </span>
                      )}
                    </div>
                    <div className="hidden lg:flex items-center gap-1.5 pl-11 text-[10.5px] text-[#efe7dd]/55 whitespace-nowrap truncate tabular-nums">
                      <span
                        className={`rounded-full border px-1.5 py-0.2 text-[9px] font-semibold ${
                          payer.isActual ? STATUS_POSITIVE.pill : STATUS_HINT.pill
                        }`}
                      >
                        {payer.isActual ? 'Ist' : 'Prognose'}
                      </span>
                      {payer.isActual && typeof payer.netAmountEuro === 'number' ? (
                        <span className="yc-privacy-masked">
                          Netto {formatEuroDe(payer.netAmountEuro, 2)}
                          {(payer.withholdingTaxEur ?? 0) > 0
                            ? ` · QSt ${formatEuroDe(payer.withholdingTaxEur!, 2)}`
                            : ''}
                          {(payer.domesticTaxEur ?? 0) > 0
                            ? ` · KapESt ${formatEuroDe(payer.domesticTaxEur!, 2)}`
                            : ''}
                        </span>
                      ) : (
                        <span>
                          ca. {formatPctDe(payer.yieldPct, 2, 2)} ·{' '}
                          {formatPctDe(shareOfMonthPct, 0, 0)} vom Monat
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3) Cashflow-Meilensteine im Alltag (2×2-Kacheln mit vollen Namen!) */}
      <div className={`${SURFACE_DATA} p-3.5 sm:p-4 space-y-2.5 tabular-nums`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-[#efe7dd]">
            <Sparkles className="h-3.5 w-3.5 text-[#e0937a]" />
            <span>Cashflow-Meilensteine (Ø ca. {formatEuroDe(monthlyAvgEuro)}/Mt.)</span>
          </span>
          <span className="hidden sm:inline text-[11px] text-[#efe7dd]/55">
            Was deine Ausschüttungen rechnerisch im Alltag decken
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-2 text-xs">
          {cashflowMilestones.map((ms) => {
            const pct = Math.min(
              100,
              ms.targetEuro > 0 ? (monthlyAvgEuro / ms.targetEuro) * 100 : 0
            );
            const reached = monthlyAvgEuro >= ms.targetEuro;
            return (
              <div
                key={ms.id}
                className={`${SURFACE_RULE} p-2.5 space-y-1.5 ${
                  reached ? 'border-[#7ab093]/35' : ''
                }`}
              >
                {/* Mobil / Tablet (< lg): 2 schlanke volle Zeilen ohne Overflow */}
                <div className="lg:hidden flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#efe7dd]/90 leading-tight whitespace-nowrap">
                    {ms.label}
                  </span>
                  {reached ? (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap tabular-nums ${STATUS_POSITIVE.pill}`}
                    >
                      <Check className="h-2.5 w-2.5" />
                      <span>100 % · {formatEuroDe(ms.targetEuro)}</span>
                    </span>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold tabular-nums">
                      <span className="text-[#e0937a]">
                        ca. {formatPctDe(pct, 0, 0)}
                      </span>
                      <span className="text-[#efe7dd]/55">
                        {' '}· {formatEuroDe(ms.targetEuro)}
                      </span>
                    </span>
                  )}
                </div>

                {/* Desktop (lg+): unverändert */}
                <div className="hidden lg:flex items-baseline justify-between gap-1.5">
                  <span className="font-medium text-[#efe7dd]/90 leading-tight">
                    {ms.label}
                  </span>
                  {reached ? (
                    <span
                      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold whitespace-nowrap ${STATUS_POSITIVE.pill}`}
                    >
                      <Check className="h-2.5 w-2.5" />
                      <span>100 %</span>
                    </span>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap text-[10.5px] font-semibold text-[#e0937a]">
                      ca. {formatPctDe(pct, 0, 0)}
                    </span>
                  )}
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      reached ? 'bg-[#7ab093]' : 'bg-[#e0937a]'
                    }`}
                    style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }}
                  />
                </div>
                <span className="hidden lg:block text-[10px] text-[#efe7dd]/45 leading-none">
                  Ziel: {formatEuroDe(ms.targetEuro)}/Mt.
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4) Bedingter US-Quellensteuer-Hinweis (Mobil 1-Zeilen-Accordion, Desktop offen!) */}
      {calendarData.hasUsDividendPayer && (
        <div className={`${SURFACE_RULE} overflow-hidden text-xs text-[#efe7dd]/75`}>
          <button
            type="button"
            aria-expanded={usTaxNoteOpenMobile}
            onClick={() => setUsTaxNoteOpenMobile((prev) => !prev)}
            className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left bg-transparent border-0 cursor-pointer"
          >
            <span className="inline-flex min-w-0 flex-1 items-center gap-1.5">
              <Globe className="h-4 w-4 shrink-0 text-[#d8a47f]" />
              <span className="text-[12px] sm:text-[13px] font-semibold leading-snug text-[#efe7dd]">
                US-Quellensteuer (15 % · W-8BEN)
              </span>
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[#d8a47f] transition-transform ${
                usTaxNoteOpenMobile ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div
            className={`${
              usTaxNoteOpenMobile ? 'flex' : 'hidden lg:flex print:flex'
            } items-start gap-2.5 px-3.5 py-3 leading-relaxed border-t border-white/[0.06] lg:border-t-0`}
          >
            <Globe className="mt-0.5 hidden lg:block h-4 w-4 shrink-0 text-[#d8a47f]" />
            <div>
              <strong className="hidden lg:inline text-[#efe7dd]">
                US-Quellensteuer-Hinweis (15 % mit W-8BEN):{' '}
              </strong>
              In deinem Depot schütten direkte US-Titel aus. Mit hinterlegtem
              W-8BEN-Formular (bei deutschen Brokern meist automatisch) werden
              15 % US-Quellensteuer einbehalten und oberhalb des
              Sparer-Pauschbetrags auf die deutsche Abgeltungsteuer angerechnet
              (Stand 2026, keine Steuerberatung).
            </div>
          </div>
        </div>
      )}

      {/* 5) Sparer-Pauschbetrag-Check (live mit Basisdaten & Tab 11) */}
      <div
        className={`rounded-xl border p-4 space-y-2.5 tabular-nums ${
          fsaRemainingEuro < 0
            ? STATUS_HINT.box
            : 'border-white/10 bg-[#161514] text-[#efe7dd]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-[#efe7dd]">
            <ShieldCheck className="h-4 w-4 text-[#e0937a]" />
            <span>
              Sparer-Pauschbetrag-Check ({formatEuroDe(safeFsa)} Stand 2026)
            </span>
            <InfoTooltip
              title="Sparer-Pauschbetrag-Auslastung (vor Teilfreistellung)"
              text="Vergleicht deine geschätzten Jahres-Ausschüttungen (Gesamtdepot) plus deine geschätzten Tagesgeld-/Reservezinsen (exakt nach hinterlegtem Zinssatz je Position) mit deinem Freistellungsauftrag (1.000 € ledig / 2.000 € verheiratet). Bei Aktien-ETFs bleiben 30 % steuerfrei (Teilfreistellung, Details in Tab 11)."
            />
          </span>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${
              fsaRemainingEuro >= 0 ? STATUS_POSITIVE.pill : STATUS_HINT.pill
            }`}
          >
            {fsaRemainingEuro >= 0
              ? `ca. ${formatPctDe(
                  fsaUsedPct,
                  0,
                  0
                )} genutzt · Puffer ca. ${formatEuroDe(fsaRemainingEuro)}`
              : `Freibetrag um ca. ${formatEuroDe(
                  Math.abs(fsaRemainingEuro)
                )} überschritten`}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              fsaRemainingEuro >= 0
                ? 'bg-gradient-to-r from-[#7ab093] to-[#98c8ae]'
                : 'bg-gradient-to-r from-[#c47a63] to-[#d8a47f]'
            }`}
            style={{
              width: `${Math.max(fsaUsedPct > 0 ? 2 : 0, fsaUsedPct)}%`,
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/65">
          <span>
            Depot-Ausschüttungen ca.{' '}
            <strong className="text-[#efe7dd]">
              {formatEuroDe(fullAgg.expectedAnnualDividendEuro)}/J.
            </strong>
            {safeCashInterest > 0 && (
              <>
                {' '}
                + Tagesgeld/Reserve ca.{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuroDe(safeCashInterest)}/J.
                </strong>
              </>
            )}
          </span>

          {onNavigateToSteuern && (
            <button
              type="button"
              onClick={onNavigateToSteuern}
              className="wb-no-print inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 text-xs font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
            >
              <span>Vorabpauschale &amp; FSA in Tab 11 planen</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
