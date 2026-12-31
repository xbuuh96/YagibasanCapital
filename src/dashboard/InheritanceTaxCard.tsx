import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  ChevronDown,
  Clock,
  Info,
  Landmark,
  Layers,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { PortfolioLatentTaxSummary } from './portfolio/portfolioLedger';
import type { DashboardTabId } from './dashboardConfig';
import { QuietSelect } from './QuietSelect';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_RULE,
  SURFACE_STAGE,
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';

export type ErbTransferMode = 'gift' | 'inherit';

export type ErbRelationId =
  | 'spouse'
  | 'child'
  | 'grandchild'
  | 'grandchildOrphan'
  | 'parents'
  | 'sibling'
  | 'unmarried';

export type ErbTaxClass = 'I' | 'II' | 'III';

export type ErbCyclesCount = 1 | 2 | 3 | 4;

export interface ErbRecipientItem {
  id: string;
  label: string;
  relation: ErbRelationId;
  amount: number;
  bothParents?: boolean;
}

export interface ErbRelationMeta {
  id: ErbRelationId;
  label: string;
  shortLabel: string;
  getAllowance: (mode: ErbTransferMode, bothParents?: boolean) => number;
  getTaxClass: (mode: ErbTransferMode) => ErbTaxClass;
  rateRangeHint: (mode: ErbTransferMode) => string;
}

export const ERB_RELATIONS: readonly ErbRelationMeta[] = [
  {
    id: 'spouse',
    label: 'Ehepartner / Eingetr. Lebensp.',
    shortLabel: 'Ehepartner',
    getAllowance: () => 500_000,
    getTaxClass: () => 'I',
    rateRangeHint: () => '7–30\u00a0%',
  },
  {
    id: 'child',
    label: 'Eigenes Kind / Stiefkind',
    shortLabel: 'Eigenes Kind',
    getAllowance: (_mode, bothParents) => (bothParents ? 800_000 : 400_000),
    getTaxClass: () => 'I',
    rateRangeHint: () => '7–30\u00a0%',
  },
  {
    id: 'grandchild',
    label: 'Enkelkind (Eltern leben)',
    shortLabel: 'Enkelkind',
    getAllowance: () => 200_000,
    getTaxClass: () => 'I',
    rateRangeHint: () => '7–30\u00a0%',
  },
  {
    id: 'grandchildOrphan',
    label: 'Enkelkind (Eltern vorverstorben)',
    shortLabel: 'Enkel (verwaist)',
    getAllowance: () => 400_000,
    getTaxClass: () => 'I',
    rateRangeHint: () => '7–30\u00a0%',
  },
  {
    id: 'parents',
    label: 'Eltern / Großeltern',
    shortLabel: 'Eltern / Großeltern',
    getAllowance: (mode) => (mode === 'inherit' ? 100_000 : 20_000),
    getTaxClass: (mode) => (mode === 'inherit' ? 'I' : 'II'),
    rateRangeHint: (mode) => (mode === 'inherit' ? '7–30\u00a0%' : '15–43\u00a0%'),
  },
  {
    id: 'sibling',
    label: 'Geschwister / Nichten / Neffen',
    shortLabel: 'Geschwister',
    getAllowance: () => 20_000,
    getTaxClass: () => 'II',
    rateRangeHint: () => '15–43\u00a0%',
  },
  {
    id: 'unmarried',
    label: 'Sonstige / Unverheiratete Partner',
    shortLabel: 'Unverh. Partner / Sonst.',
    getAllowance: () => 20_000,
    getTaxClass: () => 'III',
    rateRangeHint: () => '30 / 50\u00a0%',
  },
];

export const getErbRelationMeta = (id: ErbRelationId): ErbRelationMeta =>
  ERB_RELATIONS.find((r) => r.id === id) ?? ERB_RELATIONS[1];

export const DEFAULT_ERB_RECIPIENTS: ErbRecipientItem[] = [
  {
    id: 'rec-1',
    label: 'Ehepartner',
    relation: 'spouse',
    amount: 300_000,
    bothParents: false,
  },
  {
    id: 'rec-2',
    label: 'Kind 1',
    relation: 'child',
    amount: 300_000,
    bothParents: false,
  },
];

const BRACKET_LIMITS = [
  75_000,
  300_000,
  600_000,
  6_000_000,
  13_000_000,
  26_000_000,
  Number.POSITIVE_INFINITY,
] as const;

const TAX_CLASS_RATES: Record<ErbTaxClass, readonly number[]> = {
  I: [7, 11, 15, 19, 23, 27, 30],
  II: [15, 20, 25, 30, 35, 40, 43],
  III: [30, 30, 30, 30, 50, 50, 50],
};

export interface ErbStCalcDetail {
  /** Auf volle 100 € abgerundeter steuerpflichtiger Erwerb (§ 10 Abs. 1 S. 6 ErbStG) */
  taxableRounded: number;
  /** Unabgerundeter Betrag über Freibetrag */
  taxableRaw: number;
  /** Tariflicher Steuersatz nach § 19 Abs. 1 ErbStG in % */
  ratePct: number;
  /** Effektiver Steuersatz auf den gesamten Übertrag in % */
  effectiveTotalPct: number;
  /** Tarifsteuer ohne Härteausgleich */
  rawTax: number;
  /** Endgültige Steuer nach § 19 Abs. 3 Härteausgleich */
  finalTax: number;
  /** Ersparnis durch § 19 Abs. 3 Härteausgleich in € */
  haerteSaved: number;
  /** Ob § 19 Abs. 3 Härteausgleich gegriffen hat */
  haerteActive: boolean;
  /** Verwendete Steuerklasse */
  taxClass: ErbTaxClass;
}

/**
 * Exakte Berechnung der Erbschaft-/Schenkungsteuer nach § 19 Abs. 1 & Abs. 3 ErbStG (Stand 2026)
 * inkl. Abrundung auf volle 100 € (§ 10 Abs. 1 S. 6 ErbStG) und Härteausgleich (§ 19 Abs. 3 ErbStG).
 */
export const calcExactErbSt = (
  transferAmount: number,
  allowance: number,
  taxClass: ErbTaxClass
): ErbStCalcDetail => {
  const safeTransfer = Math.max(0, transferAmount);
  const safeAllowance = Math.max(0, allowance);
  const taxableRaw = Math.max(0, safeTransfer - safeAllowance);
  const taxableRounded = Math.floor(taxableRaw / 100) * 100;

  if (taxableRounded <= 0) {
    return {
      taxableRounded: 0,
      taxableRaw,
      ratePct: 0,
      effectiveTotalPct: 0,
      rawTax: 0,
      finalTax: 0,
      haerteSaved: 0,
      haerteActive: false,
      taxClass,
    };
  }

  const rates = TAX_CLASS_RATES[taxClass];
  let idx = BRACKET_LIMITS.findIndex((lim) => taxableRounded <= lim);
  if (idx < 0) idx = BRACKET_LIMITS.length - 1;

  const ratePct = rates[idx];
  const rawTax = Math.floor(taxableRounded * (ratePct / 100));

  let finalTax = rawTax;
  if (idx > 0) {
    const prevLimit = BRACKET_LIMITS[idx - 1];
    const prevRate = rates[idx - 1];
    const prevTax = prevLimit * (prevRate / 100);
    // § 19 Abs. 3 ErbStG: bis Steuersatz 30 % Faktor 0,50, über 30 % Faktor 0,75
    const factor = ratePct <= 30 ? 0.5 : 0.75;
    const haerteCap = Math.floor(prevTax + factor * (taxableRounded - prevLimit));
    if (haerteCap < rawTax) {
      finalTax = haerteCap;
    }
  }

  const haerteSaved = Math.max(0, rawTax - finalTax);
  const effectiveTotalPct = safeTransfer > 0 ? (finalTax / safeTransfer) * 100 : 0;

  return {
    taxableRounded,
    taxableRaw,
    ratePct,
    effectiveTotalPct,
    rawTax,
    finalTax,
    haerteSaved,
    haerteActive: haerteSaved > 0,
    taxClass,
  };
};

export interface InheritanceTaxSummary {
  single: ErbStCalcDetail;
  effectiveCycles: ErbCyclesCount;
  cyclesTotalAllowance: number;
  cyclesTaxableTotal: number;
  cyclesTotalTax: number;
  cyclesHaerteSaved: number;
  savings10y: number;
  taxClass: ErbTaxClass;
}

export const computeInheritanceTaxSummary = (params: {
  transferMode: ErbTransferMode;
  relation: ErbRelationId;
  customAllowance: number;
  transferAmount: number;
  cyclesCount: ErbCyclesCount;
}): InheritanceTaxSummary => {
  const meta = getErbRelationMeta(params.relation);
  const taxClass = meta.getTaxClass(params.transferMode);
  const singleAllowance = Math.max(0, params.customAllowance);
  const single = calcExactErbSt(params.transferAmount, singleAllowance, taxClass);

  // Im Erbfall (im Todesfall) greift der Freibetrag ausschließlich 1× (keine 10-Jahres-Zyklen!)
  const effectiveCycles: ErbCyclesCount =
    params.transferMode === 'inherit' ? 1 : params.cyclesCount;
  const cyclesTotalAllowance = singleAllowance * effectiveCycles;
  const cyclesTaxableTotal = Math.max(
    0,
    params.transferAmount - cyclesTotalAllowance
  );

  const perCycleTransfer = Math.max(0, params.transferAmount) / effectiveCycles;
  const perCycleCalc = calcExactErbSt(perCycleTransfer, singleAllowance, taxClass);
  const cyclesTotalTax = Math.round(perCycleCalc.finalTax * effectiveCycles);
  const cyclesHaerteSaved = Math.round(perCycleCalc.haerteSaved * effectiveCycles);
  const savings10y = Math.max(0, single.finalTax - cyclesTotalTax);

  return {
    single,
    effectiveCycles,
    cyclesTotalAllowance,
    cyclesTaxableTotal,
    cyclesTotalTax,
    cyclesHaerteSaved,
    savings10y,
    taxClass,
  };
};

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Math.max(0, value))
  );

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatCompactAllowance = (value: number): string => {
  if (value >= 1_000_000 && value % 100_000 === 0) {
    return `${(value / 1_000_000).toLocaleString('de-DE', {
      maximumFractionDigits: 1,
    })}\u00a0Mio.\u00a0€`;
  }
  if (value >= 1000 && value % 1000 === 0) {
    return `${Math.round(value / 1000)}k\u00a0€`;
  }
  return formatEuro(value);
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value)}\u00a0%`;

export interface InheritanceTaxCardProps {
  transferMode: ErbTransferMode;
  relation: ErbRelationId;
  bothParents: boolean;
  customAllowance: number;
  transferAmount: number;
  cyclesCount: ErbCyclesCount;
  recipients: ErbRecipientItem[];
  assetGainSharePct: number;
  stage1EndNominal: number;
  trackerRealGainSharePct?: number | null;
  trackerLatentTaxSummary?: PortfolioLatentTaxSummary | null;
  onPatch: (patch: {
    erbTransferMode?: ErbTransferMode;
    erbRelation?: ErbRelationId;
    erbBothParents?: boolean;
    erbCustomAllowance?: number;
    erbTransferAmount?: number;
    erbCyclesCount?: ErbCyclesCount;
    erbRecipients?: ErbRecipientItem[];
    erbAssetGainSharePct?: number;
  }) => void;
  onNavigateTab?: (tab: DashboardTabId) => void;
}

export const InheritanceTaxCard: React.FC<InheritanceTaxCardProps> = ({
  transferMode,
  relation,
  bothParents,
  customAllowance,
  transferAmount,
  cyclesCount,
  recipients,
  assetGainSharePct,
  stage1EndNominal,
  trackerRealGainSharePct = null,
  trackerLatentTaxSummary = null,
  onPatch,
  onNavigateTab,
}) => {
  const [isMultiOpen, setIsMultiOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [openRecipientId, setOpenRecipientId] = useState<string | null>(null);
  const [isTaxClassesOpenMobile, setIsTaxClassesOpenMobile] = useState<boolean>(false);
  const [openKnowledgeId, setOpenKnowledgeId] = useState<string | null>(null);
  const [cycleIcsFeedback, setCycleIcsFeedback] = useState<boolean>(false);
  const baseYear = new Date().getFullYear();

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsMultiOpen(true);
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const isInheritMode = transferMode === 'inherit';
  const effectiveCycles: ErbCyclesCount = isInheritMode ? 1 : cyclesCount;

  const activeMeta = getErbRelationMeta(relation);
  const statutoryDefault = activeMeta.getAllowance(
    transferMode,
    relation === 'child' ? bothParents : false
  );

  const summary = useMemo(
    () =>
      computeInheritanceTaxSummary({
        transferMode,
        relation,
        customAllowance,
        transferAmount,
        cyclesCount,
      }),
    [transferMode, relation, customAllowance, transferAmount, cyclesCount]
  );

  const handleModeChange = (nextMode: ErbTransferMode) => {
    if (nextMode === transferMode) return;
    const prevStatutory = activeMeta.getAllowance(
      transferMode,
      relation === 'child' ? bothParents : false
    );
    const nextStatutory = activeMeta.getAllowance(
      nextMode,
      relation === 'child' ? bothParents : false
    );
    const shouldSyncAllowance = Math.abs(customAllowance - prevStatutory) < 1;
    onPatch({
      erbTransferMode: nextMode,
      ...(shouldSyncAllowance ? { erbCustomAllowance: nextStatutory } : {}),
    });
  };

  const handleCompareWithGiftStaffelung = () => {
    const prevStatutory = activeMeta.getAllowance(
      'inherit',
      relation === 'child' ? bothParents : false
    );
    const nextStatutory = activeMeta.getAllowance(
      'gift',
      relation === 'child' ? bothParents : false
    );
    const shouldSyncAllowance = Math.abs(customAllowance - prevStatutory) < 1;
    onPatch({
      erbTransferMode: 'gift',
      ...(cyclesCount === 1 ? { erbCyclesCount: 2 } : {}),
      ...(shouldSyncAllowance ? { erbCustomAllowance: nextStatutory } : {}),
    });
  };

  const handleSelectRelation = (nextRel: ErbRelationId) => {
    const meta = getErbRelationMeta(nextRel);
    const nextBoth = nextRel === 'child' ? bothParents : false;
    const nextAllowance = meta.getAllowance(transferMode, nextBoth);
    onPatch({
      erbRelation: nextRel,
      erbCustomAllowance: nextAllowance,
    });
  };

  const handleToggleBothParents = () => {
    const nextBoth = !bothParents;
    const nextAllowance =
      relation === 'child'
        ? nextBoth
          ? Math.abs(customAllowance - 400_000) < 1
            ? 800_000
            : customAllowance * 2
          : Math.abs(customAllowance - 800_000) < 1
            ? 400_000
            : Math.round(customAllowance / 2)
        : customAllowance;
    onPatch({
      erbBothParents: nextBoth,
      ...(relation === 'child' ? { erbCustomAllowance: nextAllowance } : {}),
    });
  };

  // --- Lokaler .ics-Export für die nächste 10-Jahres-Schenkung (heute + 10 Jahre + 1 Tag) ---
  const handleExportNext10YearIcs = () => {
    if (typeof document === 'undefined') return;
    const now = new Date();
    const target = new Date(
      now.getFullYear() + 10,
      now.getMonth(),
      now.getDate() + 1
    );
    const end = new Date(
      target.getFullYear(),
      target.getMonth(),
      target.getDate() + 1
    );
    const fmtDate = (d: Date) =>
      `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
        d.getDate()
      ).padStart(2, '0')}`;
    const dtStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const giftAllowance = activeMeta.getAllowance(
      'gift',
      relation === 'child' ? bothParents : false
    );

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Yagibasan Capital//10-Jahres-Schenkungszyklus//DE',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:yc-10y-gift-cycle-${fmtDate(target)}@yagibasan-capital.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${fmtDate(target)}`,
      `DTEND;VALUE=DATE:${fmtDate(end)}`,
      `SUMMARY:10-Jahres-Schenkungsfreibetrag wieder voll verfügbar (${activeMeta.shortLabel})`,
      `DESCRIPTION:Nach Ablauf von 10 Jahren + 1 Tag (§ 14 ErbStG) lebt der Schenkungsfreibetrag für ${activeMeta.shortLabel} (Richtwert ${formatEuro(giftAllowance)}) neu auf. Bitte rechtzeitig mit Steuerberatung / Notariat abstimmen.`,
      'END:VEVENT',
      'END:VCALENDAR',
    ];

    const blob = new Blob([icsLines.join('\r\n')], {
      type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yagibasan-10-jahres-schenkung-${target.getFullYear()}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setCycleIcsFeedback(true);
    window.setTimeout(() => setCycleIcsFeedback(false), 3000);
  };

  // --- Mehrere-Empfänger-Berechnung (respektiert effectiveCycles = 1 im Erbfall) ---
  const safeRecipients =
    recipients.length > 0 ? recipients.slice(0, 4) : DEFAULT_ERB_RECIPIENTS;

  const multiSim = useMemo(() => {
    let totalAmount = 0;
    let totalAllowance1x = 0;
    let totalAllowanceCycles = 0;
    let totalTax1x = 0;
    let totalTaxCycles = 0;

    const rows = safeRecipients.map((rec) => {
      const meta = getErbRelationMeta(rec.relation);
      const allow = meta.getAllowance(
        transferMode,
        rec.relation === 'child' ? Boolean(rec.bothParents) : false
      );
      const tClass = meta.getTaxClass(transferMode);
      const amt = Math.max(0, rec.amount);
      const calc1x = calcExactErbSt(amt, allow, tClass);
      const perCycle = amt / effectiveCycles;
      const calcCycle = calcExactErbSt(perCycle, allow, tClass);
      const taxCycles = Math.round(calcCycle.finalTax * effectiveCycles);

      totalAmount += amt;
      totalAllowance1x += allow;
      totalAllowanceCycles += allow * effectiveCycles;
      totalTax1x += calc1x.finalTax;
      totalTaxCycles += taxCycles;

      return {
        rec,
        meta,
        allow,
        tClass,
        calc1x,
        taxCycles,
      };
    });

    // Referenz: Gesamtsumme einmalig an nur den 1. Empfänger übertragen
    const first = rows[0];
    const singleConcentratedTax = first
      ? calcExactErbSt(totalAmount, first.allow, first.tClass).finalTax
      : 0;
    const combinedSavings = Math.max(0, singleConcentratedTax - totalTaxCycles);

    return {
      rows,
      totalAmount,
      totalAllowance1x,
      totalAllowanceCycles,
      totalTax1x,
      totalTaxCycles,
      singleConcentratedTax,
      combinedSavings,
    };
  }, [safeRecipients, transferMode, effectiveCycles]);

  const handleAddRecipient = () => {
    if (safeRecipients.length >= 4) return;
    const nextIdx = safeRecipients.length + 1;
    const presets: { label: string; relation: ErbRelationId; amount: number }[] = [
      { label: 'Kind 1', relation: 'child', amount: 250_000 },
      { label: 'Kind 2', relation: 'child', amount: 250_000 },
      { label: 'Enkelkind', relation: 'grandchild', amount: 200_000 },
      { label: 'Ehepartner', relation: 'spouse', amount: 300_000 },
    ];
    const preset = presets[(nextIdx - 1) % presets.length];
    const newId = `rec-${Date.now()}-${nextIdx}`;
    const nextList: ErbRecipientItem[] = [
      ...safeRecipients,
      {
        id: newId,
        label: safeRecipients.some((r) => r.label === preset.label)
          ? `Empfänger ${nextIdx}`
          : preset.label,
        relation: preset.relation,
        amount: preset.amount,
        bothParents: false,
      },
    ];
    onPatch({ erbRecipients: nextList });
    setOpenRecipientId(newId);
  };

  const handleUpdateRecipient = (
    id: string,
    patch: Partial<ErbRecipientItem>
  ) => {
    onPatch({
      erbRecipients: safeRecipients.map((r) =>
        r.id === id ? { ...r, ...patch } : r
      ),
    });
  };

  const handleRemoveRecipient = (id: string) => {
    if (safeRecipients.length <= 1) return;
    onPatch({
      erbRecipients: safeRecipients.filter((r) => r.id !== id),
    });
  };

  const handleSplitTransferToRecipients = () => {
    if (safeRecipients.length === 0) return;
    const baseShare = Math.floor(transferAmount / safeRecipients.length);
    let distributed = 0;
    const next = safeRecipients.map((r, i) => {
      const amt =
        i === safeRecipients.length - 1
          ? Math.max(0, transferAmount - distributed)
          : baseShare;
      distributed += amt;
      return { ...r, amount: amt };
    });
    onPatch({ erbRecipients: next });
  };

  // --- Fußstapfentheorie (Latente Abgeltungsteuer im übertragenen Depot) ---
  const gainShare = clamp(Math.round(assetGainSharePct), 0, 90);
  const latentGainEuro = Math.round(transferAmount * (gainShare / 100));
  // Aktien-ETF mit 30 % Teilfreistellung -> 70 % * 26,375 % = 18,4625 % (ohne KiSt / Sparer-Pauschbetrag)
  const latentEtfTaxEuro = Math.round(latentGainEuro * 0.7 * 0.26375);
  // Einzelaktien ohne Teilfreistellung -> 26,375 % (25 % KapESt + 5,5 % Soli)
  const latentStockTaxEuro = Math.round(latentGainEuro * 0.26375);
  const economicNetEtfEuro = Math.max(0, transferAmount - latentEtfTaxEuro);

  const cycleButtons: readonly {
    count: ErbCyclesCount;
    label: string;
    shortTime: string;
    calYear: number;
  }[] = [
    {
      count: 1,
      label: isInheritMode ? '1× (im Erbfall)' : '1× (heute)',
      shortTime: 'Tag 0',
      calYear: baseYear,
    },
    {
      count: 2,
      label: `2× (nach 10 J. · ${baseYear + 10})`,
      shortTime: 'Jahr 10 + 1 Tag',
      calYear: baseYear + 10,
    },
    {
      count: 3,
      label: `3× (nach 20 J. · ${baseYear + 20})`,
      shortTime: 'Jahr 20 + 1 Tag',
      calYear: baseYear + 20,
    },
    {
      count: 4,
      label: `4× (nach 30 J. · ${baseYear + 30})`,
      shortTime: 'Jahr 30 + 1 Tag',
      calYear: baseYear + 30,
    },
  ];

  const sliderMax = Math.max(
    2_000_000,
    Math.ceil(transferAmount / 500_000) * 500_000
  );
  const sliderPct = clamp((transferAmount / sliderMax) * 100, 0, 100);

  const shortCycleSpanLabel =
    effectiveCycles === 1
      ? 'Tag\u00a00'
      : effectiveCycles === 2
        ? 'Tag\u00a00 + J10+1'
        : effectiveCycles === 3
          ? 'Tag\u00a00 bis J20+1'
          : 'Tag\u00a00 bis J30+1';

  const quickRelations: readonly {
    id: ErbRelationId;
    shortName: string;
  }[] = [
    { id: 'spouse', shortName: 'Partner' },
    { id: 'child', shortName: 'Kind' },
    { id: 'grandchild', shortName: 'Enkel' },
  ];

  const multiDiffersFromTransfer =
    Math.round(multiSim.totalAmount) !== Math.round(transferAmount);

  return (
    <div className={`wb-card ${SURFACE_STAGE} p-4 sm:p-5 lg:p-6 space-y-5 lg:space-y-6`}>
      {/* Kartenkopf + Modus-Toggle Schenkung vs. Erbfall */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3.5 lg:gap-4 border-b border-white/10 pb-4">
        <div className="space-y-1 min-w-0">
          <p className="hidden lg:block wb-print-block wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            03A · § 16 &amp; § 19 ErbStG · Inkl. § 19 Abs. 3 Härteausgleich (Stand 12/2026)
          </p>
          <h3 className="hidden lg:block wb-print-block wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
            Erbschaft- &amp; Schenkungsteuer-Rechner
          </h3>
          <p className="wb-print-muted text-xs leading-relaxed text-[#efe7dd]/65 max-w-2xl">
            Alle drei Steuerklassen sauber getrennt – prüfe Freibeträge, den echten 10-Jahres-Rhythmus und die Wirkung von Familien-Verteilung.
          </p>
        </div>

        {/* Mobil (< lg): Label + (i) oben, darunter grid-cols-2 2-zeilig */}
        <div className="wb-no-print lg:hidden space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11.5px]">
            <span className="font-semibold text-[#efe7dd]/80">Art des Übergangs</span>
            <InfoTooltip
              title="Schenkung vs. Erbfall"
              text={'Wichtigster Unterschied nach § 15 / § 16 ErbStG: Eltern & Großeltern haben im Erbfall 100.000\u00a0€ Freibetrag in Steuerklasse I (7–30\u00a0%), bei einer Schenkung zu Lebzeiten aber nur 20.000\u00a0€ in Steuerklasse II (15–43\u00a0%).'}
            />
          </div>
          <div
            role="group"
            aria-label="Übertragungsart Schenkung oder Erbfall"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0d0d0d] p-1"
          >
            <button
              type="button"
              onClick={() => handleModeChange('gift')}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg px-2 py-1.5 leading-tight whitespace-nowrap transition cursor-pointer ${
                transferMode === 'gift'
                  ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              <span className="text-[12.5px] font-semibold">Schenkung</span>
              <span
                className={`mt-0.5 text-[10.5px] ${
                  transferMode === 'gift' ? 'text-[#e0937a]' : 'text-[#efe7dd]/50'
                }`}
              >
                zu Lebzeiten
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('inherit')}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg px-2 py-1.5 leading-tight whitespace-nowrap transition cursor-pointer ${
                transferMode === 'inherit'
                  ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              <span className="text-[12.5px] font-semibold">Erbfall</span>
              <span
                className={`mt-0.5 text-[10.5px] ${
                  transferMode === 'inherit' ? 'text-[#e0937a]' : 'text-[#efe7dd]/50'
                }`}
              >
                im Todesfall
              </span>
            </button>
          </div>
        </div>

        {/* Desktop (lg+): Original Modus-Toggle */}
        <div className="wb-no-print hidden lg:flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Übertragungsart Schenkung oder Erbfall"
            className="inline-flex flex-wrap rounded-xl border border-white/10 bg-[#0d0d0d] p-1 gap-1"
          >
            <button
              type="button"
              onClick={() => handleModeChange('gift')}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                transferMode === 'gift'
                  ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              Schenkung (zu Lebzeiten)
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('inherit')}
              className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                transferMode === 'inherit'
                  ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              Erbfall (im Todesfall)
            </button>
          </div>
          <InfoTooltip
            title="Schenkung vs. Erbfall"
            text={'Wichtigster Unterschied nach § 15 / § 16 ErbStG: Eltern & Großeltern haben im Erbfall 100.000\u00a0€ Freibetrag in Steuerklasse I (7–30\u00a0%), bei einer Schenkung zu Lebzeiten aber nur 20.000\u00a0€ in Steuerklasse II (15–43\u00a0%).'}
          />
        </div>
      </div>

      {/* Verwandtschaftsverhältnis */}
      <div className="space-y-2.5 lg:space-y-3">
        <div className="flex items-center justify-between gap-1.5 text-xs">
          <span className="flex items-center gap-1 min-w-0 font-semibold text-[#efe7dd]/80">
            <span className="lg:hidden text-[11px] whitespace-nowrap">Verwandtschaftsverhältnis</span>
            <span className="hidden lg:inline">
              Verwandtschaftsverhältnis des Empfängers (§ 15 / § 16 ErbStG):
            </span>
            <span className="lg:hidden shrink-0">
              <InfoTooltip
                title="Steuerklassen & Freibeträge (§ 15 / § 16 ErbStG)"
                text="Der persönliche Freibetrag und die Steuerklasse (I, II oder III) richten sich nach dem Verwandtschaftsgrad zum Übertragenden."
              />
            </span>
          </span>
          <span className="shrink-0 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 lg:px-2.5 py-0.5 text-[10px] lg:text-[11px] font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
            <span className="lg:hidden">
              Kl.{'\u00a0'}{summary.taxClass} · {activeMeta.rateRangeHint(transferMode)}
            </span>
            <span className="hidden lg:inline">
              Aktiv: Steuerklasse{'\u00a0'}{summary.taxClass} ({activeMeta.rateRangeHint(transferMode)})
            </span>
          </span>
        </div>

        {/* Mobil (< lg): 3 Schnell-Chips + Dropdown für alle 7 Gruppen + einklappbare Steuerklassen */}
        <div className="wb-no-print lg:hidden print:hidden space-y-2">
          <div className="grid grid-cols-3 gap-1.5 tabular-nums">
            {quickRelations.map((qr) => {
              const meta = getErbRelationMeta(qr.id);
              const isSelected = relation === qr.id;
              const relAllow = meta.getAllowance(
                transferMode,
                qr.id === 'child' ? bothParents : false
              );
              return (
                <button
                  key={qr.id}
                  type="button"
                  onClick={() => handleSelectRelation(qr.id)}
                  className={`flex min-h-[46px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 leading-tight whitespace-nowrap transition cursor-pointer ${
                    isSelected
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.16] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="text-[12px] font-semibold">{qr.shortName}</span>
                  <span
                    className={`mt-0.5 text-[10.5px] font-bold ${
                      isSelected ? 'text-[#e0937a]' : 'text-[#efe7dd]/55'
                    }`}
                  >
                    {formatCompactAllowance(relAllow)}
                  </span>
                </button>
              );
            })}
          </div>

          <QuietSelect
            id="erb-relation-mobile-select"
            ariaLabel="Verwandtschaftsverhältnis wählen"
            sheetTitle="Alle 7 Verwandtschaftsgruppen"
            value={relation}
            onChange={(val) => handleSelectRelation(val as ErbRelationId)}
            options={ERB_RELATIONS.map((relOpt) => {
              const optAllow = relOpt.getAllowance(
                transferMode,
                relOpt.id === 'child' ? bothParents : false
              );
              const optClass = relOpt.getTaxClass(transferMode);
              return {
                value: relOpt.id,
                label: `${relOpt.label} (${formatCompactAllowance(optAllow)})`,
                sublabel: `Steuerklasse\u00a0${optClass} · ${relOpt.rateRangeHint(transferMode)}`,
              };
            })}
            triggerClassName="bg-[#0d0d0d] border-white/10 text-[12.5px]"
          />

          <div className="rounded-xl border border-white/[0.09] bg-[#151413] overflow-hidden">
            <button
              type="button"
              aria-expanded={isTaxClassesOpenMobile}
              onClick={() => setIsTaxClassesOpenMobile((prev) => !prev)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-[11.5px] font-semibold text-[#efe7dd]/80 transition cursor-pointer"
            >
              <span>Steuerklassen I–III im Überblick</span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
                  isTaxClassesOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </button>
            {isTaxClassesOpenMobile && (
              <div className="border-t border-white/[0.07] px-3.5 py-2.5 space-y-1.5 text-[11px] leading-snug text-[#efe7dd]/75 tabular-nums">
                <p className="flex items-start justify-between gap-2">
                  <span className={`font-bold shrink-0 whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                    Kl.{'\u00a0'}I
                  </span>
                  <span className="text-right">
                    7–30{'\u00a0'}% · Partner, Kinder, Enkel
                  </span>
                </p>
                <p className="flex items-start justify-between gap-2">
                  <span className={`font-bold shrink-0 whitespace-nowrap ${STATUS_HINT.text}`}>
                    Kl.{'\u00a0'}II
                  </span>
                  <span className="text-right">
                    15–43{'\u00a0'}% · Geschwister, Eltern bei Schenkung
                  </span>
                </p>
                <p className="flex items-start justify-between gap-2">
                  <span className={`font-bold shrink-0 whitespace-nowrap ${STATUS_CAUTION.text}`}>
                    Kl.{'\u00a0'}III
                  </span>
                  <span className="text-right">
                    30 / 50{'\u00a0'}% · Unverh. Partner, Sonstige
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Desktop (lg+) & Print: Original 4×2 Grid */}
        <div className="hidden lg:grid wb-print-grid grid-cols-4 gap-2">
          {ERB_RELATIONS.map((rel) => {
            const isSelected = relation === rel.id;
            const relAllowance = rel.getAllowance(
              transferMode,
              rel.id === 'child' ? bothParents : false
            );
            const relClass = rel.getTaxClass(transferMode);
            const classPillCls =
              relClass === 'I'
                ? STATUS_POSITIVE.pill
                : relClass === 'II'
                  ? STATUS_HINT.pill
                  : STATUS_CAUTION.pill;

            return (
              <button
                key={rel.id}
                type="button"
                onClick={() => handleSelectRelation(rel.id)}
                className={`min-h-[60px] rounded-xl border px-3 py-2.5 text-left transition cursor-pointer flex flex-col justify-between gap-1 ${
                  isSelected
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.16] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                }`}
              >
                <span className="block text-[11.5px] font-semibold leading-snug">
                  {rel.label}
                </span>
                <span className="flex flex-wrap items-center justify-between gap-1.5 w-full pt-0.5">
                  <span className="text-xs font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                    {formatEuro(relAllowance)}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold tabular-nums whitespace-nowrap ${classPillCls}`}
                  >
                    Klasse{'\u00a0'}{relClass}
                  </span>
                </span>
              </button>
            );
          })}

          {/* 8. Kachel (nicht klickbar): Steuerklassen auf einen Blick */}
          <div
            aria-label="Steuerklassen nach § 19 ErbStG auf einen Blick"
            className="min-h-[60px] rounded-xl border border-white/[0.08] bg-[#0c0b0b]/90 px-3 py-2.5 flex flex-col justify-between gap-1.5"
          >
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#e0937a]/85">
              Steuerklassen auf einen Blick
            </span>
            <div className="space-y-0.5 text-[10px] leading-tight text-[#efe7dd]/70 tabular-nums">
              <p className="flex items-start justify-between gap-2">
                <span className={`font-bold shrink-0 whitespace-nowrap ${STATUS_POSITIVE.text}`}>
                  Kl.{'\u00a0'}I
                </span>
                <span className="text-right leading-snug">
                  7–30{'\u00a0'}% · Partner, Kinder, Enkel
                </span>
              </p>
              <p className="flex items-start justify-between gap-2">
                <span className={`font-bold shrink-0 whitespace-nowrap ${STATUS_HINT.text}`}>
                  Kl.{'\u00a0'}II
                </span>
                <span className="text-right leading-snug">
                  15–43{'\u00a0'}% · Geschw., Eltern bei Schenkung
                </span>
              </p>
              <p className="flex items-start justify-between gap-2">
                <span className={`font-bold shrink-0 whitespace-nowrap ${STATUS_CAUTION.text}`}>
                  Kl.{'\u00a0'}III
                </span>
                <span className="text-right leading-snug">
                  30 / 50{'\u00a0'}% · Unverh. Partner, Sonstige
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Zusatz-Toggle speziell für Eigenes Kind / Stiefkind: Von beiden Elternteilen nutzen (× 2 = 800.000 €) */}
        {relation === 'child' && (
          <>
            {/* Mobil (< lg): schlanke 1-Zeilen-Switch-Reihe */}
            <div className="wb-no-print lg:hidden flex items-center justify-between gap-3 rounded-xl border border-[#e0937a]/25 bg-[#151210] px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12px] font-semibold text-[#efe7dd] leading-tight">
                    Von beiden Elternteilen nutzen
                  </span>
                  <InfoTooltip
                    title={'Freibetrag von beiden Elternteilen (2 × 400.000\u00a0€)'}
                    text={'Der Freibetrag von 400.000\u00a0€ gilt pro Elternteil und Kind. Kommt das Vermögen von beiden Eltern getrennt, sind 800.000\u00a0€ je Kind steuerfrei.'}
                  />
                </div>
                <p className="mt-0.5 text-[11px] text-[#efe7dd]/60 tabular-nums whitespace-nowrap">
                  2{'\u00a0'}×{'\u00a0'}400k{'\u00a0'}€ = 800k{'\u00a0'}€
                  {isInheritMode ? ' · beide Elternteile' : ''}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={bothParents}
                aria-label="Von beiden Elternteilen nutzen (800.000 Euro Freibetrag)"
                onClick={handleToggleBothParents}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition cursor-pointer ${
                  bothParents
                    ? 'border-[#7ab093]/60 bg-[#7ab093]/25'
                    : 'border-white/15 bg-[#0b0b0b]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-5 w-5 rounded-full transition-transform ${
                    bothParents
                      ? 'translate-x-6 bg-[#7ab093]'
                      : 'translate-x-1 bg-[#efe7dd]/50'
                  }`}
                />
              </button>
            </div>

            {/* Desktop (lg+): Original Switch-Leiste */}
            <div className="wb-no-print hidden lg:flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e0937a]/30 bg-[#151210] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <Users className="h-4 w-4 shrink-0 text-[#e0937a]" />
                <span className="text-[#efe7dd]/90">
                  <strong>Von beiden Elternteilen nutzen (×{'\u00a0'}2 = 800.000{'\u00a0'}€)</strong>
                  <span className="text-[#efe7dd]/60">
                    {' '}
                    {isInheritMode
                      ? '(nur bei Erwerb von beiden Elternteilen)'
                      : '– je 400.000\u00a0€ pro Elternteil'}
                  </span>
                </span>
                <InfoTooltip
                  title={'Freibetrag von beiden Elternteilen (2 × 400.000\u00a0€)'}
                  text={'Der Freibetrag von 400.000\u00a0€ gilt pro Elternteil und Kind. Kommt das Vermögen von beiden Eltern getrennt (oder nach vorheriger steuerfreier Ehegatten-Schenkung ohne Kettenschenkungs-Zwang), sind 800.000\u00a0€ je Kind steuerfrei.'}
                />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={bothParents}
                aria-label="Von beiden Elternteilen nutzen (800.000 Euro Freibetrag)"
                onClick={handleToggleBothParents}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                  bothParents
                    ? 'border-[#7ab093]/55 bg-[#7ab093]/15 text-[#7ab093]'
                    : 'border-white/15 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                }`}
              >
                <span>{bothParents ? 'Aktiv: 800.000\u00a0€' : 'Aktivieren (×\u00a02)'}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Steuerungs-Panel: Freibetrag, Geplanter Übertrag, 10-Jahres-Rhythmus + .ics-Erinnerung */}
      <div className={`wb-no-print ${SURFACE_CONTROL} p-3.5 sm:p-4 lg:p-5 space-y-4 lg:space-y-5`}>
        {/* Mobil (< lg): grid-cols-2 für Freibetrag + Übertrag, darunter Slider + 1-Zeilen-Chip */}
        <div className="lg:hidden space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5 items-end">
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <label
                  htmlFor="erb-custom-allowance-mobile"
                  className="text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap"
                >
                  {isInheritMode ? 'Freibetrag (Erbf.)' : 'Freibetrag (10\u00a0J.)'}
                </label>
                <InfoTooltip
                  title="Persönlicher Freibetrag (§ 16 ErbStG)"
                  text="Wird automatisch passend zur Beziehung gesetzt, lässt sich aber frei anpassen – etwa falls bereits ein Teil in den letzten 10 Jahren genutzt wurde."
                />
              </div>
              <div className="relative mt-1.5">
                <input
                  id="erb-custom-allowance-mobile"
                  type="text"
                  inputMode="numeric"
                  value={formatIntDE(customAllowance)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    const next =
                      digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                    if (Number.isFinite(next)) {
                      onPatch({ erbCustomAllowance: next });
                    }
                  }}
                  className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-2.5 pr-7 text-[13px] font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
                >
                  €
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <label
                  htmlFor="erb-transfer-amount-mobile"
                  className="text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap"
                >
                  Geplanter Übertrag
                </label>
                <InfoTooltip
                  title="Geplanter Übertrag"
                  text="Gesamter Vermögenswert (Steuerwert nach BewG), der übertragen werden soll."
                />
              </div>
              <div className="relative mt-1.5">
                <input
                  id="erb-transfer-amount-mobile"
                  type="text"
                  inputMode="numeric"
                  value={formatIntDE(transferAmount)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    const next =
                      digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                    if (Number.isFinite(next)) {
                      onPatch({ erbTransferAmount: next });
                    }
                  }}
                  className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-2.5 pr-7 text-[13px] font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
                >
                  €
                </span>
              </div>
            </div>
          </div>

          <div className="flex min-h-[34px] items-center px-0.5">
            <input
              type="range"
              min={0}
              max={sliderMax}
              step={10000}
              aria-label="Geplanter Übertrag als Schieberegler"
              value={Math.min(sliderMax, transferAmount)}
              onChange={(e) =>
                onPatch({ erbTransferAmount: Number(e.target.value) })
              }
              className="wb-slider"
              style={{
                background: `linear-gradient(to right, #e0937a 0%, #e0937a ${sliderPct}%, #222222 ${sliderPct}%, #222222 100%)`,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onPatch({ erbTransferAmount: Math.round(stage1EndNominal) })
              }
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap tabular-nums"
            >
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              <span>
                Aus Gen.{'\u00a0'}1 übernehmen ({formatEuro(stage1EndNominal)})
              </span>
            </button>
            {Math.abs(customAllowance - statutoryDefault) >= 1 && (
              <button
                type="button"
                onClick={() => onPatch({ erbCustomAllowance: statutoryDefault })}
                className="inline-flex min-h-[40px] shrink-0 items-center rounded-xl border border-white/15 bg-[#0d0d0d] px-2.5 text-[11px] font-semibold text-[#efe7dd]/80 whitespace-nowrap tabular-nums cursor-pointer"
              >
                FB{'\u00a0'}{formatCompactAllowance(statutoryDefault)}
              </button>
            )}
          </div>
        </div>

        {/* Desktop (lg+): Original 12-Spalten-Steuerung */}
        <div className="hidden lg:grid grid-cols-12 gap-4 items-end text-xs">
          {/* 1. Freibetrag (€, editierbar) */}
          <div className="col-span-4 min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="erb-custom-allowance"
                  className="text-[11px] font-medium text-[#efe7dd]/75"
                >
                  {isInheritMode
                    ? 'Freibetrag im Erbfall (€, editierbar)'
                    : 'Freibetrag je 10 J. (€, editierbar)'}
                </label>
                <InfoTooltip
                  title="Persönlicher Freibetrag (§ 16 ErbStG)"
                  text="Wird automatisch passend zur gewählten Beziehung und Übertragungsart gesetzt, lässt sich aber frei anpassen – etwa falls ein Teil des Freibetrags in den letzten 10 Jahren bereits genutzt wurde."
                />
              </div>
              {Math.abs(customAllowance - statutoryDefault) >= 1 && (
                <button
                  type="button"
                  onClick={() => onPatch({ erbCustomAllowance: statutoryDefault })}
                  className="inline-flex min-h-[44px] items-center text-[10.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline cursor-pointer bg-transparent border-0 whitespace-nowrap"
                >
                  Standard ({formatCompactAllowance(statutoryDefault)})
                </button>
              )}
            </div>
            <div className="relative mt-1.5">
              <input
                id="erb-custom-allowance"
                type="text"
                inputMode="numeric"
                value={formatIntDE(customAllowance)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  const next =
                    digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                  if (Number.isFinite(next)) {
                    onPatch({ erbCustomAllowance: next });
                  }
                }}
                className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
              >
                €
              </span>
            </div>
          </div>

          {/* 2. Geplanter Übertrag (€) */}
          <div className="col-span-8 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="erb-transfer-amount-input"
                  className="text-[11px] font-medium text-[#efe7dd]/75"
                >
                  Geplanter Übertrag (€)
                </label>
                <InfoTooltip
                  title="Geplanter Übertrag"
                  text="Gesamter Vermögenswert (Steuerwert nach BewG), der übertragen werden soll."
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  onPatch({ erbTransferAmount: Math.round(stage1EndNominal) })
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer tabular-nums whitespace-nowrap"
              >
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Aus 3-Generationen-Hebel übernehmen ({formatEuro(stage1EndNominal)})
                </span>
              </button>
            </div>

            <div className="grid grid-cols-12 gap-2.5 items-center">
              <div className="col-span-5 relative">
                <input
                  id="erb-transfer-amount-input"
                  type="text"
                  inputMode="numeric"
                  value={formatIntDE(transferAmount)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    const next =
                      digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                    if (Number.isFinite(next)) {
                      onPatch({ erbTransferAmount: next });
                    }
                  }}
                  className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-sm font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
                >
                  €
                </span>
              </div>

              <div className="col-span-7 flex min-h-[44px] items-center rounded-xl border border-white/10 bg-[#0b0b0b] px-3">
                <input
                  type="range"
                  min={0}
                  max={sliderMax}
                  step={10000}
                  aria-label="Geplanter Übertrag als Schieberegler"
                  value={Math.min(sliderMax, transferAmount)}
                  onChange={(e) =>
                    onPatch({ erbTransferAmount: Number(e.target.value) })
                  }
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${sliderPct}%, #222222 ${sliderPct}%, #222222 100%)`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 3. Korrigierter 10-Jahres-Rhythmus (gesperrt auf 1× im Erbfall!) + .ics-Erinnerung */}
        <div className="pt-3 border-t border-white/10 space-y-2.5 lg:space-y-3">
          {/* Mobil (< lg): 1 kompakte Zeile Label + grid-cols-4 + 1 ruhige Info-/.ics-Zeile */}
          <div className="lg:hidden space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[#efe7dd]">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                <span>10-Jahres-Rhythmus (§{'\u00a0'}14)</span>
                <InfoTooltip
                  title="Korrekte 10-Jahres-Zählung"
                  text="Der 1. Freibetrag steht sofort heute bereit. Nach 10 Jahren + 1 Tag steht bei Schenkungen zu Lebzeiten der 2. volle Freibetrag zur Verfügung. Im reinen Erbfall greift der Freibetrag nur einmalig (1×)."
                />
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 tabular-nums">
              {cycleButtons.map((cb) => {
                const lockedInInherit = isInheritMode && cb.count > 1;
                const active = effectiveCycles === cb.count;
                const reached = cb.count <= effectiveCycles;
                return (
                  <button
                    key={cb.count}
                    type="button"
                    disabled={lockedInInherit}
                    onClick={() => {
                      if (!lockedInInherit) {
                        onPatch({ erbCyclesCount: cb.count });
                      }
                    }}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 leading-tight whitespace-nowrap transition ${
                      lockedInInherit
                        ? 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/40 opacity-45 cursor-not-allowed'
                        : active
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] cursor-pointer'
                          : reached
                            ? 'border-[#e0937a]/40 bg-[#171311] text-[#efe7dd]/85 cursor-pointer'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45 cursor-pointer'
                    }`}
                  >
                    <span className="text-[13px] font-bold">{cb.count}×</span>
                    <span
                      className={`mt-0.5 text-[10.5px] font-medium ${
                        active || reached ? 'text-[#e0937a]' : 'text-[#efe7dd]/50'
                      }`}
                    >
                      {cb.calYear}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
              <span className="min-w-0 text-[#efe7dd]/70 leading-snug">
                Steuerfrei ({effectiveCycles}×):{' '}
                <strong className="text-[#e0937a] whitespace-nowrap">
                  {formatEuro(summary.cyclesTotalAllowance)}
                </strong>
                <span className="text-[#efe7dd]/50 whitespace-nowrap">
                  {' '}· {shortCycleSpanLabel}
                </span>
              </span>

              <button
                type="button"
                onClick={handleExportNext10YearIcs}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#0d0d0d] px-2.5 text-[11px] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/45 transition cursor-pointer whitespace-nowrap"
              >
                <Calendar className="h-3 w-3 shrink-0 text-[#e0937a]" />
                <span>{cycleIcsFeedback ? 'Gespeichert ✓' : 'Erinnern (.ics)'}</span>
              </button>
            </div>
          </div>

          {/* Desktop (lg+): Original 10-Jahres-Header + 4 Buttons */}
          <div className="hidden lg:block space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                <span className="font-semibold text-[#efe7dd]">
                  10-Jahres-Rhythmus (§ 14 ErbStG – Freibetrag lebt alle 10 Jahre neu auf)
                </span>
                <InfoTooltip
                  title="Korrekte 10-Jahres-Zählung"
                  text="Der 1. Freibetrag steht sofort heute bereit. Bereits nach 10 Jahren + 1 Tag steht bei Schenkungen zu Lebzeiten der 2. volle Freibetrag zur Verfügung. Im reinen Erbfall ohne vorherige Schenkung greift der Freibetrag nur einmalig (1×)."
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[11px] text-[#efe7dd]/65 tabular-nums whitespace-nowrap">
                  Steuerfrei über {effectiveCycles}×:{' '}
                  <strong className="text-[#e0937a]">
                    {formatEuro(summary.cyclesTotalAllowance)}
                  </strong>
                </span>

                <button
                  type="button"
                  onClick={handleExportNext10YearIcs}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#0d0d0d] px-3 py-1.5 text-[11px] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer tabular-nums whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>
                    {cycleIcsFeedback
                      ? `Erinnerung (${baseYear + 10}) gespeichert ✓`
                      : 'Nächsten Zyklus erinnern (.ics)'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {cycleButtons.map((cb) => {
                const lockedInInherit = isInheritMode && cb.count > 1;
                const active = effectiveCycles === cb.count;
                return (
                  <button
                    key={cb.count}
                    type="button"
                    disabled={lockedInInherit}
                    title={
                      lockedInInherit
                        ? 'Im Erbfall gilt der Freibetrag nur einmalig (1×) – wechsle auf „Schenkung zu Lebzeiten“, um 10-Jahres-Zyklen zu planen'
                        : undefined
                    }
                    onClick={() => {
                      if (!lockedInInherit) {
                        onPatch({ erbCyclesCount: cb.count });
                      }
                    }}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold tabular-nums whitespace-nowrap transition ${
                      lockedInInherit
                        ? 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/45 opacity-45 cursor-not-allowed'
                        : active
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] cursor-pointer'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45 cursor-pointer'
                    }`}
                  >
                    {cb.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ruhige Erklärung + 1-Klick-Wechsel bei aktivem Erbfall-Modus */}
          {isInheritMode && (
            <CompactWarningBanner
              tone="hint"
              summary="10-Jahres-Freibeträge nur per Schenkung nutzbar"
              quickActionLabel="Vergleichen"
              onQuickAction={handleCompareWithGiftStaffelung}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <span className="text-[#efe7dd]/90">
                  {relation === 'parents'
                    ? '10-Jahres-Freibeträge funktionieren nur durch rechtzeitige Schenkungen zu Lebzeiten — bei Eltern gelten dabei 20.000\u00a0€ in Kl.\u00a0II statt 100.000\u00a0€ in Kl.\u00a0I.'
                    : '10-Jahres-Freibeträge funktionieren nur durch rechtzeitige Schenkungen zu Lebzeiten. Im reinen Erbfall greift der persönliche Freibetrag einmalig.'}
                </span>
                <button
                  type="button"
                  onClick={handleCompareWithGiftStaffelung}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3.5 py-1.5 text-xs font-semibold text-[#efe7dd] hover:bg-[#e0937a]/25 transition cursor-pointer whitespace-nowrap"
                >
                  <span>Mit Schenkungs-Staffelung vergleichen</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                </button>
              </div>
            </CompactWarningBanner>
          )}

          {/* Visuelle Zeitstrahl-Grafik (nur Desktop lg+) */}
          <div className="hidden lg:block rounded-xl border border-white/[0.08] bg-[#0c0b0b] p-3 space-y-2">
            <div className="grid grid-cols-4 gap-2 tabular-nums">
              {cycleButtons.map((cb) => {
                const reached = cb.count <= effectiveCycles;
                return (
                  <div
                    key={cb.count}
                    className={`rounded-lg border px-2.5 py-2 transition ${
                      reached
                        ? 'border-[#e0937a]/40 bg-[#171311]'
                        : 'border-white/[0.06] bg-[#0f0f0f] opacity-45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-semibold text-[#efe7dd]/75 whitespace-nowrap">
                        {cb.shortTime}
                      </span>
                      <span className="text-[#e0937a]/85 font-bold whitespace-nowrap">
                        {cb.calYear}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-[#efe7dd] whitespace-nowrap">
                      {cb.count === 1 ? '' : '+'}
                      {formatCompactAllowance(customAllowance)}
                    </p>
                    <p className="text-[9.5px] text-[#efe7dd]/50">
                      {reached
                        ? `Stufe ${cb.count} aktiv`
                        : isInheritMode
                          ? 'inaktiv im Erbfall'
                          : 'inaktiv'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Mobil (< lg): 1 + 2-Hero-Ergebniskarten */}
      <div className="lg:hidden print:hidden space-y-2.5 tabular-nums">
        <div
          className={`rounded-2xl border p-4 space-y-1 ${
            summary.savings10y > 0
              ? 'border-[#7ab093]/40 bg-[#111714]'
              : 'border-white/[0.09] bg-[#161514]'
          }`}
        >
          <p
            className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
              summary.savings10y > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/65'
            }`}
          >
            10-Jahres-Steuervorteil
          </p>
          <p
            className={`yc-privacy-masked font-serif-elegant text-[26px] leading-tight font-bold whitespace-nowrap ${
              summary.savings10y > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]'
            }`}
          >
            {summary.savings10y > 0
              ? `+${formatEuro(summary.savings10y)} gespart`
              : isInheritMode
                ? '0\u00a0€ (nur bei Schenkung)'
                : '0\u00a0€ Differenz'}
          </p>
          <p className="text-[11.5px] text-[#efe7dd]/75 whitespace-nowrap">
            Netto nach ErbSt ({effectiveCycles}×):{' '}
            <strong className="yc-privacy-masked text-[#efe7dd]">
              {formatEuro(Math.max(0, transferAmount - summary.cyclesTotalTax))}
            </strong>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className={`${SURFACE_DATA} p-3 space-y-1 min-w-0`}>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#efe7dd]/65 whitespace-nowrap">
              {isInheritMode ? 'Erbfall (1×)' : '1× Einmalig'}
            </p>
            <p className="yc-privacy-masked font-serif-elegant text-xl leading-tight font-bold text-[#efe7dd] whitespace-nowrap">
              {formatEuro(summary.single.finalTax)}
            </p>
            <p className="text-[10.5px] text-[#efe7dd]/60 whitespace-nowrap">
              {formatPercent(summary.single.effectiveTotalPct, 1, 1)} eff. · Kl.{'\u00a0'}
              {summary.taxClass}
            </p>
            {summary.single.haerteActive && (
              <span
                className={`yc-privacy-masked inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold whitespace-nowrap ${STATUS_POSITIVE.pill}`}
              >
                §{'\u00a0'}19(3): −{formatEuro(summary.single.haerteSaved)}
              </span>
            )}
          </div>

          <div className="rounded-2xl border border-[#e0937a]/35 bg-[#151210] p-3 space-y-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#e0937a] whitespace-nowrap">
              Mit {effectiveCycles}× FB
            </p>
            <p className="yc-privacy-masked font-serif-elegant text-xl leading-tight font-bold text-[#e0937a] whitespace-nowrap">
              {formatEuro(summary.cyclesTotalTax)}
            </p>
            <p className="text-[10.5px] text-[#efe7dd]/65 whitespace-nowrap">
              FB: {formatCompactAllowance(summary.cyclesTotalAllowance)}
            </p>
          </div>
        </div>
      </div>

      {/* Desktop (lg+) & Print: Original 3 Ergebnis-Karten */}
      <div className="hidden lg:grid wb-print-grid grid-cols-3 gap-3.5 tabular-nums">
        {/* Karte 1: Einmaliger Übergang (1×) */}
        <div className={`wb-print-bg-soft ${SURFACE_DATA} p-4 space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/70">
              {isInheritMode ? 'Im Erbfall (1× Übergang)' : 'Einmaliger Übergang (1×)'}
            </p>
            <span className="text-[10px] font-semibold text-[#efe7dd]/55 whitespace-nowrap">
              Kl.{'\u00a0'}{summary.taxClass} · {summary.single.ratePct}{'\u00a0'}% Tarif
            </span>
          </div>
          <p className="yc-privacy-masked font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink whitespace-nowrap">
            {formatEuro(summary.single.finalTax)}
          </p>
          <p className="text-[11px] text-[#efe7dd]/70">
            Über Freibetrag:{' '}
            <strong className="yc-privacy-masked whitespace-nowrap">{formatEuro(summary.single.taxableRounded)}</strong>{' '}
            (frei:{' '}
            <span className="yc-privacy-masked whitespace-nowrap">{formatEuro(customAllowance)}</span>)
          </p>
          {summary.single.haerteActive ? (
            <div
              className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold ${STATUS_POSITIVE.pill}`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                § 19 Abs. 3 Härteausgleich spart {formatEuro(summary.single.haerteSaved)}{' '}
                (statt {formatEuro(summary.single.rawTax)})
              </span>
            </div>
          ) : (
            <p className="text-[10.5px] text-[#efe7dd]/50">
              Effektiv auf Gesamtbetrag:{' '}
              <span className="whitespace-nowrap">
                {formatPercent(summary.single.effectiveTotalPct, 1, 1)}
              </span>
            </p>
          )}
        </div>

        {/* Karte 2: Mit gewähltem 10-Jahres-Rhythmus */}
        <div className="wb-print-bg-soft rounded-2xl border border-[#e0937a]/40 bg-[#151210] p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
              Mit {effectiveCycles}× Freibetrag (
              {isInheritMode
                ? 'im Erbfall'
                : effectiveCycles === 1
                  ? 'heute'
                  : `nach ${(effectiveCycles - 1) * 10}\u00a0J.`}
              )
            </p>
            <Landmark className="h-4 w-4 shrink-0 text-[#e0937a]/80" />
          </div>
          <p className="yc-privacy-masked font-serif-elegant text-2xl font-bold text-[#e0937a] wb-print-accent whitespace-nowrap">
            {formatEuro(summary.cyclesTotalTax)}
          </p>
          <p className="text-[11px] text-[#efe7dd]/75">
            Gesamt-Freibetrag:{' '}
            <strong className="yc-privacy-masked whitespace-nowrap">{formatEuro(summary.cyclesTotalAllowance)}</strong>
          </p>
          <p className="text-[10.5px] text-[#efe7dd]/60">
            Über Freibetrag gesamt:{' '}
            <span className="whitespace-nowrap">{formatEuro(summary.cyclesTaxableTotal)}</span>
          </p>
        </div>

        {/* Karte 3: Steuer-Ersparnis & Netto beim Empfänger */}
        <div
          className={`wb-print-bg-soft rounded-2xl border p-4 space-y-1.5 ${
            summary.savings10y > 0
              ? 'border-[#7ab093]/40 bg-[#111714]'
              : 'border-white/10 bg-[#141313]'
          }`}
        >
          <p
            className={`text-[10px] font-bold uppercase tracking-wider ${
              summary.savings10y > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/70'
            }`}
          >
            10-Jahres-Steuervorteil
          </p>
          <p
            className={`font-serif-elegant text-2xl font-bold whitespace-nowrap ${
              summary.savings10y > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]'
            }`}
          >
            {summary.savings10y > 0
              ? `+${formatEuro(summary.savings10y)} gespart`
              : isInheritMode
                ? '0\u00a0€ (nur bei Schenkung)'
                : '0\u00a0€ Differenz'}
          </p>
          <p className="text-[11px] text-[#efe7dd]/75">
            Netto nach ErbSt ({effectiveCycles}×):{' '}
            <strong className="whitespace-nowrap">
              {formatEuro(Math.max(0, transferAmount - summary.cyclesTotalTax))}
            </strong>
          </p>
          <p className="text-[10.5px] text-[#efe7dd]/55">
            {isInheritMode
              ? 'Im Erbfall gilt 1× Freibetrag – für Staffelung auf Schenkung wechseln'
              : summary.single.finalTax === 0
                ? 'Bereits beim 1. Übergang zu 100\u00a0% steuerfrei'
                : effectiveCycles === 1
                  ? 'Wähle 2×–4× für den Staffelungsvorteil'
                  : `Statt ${formatEuro(summary.single.finalTax)} bei Einmal-Übertrag`}
          </p>
        </div>
      </div>

      {/* 4. Mehrere-Empfänger-Rechner (Familien-Verteilung) */}
      <div className="rounded-2xl border border-[#e0937a]/25 bg-[#12100f] overflow-hidden">
        <button
          type="button"
          aria-expanded={isMultiOpen}
          onClick={() => setIsMultiOpen((prev) => !prev)}
          className="wb-no-print flex min-h-[58px] lg:min-h-[48px] w-full items-center justify-between gap-3 px-3.5 lg:px-4 py-3 text-left hover:bg-white/[0.02] transition cursor-pointer"
        >
          {/* Mobil (< lg): 2-Zeilen Live-Header */}
          <span className="flex lg:hidden items-center gap-3 min-w-0 flex-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/20 bg-[#e0937a]/10 text-[#e0937a]">
              <Users className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold leading-tight text-[#efe7dd]">
                Familien-Verteilung
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                {safeRecipients.length}{'\u00a0'}Empf. · FB{'\u00a0'}
                {formatCompactAllowance(multiSim.totalAllowanceCycles)} ·{' '}
                {formatEuro(multiSim.totalTaxCycles)}{'\u00a0'}ErbSt
              </span>
            </span>
          </span>

          {/* Desktop (lg+): Original Header */}
          <span className="hidden lg:flex flex-wrap items-center gap-2 min-w-0">
            <Users className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <span className="text-sm font-semibold text-[#efe7dd]">
              Mehrere-Empfänger-Rechner (Familien-Verteilung)
            </span>
            <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
              {safeRecipients.length} Empfänger · Freibetrag{' '}
              {formatCompactAllowance(multiSim.totalAllowanceCycles)}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
              isMultiOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {isMultiOpen && (
          <div className="border-t border-white/[0.08] p-3.5 lg:p-4 space-y-3.5 lg:space-y-4">
            {/* Mobil (< lg): grid-cols-2 Gleichmäßig | + Empfänger */}
            <div className="wb-no-print lg:hidden space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleSplitTransferToRecipients}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/[0.12] bg-[#161514] px-2 text-[11.5px] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/45 transition cursor-pointer whitespace-nowrap tabular-nums"
                >
                  Gleichmäßig ({formatCompactAllowance(transferAmount)})
                </button>
                <button
                  type="button"
                  disabled={safeRecipients.length >= 4}
                  onClick={handleAddRecipient}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-2 text-[11.5px] font-semibold whitespace-nowrap transition ${
                    safeRecipients.length >= 4
                      ? 'border-white/10 bg-[#141414] text-[#efe7dd]/45 opacity-45 cursor-not-allowed'
                      : 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#efe7dd] hover:bg-[#e0937a]/25 cursor-pointer'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>{safeRecipients.length >= 4 ? 'Max. 4 aktiv' : 'Empfänger'}</span>
                </button>
              </div>

              {multiDiffersFromTransfer && (
                <p className="rounded-lg border border-[#d8a47f]/25 bg-[#d8a47f]/[0.07] px-2.5 py-1.5 text-[11px] text-[#d8a47f] tabular-nums">
                  Verteilt:{' '}
                  <strong className="whitespace-nowrap">{formatEuro(multiSim.totalAmount)}</strong>{' '}
                  (oben:{' '}
                  <span className="whitespace-nowrap">{formatEuro(transferAmount)}</span>)
                </p>
              )}

              {/* Kompakte divide-y Empfänger-Liste */}
              <div className="rounded-xl border border-white/[0.09] bg-[#151413] divide-y divide-white/[0.07] overflow-hidden tabular-nums">
                {multiSim.rows.map(({ rec, meta, allow, tClass, taxCycles }, idx) => {
                  const isRecOpen = openRecipientId === rec.id;
                  return (
                    <div key={rec.id}>
                      <button
                        type="button"
                        aria-expanded={isRecOpen}
                        onClick={() =>
                          setOpenRecipientId((prev) => (prev === rec.id ? null : rec.id))
                        }
                        className="flex min-h-[52px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-[#efe7dd] truncate">
                            {rec.label}
                          </span>
                          <span className="block text-[10.5px] text-[#efe7dd]/55 whitespace-nowrap">
                            {meta.shortLabel} · Kl.{'\u00a0'}{tClass} · FB{'\u00a0'}
                            {formatCompactAllowance(allow)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-right">
                          <div>
                            <span className="block text-[12.5px] font-semibold text-[#e0937a] whitespace-nowrap">
                              {formatEuro(rec.amount)}
                            </span>
                            <span
                              className={`block text-[10.5px] whitespace-nowrap ${
                                taxCycles === 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/65'
                              }`}
                            >
                              {formatEuro(taxCycles)}{'\u00a0'}ErbSt
                            </span>
                          </div>
                          <ChevronDown
                            className={`h-3.5 w-3.5 text-[#e0937a] transition-transform ${
                              isRecOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {isRecOpen && (
                        <div className="border-t border-white/[0.06] bg-[#12100f] px-3 py-3 space-y-2.5 text-xs">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="min-w-0">
                              <label
                                htmlFor={`rec-label-m-${rec.id}`}
                                className="block text-[10px] text-[#efe7dd]/55 mb-1"
                              >
                                Name #{idx + 1}
                              </label>
                              <input
                                id={`rec-label-m-${rec.id}`}
                                type="text"
                                value={rec.label}
                                onChange={(e) =>
                                  handleUpdateRecipient(rec.id, { label: e.target.value })
                                }
                                className="min-h-[42px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] px-2.5 text-xs font-semibold text-[#efe7dd] outline-none focus:border-[#e0937a]"
                              />
                            </div>
                            <div className="min-w-0">
                              <label
                                htmlFor={`rec-amt-m-${rec.id}`}
                                className="block text-[10px] text-[#efe7dd]/55 mb-1"
                              >
                                Zuwendung (€)
                              </label>
                              <div className="relative">
                                <input
                                  id={`rec-amt-m-${rec.id}`}
                                  type="text"
                                  inputMode="numeric"
                                  value={formatIntDE(rec.amount)}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/[^\d]/g, '');
                                    const next =
                                      digits === ''
                                        ? 0
                                        : Math.min(50_000_000, Number(digits));
                                    if (Number.isFinite(next)) {
                                      handleUpdateRecipient(rec.id, { amount: next });
                                    }
                                  }}
                                  className="wb-unit-input min-h-[42px] w-full rounded-lg border border-white/[0.12] bg-[#0b0b0b] pl-2.5 pr-6 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                                />
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10.5px] text-[#efe7dd]/55"
                                >
                                  €
                                </span>
                              </div>
                            </div>
                          </div>

                          <QuietSelect
                            id={`rec-rel-m-${rec.id}`}
                            ariaLabel="Verwandtschaft"
                            sheetTitle="Verwandtschaftsgrad"
                            value={rec.relation}
                            onChange={(val) => {
                              const nextRel = val as ErbRelationId;
                              handleUpdateRecipient(rec.id, {
                                relation: nextRel,
                                ...(nextRel !== 'child' ? { bothParents: false } : {}),
                              });
                            }}
                            options={ERB_RELATIONS.map((relOpt) => ({
                              value: relOpt.id,
                              label: `${relOpt.shortLabel} (${formatCompactAllowance(
                                relOpt.getAllowance(transferMode, false)
                              )})`,
                            }))}
                            triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                          />

                          <div className="flex items-center justify-between gap-2">
                            {rec.relation === 'child' ? (
                              <button
                                type="button"
                                aria-pressed={Boolean(rec.bothParents)}
                                onClick={() =>
                                  handleUpdateRecipient(rec.id, {
                                    bothParents: !rec.bothParents,
                                  })
                                }
                                className={`inline-flex min-h-[38px] items-center rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                                  rec.bothParents
                                    ? 'border-[#7ab093]/55 bg-[#7ab093]/15 text-[#7ab093]'
                                    : 'border-white/[0.12] bg-[#0b0b0b] text-[#efe7dd]/75'
                                }`}
                              >
                                {rec.bothParents ? '×\u00a02 aktiv (800k\u00a0€)' : '×\u00a02 Eltern (800k\u00a0€)'}
                              </button>
                            ) : (
                              <span />
                            )}

                            {safeRecipients.length > 1 && (
                              <button
                                type="button"
                                aria-label={`${rec.label} entfernen`}
                                onClick={() => handleRemoveRecipient(rec.id)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/10 bg-[#161514] px-2.5 text-[11px] text-[#efe7dd]/65 hover:border-[#c96a61]/50 hover:text-[#c96a61] cursor-pointer whitespace-nowrap"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Entfernen</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 1 + 2-Hero Ergebnis innen */}
              <div className="space-y-2 tabular-nums">
                <div
                  className={`rounded-xl border p-3 ${
                    multiSim.combinedSavings > 0
                      ? 'border-[#7ab093]/35 bg-[#7ab093]/[0.08]'
                      : 'border-white/[0.09] bg-[#151413]'
                  }`}
                >
                  <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/65">
                    Ersparnis vs. #1 allein
                  </span>
                  <p
                    className={`mt-0.5 font-serif-elegant text-xl font-bold whitespace-nowrap ${
                      multiSim.combinedSavings > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]'
                    }`}
                  >
                    {multiSim.combinedSavings > 0
                      ? `+${formatEuro(multiSim.combinedSavings)} gespart`
                      : '0\u00a0€ Differenz'}
                  </p>
                  <span className="text-[10.5px] text-[#efe7dd]/55 whitespace-nowrap">
                    Einmal an #1 allein: {formatEuro(multiSim.singleConcentratedTax)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className={`${SURFACE_RULE} p-2.5`}>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/55">
                      FB gesamt ({effectiveCycles}×)
                    </span>
                    <p className="mt-0.5 text-sm font-bold text-[#efe7dd] whitespace-nowrap">
                      {formatEuro(multiSim.totalAllowanceCycles)}
                    </p>
                  </div>
                  <div className={`${SURFACE_RULE} p-2.5`}>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/55">
                      ErbSt gesamt
                    </span>
                    <p className="mt-0.5 text-sm font-bold text-[#e0937a] whitespace-nowrap">
                      {formatEuro(multiSim.totalTaxCycles)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Desktop (lg+) & Print: Original Verteiler-Layout */}
            <div className="hidden lg:block wb-print-block space-y-4">
              <div className="wb-no-print flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-[#efe7dd]/70">
                  Verteile Vermögen auf bis zu 4 Köpfe (z. B. Ehepartner, Kinder, Enkel) – jeder Empfänger nutzt seinen eigenen Freibetrag und eigene Progressionsstufen:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSplitTransferToRecipients}
                    className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#161514] px-3 text-[11px] font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer tabular-nums whitespace-nowrap"
                  >
                    {formatEuro(transferAmount)} gleichmäßig aufteilen
                  </button>
                  <button
                    type="button"
                    disabled={safeRecipients.length >= 4}
                    title={
                      safeRecipients.length >= 4
                        ? 'Maximal 4 Empfänger gleichzeitig im Verteiler möglich'
                        : undefined
                    }
                    onClick={handleAddRecipient}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition ${
                      safeRecipients.length >= 4
                        ? 'border-white/10 bg-[#141414] text-[#efe7dd]/45 opacity-45 cursor-not-allowed'
                        : 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#efe7dd] hover:bg-[#e0937a]/25 cursor-pointer'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>
                      {safeRecipients.length >= 4
                        ? 'Max. 4 Empfänger aktiv'
                        : 'Empfänger hinzufügen'}
                    </span>
                  </button>
                </div>
              </div>

              {multiDiffersFromTransfer && (
                <p className="rounded-lg border border-[#d8a47f]/25 bg-[#d8a47f]/[0.07] px-3 py-2 text-[11px] text-[#d8a47f] tabular-nums">
                  Hinweis: Verteilt werden{' '}
                  <strong className="whitespace-nowrap">{formatEuro(multiSim.totalAmount)}</strong>{' '}
                  (oben im Einzelrechner stehen{' '}
                  <strong className="whitespace-nowrap">{formatEuro(transferAmount)}</strong>).
                </p>
              )}

              <div className="space-y-2.5">
                {multiSim.rows.map(({ rec, allow, tClass, calc1x, taxCycles }, idx) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-white/10 bg-[#0b0b0b] p-3 space-y-2.5 text-xs tabular-nums"
                  >
                    <div className="grid grid-cols-12 gap-2.5 items-center">
                      <div className="col-span-3 min-w-0">
                        <label
                          htmlFor={`rec-label-${rec.id}`}
                          className="block text-[10px] text-[#efe7dd]/55 mb-1"
                        >
                          Bezeichnung #{idx + 1}
                        </label>
                        <input
                          id={`rec-label-${rec.id}`}
                          type="text"
                          value={rec.label}
                          onChange={(e) =>
                            handleUpdateRecipient(rec.id, { label: e.target.value })
                          }
                          className="min-h-[44px] w-full rounded-lg border border-white/[0.12] bg-[#141414] px-2.5 text-xs font-semibold text-[#efe7dd] outline-none focus:border-[#e0937a]"
                        />
                      </div>

                      <div className="col-span-4 min-w-0">
                        <span className="block text-[10px] text-[#efe7dd]/55 mb-1">
                          Verwandtschaft (Kl.{'\u00a0'}{tClass} · {formatCompactAllowance(allow)})
                        </span>
                        <QuietSelect
                          id={`rec-rel-${rec.id}`}
                          ariaLabel="Verwandtschaft"
                          sheetTitle="Verwandtschaftsgrad"
                          value={rec.relation}
                          onChange={(val) => {
                            const nextRel = val as ErbRelationId;
                            handleUpdateRecipient(rec.id, {
                              relation: nextRel,
                              ...(nextRel !== 'child' ? { bothParents: false } : {}),
                            });
                          }}
                          options={ERB_RELATIONS.map((relOpt) => ({
                            value: relOpt.id,
                            label: `${relOpt.shortLabel} (${formatCompactAllowance(
                              relOpt.getAllowance(transferMode, false)
                            )})`,
                          }))}
                          triggerClassName="bg-[#141414] text-xs rounded-lg"
                        />
                      </div>

                      <div className="col-span-3 min-w-0">
                        <label
                          htmlFor={`rec-amt-${rec.id}`}
                          className="block text-[10px] text-[#efe7dd]/55 mb-1"
                        >
                          Zuwendung (€)
                        </label>
                        <div className="relative">
                          <input
                            id={`rec-amt-${rec.id}`}
                            type="text"
                            inputMode="numeric"
                            value={formatIntDE(rec.amount)}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/[^\d]/g, '');
                              const next =
                                digits === ''
                                  ? 0
                                  : Math.min(50_000_000, Number(digits));
                              if (Number.isFinite(next)) {
                                handleUpdateRecipient(rec.id, { amount: next });
                              }
                            }}
                            className="wb-unit-input min-h-[44px] w-full rounded-lg border border-white/[0.12] bg-[#141414] pl-2.5 pr-7 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[10.5px] text-[#efe7dd]/55"
                          >
                            €
                          </span>
                        </div>
                      </div>

                      <div className="col-span-2 flex items-center justify-end gap-2 pt-4">
                        <div className="text-right">
                          <span className="block text-[10px] text-[#efe7dd]/50">
                            ErbSt ({effectiveCycles}×)
                          </span>
                          <strong
                            className={`text-xs whitespace-nowrap ${
                              taxCycles === 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]'
                            }`}
                          >
                            {formatEuro(taxCycles)}
                          </strong>
                          {effectiveCycles > 1 && calc1x.finalTax !== taxCycles && (
                            <span className="block text-[9.5px] text-[#efe7dd]/45 whitespace-nowrap">
                              1×: {formatEuro(calc1x.finalTax)}
                            </span>
                          )}
                        </div>

                        {safeRecipients.length > 1 && (
                          <button
                            type="button"
                            aria-label={`${rec.label} entfernen`}
                            onClick={() => handleRemoveRecipient(rec.id)}
                            className="wb-no-print flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#161514] text-[#efe7dd]/55 hover:border-[#c96a61]/50 hover:text-[#c96a61] transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Kompaktes Pill × 2 (beide Eltern · 800k €) speziell für Kinder-Zeilen */}
                    {rec.relation === 'child' && (
                      <div className="wb-no-print flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                        <span className="text-[11px] text-[#efe7dd]/60">
                          Eltern-Freibetrag für {rec.label}
                          {isInheritMode ? ' (nur bei Erwerb von beiden Elternteilen)' : ''}:
                        </span>
                        <div className="flex items-center gap-1.5">
                          <InfoTooltip
                            title={'2 × 400.000\u00a0€ für Kinder'}
                            text={
                              isInheritMode
                                ? 'Im Erbfall gelten 800.000\u00a0€ nur bei Erwerb von beiden Elternteilen (z. B. nacheinander im Erbgang oder getrenntem Nachlass).'
                                : 'Jeder Elternteil kann demselben Kind alle 10 Jahre bis zu 400.000\u00a0€ steuerfrei schenken (zusammen 800.000\u00a0€).'
                            }
                          />
                          <button
                            type="button"
                            aria-pressed={Boolean(rec.bothParents)}
                            onClick={() =>
                              handleUpdateRecipient(rec.id, {
                                bothParents: !rec.bothParents,
                              })
                            }
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                              rec.bothParents
                                ? 'border-[#7ab093]/55 bg-[#7ab093]/15 text-[#7ab093]'
                                : 'border-white/[0.12] bg-[#151413] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                            }`}
                          >
                            <span>
                              {rec.bothParents
                                ? '×\u00a02 aktiv (beide Eltern · 800k\u00a0€)'
                                : '×\u00a02 (beide Eltern · 800k\u00a0€)'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Summen-Leiste des Mehrere-Empfänger-Rechners */}
              <div className="grid grid-cols-3 gap-2.5 pt-1 tabular-nums text-xs">
                <div className={`${SURFACE_RULE} p-3`}>
                  <span className="text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                    Gesamt-Freibetrag ({effectiveCycles}×)
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[#efe7dd] whitespace-nowrap">
                    {formatEuro(multiSim.totalAllowanceCycles)}
                  </p>
                  <span className="text-[10.5px] text-[#efe7dd]/50 block leading-snug">
                    {multiSim.rows
                      .map((r) => `${r.rec.label} ${effectiveCycles}×${formatCompactAllowance(r.allow)}`)
                      .join(' + ')}
                  </span>
                </div>

                <div className={`${SURFACE_RULE} p-3`}>
                  <span className="text-[10px] uppercase tracking-wider text-[#efe7dd]/55">
                    Gesamt-ErbSt (
                    {isInheritMode ? 'im Erbfall' : `${effectiveCycles}× Staffelung`})
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[#e0937a] whitespace-nowrap">
                    {formatEuro(multiSim.totalTaxCycles)}
                  </p>
                  <span className="text-[10.5px] text-[#efe7dd]/50 whitespace-nowrap">
                    {isInheritMode
                      ? 'Einmaliger Übergang im Erbfall'
                      : `Ohne 10-J.-Staffelung (1×): ${formatEuro(multiSim.totalTax1x)}`}
                  </span>
                </div>

                <div
                  className={`rounded-xl border p-3 ${
                    multiSim.combinedSavings > 0
                      ? 'border-[#7ab093]/35 bg-[#7ab093]/[0.07]'
                      : 'border-white/[0.08] bg-[#151413]'
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                    Ersparnis vs. Einmal an 1 Person
                  </span>
                  <p
                    className={`mt-0.5 text-base font-bold whitespace-nowrap ${
                      multiSim.combinedSavings > 0
                        ? STATUS_POSITIVE.text
                        : 'text-[#efe7dd]'
                    }`}
                  >
                    {multiSim.combinedSavings > 0
                      ? `+${formatEuro(multiSim.combinedSavings)} gespart`
                      : '0\u00a0€ Differenz'}
                  </p>
                  <span className="text-[10.5px] text-[#efe7dd]/55 whitespace-nowrap">
                    Einmal an #1 allein: {formatEuro(multiSim.singleConcentratedTax)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobil (< lg): 4 Wissens-/Vergleichsblöcke als 1 ruhiger divide-y Accordion-Block (alle 4 zu) */}
      <div className="lg:hidden print:hidden rounded-2xl border border-white/[0.09] bg-[#151413] divide-y divide-white/[0.07] overflow-hidden text-xs">
        {/* 1. § 17 Versorgungsfreibetrag */}
        <div>
          <button
            type="button"
            aria-expanded={openKnowledgeId === 'versorgung'}
            onClick={() =>
              setOpenKnowledgeId((prev) => (prev === 'versorgung' ? null : 'versorgung'))
            }
            className="flex min-h-[54px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition cursor-pointer"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-[#efe7dd] leading-tight">
                §{'\u00a0'}17 Versorgungsfreibetrag
              </span>
              <span className="mt-0.5 block text-[11px] text-[#efe7dd]/60 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                Partner +256k{'\u00a0'}€ · Kinder bis +52k{'\u00a0'}€
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                openKnowledgeId === 'versorgung' ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openKnowledgeId === 'versorgung' && (
            <div className="border-t border-white/[0.06] bg-[#12100f] px-3.5 py-3 space-y-2 text-[11.5px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
              <p>
                Zusätzlich zum normalen Freibetrag stehen im <strong>Erbfall</strong> Ehepartnern bis zu{' '}
                <strong className="text-[#efe7dd] whitespace-nowrap">+256.000{'\u00a0'}€</strong> und Kindern bis 27{'\u00a0'}J. altersgestaffelt{' '}
                <strong className="text-[#efe7dd] whitespace-nowrap">+10.300{'\u00a0'}€ bis +52.000{'\u00a0'}€</strong> zu.
              </p>
              <p className="rounded-lg border border-white/[0.07] bg-[#0d0d0d] px-2.5 py-2 text-[10.5px] text-[#efe7dd]/65">
                Kinder-Staffel: 0–5{'\u00a0'}J. 52.000{'\u00a0'}€ · 6–10{'\u00a0'}J. 41.000{'\u00a0'}€ · 11–15{'\u00a0'}J. 30.700{'\u00a0'}€ · 16–20{'\u00a0'}J. 20.500{'\u00a0'}€ · 21–27{'\u00a0'}J. 10.300{'\u00a0'}€.
              </p>
              <p className="text-[10.5px] text-[#efe7dd]/50">
                Wird um den Kapitalwert steuerfreier Hinterbliebenenrenten (z. B. Witwen-/Waisenrente) gekürzt.
              </p>
            </div>
          )}
        </div>

        {/* 2. Familienheim (§ 13) & Nießbrauch */}
        <div>
          <button
            type="button"
            aria-expanded={openKnowledgeId === 'familienheim'}
            onClick={() =>
              setOpenKnowledgeId((prev) =>
                prev === 'familienheim' ? null : 'familienheim'
              )
            }
            className="flex min-h-[54px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition cursor-pointer"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-[#efe7dd] leading-tight">
                Familienheim (§{'\u00a0'}13) &amp; Nießbrauch
              </span>
              <span className="mt-0.5 block text-[11px] text-[#efe7dd]/60 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                200{'\u00a0'}m² · 10{'\u00a0'}J. Selbstnutzung
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                openKnowledgeId === 'familienheim' ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openKnowledgeId === 'familienheim' && (
            <div className="border-t border-white/[0.06] bg-[#12100f] px-3.5 py-3 space-y-2 text-[11.5px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
              <p>
                Das selbstgenutzte Eigenheim bleibt unter Bedingungen komplett steuerfrei (Ehepartner unbegrenzt; Kinder im Erbfall bis{' '}
                <strong className="text-[#efe7dd] whitespace-nowrap">200{'\u00a0'}m²</strong> bei{' '}
                <strong className="text-[#efe7dd] whitespace-nowrap">10{'\u00a0'}Jahren</strong> sofortiger Selbstnutzung).
              </p>
              <p className="rounded-lg border border-white/[0.07] bg-[#0d0d0d] px-2.5 py-2 text-[10.5px] text-[#efe7dd]/65">
                Achtung: Bei Auszug oder Verkauf innerhalb von 10{'\u00a0'}Jahren ohne zwingenden Grund droht eine Nachversteuerung.
              </p>
              <p className="text-[10.5px] text-[#efe7dd]/55">
                Zu Lebzeiten drücken <strong>Nießbrauch</strong> oder <strong>Wohnrecht</strong> oft den steuerlichen Immobilienwert erheblich.
              </p>
            </div>
          )}
        </div>

        {/* 3. Fußstapfentheorie & Depot */}
        <div>
          <button
            type="button"
            aria-expanded={openKnowledgeId === 'fussstapfen'}
            onClick={() =>
              setOpenKnowledgeId((prev) =>
                prev === 'fussstapfen' ? null : 'fussstapfen'
              )
            }
            className="flex min-h-[54px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition cursor-pointer"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-[#efe7dd] leading-tight">
                Fußstapfentheorie &amp; Depot
              </span>
              <span className="mt-0.5 block text-[11px] text-[#efe7dd]/60 tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                ETF ca.{'\u00a0'}{formatEuro(latentEtfTaxEuro)} latent
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                openKnowledgeId === 'fussstapfen' ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openKnowledgeId === 'fussstapfen' && (
            <div className="border-t border-white/[0.06] bg-[#12100f] px-3.5 py-3 space-y-2.5 text-[11.5px] leading-relaxed text-[#efe7dd]/75 tabular-nums">
              <p>
                Alte Kaufkurse wandern beim Depotübertrag mit – <strong>latente Abgeltungsteuer</strong> auf{' '}
                <span className="whitespace-nowrap">{formatEuro(transferAmount)}</span>{' '}
                <span className="text-[#efe7dd]/55">(ohne KiSt / Sparer-Pauschbetrag)</span>:
              </p>
              <div className="rounded-xl border border-white/10 bg-[#0d0d0d] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="erb-gain-share-slider-m" className="text-[#efe7dd]/75 font-medium">
                    Gewinnanteil im Depot
                  </label>
                  <strong className="text-[#e0937a] whitespace-nowrap">{gainShare}{'\u00a0'}%</strong>
                </div>
                <div className="flex min-h-[36px] items-center px-0.5">
                  <input
                    id="erb-gain-share-slider-m"
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    aria-label="Kursgewinn-Anteil im übertragenen Depot in Prozent"
                    value={gainShare}
                    onChange={(e) =>
                      onPatch({ erbAssetGainSharePct: Number(e.target.value) })
                    }
                    className="wb-slider"
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(gainShare / 90) * 100}%, #222222 ${(gainShare / 90) * 100}%, #222222 100%)`,
                    }}
                  />
                </div>
                {typeof trackerRealGainSharePct === 'number' &&
                  Number.isFinite(trackerRealGainSharePct) && (
                    <button
                      type="button"
                      onClick={() =>
                        onPatch({
                          erbAssetGainSharePct: clamp(
                            Math.round(trackerRealGainSharePct),
                            0,
                            90
                          ),
                        })
                      }
                      className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-2.5 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap cursor-pointer"
                    >
                      Echten Gewinnanteil übernehmen ({clamp(Math.round(trackerRealGainSharePct), 0, 90)}{'\u00a0'}%)
                    </button>
                  )}
                <div className="text-[10.5px] text-[#efe7dd]/70 space-y-0.5">
                  <p>
                    Latente Steuer Aktien-ETF (30{'\u00a0'}% Teilfr.):{' '}
                    <strong className="text-[#d8a47f] whitespace-nowrap">
                      ca.{'\u00a0'}{formatEuro(latentEtfTaxEuro)}
                    </strong>{' '}
                    <span className="text-[#efe7dd]/50 whitespace-nowrap">
                      (Aktien: ca.{'\u00a0'}{formatEuro(latentStockTaxEuro)})
                    </span>
                  </p>
                  <p className="text-[#efe7dd]/55 whitespace-nowrap">
                    Netto nach latenter ETF-Steuer: ca.{'\u00a0'}{formatEuro(economicNetEtfEuro)}
                  </p>
                </div>
                {trackerLatentTaxSummary && trackerLatentTaxSummary.buckets.length > 0 && (
                  <div className="mt-2 border-t border-white/[0.08] pt-2 space-y-1 text-[10.5px]">
                    <p className="font-semibold text-[#efe7dd]/80">
                      Aus 02 Depot (getrennte Steuerklassen):
                    </p>
                    {trackerLatentTaxSummary.buckets.map((b) => (
                      <div key={b.bucket} className="flex items-start justify-between gap-2 text-[#efe7dd]/70">
                        <span>{b.label}</span>
                        <span className="text-right whitespace-nowrap">
                          {b.isSection23 ? (
                            <>
                              {b.section23TaxFreeGainEur > 0.05 && (
                                <span className="text-[#6fb896]">{formatEuro(b.section23TaxFreeGainEur)} &gt;1J. frei</span>
                              )}
                              {b.section23TaxFreeGainEur > 0.05 && b.section23ShortTermGainEur > 0.05 && ' · '}
                              {b.section23ShortTermGainEur > 0.05 && (
                                <span className="text-[#d8a47f]">{formatEuro(b.section23ShortTermGainEur)} ≤1J.</span>
                              )}
                              {b.section23TaxFreeGainEur <= 0.05 && b.section23ShortTermGainEur <= 0.05 && (
                                b.unrealizedLossEur > 0.05 ? `−${formatEuro(b.unrealizedLossEur)} Verlust` : '0 €'
                              )}
                            </>
                          ) : (
                            <>
                              {b.positiveGainEur > 0.05 ? `+${formatEuro(b.positiveGainEur)} (ca. ${formatEuro(b.modelLatentTaxEur)})` : '0 € Gewinn'}
                              {b.unrealizedLossEur > 0.05 ? ` · −${formatEuro(b.unrealizedLossEur)} Verl.` : ''}
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                    <p className="text-[9.5px] leading-snug text-[#efe7dd]/50 pt-0.5">
                      Modellrechnung (keine Steuerberatung): Aktienverluste sind getrennt vom ETF-Topf zu betrachten. Physisch hinterlegte Edelmetall-ETCs mit Auslieferungsanspruch (z.&nbsp;B. Xetra-Gold / EUWAX Gold&nbsp;II) können je nach Einzelfall nach 1&nbsp;Jahr ebenfalls unter §&nbsp;23&nbsp;EStG fallen.
                    </p>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[10px] text-[#efe7dd]/50 leading-snug">
                  §{'\u00a0'}2325 BGB: 10{'\u00a0'}% p.{'\u00a0'}a. Abschmelzung (ohne Nießbrauch).
                </p>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('steuern')}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 text-[11px] font-semibold text-[#e0937a] whitespace-nowrap bg-transparent border-0 cursor-pointer"
                  >
                    <span>Steuern &amp; FIFO</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 4. Depot vs. Immobilie beim Vererben */}
        <div>
          <button
            type="button"
            aria-expanded={openKnowledgeId === 'vergleich'}
            onClick={() =>
              setOpenKnowledgeId((prev) => (prev === 'vergleich' ? null : 'vergleich'))
            }
            className="flex min-h-[54px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition cursor-pointer"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-[#efe7dd] leading-tight">
                Depot vs. Immobilie beim Vererben
              </span>
              <span className="mt-0.5 block text-[11px] text-[#efe7dd]/60 whitespace-nowrap overflow-hidden text-ellipsis">
                Teilbarkeit, Kosten &amp; Frieden
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                openKnowledgeId === 'vergleich' ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openKnowledgeId === 'vergleich' && (
            <div className="border-t border-white/[0.06] bg-[#12100f] px-3.5 py-3 space-y-2.5 text-[11.5px] leading-relaxed text-[#efe7dd]/75">
              <div className="rounded-xl border border-white/10 bg-[#0d0c0c] p-3 space-y-1.5">
                <strong className="flex items-center gap-1.5 text-xs text-[#efe7dd]">
                  <Layers className="h-3.5 w-3.5 text-[#e0937a]" />
                  Wertpapier-Depot (ETFs / Aktien)
                </strong>
                <p>
                  Centgenau teilbar ohne Notar, exakter Börsenkurs &amp; sofortige Liquidität. Zu beachten: keine Familienheim-Befreiung; latente Abgeltungsteuer wandert mit.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0d0c0c] p-3 space-y-1.5">
                <strong className="flex items-center gap-1.5 text-xs text-[#efe7dd]">
                  <Building2 className="h-3.5 w-3.5 text-[#e0937a]" />
                  Immobilie (Eigenheim / Vermietung)
                </strong>
                <p>
                  Familienheim (§{'\u00a0'}13 ErbStG) &amp; Nießbrauch/Wohnrecht als Steuer-Hebel. Zu beachten: schwer teilbar, Notar-/Grundbuchkosten &amp; BewG-Bewertung.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desktop (lg+) & Print: Original 3 Praxis-Hinweise */}
      <div className="hidden lg:grid wb-print-grid grid-cols-3 gap-3.5 items-stretch text-xs">
        {/* Praxis 1: § 17 Versorgungsfreibetrag */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between gap-2.5`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#e0937a]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <h4 className="font-semibold text-[#efe7dd]">
                § 17 Versorgungsfreibetrag (Erbfall)
              </h4>
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/70">
              Zusätzlich zum normalen Freibetrag stehen im <strong>Erbfall</strong> Ehepartnern bis zu{' '}
              <strong className="text-[#efe7dd] tabular-nums whitespace-nowrap">+256.000{'\u00a0'}€</strong> und Kindern bis 27{'\u00a0'}J. altersgestaffelt{' '}
              <strong className="text-[#efe7dd] tabular-nums whitespace-nowrap">
                +10.300{'\u00a0'}€ bis +52.000{'\u00a0'}€
              </strong>{' '}
              zu.
            </p>
            <p className="rounded-lg border border-white/[0.07] bg-[#0d0d0d] px-2.5 py-2 text-[10.5px] leading-relaxed text-[#efe7dd]/65 tabular-nums">
              Kinder-Staffel: 0–5{'\u00a0'}J. 52.000{'\u00a0'}€ · 6–10{'\u00a0'}J. 41.000{'\u00a0'}€ · 11–15{'\u00a0'}J. 30.700{'\u00a0'}€ · 16–20{'\u00a0'}J. 20.500{'\u00a0'}€ · 21–27{'\u00a0'}J. 10.300{'\u00a0'}€.
            </p>
          </div>
          <p className="pt-2 border-t border-white/[0.07] text-[10.5px] text-[#efe7dd]/50">
            Hinweis: Wird um den Kapitalwert steuerfreier Hinterbliebenenrenten (z. B. Witwen-/Waisenrente) gekürzt.
          </p>
        </div>

        {/* Praxis 2: Familienheim (§ 13 ErbStG) & Nießbrauch */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col justify-between gap-2.5`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#e0937a]">
              <Building2 className="h-4 w-4 shrink-0" />
              <h4 className="font-semibold text-[#efe7dd]">
                Familienheim (§ 13 ErbStG) &amp; Nießbrauch
              </h4>
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/70">
              Das selbstgenutzte Eigenheim bleibt unter Bedingungen komplett steuerfrei (für Ehepartner unbegrenzt; für Kinder im Erbfall bis{' '}
              <strong className="text-[#efe7dd] tabular-nums whitespace-nowrap">200{'\u00a0'}m²</strong> Wohnfläche bei{' '}
              <strong className="text-[#efe7dd] tabular-nums whitespace-nowrap">10{'\u00a0'}Jahren</strong>{' '}
              sofortiger Selbstnutzung).
            </p>
            <p className="rounded-lg border border-white/[0.07] bg-[#0d0d0d] px-2.5 py-2 text-[10.5px] leading-relaxed text-[#efe7dd]/65">
              Achtung: Bei Auszug oder Verkauf innerhalb von 10{'\u00a0'}Jahren ohne zwingenden Grund droht eine rückwirkende Nachversteuerung.
            </p>
          </div>
          <p className="pt-2 border-t border-white/[0.07] text-[10.5px] text-[#efe7dd]/55">
            Zu Lebzeiten drücken <strong>Nießbrauch</strong> oder{' '}
            <strong>Wohnrecht</strong> oft den steuerlichen Immobilienwert erheblich (Notar-/Steuerberater-Instrument).
          </p>
        </div>

        {/* Praxis 3: Fußstapfentheorie & Depot + § 2325 BGB */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/[0.28] p-4 flex flex-col justify-between gap-3`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2 text-[#e0937a]">
                <Sparkles className="h-4 w-4 shrink-0" />
                <h4 className="font-semibold text-[#efe7dd]">
                  Fußstapfentheorie &amp; Depot
                </h4>
              </div>
              <InfoTooltip
                title="Fußstapfentheorie (§ 43 Abs. 2 EStG) & § 2325 BGB"
                text={'Bei Schenkung oder Erbe eines Depots übernimmt der Empfänger deine alten Kaufkurse – beim späteren Verkauf fällt Abgeltungsteuer auf den alten Kursgewinn an (Richtwert ohne Kirchensteuer und ohne Sparer-Pauschbetrag). Zudem: Pflichtteilsergänzungsansprüche schmelzen nach § 2325 BGB über 10 Jahre um 10\u00a0% p.\u00a0a. ab (nur ohne Nießbrauch-Vorbehalt!).'}
              />
            </div>

            <p className="text-[11px] leading-relaxed text-[#efe7dd]/70">
              Alte Kaufkurse wandern beim Depotübertrag mit – prüfe die{' '}
              <strong>latente Abgeltungsteuer</strong> auf{' '}
              <span className="whitespace-nowrap">{formatEuro(transferAmount)}</span>{' '}
              <span className="text-[#efe7dd]/55">
                (ohne KiSt / Sparer-Pauschbetrag)
              </span>
              :
            </p>

            {/* Interaktiver Slider Gewinnanteil im Depot */}
            <div className="wb-no-print rounded-xl border border-white/10 bg-[#0d0d0d] p-2.5 space-y-1.5 tabular-nums">
              <div className="flex items-center justify-between text-[11px]">
                <label
                  htmlFor="erb-gain-share-slider"
                  className="text-[#efe7dd]/75 font-medium"
                >
                  Gewinnanteil im Depot
                </label>
                <strong className="text-[#e0937a] whitespace-nowrap">{gainShare}{'\u00a0'}%</strong>
              </div>
              <div className="flex min-h-[44px] items-center px-1">
                <input
                  id="erb-gain-share-slider"
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  aria-label="Kursgewinn-Anteil im übertragenen Depot in Prozent"
                  value={gainShare}
                  onChange={(e) =>
                    onPatch({ erbAssetGainSharePct: Number(e.target.value) })
                  }
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(gainShare / 90) * 100}%, #222222 ${(gainShare / 90) * 100}%, #222222 100%)`,
                  }}
                />
              </div>
              {typeof trackerRealGainSharePct === 'number' &&
                Number.isFinite(trackerRealGainSharePct) && (
                  <button
                    type="button"
                    onClick={() =>
                      onPatch({
                        erbAssetGainSharePct: clamp(
                          Math.round(trackerRealGainSharePct),
                          0,
                          90
                        ),
                      })
                    }
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-2.5 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      Echten Gewinnanteil übernehmen ({clamp(Math.round(trackerRealGainSharePct), 0, 90)}{'\u00a0'}%)
                    </span>
                  </button>
                )}
              <div className="text-[10.5px] text-[#efe7dd]/70 space-y-0.5">
                <p>
                  Latente Steuer Aktien-ETF (30{'\u00a0'}% Teilfr.):{' '}
                  <strong className="text-[#d8a47f] whitespace-nowrap">
                    ca.{'\u00a0'}{formatEuro(latentEtfTaxEuro)}
                  </strong>{' '}
                  <span className="text-[#efe7dd]/50 whitespace-nowrap">
                    (Aktien: ca.{'\u00a0'}{formatEuro(latentStockTaxEuro)})
                  </span>
                </p>
                <p className="text-[#efe7dd]/55 whitespace-nowrap">
                  Netto nach latenter ETF-Steuer: ca.{'\u00a0'}{formatEuro(economicNetEtfEuro)}
                </p>
              </div>
              {trackerLatentTaxSummary && trackerLatentTaxSummary.buckets.length > 0 && (
                <div className="mt-2 border-t border-white/[0.08] pt-2 space-y-1 text-[10.5px]">
                  <p className="font-semibold text-[#efe7dd]/80">
                    Aus 02 Depot (getrennte Steuerklassen):
                  </p>
                  {trackerLatentTaxSummary.buckets.map((b) => (
                    <div key={b.bucket} className="flex items-start justify-between gap-2 text-[#efe7dd]/70">
                      <span>{b.label}</span>
                      <span className="text-right whitespace-nowrap">
                        {b.isSection23 ? (
                          <>
                            {b.section23TaxFreeGainEur > 0.05 && (
                              <span className="text-[#6fb896]">{formatEuro(b.section23TaxFreeGainEur)} &gt;1J. frei</span>
                            )}
                            {b.section23TaxFreeGainEur > 0.05 && b.section23ShortTermGainEur > 0.05 && ' · '}
                            {b.section23ShortTermGainEur > 0.05 && (
                              <span className="text-[#d8a47f]">{formatEuro(b.section23ShortTermGainEur)} ≤1J.</span>
                            )}
                            {b.section23TaxFreeGainEur <= 0.05 && b.section23ShortTermGainEur <= 0.05 && (
                              b.unrealizedLossEur > 0.05 ? `−${formatEuro(b.unrealizedLossEur)} Verlust` : '0 €'
                            )}
                          </>
                        ) : (
                          <>
                            {b.positiveGainEur > 0.05 ? `+${formatEuro(b.positiveGainEur)} (ca. ${formatEuro(b.modelLatentTaxEur)})` : '0 € Gewinn'}
                            {b.unrealizedLossEur > 0.05 ? ` · −${formatEuro(b.unrealizedLossEur)} Verl.` : ''}
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                  <p className="text-[9.5px] leading-snug text-[#efe7dd]/50 pt-0.5">
                    Modellrechnung (keine Steuerberatung): Aktienverluste sind getrennt vom ETF-Topf zu betrachten. Physisch hinterlegte Edelmetall-ETCs mit Auslieferungsanspruch (z.&nbsp;B. Xetra-Gold / EUWAX Gold&nbsp;II) können je nach Einzelfall nach 1&nbsp;Jahr ebenfalls unter §&nbsp;23&nbsp;EStG fallen.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-1.5 border-t border-white/[0.07] space-y-1.5">
            <p className="text-[10px] leading-snug text-[#efe7dd]/50">
              Pflichtteil-Abschmelzung (§{'\u00a0'}2325 BGB): 10{'\u00a0'}% p.{'\u00a0'}a. über 10{'\u00a0'}Jahre (Frist läuft erst ohne Nießbrauch!).
            </p>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => {
                  onNavigateTab('steuern');
                }}
                className="wb-no-print inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
              >
                <span>Steuern &amp; FIFO</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop (lg+) & Print: Original 2-Spalten-Vergleichsbox „Depot vs. Immobilie beim Vererben“ */}
      <div className={`hidden lg:block wb-print-block wb-print-bg-soft ${SURFACE_DATA} p-4 sm:p-5 space-y-3.5 text-xs`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
              Praxis-Gegenüberstellung
            </p>
            <h4 className="mt-0.5 font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
              Depot vs. Immobilie beim Vererben &amp; Schenken
            </h4>
          </div>
          <span className="text-[10.5px] text-[#efe7dd]/55">
            Teilbarkeit, Kosten &amp; Familienfrieden
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          {/* Spalte 1: Wertpapier-Depot */}
          <div className="rounded-xl border border-white/10 bg-[#0d0c0c] p-3.5 space-y-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <strong className="text-sm text-[#efe7dd]">
                Wertpapier-Depot (ETFs / Aktien)
              </strong>
            </div>
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[#efe7dd]/75">
              <li className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_POSITIVE.dot}`} />
                <span>
                  <strong>Centgenau teilbar ohne Notar:</strong> Ideal für gerechte Aufteilung auf mehrere Kinder und präzise 10-Jahres-Tranchen.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_POSITIVE.dot}`} />
                <span>
                  <strong>Kein Bewertungsstreit:</strong> Exakter Börsenkurs am Stichtag und sofortige Liquidität für etwaige Steuern.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_HINT.dot}`} />
                <span>
                  <strong>Zu beachten:</strong> Keine Familienheim-Befreiung; latente Abgeltungsteuer auf Altgewinne wandert mit (Fußstapfentheorie).
                </span>
              </li>
            </ul>
          </div>

          {/* Spalte 2: Immobilie */}
          <div className="rounded-xl border border-white/10 bg-[#0d0c0c] p-3.5 space-y-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <strong className="text-sm text-[#efe7dd]">
                Immobilie (Eigenheim / Vermietung)
              </strong>
            </div>
            <ul className="space-y-1.5 text-[11.5px] leading-relaxed text-[#efe7dd]/75">
              <li className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_POSITIVE.dot}`} />
                <span>
                  <strong>Steuer-Privilegien:</strong> Familienheim im Erbfall unter Bedingungen (§ 13 ErbStG) steuerfrei; zu Lebzeiten drückt Nießbrauch/Wohnrecht den Steuerwert.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_HINT.dot}`} />
                <span>
                  <strong>Schwer teilbar („Betongold“):</strong> Häufigster Streitpunkt in Erbengemeinschaften (Auszahlungsdruck bis hin zur Teilungsversteigerung).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_HINT.dot}`} />
                <span>
                  <strong>Nebenkosten &amp; Bewertung:</strong> Jede lebzeitige Übertragung erfordert Notar &amp; Grundbuch sowie eine steuerliche BewG-Bewertung.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InheritanceTaxCard;
