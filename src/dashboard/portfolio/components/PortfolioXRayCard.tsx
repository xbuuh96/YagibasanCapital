import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Layers,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import { QuietSelect } from '../../QuietSelect';
import {
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
} from '../../dashboardTheme';
import type { PortfolioState } from '../types';
import { computePortfolioXRay } from '../xrayEngine';
import { formatEuroDe, formatPctDe } from './portfolioFormatters';

export interface PortfolioXRayCardProps {
  portfolioState: PortfolioState;
  selectedAccountId: string;
  accountLabel?: string;
  onUpdateIpsLimits: (patch: {
    ipsMaxSingleStockPct?: number;
    ipsMaxUsPct?: number;
  }) => void;
  onNavigateToRegeln?: () => void;
  onOpenAddPosition: () => void;
}

const SECTOR_SHORT_LABELS: Record<string, string> = {
  tech: 'Technologie',
  financials: 'Finanzen',
  healthcare: 'Gesundheit',
  consumer: 'Konsum',
  industrials: 'Industrie',
  communication: 'Kommunikation',
  energy: 'Energie',
  realEstate: 'Immobilien',
  materials: 'Grundstoffe',
  utilities: 'Versorger',
  other: 'Sonstige',
  unclassified: 'Ohne Angabe',
};

export const PortfolioXRayCard: React.FC<PortfolioXRayCardProps> = ({
  portfolioState,
  selectedAccountId,
  accountLabel,
  onUpdateIpsLimits,
  onNavigateToRegeln,
  onOpenAddPosition,
}) => {
  const report = useMemo(
    () =>
      computePortfolioXRay(portfolioState, {
        accountId: selectedAccountId,
      }),
    [portfolioState, selectedAccountId]
  );

  if (report.positionCount === 0 || report.totalDepotEuro <= 0) {
    return (
      <div className={`${SURFACE_LEDGER} p-5 space-y-3`}>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
          Depot-Röntgen (Mini-X-Ray)
        </p>
        <p className="text-xs sm:text-sm text-[#efe7dd]/75 leading-relaxed">
          Sobald du deine ersten ETFs oder Einzelaktien im Tracker hinterlegst,
          durchleuchtet das X-Ray automatisch versteckte Mehrfach-Gewichte
          (Direktaktie + ETF-Anteil), deine USA- und Tech-Quote sowie deine
          persönlichen Klumpen-Grenzen.
        </p>
        <button
          type="button"
          onClick={onOpenAddPosition}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Erste Position anlegen</span>
        </button>
      </div>
    );
  }

  const maxStockLimit = portfolioState.ipsMaxSingleStockPct || 10;
  const maxUsLimit = portfolioState.ipsMaxUsPct || 75;
  const topHolding = report.maxSingleStockHolding;
  const hasStockBreach = report.breachedSingleStocks.length > 0;
  const hasUsBreach = report.exceedsUsLimit;

  const displayedSectors = useMemo(() => {
    const main = report.sectors
      .filter((s) => s.id !== 'unclassified' && s.id !== 'other')
      .sort((a, b) => b.euro - a.euro);
    const explicitOther = report.sectors.find((s) => s.id === 'other');
    const unclassified = report.sectors.find((s) => s.id === 'unclassified');
    const result = main.slice(0, 7).map((s) => ({
      ...s,
      shortLabel: SECTOR_SHORT_LABELS[s.id] ?? s.label,
    }));
    const overflow = main.slice(7);
    const otherEuro =
      (explicitOther?.euro ?? 0) + overflow.reduce((sum, s) => sum + s.euro, 0);
    if (otherEuro > 0.5) {
      result.push({
        id: 'other',
        label: 'Weitere Sektoren',
        shortLabel: 'Sonstige',
        color: '#7d746d',
        euro: otherEuro,
        pctOfDepot:
          report.totalDepotEuro > 0 ? (otherEuro / report.totalDepotEuro) * 100 : 0,
      });
    }
    if (unclassified) {
      result.push({
        ...unclassified,
        shortLabel: SECTOR_SHORT_LABELS.unclassified,
      });
    }
    return result;
  }, [report.sectors, report.totalDepotEuro]);

  const maxBarPct = Math.max(
    maxStockLimit,
    topHolding?.totalPct ?? 10,
    10
  );

  return (
    <div className={`${SURFACE_LEDGER} p-4 sm:p-5 space-y-5`}>
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-[#e0937a]" />
            <h3 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Depot-Röntgen (Look-Through)
              {accountLabel ? ` · ${accountLabel}` : ''}
            </h3>
            <InfoTooltip
              title="Depot-Röntgen (Einzeltitel-Durchleuchtung)"
              text="Addiert deine direkt gehaltenen Einzelaktien mit den im Katalog hinterlegten Top-Holdings deiner ETFs (z. B. Microsoft direkt + Microsoft im FTSE All-World & S&P 500). Fehlende Katalog-Aufschlüsselungen werden ehrlich als nicht aufgeschlüsselt ausgewiesen."
            />
          </div>
          <p className="text-xs text-[#efe7dd]/65">
            Versteckte Überschneidungen zwischen ETFs und Einzelaktien erkennen –
            verbunden mit Tab 12 (Regeln &amp; Audit).
          </p>
        </div>

        {onNavigateToRegeln && (
          <button
            type="button"
            onClick={onNavigateToRegeln}
            className="wb-no-print inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-3 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
          >
            <span>IPS-Regeln in Tab 12</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* 1) Klumpenrisiko-Ampeln (direkt editierbar & verbunden mit Tab 12) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Ampel A: Max. Einzeltitel */}
        <div
          className={`rounded-xl border p-3.5 space-y-2.5 tabular-nums ${
            hasStockBreach
              ? STATUS_HINT.box
              : 'border-white/10 bg-[#161514] text-[#efe7dd]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
              {hasStockBreach ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#d8a47f]" />
              ) : (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#7ab093]" />
              )}
              <span>Einzeltitel-Obergrenze (inkl. ETF)</span>
              <InfoTooltip
                title="Max. Einzeltitel-Gewicht (IPS)"
                text="Deine persönliche Obergrenze für ein einzelnes Unternehmen über alle Direktaktien und ETF-Top-Holdings hinweg (Standard: 10 % des Depotwerts)."
              />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                hasStockBreach ? STATUS_HINT.pill : STATUS_POSITIVE.pill
              }`}
            >
              {hasStockBreach
                ? `${report.breachedSingleStocks.length} Titel > ${maxStockLimit} %`
                : `Im Rahmen (≤ ${maxStockLimit} %)`}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#efe7dd]/75">
              Größter Titel:{' '}
              <strong className="text-[#efe7dd]">
                {topHolding
                  ? `${topHolding.name} (ca. ${formatPctDe(
                      topHolding.totalPct,
                      1,
                      1
                    )})`
                  : '–'}
              </strong>
            </span>

            <div className="wb-no-print inline-flex items-center gap-1.5">
              <span className="text-[11px] text-[#efe7dd]/60">Limit:</span>
              <QuietSelect
                ariaLabel="Maximales Einzeltitel-Gewicht in Prozent"
                sheetTitle="Max. Einzeltitel-Gewicht"
                value={String(maxStockLimit)}
                onChange={(val) =>
                  onUpdateIpsLimits({
                    ipsMaxSingleStockPct: Number(val),
                  })
                }
                options={[5, 8, 10, 12, 15, 20, 25, 30].map((pct) => ({
                  value: String(pct),
                  label: `max. ${pct} %`,
                }))}
                compact
                align="right"
                className="min-w-[124px] w-auto"
                triggerClassName="bg-[#0b0b0b] text-xs font-semibold rounded-lg whitespace-nowrap"
              />
            </div>
          </div>
        </div>

        {/* Ampel B: Max. USA-Quote */}
        <div
          className={`rounded-xl border p-3.5 space-y-2.5 tabular-nums ${
            hasUsBreach
              ? STATUS_HINT.box
              : 'border-white/10 bg-[#161514] text-[#efe7dd]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd]">
              {hasUsBreach ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#d8a47f]" />
              ) : (
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#7ab093]" />
              )}
              <span>USA-Quoten-Grenze</span>
              <InfoTooltip
                title="Maximale USA-Gewichtung (IPS)"
                text="Prüft den kombinierten US-Anteil aus US-Einzelaktien und dem US-Gewicht deiner ETFs (z. B. ca. 63 % im FTSE All-World, ca. 72 % im MSCI World, 100 % im S&P 500)."
              />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap ${
                hasUsBreach ? STATUS_HINT.pill : STATUS_POSITIVE.pill
              }`}
            >
              {hasUsBreach
                ? `ca. ${formatPctDe(report.usPct, 1, 1)} > ${maxUsLimit} %`
                : `ca. ${formatPctDe(report.usPct, 1, 1)} (≤ ${maxUsLimit} %)`}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#efe7dd]/75">
              US-Volumen:{' '}
              <strong className="text-[#efe7dd]">
                ca. {formatEuroDe(report.usEuro)}
              </strong>{' '}
              <span className="text-[#efe7dd]/55">
                (Abdeckung {formatPctDe(report.regionCoveragePct, 0, 0)})
              </span>
            </span>

            <div className="wb-no-print inline-flex items-center gap-1.5">
              <span className="text-[11px] text-[#efe7dd]/60">Limit:</span>
              <QuietSelect
                ariaLabel="Maximale USA-Quote in Prozent"
                sheetTitle="Max. USA-Quote"
                value={String(maxUsLimit)}
                onChange={(val) =>
                  onUpdateIpsLimits({
                    ipsMaxUsPct: Number(val),
                  })
                }
                options={[50, 60, 65, 70, 75, 80, 85, 90, 100].map((pct) => ({
                  value: String(pct),
                  label: `max. ${pct} %`,
                }))}
                compact
                align="right"
                className="min-w-[124px] w-auto"
                triggerClassName="bg-[#0b0b0b] text-xs font-semibold rounded-lg whitespace-nowrap"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2) Top-10 durchleuchtete Einzeltitel (Direkt + ETF-Anteil gestapelt) */}
      <div className={`${SURFACE_DATA} p-3 sm:p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Top-10 durchleuchtete Einzeltitel
            </h4>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#efe7dd]/65">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a]" />
              <span>Direktaktie</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#d8a47f]/55" />
              <span>Über ETFs</span>
            </span>
          </div>
        </div>

        {report.top10Holdings.length === 0 ? (
          <p className="text-xs text-[#efe7dd]/60 leading-relaxed">
            Für die aktuell gewählten Positionen liegen keine Einzelaktien- oder
            ETF-Top-10-Aufschlüsselungen vor (z. B. reines Krypto-, Gold- oder
            Geldmarkt-Depot).
          </p>
        ) : (
          <div className="space-y-3 tabular-nums">
            {report.top10Holdings.map((h) => {
              const directWidth = Math.min(100, (h.directPct / maxBarPct) * 100);
              const etfWidth = Math.min(
                100 - directWidth,
                (h.viaEtfPct / maxBarPct) * 100
              );

              return (
                <div key={h.key} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="shrink-0 rounded border border-[#e0937a]/30 bg-[#e0937a]/10 px-1 sm:px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-bold text-[#e0937a]">
                        <span className="sm:hidden">
                          {h.ticker === 'GOOGL/GOOG' ? 'GOOGL' : h.ticker}
                        </span>
                        <span className="hidden sm:inline">{h.ticker}</span>
                      </span>
                      <strong className="min-w-0 truncate text-[11.5px] sm:text-xs text-[#efe7dd]">
                        <span className="lg:hidden">
                          {h.name === 'Berkshire Hathaway'
                            ? 'Berkshire Hath.'
                            : h.name.replace(/\s*\(\s*A\s*\+\s*C\s*\)/, ' (A+C)')}
                        </span>
                        <span className="hidden lg:inline">{h.name}</span>
                      </strong>
                      {h.exceedsSingleStockLimit && (
                        <span
                          className={`hidden sm:inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${STATUS_HINT.pill}`}
                        >
                          &gt; {maxStockLimit} % Limit
                        </span>
                      )}
                    </div>

                    <div className="shrink-0 text-right whitespace-nowrap tabular-nums text-[11px] sm:text-xs">
                      <strong className="text-[#efe7dd]">
                        <span className="hidden lg:inline">ca. </span>
                        {formatPctDe(h.totalPct, 1, 1)}
                      </strong>
                      <span className="text-[10.5px] sm:text-[11px] text-[#efe7dd]/55">
                        {' '}· {formatEuroDe(h.totalEuro)}
                      </span>
                    </div>
                  </div>

                  {/* Gestapelter Balken: Direkt + ETF */}
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    {directWidth > 0 && (
                      <div
                        className="h-full bg-[#e0937a] transition-all duration-300"
                        style={{ width: `${Math.max(1.5, directWidth)}%` }}
                      />
                    )}
                    {etfWidth > 0 && (
                      <div
                        className="h-full bg-[#d8a47f]/55 transition-all duration-300"
                        style={{ width: `${Math.max(1.5, etfWidth)}%` }}
                      />
                    )}
                  </div>

                  {/* Mobil (< lg): 1 kompakte Zeile Quelle + indirekt/direkt */}
                  <div className="lg:hidden flex items-center justify-between gap-2 text-[10.5px] text-[#efe7dd]/55">
                    <span className="truncate">
                      {h.directEuro > 0 && h.viaEtfEuro > 0
                        ? `${formatPctDe(h.directPct, 1, 1)} direkt · ${formatPctDe(h.viaEtfPct, 1, 1)} ETF`
                        : h.directEuro > 0
                          ? `100 % direkt gehalten`
                          : `über ${h.etfContributors.map((c) => c.etfTicker).slice(0, 3).join(', ')} · 100 % indirekt`}
                    </span>
                    {h.exceedsSingleStockLimit && (
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${STATUS_HINT.pill}`}
                      >
                        &gt; {maxStockLimit} %
                      </span>
                    )}
                  </div>

                  {/* Desktop (lg+): unverändert */}
                  <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/60">
                    <span>
                      {h.directEuro > 0 && h.viaEtfEuro > 0
                        ? `${formatPctDe(h.directPct, 1, 1)} direkt + ${formatPctDe(
                            h.viaEtfPct,
                            1,
                            1
                          )} über ETFs = ${formatPctDe(h.totalPct, 1, 1)}`
                        : h.directEuro > 0
                          ? `${formatPctDe(h.directPct, 1, 1)} direkt gehalten`
                          : `ca. ${formatPctDe(h.viaEtfPct, 1, 1)} indirekt über ETFs`}
                    </span>
                    {h.etfContributors.length > 0 && (
                      <span className="text-[10.5px] text-[#efe7dd]/45">
                        aus{' '}
                        {h.etfContributors
                          .map((c) => c.etfTicker)
                          .slice(0, 3)
                          .join(', ')}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3) Regionen- & Sektoren-Verteilung (mit ehrlicher Abdeckungsquote!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Regionen */}
        <div className={`${SURFACE_DATA} p-4 space-y-3 tabular-nums`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Regionen-Verteilung
            </h4>
            <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#efe7dd]/75">
              Abdeckung: ca. {formatPctDe(report.regionCoveragePct, 0, 0)} des Depots
            </span>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.05] gap-px">
            {report.regions.map((r) => (
              <div
                key={r.id}
                style={{
                  width: `${r.pctOfDepot}%`,
                  backgroundColor: r.color,
                }}
                className="h-full"
              />
            ))}
          </div>

          <div className="space-y-2 text-xs">
            {report.regions.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: r.color }}
                  />
                  <span
                    className={`truncate ${
                      r.id === 'unclassified'
                        ? 'text-[#efe7dd]/50 italic'
                        : 'text-[#efe7dd]/85'
                    }`}
                  >
                    {r.label}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-[#efe7dd]">
                  ca. {formatPctDe(r.pctOfDepot, 1, 1)}{' '}
                  <span className="text-[11px] font-normal text-[#efe7dd]/55">
                    ({formatEuroDe(r.euro)})
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Sektoren inkl. Tech-Quote */}
        <div className={`${SURFACE_DATA} p-4 space-y-3 tabular-nums`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Sektoren &amp; Tech-Quote
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2.5 py-0.5 text-[10.5px] font-bold text-[#e0937a]">
                Tech: ca. {formatPctDe(report.techPct, 1, 1)}
              </span>
              <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-[#efe7dd]/70">
                Abdeckung: {formatPctDe(report.sectorCoveragePct, 0, 0)}
              </span>
            </div>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.05] gap-px">
            {displayedSectors.map((s) => (
              <div
                key={s.id}
                style={{
                  width: `${s.pctOfDepot}%`,
                  backgroundColor: s.color,
                }}
                className="h-full"
              />
            ))}
          </div>

          <div className="space-y-2 text-xs">
            {displayedSectors.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span
                    className={`truncate lg:hidden ${
                      s.id === 'unclassified'
                        ? 'text-[#efe7dd]/50 italic'
                        : 'text-[#efe7dd]/85'
                    }`}
                  >
                    {s.shortLabel}
                  </span>
                  <span
                    className={`hidden lg:inline truncate ${
                      s.id === 'unclassified'
                        ? 'text-[#efe7dd]/50 italic'
                        : 'text-[#efe7dd]/85'
                    }`}
                  >
                    {s.label}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-[#efe7dd] whitespace-nowrap">
                  ca. {formatPctDe(s.pctOfDepot, 1, 1)}{' '}
                  <span className="text-[11px] font-normal text-[#efe7dd]/55">
                    ({formatEuroDe(s.euro)})
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className={`${SURFACE_RULE} px-3.5 py-2.5 text-[11px] text-[#efe7dd]/55 leading-relaxed`}>
        Orientierungsrechnung auf Basis lokaler Katalog-Stammdaten (Stand 10–12/2026).
        Bei ETFs ohne hinterlegte Top-10-Gewichte oder bei Krypto/Gold wird nichts
        hochgeschätzt, sondern transparent über die Abdeckungsquote ausgewiesen.
      </p>
    </div>
  );
};
