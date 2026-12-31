import { ALL_CATALOG_ASSETS, getCatalogAssetById } from './catalog';
import { getLocalTodayIso } from '../dateUtils';
import { aggregatePortfolio, calcPositionMetrics } from './portfolioMath';
import type {
  CatalogAsset,
  PortfolioPosition,
  PortfolioState,
  SectorExposure,
  WealthGroupTarget,
} from './types';

export type XRayRegionId =
  | 'us'
  | 'europe'
  | 'em'
  | 'japan'
  | 'pacificExJapan'
  | 'other'
  | 'unclassified';

export type XRaySectorId = keyof SectorExposure | 'unclassified';

export interface EtfHoldingContribution {
  etfTicker: string;
  etfName: string;
  euro: number;
  pctOfDepot: number;
}

export interface LookThroughHolding {
  key: string;
  ticker: string;
  name: string;
  catalogId?: string;
  directEuro: number;
  viaEtfEuro: number;
  totalEuro: number;
  directPct: number;
  viaEtfPct: number;
  totalPct: number;
  etfContributors: EtfHoldingContribution[];
  exceedsSingleStockLimit: boolean;
}

export interface RegionBreakdownItem {
  id: XRayRegionId;
  label: string;
  color: string;
  euro: number;
  pctOfDepot: number;
}

export interface SectorBreakdownItem {
  id: XRaySectorId;
  label: string;
  color: string;
  euro: number;
  pctOfDepot: number;
}

export interface PortfolioXRayReport {
  totalDepotEuro: number;
  positionCount: number;
  top10Holdings: LookThroughHolding[];
  allHoldings: LookThroughHolding[];
  breachedSingleStocks: LookThroughHolding[];
  maxSingleStockHolding: LookThroughHolding | null;
  usEuro: number;
  usPct: number;
  exceedsUsLimit: boolean;
  techEuro: number;
  techPct: number;
  regionCoveragePct: number;
  sectorCoveragePct: number;
  etfHoldingsCoveragePct: number;
  regions: RegionBreakdownItem[];
  sectors: SectorBreakdownItem[];
}

const REGION_META: readonly {
  id: XRayRegionId;
  label: string;
  color: string;
}[] = [
  { id: 'us', label: 'USA', color: '#e0937a' },
  { id: 'europe', label: 'Europa', color: '#c47a63' },
  { id: 'em', label: 'Schwellenländer', color: '#d4b37e' },
  { id: 'japan', label: 'Japan', color: '#c9b27e' },
  { id: 'pacificExJapan', label: 'Pazifik ex Japan', color: '#7ab093' },
  { id: 'other', label: 'Übrige Regionen', color: '#a89b8d' },
  {
    id: 'unclassified',
    label: 'Nicht regional aufgeschlüsselt',
    color: 'rgba(239,231,221,0.22)',
  },
];

const SECTOR_META: readonly {
  id: XRaySectorId;
  label: string;
  color: string;
}[] = [
  { id: 'tech', label: 'Technologie & Halbleiter', color: '#e0937a' },
  { id: 'financials', label: 'Finanzen & Versicherungen', color: '#d4b37e' },
  { id: 'healthcare', label: 'Gesundheit & Pharma', color: '#7ab093' },
  { id: 'consumer', label: 'Konsum & Handel', color: '#c47a63' },
  { id: 'industrials', label: 'Industrie & Logistik', color: '#c9b27e' },
  { id: 'communication', label: 'Kommunikation & Medien', color: '#d8a47f' },
  { id: 'energy', label: 'Energie', color: '#a89b8d' },
  { id: 'realEstate', label: 'Immobilien & REITs', color: '#b89f6d' },
  { id: 'materials', label: 'Grundstoffe & Chemie', color: '#9c8c7e' },
  { id: 'utilities', label: 'Versorger', color: '#8f9e93' },
  { id: 'other', label: 'Weitere Sektoren', color: '#7d746d' },
  {
    id: 'unclassified',
    label: 'Nicht nach Sektor aufgeschlüsselt',
    color: 'rgba(239,231,221,0.22)',
  },
];

const TICKER_TO_CATALOG = new Map<string, CatalogAsset>();
for (const a of ALL_CATALOG_ASSETS) {
  TICKER_TO_CATALOG.set(a.ticker.toUpperCase(), a);
}

/**
 * Führt bekannte Mehrfach-Aktiengattungen desselben Unternehmens (z. B. Alphabet A GOOGL + C GOOG)
 * für die Klumpenrisiko-Durchleuchtung sauber auf einen Emittenten zusammen.
 */
export function resolveCanonicalCompanyIdentity(input: {
  catalogId?: string;
  ticker?: string;
  name?: string;
}): { key: string; ticker: string; name: string; catalogId?: string } {
  const rawTicker = (input.ticker ?? '').trim().toUpperCase();
  const cat =
    getCatalogAssetById(input.catalogId) ??
    (rawTicker ? TICKER_TO_CATALOG.get(rawTicker) : undefined);
  const effectiveId = cat?.id ?? input.catalogId;
  const effectiveTicker = (cat?.ticker ?? rawTicker) || 'MANUELL';
  const effectiveName = cat?.shortName ?? input.name ?? effectiveTicker;

  if (
    effectiveId === 'us-googl' ||
    effectiveId === 'us-goog' ||
    effectiveTicker === 'GOOGL' ||
    effectiveTicker === 'GOOG'
  ) {
    return {
      key: 'company-alphabet',
      ticker: 'GOOGL/GOOG',
      name: 'Alphabet (A + C)',
      catalogId: 'us-googl',
    };
  }

  if (
    effectiveId === 'us-brkb' ||
    effectiveTicker === 'BRK.B' ||
    effectiveTicker === 'BRK.A'
  ) {
    return {
      key: 'company-berkshire',
      ticker: 'BRK.B',
      name: 'Berkshire Hathaway',
      catalogId: 'us-brkb',
    };
  }

  if (effectiveId) {
    return {
      key: `cat-${effectiveId}`,
      ticker: effectiveTicker,
      name: effectiveName,
      catalogId: effectiveId,
    };
  }

  return {
    key: `raw-${effectiveTicker}-${effectiveName.toLowerCase()}`,
    ticker: effectiveTicker,
    name: effectiveName,
  };
}

export function classifySectorString(
  rawSector: string | undefined
): keyof SectorExposure | null {
  if (!rawSector) return null;
  const s = rawSector.toLowerCase();
  // Wortgrenze um "ki", damit "Banking", "Klinik" oder "Skincare" NICHT als Tech landen!
  if (
    /halbleiter|tech|software|cloud|(?:^|[^a-z0-9äöüß])ki(?:$|[^a-z0-9äöüß])|it-|cyber|elektronik|netzwerk|datenplattform/.test(
      s
    )
  ) {
    return 'tech';
  }
  if (
    /finanz|bank|versicherung|zahlung|vermögensverw|börse|kredit|fintech|beteiligung/.test(
      s
    )
  ) {
    return 'financials';
  }
  if (
    /pharma|health|gesundheit|medizin|biotech|klinik|diagnostik|labor/.test(s)
  ) {
    return 'healthcare';
  }
  if (
    /konsum|handel|e-commerce|auto|luxus|getränk|lebensmittel|gastronomie|reise|sport|bekleidung|tabak|baumarkt|buchung/.test(
      s
    )
  ) {
    return 'consumer';
  }
  if (
    /industrie|bahn|logistik|verteidigung|rüstung|luftfahrt|maschinen|bau|transport|entsorgung/.test(
      s
    )
  ) {
    return 'industrials';
  }
  if (/kommunikation|telekom|medien|streaming|social|mobilfunk/.test(s)) {
    return 'communication';
  }
  if (/energie|öl|gas|pipeline/.test(s)) {
    return 'energy';
  }
  if (/immobilien|reit|wohnen|mobilfunkmasten/.test(s)) {
    return 'realEstate';
  }
  if (/chemie|grundstoff|rohstoff|baustoff|industriegase|material/.test(s)) {
    return 'materials';
  }
  if (/versorger|strom|erneuerbare/.test(s)) {
    return 'utilities';
  }
  return 'other';
}

const EUROPE_COUNTRIES = new Set([
  'DE',
  'NL',
  'FR',
  'CH',
  'GB',
  'UK',
  'DK',
  'IE',
  'IT',
  'ES',
  'SE',
  'FI',
  'BE',
  'AT',
  'EU',
]);

/**
 * Durchleuchtet das Depot (oder ein einzelnes Unter-Depot) deterministisch nach
 * Einzeltitel-Überlappungen (Direkt + ETF-Top-Holdings), Regionen und Sektoren.
 * Ehrliche Abdeckungsquote: Fehlende Katalog-Aufschlüsselungen werden niemals auf 100 % hochskaliert.
 */
export function computePortfolioXRay(
  portfolioState: PortfolioState,
  opts?: { accountId?: string }
): PortfolioXRayReport {
  const activePositions =
    opts?.accountId && opts.accountId !== 'all'
      ? portfolioState.positions.filter((p) => p.accountId === opts.accountId)
      : portfolioState.positions;

  const regionSums: Record<XRayRegionId, number> = {
    us: 0,
    europe: 0,
    em: 0,
    japan: 0,
    pacificExJapan: 0,
    other: 0,
    unclassified: 0,
  };

  const sectorSums: Record<XRaySectorId, number> = {
    tech: 0,
    financials: 0,
    healthcare: 0,
    consumer: 0,
    industrials: 0,
    communication: 0,
    energy: 0,
    realEstate: 0,
    materials: 0,
    utilities: 0,
    other: 0,
    unclassified: 0,
  };

  const holdingMap = new Map<
    string,
    {
      key: string;
      ticker: string;
      name: string;
      catalogId?: string;
      directEuro: number;
      viaEtfEuro: number;
      contributorsMap: Map<string, { etfTicker: string; etfName: string; euro: number }>;
    }
  >();

  let totalDepotEuro = 0;
  let validPositionCount = 0;
  let totalEtfEuro = 0;
  let coveredEtfHoldingsEuro = 0;

  const ensureCompany = (identity: {
    key: string;
    ticker: string;
    name: string;
    catalogId?: string;
  }) => {
    let entry = holdingMap.get(identity.key);
    if (!entry) {
      entry = {
        ...identity,
        directEuro: 0,
        viaEtfEuro: 0,
        contributorsMap: new Map(),
      };
      holdingMap.set(identity.key, entry);
    }
    return entry;
  };

  for (const pos of activePositions) {
    if (pos.isClosed) continue;
    const asset = getCatalogAssetById(pos.catalogId);
    const m = calcPositionMetrics(pos, asset, portfolioState.fxUsdToEur, portfolioState.transactions);
    const val = m.marketValueEuro;
    if (val <= 0) continue;

    totalDepotEuro += val;
    validPositionCount += 1;

    const isEtf = asset
      ? asset.kind === 'etf_ucits' || asset.kind === 'etf_us'
      : pos.wealthGroup === 'etfs';
    const isDirectStock = asset
      ? asset.kind === 'stock_us' || asset.kind === 'stock_eu'
      : pos.wealthGroup === 'einzelaktien';

    // 1) Einzeltitel-Durchleuchtung
    if (isDirectStock) {
      const identity = resolveCanonicalCompanyIdentity({
        catalogId: asset?.id,
        ticker: asset?.ticker ?? pos.customTicker,
        name: asset?.shortName ?? pos.customName ?? 'Einzelaktie',
      });
      const entry = ensureCompany(identity);
      entry.directEuro += val;
    } else if (isEtf) {
      totalEtfEuro += val;
      if (asset?.topHoldings && asset.topHoldings.length > 0) {
        // Echte Gewichtssumme der hinterlegten Top-Holdings (nicht pauschal 100 %!)
        const holdingsWeightSumPct = Math.min(
          100,
          asset.topHoldings.reduce(
            (sum, h) =>
              sum + (Number.isFinite(h.weightPct) && h.weightPct > 0 ? h.weightPct : 0),
            0
          )
        );
        coveredEtfHoldingsEuro += val * (holdingsWeightSumPct / 100);
        for (const h of asset.topHoldings) {
          if (!Number.isFinite(h.weightPct) || h.weightPct <= 0) continue;
          const partEuro = val * (h.weightPct / 100);
          const identity = resolveCanonicalCompanyIdentity({
            catalogId: h.catalogId,
            ticker: h.ticker,
            name: h.name,
          });
          const entry = ensureCompany(identity);
          entry.viaEtfEuro += partEuro;
          const cKey = asset.id;
          const prevC = entry.contributorsMap.get(cKey);
          if (prevC) {
            prevC.euro += partEuro;
          } else {
            entry.contributorsMap.set(cKey, {
              etfTicker: asset.ticker,
              etfName: asset.shortName,
              euro: partEuro,
            });
          }
        }
      }
    }

    // 2) Regionen-Zuordnung (ehrlich: Unbekanntes geht in 'unclassified')
    if (asset?.regions) {
      const r = asset.regions;
      const entries: [Exclude<XRayRegionId, 'unclassified'>, number][] = [
        ['us', r.us ?? 0],
        ['europe', r.europe ?? 0],
        ['em', r.em ?? 0],
        ['japan', r.japan ?? 0],
        ['pacificExJapan', r.pacificExJapan ?? 0],
        ['other', r.other ?? 0],
      ];
      const pctSum = entries.reduce((s, [, p]) => s + Math.max(0, p), 0);
      if (pctSum > 0) {
        const scale = pctSum > 100 ? 100 / pctSum : 1;
        let allocated = 0;
        for (const [rId, rawPct] of entries) {
          if (rawPct <= 0) continue;
          const part = val * ((rawPct * scale) / 100);
          regionSums[rId] += part;
          allocated += part;
        }
        const rem = Math.max(0, val - allocated);
        if (rem > 0.5) {
          regionSums.unclassified += rem;
        }
      } else {
        regionSums.unclassified += val;
      }
    } else if (asset?.kind === 'stock_us' || asset?.country === 'USA') {
      regionSums.us += val;
    } else if (
      asset?.kind === 'stock_eu' ||
      (asset?.country && EUROPE_COUNTRIES.has(asset.country.toUpperCase()) && !isEtf)
    ) {
      regionSums.europe += val;
    } else {
      regionSums.unclassified += val;
    }

    // 3) Sektoren-Zuordnung
    if (asset?.sectors) {
      const sec = asset.sectors;
      const entries: [Exclude<XRaySectorId, 'unclassified'>, number][] = [
        ['tech', sec.tech ?? 0],
        ['financials', sec.financials ?? 0],
        ['healthcare', sec.healthcare ?? 0],
        ['consumer', sec.consumer ?? 0],
        ['industrials', sec.industrials ?? 0],
        ['communication', sec.communication ?? 0],
        ['energy', sec.energy ?? 0],
        ['realEstate', sec.realEstate ?? 0],
        ['materials', sec.materials ?? 0],
        ['utilities', sec.utilities ?? 0],
        ['other', sec.other ?? 0],
      ];
      const pctSum = entries.reduce((s, [, p]) => s + Math.max(0, p), 0);
      if (pctSum > 0) {
        const scale = pctSum > 100 ? 100 / pctSum : 1;
        let allocated = 0;
        for (const [sId, rawPct] of entries) {
          if (rawPct <= 0) continue;
          const part = val * ((rawPct * scale) / 100);
          sectorSums[sId] += part;
          allocated += part;
        }
        const rem = Math.max(0, val - allocated);
        if (rem > 0.5) {
          sectorSums.unclassified += rem;
        }
      } else {
        sectorSums.unclassified += val;
      }
    } else if (asset?.sector) {
      const mapped = classifySectorString(asset.sector);
      if (mapped && (!isEtf || mapped === 'tech' || mapped === 'realEstate')) {
        sectorSums[mapped] += val;
      } else {
        sectorSums.unclassified += val;
      }
    } else {
      sectorSums.unclassified += val;
    }
  }

  const maxSingleLimit = portfolioState.ipsMaxSingleStockPct || 10;
  const maxUsLimit = portfolioState.ipsMaxUsPct || 75;

  const allHoldings: LookThroughHolding[] = Array.from(holdingMap.values())
    .map((entry) => {
      const totalEuro = entry.directEuro + entry.viaEtfEuro;
      const directPct =
        totalDepotEuro > 0 ? (entry.directEuro / totalDepotEuro) * 100 : 0;
      const viaEtfPct =
        totalDepotEuro > 0 ? (entry.viaEtfEuro / totalDepotEuro) * 100 : 0;
      const totalPct = directPct + viaEtfPct;
      const etfContributors: EtfHoldingContribution[] = Array.from(
        entry.contributorsMap.values()
      )
        .sort((a, b) => b.euro - a.euro)
        .map((c) => ({
          ...c,
          pctOfDepot: totalDepotEuro > 0 ? (c.euro / totalDepotEuro) * 100 : 0,
        }));

      return {
        key: entry.key,
        ticker: entry.ticker,
        name: entry.name,
        catalogId: entry.catalogId,
        directEuro: entry.directEuro,
        viaEtfEuro: entry.viaEtfEuro,
        totalEuro,
        directPct,
        viaEtfPct,
        totalPct,
        etfContributors,
        exceedsSingleStockLimit: totalPct > maxSingleLimit + 0.01,
      };
    })
    .sort((a, b) => b.totalEuro - a.totalEuro);

  const breachedSingleStocks = allHoldings.filter(
    (h) => h.exceedsSingleStockLimit
  );

  const usEuro = regionSums.us;
  const usPct = totalDepotEuro > 0 ? (usEuro / totalDepotEuro) * 100 : 0;
  const techEuro = sectorSums.tech;
  const techPct = totalDepotEuro > 0 ? (techEuro / totalDepotEuro) * 100 : 0;

  const regionCoveragePct =
    totalDepotEuro > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((totalDepotEuro - regionSums.unclassified) / totalDepotEuro) * 100
          )
        )
      : 0;

  const sectorCoveragePct =
    totalDepotEuro > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((totalDepotEuro - sectorSums.unclassified) / totalDepotEuro) * 100
          )
        )
      : 0;

  const etfHoldingsCoveragePct =
    totalEtfEuro > 0
      ? Math.min(100, (coveredEtfHoldingsEuro / totalEtfEuro) * 100)
      : 100;

  const regions: RegionBreakdownItem[] = REGION_META.map((meta) => ({
    ...meta,
    euro: regionSums[meta.id],
    pctOfDepot:
      totalDepotEuro > 0 ? (regionSums[meta.id] / totalDepotEuro) * 100 : 0,
  })).filter((r) => r.euro > 0.5);

  const sectors: SectorBreakdownItem[] = SECTOR_META.map((meta) => ({
    ...meta,
    euro: sectorSums[meta.id],
    pctOfDepot:
      totalDepotEuro > 0 ? (sectorSums[meta.id] / totalDepotEuro) * 100 : 0,
  })).filter((s) => s.euro > 0.5);

  return {
    totalDepotEuro,
    positionCount: validPositionCount,
    top10Holdings: allHoldings.slice(0, 10),
    allHoldings,
    breachedSingleStocks,
    maxSingleStockHolding: allHoldings[0] ?? null,
    usEuro,
    usPct,
    exceedsUsLimit: totalDepotEuro > 0 && usPct > maxUsLimit + 0.01,
    techEuro,
    techPct,
    regionCoveragePct,
    sectorCoveragePct,
    etfHoldingsCoveragePct,
    regions,
    sectors,
  };
}

export interface PreBuySimulationResult {
  buyAmountEuro: number;
  depotBeforeEuro: number;
  depotAfterEuro: number;
  titleShareBeforePct: number;
  titleShareAfterPct: number;
  titleEuroBefore: number;
  titleEuroAfter: number;
  isLookThroughStock: boolean;
  exceedsSingleStockLimitAfter: boolean;
  /** true, wenn bereits vor dem Kauf ein Einzeltitel über dem Limit lag (und der Kauf ihn nicht verschärft hat). */
  hasPreExistingSingleStockBreach: boolean;
  topHoldingAfter: LookThroughHolding | null;
  usPctBefore: number;
  usPctAfter: number;
  deltaUsPctPts: number;
  exceedsUsLimitAfter: boolean;
  techPctBefore: number;
  techPctAfter: number;
  deltaTechPctPts: number;
  targetGroup: WealthGroupTarget;
  groupShareBeforePct: number;
  groupShareAfterPct: number;
  groupWealthLimitPct: number | null;
  exceedsGroupLimitAfter: boolean;
  annualDividendBeforeEuro: number;
  annualDividendAfterEuro: number;
  deltaAnnualDividendEuro: number;
  etfTerBeforePct: number;
  etfTerAfterPct: number;
  deltaEtfTerPctPts: number;
  etfFeeEuroBefore: number;
  etfFeeEuroAfter: number;
}

/**
 * Simuliert deterministisch „Vorher -> Nachher“ eines geplanten Kaufs gegen Depot-X-Ray & IPS-Leitplanken.
 */
export function simulatePreBuy(
  portfolioState: PortfolioState,
  candidateAsset: CatalogAsset,
  buyAmountEuro: number,
  extraGuardrails?: {
    grossWealthEuro?: number;
    currentSingleStocksEuro?: number;
    currentCryptoEuro?: number;
    ipsMaxStockPct?: number;
    ipsMaxCryptoPct?: number;
  }
): PreBuySimulationResult {
  const safeBuy = Math.max(0, buyAmountEuro || 0);
  const aggBefore = aggregatePortfolio(portfolioState);
  const xrayBefore = computePortfolioXRay(portfolioState);

  const virtualPos: PortfolioPosition = {
    id: 'pos-virtual-prebuy',
    accountId: portfolioState.accounts[0]?.id ?? 'acc-main',
    catalogId: candidateAsset.id,
    wealthGroup: candidateAsset.wealthGroup,
    inputMode: 'lumpSum',
    lumpSumValueEuro: safeBuy,
    buyCurrency: 'EUR',
    priceCurrency: 'EUR',
    lastUpdatedAt: getLocalTodayIso(),
    priceSource: 'manual',
  };

  const stateAfter: PortfolioState = {
    ...portfolioState,
    positions: [...portfolioState.positions, virtualPos],
  };

  const aggAfter = aggregatePortfolio(stateAfter);
  const xrayAfter = computePortfolioXRay(stateAfter);

  const isStock =
    candidateAsset.kind === 'stock_us' || candidateAsset.kind === 'stock_eu';

  let titleEuroBefore = 0;
  let titleEuroAfter = 0;

  if (isStock) {
    const identity = resolveCanonicalCompanyIdentity({
      catalogId: candidateAsset.id,
      ticker: candidateAsset.ticker,
      name: candidateAsset.shortName,
    });
    titleEuroBefore =
      xrayBefore.allHoldings.find((h) => h.key === identity.key)?.totalEuro ?? 0;
    titleEuroAfter =
      xrayAfter.allHoldings.find((h) => h.key === identity.key)?.totalEuro ??
      safeBuy;
  } else {
    for (const p of portfolioState.positions) {
      if (p.catalogId === candidateAsset.id) {
        const m = calcPositionMetrics(
          p,
          candidateAsset,
          portfolioState.fxUsdToEur
        );
        titleEuroBefore += m.marketValueEuro;
      }
    }
    titleEuroAfter = titleEuroBefore + safeBuy;
  }

  const titleShareBeforePct =
    aggBefore.totalValueEuro > 0
      ? (titleEuroBefore / aggBefore.totalValueEuro) * 100
      : 0;
  const titleShareAfterPct =
    aggAfter.totalValueEuro > 0
      ? (titleEuroAfter / aggAfter.totalValueEuro) * 100
      : 0;

  const maxSingleLimit = portfolioState.ipsMaxSingleStockPct || 10;
  let exceedsSingleStockLimitAfter = false;
  let hasPreExistingSingleStockBreach = false;

  if (isStock) {
    exceedsSingleStockLimitAfter = titleShareAfterPct > maxSingleLimit + 0.01;
    hasPreExistingSingleStockBreach = titleShareBeforePct > maxSingleLimit + 0.01;
  } else {
    // Bei ETF-Zukäufen unterscheiden: nur warnen, wenn der Kauf eine Limit-Überschreitung NEU erzeugt
    // oder verschärft — nicht, wenn ein bereits zu hoher Einzelbestand sogar verwässert wird!
    const beforeMap = new Map(
      xrayBefore.allHoldings.map((h) => [h.key, h.totalPct])
    );
    hasPreExistingSingleStockBreach = xrayBefore.breachedSingleStocks.length > 0;
    exceedsSingleStockLimitAfter = xrayAfter.breachedSingleStocks.some((hAfter) => {
      const prevPct = beforeMap.get(hAfter.key) ?? 0;
      const wasBreached = prevPct > maxSingleLimit + 0.01;
      return !wasBreached || hAfter.totalPct > prevPct + 0.01;
    });
  }

  // Anlageklassen-Gewicht (ohne Doppelzählung bei pausiertem Sync!)
  const targetGroup = candidateAsset.wealthGroup;
  const rawGrossWealth = extraGuardrails?.grossWealthEuro ?? 0;
  let baseWealthBefore = Math.max(aggBefore.totalValueEuro, rawGrossWealth);
  let groupEuroBefore = aggBefore.byGroup[targetGroup];

  if (
    targetGroup === 'einzelaktien' &&
    extraGuardrails?.currentSingleStocksEuro !== undefined &&
    !portfolioState.syncGroups.einzelaktien
  ) {
    // Tab-01-Vermögen enthält `currentSingleStocksEuro` bereits -> nicht doppelt addieren!
    const tab01Manual = Math.max(0, extraGuardrails.currentSingleStocksEuro);
    baseWealthBefore = Math.max(
      aggBefore.totalValueEuro,
      Math.max(0, rawGrossWealth - tab01Manual) +
        Math.max(tab01Manual, aggBefore.byGroup.einzelaktien)
    );
    groupEuroBefore = Math.max(tab01Manual, aggBefore.byGroup.einzelaktien);
  } else if (
    targetGroup === 'krypto' &&
    extraGuardrails?.currentCryptoEuro !== undefined &&
    !portfolioState.syncGroups.krypto
  ) {
    const tab01Manual = Math.max(0, extraGuardrails.currentCryptoEuro);
    baseWealthBefore = Math.max(
      aggBefore.totalValueEuro,
      Math.max(0, rawGrossWealth - tab01Manual) +
        Math.max(tab01Manual, aggBefore.byGroup.krypto)
    );
    groupEuroBefore = Math.max(tab01Manual, aggBefore.byGroup.krypto);
  }

  const baseWealthAfter = baseWealthBefore + safeBuy;
  const groupEuroAfter = groupEuroBefore + safeBuy;
  const groupShareBeforePct =
    baseWealthBefore > 0 ? (groupEuroBefore / baseWealthBefore) * 100 : 0;
  const groupShareAfterPct =
    baseWealthAfter > 0 ? (groupEuroAfter / baseWealthAfter) * 100 : 0;

  const groupWealthLimitPct =
    targetGroup === 'einzelaktien'
      ? extraGuardrails?.ipsMaxStockPct ?? 25
      : targetGroup === 'krypto'
        ? extraGuardrails?.ipsMaxCryptoPct ?? 5
        : null;

  const exceedsGroupLimitAfter =
    groupWealthLimitPct !== null &&
    groupShareAfterPct > groupWealthLimitPct + 0.05;

  const etfFeeEuroBefore =
    (aggBefore.byGroup.etfs * aggBefore.weightedEtfTerPct) / 100;
  const etfFeeEuroAfter =
    (aggAfter.byGroup.etfs * aggAfter.weightedEtfTerPct) / 100;

  return {
    buyAmountEuro: safeBuy,
    depotBeforeEuro: aggBefore.totalValueEuro,
    depotAfterEuro: aggAfter.totalValueEuro,
    titleShareBeforePct,
    titleShareAfterPct,
    titleEuroBefore,
    titleEuroAfter,
    isLookThroughStock: isStock,
    exceedsSingleStockLimitAfter,
    hasPreExistingSingleStockBreach,
    topHoldingAfter: xrayAfter.maxSingleStockHolding,
    usPctBefore: xrayBefore.usPct,
    usPctAfter: xrayAfter.usPct,
    deltaUsPctPts: xrayAfter.usPct - xrayBefore.usPct,
    exceedsUsLimitAfter: xrayAfter.exceedsUsLimit,
    techPctBefore: xrayBefore.techPct,
    techPctAfter: xrayAfter.techPct,
    deltaTechPctPts: xrayAfter.techPct - xrayBefore.techPct,
    targetGroup,
    groupShareBeforePct,
    groupShareAfterPct,
    groupWealthLimitPct,
    exceedsGroupLimitAfter,
    annualDividendBeforeEuro: aggBefore.expectedAnnualDividendEuro,
    annualDividendAfterEuro: aggAfter.expectedAnnualDividendEuro,
    deltaAnnualDividendEuro:
      aggAfter.expectedAnnualDividendEuro - aggBefore.expectedAnnualDividendEuro,
    etfTerBeforePct: aggBefore.weightedEtfTerPct,
    etfTerAfterPct: aggAfter.weightedEtfTerPct,
    deltaEtfTerPctPts:
      aggAfter.weightedEtfTerPct - aggBefore.weightedEtfTerPct,
    etfFeeEuroBefore,
    etfFeeEuroAfter,
  };
}
