import React, { useMemo } from 'react';
import {
  Check,
  Sparkles,
  RefreshCw,
  Info,
  PieChart,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';

export type FifoMixMode = 'single' | 'mix';
export type FifoMixOrder = 'proportional' | 'taxOptimal';

export interface PortfolioMixState {
  fifoMixEtfPct: number;
  fifoMixStockPct: number;
  fifoMixCryptoPct: number;
  fifoMixCryptoTaxFree: boolean;
  fifoMixOrder: FifoMixOrder;
  fifoMixIncludeCryptoInSale: boolean;
  fifoCryptoTaxRatePct: number;
}

interface AssetTranche {
  yearNum: number;
  cost: number;
  gain: number;
  value: number;
  gainRatio: number;
  bucketIdx: number;
}

interface MixSaleResult {
  gross: number;
  realizedGain: number;
  tax: number;
  net: number;
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(value) ? value : 0)
  );

const formatEuro = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (rounded < 0) return `\u2212${formatIntDE(Math.abs(rounded))}\u00a0€`;
  return `${formatIntDE(rounded)}\u00a0€`;
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string => {
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  return `${value < 0 ? '\u2212' : ''}${absFormatted}\u00a0%`;
};

export const normalizeMixPercentages = (
  etfRaw: number,
  stockRaw: number,
  cryptoRaw: number
): { etf: number; stock: number; crypto: number } => {
  const e = Math.max(0, Math.round(Number.isFinite(etfRaw) ? etfRaw : 60));
  const s = Math.max(0, Math.round(Number.isFinite(stockRaw) ? stockRaw : 30));
  const c = Math.max(0, Math.round(Number.isFinite(cryptoRaw) ? cryptoRaw : 10));
  const sum = e + s + c;
  if (sum <= 0) return { etf: 60, stock: 30, crypto: 10 };
  if (sum === 100) return { etf: e, stock: s, crypto: c };
  const ne = Math.round((e / sum) * 100);
  const ns = Math.min(Math.round((s / sum) * 100), 100 - ne);
  const nc = Math.max(0, 100 - ne - ns);
  return { etf: ne, stock: ns, crypto: nc };
};

const rebalanceMix = (
  key: 'etf' | 'stock' | 'crypto',
  newValue: number,
  cur: { etf: number; stock: number; crypto: number }
): { etf: number; stock: number; crypto: number } => {
  const clamped = clamp(Math.round(newValue), 0, 100);
  const rem = 100 - clamped;
  const others: readonly ('etf' | 'stock' | 'crypto')[] =
    key === 'etf'
      ? ['stock', 'crypto']
      : key === 'stock'
        ? ['etf', 'crypto']
        : ['etf', 'stock'];

  const otherSum = cur[others[0]] + cur[others[1]];
  const next = { ...cur, [key]: clamped };
  if (otherSum <= 0) {
    const first = Math.round(rem / 2);
    next[others[0]] = first;
    next[others[1]] = Math.max(0, rem - first);
  } else {
    const first = Math.round((cur[others[0]] / otherSum) * rem);
    next[others[0]] = clamp(first, 0, rem);
    next[others[1]] = Math.max(0, rem - next[others[0]]);
  }
  return next;
};

const simulateTrancheSale = (
  ordered: readonly AssetTranche[],
  grossToSell: number,
  effTaxRate: number
): MixSaleResult => {
  const maxGross = ordered.reduce((s, t) => s + t.value, 0);
  const gross = clamp(grossToSell, 0, Math.max(0, maxGross));
  let rem = gross;
  let realizedGain = 0;

  for (const t of ordered) {
    if (rem <= 1e-6) break;
    const take = Math.min(t.value, rem);
    if (take > 0) {
      realizedGain += take * t.gainRatio;
      rem -= take;
    }
  }

  const tax = Math.max(0, realizedGain * effTaxRate);
  return {
    gross,
    realizedGain,
    tax,
    net: Math.max(0, gross - tax),
  };
};

const buildSplitOrder = (tranches: readonly AssetTranche[]): AssetTranche[] => {
  const maxBucket = Math.max(0, ...tranches.map((t) => t.bucketIdx));
  const out: AssetTranche[] = [];
  for (let b = maxBucket; b >= 0; b -= 1) {
    for (const t of tranches) {
      if (t.bucketIdx === b) out.push(t);
    }
  }
  return out;
};

const solveGrossForNetOnSingle = (
  ordered: readonly AssetTranche[],
  targetNet: number,
  effTaxRate: number
): MixSaleResult => {
  const maxGross = ordered.reduce((s, t) => s + t.value, 0);
  if (targetNet <= 0 || maxGross <= 0) {
    return { gross: 0, realizedGain: 0, tax: 0, net: 0 };
  }
  const full = simulateTrancheSale(ordered, maxGross, effTaxRate);
  if (targetNet >= full.net - 0.01) return full;
  let lo = targetNet;
  let hi = maxGross;
  for (let i = 0; i < 64; i += 1) {
    const mid = (lo + hi) / 2;
    const res = simulateTrancheSale(ordered, mid, effTaxRate);
    if (res.net >= targetNet) hi = mid;
    else lo = mid;
  }
  return simulateTrancheSale(ordered, hi, effTaxRate);
};

export interface PortfolioMixFifoPanelProps {
  baseTranches: readonly {
    yearNum: number;
    cost: number;
    gain: number;
    value: number;
    gainRatio: number;
    bucketIdx: number;
  }[];
  totalDepotValue: number;
  years: number;
  withdrawalAmount: number;
  saleMode: 'gross' | 'net';
  splitYears: number;
  combinedBaseRate: number;
  kistPct: 0 | 8 | 9;
  applyAllowance: boolean;
  availableAllowance: number;
  fundamentEtfEuro: number;
  fundamentStockEuro: number;
  fundamentCryptoEuro: number;
  mixState: PortfolioMixState;
  onPatchMixState: (patch: Partial<PortfolioMixState>) => void;
}

type AssetKey = 'etf' | 'stock' | 'crypto';

interface MixRowResult {
  key: AssetKey;
  label: string;
  taxBadge: string;
  color: string;
  pct: number;
  endValue: number;
  effTaxRatePct: number;
  baseGross: number;
  baseTax: number;
  optGross: number;
  optTax: number;
  diffTax: number;
  excludedFromSale: boolean;
}

export const PortfolioMixFifoPanel: React.FC<PortfolioMixFifoPanelProps> = ({
  baseTranches,
  totalDepotValue,
  years,
  withdrawalAmount,
  saleMode,
  splitYears,
  combinedBaseRate,
  kistPct,
  applyAllowance,
  availableAllowance,
  fundamentEtfEuro,
  fundamentStockEuro,
  fundamentCryptoEuro,
  mixState,
  onPatchMixState,
}) => {
  const mix = useMemo(
    () =>
      normalizeMixPercentages(
        mixState.fifoMixEtfPct,
        mixState.fifoMixStockPct,
        mixState.fifoMixCryptoPct
      ),
    [mixState.fifoMixEtfPct, mixState.fifoMixStockPct, mixState.fifoMixCryptoPct]
  );

  const fundamentSum =
    Math.max(0, fundamentEtfEuro) +
    Math.max(0, fundamentStockEuro) +
    Math.max(0, fundamentCryptoEuro);

  const handleSliderChange = (key: AssetKey, val: number) => {
    const next = rebalanceMix(key, val, mix);
    onPatchMixState({
      fifoMixEtfPct: next.etf,
      fifoMixStockPct: next.stock,
      fifoMixCryptoPct: next.crypto,
    });
  };

  const handleApplyPreset = (etf: number, stock: number, crypto: number) => {
    const norm = normalizeMixPercentages(etf, stock, crypto);
    onPatchMixState({
      fifoMixEtfPct: norm.etf,
      fifoMixStockPct: norm.stock,
      fifoMixCryptoPct: norm.crypto,
    });
  };

  const handleApplyFundament = () => {
    if (fundamentSum <= 0) {
      handleApplyPreset(60, 30, 10);
      return;
    }
    const norm = normalizeMixPercentages(
      fundamentEtfEuro,
      fundamentStockEuro,
      fundamentCryptoEuro
    );
    onPatchMixState({
      fifoMixEtfPct: norm.etf,
      fifoMixStockPct: norm.stock,
      fifoMixCryptoPct: norm.crypto,
    });
  };

  const sim = useMemo(() => {
    const cryptoRatePct = clamp(
      Number.isFinite(mixState.fifoCryptoTaxRatePct)
        ? mixState.fifoCryptoTaxRatePct
        : 35,
      15,
      48
    );

    const effRates: Record<AssetKey, number> = {
      etf: combinedBaseRate * 0.7, // 30 % Teilfreistellung
      stock: combinedBaseRate, // 0 % TFS
      crypto: mixState.fifoMixCryptoTaxFree ? 0 : cryptoRatePct / 100,
    };

    const pctMap: Record<AssetKey, number> = {
      etf: mix.etf,
      stock: mix.stock,
      crypto: mix.crypto,
    };

    const tranchesByAsset: Record<AssetKey, AssetTranche[]> = {
      etf: baseTranches.map((t) => ({
        yearNum: t.yearNum,
        cost: t.cost * (mix.etf / 100),
        gain: t.gain * (mix.etf / 100),
        value: t.value * (mix.etf / 100),
        gainRatio: t.gainRatio,
        bucketIdx: t.bucketIdx,
      })),
      stock: baseTranches.map((t) => ({
        yearNum: t.yearNum,
        cost: t.cost * (mix.stock / 100),
        gain: t.gain * (mix.stock / 100),
        value: t.value * (mix.stock / 100),
        gainRatio: t.gainRatio,
        bucketIdx: t.bucketIdx,
      })),
      crypto: baseTranches.map((t) => ({
        yearNum: t.yearNum,
        cost: t.cost * (mix.crypto / 100),
        gain: t.gain * (mix.crypto / 100),
        value: t.value * (mix.crypto / 100),
        gainRatio: t.gainRatio,
        bucketIdx: t.bucketIdx,
      })),
    };

    const splitOrderByAsset: Record<AssetKey, AssetTranche[]> = {
      etf: buildSplitOrder(tranchesByAsset.etf),
      stock: buildSplitOrder(tranchesByAsset.stock),
      crypto: buildSplitOrder(tranchesByAsset.crypto),
    };

    const endValues: Record<AssetKey, number> = {
      etf: totalDepotValue * (mix.etf / 100),
      stock: totalDepotValue * (mix.stock / 100),
      crypto: totalDepotValue * (mix.crypto / 100),
    };

    const activeSaleKeys: AssetKey[] = mixState.fifoMixIncludeCryptoInSale
      ? ['etf', 'stock', 'crypto']
      : ['etf', 'stock'];

    const activePctSum = activeSaleKeys.reduce((s, k) => s + pctMap[k], 0);
    const maxSellableGross = activeSaleKeys.reduce((s, k) => s + endValues[k], 0);
    const requested = Math.max(0, withdrawalAmount);

    // Helper: anteilige Aufteilung (proportional nach Mix, ggf. ohne Krypto)
    const runProportional = (
      mode: 'gross' | 'net',
      useSplit: boolean,
      overrideAmount = requested
    ): Record<AssetKey, MixSaleResult> => {
      const zero: MixSaleResult = { gross: 0, realizedGain: 0, tax: 0, net: 0 };
      const out: Record<AssetKey, MixSaleResult> = {
        etf: { ...zero },
        stock: { ...zero },
        crypto: { ...zero },
      };
      if (activePctSum <= 0 || overrideAmount <= 0) return out;

      for (const k of activeSaleKeys) {
        if (pctMap[k] <= 0) continue;
        const share = pctMap[k] / activePctSum;
        const target = overrideAmount * share;
        const order = useSplit ? splitOrderByAsset[k] : tranchesByAsset[k];
        out[k] =
          mode === 'net'
            ? solveGrossForNetOnSingle(order, target, effRates[k])
            : simulateTrancheSale(order, target, effRates[k]);
      }
      return out;
    };

    // Helper: steuer-optimierte Reihenfolge (niedrigster eff. Steuersatz zuerst)
    const optimalPriority: AssetKey[] = [...activeSaleKeys].sort(
      (a, b) => effRates[a] - effRates[b]
    );

    const runTaxOptimal = (
      mode: 'gross' | 'net',
      overrideAmount = requested
    ): Record<AssetKey, MixSaleResult> => {
      const zero: MixSaleResult = { gross: 0, realizedGain: 0, tax: 0, net: 0 };
      const out: Record<AssetKey, MixSaleResult> = {
        etf: { ...zero },
        stock: { ...zero },
        crypto: { ...zero },
      };
      if (activePctSum <= 0 || overrideAmount <= 0) return out;

      let remaining =
        mode === 'net' ? overrideAmount : clamp(overrideAmount, 0, maxSellableGross);

      for (const k of optimalPriority) {
        if (remaining <= 0.01 || endValues[k] <= 0.01) continue;
        const order = splitOrderByAsset[k];
        if (mode === 'net') {
          const full = simulateTrancheSale(order, endValues[k], effRates[k]);
          if (remaining >= full.net - 0.01) {
            out[k] = full;
            remaining = Math.max(0, remaining - full.net);
          } else {
            out[k] = solveGrossForNetOnSingle(order, remaining, effRates[k]);
            remaining = 0;
          }
        } else {
          const take = Math.min(endValues[k], remaining);
          out[k] = simulateTrancheSale(order, take, effRates[k]);
          remaining = Math.max(0, remaining - take);
        }
      }
      return out;
    };

    // Optionale Anrechnung Sparer-Pauschbetrag auf ETF + Aktien (Krypto ist § 23 EStG, nicht § 20!)
    const applyPauschDiscount = (resMap: Record<AssetKey, MixSaleResult>) => {
      if (!applyAllowance || availableAllowance <= 0) {
        return { etf: resMap.etf.tax, stock: resMap.stock.tax, crypto: resMap.crypto.tax };
      }
      const etfTaxableBase = resMap.etf.realizedGain * 0.7;
      const stockTaxableBase = resMap.stock.realizedGain;
      const totalBase = etfTaxableBase + stockTaxableBase;
      if (totalBase <= 0) {
        return { etf: resMap.etf.tax, stock: resMap.stock.tax, crypto: resMap.crypto.tax };
      }
      const used = Math.min(totalBase, availableAllowance);
      const factor = (totalBase - used) / totalBase;
      return {
        etf: Math.max(0, resMap.etf.tax * factor),
        stock: Math.max(0, resMap.stock.tax * factor),
        crypto: resMap.crypto.tax,
      };
    };

    // Bisektions-Wrapper für Netto-Modus + aktivem Sparer-Pauschbetrag (sodass gross − tax ≈ withdrawalAmount)
    const solveMixForNetWithAllowance = (
      evalGross: (grossAmount: number) => Record<AssetKey, MixSaleResult>
    ): {
      res: Record<AssetKey, MixSaleResult>;
      taxes: { etf: number; stock: number; crypto: number };
    } => {
      if (requested <= 0 || maxSellableGross <= 0 || activePctSum <= 0) {
        const res = evalGross(0);
        return { res, taxes: applyPauschDiscount(res) };
      }
      const calcNet = (grossAmount: number) => {
        const res = evalGross(grossAmount);
        const taxes = applyPauschDiscount(res);
        const totalGross = res.etf.gross + res.stock.gross + res.crypto.gross;
        const totalTax = taxes.etf + taxes.stock + taxes.crypto;
        return { res, taxes, net: Math.max(0, totalGross - totalTax) };
      };
      const full = calcNet(maxSellableGross);
      if (requested >= full.net - 0.01) {
        return { res: full.res, taxes: full.taxes };
      }
      let lo = 0;
      let hi = maxSellableGross;
      for (let i = 0; i < 60; i += 1) {
        const mid = (lo + hi) / 2;
        if (calcNet(mid).net >= requested) hi = mid;
        else lo = mid;
      }
      const solved = calcNet(hi);
      return { res: solved.res, taxes: solved.taxes };
    };

    const useNetAllowanceSolver =
      saleMode === 'net' && applyAllowance && availableAllowance > 0;

    // Basis = Standard-FIFO (anteilig, 1 Depot)
    const baseSolved = useNetAllowanceSolver
      ? solveMixForNetWithAllowance((g) => runProportional('gross', false, g))
      : (() => {
          const res = runProportional(saleMode, false);
          return { res, taxes: applyPauschDiscount(res) };
        })();
    const baseRes = baseSolved.res;
    const baseTaxes = baseSolved.taxes;

    // Vergleich = gewähltes Strategie-Szenario (anteilig mit Split ODER steuer-optimiert)
    const optSolved = useNetAllowanceSolver
      ? solveMixForNetWithAllowance((g) =>
          mixState.fifoMixOrder === 'taxOptimal'
            ? runTaxOptimal('gross', g)
            : runProportional('gross', splitYears > 0, g)
        )
      : (() => {
          const res =
            mixState.fifoMixOrder === 'taxOptimal'
              ? runTaxOptimal(saleMode)
              : runProportional(saleMode, splitYears > 0);
          return { res, taxes: applyPauschDiscount(res) };
        })();
    const optRes = optSolved.res;
    const optTaxes = optSolved.taxes;

    const meta: readonly {
      key: AssetKey;
      label: string;
      taxBadge: string;
      color: string;
    }[] = [
      {
        key: 'etf',
        label: 'Aktien-ETF',
        taxBadge: '30\u00a0% Teilfr.',
        color: '#e0937a',
      },
      {
        key: 'stock',
        label: 'Einzelaktien',
        taxBadge: '0\u00a0% Teilfr.',
        color: '#e5dcd0',
      },
      {
        key: 'crypto',
        label: 'Krypto privat',
        taxBadge: mixState.fifoMixCryptoTaxFree
          ? '>\u00a01\u00a0J. · 0\u00a0%'
          : `<\u00a01\u00a0J. · ${cryptoRatePct}\u00a0%`,
        color: '#7ab093',
      },
    ];

    const rows: MixRowResult[] = meta.map((m) => {
      const baseTaxRounded = Math.round(baseTaxes[m.key]);
      const optTaxRounded = Math.round(optTaxes[m.key]);
      return {
        ...m,
        pct: pctMap[m.key],
        endValue: Math.round(endValues[m.key]),
        effTaxRatePct: effRates[m.key] * 100,
        baseGross: Math.round(baseRes[m.key].gross),
        baseTax: baseTaxRounded,
        optGross: Math.round(optRes[m.key].gross),
        optTax: optTaxRounded,
        diffTax: baseTaxRounded - optTaxRounded,
        excludedFromSale:
          m.key === 'crypto' && !mixState.fifoMixIncludeCryptoInSale,
      };
    });

    const totalBaseTax = rows.reduce((s, r) => s + r.baseTax, 0);
    const totalOptTax = rows.reduce((s, r) => s + r.optTax, 0);
    const totalBaseGross = rows.reduce((s, r) => s + r.baseGross, 0);
    const totalOptGross = rows.reduce((s, r) => s + r.optGross, 0);
    const totalEndValue = rows.reduce((s, r) => s + r.endValue, 0);
    const taxAdvantage = totalBaseTax - totalOptTax;

    const weightedEffRatePct =
      (mix.etf / 100) * effRates.etf * 100 +
      (mix.stock / 100) * effRates.stock * 100 +
      (mix.crypto / 100) * effRates.crypto * 100;

    return {
      rows,
      optimalPriority,
      cryptoRatePct,
      totalEndValue,
      totalBaseGross,
      totalOptGross,
      totalBaseTax,
      totalOptTax,
      taxAdvantage,
      weightedEffRatePct,
      effRatesPct: {
        etf: effRates.etf * 100,
        stock: effRates.stock * 100,
        crypto: effRates.crypto * 100,
      },
      cappedNote: requested > maxSellableGross + 0.5 && saleMode === 'gross',
    };
  }, [
    baseTranches,
    totalDepotValue,
    mix,
    withdrawalAmount,
    saleMode,
    splitYears,
    combinedBaseRate,
    applyAllowance,
    availableAllowance,
    mixState.fifoMixCryptoTaxFree,
    mixState.fifoMixIncludeCryptoInSale,
    mixState.fifoMixOrder,
    mixState.fifoCryptoTaxRatePct,
  ]);

  const priorityLabel = (k: AssetKey) => {
    if (k === 'crypto') {
      return mixState.fifoMixCryptoTaxFree
        ? `Krypto >\u00a01\u00a0J. (0\u00a0%)`
        : `Krypto <\u00a01\u00a0J. (${sim.cryptoRatePct}\u00a0%)`;
    }
    if (k === 'etf') {
      return `Jüngster ETF-Topf (${formatPercent(sim.effRatesPct.etf, 2, 2)})`;
    }
    return `Jüngste Aktien (${formatPercent(sim.effRatesPct.stock, 2, 2)})`;
  };

  const isPreset603010 = mix.etf === 60 && mix.stock === 30 && mix.crypto === 10;
  const isPreset80200 = mix.etf === 80 && mix.stock === 20 && mix.crypto === 0;

  return (
    <div className="space-y-5">
      {/* 1. Konfigurations-Box für den Depot-Mix */}
      <div className={`wb-card ${SURFACE_CONTROL} p-5 space-y-5`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-white/[0.09] pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <PieChart className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <h4 className="font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                Mein Depot-Mix ({mix.etf} / {mix.stock} / {mix.crypto})
              </h4>
              <InfoTooltip
                title="Realistischer Multi-Asset-Depot-Mix"
                text="Teilt deine Sparrate, deinen Endwert und deine Teilentnahme auf Aktien-ETFs (30 % Teilfr.), Einzelaktien (0 % Teilfr.) und privates Krypto (§ 23 EStG) auf – automatisch auf 100 % balanciert."
              />
            </div>
            <p className="text-xs text-[#efe7dd]/65">
              Synchron zu Sparrate, Anlagedauer ({years}&nbsp;J.), Rendite, Brutto/Netto, Split-Rhythmus &amp; Kirchensteuer ({kistPct}&nbsp;%).
            </p>
          </div>

          <div className="wb-no-print flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleApplyPreset(60, 30, 10)}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold tabular-nums transition cursor-pointer ${
                isPreset603010
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
              }`}
            >
              60 / 30 / 10
            </button>
            <button
              type="button"
              onClick={() => handleApplyPreset(80, 20, 0)}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold tabular-nums transition cursor-pointer ${
                isPreset80200
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
              }`}
            >
              80 / 20 / 0
            </button>
            <button
              type="button"
              onClick={handleApplyFundament}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>Aus Fundament</span>
            </button>
          </div>
        </div>

        {/* Gestapelter Mix-Balken */}
        <div className="space-y-2 tabular-nums">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/10">
            {mix.etf > 0 && (
              <div
                style={{ width: `${mix.etf}%` }}
                className="h-full bg-[#e0937a] transition-all duration-300"
                title={`Aktien-ETF: ${mix.etf} %`}
              />
            )}
            {mix.stock > 0 && (
              <div
                style={{ width: `${mix.stock}%` }}
                className="h-full bg-[#e5dcd0] transition-all duration-300"
                title={`Einzelaktien: ${mix.stock} %`}
              />
            )}
            {mix.crypto > 0 && (
              <div
                style={{ width: `${mix.crypto}%` }}
                className="h-full bg-[#7ab093] transition-all duration-300"
                title={`Krypto privat: ${mix.crypto} %`}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/65">
            <span>Summe automatisch balanciert: <strong className="text-[#efe7dd]">100&nbsp;%</strong></span>
            <span>
              Gewichteter eff. Steuersatz:{' '}
              <strong className="text-[#e0937a]">
                {formatPercent(sim.weightedEffRatePct, 2, 2)}
              </strong>
            </span>
          </div>
        </div>

        {/* 3 automatisch auf 100 % balancierte Prozent-Regler */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs tabular-nums">
          {([
            {
              key: 'etf' as const,
              label: 'Aktien-ETF · 30\u00a0% Teilfr.',
              val: mix.etf,
              color: '#e0937a',
              sub: `Endwert: ${formatEuro(totalDepotValue * (mix.etf / 100))}`,
            },
            {
              key: 'stock' as const,
              label: 'Einzelaktien · 0\u00a0% Teilfr.',
              val: mix.stock,
              color: '#e5dcd0',
              sub: `Endwert: ${formatEuro(totalDepotValue * (mix.stock / 100))}`,
            },
            {
              key: 'crypto' as const,
              label: 'Krypto privat · §\u00a023 EStG',
              val: mix.crypto,
              color: '#7ab093',
              sub: `Endwert: ${formatEuro(totalDepotValue * (mix.crypto / 100))}`,
            },
          ] as const).map((item) => (
            <div key={item.key} className={`${SURFACE_LEDGER} p-3.5 space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </span>
                <strong className="text-sm text-[#e0937a]">{item.val}&nbsp;%</strong>
              </div>
              <div className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#0b0b0b] px-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label={`${item.label} Anteil in Prozent`}
                  value={item.val}
                  onChange={(e) => handleSliderChange(item.key, Number(e.target.value))}
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, ${item.color} 0%, ${item.color} ${item.val}%, #222222 ${item.val}%, #222222 100%)`,
                  }}
                />
              </div>
              <p className="text-[11px] text-[#efe7dd]/60">{item.sub}</p>
            </div>
          ))}
        </div>

        {/* Krypto-Optionen + Entnahme-Strategie */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 border-t border-white/[0.09] pt-4 text-xs">
          {/* Krypto-Schalter */}
          <div className="space-y-2.5">
            <span className="block text-[11px] font-medium text-[#efe7dd]/75">
              Krypto-Einstellungen (§&nbsp;23 EStG)
            </span>
            <button
              type="button"
              onClick={() =>
                onPatchMixState({
                  fifoMixCryptoTaxFree: !mixState.fifoMixCryptoTaxFree,
                })
              }
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-white/10 bg-[#11100f] px-3 py-2 text-left hover:border-[#e0937a]/40 transition cursor-pointer"
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                  mixState.fifoMixCryptoTaxFree
                    ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                    : 'border-[#e0937a]/40 bg-[#181615]'
                }`}
              >
                {mixState.fifoMixCryptoTaxFree && (
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                )}
              </span>
              <span className="text-[#efe7dd]/85">
                Krypto &gt;&nbsp;1&nbsp;Jahr gehalten (<strong>0&nbsp;€ Steuer</strong>)
              </span>
            </button>

            {!mixState.fifoMixCryptoTaxFree && (
              <div className="rounded-xl border border-[#d8a47f]/25 bg-[#d8a47f]/[0.06] px-3 py-2.5 space-y-1.5 tabular-nums">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#efe7dd]/80">
                    Persönl. Einkommensteuersatz (&lt;&nbsp;1&nbsp;J.):
                  </span>
                  <strong className="text-[#d8a47f]">{sim.cryptoRatePct}&nbsp;%</strong>
                </div>
                <div className="flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#0b0b0b] px-3">
                  <input
                    type="range"
                    min={15}
                    max={48}
                    step={1}
                    aria-label="Persönlicher Einkommensteuersatz für kurzfristige Krypto-Gewinne"
                    value={sim.cryptoRatePct}
                    onChange={(e) =>
                      onPatchMixState({
                        fifoCryptoTaxRatePct: Number(e.target.value),
                      })
                    }
                    className="wb-slider"
                    style={{
                      background: `linear-gradient(to right, #d8a47f 0%, #d8a47f ${((sim.cryptoRatePct - 15) / 33) * 100}%, #222222 ${((sim.cryptoRatePct - 15) / 33) * 100}%, #222222 100%)`,
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onPatchMixState({
                  fifoMixIncludeCryptoInSale: !mixState.fifoMixIncludeCryptoInSale,
                })
              }
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-white/10 bg-[#11100f] px-3 py-2 text-left hover:border-[#e0937a]/40 transition cursor-pointer"
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                  mixState.fifoMixIncludeCryptoInSale
                    ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                    : 'border-[#e0937a]/40 bg-[#181615]'
                }`}
              >
                {mixState.fifoMixIncludeCryptoInSale && (
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                )}
              </span>
              <span className="text-[#efe7dd]/85">
                Krypto bei Entnahme mitverkaufen{' '}
                <span className="text-[#efe7dd]/50">
                  ({mixState.fifoMixIncludeCryptoInSale ? 'aktiv' : 'aus: nur ETF + Aktien'})
                </span>
              </span>
            </button>
          </div>

          {/* 2 Entnahme-Strategien */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#efe7dd]/75">
                Entnahme-Strategie für die Teilentnahme ({formatEuro(withdrawalAmount)}{' '}
                {saleMode === 'net' ? 'netto' : 'brutto'})
              </span>
              <InfoTooltip
                title="Zwei Entnahme-Strategien im Vergleich"
                text="Anteilig nach Mix entnimmt im Verhältnis deiner Gewichtung (z. B. 60/30/10). Steuer-optimiert verkauft zuerst die am geringsten besteuerte Anlageklasse (z. B. steuerfreies Krypto > 1 J., dann jüngsten ETF-Topf, zuletzt Aktien)."
              />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => onPatchMixState({ fifoMixOrder: 'proportional' })}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                  mixState.fifoMixOrder === 'proportional'
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                }`}
              >
                <span className="text-xs font-semibold">
                  1. Anteilig nach Mix ({mix.etf} / {mix.stock} / {mix.crypto})
                </span>
                <span className="text-[11px] text-[#efe7dd]/60">
                  Entnimmt proportional aus allen aktiven Klassen (FIFO vs. Splitting).
                </span>
              </button>

              <button
                type="button"
                onClick={() => onPatchMixState({ fifoMixOrder: 'taxOptimal' })}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                  mixState.fifoMixOrder === 'taxOptimal'
                    ? 'border-[#7ab093] bg-[#7ab093]/[0.16] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#7ab093]/50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#7ab093]" />
                  <span>2. Steuer-optimierte Reihenfolge</span>
                </span>
                <span className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                  {sim.optimalPriority.map((k, i) => `${i + 1}. ${priorityLabel(k)}`).join(' → ')}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Ergebnis-Bühne (SURFACE_STAGE) */}
      <div className={`wb-card ${SURFACE_STAGE} p-5 sm:p-6 space-y-5 tabular-nums`}>
        {sim.cappedNote && (
          <div className={`rounded-xl border px-4 py-2.5 text-xs ${STATUS_HINT.box}`}>
            Hinweis: Die gewählte Teilentnahme übersteigt den verkaufbaren Bestand der aktiven Assetklassen ({formatEuro(sim.totalOptGross)}).
          </div>
        )}

        {/* 3 Gesamt-KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className={`${SURFACE_DATA} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Steuer · Standard-FIFO (anteilig)
                </p>
                <InfoTooltip
                  title="Vergleichs-Basis: Standard-FIFO"
                  text="Anteiliger Verkauf im Mix aus je einem Depot ohne Splitting (älteste Tranchen zuerst)."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd]">
                {formatEuro(sim.totalBaseTax)}
              </p>
            </div>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/65">
              Brutto entnommen: <strong className="text-[#efe7dd]">{formatEuro(sim.totalBaseGross)}</strong> · Netto:{' '}
              <strong className="text-[#efe7dd]">{formatEuro(Math.max(0, sim.totalBaseGross - sim.totalBaseTax))}</strong>
            </p>
          </div>

          <div className={`${SURFACE_DATA} border-[#e0937a]/40 p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a]">
                  {mixState.fifoMixOrder === 'taxOptimal'
                    ? 'Steuer · Steuer-optimiert'
                    : 'Steuer · Mit Splitting'}
                </p>
                <InfoTooltip
                  title="Gewählte Vergleichs-Strategie"
                  text="Zeigt die gesamte Steuerlast im Mix bei Nutzung deines gewählten Splitting-Rhythmus bzw. der steuer-optimierten Verkaufsreihenfolge."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd]">
                {formatEuro(sim.totalOptTax)}
              </p>
            </div>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/65">
              Brutto entnommen: <strong className="text-[#efe7dd]">{formatEuro(sim.totalOptGross)}</strong> · Netto:{' '}
              <strong className="text-[#efe7dd]">{formatEuro(Math.max(0, sim.totalOptGross - sim.totalOptTax))}</strong>
            </p>
          </div>

          <div className={`${SURFACE_DATA} ${STATUS_POSITIVE.border} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className={`text-[10.5px] font-semibold uppercase tracking-wider ${STATUS_POSITIVE.text}`}>
                  Steuer-Vorteil heute
                </p>
                <InfoTooltip
                  title="Sofort weniger Steuerabfluss"
                  text="Differenz zwischen Standard-FIFO (anteilig) und deiner gewählten Strategie. Bei ETF/Aktien handelt es sich um Steuerstundung; bei Krypto > 1 J. um echte Steuerfreiheit."
                />
              </div>
              <p
                className={`mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold ${
                  sim.taxAdvantage >= 0 ? STATUS_POSITIVE.text : STATUS_HINT.text
                }`}
              >
                {sim.taxAdvantage > 0
                  ? `+${formatEuro(sim.taxAdvantage)}`
                  : formatEuro(sim.taxAdvantage)}
              </p>
            </div>
            <p className="border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/65">
              Gewichteter eff. Steuersatz:{' '}
              <strong className="text-[#efe7dd]">
                {formatPercent(sim.weightedEffRatePct, 2, 2)}
              </strong>
            </p>
          </div>
        </div>

        {/* Ergebnistabelle pro Assetklasse — Mobil (< md) als Kartenliste */}
        <div className="md:hidden rounded-xl border border-white/[0.08] bg-[#121110] divide-y divide-white/[0.06] text-xs tabular-nums">
          {sim.rows.map((row) => (
            <div
              key={row.key}
              className={`px-3.5 py-2.5 space-y-1 ${
                row.excludedFromSale ? 'opacity-55' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span>
                    {row.label} ({row.pct}&nbsp;%)
                  </span>
                </span>
                <span
                  className={`font-bold whitespace-nowrap ${
                    row.diffTax > 0
                      ? STATUS_POSITIVE.text
                      : row.diffTax < 0
                        ? STATUS_HINT.text
                        : 'text-[#efe7dd]/50'
                  }`}
                >
                  {row.diffTax > 0
                    ? `+${formatEuro(row.diffTax)}`
                    : formatEuro(row.diffTax)}
                </span>
              </div>
              <p className="text-[11px] text-[#efe7dd]/55 leading-snug">
                {row.taxBadge} · Endwert {formatEuro(row.endValue)}
                {row.excludedFromSale ? ' · im Bestand gehalten' : ''}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/70">
                <span>FIFO: {formatEuro(row.baseTax)}</span>
                <span className="text-[#7ab093] font-semibold">
                  {mixState.fifoMixOrder === 'taxOptimal' ? 'Optimiert' : 'Mit Split'}:{' '}
                  {formatEuro(row.optTax)}
                </span>
              </div>
            </div>
          ))}
          <div className="px-3.5 py-2.5 bg-[#161413] flex items-baseline justify-between gap-2 font-semibold text-[#efe7dd]">
            <span>Gesamt (100&nbsp;%)</span>
            <span className="text-[#e0937a] whitespace-nowrap">
              {sim.taxAdvantage > 0
                ? `+${formatEuro(sim.taxAdvantage)}`
                : formatEuro(sim.taxAdvantage)}
            </span>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121110]">
          <table className="w-full lg:table-fixed border-collapse text-[11.5px] sm:text-xs tabular-nums">
            <thead>
              <tr className="border-b border-white/[0.08] text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                <th className="py-2.5 pl-3 pr-2 font-semibold lg:w-[21%]">
                  Assetklasse
                </th>
                <th className="py-2.5 px-2 text-right font-semibold lg:w-[9%]">
                  Anteil
                </th>
                <th className="py-2.5 px-2 text-right font-semibold lg:w-[15%]">
                  Endwert ({years}&nbsp;J.)
                </th>
                <th className="py-2.5 px-2 text-right font-semibold lg:w-[15%]">
                  {mixState.fifoMixOrder === 'taxOptimal'
                    ? 'Entnommen (opt.)'
                    : 'Entnommen'}
                </th>
                <th className="py-2.5 px-2 text-right font-semibold lg:w-[14%]">
                  1-Depot-FIFO
                </th>
                <th className="py-2.5 px-2 text-right font-semibold text-[#7ab093] lg:w-[14%]">
                  {mixState.fifoMixOrder === 'taxOptimal' ? 'Optimiert' : 'Mit Split'}
                </th>
                <th className="py-2.5 pl-2 pr-3 text-right font-semibold lg:w-[12%]">
                  Vorteil
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {sim.rows.map((row) => (
                <tr key={row.key} className={row.excludedFromSale ? 'opacity-55' : ''}>
                  <td className="py-2.5 pl-3 pr-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      <span>{row.label}</span>
                    </div>
                    <span className="block pl-4 text-[10px] text-[#efe7dd]/55">
                      {row.taxBadge}
                      {row.key === 'stock'
                        ? ' · Split über Zweit-Depot (Teildepotübertrag)'
                        : ''}
                      {row.excludedFromSale ? ' · im Bestand gehalten' : ''}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]">
                    {row.pct}&nbsp;%
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]">
                    {formatEuro(row.endValue)}
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]/80">
                    {formatEuro(row.optGross)}
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]/70">
                    {formatEuro(row.baseTax)}
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap font-semibold text-[#7ab093]">
                    {formatEuro(row.optTax)}
                  </td>
                  <td
                    className={`py-2.5 pl-2 pr-3 text-right whitespace-nowrap font-semibold ${
                      row.diffTax > 0
                        ? STATUS_POSITIVE.text
                        : row.diffTax < 0
                          ? STATUS_HINT.text
                          : 'text-[#efe7dd]/50'
                    }`}
                  >
                    {row.diffTax > 0 ? `+${formatEuro(row.diffTax)}` : formatEuro(row.diffTax)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/[0.10] bg-[#161413] font-semibold text-[#efe7dd]">
                <td className="py-2.5 pl-3 pr-2">Gesamt</td>
                <td className="py-2.5 px-2 text-right">100&nbsp;%</td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">
                  {formatEuro(sim.totalEndValue)}
                </td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">
                  {formatEuro(sim.totalOptGross)}
                </td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">
                  {formatEuro(sim.totalBaseTax)}
                </td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#7ab093]">
                  {formatEuro(sim.totalOptTax)}
                </td>
                <td className="py-2.5 pl-2 pr-3 text-right whitespace-nowrap text-[#e0937a]">
                  {sim.taxAdvantage > 0
                    ? `+${formatEuro(sim.taxAdvantage)}`
                    : formatEuro(sim.taxAdvantage)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-[#efe7dd]/55">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
          <span>
            Unverbindliche Modellrechnung (Stand 12/2026) mit identischer Jahresrendite über alle Klassen zur direkten Vergleichbarkeit — Krypto &gt;&nbsp;1&nbsp;Jahr ist im Privatvermögen steuerfrei (§&nbsp;23 EStG); bei ETF &amp; Aktien wirkt FIFO-Splitting als Steuerstundung. Bei aktivem Krypto &gt;&nbsp;1&nbsp;J. wird angenommen, dass die verkauften Tranchen mind. 1&nbsp;Jahr gehalten wurden (Sparplan-Raten der letzten 12&nbsp;Monate wären noch steuerpflichtig).
          </span>
        </p>
      </div>
    </div>
  );
};

export default PortfolioMixFifoPanel;
