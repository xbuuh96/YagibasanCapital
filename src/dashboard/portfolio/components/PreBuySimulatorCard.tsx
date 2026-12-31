import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { InfoTooltip } from '../../InfoTooltip';
import {
  STATUS_HINT,
  STATUS_POSITIVE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
} from '../../dashboardTheme';
import { getCatalogAssetById, searchCatalog } from '../catalog';
import type { CatalogAsset, PortfolioState } from '../types';
import { simulatePreBuy } from '../xrayEngine';
import { AssetLogoBadge } from './AssetLogoBadge';
import {
  WEALTH_GROUP_LABELS,
  formatEuroDe,
  formatPctDe,
  formatSignedEuroDe,
  formatSignedPctDe,
} from './portfolioFormatters';

const AMOUNT_QUICK_PILLS: readonly number[] = [500, 1000, 3000, 5000];
const EXAMPLE_ASSET_ID = 'us-nvda';

function formatThousandIntDe(val: number): string {
  return new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(val || 0)));
}

export interface PreBuySimulatorCardProps {
  portfolioState: PortfolioState;
  grossWealthEuro?: number;
  currentSingleStocksEuro?: number;
  currentCryptoEuro?: number;
  ipsMaxStockPct?: number;
  ipsMaxCryptoPct?: number;
  onAdoptBuyToModal: (asset: CatalogAsset, amountEuro: number) => void;
}

export const PreBuySimulatorCard: React.FC<PreBuySimulatorCardProps> = ({
  portfolioState,
  grossWealthEuro,
  currentSingleStocksEuro,
  currentCryptoEuro,
  ipsMaxStockPct = 25,
  ipsMaxCryptoPct = 5,
  onAdoptBuyToModal,
}) => {
  const [query, setQuery] = useState<string>('');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [buyAmountEuro, setBuyAmountEuro] = useState<number>(3000);
  const [secondaryEffectsState, setSecondaryEffectsState] = useState<{
    assetId: string | null;
    open: boolean;
  }>({ assetId: null, open: false });

  const searchHits = useMemo(
    () => (query.trim().length > 0 ? searchCatalog(query, { limit: 10 }) : []),
    [query]
  );

  const selectedAsset = useMemo(
    () => (selectedAssetId ? getCatalogAssetById(selectedAssetId) ?? null : null),
    [selectedAssetId]
  );

  const sim = useMemo(() => {
    if (!selectedAsset) return null;
    return simulatePreBuy(portfolioState, selectedAsset, buyAmountEuro, {
      grossWealthEuro,
      currentSingleStocksEuro,
      currentCryptoEuro,
      ipsMaxStockPct,
      ipsMaxCryptoPct,
    });
  }, [
    portfolioState,
    selectedAsset,
    buyAmountEuro,
    grossWealthEuro,
    currentSingleStocksEuro,
    currentCryptoEuro,
    ipsMaxStockPct,
    ipsMaxCryptoPct,
  ]);

  const maxSingleLimit = portfolioState.ipsMaxSingleStockPct || 10;
  const maxUsLimit = portfolioState.ipsMaxUsPct || 75;

  const isEtfSelected = Boolean(
    selectedAsset &&
      (selectedAsset.kind === 'etf_ucits' || selectedAsset.kind === 'etf_us')
  );
  const isSecondaryOpen =
    selectedAsset !== null && secondaryEffectsState.assetId === selectedAsset.id
      ? secondaryEffectsState.open
      : isEtfSelected;

  const totalWealthBefore = sim
    ? Math.max(sim.depotBeforeEuro, grossWealthEuro ?? 0)
    : 0;
  const totalWealthAfter = sim ? totalWealthBefore + sim.buyAmountEuro : 0;

  const breachedIpsLabels: string[] = [];
  if (sim) {
    if (sim.exceedsSingleStockLimitAfter) breachedIpsLabels.push('Titel');
    if (sim.exceedsUsLimitAfter) breachedIpsLabels.push('USA');
    if (sim.exceedsGroupLimitAfter) {
      breachedIpsLabels.push(WEALTH_GROUP_LABELS[sim.targetGroup]);
    }
  }

  return (
    <div className={`${SURFACE_LEDGER} p-4 sm:p-5 space-y-5`}>
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#e0937a]" />
            <h3 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              „Vor-dem-Kauf“-Simulator
            </h3>
            <InfoTooltip
              title="Vor-dem-Kauf-Simulator (Vorher → Nachher)"
              text="Prüfe jeden geplanten Kauf vorab nüchtern gegen dein bestehendes Depot: Wie verändert sich das Klumpenrisiko (inkl. ETF-Überlappung), deine USA- und Tech-Quote, deine IPS-Obergrenzen aus Tab 13, die laufende TER und deine Jahres-Ausschüttung? Auf Wunsch übernimmst du den Kauf mit einem Klick."
            />
          </div>
          <p className="text-xs text-[#efe7dd]/65">
            Prüf vor dem Kauf, wie sich Klumpenrisiko, Regionen, Kosten und
            Ausschüttungen ändern.
          </p>
        </div>
      </div>

      {/* 1) Titel-Wahl + Kaufbetrag */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Links: Katalog-Suche + Schnellwahl */}
        <div className={`lg:col-span-7 ${SURFACE_DATA} p-4 space-y-3`}>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/65">
            1 · Geplanten Kauf-Titel wählen
          </span>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#efe7dd]/45" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Titel, Ticker oder ISIN suchen…"
              aria-label="Wertpapier für Kauf-Simulation suchen"
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-10 pr-9 text-xs sm:text-sm text-[#efe7dd] placeholder:text-[#efe7dd]/40 outline-none focus:border-[#e0937a]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Suche zurücksetzen"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-[#efe7dd]/55 hover:text-[#efe7dd] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {query.trim().length > 0 ? (
            <div className="max-h-[168px] overflow-y-auto rounded-xl border border-white/10 bg-[#0d0c0c] divide-y divide-white/[0.06]">
              {searchHits.length === 0 ? (
                <p className="p-3 text-xs text-[#efe7dd]/55">
                  Kein Katalog-Treffer für „{query}“.
                </p>
              ) : (
                searchHits.map((hit) => {
                  const active = selectedAsset?.id === hit.id;
                  return (
                    <button
                      key={hit.id}
                      type="button"
                      onClick={() => {
                        setSelectedAssetId(hit.id);
                        setQuery('');
                      }}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition cursor-pointer ${
                        active
                          ? 'bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'hover:bg-white/[0.04] text-[#efe7dd]/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AssetLogoBadge asset={hit} size="sm" />
                        <span className="truncate font-semibold text-[#efe7dd]">
                          {hit.shortName}
                        </span>
                        <span className="text-[10.5px] text-[#e0937a] font-bold">
                          {hit.ticker}
                        </span>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-[#e0937a]" />}
                    </button>
                  );
                })
              )}
            </div>
          ) : !selectedAsset ? (
            <div className={`${SURFACE_RULE} flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs text-[#efe7dd]/60`}>
              <span>Tippe oben einen Namen, Ticker oder eine ISIN ein.</span>
              <button
                type="button"
                onClick={() => setSelectedAssetId(EXAMPLE_ASSET_ID)}
                className="min-h-[44px] lg:min-h-[28px] inline-flex items-center font-semibold text-[#e0937a] underline decoration-[#e0937a]/45 underline-offset-4 hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 p-0 whitespace-nowrap"
              >
                Beispiel: Nvidia testen
              </button>
            </div>
          ) : null}

          {/* Aktuell gewählter Kandidat */}
          {selectedAsset && (
            <div className={`${SURFACE_RULE} flex items-center justify-between gap-3 p-3`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <AssetLogoBadge asset={selectedAsset} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-xs sm:text-sm font-semibold text-[#efe7dd]">
                    {selectedAsset.name}
                  </p>
                  <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                    {[
                      selectedAsset.ticker,
                      selectedAsset.isin ?? null,
                      WEALTH_GROUP_LABELS[selectedAsset.wealthGroup],
                      typeof selectedAsset.terPct === 'number'
                        ? `TER ${formatPctDe(selectedAsset.terPct, 2, 2)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssetId(null)}
                aria-label="Titelauswahl leeren"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#efe7dd]/45 hover:text-[#efe7dd] hover:bg-white/[0.06] transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Rechts: Geplanter Kaufbetrag (€) */}
        <div className={`lg:col-span-5 ${SURFACE_DATA} p-4 space-y-3 tabular-nums`}>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/65">
            2 · Geplanter Kaufbetrag (€)
          </span>

          <div className="grid grid-cols-4 gap-1.5">
            {AMOUNT_QUICK_PILLS.map((amt) => {
              const active = buyAmountEuro === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBuyAmountEuro(amt)}
                  className={`min-h-[44px] rounded-xl border text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                      : 'border-white/10 bg-[#100f0f] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  {formatEuroDe(amt)}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Geplanter Kaufbetrag in Euro"
              value={formatThousandIntDe(buyAmountEuro)}
              onChange={(e) => {
                const digits = e.target.value.replace(/[^\d]/g, '');
                setBuyAmountEuro(
                  digits === '' ? 0 : Math.min(10_000_000, Number(digits))
                );
              }}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3.5 pr-9 text-sm font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs text-[#efe7dd]/60">
              €
            </span>
          </div>

          <p className="text-[11px] text-[#efe7dd]/55">
            {sim ? (
              <>
                Depotwert: {formatEuroDe(sim.depotBeforeEuro)} →{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuroDe(sim.depotAfterEuro)}
                </strong>
              </>
            ) : (
              'Wähle links einen Titel, um die Wirkung vorab zu prüfen.'
            )}
          </p>
        </div>
      </div>

      {/* 2) Vorher -> Nachher Wirkung (erst sichtbar sobald ein Titel gewählt ist) */}
      {selectedAsset && sim && (
        <>
          {/* Mobil (< lg): Kompakte 3-Zeilen-Liste + einklappbare Sekundär-Effekte + 1-Zeilen-CTA */}
          <div className="lg:hidden space-y-3 tabular-nums text-xs">
            {/* Kopf-Fazit-Zeile (1 Zeile) */}
            <div className="flex items-center justify-between gap-2">
              {breachedIpsLabels.length > 0 ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${STATUS_HINT.pill}`}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {breachedIpsLabels.length}{' '}
                    {breachedIpsLabels.length === 1 ? 'IPS-Hinweis' : 'IPS-Hinweise'}:{' '}
                    {breachedIpsLabels.join(', ')}
                  </span>
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${STATUS_POSITIVE.pill}`}
                >
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>Alle IPS-Grenzen eingehalten</span>
                </span>
              )}
            </div>

            {/* 1 gemeinsame Karte mit feinen Haarlinien */}
            <div className={`${SURFACE_DATA} divide-y divide-white/[0.07] overflow-hidden`}>
              {/* Kernzeile 1: Titel-Gewicht */}
              <div className="px-3.5 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/65 whitespace-nowrap">
                    {sim.isLookThroughStock
                      ? 'Titel-Gewicht (inkl. ETFs)'
                      : 'Positions-Anteil'}
                  </span>
                  {sim.exceedsSingleStockLimitAfter && (
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${STATUS_HINT.pill}`}
                    >
                      &gt; {maxSingleLimit} %
                    </span>
                  )}
                </div>
                <p className="text-[15px] font-bold text-[#efe7dd]">
                  {formatPctDe(sim.titleShareBeforePct, 1, 1)} →{' '}
                  <span className="text-[#e0937a]">
                    {formatPctDe(sim.titleShareAfterPct, 1, 1)}
                  </span>
                </p>
                <p className="text-[11px] text-[#efe7dd]/55">
                  ca. {formatThousandIntDe(sim.titleEuroBefore)} →{' '}
                  {formatEuroDe(sim.titleEuroAfter)}
                </p>
              </div>

              {/* Kernzeile 2: USA & Tech-Quote */}
              <div className="px-3.5 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#efe7dd]/65 min-w-0 truncate">
                    USA &amp; Tech-Quote
                  </span>
                  {sim.exceedsUsLimitAfter && (
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${STATUS_HINT.pill}`}
                    >
                      &gt; {maxUsLimit} %
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] font-bold text-[#efe7dd]">
                  USA {formatPctDe(sim.usPctBefore, 1, 1)} →{' '}
                  <span className="text-[#e0937a]">
                    {formatPctDe(sim.usPctAfter, 1, 1)}
                  </span>{' '}
                  <span className="text-[11px] font-normal text-[#efe7dd]/60">
                    ({formatSignedPctDe(sim.deltaUsPctPts, 1)} Pkt.)
                  </span>
                </p>
                <p className="text-[11px] text-[#efe7dd]/65">
                  Tech {formatPctDe(sim.techPctBefore, 1, 1)} →{' '}
                  <strong className="text-[#efe7dd]">
                    {formatPctDe(sim.techPctAfter, 1, 1)}
                  </strong>{' '}
                  ({formatSignedPctDe(sim.deltaTechPctPts, 1)} Pkt.)
                </p>
              </div>

              {/* Kernzeile 3: Anlageklasse */}
              <div className="px-3.5 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#efe7dd]/65 min-w-0 truncate">
                    Klasse: {WEALTH_GROUP_LABELS[sim.targetGroup]}
                  </span>
                  {sim.groupWealthLimitPct !== null && (
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                        sim.exceedsGroupLimitAfter
                          ? STATUS_HINT.pill
                          : STATUS_POSITIVE.pill
                      }`}
                    >
                      {sim.exceedsGroupLimitAfter
                        ? `> ${sim.groupWealthLimitPct} %`
                        : `≤ ${sim.groupWealthLimitPct} %`}
                    </span>
                  )}
                </div>
                <p className="text-[15px] font-bold text-[#efe7dd]">
                  {formatPctDe(sim.groupShareBeforePct, 1, 1)} →{' '}
                  <span className="text-[#e0937a]">
                    {formatPctDe(sim.groupShareAfterPct, 1, 1)}
                  </span>
                </p>
                <p className="text-[11px] text-[#efe7dd]/55">
                  am Gesamtvermögen (Basis: {formatEuroDe(totalWealthBefore)} →{' '}
                  {formatEuroDe(totalWealthAfter)})
                </p>
              </div>

              {/* Aufklappbar: Sekundäre Effekte */}
              <div>
                <button
                  type="button"
                  aria-expanded={isSecondaryOpen}
                  onClick={() =>
                    setSecondaryEffectsState({
                      assetId: selectedAsset.id,
                      open: !isSecondaryOpen,
                    })
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-1.5 px-3 py-2 text-left text-[11px] sm:text-[12px] font-semibold text-[#efe7dd]/80 hover:text-[#efe7dd] bg-transparent border-0 cursor-pointer"
                >
                  <span className="whitespace-nowrap">Weitere Effekte · Dividende &amp; ETF-TER</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                      isSecondaryOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isSecondaryOpen && (
                  <div className="divide-y divide-white/[0.06] border-t border-white/[0.07] bg-[#111010]/60">
                    <div className="px-3.5 py-2.5 space-y-0.5">
                      <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                        Erw. Ausschüttung / Jahr
                      </span>
                      <p className="text-sm font-bold text-[#efe7dd]">
                        ca. {formatEuroDe(sim.annualDividendBeforeEuro)} →{' '}
                        <span className="text-[#e0937a]">
                          ca. {formatEuroDe(sim.annualDividendAfterEuro)}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#7ab093] font-semibold">
                        {sim.deltaAnnualDividendEuro > 0
                          ? `${formatSignedEuroDe(sim.deltaAnnualDividendEuro)} / J. zusätzlich`
                          : '0 € Zusatz-Cashflow'}
                      </p>
                    </div>
                    <div className="px-3.5 py-2.5 space-y-0.5">
                      <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                        Gewichtete ETF-TER
                      </span>
                      <p className="text-sm font-bold text-[#efe7dd]">
                        {formatPctDe(sim.etfTerBeforePct, 2, 2)} →{' '}
                        <span className="text-[#e0937a]">
                          {formatPctDe(sim.etfTerAfterPct, 2, 2)}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#efe7dd]/55">
                        Delta {formatSignedPctDe(sim.deltaEtfTerPctPts, 2)} Pkt. · ca.{' '}
                        {formatEuroDe(sim.etfFeeEuroBefore)} →{' '}
                        {formatEuroDe(sim.etfFeeEuroAfter)}/J.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Einzeiliger Primary-CTA ohne fette Umverpackung */}
            <button
              type="button"
              disabled={sim.buyAmountEuro <= 0}
              title={
                sim.buyAmountEuro <= 0
                  ? 'Bitte oben einen Kaufbetrag größer als 0 € eingeben'
                  : undefined
              }
              onClick={() => {
                if (sim.buyAmountEuro > 0) {
                  onAdoptBuyToModal(selectedAsset, sim.buyAmountEuro);
                }
              }}
              className={`wb-no-print inline-flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold whitespace-nowrap transition ${
                sim.buyAmountEuro <= 0
                  ? 'bg-[#252220] text-[#efe7dd]/45 opacity-45 cursor-not-allowed'
                  : 'bg-[#e0937a] text-[#141414] hover:bg-[#efe7dd] cursor-pointer'
              }`}
            >
              <span className="truncate">
                {selectedAsset.shortName} ({formatEuroDe(sim.buyAmountEuro)}) anlegen
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Desktop (lg+): unveränderte 6-Kachel-Matrix */}
          <div className="hidden lg:grid lg:grid-cols-3 gap-3 tabular-nums text-xs">
            {/* Kachel 1: Depot-Anteil des Titels */}
            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                sim.exceedsSingleStockLimitAfter
                  ? STATUS_HINT.box
                  : 'border-white/10 bg-[#161514] text-[#efe7dd]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  {sim.isLookThroughStock
                    ? 'Titel-Gewicht (inkl. ETFs)'
                    : 'Positions-Anteil im Depot'}
                </span>
                {sim.exceedsSingleStockLimitAfter && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_HINT.pill}`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    <span>&gt; {maxSingleLimit} % IPS</span>
                  </span>
                )}
              </div>
              <p className="text-base font-bold text-[#efe7dd]">
                {formatPctDe(sim.titleShareBeforePct, 1, 1)} →{' '}
                <span className="text-[#e0937a]">
                  {formatPctDe(sim.titleShareAfterPct, 1, 1)}
                </span>
              </p>
              <p className="text-[11px] text-[#efe7dd]/60">
                ca. {formatEuroDe(sim.titleEuroBefore)} → ca.{' '}
                {formatEuroDe(sim.titleEuroAfter)}
              </p>
            </div>

            {/* Kachel 2: USA-Quote & Tech-Quote */}
            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                sim.exceedsUsLimitAfter
                  ? STATUS_HINT.box
                  : 'border-white/10 bg-[#161514] text-[#efe7dd]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  USA-Quote &amp; Tech-Quote
                </span>
                {sim.exceedsUsLimitAfter && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_HINT.pill}`}
                  >
                    USA &gt; {maxUsLimit} %
                  </span>
                )}
              </div>
              <p className="text-sm font-bold text-[#efe7dd]">
                USA: {formatPctDe(sim.usPctBefore, 1, 1)} →{' '}
                <span className="text-[#e0937a]">
                  {formatPctDe(sim.usPctAfter, 1, 1)}
                </span>{' '}
                <span className="text-[11px] font-normal text-[#efe7dd]/60">
                  ({formatSignedPctDe(sim.deltaUsPctPts, 1)} Pkt.)
                </span>
              </p>
              <p className="text-[11px] text-[#efe7dd]/70">
                Tech: {formatPctDe(sim.techPctBefore, 1, 1)} →{' '}
                <strong className="text-[#efe7dd]">
                  {formatPctDe(sim.techPctAfter, 1, 1)}
                </strong>{' '}
                ({formatSignedPctDe(sim.deltaTechPctPts, 1)} Pkt.)
              </p>
            </div>

            {/* Kachel 3: Anlageklassen-Gewicht (Check gegen Tab 13 IPS!) */}
            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                sim.exceedsGroupLimitAfter
                  ? STATUS_HINT.box
                  : 'border-white/10 bg-[#161514] text-[#efe7dd]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Klasse: {WEALTH_GROUP_LABELS[sim.targetGroup]}
                </span>
                {sim.groupWealthLimitPct !== null && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      sim.exceedsGroupLimitAfter
                        ? STATUS_HINT.pill
                        : STATUS_POSITIVE.pill
                    }`}
                  >
                    IPS max. {sim.groupWealthLimitPct} %
                  </span>
                )}
              </div>
              <p className="text-base font-bold text-[#efe7dd]">
                {formatPctDe(sim.groupShareBeforePct, 1, 1)} →{' '}
                <span className="text-[#e0937a]">
                  {formatPctDe(sim.groupShareAfterPct, 1, 1)}
                </span>
              </p>
              <p className="text-[11px] text-[#efe7dd]/60">
                {sim.exceedsGroupLimitAfter
                  ? `Überschreitet deine Tab-13-Obergrenze (${sim.groupWealthLimitPct} %)!`
                  : 'Anteil am Gesamtvermögen nach Kauf'}
              </p>
            </div>

            {/* Kachel 4: Erw. Ausschüttung pro Jahr */}
            <div className={`${SURFACE_DATA} p-3.5 space-y-1.5`}>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                Erw. Ausschüttung / Jahr
              </span>
              <p className="text-base font-bold text-[#efe7dd]">
                ca. {formatEuroDe(sim.annualDividendBeforeEuro)} →{' '}
                <span className="text-[#e0937a]">
                  ca. {formatEuroDe(sim.annualDividendAfterEuro)}
                </span>
              </p>
              <p className="text-[11px] text-[#7ab093] font-semibold">
                {sim.deltaAnnualDividendEuro > 0
                  ? `${formatSignedEuroDe(sim.deltaAnnualDividendEuro)} / J. zusätzlich`
                  : '0 € Zusatz-Cashflow (thesaurierend / kein Zahler)'}
              </p>
            </div>

            {/* Kachel 5: Gewichtete ETF-TER */}
            <div className={`${SURFACE_DATA} p-3.5 space-y-1.5`}>
              <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                Gewichtete ETF-TER
              </span>
              <p className="text-base font-bold text-[#efe7dd]">
                {formatPctDe(sim.etfTerBeforePct, 2, 2)} →{' '}
                <span className="text-[#e0937a]">
                  {formatPctDe(sim.etfTerAfterPct, 2, 2)}
                </span>
              </p>
              <p className="text-[11px] text-[#efe7dd]/60">
                Delta: {formatSignedPctDe(sim.deltaEtfTerPctPts, 2)} Pkt. · Kosten ca.{' '}
                {formatEuroDe(sim.etfFeeEuroBefore)} → ca.{' '}
                {formatEuroDe(sim.etfFeeEuroAfter)}/J.
              </p>
            </div>

            {/* Kachel 6: 1-Klick-Übernahme in den Tracker */}
            <div
              className={`${SURFACE_DATA} p-3.5 flex flex-col justify-between gap-2.5`}
            >
              <span className="text-[11px] text-[#efe7dd]/70 leading-relaxed">
                Übernimmt <strong>{selectedAsset.shortName}</strong> mit{' '}
                <strong>{formatEuroDe(sim.buyAmountEuro)}</strong> direkt in die
                Positions-Maske:
              </span>
              <button
                type="button"
                disabled={sim.buyAmountEuro <= 0}
                title={
                  sim.buyAmountEuro <= 0
                    ? 'Bitte oben einen Kaufbetrag größer als 0 € eingeben'
                    : undefined
                }
                onClick={() => {
                  if (sim.buyAmountEuro > 0) {
                    onAdoptBuyToModal(selectedAsset, sim.buyAmountEuro);
                  }
                }}
                className={`wb-no-print inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
                  sim.buyAmountEuro <= 0
                    ? 'bg-[#252220] text-[#efe7dd]/45 opacity-45 cursor-not-allowed'
                    : 'bg-[#e0937a] text-[#141414] hover:bg-[#efe7dd] cursor-pointer'
                }`}
              >
                <span>Diesen Kauf im Tracker anlegen</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
