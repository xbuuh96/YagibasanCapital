import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Lock,
  Plus,
  Trash2,
  X,
  Check,
  TrendingDown,
} from 'lucide-react';
import { SURFACE_CONTROL, STATUS_CAUTION } from './dashboardTheme';
import { OptimisticReturnHint } from './MobileTabHelpers';
import { QuietSelect } from './QuietSelect';
import {
  isAnySyncedWealthItem,
  isImmoSyncedWealthItem,
} from './realEstateSync';
import type { ImmoSyncConflictItem } from './realEstateSync';

export type WealthGroup =
  | 'notgroschen'
  | 'reserve'
  | 'etfs'
  | 'einzelaktien'
  | 'krypto'
  | 'edelmetalle'
  | 'immobilie'
  | 'schuld';

export type PositiveWealthGroup =
  | 'notgroschen'
  | 'reserve'
  | 'etfs'
  | 'einzelaktien'
  | 'krypto';

export interface WealthItem {
  id: string;
  name: string;
  group: WealthGroup;
  amount: number;
  expectedReturn: number;
  color: string;
  note?: string;
  syncDistPolicy?: 'acc' | 'dist' | 'none';
  syncDividendYieldPct?: number;
  syncAnnualDividendEuro?: number;
  /** true, wenn der Nutzer die Modell-Rendite dieser Sync-Zeile manuell in Tab 01 angepasst hat. */
  userExpectedReturnOverride?: boolean;
}

export const WEALTH_COLORS: readonly string[] = [
  '#efe7dd',
  '#c9bfb3',
  '#a89b8d',
  '#e0937a',
  '#c47a63',
  '#d4b37e',
  '#c9b27e',
  '#8c6d53',
];

export function migrateLegacyWealthGroup(
  rawGroup: string
): PositiveWealthGroup | 'schuld' {
  if (rawGroup === 'weltEtf') return 'etfs';
  if (rawGroup === 'cashflow') return 'einzelaktien';
  if (rawGroup === 'satelliten') return 'krypto';
  if (rawGroup === 'edelmetalle') return 'etfs';
  if (
    rawGroup === 'notgroschen' ||
    rawGroup === 'reserve' ||
    rawGroup === 'etfs' ||
    rawGroup === 'einzelaktien' ||
    rawGroup === 'krypto' ||
    rawGroup === 'schuld'
  ) {
    return rawGroup;
  }
  return 'etfs';
}

export function migrateWealthItem(item: WealthItem): WealthItem {
  const rawGrp = String(item.group);
  const nextGroup: WealthGroup =
    rawGrp === 'edelmetalle'
      ? 'edelmetalle'
      : rawGrp === 'immobilie'
        ? 'immobilie'
        : migrateLegacyWealthGroup(rawGrp);
  const rawName = typeof item.name === 'string' ? item.name : '';
  const nextName =
    rawName.trim() === 'Kurzfrist-Reserve' ? 'Investitions-Reserve' : rawName;
  return {
    ...item,
    group: nextGroup,
    name: nextName,
  };
}

export const WEALTH_GROUP_META: Record<
  WealthGroup,
  { label: string; shortLabel: string; explanation: string; isLiquid: boolean; isGrowth: boolean }
> = {
  notgroschen: {
    label: 'Tagesgeld (Notgroschen)',
    shortLabel: 'Sicher',
    explanation:
      'Dein unantastbarer Notgroschen muss sofort und ohne Kursrisiko verfügbar sein (z. B. separates Tagesgeldkonto). Im Plan rechnen wir konservativ mit 0,0 % – Zinsen sind ein Bonus gegen Inflation.',
    isLiquid: true,
    isGrowth: false,
  },
  reserve: {
    label: 'Investitions-Reserve',
    shortLabel: 'Geparkt',
    explanation:
      'Bewusst geparktes Kapital für geplante Anschaffungen oder Nachkäufe – getrennt vom Notgroschen. Darf auf einem Tagesgeld- oder Geldmarktkonto Zinsen bringen (aktuellen Bankzins einfach selbst eintragen).',
    isLiquid: true,
    isGrowth: false,
  },
  etfs: {
    label: 'ETFs',
    shortLabel: 'ETF',
    explanation:
      'Dein breiter Wachstumsmotor über Tausende Unternehmen weltweit – die stabile Basis für langfristigen Vermögensaufbau.',
    isLiquid: false,
    isGrowth: true,
  },
  einzelaktien: {
    label: 'Einzelaktien',
    shortLabel: 'Aktien',
    explanation:
      'Gezielte Beteiligungen an einzelnen Unternehmen. Schwankungen sind deutlich höher als bei breiten ETFs; die erwartete Rendite ist eine frei anpassbare Modellannahme.',
    isLiquid: false,
    isGrowth: true,
  },
  krypto: {
    label: 'Krypto',
    shortLabel: 'Krypto · sehr volatil',
    explanation:
      'Digitale Assets wie Bitcoin. Sehr hohe Kursschwankungen bis hin zu starken Rückgängen – deutlich riskanter als breite ETFs; die erwartete Rendite ist eine frei anpassbare Modellannahme.',
    isLiquid: false,
    isGrowth: true,
  },
  edelmetalle: {
    label: 'Edelmetalle (Gold & Silber)',
    shortLabel: 'Edelmetalle',
    explanation:
      'Physisches Gold, Silber oder besicherte Edelmetall-Bestände als ruhiger Sachwert-Baustein (strikt getrennt von Krypto). Konservative Modellannahme ohne laufende Zinsen oder Dividenden.',
    isLiquid: false,
    isGrowth: true,
  },
  immobilie: {
    label: 'Immobilie / Sachwert',
    shortLabel: 'Immobilie',
    explanation:
      'Verkehrswert oder Eigenkapitalanteil einer Immobilie als eigener Sachwert-Baustein — getrennt von Einzelaktien und Börsen-Crash-Faktoren.',
    isLiquid: false,
    isGrowth: true,
  },
  schuld: {
    label: 'Schulden',
    shortLabel: 'Schuld',
    explanation:
      'Offene Kredite oder Verbindlichkeiten. Sie werden automatisch von deinem Vermögen abgezogen; hohe Kreditzinsen lohnen sich oft zuerst zu tilgen.',
    isLiquid: false,
    isGrowth: false,
  },
};

export const DEFAULT_WEALTH_ITEMS: WealthItem[] = [
  {
    id: 'wi-notgroschen',
    name: 'Tagesgeld (Notgroschen)',
    group: 'notgroschen',
    amount: 4500,
    expectedReturn: 0.0,
    color: '#efe7dd',
    note: '',
  },
  {
    id: 'wi-reserve',
    name: 'Investitions-Reserve',
    group: 'reserve',
    amount: 3000,
    expectedReturn: 1.5,
    color: '#a89b8d',
    note: '',
  },
  {
    id: 'wi-etfs',
    name: 'ETFs',
    group: 'etfs',
    amount: 15000,
    expectedReturn: 7.0,
    color: '#e0937a',
    note: '',
  },
  {
    id: 'wi-einzelaktien',
    name: 'Einzelaktien',
    group: 'einzelaktien',
    amount: 4500,
    expectedReturn: 7.5,
    color: '#c47a63',
    note: '',
  },
  {
    id: 'wi-krypto',
    name: 'Krypto (z. B. Bitcoin)',
    group: 'krypto',
    amount: 3000,
    expectedReturn: 8.0,
    color: '#d4b37e',
    note: '',
  },
];

const TEMPLATES: readonly {
  id: string;
  label: string;
  name: string;
  group: WealthGroup;
  defaultReturn: number;
  defaultAmount: number;
  color: string;
}[] = [
  { id: 'tagesgeld', label: 'Tagesgeld', name: 'Tagesgeld-Konto', group: 'notgroschen', defaultReturn: 0.0, defaultAmount: 3000, color: '#efe7dd' },
  { id: 'festgeld', label: 'Investitions-Reserve', name: 'Investitions-Reserve', group: 'reserve', defaultReturn: 1.5, defaultAmount: 5000, color: '#a89b8d' },
  { id: 'welt-etf', label: 'ETF', name: 'ETFs', group: 'etfs', defaultReturn: 7.0, defaultAmount: 5000, color: '#e0937a' },
  { id: 'aktien', label: 'Einzelaktien', name: 'Einzelaktien', group: 'einzelaktien', defaultReturn: 7.5, defaultAmount: 2500, color: '#c47a63' },
  { id: 'krypto', label: 'Krypto (z. B. Bitcoin)', name: 'Krypto (z. B. Bitcoin)', group: 'krypto', defaultReturn: 8.0, defaultAmount: 2000, color: '#d4b37e' },
  { id: 'gold', label: 'Gold / Edelmetalle', name: 'Gold & Edelmetalle', group: 'edelmetalle', defaultReturn: 2.0, defaultAmount: 3000, color: '#c9b27e' },
  { id: 'immo', label: 'Immobilie', name: 'Immobilie (Wertanteil)', group: 'immobilie', defaultReturn: 3.5, defaultAmount: 50000, color: '#8c6d53' },
  { id: 'altersvorsorge', label: 'Altersvorsorge', name: 'Altersvorsorge', group: 'etfs', defaultReturn: 5.5, defaultAmount: 10000, color: '#e0937a' },
  { id: 'kredit', label: 'Kredit / Schulden', name: 'Autokredit', group: 'schuld', defaultReturn: 4.9, defaultAmount: 8000, color: '#8c6d53' },
];

const CRASH_FACTORS: Record<WealthGroup, number> = {
  notgroschen: 0.0,
  reserve: 0.05,
  etfs: 1.0,
  einzelaktien: 1.15,
  krypto: 1.6,
  edelmetalle: 0.25,
  immobilie: 0.25,
  schuld: 0.0,
};

export function buildWealthItemsFromLegacy(
  startCapital: number,
  planAlloc: Record<PositiveWealthGroup, number>
): WealthItem[] {
  const safeCap = Math.max(0, startCapital);
  const sum =
    (planAlloc.notgroschen ?? 0) +
    (planAlloc.reserve ?? 0) +
    (planAlloc.etfs ?? 0) +
    (planAlloc.einzelaktien ?? 0) +
    (planAlloc.krypto ?? 0);
  const denom = sum > 0 ? sum : 100;
  return DEFAULT_WEALTH_ITEMS.map((def) => {
    const pct = planAlloc[def.group as PositiveWealthGroup] ?? 0;
    return {
      ...def,
      amount: Math.round((safeCap * pct) / denom),
    };
  });
}

export interface AggregatedWealth {
  grossAssets: number;
  totalDebts: number;
  netWorth: number;
  planAlloc: Record<PositiveWealthGroup, number>;
  weightedPlanReturn: number;
  investedReturn: number;
  debtCount: number;
  maxDebtInterest: number;
  highestDebtItem: WealthItem | null;
  currentNotgroschenEuro: number;
  currentReserveEuro: number;
  currentEdelmetalleEuro: number;
  currentImmobilieEuro: number;
  liquidityCapitalEuro: number;
  investedCapitalEuro: number;
  /** Summe der 5 Finanz-Plangruppen (Brutto ohne synchronisierte Immobilien). */
  financialAssetsEuro: number;
  /** Investiertes Wertpapier-/Sachwert-Kapital ohne Immobilien (für Kosten-Röntgen TER-Rechnung). */
  securitiesCapitalEuro: number;
  crashFactor: number;
  etfsPct: number;
  einzelaktienPct: number;
  kryptoPct: number;
  edelmetallePct: number;
  immobiliePct: number;
  reservePct: number;
}

export function aggregateWealth(items: WealthItem[]): AggregatedWealth {
  const positive = items.filter((i) => i.group !== 'schuld');
  const debts = items.filter((i) => i.group === 'schuld');

  const grossAssets = positive.reduce((s, i) => s + Math.max(0, i.amount || 0), 0);
  const totalDebts = debts.reduce((s, i) => s + Math.max(0, i.amount || 0), 0);
  const netWorth = grossAssets - totalDebts;

  let highestDebtItem: WealthItem | null = null;
  let maxDebtInterest = 0;
  for (const d of debts) {
    if (Math.max(0, d.amount || 0) <= 0) continue;
    const rate = Number.isFinite(d.expectedReturn) ? d.expectedReturn : 0;
    if (!highestDebtItem || rate > maxDebtInterest) {
      highestDebtItem = d;
      maxDebtInterest = rate;
    }
  }

  const sums: Record<PositiveWealthGroup, number> = {
    notgroschen: 0,
    reserve: 0,
    etfs: 0,
    einzelaktien: 0,
    krypto: 0,
  };
  let edelmetalleSum = 0;
  let immobilieSum = 0;
  let weightedReturnSum = 0;
  let investedReturnSum = 0;
  let weightedCrashSum = 0;

  for (const item of positive) {
    const amt = Math.max(0, item.amount || 0);
    const itemRet = Number.isFinite(item.expectedReturn) ? item.expectedReturn : 0;
    if (item.group === 'edelmetalle') {
      edelmetalleSum += amt;
      weightedReturnSum += amt * itemRet;
      investedReturnSum += amt * itemRet;
      weightedCrashSum += amt * CRASH_FACTORS.edelmetalle;
      continue;
    }
    if (item.group === 'immobilie') {
      immobilieSum += amt;
      weightedReturnSum += amt * itemRet;
      investedReturnSum += amt * itemRet;
      weightedCrashSum += amt * CRASH_FACTORS.immobilie;
      continue;
    }
    const grp = migrateLegacyWealthGroup(item.group) as PositiveWealthGroup;
    sums[grp] += amt;
    weightedReturnSum += amt * itemRet;
    if (grp === 'etfs' || grp === 'einzelaktien' || grp === 'krypto') {
      investedReturnSum += amt * itemRet;
    }
    weightedCrashSum += amt * (CRASH_FACTORS[grp] ?? 0);
  }

  const planBucketSums: Record<PositiveWealthGroup, number> = {
    ...sums,
    etfs: sums.etfs + edelmetalleSum,
  };
  const keys: PositiveWealthGroup[] = [
    'notgroschen',
    'reserve',
    'etfs',
    'einzelaktien',
    'krypto',
  ];
  const financialAssetsEuro = Math.max(0, grossAssets - immobilieSum);
  const planAlloc: Record<PositiveWealthGroup, number> = {
    notgroschen: 0,
    reserve: 0,
    etfs: 0,
    einzelaktien: 0,
    krypto: 0,
  };
  if (financialAssetsEuro > 0) {
    const raw = keys
      .map((k) => {
        const amt = Math.max(0, planBucketSums[k]);
        const exact = (amt / financialAssetsEuro) * 100;
        const floor = Math.floor(exact);
        return { k, amt, floor, frac: exact - floor };
      });
    let remainder = 100 - raw.reduce((s, r) => s + r.floor, 0);
    // Nur echte Positionen (> 0 €) dürfen Rundungs-Restprozente erhalten — niemals 0-€-Töpfe!
    const nonZero = raw.filter((r) => r.amt > 0).sort((a, b) => b.frac - a.frac);
    let guard = 0;
    while (remainder > 0 && nonZero.length > 0 && guard < 100) {
      for (const r of nonZero) {
        if (remainder <= 0) break;
        r.floor += 1;
        remainder -= 1;
      }
      guard += 1;
    }
    for (const r of raw) {
      planAlloc[r.k] = r.floor;
    }
  } else {
    planAlloc.notgroschen = 15;
    planAlloc.reserve = 10;
    planAlloc.etfs = 50;
    planAlloc.einzelaktien = 15;
    planAlloc.krypto = 10;
  }

  const weightedPlanReturn = grossAssets > 0 ? weightedReturnSum / grossAssets : 0.0;
  const crashFactor = grossAssets > 0 ? weightedCrashSum / grossAssets : 0.85;

  const currentNotgroschenEuro = sums.notgroschen;
  const currentReserveEuro = sums.reserve;
  const currentEdelmetalleEuro = edelmetalleSum;
  const currentImmobilieEuro = immobilieSum;
  const liquidityCapitalEuro = sums.notgroschen + sums.reserve;
  const securitiesCapitalEuro =
    sums.etfs + sums.einzelaktien + sums.krypto + edelmetalleSum;
  const investedCapitalEuro = securitiesCapitalEuro + immobilieSum;
  const investedReturn = investedCapitalEuro > 0 ? investedReturnSum / investedCapitalEuro : 0.0;

  return {
    grossAssets,
    totalDebts,
    netWorth,
    planAlloc,
    weightedPlanReturn,
    investedReturn,
    debtCount: debts.filter((d) => Math.max(0, d.amount || 0) > 0).length,
    maxDebtInterest,
    highestDebtItem,
    currentNotgroschenEuro,
    currentReserveEuro,
    currentEdelmetalleEuro,
    currentImmobilieEuro,
    liquidityCapitalEuro,
    investedCapitalEuro,
    financialAssetsEuro,
    securitiesCapitalEuro,
    crashFactor,
    etfsPct: grossAssets > 0 ? (sums.etfs / grossAssets) * 100 : 0,
    einzelaktienPct: grossAssets > 0 ? (sums.einzelaktien / grossAssets) * 100 : 0,
    kryptoPct: grossAssets > 0 ? (sums.krypto / grossAssets) * 100 : 0,
    edelmetallePct: grossAssets > 0 ? (edelmetalleSum / grossAssets) * 100 : 0,
    immobiliePct: grossAssets > 0 ? (immobilieSum / grossAssets) * 100 : 0,
    reservePct: grossAssets > 0 ? (sums.reserve / grossAssets) * 100 : 0,
  };
}

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatThousandInt = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Math.max(0, value || 0))
  );

const formatPercent = (value: number, maxDec = 1, minDec = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value)} %`;

export interface WealthAllocationCardProps {
  items: WealthItem[];
  onChangeItems: (next: WealthItem[]) => void;
  selectedId: string;
  onSelectId: (id: string) => void;
  viewMode: 'euro' | 'percent';
  onChangeViewMode: (mode: 'euro' | 'percent') => void;
  containerRef?: React.RefObject<HTMLDivElement>;
  isHighlighted?: boolean;
  onJumpToTracker?: () => void;
  onJumpToImmobilie?: () => void;
  immoSyncConflicts?: readonly ImmoSyncConflictItem[];
  immoSyncPausedByConflict?: boolean;
  onResolveImmoReplaceConflicts?: () => void;
  onResolveImmoPauseSync?: () => void;
  /** Optionales Mapping von synchronisierten WealthItem-IDs auf ihren Ticker (z. B. VGWL, VWCE, GOOGL) */
  syncTickerById?: Record<string, string>;
}

const isTrackerSyncedItem = (item?: WealthItem | null): boolean =>
  isAnySyncedWealthItem(item);

export const WealthAllocationCard: React.FC<WealthAllocationCardProps> = ({
  items,
  onChangeItems,
  selectedId,
  onSelectId,
  viewMode,
  onChangeViewMode,
  containerRef,
  isHighlighted = false,
  onJumpToTracker,
  onJumpToImmobilie,
  immoSyncConflicts = [],
  immoSyncPausedByConflict = false,
  onResolveImmoReplaceConflicts,
  onResolveImmoPauseSync,
  syncTickerById,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [showAllItemsMobile, setShowAllItemsMobile] = useState<boolean>(false);

  const [newName, setNewName] = useState<string>('ETFs');
  const [newGroup, setNewGroup] = useState<WealthGroup>('etfs');
  const [newAmount, setNewAmount] = useState<number>(5000);
  const [newReturn, setNewReturn] = useState<number>(7.0);
  const [newColor, setNewColor] = useState<string>('#e0937a');
  const [newNote, setNewNote] = useState<string>('');

  const agg = useMemo(() => aggregateWealth(items), [items]);
  const positiveItems = useMemo(() => items.filter((i) => i.group !== 'schuld'), [items]);
  const selectedItem = useMemo(
    () => (selectedId ? items.find((i) => i.id === selectedId) ?? null : null),
    [items, selectedId]
  );

  const activePositiveCount = useMemo(
    () => positiveItems.filter((i) => i.amount > 0).length,
    [positiveItems]
  );

  const donutSegments = useMemo(() => {
    const r = 40;
    const circumference = 2 * Math.PI * r;
    let cumulative = 0;
    const denom = Math.max(1, agg.grossAssets);
    const activeCount = positiveItems.filter((i) => i.amount > 0).length;
    const gap =
      activeCount > 24
        ? 0.4
        : activeCount > 12
          ? 0.9
          : activeCount > 1
            ? 2.2
            : 0;
    return positiveItems.map((item) => {
      const amt = Math.max(0, item.amount || 0);
      const pct = agg.grossAssets > 0 ? (amt / denom) * 100 : 0;
      const frac = pct / 100;
      const rawLen = frac * circumference;
      const dashLen = amt > 0 ? Math.max(0.35, rawLen - gap) : 0;
      const dashOffset = -(cumulative * circumference + (amt > 0 ? gap / 2 : 0));
      cumulative += frac;
      return { item, amt, pct, dashLen, dashOffset, circumference };
    });
  }, [positiveItems, agg.grossAssets]);

  const activeDonutId =
    hoveredId ??
    (selectedItem && selectedItem.group !== 'schuld' ? selectedItem.id : null);
  const activeDonutSeg = activeDonutId
    ? donutSegments.find((s) => s.item.id === activeDonutId) ?? null
    : null;

  const updateItem = (id: string, patch: Partial<WealthItem>) => {
    if (isAnySyncedWealthItem({ id })) return;
    onChangeItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleJumpToTrackerClick = () => {
    if (onJumpToTracker) {
      onJumpToTracker();
      return;
    }
    const el =
      document.getElementById('depot-portfolio-tracker') ??
      document.getElementById('fundament-portfolio-tracker');
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const handlePercentChange = (targetId: string, nextPctRaw: number) => {
    if (agg.grossAssets <= 0 || isAnySyncedWealthItem({ id: targetId })) return;
    const syncedSum = positiveItems
      .filter((i) => isTrackerSyncedItem(i))
      .reduce((s, i) => s + Math.max(0, i.amount || 0), 0);
    const adjustableBudget = Math.max(0, agg.grossAssets - syncedSum);
    const adjustableOthers = positiveItems.filter(
      (i) => i.id !== targetId && !isTrackerSyncedItem(i)
    );
    if (adjustableOthers.length === 0) return;

    const targetPct = clamp(Math.round(nextPctRaw), 0, 100);
    const newTargetAmt = Math.min(
      adjustableBudget,
      Math.round((agg.grossAssets * targetPct) / 100)
    );
    const remainingAmt = Math.max(0, adjustableBudget - newTargetAmt);
    const othersSum = adjustableOthers.reduce(
      (s, o) => s + Math.max(0, o.amount || 0),
      0
    );

    let distributed = 0;
    const updatedMap = new Map<string, number>();
    updatedMap.set(targetId, newTargetAmt);
    adjustableOthers.forEach((o, idx) => {
      if (idx === adjustableOthers.length - 1) {
        updatedMap.set(o.id, Math.max(0, remainingAmt - distributed));
      } else {
        const share =
          othersSum > 0
            ? Math.round((Math.max(0, o.amount || 0) / othersSum) * remainingAmt)
            : Math.round(remainingAmt / Math.max(1, adjustableOthers.length));
        updatedMap.set(o.id, Math.max(0, share));
        distributed += share;
      }
    });

    onChangeItems(
      items.map((it) =>
        updatedMap.has(it.id) ? { ...it, amount: updatedMap.get(it.id)! } : it
      )
    );
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const id = `wi-${Date.now()}`;
    const created: WealthItem = {
      id,
      name: trimmed,
      group: newGroup,
      amount: Math.max(0, Math.round(newAmount || 0)),
      expectedReturn: clamp(Number(newReturn) || 0, -50, 999),
      color: newColor,
      note: newNote.trim(),
    };
    onChangeItems([...items, created]);
    onSelectId(id);
    setIsAddOpen(false);
    setNewNote('');
  };

  const canDeleteSelected =
    selectedItem !== null &&
    !isTrackerSyncedItem(selectedItem) &&
    (selectedItem.group === 'schuld' || positiveItems.length > 1);

  return (
    <div
      id="wo-dein-geld-liegt"
      ref={containerRef}
      className={`wb-card ${SURFACE_CONTROL} p-5 sm:p-6 space-y-5 transition-all duration-500 ${
        isHighlighted
          ? 'border-[#e0937a]/70 ring-2 ring-[#e0937a]/65 shadow-[0_0_28px_rgba(224,147,122,0.22)]'
          : ''
      }`}
    >
      {/* Kopfzeile */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
            Kapitalverteilung
          </h2>
          <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65 leading-relaxed">
            Erfasse deine Konten, Rücklagen, Depots und Kredite an einem Ort –
            für ein vollständiges Bild deiner aktuellen Aufstellung.
          </p>
        </div>

        <div className="wb-no-print flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onChangeViewMode('euro')}
              className={`min-h-[44px] sm:min-h-[36px] rounded-lg px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'euro'
                  ? 'bg-[#e0937a]/[0.18] text-[#efe7dd] border border-[#e0937a]/45'
                  : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
              }`}
            >
              Beträge (€)
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('percent')}
              className={`min-h-[44px] sm:min-h-[36px] rounded-lg px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'percent'
                  ? 'bg-[#e0937a]/[0.18] text-[#efe7dd] border border-[#e0937a]/45'
                  : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
              }`}
            >
              Anteile (%)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsAddOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e0937a]/50 bg-[#e0937a]/15 px-3 text-xs font-bold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Position</span>
          </button>
        </div>
      </div>

      {/* Konflikt-Hinweis falls 06 Immobilie -> 01 Fundament Sync pausiert ist */}
      {immoSyncPausedByConflict && immoSyncConflicts.length > 0 && (
        <div
          role="alert"
          className={`wb-no-print rounded-xl border p-3.5 text-xs space-y-2 ${STATUS_CAUTION.box}`}
        >
          <p className="leading-relaxed text-[#efe7dd]/85">
            <strong className="text-[#efe7dd]">Immobilien-Sync pausiert (Doppelzählung verhindert):</strong>{' '}
            Gefunden:{' '}
            {immoSyncConflicts.map((c, idx) => (
              <React.Fragment key={c.id}>
                {idx > 0 ? ', ' : ''}
                <strong className="text-[#efe7dd]">
                  {c.name}{' '}
                  <span className="yc-privacy-masked tabular-nums">
                    ({c.kind === 'debt' ? '−' : ''}
                    {formatEuro(c.amount)})
                  </span>
                </strong>
              </React.Fragment>
            ))}
            .
          </p>
          <div className="flex flex-wrap gap-2">
            {onResolveImmoReplaceConflicts && (
              <button
                type="button"
                onClick={onResolveImmoReplaceConflicts}
                className="min-h-[36px] rounded-lg border border-[#e0937a]/55 bg-[#e0937a]/20 px-3 text-[11.5px] font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
              >
                Manuelle Zeile{immoSyncConflicts.length === 1 ? '' : 'n'} ersetzen
              </button>
            )}
            {onResolveImmoPauseSync && (
              <button
                type="button"
                onClick={onResolveImmoPauseSync}
                className="min-h-[36px] rounded-lg border border-white/15 bg-[#121010] px-3 text-[11.5px] font-medium text-[#efe7dd]/80 hover:border-white/30 transition cursor-pointer"
              >
                Sync pausiert lassen
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline-Drawer: + Position hinzufügen */}
      {isAddOpen && (
        <form
          onSubmit={handleAddSubmit}
          className="wb-no-print rounded-2xl border border-[#e0937a]/35 bg-[#100f0e] p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
              Neue Position hinzufügen
            </p>
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              aria-label="Formular schließen"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#efe7dd]/60 hover:text-[#e0937a] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 1-Klick-Vorlagen */}
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setNewName(tpl.name);
                  setNewGroup(tpl.group);
                  setNewAmount(tpl.defaultAmount);
                  setNewReturn(tpl.defaultReturn);
                  setNewColor(tpl.color);
                }}
                className={`min-h-[34px] rounded-full border px-2.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                  newName === tpl.name && newGroup === tpl.group
                    ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                    : 'border-white/10 bg-[#171717] text-[#efe7dd]/75 hover:border-[#e0937a]/50'
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">Name</span>
              <input
                type="text"
                required
                placeholder="z. B. ING Tagesgeld"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
            </label>
            <div className="block min-w-0">
              <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">Assetklasse</span>
              <QuietSelect
                ariaLabel="Assetklasse"
                sheetTitle="Assetklasse"
                value={newGroup}
                onChange={(val) => setNewGroup(val as WealthGroup)}
                options={[
                  { value: 'notgroschen', label: 'Tagesgeld (Notgroschen)' },
                  { value: 'reserve', label: 'Investitions-Reserve' },
                  { value: 'etfs', label: 'ETFs' },
                  { value: 'einzelaktien', label: 'Einzelaktien' },
                  { value: 'krypto', label: 'Krypto (sehr volatil)' },
                  { value: 'edelmetalle', label: 'Edelmetalle (Gold & Silber)' },
                  { value: 'immobilie', label: 'Immobilie / Sachwert' },
                  { value: 'schuld', label: 'Kredit / Schulden (−)' },
                ]}
                triggerClassName="bg-[#0b0b0b] text-xs"
              />
            </div>
            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">
                Betrag (€{newGroup === 'schuld' ? ', wird abgezogen' : ''})
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={formatThousandInt(newAmount)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  setNewAmount(digits === '' ? 0 : Number(digits));
                }}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </label>
            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">
                {newGroup === 'schuld' ? 'Zins p. a. (%)' : 'Modellannahme Rendite p. a. (%)'}
              </span>
              <input
                type="number"
                step={0.1}
                min={-50}
                max={999}
                value={newReturn}
                onChange={(e) => setNewReturn(clamp(Number(e.target.value) || 0, -50, 999))}
                className="wb-unit-input mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
              {newGroup !== 'schuld' && (
                <div className="mt-1.5">
                  <OptimisticReturnHint ratePct={newReturn} />
                </div>
              )}
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[10.5px] text-[#efe7dd]/70">Kurze Notiz (optional)</span>
              <input
                type="text"
                placeholder={
                  newGroup === 'reserve'
                    ? 'z. B. Tagesgeld / Geldmarkt-ETF'
                    : newGroup === 'notgroschen'
                      ? 'z. B. Separates Tagesgeldkonto'
                      : 'z. B. Broker, Bank oder Verwendungszweck'
                }
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              {WEALTH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Farbe ${hex}`}
                  onClick={() => setNewColor(hex)}
                  className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                    newColor === hex ? 'border-[#efe7dd] scale-110' : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="min-h-[40px] rounded-lg border border-white/10 bg-[#171717] px-3.5 text-xs font-medium text-[#efe7dd]/75 hover:text-[#efe7dd] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#e0937a] px-4 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Speichern</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Vollbreites 2-Spalten-Layout ab lg: Donut links (col-span-5), Liste rechts (col-span-7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 flex justify-center">
          <div className="relative aspect-square w-[230px] h-[230px] sm:w-[254px] sm:h-[254px] mx-auto">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(224,147,122,0.12)_0%,transparent_68%)]"
            />
            <svg
              viewBox="0 0 110 110"
              className="relative z-10 h-full w-full -rotate-90 overflow-visible"
            >
              <defs>
                <filter id="yc-wealth-glow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow
                    dx="0"
                    dy="0"
                    stdDeviation="2.4"
                    floodColor="#e0937a"
                    floodOpacity="0.45"
                  />
                </filter>
              </defs>
              <circle
                cx={55}
                cy={55}
                r={40}
                fill="none"
                stroke="rgba(255,255,255,0.045)"
                strokeWidth={9}
              />
              <circle
                cx={55}
                cy={55}
                r={31}
                fill="none"
                stroke="rgba(239,231,221,0.12)"
                strokeDasharray="2 5"
                strokeWidth={1}
              />
              {donutSegments.map((seg) => {
                if (seg.amt <= 0) return null;
                const isActive = activeDonutId !== null && activeDonutId === seg.item.id;
                const isDimmed = activeDonutId !== null && activeDonutId !== seg.item.id;
                return (
                  <circle
                    key={seg.item.id}
                    cx={55}
                    cy={55}
                    r={40}
                    fill="none"
                    stroke={seg.item.color}
                    strokeWidth={isActive ? 11.5 : 8.5}
                    strokeDasharray={`${seg.dashLen} ${seg.circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    strokeLinecap="butt"
                    filter={isActive ? 'url(#yc-wealth-glow)' : undefined}
                    className={`transition-all duration-300 ease-out cursor-pointer ${
                      isDimmed ? 'opacity-40' : 'opacity-100'
                    }`}
                    onMouseEnter={() => setHoveredId(seg.item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() =>
                      onSelectId(selectedId === seg.item.id ? '' : seg.item.id)
                    }
                  />
                );
              })}
            </svg>
            {activeDonutSeg ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-10 text-center">
                <span className="wb-print-muted max-w-[118px] truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-[#cfc6ba] leading-tight">
                  {activeDonutSeg.item.name}
                </span>
                <span className="wb-print-ink mt-1.5 font-serif-elegant text-2xl sm:text-[25px] font-bold text-[#efe7dd] tabular-nums leading-tight">
                  {formatEuro(activeDonutSeg.amt)}
                </span>
                <span className="wb-print-accent mt-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#e0937a] tabular-nums">
                  {formatPercent(activeDonutSeg.pct, 0)}
                </span>
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-10 text-center">
                <span className="wb-print-muted max-w-[118px] truncate text-[9px] font-semibold uppercase tracking-[0.18em] text-[#cfc6ba] leading-tight">
                  {agg.totalDebts > 0 ? 'NETTOVERMÖGEN' : 'GESAMT'}
                </span>
                <span className="wb-print-ink mt-1.5 font-serif-elegant text-2xl sm:text-[25px] font-bold text-[#efe7dd] tabular-nums leading-tight">
                  {formatEuro(
                    agg.totalDebts > 0 ? agg.netWorth : agg.grossAssets
                  )}
                </span>
                <span className="wb-print-accent mt-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#efe7dd]/75 tabular-nums">
                  {activePositiveCount}{' '}
                  {activePositiveCount === 1 ? 'Position' : 'Positionen'}
                </span>
                {agg.grossAssets > 0 && (
                  <span className="mt-1 max-w-[146px] text-[10px] sm:text-[10.5px] text-[#efe7dd]/55 tabular-nums leading-tight">
                    {agg.totalDebts > 0 ? (
                      <>
                        Vermögen {formatEuro(agg.grossAssets)}
                        <br />
                        Schulden −{formatEuro(agg.totalDebts)}
                      </>
                    ) : (
                      (() => {
                        const liqPct = Math.round(
                          (agg.liquidityCapitalEuro / agg.grossAssets) * 100
                        );
                        const invPct = 100 - liqPct;
                        return `Liq. ${liqPct}\u00a0% · Inv. ${invPct}\u00a0%`;
                      })()
                    )}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Liste aller Assets (kompakt scrollbar bis 40+ Positionen mit dunklem Kupfer-Scrollbar) */}
        <style>{`
          .yc-wealth-scroll {
            scrollbar-width: thin;
            scrollbar-color: rgba(224, 147, 122, 0.35) #111111;
          }
          .yc-wealth-scroll::-webkit-scrollbar {
            width: 6px;
          }
          .yc-wealth-scroll::-webkit-scrollbar-track {
            background: #111111;
            border-radius: 9999px;
          }
          .yc-wealth-scroll::-webkit-scrollbar-thumb {
            background: rgba(224, 147, 122, 0.35);
            border-radius: 9999px;
          }
          .yc-wealth-scroll::-webkit-scrollbar-thumb:hover {
            background: rgba(224, 147, 122, 0.55);
          }
        `}</style>
        <div className="yc-wealth-scroll lg:col-span-7 w-full min-w-0 max-h-none overflow-visible lg:max-h-[460px] lg:overflow-y-auto lg:pr-1 space-y-2 wb-no-print">
          {items.map((item, idx) => {
            const isDebt = item.group === 'schuld';
            const isSynced = isTrackerSyncedItem(item);
            const isSelected = selectedItem?.id === item.id;
            const sharePct =
              !isDebt && agg.grossAssets > 0
                ? (Math.max(0, item.amount) / agg.grossAssets) * 100
                : 0;
            const meta = WEALTH_GROUP_META[item.group] ?? WEALTH_GROUP_META.etfs;
            const syncTicker = isSynced ? syncTickerById?.[item.id] : undefined;
            const compactGroupLabel =
              item.group === 'einzelaktien'
                ? 'Aktie'
                : item.group === 'etfs'
                  ? 'ETF'
                  : meta.shortLabel;
            const policySuffix =
              isSynced && item.syncDistPolicy === 'dist'
                ? ' · Dist'
                : isSynced && item.syncDistPolicy === 'acc'
                  ? ' · Acc'
                  : '';
            const hideOnMobileCollapse = items.length > 10 && idx >= 10 && !showAllItemsMobile;
            return (
              <button
                key={item.id}
                type="button"
                aria-expanded={isSelected}
                onClick={() => onSelectId(isSelected ? '' : item.id)}
                onMouseEnter={() => {
                  if (!isDebt) setHoveredId(item.id);
                }}
                onMouseLeave={() => setHoveredId(null)}
                className={`group ${hideOnMobileCollapse ? 'hidden lg:flex' : 'flex'} min-h-[58px] w-full items-center justify-between gap-2.5 sm:gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                  isSelected
                    ? isDebt
                      ? 'border-[#c96a61]/55 bg-[#c96a61]/[0.08]'
                      : 'border-[#e0937a]/70 bg-gradient-to-r from-[#e0937a]/15 to-[#e0937a]/[0.04]'
                    : 'border-white/10 bg-[#0c0c0c]/80 hover:border-[#e0937a]/40 hover:bg-[#141414]'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isDebt ? (
                    <TrendingDown className={`mt-1 h-3.5 w-3.5 shrink-0 ${STATUS_CAUTION.text}`} />
                  ) : (
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/10"
                      style={{ backgroundColor: item.color }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {syncTicker ? (
                        <span
                          title={item.name}
                          className="text-sm font-medium text-[#efe7dd] leading-snug"
                        >
                          <span className="lg:hidden tabular-nums">
                            {syncTicker} · {compactGroupLabel}
                          </span>
                          <span className="hidden lg:inline">
                            <span className="mr-1.5 font-semibold text-[#e0937a] tabular-nums">
                              {syncTicker}
                            </span>
                            {item.name}
                          </span>
                        </span>
                      ) : (
                        <span className="text-sm font-medium text-[#efe7dd] leading-snug">
                          {item.name}
                        </span>
                      )}
                      {isSynced && (
                        <span
                          title={
                            isImmoSyncedWealthItem(item)
                              ? 'Live aus 06 Immobilie übernommen – Betrag in Bereich 06 bearbeiten'
                              : 'Live aus 02 Depot übernommen – Betrag oben im Depot bearbeiten'
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#e0937a] whitespace-nowrap"
                        >
                          <Lock className="h-2.5 w-2.5 shrink-0" />
                          <span>
                            {isImmoSyncedWealthItem(item)
                              ? 'Aus 06 Immobilie'
                              : 'Aus 02 Depot'}
                          </span>
                        </span>
                      )}
                    </div>
                    <span className="block text-[11px] text-[#efe7dd]/55 tabular-nums leading-snug mt-0.5">
                      {syncTicker ? (
                        <>
                          <span className="hidden lg:inline">{compactGroupLabel} · </span>
                          {`ca. ${formatPercent(item.expectedReturn, 1, 1)} p. a.${policySuffix}`}
                        </>
                      ) : (
                        <>
                          {meta.shortLabel} ·{' '}
                          {isDebt
                            ? `Zins ${formatPercent(item.expectedReturn, 1, 1)} p. a.`
                            : `ca. ${formatPercent(item.expectedReturn, 1, 1)} p. a.`}
                          {policySuffix}
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="text-right tabular-nums">
                    <span
                      className={`block text-sm font-semibold leading-snug whitespace-nowrap ${
                        isDebt ? STATUS_CAUTION.text : 'text-[#efe7dd]'
                      }`}
                    >
                      {isDebt ? `−${formatEuro(item.amount)}` : formatEuro(item.amount)}
                    </span>
                    <span
                      className={`block text-[11px] font-bold leading-tight mt-0.5 ${
                        isDebt ? STATUS_CAUTION.text : 'text-[#e0937a]'
                      }`}
                    >
                      {isDebt ? 'Schuld' : formatPercent(sharePct, 0)}
                    </span>
                  </div>
                  {!isSynced && (
                    <ChevronRight
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[#efe7dd]/40"
                    />
                  )}
                </div>
              </button>
            );
          })}
          {items.length > 10 && (
            <button
              type="button"
              onClick={() => setShowAllItemsMobile((prev) => !prev)}
              className="wb-no-print lg:hidden inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#121110] px-3 text-xs font-medium text-[#e0937a] hover:border-[#e0937a]/45 transition cursor-pointer"
            >
              <span>
                {showAllItemsMobile
                  ? 'Weniger Positionen anzeigen'
                  : `Alle ${items.length} Positionen anzeigen`}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showAllItemsMobile ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Schulden-Zusammenfassung (nur sichtbar bei Schulden > 0 €) */}
      {agg.totalDebts > 0 && (
        <div className="wb-print-bg-soft rounded-xl border border-[#c96a61]/30 bg-[#c96a61]/[0.06] px-4 py-2.5 text-xs text-[#efe7dd]/85 tabular-nums flex flex-wrap items-center justify-between gap-2">
          <span>
            Vermögen: <strong className="text-[#efe7dd]">{formatEuro(agg.grossAssets)}</strong>
          </span>
          <span className={STATUS_CAUTION.text}>
            Schulden: <strong>−{formatEuro(agg.totalDebts)}</strong>
          </span>
          <span className="text-[#e0937a]">
            Nettovermögen: <strong>{formatEuro(agg.netWorth)}</strong>
          </span>
        </div>
      )}

      {/* Bearbeitungs-Panel für die ausgewählte Position */}
      {selectedItem && (
        <div className="wb-no-print rounded-2xl border border-[#e0937a]/[0.22] bg-[#121010]/70 p-4 sm:p-5 space-y-4">
          {isTrackerSyncedItem(selectedItem) ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/15"
                    style={{ backgroundColor: selectedItem.color }}
                  />
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                    {isImmoSyncedWealthItem(selectedItem)
                      ? 'Synchronisierte Immobilien-Position'
                      : 'Synchronisierte Depot-Position'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                    <Lock className="h-2.5 w-2.5 shrink-0" />
                    <span>Schreibgeschützt</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    title={
                      isImmoSyncedWealthItem(selectedItem)
                        ? 'Wechselt direkt zu Bereich 06 (Immobilie), wo diese Position bearbeitet werden kann'
                        : 'Wechselt direkt zu Bereich 02 (Depot), wo diese Position bearbeitet werden kann'
                    }
                    onClick={
                      isImmoSyncedWealthItem(selectedItem)
                        ? onJumpToImmobilie ?? handleJumpToTrackerClick
                        : handleJumpToTrackerClick
                    }
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.14] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUp className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {isImmoSyncedWealthItem(selectedItem)
                        ? 'In 06 Immobilie ändern'
                        : 'Im Tracker ändern ↑'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectId('')}
                    aria-label="Auswahl schließen"
                    className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] items-center justify-center rounded-xl border border-white/10 bg-[#171717] text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
                <div className="rounded-xl border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5">
                  <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                    Titel / Gruppe
                  </span>
                  <strong className="mt-0.5 block text-[#efe7dd] font-semibold">
                    {selectedItem.name}
                  </strong>
                  <span className="text-[11px] text-[#efe7dd]/60">
                    {(WEALTH_GROUP_META[selectedItem.group] ?? WEALTH_GROUP_META.etfs).label}
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5">
                  <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                    Synchronisierter Wert
                  </span>
                  <strong className="mt-0.5 block text-sm text-[#e0937a] font-semibold">
                    {formatEuro(selectedItem.amount)}
                  </strong>
                  <span className="text-[11px] text-[#efe7dd]/60">
                    {agg.grossAssets > 0
                      ? `${formatPercent((selectedItem.amount / agg.grossAssets) * 100, 1)} vom Vermögen`
                      : '0 %'}
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                      Rendite &amp; Ertrag
                    </span>
                    {selectedItem.userExpectedReturnOverride && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeItems(
                            items.map((it) =>
                              it.id === selectedItem.id
                                ? { ...it, userExpectedReturnOverride: false }
                                : it
                            )
                          )
                        }
                        className="text-[10px] font-medium text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-2 bg-transparent border-0 cursor-pointer p-0"
                      >
                        Manuell (Reset)
                      </button>
                    )}
                  </div>
                  <label className="flex items-center gap-1.5 text-sm text-[#efe7dd] font-semibold tabular-nums">
                    <span>ca.</span>
                    <input
                      type="number"
                      step={0.1}
                      min={-5}
                      max={25}
                      aria-label={`Erwartete Rendite p. a. für ${selectedItem.name}`}
                      value={selectedItem.expectedReturn}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        if (!Number.isFinite(raw)) return;
                        const clamped = Math.round(clamp(raw, -5, 25) * 100) / 100;
                        onChangeItems(
                          items.map((it) =>
                            it.id === selectedItem.id
                              ? {
                                  ...it,
                                  expectedReturn: clamped,
                                  userExpectedReturnOverride: true,
                                }
                              : it
                          )
                        );
                      }}
                      className="min-h-[30px] w-16 rounded-lg border border-white/15 bg-[#151515] px-2 text-right text-xs font-semibold text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                    <span className="text-xs text-[#efe7dd]/75">% p. a.</span>
                  </label>
                  <span className="block text-[11px] text-[#efe7dd]/60">
                    {selectedItem.syncDistPolicy === 'dist' &&
                    typeof selectedItem.syncDividendYieldPct === 'number' &&
                    selectedItem.syncDividendYieldPct > 0
                      ? `Dist · ca. ${formatPercent(
                          selectedItem.syncDividendYieldPct,
                          2,
                          2
                        )} Div. (ca. ${formatEuro(
                          selectedItem.syncAnnualDividendEuro ?? 0
                        )}/J.)`
                      : selectedItem.syncDistPolicy === 'acc'
                        ? 'Acc · thesaurierend'
                        : 'Modell-Rendite (hier anpassbar)'}
                  </span>
                </div>
              </div>

              {selectedItem.group === 'reserve' &&
                items.some(
                  (it) =>
                    it.group === 'reserve' &&
                    !it.id.startsWith('wi-sync-') &&
                    (it.amount || 0) > 0
                ) && (
                  <p className="rounded-xl border border-[#d8a47f]/30 bg-[#d8a47f]/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-[#efe7dd]/80">
                    <strong className="text-[#e0937a]">Hinweis zur Reserve:</strong>{' '}
                    Diese Position wird additiv zum manuellen Tagesgeld geführt. Falls derselbe Geldmarkt-ETF hier bereits manuell eingetragen ist, passe bitte die manuelle Zeile an, um Doppelzählungen zu vermeiden.
                  </p>
                )}

              <p className="rounded-xl border border-white/5 bg-[#0b0b0b] px-3.5 py-2.5 text-xs leading-relaxed text-[#efe7dd]/80">
                <strong className="text-[#e0937a]">Kein Datenkonflikt:</strong>{' '}
                Der Betrag wird live aus{' '}
                <strong>
                  {isImmoSyncedWealthItem(selectedItem)
                    ? '06 Immobilie'
                    : '02 Depot'}
                </strong>{' '}
                übernommen und kann hier nicht versehentlich überschrieben
                werden. Deine manuelle Rendite-/Zins-Annahme (%) oben bleibt bei
                künftigen Syncs erhalten.
              </p>
            </>
          ) : (
            <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              {selectedItem.group === 'schuld' ? (
                <TrendingDown className={`h-4 w-4 shrink-0 ${STATUS_CAUTION.text}`} />
              ) : (
                <span
                  className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/15"
                  style={{ backgroundColor: selectedItem.color }}
                />
              )}
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a]">
                Position bearbeiten
              </span>
            </div>
            <div className="flex items-center gap-2">
              {canDeleteSelected && (
                <button
                  type="button"
                  onClick={() => {
                    const next = items.filter((it) => it.id !== selectedItem.id);
                    onChangeItems(next);
                    onSelectId('');
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#171717] px-2.5 text-[11px] font-medium text-[#efe7dd]/70 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Position löschen</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectId('')}
                aria-label="Bearbeitung schließen"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/10 bg-[#171717] text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">Name</span>
              <input
                type="text"
                value={selectedItem.name}
                onChange={(e) => updateItem(selectedItem.id, { name: e.target.value })}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs font-medium text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
            </label>
            <div className="block min-w-0">
              <span className="block text-[10.5px] text-[#efe7dd]/70 mb-1">Assetklasse</span>
              <QuietSelect
                ariaLabel="Assetklasse"
                sheetTitle="Assetklasse"
                value={selectedItem.group}
                onChange={(val) =>
                  updateItem(selectedItem.id, { group: val as WealthGroup })
                }
                options={[
                  { value: 'notgroschen', label: 'Tagesgeld (Notgroschen)' },
                  { value: 'reserve', label: 'Investitions-Reserve' },
                  { value: 'etfs', label: 'ETFs' },
                  { value: 'einzelaktien', label: 'Einzelaktien' },
                  { value: 'krypto', label: 'Krypto (sehr volatil)' },
                  { value: 'edelmetalle', label: 'Edelmetalle (Gold & Silber)' },
                  { value: 'immobilie', label: 'Immobilie / Sachwert' },
                  { value: 'schuld', label: 'Kredit / Schulden (−)' },
                ]}
                triggerClassName="bg-[#0b0b0b] text-xs"
              />
            </div>

            {viewMode === 'euro' || selectedItem.group === 'schuld' ? (
              <label className="block">
                <span className="text-[10.5px] text-[#efe7dd]/70">
                  Betrag (€{selectedItem.group === 'schuld' ? ', abgezogen' : ''})
                </span>
                <div className="relative mt-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatThousandInt(selectedItem.amount)}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      updateItem(selectedItem.id, {
                        amount: digits === '' ? 0 : Number(digits),
                      });
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] text-[#efe7dd]/60">
                    €
                  </span>
                </div>
              </label>
            ) : (
              <label className="block">
                <div className="flex justify-between text-[10.5px] text-[#efe7dd]/70 tabular-nums">
                  <span>Anteil am Vermögen</span>
                  <strong className="text-[#e0937a]">
                    {agg.grossAssets > 0
                      ? formatPercent((selectedItem.amount / agg.grossAssets) * 100, 0)
                      : '0 %'}
                  </strong>
                </div>
                <div className="mt-1 flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#0b0b0b] px-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={
                      agg.grossAssets > 0
                        ? Math.round((selectedItem.amount / agg.grossAssets) * 100)
                        : 0
                    }
                    onChange={(e) =>
                      handlePercentChange(selectedItem.id, Number(e.target.value))
                    }
                    className="wb-slider"
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${
                        agg.grossAssets > 0
                          ? (selectedItem.amount / agg.grossAssets) * 100
                          : 0
                      }%, #222222 ${
                        agg.grossAssets > 0
                          ? (selectedItem.amount / agg.grossAssets) * 100
                          : 0
                      }%, #222222 100%)`,
                    }}
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="text-[10.5px] text-[#efe7dd]/70">
                {selectedItem.group === 'schuld'
                  ? 'Zins (% p. a.)'
                  : 'Rendite-Annahme (% p. a.)'}
              </span>
              <input
                type="number"
                step={0.1}
                min={-50}
                max={999}
                value={selectedItem.expectedReturn}
                onChange={(e) =>
                  updateItem(selectedItem.id, {
                    expectedReturn: clamp(Number(e.target.value) || 0, -50, 999),
                  })
                }
                className="wb-unit-input mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
              {selectedItem.group !== 'schuld' && (
                <div className="mt-1.5">
                  <OptimisticReturnHint ratePct={selectedItem.expectedReturn} />
                </div>
              )}
            </label>

            <label className="block sm:col-span-2">
              <span className="text-[10.5px] text-[#efe7dd]/70">Kurze Notiz (optional)</span>
              <input
                type="text"
                placeholder={
                  selectedItem.group === 'reserve'
                    ? 'z. B. Tagesgeld / Geldmarkt-ETF'
                    : selectedItem.group === 'notgroschen'
                      ? 'z. B. Separates Tagesgeldkonto'
                      : 'z. B. ING Extra-Konto / Broker'
                }
                value={selectedItem.note ?? ''}
                onChange={(e) => updateItem(selectedItem.id, { note: e.target.value })}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10.5px] text-[#efe7dd]/60 mr-1">Farbe:</span>
            {WEALTH_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Farbe ${hex}`}
                onClick={() => updateItem(selectedItem.id, { color: hex })}
                className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                  selectedItem.color === hex
                    ? 'border-[#efe7dd] scale-110'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {/* Ein einziger, ruhiger Erklärungssatz (kein doppeltes Info-Icon!) */}
          <p className="rounded-xl border border-white/5 bg-[#0b0b0b] px-3.5 py-2.5 text-xs leading-relaxed text-[#efe7dd]/80">
            <strong className="text-[#e0937a]">Kurz erklärt:</strong>{' '}
            {(WEALTH_GROUP_META[selectedItem.group] ?? WEALTH_GROUP_META.etfs).explanation}
          </p>
            </>
          )}
        </div>
      )}

      {/* Kompakte Bilanz-Tabelle NUR für @media print */}
      <div className="hidden wb-print-block pt-2">
        <table className="w-full border-collapse text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[#d4ccc3] text-left text-[10px] uppercase tracking-wider text-[#555]">
              <th className="py-1.5 pr-2">Position</th>
              <th className="py-1.5 px-2">Assetklasse</th>
              <th className="py-1.5 px-2 text-right">Satz p. a.</th>
              <th className="py-1.5 pl-2 text-right">Betrag</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5dcd0]">
            {items.map((it) => {
              const isDebt = it.group === 'schuld';
              return (
                <tr key={`pr-${it.id}`}>
                  <td className="py-1.5 pr-2 font-medium text-[#1a1a1a]">
                    {it.name}
                    {it.note ? ` (${it.note})` : ''}
                  </td>
                  <td className="py-1.5 px-2 text-[#555]">
                    {(WEALTH_GROUP_META[it.group] ?? WEALTH_GROUP_META.etfs).shortLabel}
                  </td>
                  <td className="py-1.5 px-2 text-right text-[#555]">
                    {formatPercent(it.expectedReturn, 1, 1)}
                  </td>
                  <td className="py-1.5 pl-2 text-right font-semibold text-[#1a1a1a]">
                    {isDebt ? `−${formatEuro(it.amount)}` : formatEuro(it.amount)}
                  </td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-[#9a5540] font-bold">
              <td colSpan={3} className="py-2 text-[#1a1a1a]">
                Nettovermögen (Vermögen {formatEuro(agg.grossAssets)} · Schulden −{formatEuro(agg.totalDebts)})
              </td>
              <td className="py-2 pl-2 text-right text-[#9a5540]">
                {formatEuro(agg.netWorth)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default WealthAllocationCard;
