import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Trash2,
  RefreshCw,
  ArrowLeftRight,
  AlertTriangle,
  Check,
  ChevronDown,
  Info,
  Sparkles,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { SyncBadge } from './SyncBadge';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';

export type FifoViewMode = 'sparplan' | 'lots';
export type FifoLotAssetType = 'stock' | 'etf' | 'crypto';
export type LotKiStPct = 0 | 8 | 9;

export interface FifoLotItem {
  id: string;
  purchaseDate: string; // YYYY-MM-DD
  label: string;
  quantity: number;
  buyPrice: number;
}

export const MAX_FIFO_LOTS = 10;

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const toLocalISODate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getOffsetISODate = (daysOffset: number): string => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysOffset);
  return toLocalISODate(d);
};

export const DEFAULT_STOCK_LOTS: readonly FifoLotItem[] = [
  {
    id: 'lot-s1',
    purchaseDate: '2020-04-15',
    label: 'Erst-Depot · Kauf 2020',
    quantity: 10,
    buyPrice: 100,
  },
  {
    id: 'lot-s2',
    purchaseDate: '2022-09-10',
    label: 'Erst-Depot · Nachkauf 2022',
    quantity: 15,
    buyPrice: 150,
  },
  {
    id: 'lot-s3',
    purchaseDate: '2025-03-12',
    label: 'Erst-Depot · Nachkauf 2025',
    quantity: 20,
    buyPrice: 220,
  },
];

export const DEFAULT_ETF_LOTS: readonly FifoLotItem[] = [
  {
    id: 'lot-e1',
    purchaseDate: '2019-06-15',
    label: 'Erst-Depot · ETF Tranche 1',
    quantity: 40,
    buyPrice: 55,
  },
  {
    id: 'lot-e2',
    purchaseDate: '2022-06-15',
    label: 'Erst-Depot · ETF Tranche 2',
    quantity: 50,
    buyPrice: 75,
  },
  {
    id: 'lot-e3',
    purchaseDate: '2025-06-15',
    label: 'Erst-Depot · ETF Tranche 3',
    quantity: 60,
    buyPrice: 98,
  },
];

export const getDefaultCryptoLots = (): FifoLotItem[] => [
  {
    id: 'lot-c1',
    purchaseDate: getOffsetISODate(-900),
    label: 'Hardware-Wallet · Langfrist 1',
    quantity: 4,
    buyPrice: 1400,
  },
  {
    id: 'lot-c2',
    purchaseDate: getOffsetISODate(-450),
    label: 'Hardware-Wallet · Langfrist 2',
    quantity: 3,
    buyPrice: 2100,
  },
  {
    id: 'lot-c3',
    purchaseDate: getOffsetISODate(-140),
    label: 'Börsen-Wallet · Nachkauf (< 1 J.)',
    quantity: 3,
    buyPrice: 2500,
  },
];

export const LOT_PRESET_DEFAULTS: Record<
  FifoLotAssetType,
  {
    getLots: () => FifoLotItem[];
    currentPrice: number;
    sellQty: number;
    transferOldestQty: number;
  }
> = {
  stock: {
    getLots: () => DEFAULT_STOCK_LOTS.map((it) => ({ ...it })),
    currentPrice: 260,
    sellQty: 22,
    transferOldestQty: 0,
  },
  etf: {
    getLots: () => DEFAULT_ETF_LOTS.map((it) => ({ ...it })),
    currentPrice: 115,
    sellQty: 70,
    transferOldestQty: 0,
  },
  crypto: {
    getLots: () => getDefaultCryptoLots(),
    currentPrice: 3100,
    sellQty: 9,
    transferOldestQty: 0,
  },
};

export const sanitizeFifoLots = (raw: unknown): FifoLotItem[] => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_STOCK_LOTS.map((it) => ({ ...it }));
  }
  const cleaned = raw
    .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
    .slice(0, MAX_FIFO_LOTS)
    .map((it, idx) => {
      const id =
        typeof it.id === 'string' && it.id.trim().length > 0
          ? it.id.trim()
          : `lot-m-${idx + 1}`;
      const purchaseDate =
        typeof it.purchaseDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(it.purchaseDate)
          ? it.purchaseDate
          : '2024-01-15';
      const label =
        typeof it.label === 'string' ? it.label.slice(0, 64) : `Tranche ${idx + 1}`;
      const quantity =
        typeof it.quantity === 'number' && Number.isFinite(it.quantity)
          ? clamp(Math.round(it.quantity * 10_000) / 10_000, 0, 10_000_000)
          : 10;
      const buyPrice =
        typeof it.buyPrice === 'number' && Number.isFinite(it.buyPrice)
          ? clamp(Math.round(it.buyPrice * 100) / 100, 0, 10_000_000)
          : 100;
      return { id, purchaseDate, label, quantity, buyPrice };
    });

  return cleaned.length > 0 ? cleaned : DEFAULT_STOCK_LOTS.map((it) => ({ ...it }));
};

/** Prüft, ob die aktuelle Liste noch einem unveränderten eingebauten Beispiel-Preset entspricht. */
const isBuiltInPresetLots = (lots: readonly FifoLotItem[]): boolean => {
  const matchesStatic = (preset: readonly FifoLotItem[]) =>
    lots.length === preset.length &&
    lots.every(
      (l, i) =>
        l.id === preset[i].id &&
        l.purchaseDate === preset[i].purchaseDate &&
        Math.abs(l.quantity - preset[i].quantity) < 1e-6 &&
        Math.abs(l.buyPrice - preset[i].buyPrice) < 1e-4 &&
        l.label === preset[i].label
    );
  if (matchesStatic(DEFAULT_STOCK_LOTS) || matchesStatic(DEFAULT_ETF_LOTS)) {
    return true;
  }
  const cryptoDef = getDefaultCryptoLots();
  return (
    lots.length === cryptoDef.length &&
    lots.every(
      (l, i) =>
        l.id === cryptoDef[i].id &&
        Math.abs(l.quantity - cryptoDef[i].quantity) < 1e-6 &&
        Math.abs(l.buyPrice - cryptoDef[i].buyPrice) < 1e-4 &&
        l.label === cryptoDef[i].label
    )
  );
};

const calcCombinedAbgeltungRateLocal = (kistPct: number): number => {
  const k = clamp(kistPct, 0, 9) / 100;
  const kapEst = 0.25 / (1 + 0.25 * k);
  return kapEst * (1 + 0.055 + k);
};

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(value) ? value : 0)
  );

const formatEuroRounded = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (rounded < 0) {
    return `\u2212${formatIntDE(Math.abs(rounded))}\u00a0€`;
  }
  return `${formatIntDE(rounded)}\u00a0€`;
};

const formatEuroSigned = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (rounded < 0) {
    return `\u2212${formatIntDE(Math.abs(rounded))}\u00a0€`;
  }
  if (rounded > 0) {
    return `+${formatIntDE(rounded)}\u00a0€`;
  }
  return `0\u00a0€`;
};

const formatEuroUnitPrice = (value: number): string => {
  const clean = Number.isFinite(value) ? value : 0;
  const hasCents = Math.abs(clean - Math.round(clean)) >= 0.005;
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(clean));
  return `${clean < 0 ? '\u2212' : ''}${absFormatted}\u00a0€`;
};

const formatSignedUnitGain = (value: number): string => {
  const clean = Number.isFinite(value) ? value : 0;
  const roundedCents = Math.round(clean * 100) / 100;
  const hasCents = Math.abs(roundedCents - Math.round(roundedCents)) >= 0.005;
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(roundedCents));
  if (roundedCents < 0) return `\u2212${absFormatted}\u00a0€`;
  if (roundedCents > 0) return `+${absFormatted}\u00a0€`;
  return `0\u00a0€`;
};

const formatQty = (value: number): string => {
  const clean = Number.isFinite(value) ? Math.max(0, value) : 0;
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(clean);
};

const formatPercent = (value: number, maxDec = 2, minDec = 0): string => {
  const absFormatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  return `${value < 0 ? '\u2212' : ''}${absFormatted}\u00a0%`;
};

const formatDateDE = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

const formatAxisEuro = (value: number): string => {
  if (value <= 0) return '0\u00a0€';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)}\u00a0Mio.\u00a0€`;
  }
  if (value >= 1000) {
    const k = value / 1000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: k % 1 === 0 ? 0 : 1,
    }).format(k)}k\u00a0€`;
  }
  return `${Math.round(value)}\u00a0€`;
};

const getNiceYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  if (rawMax <= 0) return { max: 1000, ticks: [0, 500, 1000] };
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;

  const step = niceNorm * mag;
  const count = Math.max(2, Math.ceil(rawMax / step));
  const niceMax = step * count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i += 1) ticks.push(step * i);
  return { max: niceMax, ticks };
};

/** Prüft die 1-jährige Spekulationsfrist nach § 23 Abs. 1 Satz 1 Nr. 2 EStG. */
const evaluateCryptoHolding = (
  purchaseDateISO: string
): { isTaxFree: boolean; remainingDays: number; heldDays: number } => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(purchaseDateISO);
  if (!m) {
    return { isTaxFree: true, remainingDays: 0, heldDays: 400 };
  }
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const buyDate = new Date(y, mo, d);
  // 1-Jahres-Frist endet mit Ablauf des entsprechenden Kalendertags im Folgejahr (Schaltjahr-sicher); ab dem Folgetag steuerfrei
  const maxDay = new Date(y + 1, mo + 1, 0).getDate();
  const oneYearEnd = new Date(y + 1, mo, Math.min(d, maxDay));
  const taxFreeFrom = new Date(
    oneYearEnd.getFullYear(),
    oneYearEnd.getMonth(),
    oneYearEnd.getDate() + 1
  );
  const msPerDay = 86_400_000;
  const heldDays = Math.max(
    0,
    Math.round((todayStart.getTime() - buyDate.getTime()) / msPerDay)
  );
  if (todayStart.getTime() >= taxFreeFrom.getTime()) {
    return { isTaxFree: true, remainingDays: 0, heldDays };
  }
  const remainingDays = Math.max(
    1,
    Math.ceil((taxFreeFrom.getTime() - todayStart.getTime()) / msPerDay)
  );
  return { isTaxFree: false, remainingDays, heldDays };
};

interface FormattedDecimalInputProps {
  id?: string;
  ariaLabel: string;
  value: number;
  min?: number;
  max?: number;
  maxDecimals?: number;
  unit: string;
  accent?: boolean;
  onChange: (next: number) => void;
}

const formatNumberWithGroupingDE = (value: number, maxDecimals: number): string => {
  const clean = Number.isFinite(value) ? Math.max(0, value) : 0;
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(clean);
};

const FormattedDecimalInput: React.FC<FormattedDecimalInputProps> = ({
  id,
  ariaLabel,
  value,
  min = 0,
  max = 10_000_000,
  maxDecimals = 2,
  unit,
  accent = false,
  onChange,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = isFocused ? draft : formatNumberWithGroupingDE(value, maxDecimals);

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode={maxDecimals > 0 ? 'decimal' : 'numeric'}
        aria-label={ariaLabel}
        value={displayValue}
        onFocus={() => {
          setIsFocused(true);
          setDraft(formatNumberWithGroupingDE(value, maxDecimals));
        }}
        onChange={(e) => {
          let raw = e.target.value;
          const prevDots = (draft.match(/\./g) ?? []).length;
          const nextDots = (raw.match(/\./g) ?? []).length;
          // Wenn der Nutzer neu einen Punkt als Dezimaltrenner tippt (und noch kein Komma existiert)
          if (maxDecimals > 0 && nextDots > prevDots && !raw.includes(',')) {
            const lastDotIdx = raw.lastIndexOf('.');
            if (lastDotIdx >= 0) {
              raw = `${raw.slice(0, lastDotIdx)},${raw.slice(lastDotIdx + 1)}`;
            }
          }
          // Tausenderpunkte entfernen
          const withoutGrouping = raw.replace(/\./g, '');
          const cleaned = withoutGrouping.replace(
            maxDecimals > 0 ? /[^\d,]/g : /\D/g,
            ''
          );

          if (cleaned === '' || cleaned === ',') {
            setDraft(cleaned === ',' && maxDecimals > 0 ? '0,' : '');
            onChange(0);
            return;
          }

          const commaIdx = cleaned.indexOf(',');
          const hasComma = maxDecimals > 0 && commaIdx >= 0;
          const intDigits = (hasComma ? cleaned.slice(0, commaIdx) : cleaned).replace(
            /\D/g,
            ''
          );
          const fracDigits = hasComma
            ? cleaned
                .slice(commaIdx + 1)
                .replace(/\D/g, '')
                .slice(0, maxDecimals)
            : '';

          const numericString = hasComma
            ? `${intDigits || '0'}.${fracDigits}`
            : intDigits || '0';
          const parsedRaw = Number(numericString);
          const clamped = clamp(Number.isFinite(parsedRaw) ? parsedRaw : 0, 0, max);

          if (clamped < parsedRaw) {
            setDraft(formatNumberWithGroupingDE(clamped, maxDecimals));
          } else {
            const intNum = Number(intDigits || '0');
            const formattedInt = formatIntDE(intNum);
            setDraft(hasComma ? `${formattedInt},${fracDigits}` : formattedInt);
          }
          onChange(clamped);
        }}
        onBlur={() => {
          setIsFocused(false);
          const factor = Math.pow(10, maxDecimals);
          const clamped = clamp(Math.round(value * factor) / factor, min, max);
          if (clamped !== value) onChange(clamped);
        }}
        className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 ${
          unit.length > 2 ? 'pr-11' : 'pr-8'
        } text-sm tabular-nums outline-none transition focus:border-[#e0937a] ${
          accent ? 'font-semibold text-[#e0937a]' : 'text-[#efe7dd]'
        }`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#efe7dd]/45"
      >
        {unit}
      </span>
    </div>
  );
};

const ASSET_OPTIONS: readonly {
  val: FifoLotAssetType;
  label: string;
  shortLabel: string;
  sub: string;
  mobileRule: string;
}[] = [
  {
    val: 'stock',
    label: 'Einzelaktie (0\u00a0% Teilfr.)',
    shortLabel: 'Aktie',
    sub: 'Abgeltungsteuer ohne Teilfr.',
    mobileRule: '0\u00a0% Teilfreistellung · Abgeltungssteuer',
  },
  {
    val: 'etf',
    label: 'Aktien-ETF (30\u00a0% Teilfr.)',
    shortLabel: 'Aktien-ETF',
    sub: '30\u00a0% steuerfrei (§\u00a020 InvStG)',
    mobileRule: '30\u00a0% steuerfrei (§\u00a020 InvStG)',
  },
  {
    val: 'crypto',
    label: 'Krypto privat (§\u00a023 EStG)',
    shortLabel: 'Krypto',
    sub: '>\u00a01\u00a0J. steuerfrei · unter 1.000\u00a0€ frei, ab genau 1.000\u00a0€ voll steuerpflichtig',
    mobileRule: '>\u00a01\u00a0J. steuerfrei · Freigrenze 1.000\u00a0€ (§\u00a023 EStG)',
  },
];

const KIST_OPTIONS: readonly { val: LotKiStPct; label: string }[] = [
  { val: 0, label: '0\u00a0%' },
  { val: 8, label: '8\u00a0% (BY/BW)' },
  { val: 9, label: '9\u00a0%' },
];

interface EnrichedLot extends FifoLotItem {
  origIdx: number;
  fifoRank: number;
  unitGain: number;
  valueToday: number;
  costTotal: number;
  totalUnrealizedGain: number;
  cryptoHolding: { isTaxFree: boolean; remainingDays: number; heldDays: number };
}

interface LotAllocationRow {
  lot: EnrichedLot;
  transferredQty: number;
  soldQty: number;
  keptQty: number;
  transferredValue: number;
  soldProceeds: number;
  keptValue: number;
  realizedGain: number;
  taxShareRounded: number;
}

interface ScenarioSummary {
  rows: LotAllocationRow[];
  soldQtyTotal: number;
  transferredQtyTotal: number;
  keptQtyTotal: number;
  grossProceedsRounded: number;
  realizedGainTotal: number;
  realizedGainRounded: number;
  taxRounded: number;
  netProceedsRounded: number;
  // Krypto-spezifisch
  cryptoTaxFreeSoldQty: number;
  cryptoTaxFreeGain: number;
  cryptoTaxFreeGainRounded: number;
  cryptoShortTermSoldQty: number;
  cryptoShortTermGain: number;
  cryptoShortTermGainRounded: number;
  cryptoExceedsFreigrenze: boolean;
  // Verbleibende stille Gewinne (Erst-Depot + Zweit-Depot)
  remainingUnrealizedGainRounded: number;
}

const runLotScenario = (
  sortedLots: readonly EnrichedLot[],
  currentPrice: number,
  sellQtyTarget: number,
  transferOldestQtyTarget: number,
  assetType: FifoLotAssetType,
  combinedAbgeltungRate: number,
  cryptoPersonalRatePct: number
): ScenarioSummary => {
  const totalQty = sortedLots.reduce((s, l) => s + l.quantity, 0);
  const effectiveSellQty = clamp(sellQtyTarget, 0, totalQty);
  const maxTransferForFullSale = Math.max(0, totalQty - effectiveSellQty);
  const effectiveTransferQty = clamp(transferOldestQtyTarget, 0, maxTransferForFullSale);

  let remTransfer = effectiveTransferQty;
  let remSell = effectiveSellQty;

  const prelimRows: Omit<LotAllocationRow, 'taxShareRounded'>[] = [];

  for (const lot of sortedLots) {
    const qty = Math.max(0, lot.quantity);
    const transferredQty = Math.min(qty, Math.max(0, remTransfer));
    remTransfer -= transferredQty;

    const availInFirstDepot = Math.max(0, qty - transferredQty);
    const soldQty = Math.min(availInFirstDepot, Math.max(0, remSell));
    remSell -= soldQty;

    const keptQty = Math.max(0, availInFirstDepot - soldQty);

    const transferredValue = transferredQty * currentPrice;
    const soldProceeds = soldQty * currentPrice;
    const keptValue = keptQty * currentPrice;
    const realizedGain = soldQty * (currentPrice - lot.buyPrice);

    prelimRows.push({
      lot,
      transferredQty,
      soldQty,
      keptQty,
      transferredValue,
      soldProceeds,
      keptValue,
      realizedGain,
    });
  }

  const soldQtyTotal = prelimRows.reduce((s, r) => s + r.soldQty, 0);
  const transferredQtyTotal = prelimRows.reduce((s, r) => s + r.transferredQty, 0);
  const keptQtyTotal = prelimRows.reduce((s, r) => s + r.keptQty, 0);

  const grossProceedsRounded = Math.round(soldQtyTotal * currentPrice);
  const realizedGainTotal = prelimRows.reduce((s, r) => s + r.realizedGain, 0);
  const realizedGainRounded = Math.round(realizedGainTotal);

  const remainingUnrealizedGainRounded = Math.round(
    prelimRows.reduce(
      (s, r) =>
        s + (r.transferredQty + r.keptQty) * (currentPrice - r.lot.buyPrice),
      0
    )
  );

  let taxRounded = 0;
  let cryptoTaxFreeSoldQty = 0;
  let cryptoTaxFreeGain = 0;
  let cryptoShortTermSoldQty = 0;
  let cryptoShortTermGain = 0;
  let cryptoExceedsFreigrenze = false;

  const positiveTaxWeights: number[] = prelimRows.map(() => 0);

  if (assetType === 'crypto') {
    prelimRows.forEach((r, idx) => {
      if (r.soldQty <= 0) return;
      if (r.lot.cryptoHolding.isTaxFree) {
        cryptoTaxFreeSoldQty += r.soldQty;
        cryptoTaxFreeGain += r.realizedGain;
      } else {
        cryptoShortTermSoldQty += r.soldQty;
        cryptoShortTermGain += r.realizedGain;
        if (r.realizedGain > 0) {
          positiveTaxWeights[idx] = r.realizedGain;
        }
      }
    });
    // § 23 Abs. 3 Satz 5 EStG (Stand 2026): 1.000 € Freigrenze (ab 1.000,00 € komplett steuerpflichtig)
    cryptoExceedsFreigrenze = cryptoShortTermGain >= 1000;
    const rate = clamp(cryptoPersonalRatePct, 0, 50) / 100;
    taxRounded = cryptoExceedsFreigrenze
      ? Math.round(Math.max(0, cryptoShortTermGain) * rate)
      : 0;
  } else {
    const tfsFactor = assetType === 'etf' ? 0.7 : 1.0;
    const effRate = combinedAbgeltungRate * tfsFactor;
    taxRounded =
      realizedGainTotal > 0 ? Math.round(realizedGainTotal * effRate) : 0;
    prelimRows.forEach((r, idx) => {
      if (r.soldQty > 0 && r.realizedGain > 0) {
        positiveTaxWeights[idx] = r.realizedGain;
      }
    });
  }

  // Konsistente Verteilung der gerundeten Gesamtsteuer auf die einzelnen Tranchen ohne 1-€-Abweichung
  const totalPositiveWeight = positiveTaxWeights.reduce((s, w) => s + w, 0);
  const perRowTax: number[] = prelimRows.map(() => 0);
  if (taxRounded > 0 && totalPositiveWeight > 0) {
    let allocated = 0;
    let maxWeightIdx = 0;
    positiveTaxWeights.forEach((w, idx) => {
      if (w > positiveTaxWeights[maxWeightIdx]) maxWeightIdx = idx;
      if (w > 0) {
        const share = Math.round((w / totalPositiveWeight) * taxRounded);
        perRowTax[idx] = share;
        allocated += share;
      }
    });
    const diff = taxRounded - allocated;
    if (diff !== 0) {
      perRowTax[maxWeightIdx] = Math.max(0, perRowTax[maxWeightIdx] + diff);
    }
  }

  const rows: LotAllocationRow[] = prelimRows.map((r, idx) => ({
    ...r,
    taxShareRounded: perRowTax[idx],
  }));

  const netProceedsRounded = Math.max(0, grossProceedsRounded - taxRounded);

  return {
    rows,
    soldQtyTotal,
    transferredQtyTotal,
    keptQtyTotal,
    grossProceedsRounded,
    realizedGainTotal,
    realizedGainRounded,
    taxRounded,
    netProceedsRounded,
    cryptoTaxFreeSoldQty,
    cryptoTaxFreeGain,
    cryptoTaxFreeGainRounded: Math.round(cryptoTaxFreeGain),
    cryptoShortTermSoldQty,
    cryptoShortTermGain,
    cryptoShortTermGainRounded: Math.round(cryptoShortTermGain),
    cryptoExceedsFreigrenze,
    remainingUnrealizedGainRounded,
  };
};

export interface TrackerFifoPositionBridge {
  positionId: string;
  label: string;
  assetType: FifoLotAssetType;
  currentPriceEur: number;
  lots: FifoLotItem[];
}

export interface LotFifoCalculatorProps {
  assetType: FifoLotAssetType;
  lots: FifoLotItem[];
  currentPrice: number;
  sellQty: number;
  transferOldestQty: number;
  kistPct: LotKiStPct;
  cryptoTaxRatePct: number;
  trackerFifoPositions?: readonly TrackerFifoPositionBridge[];
  onPatchState: (patch: {
    fifoLotAssetType?: FifoLotAssetType;
    fifoLots?: FifoLotItem[];
    fifoCurrentPrice?: number;
    fifoSellQty?: number;
    fifoTransferOldestQty?: number;
    fifoCryptoTaxRatePct?: number;
  }) => void;
  onChangeKiSt: (next: LotKiStPct) => void;
  onSummaryChange?: (summary: { taxStundungRounded: number }) => void;
}

export const LotFifoCalculator: React.FC<LotFifoCalculatorProps> = ({
  assetType,
  lots,
  currentPrice,
  sellQty,
  transferOldestQty,
  kistPct,
  cryptoTaxRatePct,
  trackerFifoPositions = [],
  onPatchState,
  onChangeKiSt,
  onSummaryChange,
}) => {
  const [hoveredLotId, setHoveredLotId] = useState<string | null>(null);
  const [pinnedLotId, setPinnedLotId] = useState<string | null>(null);
  const [taxDetailsOpenMobile, setTaxDetailsOpenMobile] = useState(false);
  const [expandedLotIds, setExpandedLotIds] = useState<string[]>([]);
  const [otherRuleOpenMobile, setOtherRuleOpenMobile] = useState(false);
  const [vpHintOpenMobile, setVpHintOpenMobile] = useState(false);

  const safeLots = useMemo(() => sanitizeFifoLots(lots), [lots]);

  const handleSelectAssetType = (nextType: FifoLotAssetType) => {
    if (nextType === assetType) return;
    // Wenn die Tranchen noch einem unveränderten Beispiel-Preset entsprechen, automatisch passendes Beispiel laden
    if (isBuiltInPresetLots(safeLots)) {
      const preset = LOT_PRESET_DEFAULTS[nextType];
      onPatchState({
        fifoLotAssetType: nextType,
        fifoLots: preset.getLots(),
        fifoCurrentPrice: preset.currentPrice,
        fifoSellQty: preset.sellQty,
        fifoTransferOldestQty: preset.transferOldestQty,
      });
      setPinnedLotId(null);
      return;
    }
    onPatchState({ fifoLotAssetType: nextType });
  };

  const handleLoadPreset = (targetType: FifoLotAssetType = assetType) => {
    const preset = LOT_PRESET_DEFAULTS[targetType];
    onPatchState({
      fifoLotAssetType: targetType,
      fifoLots: preset.getLots(),
      fifoCurrentPrice: preset.currentPrice,
      fifoSellQty: preset.sellQty,
      fifoTransferOldestQty: preset.transferOldestQty,
    });
    setPinnedLotId(null);
  };

  const handleUpdateLot = (id: string, patch: Partial<FifoLotItem>) => {
    const next = safeLots.map((it) => (it.id === id ? { ...it, ...patch } : it));
    onPatchState({ fifoLots: next });
  };

  const handleAddLot = () => {
    if (safeLots.length >= MAX_FIFO_LOTS) return;
    const newId = `lot-${Date.now().toString(36)}-${safeLots.length + 1}`;
    const todayISO = toLocalISODate(new Date());
    const nextPrice =
      currentPrice > 0
        ? Math.max(1, Math.round(currentPrice * 0.92 * 100) / 100)
        : 100;
    const defaultLabel =
      assetType === 'crypto'
        ? `Wallet · Tranche ${safeLots.length + 1}`
        : `Erst-Depot · Tranche ${safeLots.length + 1}`;
    const defaultQty = assetType === 'crypto' ? 1 : 10;

    onPatchState({
      fifoLots: [
        ...safeLots,
        {
          id: newId,
          purchaseDate: todayISO,
          label: defaultLabel,
          quantity: defaultQty,
          buyPrice: nextPrice,
        },
      ],
    });
    setExpandedLotIds((prev) => (prev.includes(newId) ? prev : [...prev, newId]));
  };

  const handleDeleteLot = (id: string) => {
    if (safeLots.length <= 1) return;
    onPatchState({
      fifoLots: safeLots.filter((it) => it.id !== id),
    });
    if (pinnedLotId === id) setPinnedLotId(null);
    setExpandedLotIds((prev) => prev.filter((item) => item !== id));
  };

  const sim = useMemo(() => {
    const combinedAbgeltungRate = calcCombinedAbgeltungRateLocal(kistPct);
    const tfsPct = assetType === 'etf' ? 30 : 0;
    const effTaxRatePct =
      assetType === 'crypto'
        ? clamp(cryptoTaxRatePct, 0, 50)
        : combinedAbgeltungRate * (1 - tfsPct / 100) * 100;

    // Chronologische FIFO-Sortierung (ältestes Kaufdatum zuerst; bei gleichem Datum Zeilen-Index)
    const indexed = safeLots.map((it, origIdx) => ({ ...it, origIdx }));
    const sortedRaw = [...indexed].sort((a, b) => {
      if (a.purchaseDate !== b.purchaseDate) {
        return a.purchaseDate < b.purchaseDate ? -1 : 1;
      }
      return a.origIdx - b.origIdx;
    });

    const sortedLots: EnrichedLot[] = sortedRaw.map((it, rankIdx) => {
      const unitGain = currentPrice - it.buyPrice;
      const valueToday = it.quantity * currentPrice;
      const costTotal = it.quantity * it.buyPrice;
      const totalUnrealizedGain = valueToday - costTotal;
      return {
        ...it,
        fifoRank: rankIdx + 1,
        unitGain,
        valueToday,
        costTotal,
        totalUnrealizedGain,
        cryptoHolding: evaluateCryptoHolding(it.purchaseDate),
      };
    });

    const rankById = new Map<string, EnrichedLot>();
    sortedLots.forEach((l) => rankById.set(l.id, l));

    const totalQty = sortedLots.reduce((s, l) => s + l.quantity, 0);
    const totalValueToday = sortedLots.reduce((s, l) => s + l.valueToday, 0);
    const totalTaxFreeQty = sortedLots
      .filter((l) => l.cryptoHolding.isTaxFree)
      .reduce((s, l) => s + l.quantity, 0);

    const effectiveSellQty = clamp(sellQty, 0, totalQty);
    const maxTransferQty = Math.max(0, totalQty - effectiveSellQty);
    const effectiveTransferQty = clamp(transferOldestQty, 0, maxTransferQty);
    const transferWasClamped = transferOldestQty > maxTransferQty + 1e-6;
    const sellWasClamped = sellQty > totalQty + 1e-6;

    const normal = runLotScenario(
      sortedLots,
      currentPrice,
      effectiveSellQty,
      0,
      assetType,
      combinedAbgeltungRate,
      cryptoPersonalRatePctSafe(cryptoTaxRatePct)
    );

    const afterTransfer = runLotScenario(
      sortedLots,
      currentPrice,
      effectiveSellQty,
      effectiveTransferQty,
      assetType,
      combinedAbgeltungRate,
      cryptoPersonalRatePctSafe(cryptoTaxRatePct)
    );

    const activeScenario = effectiveTransferQty > 0 ? afterTransfer : normal;
    const taxStundungRounded = normal.taxRounded - afterTransfer.taxRounded;

    const maxLotValue = Math.max(
      100,
      ...sortedLots.map((l) => Math.max(l.valueToday, l.costTotal))
    );
    const yAxis = getNiceYAxis(maxLotValue);

    const oldestLotQty = sortedLots[0]?.quantity ?? 0;
    const suggestedTransferQty = Math.min(oldestLotQty, maxTransferQty);
    const optimalTransferQty = Math.max(0, Math.round(maxTransferQty * 10_000) / 10_000);

    return {
      combinedAbgeltungRatePct: combinedAbgeltungRate * 100,
      tfsPct,
      effTaxRatePct,
      sortedLots,
      rankById,
      totalQty,
      totalValueToday,
      totalTaxFreeQty,
      effectiveSellQty,
      maxTransferQty,
      effectiveTransferQty,
      transferWasClamped,
      sellWasClamped,
      oldestLotQty,
      suggestedTransferQty,
      optimalTransferQty,
      normal,
      afterTransfer,
      activeScenario,
      taxStundungRounded,
      yAxis,
    };
  }, [safeLots, currentPrice, sellQty, transferOldestQty, assetType, kistPct, cryptoTaxRatePct]);

  useEffect(() => {
    onSummaryChange?.({ taxStundungRounded: sim.taxStundungRounded });
  }, [onSummaryChange, sim.taxStundungRounded]);

  const activeFocusLotId =
    hoveredLotId ?? pinnedLotId ?? sim.activeScenario.rows[0]?.lot.id ?? null;
  const focusedRow =
    sim.activeScenario.rows.find((r) => r.lot.id === activeFocusLotId) ??
    sim.activeScenario.rows[0] ??
    null;

  const isMaxLotsReached = safeLots.length >= MAX_FIFO_LOTS;
  const isSingleLotOnly = safeLots.length <= 1;

  return (
    <div className="space-y-6">
      {/* ======================== STEUERPULT: EIGENE KAUF-TRANCHEN ======================== */}
      <div className={`wb-card ${SURFACE_CONTROL} p-5 sm:p-6 space-y-5`}>
        {/* Kopfbereich + Beispiel-Button */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-white/[0.09] pb-4">
          <div className="space-y-1 min-w-0">
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Einzel-Tranchen-FIFO-Rechner · Exakte Stück-Abrechnung
            </p>
            <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              Eigene Kauf-Tranchen &amp; Teildepotübertrag simulieren
            </h3>
            <p className="wb-print-muted text-xs text-[#efe7dd]/65 leading-relaxed">
              Trage deine echten Käufe ein und prüfe Stück für Stück, welche Tranchen nach FIFO verkauft werden – und wie viel Steuer ein vorheriger Teildepotübertrag stundet.
            </p>
          </div>

          <div className="wb-no-print flex flex-wrap items-center gap-2 shrink-0">
            {trackerFifoPositions.length > 0 && (
              <select
                aria-label="Echte FIFO-Tranchen aus 02 Depot laden"
                defaultValue=""
                onChange={(e) => {
                  const chosen = trackerFifoPositions.find(
                    (p) => p.positionId === e.target.value
                  );
                  if (!chosen || chosen.lots.length === 0) return;
                  const totalQty = chosen.lots.reduce((s, l) => s + l.quantity, 0);
                  onPatchState({
                    fifoLotAssetType: chosen.assetType,
                    fifoLots: chosen.lots.slice(0, MAX_FIFO_LOTS).map((l) => ({ ...l })),
                    fifoCurrentPrice: Math.max(0.01, Math.round(chosen.currentPriceEur * 100) / 100),
                    fifoSellQty: Math.round(totalQty * 50) / 100,
                    fifoTransferOldestQty: 0,
                  });
                  setPinnedLotId(null);
                  e.target.value = '';
                }}
                className="min-h-[44px] max-w-[230px] rounded-xl border border-[#e0937a]/40 bg-[#141211] px-3 text-xs font-semibold text-[#efe7dd] outline-none focus:border-[#e0937a] cursor-pointer"
              >
                <option value="">Aus 02 Depot laden…</option>
                {trackerFifoPositions.map((p) => (
                  <option key={p.positionId} value={p.positionId}>
                    {p.label} ({p.lots.length})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => handleLoadPreset(assetType)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>
                {assetType === 'stock'
                  ? 'Aktien-Beispiel laden'
                  : assetType === 'etf'
                    ? 'ETF-Beispiel laden'
                    : 'Krypto-Beispiel laden'}
              </span>
            </button>
            <InfoTooltip
              title="Realistische Beispiel-Tranchen laden"
              text="Lädt drei praxisnahe Kauf-Tranchen passend zum gewählten Asset-Typ (inkl. aktuellem Kurs und Teilverkauf), damit du die FIFO-Mechanik sofort live testen kannst."
            />
          </div>
        </div>

        {/* 1. Asset-Typ-Umschalter */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-[#efe7dd]/75">
              Asset-Typ &amp; Steuerregime (Stand 2026)
            </span>
            <InfoTooltip
              title="Steuerregime nach Asset-Klasse"
              text="Einzelaktien unterliegen der Abgeltungsteuer ohne Teilfreistellung (0 % Teilfr.). Aktien-ETFs (über 50 % Aktienquote) erhalten 30 % Teilfreistellung (§ 20 InvStG). Private Kryptowährungen (§ 23 EStG) sind nach über 1 Jahr Haltefrist komplett steuerfrei; unter 1 Jahr gilt die 1.000-€-Freigrenze zum persönlichen Steuersatz."
            />
          </div>
          {/* Mobil (< lg): schlankes 3er-Segmented-Control + 1 ruhige aktive Regel-Zeile */}
          <div className="lg:hidden print:hidden space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {ASSET_OPTIONS.map((opt) => {
                const isActive = assetType === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSelectAssetType(opt.val)}
                    className={`flex min-h-[44px] items-center justify-center rounded-xl border px-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="rounded-lg border border-white/[0.07] bg-[#121110] px-2.5 py-1.5 text-[11px] leading-snug text-[#efe7dd]/70 tabular-nums">
              {ASSET_OPTIONS.find((opt) => opt.val === assetType)?.mobileRule}
            </p>
          </div>

          {/* Desktop (lg+) & Druck: 3 ausführliche Karten unverändert */}
          <div className="hidden lg:grid print:grid lg:grid-cols-3 gap-2">
            {ASSET_OPTIONS.map((opt) => {
              const isActive = assetType === opt.val;
              return (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => handleSelectAssetType(opt.val)}
                  className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition cursor-pointer ${
                    isActive
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                  }`}
                >
                  <span className="text-xs font-semibold leading-snug">{opt.label}</span>
                  <span className="text-[10.5px] text-[#efe7dd]/55 leading-snug">
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Haupt-Eingaben: Kurs heute · Verkaufsmenge · Teildepotübertrag · Steuersatz/KiSt */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-2.5 gap-y-4 lg:gap-4 text-xs pt-1">
          {/* Aktueller Kurs heute (€) */}
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="lot-current-price"
                className="text-[11px] font-medium text-[#efe7dd]/75 truncate"
              >
                <span className="lg:hidden">Aktueller Kurs</span>
                <span className="hidden lg:inline">Aktueller Kurs heute (€)</span>
              </label>
              <InfoTooltip
                title="Aktueller Marktpreis pro Stück"
                text="Heutiger Verkaufskurs je Aktie, ETF-Anteil oder Coin. Aus der Differenz zum jeweiligen Kaufkurs berechnet sich der Gewinn pro Tranche."
              />
            </div>
            <FormattedDecimalInput
              id="lot-current-price"
              ariaLabel="Aktueller Kurs heute in Euro"
              value={currentPrice}
              min={0}
              max={10_000_000}
              maxDecimals={2}
              unit="€"
              onChange={(val) => onPatchState({ fifoCurrentPrice: val })}
            />
            <p className="lg:hidden print:hidden text-[10.5px] text-[#efe7dd]/60 tabular-nums truncate">
              <strong className="text-[#efe7dd]">{formatQty(sim.totalQty)}&nbsp;Stk.</strong> ·{' '}
              {formatEuroRounded(sim.totalValueToday)}
            </p>
            <p className="hidden lg:block print:block text-[10.5px] text-[#efe7dd]/55 tabular-nums">
              Gesamtbestand: <strong className="text-[#efe7dd]">{formatQty(sim.totalQty)}&nbsp;Stk.</strong> ({formatEuroRounded(sim.totalValueToday)})
            </p>
          </div>

          {/* Verkaufsmenge (Stk.) */}
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="lot-sell-qty"
                className="text-[11px] font-medium text-[#efe7dd]/75 truncate"
              >
                <span className="lg:hidden">Verkaufsmenge</span>
                <span className="hidden lg:inline">Verkaufsmenge (Stk.)</span>
              </label>
              <InfoTooltip
                title="Geplante Verkaufsmenge"
                text="Wie viele Stücke bzw. Coins du heute im Erst-Depot verkaufen möchtest. Nach dem FIFO-Prinzip werden im verkaufenden Depot immer die ältesten dort liegenden Stücke zuerst veräußert."
              />
            </div>
            <FormattedDecimalInput
              id="lot-sell-qty"
              ariaLabel="Verkaufsmenge in Stück"
              value={sellQty}
              min={0}
              max={10_000_000}
              maxDecimals={4}
              unit="Stk."
              accent
              onChange={(val) => onPatchState({ fifoSellQty: val })}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5 text-[10.5px] text-[#efe7dd]/55 tabular-nums">
              <span className="truncate">
                <span className="lg:hidden">Erlös: </span>
                <span className="hidden lg:inline">Brutto-Erlös: </span>
                <strong className="text-[#efe7dd]">
                  {formatEuroRounded(sim.normal.grossProceedsRounded)}
                </strong>
              </span>
              {sim.sellWasClamped && (
                <span className={STATUS_HINT.text}>
                  auf Bestand ({formatQty(sim.totalQty)}&nbsp;Stk.) begrenzt
                </span>
              )}
            </div>
          </div>

          {/* Älteste Stücke vorab ins Zweit-Depot schieben (Stk.) */}
          <div className="col-span-2 lg:col-span-1 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="lot-transfer-qty"
                className="text-[11px] font-medium text-[#efe7dd]/75"
              >
                {assetType === 'crypto'
                  ? 'Älteste Stücke auf Zweit-Wallet (Stk.)'
                  : 'Älteste Stücke ins Zweit-Depot (Stk.)'}
              </label>
              <InfoTooltip
                title="Teildepotübertrag vor dem Verkauf simulieren"
                text="Auch beim Depotübertrag gilt gesetzlich FIFO: Wenn du vor dem Verkauf X Stücke an dein Zweit-Depot überträgst, wandern exakt deine ältesten, gewinnreichsten Stücke dorthin. Im Erst-Depot bleiben die jüngeren Tranchen zurück und werden mit weniger Steuerabzug verkauft!"
              />
            </div>
            <FormattedDecimalInput
              id="lot-transfer-qty"
              ariaLabel="Älteste Stücke vorab ins Zweit-Depot schieben in Stück"
              value={transferOldestQty}
              min={0}
              max={10_000_000}
              maxDecimals={4}
              unit="Stk."
              onChange={(val) => onPatchState({ fifoTransferOldestQty: val })}
            />
            <div className="wb-no-print flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onPatchState({ fifoTransferOldestQty: 0 })}
                className={`min-h-[44px] flex-1 min-w-[64px] rounded-xl border px-2 text-[10.5px] font-semibold tabular-nums transition cursor-pointer ${
                  sim.effectiveTransferQty === 0
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                }`}
              >
                0&nbsp;Stk.
              </button>
              {sim.suggestedTransferQty > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onPatchState({ fifoTransferOldestQty: sim.suggestedTransferQty })
                  }
                  className={`min-h-[44px] flex-1 min-w-[82px] rounded-xl border px-2 text-[10.5px] font-semibold tabular-nums transition cursor-pointer ${
                    Math.abs(sim.effectiveTransferQty - sim.suggestedTransferQty) < 1e-6 &&
                    sim.effectiveTransferQty > 0
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                  }`}
                >
                  Älteste ({formatQty(sim.suggestedTransferQty)}&nbsp;Stk.)
                </button>
              )}
              {assetType !== 'crypto' &&
                sim.optimalTransferQty > 0 &&
                Math.abs(sim.optimalTransferQty - sim.suggestedTransferQty) > 1e-6 && (
                  <button
                    type="button"
                    onClick={() =>
                      onPatchState({ fifoTransferOldestQty: sim.optimalTransferQty })
                    }
                    className={`min-h-[44px] flex-1 min-w-[82px] rounded-xl border px-2 text-[10.5px] font-semibold tabular-nums transition cursor-pointer ${
                      Math.abs(sim.effectiveTransferQty - sim.optimalTransferQty) < 1e-6
                        ? 'border-[#7ab093] bg-[#7ab093]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0e0d0d] text-[#7ab093] hover:border-[#7ab093]/55 hover:text-[#efe7dd]'
                    }`}
                  >
                    Optimal ({formatQty(sim.optimalTransferQty)}&nbsp;Stk.)
                  </button>
                )}
            </div>
            {sim.transferWasClamped && (
              <p className={`text-[10.5px] tabular-nums ${STATUS_HINT.text}`}>
                Max. {formatQty(sim.maxTransferQty)}&nbsp;Stk. verschiebbar, damit{' '}
                {formatQty(sim.effectiveSellQty)}&nbsp;Stk. zum Verkauf bleiben.
              </p>
            )}
          </div>

          {/* Kirchensteuer-Sync (Aktie/ETF) bzw. Persönlicher Steuersatz (Krypto) — Mobil (< lg) im Accordion */}
          <div className="col-span-2 lg:col-span-1 space-y-1.5 min-w-0">
            <button
              type="button"
              aria-expanded={taxDetailsOpenMobile}
              onClick={() => setTaxDetailsOpenMobile((prev) => !prev)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#121110] px-3.5 py-2.5 text-left text-xs transition hover:border-[#e0937a]/40 cursor-pointer tabular-nums"
            >
              <span className="min-w-0 font-semibold text-[#efe7dd]/90 truncate">
                {assetType === 'crypto' ? (
                  <>
                    Steuer-Details ·{' '}
                    <span className="text-[#e0937a]">
                      {formatPercent(cryptoPersonalRatePctSafe(cryptoTaxRatePct), 0, 0)}
                    </span>{' '}
                    · §&nbsp;23 EStG
                  </>
                ) : (
                  <>
                    Steuer-Details ·{' '}
                    <span className="text-[#e0937a]">
                      {formatPercent(sim.effTaxRatePct, 2, 2)} eff.
                    </span>{' '}
                    · {kistPct}&nbsp;% KiSt.
                  </>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#efe7dd]/55 transition-transform ${
                  taxDetailsOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                }`}
              />
            </button>

            <div
              className={`${
                taxDetailsOpenMobile ? 'block' : 'hidden lg:block print:block'
              } space-y-1.5`}
            >
              {assetType === 'crypto' ? (
                <>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-[#efe7dd]/75 tabular-nums">
                      Persönl. Steuersatz:{' '}
                      <strong className="text-[#e0937a]">
                        {formatPercent(cryptoPersonalRatePctSafe(cryptoTaxRatePct), 0, 0)}
                      </strong>
                    </span>
                    <InfoTooltip
                      title="Persönlicher Grenz-/Durchschnittssteuersatz (§ 23 EStG)"
                      text="Krypto-Gewinne innerhalb der 1-jährigen Haltefrist unterliegen ab 1.000 € Freigrenze nicht der 25 % Abgeltungsteuer, sondern deinem persönlichen Einkommensteuersatz (typischer Richtwert: 25 % bis 45 %)."
                    />
                  </div>
                  <div className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#0b0b0b] px-3">
                    <input
                      type="range"
                      min={15}
                      max={48}
                      step={1}
                      aria-label="Persönlicher Steuersatz-Richtwert für Krypto in Prozent"
                      value={cryptoPersonalRatePctSafe(cryptoTaxRatePct)}
                      onChange={(e) =>
                        onPatchState({ fifoCryptoTaxRatePct: Number(e.target.value) })
                      }
                      className="wb-slider"
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((cryptoPersonalRatePctSafe(cryptoTaxRatePct) - 15) / 33) * 100}%, #222222 ${((cryptoPersonalRatePctSafe(cryptoTaxRatePct) - 15) / 33) * 100}%, #222222 100%)`,
                      }}
                    />
                  </div>
                  <p className="text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                    Greift nur auf &lt;&nbsp;1&nbsp;J.-Gewinne ab 1.000&nbsp;€ Freigrenze
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap">
                      <span>Kirchensteuer</span>
                      <SyncBadge
                        mode="sync"
                        sourceLabel="11 Steuern & FIFO → Zone 01"
                        valuePreview={`${kistPct}\u00a0%`}
                        detail="Synchron für alle Steuer-Rechner in Tab 11."
                      />
                    </span>
                    <InfoTooltip
                      title="Kirchensteuer & effektiver Steuersatz"
                      text={`Synchronisiert mit dem gesamten Steuer-Tab. Effektiver Steuersatz inkl. 5,5 % Soli${kistPct > 0 ? ` & ${kistPct} % KiSt` : ''} und ${sim.tfsPct} % Teilfreistellung: ${formatPercent(sim.effTaxRatePct, 3, 2)} (ohne Anrechnung des Sparer-Pauschbetrags).`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {KIST_OPTIONS.map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => onChangeKiSt(opt.val)}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1.5 py-1 text-[11px] font-semibold leading-tight tabular-nums transition cursor-pointer ${
                          kistPct === opt.val
                            ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                        }`}
                      >
                        {opt.val === 8 ? (
                          <>
                            <span className="lg:hidden leading-tight">8&nbsp;%</span>
                            <span className="lg:hidden text-[9.5px] font-medium text-[#efe7dd]/55 leading-tight">
                              BY/BW
                            </span>
                            <span className="hidden lg:inline">{opt.label}</span>
                          </>
                        ) : (
                          <span>{opt.label}</span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className={`${SURFACE_RULE} px-3 py-1.5 text-[10.5px] text-[#efe7dd]/70 tabular-nums flex items-center justify-between`}>
                    <span>Eff. Steuersatz ({sim.tfsPct}&nbsp;% Teilfr.):</span>
                    <strong className="text-[#e0937a]">
                      {formatPercent(sim.effTaxRatePct, 3, 2)}
                    </strong>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 3. Editierbare Tranchen-Liste (max. 10 Zeilen) */}
        <div className="space-y-3 border-t border-white/[0.09] pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h4 className="text-[11px] lg:text-xs font-bold uppercase tracking-[0.14em] lg:tracking-[0.16em] text-[#efe7dd]/85 truncate">
                <span className="lg:hidden">
                  Deine Tranchen ({safeLots.length}/{MAX_FIFO_LOTS})
                </span>
                <span className="hidden lg:inline">
                  Deine Kauf-Tranchen ({safeLots.length}&nbsp;/&nbsp;{MAX_FIFO_LOTS})
                </span>
              </h4>
              <InfoTooltip
                title="Chronologische FIFO-Sortierung"
                text="Du kannst bis zu 10 Kauf-Tranchen frei anlegen oder ändern. Das FIFO-Rechenwerk sortiert für Verkauf und Teildepotübertrag automatisch streng nach dem Kaufdatum (älteste Tranche = FIFO #1)."
              />
            </div>

            <button
              type="button"
              disabled={isMaxLotsReached}
              title={
                isMaxLotsReached
                  ? 'Maximal 10 Kauf-Tranchen gleichzeitig möglich – lösche eine Zeile, um eine neue anzulegen'
                  : undefined
              }
              onClick={handleAddLot}
              className={`wb-no-print inline-flex min-h-[36px] lg:min-h-[44px] shrink-0 items-center gap-1 lg:gap-1.5 rounded-xl border px-3 lg:px-3.5 py-1.5 lg:py-2 text-xs font-semibold whitespace-nowrap transition ${
                isMaxLotsReached
                  ? 'border-white/10 bg-[#121110] text-[#efe7dd]/50 opacity-45 cursor-not-allowed'
                  : 'border-[#e0937a]/45 bg-[#e0937a]/[0.12] text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 cursor-pointer'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="lg:hidden">
                {isMaxLotsReached ? 'Max. 10' : 'Tranche'}
              </span>
              <span className="hidden lg:inline">
                {isMaxLotsReached
                  ? 'Max. 10 Tranchen aktiv'
                  : 'Tranche hinzufügen'}
              </span>
            </button>
          </div>

          {/* Desktop-Spaltenkopf */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-2.5 px-3 text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
            <div className="lg:col-span-2">Kaufdatum</div>
            <div className="lg:col-span-3">
              {assetType === 'crypto' ? 'Bezeichnung / Wallet' : 'Bezeichnung / Depot'}
            </div>
            <div className="lg:col-span-2">Stückzahl</div>
            <div className="lg:col-span-2">Kaufkurs (€)</div>
            <div className="lg:col-span-2 text-right">Gewinn/Stk. · Wert heute</div>
            <div className="lg:col-span-1 text-right">Aktion</div>
          </div>

          {/* Tranchen-Zeilen (Mobil: kompakte divide-y-Liste mit Tap-to-Edit · Desktop: offene Editor-Karten) */}
          {(() => {
            const depotPrefixes = safeLots
              .map((l) => (l.label.includes(' · ') ? l.label.split(' · ')[0].trim() : ''))
              .filter(Boolean);
            const allSameDepotPrefix =
              depotPrefixes.length === safeLots.length &&
              new Set(depotPrefixes).size === 1;

            return (
          <div className="rounded-2xl border border-white/[0.09] bg-[#131314] divide-y divide-white/[0.07] overflow-hidden lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:divide-y-0 lg:space-y-2.5 print:overflow-visible print:rounded-none print:border-0 print:bg-transparent print:divide-y-0 print:space-y-2.5">
            {safeLots.map((lot, idx) => {
              const enriched = sim.rankById.get(lot.id);
              const fifoRank = enriched?.fifoRank ?? idx + 1;
              const unitGain = enriched?.unitGain ?? currentPrice - lot.buyPrice;
              const valueToday = enriched?.valueToday ?? lot.quantity * currentPrice;
              const totalGain = enriched?.totalUnrealizedGain ?? valueToday - lot.quantity * lot.buyPrice;
              const holding = enriched?.cryptoHolding ?? evaluateCryptoHolding(lot.purchaseDate);
              const isExpanded = expandedLotIds.includes(lot.id);
              const compactLabel =
                allSameDepotPrefix && lot.label.includes(' · ')
                  ? lot.label.split(' · ').slice(1).join(' · ')
                  : lot.label;

              return (
                <div
                  key={lot.id}
                  className="lg:rounded-2xl lg:border lg:border-white/[0.09] lg:bg-[#131314] lg:p-3 lg:grid lg:grid-cols-12 lg:gap-2.5 lg:items-center print:rounded-2xl print:border print:border-white/[0.09] print:bg-[#131314] print:p-3 print:grid print:grid-cols-12 print:gap-2.5 print:items-center"
                >
                  {/* Mobile (< lg): kompakte 2-Zeilen-Zusammenfassung (~56 px) */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedLotIds((prev) =>
                        prev.includes(lot.id)
                          ? prev.filter((item) => item !== lot.id)
                          : [...prev, lot.id]
                      )
                    }
                    className={`wb-no-print lg:hidden print:hidden flex min-h-[56px] w-full flex-col justify-center gap-0.5 px-3 py-2 text-left transition cursor-pointer ${
                      isExpanded ? 'bg-[#1a1614]' : 'hover:bg-white/[0.025]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-[12.5px] font-semibold text-[#efe7dd] tabular-nums truncate">
                        FIFO #{fifoRank} · {formatDateDE(lot.purchaseDate)}
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <span
                          className={`text-[12px] font-semibold ${
                            totalGain > 0
                              ? STATUS_POSITIVE.text
                              : totalGain < 0
                                ? STATUS_CAUTION.text
                                : 'text-[#efe7dd]/65'
                          }`}
                        >
                          {formatEuroSigned(totalGain)} Gew.
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#efe7dd]/50 transition-transform ${
                            isExpanded ? 'rotate-180 text-[#e0937a]' : ''
                          }`}
                        />
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-[11px] text-[#efe7dd]/60 truncate tabular-nums">
                        {formatQty(lot.quantity)}&nbsp;Stk. à {formatEuroUnitPrice(lot.buyPrice)} ·{' '}
                        {formatEuroRounded(valueToday)}
                        {compactLabel ? ` · ${compactLabel}` : ''}
                      </span>
                      {assetType === 'crypto' && (
                        <span
                          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${
                            holding.isTaxFree ? STATUS_POSITIVE.pill : STATUS_HINT.pill
                          }`}
                        >
                          {holding.isTaxFree ? '> 1 J. ✓' : `${holding.remainingDays} T.`}
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Editor-Felder (Mobil: nur wenn aufgeklappt · Desktop & Print: immer offen) */}
                  <div
                    className={`${
                      isExpanded
                        ? 'block border-t border-white/[0.06] bg-[#100f0e] p-3 space-y-2.5'
                        : 'hidden'
                    } lg:contents print:contents`}
                  >
                    {/* Kaufdatum */}
                    <div className="lg:col-span-2 space-y-1">
                      <div className="flex items-center justify-between lg:hidden">
                        <label
                          htmlFor={`lot-date-${lot.id}`}
                          className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60"
                        >
                          Kaufdatum
                        </label>
                        <span className="rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums">
                          FIFO #{fifoRank}
                        </span>
                      </div>
                      <input
                        id={`lot-date-${lot.id}`}
                        type="date"
                        aria-label={`Kaufdatum Tranche ${idx + 1}`}
                        value={lot.purchaseDate}
                        onChange={(e) => {
                          if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                            handleUpdateLot(lot.id, { purchaseDate: e.target.value });
                          }
                        }}
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none transition focus:border-[#e0937a]"
                      />
                    </div>

                    {/* Bezeichnung / Wallet-oder-Depot */}
                    <div className="lg:col-span-3 space-y-1">
                      <label
                        htmlFor={`lot-label-${lot.id}`}
                        className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60 lg:hidden"
                      >
                        {assetType === 'crypto'
                          ? 'Bezeichnung / Wallet'
                          : 'Bezeichnung / Depot'}
                      </label>
                      <div className="relative">
                        <input
                          id={`lot-label-${lot.id}`}
                          type="text"
                          maxLength={64}
                          aria-label={`Bezeichnung Tranche ${idx + 1}`}
                          value={lot.label}
                          placeholder={
                            assetType === 'crypto'
                              ? 'z. B. Hardware-Wallet'
                              : 'z. B. Erst-Depot · Kauf 1'
                          }
                          onChange={(e) =>
                            handleUpdateLot(lot.id, { label: e.target.value })
                          }
                          className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-14 text-xs text-[#efe7dd] outline-none transition focus:border-[#e0937a]"
                        />
                        <span className="pointer-events-none hidden lg:inline-flex absolute right-2 top-1/2 -translate-y-1/2 rounded-md border border-[#e0937a]/25 bg-[#e0937a]/10 px-1.5 py-0.5 text-[9.5px] font-bold text-[#e0937a] tabular-nums">
                          #{fifoRank}
                        </span>
                      </div>
                    </div>

                    {/* Stückzahl & Kaufkurs nebeneinander auf Mobile */}
                    <div className="grid grid-cols-2 gap-2.5 lg:contents">
                      <div className="lg:col-span-2 space-y-1">
                        <label
                          htmlFor={`lot-qty-${lot.id}`}
                          className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60 lg:hidden"
                        >
                          Stückzahl
                        </label>
                        <FormattedDecimalInput
                          id={`lot-qty-${lot.id}`}
                          ariaLabel={`Stückzahl Tranche ${idx + 1}`}
                          value={lot.quantity}
                          min={0}
                          max={10_000_000}
                          maxDecimals={4}
                          unit="Stk."
                          onChange={(val) => handleUpdateLot(lot.id, { quantity: val })}
                        />
                      </div>

                      <div className="lg:col-span-2 space-y-1">
                        <label
                          htmlFor={`lot-price-${lot.id}`}
                          className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60 lg:hidden"
                        >
                          Kaufkurs (€)
                        </label>
                        <FormattedDecimalInput
                          id={`lot-price-${lot.id}`}
                          ariaLabel={`Kaufkurs Tranche ${idx + 1} in Euro`}
                          value={lot.buyPrice}
                          min={0}
                          max={10_000_000}
                          maxDecimals={2}
                          unit="€"
                          onChange={(val) => handleUpdateLot(lot.id, { buyPrice: val })}
                        />
                      </div>
                    </div>

                    {/* Automatische Kennzahlen + Krypto-Haltefrist-Badge */}
                    <div className="lg:col-span-2 flex flex-wrap items-center justify-between lg:flex-col lg:items-end lg:justify-center gap-1.5 border-t border-white/[0.06] pt-2 lg:border-t-0 lg:pt-0 tabular-nums">
                      <div className="text-xs lg:text-right">
                        <span className="text-[#efe7dd]/55">Gewinn: </span>
                        <span
                          className={`font-semibold whitespace-nowrap ${
                            unitGain > 0
                              ? STATUS_POSITIVE.text
                              : unitGain < 0
                                ? STATUS_CAUTION.text
                                : 'text-[#efe7dd]/75'
                          }`}
                        >
                          {formatSignedUnitGain(unitGain)}/Stk.
                        </span>
                        <span className="text-[#efe7dd]/40 lg:hidden"> · </span>
                        <br className="hidden lg:block" />
                        <span className="whitespace-nowrap">
                          <span className="text-[#efe7dd]/55">Wert: </span>
                          <strong className="text-[#efe7dd]">
                            {formatEuroRounded(valueToday)}
                          </strong>
                        </span>
                      </div>

                      {assetType === 'crypto' && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            holding.isTaxFree ? STATUS_POSITIVE.pill : STATUS_HINT.pill
                          }`}
                        >
                          {holding.isTaxFree ? (
                            <span>&gt;&nbsp;1&nbsp;J. · Steuerfrei ✓</span>
                          ) : (
                            <span>
                              Haltefrist: noch {holding.remainingDays}{' '}
                              {holding.remainingDays === 1 ? 'Tag' : 'Tage'}
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    {/* Löschen */}
                    <div className="lg:col-span-1 flex items-center justify-end">
                      <button
                        type="button"
                        disabled={isSingleLotOnly}
                        aria-label={`Tranche ${idx + 1} löschen`}
                        title={
                          isSingleLotOnly
                            ? 'Mindestens 1 Tranche erforderlich'
                            : 'Tranche löschen'
                        }
                        onClick={() => handleDeleteLot(lot.id)}
                        className={`wb-no-print inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition ${
                          isSingleLotOnly
                            ? 'border-white/10 bg-[#121110] text-[#efe7dd]/35 opacity-45 cursor-not-allowed'
                            : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/65 hover:border-[#c96a61]/50 hover:bg-[#c96a61]/10 hover:text-[#c96a61] cursor-pointer'
                        }`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
            );
          })()}
        </div>
      </div>

      {/* ======================== ERGEBNIS-BÜHNE: TRANCHEN-FÜR-TRANCHEN-ABRECHNUNG ======================== */}
      <div id="lot-kpi-stage" className={`wb-card ${SURFACE_STAGE} p-4 sm:p-5 lg:p-6 space-y-5 lg:space-y-6 scroll-mt-24`}>
        {/* Krypto-Spezialbanner: 1.000-€-Freigrenze (§ 23 EStG) */}
        {assetType === 'crypto' && (
          <div
            className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed tabular-nums ${
              sim.activeScenario.cryptoExceedsFreigrenze
                ? STATUS_CAUTION.box
                : sim.activeScenario.cryptoShortTermGain > 0
                  ? STATUS_HINT.box
                  : STATUS_POSITIVE.box
            }`}
          >
            <div className="flex items-start gap-2.5">
              {sim.activeScenario.cryptoExceedsFreigrenze ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c96a61]" />
              ) : (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                {sim.activeScenario.cryptoExceedsFreigrenze ? (
                  <>
                    <strong>
                      Achtung · 1.000-€-Freigrenze erreicht (§&nbsp;23 Abs.&nbsp;3 Satz&nbsp;5 EStG, Stand 2026):
                    </strong>{' '}
                    Dein realisierter Kurzfrist-Gewinn (&lt;&nbsp;1&nbsp;J.) beträgt{' '}
                    <strong>{formatEuroRounded(sim.activeScenario.cryptoShortTermGainRounded)}</strong>. Da die 1.000&nbsp;€ eine{' '}
                    <strong>Freigrenze</strong> (kein Freibetrag) sind, wird ab 1.000&nbsp;€ der komplette Kurzfrist-Gewinn ab dem ersten Euro versteuert!
                  </>
                ) : sim.activeScenario.cryptoShortTermGain > 0 ? (
                  <>
                    <strong>Unter der 1.000-€-Freigrenze (§&nbsp;23 EStG):</strong>{' '}
                    Dein Kurzfrist-Gewinn (&lt;&nbsp;1&nbsp;J.) liegt mit{' '}
                    <strong>{formatEuroRounded(sim.activeScenario.cryptoShortTermGainRounded)}</strong> unter 1.000&nbsp;€ im Kalenderjahr – sofern keine weiteren privaten Veräußerungsgeschäfte hinzukommen, fällt 0&nbsp;€ Steuer an.
                  </>
                ) : (
                  <>
                    <strong>100&nbsp;% steuerfreier Krypto-Verkauf (§&nbsp;23 EStG):</strong>{' '}
                    Es werden ausschließlich Coins mit über 1&nbsp;Jahr Haltedauer (oder ohne steuerpflichtigen Kurzfrist-Gewinn) veräußert – Steuerlast: 0&nbsp;€.
                  </>
                )}
              </div>
            </div>

            {sim.activeScenario.cryptoExceedsFreigrenze &&
              sim.totalTaxFreeQty > 0 &&
              sim.effectiveSellQty > sim.totalTaxFreeQty && (
                <button
                  type="button"
                  onClick={() =>
                    onPatchState({
                      fifoSellQty: sim.totalTaxFreeQty,
                      fifoTransferOldestQty: 0,
                    })
                  }
                  className="wb-no-print inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#7ab093]/45 bg-[#7ab093]/15 px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:border-[#7ab093] transition cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#7ab093]" />
                  <span>Nur &gt;&nbsp;1&nbsp;J. verkaufen ({formatQty(sim.totalTaxFreeQty)}&nbsp;Stk.)</span>
                </button>
              )}
          </div>
        )}

        {/* 1a. Mobil (< lg): Kompaktes 1 + 2 Hero-Layout (analog Sparplan-Splitting) */}
        <div className="lg:hidden print:hidden space-y-2.5 tabular-nums">
          {/* Hero: Steuerstundung (Übertrag) — volle Breite */}
          <div className="rounded-2xl border border-[#e0937a]/40 bg-[#171513] bg-gradient-to-br from-[#7ab093]/[0.07] via-transparent to-[#e0937a]/[0.07] p-4 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-[10.5px] font-bold uppercase tracking-[0.14em] ${
                  sim.taxStundungRounded < 0 ? STATUS_CAUTION.text : 'text-[#e0937a]'
                }`}
              >
                {sim.taxStundungRounded < 0
                  ? 'Mehrsteuer (Übertrag)'
                  : 'Steuerstundung (Übertrag)'}
              </p>
              <InfoTooltip
                title="Steuerstundung durch Teildepotübertrag"
                text="Schiebst du vorab deine ältesten Stücke steuerneutral ins Zweit-Depot, verbleiben im Erst-Depot die jüngeren Tranchen mit meist geringerem Gewinnanteil – deine heutige Steuerlast sinkt."
              />
            </div>
            <p
              className={`font-serif-elegant text-[30px] leading-tight font-bold ${
                sim.taxStundungRounded > 0
                  ? STATUS_POSITIVE.text
                  : sim.taxStundungRounded < 0
                    ? STATUS_CAUTION.text
                    : 'text-[#efe7dd]'
              }`}
            >
              {sim.taxStundungRounded > 0
                ? `+${formatEuroRounded(sim.taxStundungRounded)}`
                : sim.taxStundungRounded < 0
                  ? `+${formatEuroRounded(Math.abs(sim.taxStundungRounded))}`
                  : formatEuroRounded(0)}
            </p>
            <p className="text-[11.5px] leading-snug text-[#efe7dd]/75">
              {sim.taxStundungRounded > 0 ? (
                <>
                  {formatQty(sim.effectiveTransferQty)}&nbsp;Stk. ins Zweit-Depot · Netto{' '}
                  <strong className="text-[#efe7dd]">
                    {formatEuroRounded(sim.afterTransfer.netProceedsRounded)}
                  </strong>
                </>
              ) : sim.taxStundungRounded < 0 ? (
                assetType === 'crypto' ? (
                  'Ältere > 1 J.-Coins nicht wegschieben, sonst fallen < 1 J.-Coins in die Steuer!'
                ) : (
                  'Ältere Tranchen hatten hier weniger Gewinn als jüngere Nachkäufe.'
                )
              ) : sim.effectiveTransferQty === 0 ? (
                <>
                  0&nbsp;Stk. verschoben · Tipp:{' '}
                  <strong className="text-[#efe7dd]">
                    {formatQty(sim.suggestedTransferQty > 0 ? sim.suggestedTransferQty : 10)}&nbsp;Stk.
                  </strong>
                  {assetType !== 'crypto' &&
                  sim.optimalTransferQty > 0 &&
                  Math.abs(sim.optimalTransferQty - sim.suggestedTransferQty) > 1e-6
                    ? ' oder Optimal'
                    : ''}
                </>
              ) : (
                <>
                  {formatQty(sim.effectiveTransferQty)}&nbsp;Stk. ins Zweit-Depot · Netto{' '}
                  <strong className="text-[#efe7dd]">
                    {formatEuroRounded(sim.afterTransfer.netProceedsRounded)}
                  </strong>
                </>
              )}
            </p>
          </div>

          {/* 2er-Zeile: Normal-FIFO vs. Mit Übertrag */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className={`${SURFACE_DATA} p-3 space-y-1 min-w-0`}>
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/65 truncate">
                  Normal-FIFO
                </p>
                <InfoTooltip
                  title="Normal-FIFO in einem Depot"
                  text="Ohne vorherigen Teildepotübertrag verkauft die Bank zuerst deine ältesten Tranchen im Depot (First-In, First-Out)."
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] leading-tight">
                {formatEuroRounded(sim.normal.taxRounded)}
              </p>
              <div className="text-[10.5px] leading-snug text-[#efe7dd]/60 space-y-0.5">
                <p>Netto {formatEuroRounded(sim.normal.netProceedsRounded)}</p>
                <p>Gewinn {formatEuroSigned(sim.normal.realizedGainRounded)}</p>
              </div>
            </div>

            <div className={`${SURFACE_DATA} border-[#e0937a]/35 p-3 space-y-1 min-w-0`}>
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#e0937a] truncate">
                  Mit Übertrag
                </p>
                <InfoTooltip
                  title="Steuer & Restbestand nach Übertrag"
                  text={
                    assetType === 'crypto'
                      ? 'Zeigt die Steuer nach Übertrag sowie deinen steuerfreien Gewinnanteil aus Langfrist-Coins (> 1 J.).'
                      : 'Zeigt die Steuer nach Übertrag sowie die Buchgewinne, die unversteuert im Erst- und Zweit-Depot weiterarbeiten.'
                  }
                />
              </div>
              <p className="font-serif-elegant text-xl font-bold text-[#efe7dd] leading-tight">
                {formatEuroRounded(sim.afterTransfer.taxRounded)}
              </p>
              <p className="text-[10.5px] leading-snug text-[#efe7dd]/60">
                {assetType === 'crypto' ? (
                  <>
                    Frei (&gt;&nbsp;1&nbsp;J.):{' '}
                    <strong className={STATUS_POSITIVE.text}>
                      {formatEuroSigned(sim.activeScenario.cryptoTaxFreeGainRounded)}
                    </strong>
                  </>
                ) : (
                  <>
                    Rest {formatEuroSigned(sim.activeScenario.remainingUnrealizedGainRounded)} unreal.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* 1b. Desktop (lg+) & Druck: Die 3 klaren Ergebnis-Karten (unverändert) */}
        <div className="hidden lg:grid print:grid lg:grid-cols-3 gap-3.5 tabular-nums">
          {/* Karte 1: Steuer · Normal-FIFO */}
          <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between space-y-2`}>
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Steuer · Normal-FIFO
                </p>
                <InfoTooltip
                  title="Normal-FIFO in einem Depot"
                  text="Ohne vorherigen Teildepotübertrag verkauft die Bank zuerst deine ältesten Tranchen im Depot (First-In, First-Out)."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] wb-print-ink">
                {formatEuroRounded(sim.normal.taxRounded)}
              </p>
            </div>
            <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70">
              <p>
                Netto auf Konto:{' '}
                <strong className="text-[#efe7dd]">
                  {formatEuroRounded(sim.normal.netProceedsRounded)}
                </strong>
              </p>
              <p className="text-[#efe7dd]/55">
                Brutto: {formatEuroRounded(sim.normal.grossProceedsRounded)} · Realisierter Gewinn:{' '}
                <strong className="text-[#efe7dd]/85">
                  {formatEuroSigned(sim.normal.realizedGainRounded)}
                </strong>
              </p>
            </div>
          </div>

          {/* Karte 2: Steuer · Nach Teildepotübertrag */}
          <div
            className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/40 p-4 flex flex-col justify-between space-y-2`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a]">
                  Steuer · Nach Teildepotübertrag
                </p>
                <InfoTooltip
                  title="Steuer nach Teildepotübertrag"
                  text="Schiebst du vorab deine ältesten Stücke steuerneutral ins Zweit-Depot, verbleiben im Erst-Depot die jüngeren Tranchen mit meist geringerem Gewinnanteil – deine heutige Steuerlast sinkt."
                />
              </div>
              <p className="mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] wb-print-ink">
                {formatEuroRounded(sim.afterTransfer.taxRounded)}
              </p>
            </div>
            <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70">
              {sim.taxStundungRounded > 0 ? (
                <>
                  <p className={`font-bold ${STATUS_POSITIVE.text}`}>
                    Stundung: +{formatEuroRounded(sim.taxStundungRounded)}
                  </p>
                  <p>
                    Netto auf Konto:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuroRounded(sim.afterTransfer.netProceedsRounded)}
                    </strong>{' '}
                    <span className="text-[#efe7dd]/55">
                      ({formatQty(sim.effectiveTransferQty)}&nbsp;Stk. im Zweit-Depot)
                    </span>
                  </p>
                </>
              ) : sim.taxStundungRounded < 0 ? (
                <>
                  <p className={`font-bold ${STATUS_CAUTION.text}`}>
                    Mehrsteuer: +{formatEuroRounded(Math.abs(sim.taxStundungRounded))}
                  </p>
                  <p className="text-[#efe7dd]/60 leading-snug">
                    {assetType === 'crypto'
                      ? 'Bei Krypto sind ältere > 1 J.-Coins steuerfrei – schiebe sie nicht weg, wenn dadurch < 1 J.-Coins verkauft werden!'
                      : 'Ältere Tranchen hatten hier einen niedrigeren Gewinn als jüngere Nachkäufe.'}
                  </p>
                </>
              ) : sim.effectiveTransferQty === 0 ? (
                <>
                  <p className="font-semibold text-[#d8a47f]">
                    Stundung: 0&nbsp;€ (0&nbsp;Stk. verschoben)
                  </p>
                  <p className="text-[#efe7dd]/60 leading-snug">
                    Trage oben z.&nbsp;B.{' '}
                    <strong className="text-[#efe7dd]">
                      {formatQty(sim.suggestedTransferQty > 0 ? sim.suggestedTransferQty : 10)}&nbsp;Stk.
                    </strong>{' '}
                    ins Zweit-Depot ein, um die Steuerstundung live zu sehen.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#efe7dd]">
                    Stundung: 0&nbsp;€
                  </p>
                  <p>
                    Netto auf Konto:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuroRounded(sim.afterTransfer.netProceedsRounded)}
                    </strong>
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Karte 3: Krypto -> Steuerfreier Anteil (> 1 J.) | Aktie/ETF -> Geschonte Alt-Gewinne */}
          {assetType === 'crypto' ? (
            <div
              className={`wb-print-bg-soft ${SURFACE_DATA} ${STATUS_POSITIVE.border} p-4 flex flex-col justify-between space-y-2`}
            >
              <div>
                <div className="flex items-center justify-between gap-1.5">
                  <p
                    className={`text-[10.5px] font-semibold uppercase tracking-wider ${STATUS_POSITIVE.text}`}
                  >
                    Steuerfreier Anteil (&gt;&nbsp;1&nbsp;J.)
                  </p>
                  <InfoTooltip
                    title="Steuerfreie Langfrist-Tranchen (§ 23 EStG)"
                    text="Gewinne aus privaten Krypto-Tranchen, zwischen deren Anschaffung und Veräußerung mehr als 1 Jahr liegt, sind unabhängig von der Höhe komplett steuerfrei."
                  />
                </div>
                <p
                  className={`mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold ${STATUS_POSITIVE.text}`}
                >
                  {formatEuroSigned(sim.activeScenario.cryptoTaxFreeGainRounded)}
                </p>
              </div>
              <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70">
                <p>
                  Steuerfrei verkauft:{' '}
                  <strong className="text-[#efe7dd]">
                    {formatQty(sim.activeScenario.cryptoTaxFreeSoldQty)} von{' '}
                    {formatQty(sim.effectiveSellQty)}&nbsp;Stk.
                  </strong>
                </p>
                <p className="text-[#efe7dd]/60">
                  Kurzfrist (&lt;&nbsp;1&nbsp;J.):{' '}
                  <strong
                    className={
                      sim.activeScenario.cryptoExceedsFreigrenze
                        ? STATUS_CAUTION.text
                        : 'text-[#efe7dd]'
                    }
                  >
                    {formatEuroSigned(sim.activeScenario.cryptoShortTermGainRounded)}
                  </strong>{' '}
                  ({sim.activeScenario.cryptoExceedsFreigrenze ? '≥ 1.000\u00a0€ !' : '< 1.000\u00a0€ ✓'})
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`wb-print-bg-soft ${SURFACE_DATA} ${STATUS_POSITIVE.border} p-4 flex flex-col justify-between space-y-2`}
            >
              <div>
                <div className="flex items-center justify-between gap-1.5">
                  <p
                    className={`text-[10.5px] font-semibold uppercase tracking-wider ${STATUS_POSITIVE.text}`}
                  >
                    Unrealisierte Gewinne (Rest)
                  </p>
                  <InfoTooltip
                    title="Noch nicht verkaufte Kursgewinne"
                    text="Summe der Buchgewinne in deinen unverkauften Stücken (Erst-Depot + Zweit-Depot). Jeder heute nicht versteuerte Euro Gewinn arbeitet im Depot weiter für deinen Zinseszins."
                  />
                </div>
                <p
                  className={`mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold ${STATUS_POSITIVE.text}`}
                >
                  {formatEuroSigned(sim.activeScenario.remainingUnrealizedGainRounded)}
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55">
                  noch nicht verkauft · Erst- &amp; Zweit-Depot
                </p>
              </div>
              <div className="space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-[#efe7dd]/70">
                <p>
                  Zweit-Depot:{' '}
                  <strong className="text-[#d8a47f]">
                    {formatQty(sim.activeScenario.transferredQtyTotal)}&nbsp;Stk.
                  </strong>{' '}
                  · Erst-Depot Rest:{' '}
                  <strong className="text-[#efe7dd]">
                    {formatQty(sim.activeScenario.keptQtyTotal)}&nbsp;Stk.
                  </strong>
                </p>
                <p className="text-[#efe7dd]/55">
                  Realisierter Gewinn heute:{' '}
                  <strong className="text-[#efe7dd]/85">
                    {formatEuroSigned(sim.activeScenario.realizedGainRounded)}
                  </strong>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Verlust-Fall Hinweis */}
        {sim.activeScenario.realizedGainTotal < -0.01 && (
          <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed tabular-nums ${STATUS_HINT.box}`}>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d8a47f]" />
            <span>
              <strong>
                Realisierter Verlust ({formatEuroSigned(sim.activeScenario.realizedGainRounded)}) → Steuer: 0&nbsp;€:
              </strong>{' '}
              {assetType === 'crypto'
                ? 'Kurzfrist-Verluste (< 1 J.) sind nur mit anderen §-23-Gewinnen verrechenbar; Verluste nach > 1 J. Haltedauer verfallen steuerlich.'
                : `Realisierter Verlust → fließt in den passenden Verlusttopf (${
                    assetType === 'stock' ? 'Aktien' : 'Sonstiges, bei Aktien-ETF nach 30\u00a0% Teilfr.'
                  }).`}
            </span>
          </div>
        )}

        {/* 2. SVG-Tranchen-Balkenchart mit HTML-Achsen */}
        <div id="lot-tranche-chart" className="space-y-3 pt-1 scroll-mt-28">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a]" />
                <span>Verkauft (FIFO)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#d8a47f]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#d8a47f]" />
                <span>
                  {assetType === 'crypto'
                    ? 'Auf Zweit-Wallet geschoben'
                    : 'Ins Zweit-Depot geschoben'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#7ab093]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#7ab093]" />
                <span>Im Depot geblieben</span>
              </span>
            </div>

            <span className="text-[#efe7dd]/65 tabular-nums">
              Aktive Ansicht:{' '}
              <strong className="text-[#efe7dd]">
                {sim.effectiveTransferQty > 0
                  ? `Mit Teildepotübertrag (${formatQty(sim.effectiveTransferQty)}\u00a0Stk. verschoben)`
                  : 'Normal-FIFO (0\u00a0Stk. verschoben)'}
              </strong>
            </span>
          </div>

          {/* Kompakte Wert-/Stück-Labels über den Balken */}
          <div className="flex items-end gap-2">
            <div className="w-14 sm:w-16 shrink-0" />
            <div
              className="grid flex-1 min-w-0 gap-1 text-center text-[10px] leading-tight tabular-nums"
              style={{
                gridTemplateColumns: `repeat(${Math.max(
                  1,
                  sim.activeScenario.rows.length
                )}, minmax(0, 1fr))`,
              }}
            >
              {sim.activeScenario.rows.map((r) => (
                <div key={`top-${r.lot.id}`} className="min-w-0 truncate">
                  <span className="hidden sm:block font-semibold text-[#efe7dd]/85 truncate">
                    {formatEuroRounded(r.lot.valueToday)}
                  </span>
                  <span className="hidden sm:block text-[9.5px] text-[#efe7dd]/50 truncate">
                    {formatQty(r.lot.quantity)}&nbsp;Stk.
                  </span>
                  <span className="sm:hidden block text-[9px] text-[#efe7dd]/70 truncate">
                    {formatQty(r.lot.quantity)}&nbsp;Stk.
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-stretch gap-2">
            {/* HTML-Y-Achse */}
            <div className="flex w-14 sm:w-16 shrink-0 flex-col justify-between py-1 text-right text-[10px] text-[#efe7dd]/60 tabular-nums">
              {[...sim.yAxis.ticks].reverse().map((tick) => (
                <span key={tick} className="leading-none">
                  {formatAxisEuro(tick)}
                </span>
              ))}
            </div>

            {/* SVG-Balkenfläche */}
            <div
              className="relative flex-1 h-44 sm:h-52 min-w-0"
              onMouseLeave={() => setHoveredLotId(null)}
            >
              <svg
                viewBox="0 0 600 176"
                preserveAspectRatio="none"
                className="block h-full w-full"
                role="img"
                aria-label="Tranchen-für-Tranchen-Aufteilung in Verkauft, Zweit-Depot und Im Depot geblieben"
              >
                {sim.yAxis.ticks.map((tick) => {
                  const y = 166 - (tick / sim.yAxis.max) * 158;
                  return (
                    <line
                      key={tick}
                      x1={0}
                      x2={600}
                      y1={y}
                      y2={y}
                      stroke="rgba(255,255,255,0.07)"
                      strokeWidth={1}
                    />
                  );
                })}

                {sim.activeScenario.rows.map((row, idx) => {
                  const count = Math.max(1, sim.activeScenario.rows.length);
                  const slot = 600 / count;
                  const bw = Math.min(86, Math.max(10, slot * 0.56));
                  const bx = idx * slot + (slot - bw) / 2;

                  const transferredH = (row.transferredValue / sim.yAxis.max) * 158;
                  const soldH = (row.soldProceeds / sim.yAxis.max) * 158;
                  const keptH = (row.keptValue / sim.yAxis.max) * 158;
                  const totalH = transferredH + soldH + keptH;

                  const isFocused = activeFocusLotId === row.lot.id;
                  const yKept = 166 - keptH;
                  const ySold = yKept - soldH;
                  const yTransferred = ySold - transferredH;

                  return (
                    <g
                      key={row.lot.id}
                      onMouseEnter={() => setHoveredLotId(row.lot.id)}
                      onClick={() =>
                        setPinnedLotId((prev) =>
                          prev === row.lot.id ? null : row.lot.id
                        )
                      }
                      className="cursor-pointer"
                    >
                      {isFocused && (
                        <rect
                          x={idx * slot + 2}
                          y={2}
                          width={Math.max(4, slot - 4)}
                          height={166}
                          rx={4}
                          fill="rgba(224,147,122,0.10)"
                        />
                      )}

                      {/* Unten: Im Depot geblieben (Salbei #7ab093) */}
                      {keptH > 0.2 && (
                        <rect
                          x={bx}
                          y={yKept}
                          width={bw}
                          height={keptH}
                          fill="#7ab093"
                          opacity={isFocused ? 0.96 : 0.76}
                        />
                      )}

                      {/* Mitte: Verkauft nach FIFO (Kupfer #e0937a) */}
                      {soldH > 0.2 && (
                        <rect
                          x={bx}
                          y={ySold}
                          width={bw}
                          height={soldH}
                          fill="#e0937a"
                          opacity={isFocused ? 1 : 0.9}
                        />
                      )}

                      {/* Oben: Ins Zweit-Depot geschoben (Champagner-Bronze #d8a47f) */}
                      {transferredH > 0.2 && (
                        <rect
                          x={bx}
                          y={yTransferred}
                          width={bw}
                          height={transferredH}
                          fill="#d8a47f"
                          opacity={isFocused ? 1 : 0.88}
                        />
                      )}

                      {isFocused && totalH > 0.5 && (
                        <rect
                          x={bx - 1}
                          y={Math.max(2, 166 - totalH - 1)}
                          width={bw + 2}
                          height={totalH + 2}
                          fill="none"
                          stroke="#efe7dd"
                          strokeWidth={1.3}
                        />
                      )}

                      <rect
                        x={idx * slot}
                        y={0}
                        width={slot}
                        height={176}
                        fill="transparent"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* HTML-X-Achsen-Labels pro Tranche */}
          <div className="flex items-start gap-2">
            <div className="w-14 sm:w-16 shrink-0" />
            <div
              className="grid flex-1 min-w-0 gap-1 text-center text-[10px] text-[#efe7dd]/65 tabular-nums"
              style={{
                gridTemplateColumns: `repeat(${Math.max(
                  1,
                  sim.activeScenario.rows.length
                )}, minmax(0, 1fr))`,
              }}
            >
              {sim.activeScenario.rows.map((r) => {
                const yearShort = r.lot.purchaseDate.slice(0, 4);
                const isFocused = activeFocusLotId === r.lot.id;
                return (
                  <button
                    key={r.lot.id}
                    type="button"
                    onClick={() =>
                      setPinnedLotId((prev) =>
                        prev === r.lot.id ? null : r.lot.id
                      )
                    }
                    className={`min-h-[44px] truncate rounded-lg px-1 py-1 transition cursor-pointer ${
                      isFocused
                        ? 'bg-[#e0937a]/15 font-semibold text-[#efe7dd]'
                        : 'hover:text-[#efe7dd]'
                    }`}
                    title={`FIFO #${r.lot.fifoRank} · ${formatDateDE(r.lot.purchaseDate)} · ${r.lot.label}`}
                  >
                    <span className="hidden sm:block truncate">
                      #{r.lot.fifoRank} · {yearShort}
                    </span>
                    <span className="sm:hidden block truncate">
                      #{r.lot.fifoRank}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fokus-Zeile */}
          {focusedRow && (
            <div className={`${SURFACE_LEDGER} px-3.5 py-3 text-xs tabular-nums`}>
              {/* Mobil (< lg): 2 saubere Zeilen ohne verwaistes | + Pills darunter */}
              <div className="lg:hidden print:hidden space-y-2">
                <div className="space-y-0.5">
                  <p className="font-bold text-[#e0937a]">
                    FIFO #{focusedRow.lot.fifoRank} · {formatDateDE(focusedRow.lot.purchaseDate)}
                  </p>
                  <p className="text-[11px] text-[#efe7dd]/70 leading-snug">
                    {focusedRow.lot.label} · Kurs{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuroUnitPrice(focusedRow.lot.buyPrice)}
                    </strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                      focusedRow.soldQty <= 1e-6
                        ? 'border-white/10 bg-[#1a1817] text-[#efe7dd]/60'
                        : focusedRow.realizedGain < -0.01
                          ? STATUS_CAUTION.pill
                          : STATUS_POSITIVE.pill
                    }`}
                  >
                    {focusedRow.realizedGain < -0.01
                      ? `Verlust: ${formatEuroSigned(focusedRow.realizedGain)}`
                      : `Gewinn: ${formatEuroSigned(focusedRow.realizedGain)}`}
                  </span>
                  <span className="rounded-full border border-white/15 bg-[#1a1817] px-2.5 py-0.5 font-semibold text-[#efe7dd]">
                    Steuer: {formatEuroRounded(focusedRow.taxShareRounded)}
                  </span>
                  <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2.5 py-0.5 font-semibold text-[#e0937a]">
                    Verkauft: {formatQty(focusedRow.soldQty)}&nbsp;Stk.
                  </span>
                  {focusedRow.transferredQty > 0 && (
                    <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${STATUS_HINT.pill}`}>
                      Zweit-Depot: {formatQty(focusedRow.transferredQty)}&nbsp;Stk.
                    </span>
                  )}
                  {focusedRow.keptQty > 0 && (
                    <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${STATUS_POSITIVE.pill}`}>
                      Im Depot: {formatQty(focusedRow.keptQty)}&nbsp;Stk.
                    </span>
                  )}
                </div>
              </div>

              {/* Desktop (lg+) & Druck: unverändert */}
              <div className="hidden lg:flex print:flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-bold text-[#e0937a]">
                    FIFO #{focusedRow.lot.fifoRank} · {formatDateDE(focusedRow.lot.purchaseDate)}
                  </span>
                  <span className="text-[#efe7dd]/70">{focusedRow.lot.label}</span>
                  <span className="text-[#efe7dd]/30">|</span>
                  <span className="text-[#efe7dd]/80">
                    Kaufkurs:{' '}
                    <strong className="text-[#efe7dd]">
                      {formatEuroUnitPrice(focusedRow.lot.buyPrice)}
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                      focusedRow.soldQty <= 1e-6
                        ? 'border-white/10 bg-[#1a1817] text-[#efe7dd]/60'
                        : focusedRow.realizedGain < -0.01
                          ? STATUS_CAUTION.pill
                          : STATUS_POSITIVE.pill
                    }`}
                  >
                    {focusedRow.realizedGain < -0.01
                      ? `Verlust: ${formatEuroSigned(focusedRow.realizedGain)}`
                      : `Gewinn: ${formatEuroSigned(focusedRow.realizedGain)}`}
                  </span>
                  <span className="rounded-full border border-white/15 bg-[#1a1817] px-2.5 py-0.5 font-semibold text-[#efe7dd]">
                    Steuer: {formatEuroRounded(focusedRow.taxShareRounded)}
                  </span>
                  <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2.5 py-0.5 font-semibold text-[#e0937a]">
                    Verkauft: {formatQty(focusedRow.soldQty)}&nbsp;Stk.
                  </span>
                  {focusedRow.transferredQty > 0 && (
                    <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${STATUS_HINT.pill}`}>
                      Zweit-Depot: {formatQty(focusedRow.transferredQty)}&nbsp;Stk.
                    </span>
                  )}
                  {focusedRow.keptQty > 0 && (
                    <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${STATUS_POSITIVE.pill}`}>
                      Im Depot: {formatQty(focusedRow.keptQty)}&nbsp;Stk.
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Exakte Tranchen-für-Tranchen-Abrechnungs-Tabelle mit lückenlosen (i)-Spalten */}
        <div className="space-y-2.5 border-t border-white/[0.09] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#efe7dd]/85">
                Tranchen-für-Tranchen-Abrechnung (FIFO-Reihenfolge)
              </h4>
              <InfoTooltip
                title="Wie liest man die Abrechnung?"
                text="Zeigt in exakter FIFO-Reihenfolge (älteste Tranche oben), wie sich jede Kauf-Tranche auf Zweit-Depot-Übertrag, Verkauf und Restbestand aufteilt – inklusive Gewinn und Steueranteil."
              />
            </div>
            <span className="text-[11px] text-[#efe7dd]/60 tabular-nums">
              Verkaufskurs: {formatEuroUnitPrice(currentPrice)} je Stück
            </span>
          </div>

          {/* Mobil (< md): kompakte Tranchen-Karten ohne horizontales Scrollen */}
          <div className="md:hidden rounded-xl border border-white/[0.08] bg-[#121110] divide-y divide-white/[0.06] text-xs tabular-nums">
            {sim.activeScenario.rows.map((r) => {
              const isSold = r.soldQty > 1e-6;
              const isTransferred = r.transferredQty > 1e-6;
              return (
                <div
                  key={r.lot.id}
                  className={`px-3.5 py-2.5 space-y-1 ${
                    isSold
                      ? 'bg-[#e0937a]/[0.05]'
                      : isTransferred
                        ? 'bg-[#d8a47f]/[0.04]'
                        : ''
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#efe7dd]">
                      #{r.lot.fifoRank} · {formatDateDE(r.lot.purchaseDate)}
                    </span>
                    <span className="font-bold whitespace-nowrap">
                      {!isSold ? (
                        <span className="text-[#efe7dd]/45 font-medium">0&nbsp;€ Steuer</span>
                      ) : assetType === 'crypto' && r.lot.cryptoHolding.isTaxFree ? (
                        <span className={STATUS_POSITIVE.text}>0&nbsp;€ frei</span>
                      ) : (
                        <span className="text-[#efe7dd]">
                          {formatEuroRounded(r.taxShareRounded)} Steuer
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#efe7dd]/60 leading-snug">
                    {r.lot.label} · {formatQty(r.lot.quantity)}&nbsp;Stk. à{' '}
                    {formatEuroUnitPrice(r.lot.buyPrice)}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#efe7dd]/70">
                    <span>
                      Verkauft:{' '}
                      <strong className={isSold ? 'text-[#e0937a]' : 'text-[#efe7dd]/45 font-normal'}>
                        {isSold
                          ? `${formatQty(r.soldQty)}\u00a0Stk. (${formatEuroRounded(r.soldProceeds)})`
                          : '0\u00a0Stk.'}
                      </strong>
                    </span>
                    {isTransferred && (
                      <span>
                        Übertr.:{' '}
                        <strong className="text-[#d8a47f]">
                          {formatQty(r.transferredQty)}{'\u00a0'}Stk.
                        </strong>
                      </span>
                    )}
                    <span>
                      Depot:{' '}
                      <strong className={r.keptQty > 1e-6 ? 'text-[#7ab093]' : 'text-[#efe7dd]/45 font-normal'}>
                        {formatQty(r.keptQty)}{'\u00a0'}Stk.
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121110] [scrollbar-color:rgba(224,147,122,0.35)_#121110] [scrollbar-width:thin]">
            <table className="w-full lg:table-fixed border-collapse text-[11.5px] sm:text-xs tabular-nums">
              <thead>
                <tr className="border-b border-white/[0.08] text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                  <th className="py-2.5 pl-3 pr-2 font-semibold lg:w-[29%]">
                    <span className="inline-flex items-center gap-1">
                      <span>Tranche &amp; Datum</span>
                      <InfoTooltip
                        title="Tranche & Kaufdatum"
                        text="Chronologische FIFO-Reihenfolge nach Kaufdatum: Die älteste Tranche (#1) wird beim Übertrag oder Verkauf gesetzlich immer zuerst herangezogen."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold text-[#e0937a] lg:w-[15%]">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Verkauft</span>
                      <InfoTooltip
                        title="Verkauft (FIFO)"
                        text="Stückzahl und Brutto-Erlös der Anteile aus dieser Tranche, die beim Verkauf im Erst-Depot tatsächlich veräußert werden."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold text-[#d8a47f] lg:w-[15%]">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Zweit-Depot</span>
                      <InfoTooltip
                        title="Ins Zweit-Depot geschoben"
                        text="Vor dem Verkauf steuerneutral übertragene Alt-Stücke. Sie entgehen dem heutigen Verkauf und arbeiten im Zweit-Depot unversteuert weiter."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold text-[#7ab093] lg:w-[15%]">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Im Depot</span>
                      <InfoTooltip
                        title="Im Depot geblieben"
                        text="Unverkaufte Anteile dieser Tranche, die nach dem Teilverkauf weiterhin im Erst-Depot verbleiben."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold lg:w-[13%]">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Gewinn</span>
                      <InfoTooltip
                        title="Realisierter Veräußerungsgewinn"
                        text="Verkaufserlös minus Anschaffungskosten der verkauften Stücke dieser Tranche (vor Teilfreistellung bzw. Haltefrist-Prüfung)."
                      />
                    </span>
                  </th>
                  <th className="py-2.5 pl-2 pr-3 text-right font-semibold lg:w-[13%]">
                    <span className="inline-flex items-center justify-end gap-1">
                      <span>Steuer-Anteil</span>
                      <InfoTooltip
                        title="Steuer-Anteil der Tranche"
                        text="Auf diese Tranche entfallende Steuer unter Berücksichtigung von Teilfreistellung (Aktien-ETF: 30 %) bzw. 1-Jahres-Haltefrist und 1.000-€-Freigrenze bei Krypto."
                      />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {sim.activeScenario.rows.map((r) => {
                  const isSold = r.soldQty > 1e-6;
                  const isTransferred = r.transferredQty > 1e-6;
                  return (
                    <tr
                      key={r.lot.id}
                      className={
                        isSold
                          ? 'bg-[#e0937a]/[0.05]'
                          : isTransferred
                            ? 'bg-[#d8a47f]/[0.04]'
                            : ''
                      }
                    >
                      <td className="py-2.5 pl-3 pr-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                            #{r.lot.fifoRank} · {formatDateDE(r.lot.purchaseDate)}
                          </span>
                          {assetType === 'crypto' && (
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${
                                r.lot.cryptoHolding.isTaxFree
                                  ? STATUS_POSITIVE.pill
                                  : STATUS_HINT.pill
                              }`}
                            >
                              {r.lot.cryptoHolding.isTaxFree
                                ? '> 1\u00a0J. ✓'
                                : `< 1\u00a0J. (${r.lot.cryptoHolding.remainingDays}\u00a0T.)`}
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-[#efe7dd]/55 truncate" title={`${r.lot.label} · ${formatQty(r.lot.quantity)} Stk. à ${formatEuroUnitPrice(r.lot.buyPrice)}`}>
                          {r.lot.label} · {formatQty(r.lot.quantity)}&nbsp;Stk. à{' '}
                          {formatEuroUnitPrice(r.lot.buyPrice)}
                        </div>
                      </td>

                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {isSold ? (
                          <div>
                            <span className="block font-semibold text-[#e0937a]">
                              {formatQty(r.soldQty)}&nbsp;Stk.
                            </span>
                            <span className="block text-[10px] text-[#efe7dd]/55">
                              {formatEuroRounded(r.soldProceeds)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#efe7dd]/40">0&nbsp;Stk.</span>
                        )}
                      </td>

                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {isTransferred ? (
                          <div>
                            <span className="block font-semibold text-[#d8a47f]">
                              {formatQty(r.transferredQty)}&nbsp;Stk.
                            </span>
                            <span className="block text-[10px] text-[#efe7dd]/55">
                              {formatEuroRounded(r.transferredValue)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#efe7dd]/40">0&nbsp;Stk.</span>
                        )}
                      </td>

                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {r.keptQty > 1e-6 ? (
                          <div>
                            <span className="block font-semibold text-[#7ab093]">
                              {formatQty(r.keptQty)}&nbsp;Stk.
                            </span>
                            <span className="block text-[10px] text-[#efe7dd]/55">
                              {formatEuroRounded(r.keptValue)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#efe7dd]/40">0&nbsp;Stk.</span>
                        )}
                      </td>

                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        {isSold ? (
                          <span
                            className={`font-medium ${
                              r.realizedGain > 0
                                ? 'text-[#efe7dd]'
                                : r.realizedGain < 0
                                  ? STATUS_CAUTION.text
                                  : 'text-[#efe7dd]/60'
                            }`}
                          >
                            {formatEuroSigned(r.realizedGain)}
                          </span>
                        ) : (
                          <span className="text-[#efe7dd]/40">0&nbsp;€</span>
                        )}
                      </td>

                      <td className="py-2.5 pl-2 pr-3 text-right font-semibold whitespace-nowrap">
                        {!isSold ? (
                          <span className="text-[#efe7dd]/40">0&nbsp;€</span>
                        ) : assetType === 'crypto' && r.lot.cryptoHolding.isTaxFree ? (
                          <span className={STATUS_POSITIVE.text}>
                            0&nbsp;€ <span className="hidden sm:inline font-normal text-[10px]">frei</span>
                          </span>
                        ) : (
                          <span className="text-[#efe7dd]">
                            {formatEuroRounded(r.taxShareRounded)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-white/[0.10] bg-[#161413] font-semibold text-[#efe7dd]">
                  <td className="py-2.5 pl-3 pr-2 whitespace-nowrap">
                    Gesamt ({formatQty(sim.totalQty)}&nbsp;Stk.)
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#e0937a] whitespace-nowrap">
                    <span className="block">{formatQty(sim.activeScenario.soldQtyTotal)}&nbsp;Stk.</span>
                    <span className="block text-[10px] font-normal text-[#efe7dd]/60">
                      {formatEuroRounded(sim.activeScenario.grossProceedsRounded)}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#d8a47f] whitespace-nowrap">
                    {formatQty(sim.activeScenario.transferredQtyTotal)}&nbsp;Stk.
                  </td>
                  <td className="py-2.5 px-2 text-right text-[#7ab093] whitespace-nowrap">
                    {formatQty(sim.activeScenario.keptQtyTotal)}&nbsp;Stk.
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap">
                    {formatEuroSigned(sim.activeScenario.realizedGainRounded)}
                  </td>
                  <td className="py-2.5 pl-2 pr-3 text-right text-[#e0937a] whitespace-nowrap">
                    {formatEuroRounded(sim.activeScenario.taxRounded)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* 4. Praxis-Hinweise zu Aktien/ETF & Krypto + Rechtliche Einordnung */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 border-t border-white/[0.09] pt-5 text-xs leading-relaxed">
          {/* Aktien & ETFs: auf < lg offen wenn aktiv, sonst eingeklappt */}
          <div className={assetType === 'crypto' ? 'order-2 lg:order-none' : 'order-1 lg:order-none'}>
            {assetType === 'crypto' && (
              <button
                type="button"
                aria-expanded={otherRuleOpenMobile}
                onClick={() => setOtherRuleOpenMobile((prev) => !prev)}
                className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#141312] px-3.5 py-2 text-left text-xs font-semibold text-[#efe7dd]/80 transition hover:border-[#e0937a]/40 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 min-w-0 truncate">
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Hinweis für Aktien &amp; ETFs</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
                    otherRuleOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                  }`}
                />
              </button>
            )}
            <div
              className={`${
                assetType === 'crypto'
                  ? otherRuleOpenMobile
                    ? 'mt-2 flex'
                    : 'hidden lg:flex print:flex'
                  : 'flex'
              } items-start gap-2.5 rounded-xl border p-3.5 ${
                assetType !== 'crypto'
                  ? `${STATUS_HINT.box}`
                  : 'border-white/[0.08] bg-[#141312] text-[#efe7dd]/75'
              }`}
            >
              <ArrowLeftRight className="mt-0.5 h-4 w-4 shrink-0 text-[#e0937a]" />
              <div>
                <p className="font-semibold text-[#efe7dd] mb-0.5">
                  Praxis-Regel · Aktien &amp; ETFs
                </p>
                <p className="text-[#efe7dd]/80">
                  FIFO gilt pro Depot und pro ISIN. Vor einem Teildepotübertrag immer prüfen, dass beide Depots auf denselben Inhaber laufen (unentgeltlicher Übertrag ohne Gläubigerwechsel).
                </p>
              </div>
            </div>
          </div>

          {/* Krypto: auf < lg offen wenn aktiv, sonst eingeklappt */}
          <div className={assetType === 'crypto' ? 'order-1 lg:order-none' : 'order-2 lg:order-none'}>
            {assetType !== 'crypto' && (
              <button
                type="button"
                aria-expanded={otherRuleOpenMobile}
                onClick={() => setOtherRuleOpenMobile((prev) => !prev)}
                className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#141312] px-3.5 py-2 text-left text-xs font-semibold text-[#efe7dd]/80 transition hover:border-[#e0937a]/40 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 min-w-0 truncate">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Hinweis für Krypto (§&nbsp;23 EStG)</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
                    otherRuleOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                  }`}
                />
              </button>
            )}
            <div
              className={`${
                assetType !== 'crypto'
                  ? otherRuleOpenMobile
                    ? 'mt-2 flex'
                    : 'hidden lg:flex print:flex'
                  : 'flex'
              } items-start gap-2.5 rounded-xl border p-3.5 ${
                assetType === 'crypto'
                  ? `${STATUS_HINT.box}`
                  : 'border-white/[0.08] bg-[#141312] text-[#efe7dd]/75'
              }`}
            >
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#e0937a]" />
              <div>
                <p className="font-semibold text-[#efe7dd] mb-0.5">
                  Tipp · Krypto (§&nbsp;23 EStG)
                </p>
                <p className="text-[#efe7dd]/80">
                  <strong className="text-[#efe7dd]">Wallet-FIFO-Prinzip:</strong> Trenne Langfrist-Coins (&gt;&nbsp;1&nbsp;J.) und Trading-Coins auf verschiedenen Wallets/Konten — so dokumentierst du sauber, welche Tranche du verkaufst!
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-white/[0.08] pt-3.5 text-[11px] leading-relaxed text-[#efe7dd]/55">
          {/* Mobil (< lg): hinter 1 schlanker Zeile einklappbar (analog Sparplan-Splitting) */}
          <div className="lg:hidden print:hidden">
            <button
              type="button"
              aria-expanded={vpHintOpenMobile}
              onClick={() => setVpHintOpenMobile((prev) => !prev)}
              className="wb-no-print flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121110] px-3 py-2 text-left text-[11.5px] font-semibold text-[#efe7dd]/85 transition hover:border-[#e0937a]/40 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                <span>Hinweis zur Vorabpauschale</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform ${
                  vpHintOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
                }`}
              />
            </button>
            {vpHintOpenMobile && (
              <p className="mt-2 px-1 text-[11.5px] leading-relaxed text-[#efe7dd]/70">
                Bei Aktien-ETFs werden früher bereits versteuerte Vorabpauschalen beim tatsächlichen Verkauf durch die depotführende Bank automatisch vom Veräußerungsgewinn abgezogen (§&nbsp;19 InvStG).
              </p>
            )}
          </div>
          {/* Desktop (lg+) & Druck: unverändert */}
          <p className="hidden lg:flex print:flex items-start gap-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
            <span>
              Bei Aktien-ETFs werden früher bereits versteuerte Vorabpauschalen beim tatsächlichen Verkauf durch die depotführende Bank automatisch vom Veräußerungsgewinn abgezogen (§&nbsp;19 InvStG).
            </span>
          </p>
          <p className="wb-print-muted flex items-start gap-2">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
            <span>
              Ohne Kauf-/Verkaufsgebühren (Gebühren mindern den steuerpflichtigen Gewinn in der Bankabrechnung leicht). Unverbindliche steuerliche Modellrechnung zur allgemeinen Finanzbildung (Stand 12/2026) – ersetzt keine Steuerberatung; verbindlich ist die Abrechnung deiner depotführenden Bank bzw. deines Steuerberaters.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

const cryptoPersonalRatePctSafe = (raw: number | undefined): number =>
  typeof raw === 'number' && Number.isFinite(raw) ? clamp(Math.round(raw), 0, 50) : 35;

export default LotFifoCalculator;
