import React, { useState } from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { getCheckStatusMeta } from './MobileTabHelpers';
import {
  SURFACE_TOOL,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type { AggregatedWealth, WealthGroup } from './WealthAllocationCard';
import type { DashboardTabId } from './dashboardConfig';

type CheckTone = 'ok' | 'work' | 'warn';
type CheckId = 'notgroschen' | 'reserve' | 'budget' | 'debt' | 'risk' | 'hygiene';

export interface FundamentCheckCardProps {
  wealthAgg: AggregatedWealth;
  emergencyTargetEuro: number;
  emergencyTargetMonths: number;
  monthlyNet: number;
  monthlyFixed: number;
  monthlySavings: number;
  savingsRatePct: number;
  separateEmergencyChecked: boolean;
  onToggleSeparateEmergency: () => void;
  freeTaxChecked: boolean;
  onToggleFreeTax: () => void;
  emergencyFolderDoneCount: number;
  emergencyFolderTotal: number;
  onFocusBasisdaten: () => void;
  onFocusWealthGroup: (group?: WealthGroup) => void;
  onNavigateTab: (tab: DashboardTabId) => void;
}

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(value)} %`;

const dotCls = (tone: CheckTone): string =>
  tone === 'ok'
    ? `${STATUS_POSITIVE.dot} shadow-[0_0_8px_rgba(122,176,147,0.45)]`
    : tone === 'warn'
      ? `${STATUS_CAUTION.dot} shadow-[0_0_8px_rgba(201,106,97,0.4)]`
      : `${STATUS_HINT.dot} shadow-[0_0_8px_rgba(216,164,127,0.4)]`;

const metricToneCls = (tone: CheckTone): string =>
  tone === 'ok'
    ? STATUS_POSITIVE.text
    : tone === 'warn'
      ? STATUS_CAUTION.text
      : 'text-[#efe7dd]/75';

export const FundamentCheckCard: React.FC<FundamentCheckCardProps> = ({
  wealthAgg,
  emergencyTargetEuro,
  emergencyTargetMonths,
  monthlyNet,
  monthlyFixed,
  monthlySavings,
  savingsRatePct,
  separateEmergencyChecked,
  onToggleSeparateEmergency,
  freeTaxChecked,
  onToggleFreeTax,
  emergencyFolderDoneCount,
  emergencyFolderTotal,
  onFocusBasisdaten,
  onFocusWealthGroup,
  onNavigateTab,
}) => {
  const [openId, setOpenId] = useState<CheckId | null>(null);

  // 1. Notgroschen (Sofort-Schutz)
  const emergencyRatio =
    emergencyTargetEuro > 0
      ? (wealthAgg.currentNotgroschenEuro / emergencyTargetEuro) * 100
      : 100;
  const emergencyTone: CheckTone =
    emergencyTargetEuro <= 0
      ? 'work'
      : wealthAgg.currentNotgroschenEuro >= emergencyTargetEuro && separateEmergencyChecked
        ? 'ok'
        : wealthAgg.currentNotgroschenEuro >= emergencyTargetEuro
          ? 'work'
          : emergencyRatio >= 50
            ? 'work'
            : 'warn';
  const emergencyMetric =
    emergencyTargetEuro <= 0
      ? 'Ziel definieren'
      : `${formatEuro(wealthAgg.currentNotgroschenEuro)} / ${formatEuro(emergencyTargetEuro)} (${Math.round(emergencyRatio)} %)`;

  // 2. Investitions-Reserve & Cash-Drag
  const resPct = wealthAgg.reservePct;
  const reserveTone: CheckTone =
    wealthAgg.grossAssets <= 0
      ? 'work'
      : resPct > 25
        ? 'warn'
        : resPct > 15
          ? 'work'
          : 'ok';
  const reserveMetric =
    wealthAgg.grossAssets <= 0
      ? `${formatEuro(wealthAgg.currentReserveEuro)}`
      : `${formatPercent(resPct, 1)} · ${
          resPct > 25
            ? 'Hoher Cash-Drag'
            : resPct > 15
              ? 'Erhöht'
              : 'Flexibel geparkt'
        }`;

  // 3. Monats-Puffer & Sparquote
  const fixedSharePct = monthlyNet > 0 ? (monthlyFixed / monthlyNet) * 100 : 0;
  const freeMonthly = monthlyNet - monthlyFixed - monthlySavings;
  const budgetOverplanned = monthlyNet > 0 && freeMonthly < 0;
  const budgetOk =
    monthlyNet > 0 && fixedSharePct <= 60 && savingsRatePct >= 15 && freeMonthly >= 0;
  const budgetTone: CheckTone =
    monthlyNet <= 0
      ? 'work'
      : budgetOverplanned
        ? 'warn'
        : budgetOk
          ? 'ok'
          : 'work';
  const budgetMetric =
    monthlyNet <= 0
      ? 'Netto eintragen'
      : budgetOverplanned
        ? `Überplant: −${formatEuro(Math.abs(freeMonthly))}`
        : `Fix ${formatPercent(fixedSharePct, 0)} · Sparquote ${formatPercent(savingsRatePct, 1)}`;

  // 4. Schulden- vs. Rendite-Check
  const hasDebts = wealthAgg.totalDebts > 0;
  const debtBeatsInvesting =
    hasDebts &&
    (wealthAgg.maxDebtInterest > wealthAgg.investedReturn ||
      (wealthAgg.investedCapitalEuro <= 0 && wealthAgg.maxDebtInterest > 0));
  const debtTone: CheckTone = !hasDebts ? 'ok' : debtBeatsInvesting ? 'warn' : 'work';
  const debtMetric = !hasDebts
    ? 'Schuldenfrei'
    : `−${formatEuro(wealthAgg.totalDebts)} · max. ${formatPercent(wealthAgg.maxDebtInterest, 1, 1)} Zins`;

  // 5. Streuung & Risiko-Deckel
  const hasEtfCore = wealthAgg.etfsPct >= 40;
  const stockCluster = wealthAgg.einzelaktienPct > 35;
  const cryptoHigh = wealthAgg.kryptoPct > 15;
  const riskTone: CheckTone =
    wealthAgg.grossAssets <= 0
      ? 'work'
      : cryptoHigh || stockCluster
        ? 'warn'
        : hasEtfCore
          ? 'ok'
          : 'work';
  const riskMetric =
    wealthAgg.grossAssets <= 0
      ? 'Assets eintragen'
      : cryptoHigh
        ? `Krypto hoch (${formatPercent(wealthAgg.kryptoPct, 0)})`
        : stockCluster
          ? `Einzelaktien hoch (${formatPercent(wealthAgg.einzelaktienPct, 0)})`
          : hasEtfCore
            ? `Stabile Basis (${formatPercent(wealthAgg.etfsPct, 0)} ETF)`
            : `ETF-Kern ${formatPercent(wealthAgg.etfsPct, 0)} (Ziel ≥ 40 %)`;

  // 6. Steuer- & Notfall-Hygiene
  const folderComplete =
    emergencyFolderTotal > 0 && emergencyFolderDoneCount >= emergencyFolderTotal;
  const hygieneDone =
    (freeTaxChecked ? 1 : 0) +
    (separateEmergencyChecked ? 1 : 0) +
    (folderComplete ? 1 : 0);
  const hygieneTone: CheckTone =
    hygieneDone === 3 ? 'ok' : hygieneDone === 0 ? 'warn' : 'work';
  const hygieneMetric = `${hygieneDone} / 3 erledigt`;

  const items: {
    id: CheckId;
    title: string;
    tone: CheckTone;
    metric: string;
    detail: React.ReactNode;
  }[] = [
    {
      id: 'notgroschen',
      title: 'Notgroschen (Sofort-Schutz)',
      tone: emergencyTone,
      metric: emergencyMetric,
      detail: (
        <div className="space-y-2.5 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <p>
            Daumenregel: <strong>3–6 Monats-Fixkosten</strong> (aktuelles Ziel: {emergencyTargetMonths} Mon. ={' '}
            <strong className="tabular-nums text-[#efe7dd]">{formatEuro(emergencyTargetEuro)}</strong>), sofort
            verfügbar und konservativ mit <strong>0,0 %</strong> Renditeannahme geplant.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSeparateEmergency();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-left hover:border-[#e0937a]/45 transition cursor-pointer"
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                separateEmergencyChecked
                  ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                  : 'border-[#e0937a]/50 bg-[#0b0b0b]'
              }`}
            >
              {separateEmergencyChecked && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
            <span className="text-[11px] font-medium text-[#efe7dd]">
              Liegt auf separatem Konto
            </span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusWealthGroup('notgroschen');
            }}
            className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
          >
            <span>Posten bearbeiten</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      id: 'reserve',
      title: 'Investitions-Reserve & Cash-Drag',
      tone: reserveTone,
      metric: reserveMetric,
      detail: (
        <div className="space-y-2.5 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <p>
            Aktuell <strong className="tabular-nums text-[#efe7dd]">{formatEuro(wealthAgg.currentReserveEuro)}</strong>{' '}
            (<strong className="tabular-nums text-[#efe7dd]">{formatPercent(resPct, 1)}</strong> des positiven Vermögens) – bewusst
            getrennt vom Notgroschen.
          </p>
          <p className="text-[#efe7dd]/65">
            <strong>0–15 %:</strong> flexibles Trockenpulver · <strong>15–25 %:</strong> erhöht ·{' '}
            <strong>&gt; 25 %:</strong> hoher Cash-Drag (realer Kaufkraftverlust durch Inflation, falls ungeplant geparkt).
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusWealthGroup('reserve');
            }}
            className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
          >
            <span>Investitions-Reserve prüfen</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      id: 'budget',
      title: 'Monats-Puffer & Sparquote',
      tone: budgetTone,
      metric: budgetMetric,
      detail: (
        <div className="space-y-2.5 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <p>
            Orientierung: Fixkosten möglichst <strong>≤ 60 %</strong> vom Netto, Sparquote{' '}
            <strong>≥ 15 %</strong> und Freizeitpuffer <strong>≥ 0 €</strong> (nicht überplanen).
          </p>
          <p className="tabular-nums text-[#efe7dd]/65">
            Fixkosten: {formatPercent(fixedSharePct, 1)} · Sparquote: {formatPercent(savingsRatePct, 1)} · Frei:{' '}
            {formatEuro(freeMonthly)} / Mt.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusBasisdaten();
            }}
            className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
          >
            <span>Basisdaten anpassen</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      id: 'debt',
      title: 'Schulden- vs. Rendite-Check',
      tone: debtTone,
      metric: debtMetric,
      detail: (
        <div className="space-y-2.5 text-[11px] leading-relaxed text-[#efe7dd]/75">
          {!hasDebts ? (
            <p>
              Keine offenen Kredite oder Verbindlichkeiten eingetragen. Jeder Euro deiner Sparrate arbeitet voll für deinen Aufbau.
            </p>
          ) : debtBeatsInvesting ? (
            <p className={`rounded-lg border px-3 py-2 ${STATUS_CAUTION.box}`}>
              <strong>Tilgen schlägt oft die Börse</strong> – spart sicher{' '}
              <span className="tabular-nums font-semibold">
                {formatPercent(wealthAgg.maxDebtInterest, 1, 1)}
              </span>{' '}
              Zins p. a.{wealthAgg.highestDebtItem ? ` (${wealthAgg.highestDebtItem.name})` : ''}. Deine investierte
              Modell-Rendite liegt bei{' '}
              <span className="tabular-nums font-semibold">
                {formatPercent(wealthAgg.investedReturn, 2, 2)}
              </span>
              .
            </p>
          ) : (
            <p>
              Höchster Kreditzins:{' '}
              <strong className="tabular-nums text-[#efe7dd]">
                {formatPercent(wealthAgg.maxDebtInterest, 1, 1)} p. a.
              </strong>{' '}
              gegenüber{' '}
              <strong className="tabular-nums text-[#efe7dd]">
                {formatPercent(wealthAgg.investedReturn, 2, 2)} p. a.
              </strong>{' '}
              investierter Modell-Rendite. Denke trotzdem an das Zinsänderungsrisiko und die persönliche Ruhe.
            </p>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusWealthGroup(hasDebts ? 'schuld' : undefined);
            }}
            className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
          >
            <span>{hasDebts ? 'Schuld-Posten prüfen' : 'Vermögensposten öffnen'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      id: 'risk',
      title: 'Streuung & Risiko-Deckel',
      tone: riskTone,
      metric: riskMetric,
      detail: (
        <div className="space-y-2.5 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <div className="rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5">
              <span className="block text-[9.5px] text-[#efe7dd]/55">ETFs</span>
              <strong className={hasEtfCore ? STATUS_POSITIVE.text : 'text-[#efe7dd]'}>
                {formatPercent(wealthAgg.etfsPct, 1)}
              </strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5">
              <span className="block text-[9.5px] text-[#efe7dd]/55">Einzelaktien</span>
              <strong className={stockCluster ? STATUS_HINT.text : 'text-[#efe7dd]'}>
                {formatPercent(wealthAgg.einzelaktienPct, 1)}
              </strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#141414] px-2.5 py-1.5">
              <span className="block text-[9.5px] text-[#efe7dd]/55">Krypto</span>
              <strong className={cryptoHigh ? STATUS_HINT.text : 'text-[#efe7dd]'}>
                {formatPercent(wealthAgg.kryptoPct, 1)}
              </strong>
            </div>
          </div>
          <p className="text-[#efe7dd]/65">
            Richtwert: ETF-Kern <strong>≥ 40 %</strong>, Einzelaktien <strong>≤ 35 %</strong> (Klumpen-Risiko),
            Krypto <strong>≤ 15 %</strong> (extreme Schwankungen).
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusWealthGroup(cryptoHigh ? 'krypto' : stockCluster ? 'einzelaktien' : 'etfs');
            }}
            className="wb-no-print inline-flex min-h-[40px] items-center gap-1.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
          >
            <span>Aufteilung prüfen</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      id: 'hygiene',
      title: 'Steuer- & Notfall-Hygiene',
      tone: hygieneTone,
      metric: hygieneMetric,
      detail: (
        <div className="space-y-2 text-[11px] leading-relaxed text-[#efe7dd]/75">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFreeTax();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-left hover:border-[#e0937a]/45 transition cursor-pointer"
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                freeTaxChecked
                  ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                  : 'border-[#e0937a]/50 bg-[#0b0b0b]'
              }`}
            >
              {freeTaxChecked && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
            <span className="min-w-0">
              <strong className="block text-[#efe7dd]">Freistellungsauftrag geprüft</strong>
              <span className="block text-[10px] text-[#efe7dd]/55">
                Richtwert: ca.&nbsp;1.000&nbsp;€ (Einzel) / ca.&nbsp;2.000&nbsp;€ (Zusammenveranlagung)
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSeparateEmergency();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-left hover:border-[#e0937a]/45 transition cursor-pointer"
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                separateEmergencyChecked
                  ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                  : 'border-[#e0937a]/50 bg-[#0b0b0b]'
              }`}
            >
              {separateEmergencyChecked && <Check className="h-3 w-3 stroke-[3]" />}
            </span>
            <span className="text-[#efe7dd]">Notgroschen getrenntes Konto</span>
          </button>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141414] px-3 py-2">
            <span className="text-[#efe7dd]/80">Notfall-Ordner (Vermächtnis)</span>
            <span className="font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
              {emergencyFolderDoneCount} / {emergencyFolderTotal}
            </span>
          </div>

          <div className="wb-no-print flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateTab('steuern');
              }}
              className="inline-flex min-h-[40px] items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
            >
              <span>Zu Steuern &amp; FIFO</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateTab('vermaechtnis');
              }}
              className="inline-flex min-h-[40px] items-center gap-1 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
            >
              <span>Zu Vermächtnis</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ),
    },
  ];

  const strongCount = items.filter((it) => it.tone === 'ok').length;
  const checkStatus = getCheckStatusMeta(strongCount, items.length);

  return (
    <div className={`wb-card ${SURFACE_TOOL} p-5 sm:p-6 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
            Dein Fundament-Check
          </h2>
          <InfoTooltip
            title="Dein Fundament-Check"
            text="Sechs ehrliche Risiko- und Struktur-Checks. Tippe auf eine Kachel für Begründung, Daumenregel und direkten Absprung."
          />
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap ${checkStatus.pillClass}`}>
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${checkStatus.dotClass}`} />
          <span>{checkStatus.label}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {items.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div
              key={item.id}
              className={`wb-print-bg-soft rounded-xl border transition-colors ${
                isOpen
                  ? 'border-[#e0937a]/45 bg-[#0e0c0b]'
                  : 'border-white/10 hover:border-[#e0937a]/35 bg-[#0c0c0c]'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="flex min-h-[68px] w-full items-center justify-between gap-3 p-3.5 text-left cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${dotCls(item.tone)}`} />
                    <span className="text-xs font-semibold text-[#efe7dd] wb-print-ink truncate">
                      {item.title}
                    </span>
                  </div>
                  <p className={`pl-4 text-[11px] tabular-nums leading-snug ${metricToneCls(item.tone)}`}>
                    {item.metric}
                  </p>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#e0937a]' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="border-t border-white/10 px-3.5 pb-3.5 pt-3">
                  {item.detail}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
