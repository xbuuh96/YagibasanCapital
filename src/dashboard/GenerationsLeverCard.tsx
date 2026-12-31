import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Info,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  SURFACE_DATA,
  SURFACE_STAGE,
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { SyncBadge } from './SyncBadge';
import { OptimisticReturnHint } from './MobileTabHelpers';
import { CompactWarningBanner } from './CompactWarningBanner';

export type LegacyRelation = 'spouse' | 'child' | 'grandchild' | 'other';
export type LegacyJuniorReturnMode = 'fundament' | 'world7';

export interface LegacyConfig {
  startCapital: number;
  monthlySavings: number;
  stage1Years: number;
  returnPct: number;
  adjustInflation: boolean;
  relation: LegacyRelation;
  customAllowance: number;
  transferAmount: number;
  cycles10y: 1 | 2 | 3;
}

export interface GenerationsLeverCardProps {
  legacyConfig: LegacyConfig;
  onChangeLegacyConfig: (next: LegacyConfig) => void;
  syncFundament: boolean;
  onChangeSyncFundament: (next: boolean) => void;
  drawdownPct: number;
  onChangeDrawdownPct: (next: number) => void;
  modelErbSt: boolean;
  onChangeModelErbSt: (next: boolean) => void;
  juniorMonthly: number;
  onChangeJuniorMonthly: (next: number) => void;
  juniorReturnMode: LegacyJuniorReturnMode;
  onChangeJuniorReturnMode: (next: LegacyJuniorReturnMode) => void;
  fundamentStartCapital: number;
  fundamentTotalDebtsEuro?: number;
  fundamentNonMortgageDebtsEuro?: number;
  fundamentImmobilieEuro?: number;
  fundamentMonthlySavings: number;
  fundamentReturnPct: number;
  fundamentAge?: number;
  fundamentTargetAge?: number;
  onJumpToSchenkung: () => void;
}

const INFLATION_RATE = 0.02;
const MODEL_CHILD_ALLOWANCE = 400_000;
const WORLD_ETF_RETURN_PCT = 7.0;

const ERBST_BRACKETS_KLASSE_I: readonly { limit: number; rate: number }[] = [
  { limit: 75_000, rate: 7 },
  { limit: 300_000, rate: 11 },
  { limit: 600_000, rate: 15 },
  { limit: 6_000_000, rate: 19 },
  { limit: 13_000_000, rate: 23 },
  { limit: 26_000_000, rate: 27 },
  { limit: Number.POSITIVE_INFINITY, rate: 30 },
];

const ERBST_BRACKETS_KLASSE_II: readonly { limit: number; rate: number }[] = [
  { limit: 75_000, rate: 15 },
  { limit: 300_000, rate: 20 },
  { limit: 600_000, rate: 25 },
  { limit: 6_000_000, rate: 30 },
  { limit: 13_000_000, rate: 35 },
  { limit: 26_000_000, rate: 40 },
  { limit: Number.POSITIVE_INFINITY, rate: 43 },
];

const calcErbStWithBrackets = (
  taxableRaw: number,
  brackets: readonly { limit: number; rate: number }[]
): number => {
  // § 10 Abs. 1 Satz 6 ErbStG: Abrundung auf volle 100 €
  const taxable = Math.floor(Math.max(0, taxableRaw) / 100) * 100;
  if (taxable <= 0) return 0;

  let idx = brackets.findIndex((b) => taxable <= b.limit);
  if (idx < 0) idx = brackets.length - 1;

  const current = brackets[idx];
  const rawTax = taxable * (current.rate / 100);

  if (idx === 0) return Math.floor(rawTax);

  // § 19 Abs. 3 ErbStG: Härteausgleich an Stufengrenzen
  const prev = brackets[idx - 1];
  const prevMaxTax = prev.limit * (prev.rate / 100);
  const excessFactor = current.rate <= 30 ? 0.5 : 0.75;
  const haerteCap = prevMaxTax + (taxable - prev.limit) * excessFactor;

  return Math.floor(Math.min(rawTax, haerteCap));
};

/** § 19 ErbStG Steuerklasse I (inkl. Abrundung & Härteausgleich, Stand 2026) */
export const calcErbStKlasseI = (taxableRaw: number): number =>
  calcErbStWithBrackets(taxableRaw, ERBST_BRACKETS_KLASSE_I);

/** § 16 / § 19 ErbStG Orientierungswert je Verwandtschaftsgrad (Stand 2026) */
export const calcErbStByRelation = (
  transferAmount: number,
  allowance: number,
  relation: LegacyRelation
): number => {
  const taxable = Math.max(0, transferAmount - Math.max(0, allowance));
  const brackets =
    relation === 'other' ? ERBST_BRACKETS_KLASSE_II : ERBST_BRACKETS_KLASSE_I;
  return calcErbStWithBrackets(taxable, brackets);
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

/** Kompakte, lesbare Darstellung für große Generationen-Summen (ab 1 Mio. € in Mio. € / Mrd. €) */
export const formatLegacyHeadlineEuro = (value: number): string => {
  if (!Number.isFinite(value) || value > 999_000_000_000) return '> 999 Mrd. €';
  const safe = Math.max(0, value);
  if (safe >= 1_000_000_000) {
    const mrd = safe / 1_000_000_000;
    const digits = mrd >= 100 ? 1 : 2;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(mrd)} Mrd. €`;
  }
  if (safe >= 1_000_000) {
    const mio = safe / 1_000_000;
    const digits = mio >= 100 ? 1 : 2;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(mio)} Mio. €`;
  }
  return formatEuro(safe);
};

/** Kompakte ca.-Kurzform für Vergleichszeilen (z. B. ca. 604k € / ca. 2,64 Mio. €) */
const formatApproxEuro = (value: number): string => {
  if (!Number.isFinite(value) || value > 999_000_000_000) return 'ca.\u00a0>\u00a0999\u00a0Mrd.\u00a0€';
  const safe = Math.max(0, value);
  if (safe >= 1_000_000_000) {
    const mrd = safe / 1_000_000_000;
    const digits = mrd >= 100 ? 1 : 2;
    return `ca.\u00a0${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(mrd)}\u00a0Mrd.\u00a0€`;
  }
  if (safe >= 1_000_000) {
    const mio = safe / 1_000_000;
    const digits = mio >= 100 ? 1 : 2;
    return `ca.\u00a0${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(mio)}\u00a0Mio.\u00a0€`;
  }
  if (safe >= 100_000) {
    return `ca.\u00a0${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(Math.round(safe / 1000))}k\u00a0€`;
  }
  return `ca.\u00a0${formatEuro(safe)}`;
};

const formatAxisLegacyEuro = (value: number): string => {
  if (value <= 0) return '0 €';
  if (value >= 1_000_000) {
    const mio = value / 1_000_000;
    const isInt = Math.abs(mio - Math.round(mio)) < 0.001;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: isInt ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(mio)} Mio. €`;
  }
  if (value >= 1000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(Math.round(value / 1000))}k €`;
  }
  return `${Math.round(value)} €`;
};

const formatAxisLegacyShort = (value: number): string => {
  if (value <= 0) return '0 €';
  if (value >= 1_000_000_000) {
    const mrd = value / 1_000_000_000;
    const isInt = Math.abs(mrd - Math.round(mrd)) < 0.001;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: isInt ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(mrd)}B`;
  }
  if (value >= 1_000_000) {
    const mio = value / 1_000_000;
    const isInt = Math.abs(mio - Math.round(mio)) < 0.001;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: isInt ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(mio)}M`;
  }
  if (value >= 1000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(Math.round(value / 1000))}k`;
  }
  return `${Math.round(value)} €`;
};

const formatChartPointLabel = (value: number): string => {
  const safe = Math.max(0, value);
  if (safe >= 1_000_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: safe >= 100_000_000_000 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(safe / 1_000_000_000)}\u00a0Mrd.\u00a0€`;
  }
  if (safe >= 1_000_000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(safe / 1_000_000)}\u00a0Mio.\u00a0€`;
  }
  if (safe >= 1_000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(Math.round(safe / 1_000))}k\u00a0€`;
  }
  return `${Math.round(safe)}\u00a0€`;
};

const formatCompactEuroShort = (value: number): string => {
  const safe = Math.max(0, value);
  if (safe >= 1_000_000) {
    const mio = safe / 1_000_000;
    const isInt = Math.abs(mio - Math.round(mio)) < 0.01;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: isInt ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(mio)}M\u00a0€`;
  }
  if (safe >= 1_000) {
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: 0,
    }).format(Math.round(safe / 1_000))}k\u00a0€`;
  }
  return `${Math.round(safe)}\u00a0€`;
};

const formatPercent = (value: number, maxDec = 2, minDec = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value)}\u00a0%`;

/** Glatte Y-Achse mit sauberen 1 / 2 / 5 / 10 Mio. € bzw. k € Schritten (keine krummen 10,3 / 20,7 Mio.!) */
const getNiceLegacyYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  if (rawMax <= 0) return { max: 1_000_000, ticks: [0, 500_000, 1_000_000] };
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;

  const step = niceNorm * mag;
  const count = Math.max(2, Math.ceil(rawMax / step));
  const max = step * count;
  const ticks: number[] = [];
  for (let i = count; i >= 0; i -= 1) {
    ticks.push(step * i);
  }
  return { max, ticks };
};

interface GenSimPoint {
  year: number;
  calendarYear: number;
  stage: 1 | 2 | 3;
  contrib: number;
  cashReal: number;
  nominal: number;
  real: number;
  noTaxNominal: number;
  noTaxReal: number;
  noDrawNominal: number;
  noDrawReal: number;
  withTaxPreviewReal: number;
}

const JUNIOR_QUICK_RATES = [50, 100, 250] as const;
const DRAWDOWN_QUICK_STEPS = [0, 1, 2, 2.5, 3.5] as const;

export const GenerationsLeverCard: React.FC<GenerationsLeverCardProps> = ({
  legacyConfig,
  onChangeLegacyConfig,
  syncFundament,
  onChangeSyncFundament,
  drawdownPct,
  onChangeDrawdownPct,
  modelErbSt,
  onChangeModelErbSt,
  juniorMonthly,
  onChangeJuniorMonthly,
  juniorReturnMode,
  onChangeJuniorReturnMode,
  fundamentStartCapital,
  fundamentTotalDebtsEuro = 0,
  fundamentNonMortgageDebtsEuro = 0,
  fundamentImmobilieEuro = 0,
  fundamentMonthlySavings,
  fundamentReturnPct,
  fundamentAge,
  fundamentTargetAge,
  onJumpToSchenkung,
}) => {
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const [isJuniorOpen, setIsJuniorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isNvOpenMobile, setIsNvOpenMobile] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    setIsJuniorOpen(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsJuniorOpen(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [showZeroCashCompare, setShowZeroCashCompare] = useState<boolean>(false);

  const effectiveStartCapital = syncFundament
    ? Math.max(0, Math.round(fundamentStartCapital))
    : Math.max(0, Math.round(legacyConfig.startCapital));

  const effectiveMonthlySavings = syncFundament
    ? Math.max(0, Math.round(fundamentMonthlySavings))
    : Math.max(0, Math.round(legacyConfig.monthlySavings));

  const effectiveReturnPct = syncFundament
    ? clamp(fundamentReturnPct, 0, 999)
    : clamp(legacyConfig.returnPct, 0, 999);

  const [returnText, setReturnText] = useState<string>(() =>
    new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(effectiveReturnPct)
  );
  const [isEditingReturn, setIsEditingReturn] = useState<boolean>(false);

  useEffect(() => {
    if (!isEditingReturn) {
      setReturnText(
        new Intl.NumberFormat('de-DE', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(effectiveReturnPct)
      );
    }
  }, [effectiveReturnPct, isEditingReturn]);

  const handleManualOverride = (patch: Partial<LegacyConfig>) => {
    const base: LegacyConfig = syncFundament
      ? {
          ...legacyConfig,
          startCapital: Math.max(0, Math.round(fundamentStartCapital)),
          monthlySavings: Math.max(0, Math.round(fundamentMonthlySavings)),
          returnPct: Math.round(clamp(fundamentReturnPct, 0, 999) * 100) / 100,
        }
      : legacyConfig;
    if (syncFundament) {
      onChangeSyncFundament(false);
    }
    onChangeLegacyConfig({ ...base, ...patch });
  };

  const handleSwitchMode = (nextSync: boolean) => {
    if (nextSync) {
      onChangeSyncFundament(true);
    } else {
      const shouldSeedFromFundament =
        syncFundament || Math.abs(legacyConfig.returnPct - 5.86) < 0.01;
      if (shouldSeedFromFundament) {
        onChangeLegacyConfig({
          ...legacyConfig,
          startCapital: Math.max(0, Math.round(fundamentStartCapital)),
          monthlySavings: Math.max(0, Math.round(fundamentMonthlySavings)),
          returnPct: Math.round(clamp(fundamentReturnPct, 0, 999) * 100) / 100,
        });
      }
      onChangeSyncFundament(false);
    }
  };

  const baseCalendarYear = new Date().getFullYear();

  // --- 90-Jahres-Simulation (Gen 1, Gen 2, Gen 3) ---
  const genSim = useMemo(() => {
    const s1 = clamp(Math.round(legacyConfig.stage1Years), 10, 50);
    const totalYears = s1 + 60;
    const annualNominal = Math.max(0.5, effectiveReturnPct) / 100;
    const monthlyGrowth = Math.pow(1 + annualNominal, 1 / 12) - 1;
    const annualDraw = clamp(drawdownPct, 0, 3.5) / 100;
    const monthlyDrawFactor = annualDraw > 0 ? Math.pow(1 - annualDraw, 1 / 12) : 1;

    let balActive = Math.max(0, effectiveStartCapital);
    let balNoTax = Math.max(0, effectiveStartCapital);
    let balNoDraw = Math.max(0, effectiveStartCapital);
    let balTaxPreview = Math.max(0, effectiveStartCapital);
    let contrib = Math.max(0, effectiveStartCapital);

    let taxGen1to2 = 0;
    let taxGen2to3 = 0;
    let previewTax1 = 0;
    let previewTax2 = 0;

    const pts: GenSimPoint[] = [
      {
        year: 0,
        calendarYear: baseCalendarYear,
        stage: 1,
        contrib,
        cashReal: contrib,
        nominal: balActive,
        real: balActive,
        noTaxNominal: balNoTax,
        noTaxReal: balNoTax,
        noDrawNominal: balNoDraw,
        noDrawReal: balNoDraw,
        withTaxPreviewReal: balTaxPreview,
      },
    ];

    for (let y = 1; y <= totalYears; y += 1) {
      const isStage1 = y <= s1;
      const mPay = isStage1 ? Math.max(0, effectiveMonthlySavings) : 0;
      const drawMult = isStage1 ? 1 : monthlyDrawFactor;

      for (let m = 0; m < 12; m += 1) {
        balActive = (balActive * (1 + monthlyGrowth) + mPay) * drawMult;
        balNoTax = (balNoTax * (1 + monthlyGrowth) + mPay) * drawMult;
        balNoDraw = balNoDraw * (1 + monthlyGrowth) + mPay;
        balTaxPreview = (balTaxPreview * (1 + monthlyGrowth) + mPay) * drawMult;
        contrib += mPay;
      }

      // Generationen-Übergänge nach Stufe 1 (Gen 1 -> Gen 2) und Stufe 2 (Gen 2 -> Gen 3)
      if (y === s1) {
        previewTax1 = calcErbStKlasseI(balTaxPreview - MODEL_CHILD_ALLOWANCE);
        balTaxPreview = Math.max(0, balTaxPreview - previewTax1);
        if (modelErbSt) {
          taxGen1to2 = calcErbStKlasseI(balActive - MODEL_CHILD_ALLOWANCE);
          balActive = Math.max(0, balActive - taxGen1to2);
        }
      } else if (y === s1 + 30) {
        previewTax2 = calcErbStKlasseI(balTaxPreview - MODEL_CHILD_ALLOWANCE);
        balTaxPreview = Math.max(0, balTaxPreview - previewTax2);
        if (modelErbSt) {
          taxGen2to3 = calcErbStKlasseI(balActive - MODEL_CHILD_ALLOWANCE);
          balActive = Math.max(0, balActive - taxGen2to3);
        }
      }

      const deflator = Math.pow(1 + INFLATION_RATE, y);
      const stage: 1 | 2 | 3 = y <= s1 ? 1 : y <= s1 + 30 ? 2 : 3;

      pts.push({
        year: y,
        calendarYear: baseCalendarYear + y,
        stage,
        contrib,
        cashReal: contrib / deflator,
        nominal: balActive,
        real: balActive / deflator,
        noTaxNominal: balNoTax,
        noTaxReal: balNoTax / deflator,
        noDrawNominal: balNoDraw,
        noDrawReal: balNoDraw / deflator,
        withTaxPreviewReal: balTaxPreview / deflator,
      });
    }

    const stage1End = pts[s1];
    const stage2End = pts[s1 + 30];
    const stage3End = pts[totalYears];

    const showReal = legacyConfig.adjustInflation;
    const primaryGetter = (p: GenSimPoint) => (showReal ? p.real : p.nominal);

    // Semantisch saubere Vergleichslinie ohne Stauchung der Y-Achse
    let secondaryLabel = 'Kaufkraft heute (2 % Infl.)';
    let secondaryGetter = (p: GenSimPoint) => p.real;
    let secondaryColor = '#7ab093';

    if (modelErbSt) {
      secondaryLabel = showReal ? 'Ohne Erb-Abzug (real)' : 'Ohne Erb-Abzug (nominal)';
      secondaryGetter = (p: GenSimPoint) => (showReal ? p.noTaxReal : p.noTaxNominal);
      secondaryColor = '#7ab093';
    } else if (annualDraw > 0) {
      // Sowohl in Nominal als auch in Real bei aktiver Entnahme die 0-%-Entnahme-Referenz zeigen
      secondaryLabel = showReal
        ? 'Ohne Entnahme (0 % p. a., real)'
        : 'Ohne Entnahme (0 % p. a., nominal)';
      secondaryGetter = (p: GenSimPoint) =>
        showReal ? p.noDrawReal : p.noDrawNominal;
      secondaryColor = '#7ab093';
    } else if (showReal) {
      secondaryLabel = 'Mit Erb-Richtwert (ohne 10-J.-Planung)';
      secondaryGetter = (p: GenSimPoint) => p.withTaxPreviewReal;
      // Steuer-Abzug semantisch in Bronze (#d8a47f) statt Salbei (#7ab093)!
      secondaryColor = '#d8a47f';
    }

    const rawChartMax = Math.max(
      10_000,
      ...pts.map((p) => Math.max(primaryGetter(p), secondaryGetter(p), p.contrib))
    );
    const axis = getNiceLegacyYAxis(rawChartMax);

    const endPrimary = primaryGetter(stage3End);
    const factor = contrib > 0 ? endPrimary / contrib : 1;

    return {
      s1,
      totalYears,
      pts,
      stage1End,
      stage2End,
      stage3End,
      contribTotal: contrib,
      taxGen1to2: modelErbSt ? taxGen1to2 : previewTax1,
      taxGen2to3: modelErbSt ? taxGen2to3 : previewTax2,
      factor,
      axis,
      primaryGetter,
      secondaryGetter,
      secondaryLabel,
      secondaryColor,
    };
  }, [
    legacyConfig.stage1Years,
    legacyConfig.adjustInflation,
    effectiveStartCapital,
    effectiveMonthlySavings,
    effectiveReturnPct,
    drawdownPct,
    modelErbSt,
    baseCalendarYear,
  ]);

  const activePoint =
    (hoveredYear !== null
      ? genSim.pts.find((p) => p.year === hoveredYear)
      : undefined) ?? genSim.stage3End;

  // --- Mini-Rechner: Junior-Depot / Start-Geschenk (Welt-ETF 7,0 % vs. Fundament) ---
  const juniorReturnPct =
    juniorReturnMode === 'world7'
      ? WORLD_ETF_RETURN_PCT
      : clamp(fundamentReturnPct, 0.5, 12);

  const juniorSim = useMemo(() => {
    const mPay = clamp(Math.round(juniorMonthly), 0, 10_000);
    const annualNominal = Math.max(0.5, juniorReturnPct) / 100;
    const monthlyRate = Math.pow(1 + annualNominal, 1 / 12) - 1;
    const ages = [
      { age: 18, tag: 'Start ins Erwachsenenleben', mobileTag: 'Start ins Leben' },
      { age: 30, tag: 'Familie & Eigenheim-Option', mobileTag: 'Familie & Eigenheim' },
      { age: 67, tag: 'Ruhestands-Souveränität', mobileTag: 'Ruhestands-Souveränität' },
    ] as const;

    return ages.map(({ age, tag, mobileTag }) => {
      let bal = 0;
      const months = age * 12;
      for (let m = 0; m < months; m += 1) {
        bal = bal * (1 + monthlyRate) + mPay;
      }
      const contrib = mPay * months;
      const real = bal / Math.pow(1 + INFLATION_RATE, age);
      return { age, tag, mobileTag, nominal: bal, real, contrib };
    });
  }, [juniorMonthly, juniorReturnPct]);

  const showReal = legacyConfig.adjustInflation;
  const primaryColor = showReal ? '#7ab093' : '#e0937a';
  const primaryGradId = showReal ? 'legacyAreaGradReal' : 'legacyAreaGradNom';
  const s1Pct = (genSim.s1 / genSim.totalYears) * 100;
  const s2Pct = ((genSim.s1 + 30) / genSim.totalYears) * 100;

  const mobileSecondaryShortLabel = modelErbSt
    ? 'Ohne Erb-Abz.'
    : drawdownPct > 0
      ? '0 % Entn.'
      : showReal
        ? 'Mit ErbSt'
        : 'Kaufkraft';

  const stageMarkers = [
    {
      key: 'g1',
      point: genSim.stage1End,
      xPct: (genSim.stage1End.year / genSim.totalYears) * 100,
      yPct: 100 - clamp(genSim.primaryGetter(genSim.stage1End) / genSim.axis.max, 0, 1) * 100,
      label: formatChartPointLabel(genSim.primaryGetter(genSim.stage1End)),
      align: 'center' as const,
      haloOpacity: 'bg-[#e0937a]/20',
    },
    {
      key: 'g2',
      point: genSim.stage2End,
      xPct: (genSim.stage2End.year / genSim.totalYears) * 100,
      yPct: 100 - clamp(genSim.primaryGetter(genSim.stage2End) / genSim.axis.max, 0, 1) * 100,
      label: formatChartPointLabel(genSim.primaryGetter(genSim.stage2End)),
      align: 'center' as const,
      haloOpacity: 'bg-[#e0937a]/25',
    },
    {
      key: 'g3',
      point: genSim.stage3End,
      xPct: 100,
      yPct: 100 - clamp(genSim.primaryGetter(genSim.stage3End) / genSim.axis.max, 0, 1) * 100,
      label: formatChartPointLabel(genSim.primaryGetter(genSim.stage3End)),
      align: 'right' as const,
      haloOpacity: 'bg-[#e0937a]/30',
    },
  ];

  const endCashReal = Math.round(genSim.stage3End.cashReal);
  const cashRealLossEuro = Math.max(0, Math.round(genSim.contribTotal - endCashReal));
  const cashRealLossPct =
    genSim.contribTotal > 0 ? (cashRealLossEuro / genSim.contribTotal) * 100 : 0;

  return (
    <div className={`wb-card ${SURFACE_STAGE} p-4 sm:p-5 lg:p-6 space-y-4 lg:space-y-5`}>
      {/* Kartenkopf + Ehrliches Faktor-Badge */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="min-w-0 space-y-1">
          <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            Langfrist-Wirkung · 30-Jahres-Rhythmus
          </p>
          <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
            Der 3-Generationen-Hebel
          </h3>
          <p className="wb-print-muted text-xs text-[#efe7dd]/65 max-w-2xl">
            Stufe 1 baut aktiv auf – Generation 2 und 3 lassen die Substanz je 30 Jahre ohne weitere Einzahlungen weiterarbeiten.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-3 py-1 text-xs font-bold text-[#e0937a] tabular-nums">
            <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            <span>
              Faktor {genSim.factor.toFixed(1).replace('.', ',')}×{' '}
              {showReal ? '(real)' : '(nominal)'}
            </span>
          </span>
          <span className="text-[10.5px] text-[#efe7dd]/60 tabular-nums">
            auf{' '}
            <span className="yc-privacy-masked">{formatEuro(genSim.contribTotal)}</span>{' '}
            eigene Einzahlungen
          </span>
        </div>
      </div>

      {syncFundament && (fundamentTotalDebtsEuro > 0 || fundamentImmobilieEuro > 0) && (
        <p className="rounded-xl border border-white/[0.08] bg-[#141211] px-3.5 py-2 text-[11px] leading-relaxed text-[#efe7dd]/70 tabular-nums">
          {fundamentNonMortgageDebtsEuro > 0 ? (
            <>
              Hinweis: Bestehende Verbindlichkeiten von{' '}
              <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                {formatEuro(fundamentNonMortgageDebtsEuro)}
              </span>{' '}
              sind im Finanz-Startkapital berücksichtigt (Start:{' '}
              <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                {formatEuro(effectiveStartCapital)}
              </span>
              ).
            </>
          ) : (
            <>
              Hinweis: Sync-Immobilie (
              <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                {formatEuro(fundamentImmobilieEuro)}
              </span>
              ) und zugehörige Restschuld (
              <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                {formatEuro(fundamentTotalDebtsEuro)}
              </span>
              ) sind separat abgebildet (Finanz-Startkapital:{' '}
              <span className="yc-privacy-masked font-medium text-[#efe7dd]/85">
                {formatEuro(effectiveStartCapital)}
              </span>
              ).
            </>
          )}
        </p>
      )}

      {/* Obere Umschalter: Live-Sync mit Fundament + Kaufkraft heute vs. Nominal */}
      <div className="wb-no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Sync-Umschalter */}
        <div className="space-y-1.5 lg:space-y-0 lg:flex lg:flex-wrap lg:items-center lg:gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] lg:hidden">
            <span className="font-medium text-[#efe7dd]/70">
              Datenquelle
            </span>
            <InfoTooltip
              title="Live aus Fundament vs. Eigene Annahmen"
              text="Im Standard-Modus übernimmt die Rechnung live dein Startkapital, deine monatliche Sparrate und deine echte gewichtete Gesamt-Rendite aus Tab 01 (Fundament)."
            />
          </div>
          <div
            role="group"
            aria-label="Datenquelle für 3-Generationen-Hebel"
            className="grid grid-cols-2 lg:inline-flex lg:flex-wrap rounded-xl border border-white/10 bg-[#0d0d0d] p-1 gap-1.5 lg:gap-1"
          >
            <button
              type="button"
              onClick={() => handleSwitchMode(true)}
              className={`inline-flex min-h-[52px] lg:min-h-[44px] flex-col lg:flex-row items-center justify-center lg:gap-1.5 rounded-lg px-3 py-2 lg:py-1.5 leading-tight transition cursor-pointer ${
                syncFundament
                  ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              <RefreshCw className="hidden lg:inline h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="lg:hidden text-[13px] font-semibold">
                Fundament
              </span>
              <span
                className={`lg:hidden text-[11px] font-medium tabular-nums mt-0.5 ${
                  syncFundament ? 'text-[#e0937a]' : 'text-[#efe7dd]/60'
                }`}
              >
                {formatPercent(fundamentReturnPct, 2, 2)} live
              </span>
              <span className="hidden lg:inline text-xs font-semibold tabular-nums whitespace-nowrap">
                Live aus Fundament ({formatPercent(fundamentReturnPct, 2, 2)})
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode(false)}
              className={`inline-flex min-h-[52px] lg:min-h-[44px] flex-col lg:flex-row items-center justify-center lg:gap-1.5 rounded-lg px-3 py-2 lg:py-1.5 leading-tight transition cursor-pointer ${
                !syncFundament
                  ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              <span className="lg:hidden text-[13px] font-semibold">
                Eigene Werte
              </span>
              <span className="lg:hidden text-[11px] font-normal text-[#efe7dd]/55 mt-0.5">
                frei anpassbar
              </span>
              <span className="hidden lg:inline text-xs font-semibold whitespace-nowrap">
                Eigene Annahmen
              </span>
            </button>
          </div>
          <span className="hidden lg:inline-flex">
            <InfoTooltip
              title="Live aus Fundament vs. Eigene Annahmen"
              text="Im Standard-Modus übernimmt die Rechnung live dein Startkapital, deine monatliche Sparrate und deine echte gewichtete Gesamt-Rendite aus Tab 01 (Fundament)."
            />
          </span>
        </div>

        {/* Prominenter Umschalter: Kaufkraft heute (real, 2 % Infl.) | Nominal */}
        <div className="space-y-1.5 lg:space-y-0 lg:flex lg:items-center lg:gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] lg:hidden">
            <span className="font-medium text-[#efe7dd]/70">
              Darstellung
            </span>
            <InfoTooltip
              title="Kaufkraft heute vs. Nominal"
              text="Nominal zeigt den künftigen Kontostand in Euro. Kaufkraft heute rechnet 2 % Inflation pro Jahr heraus (über 90 Jahre entspricht 1 € nominal nur noch ca. 0,17 € heutiger Kaufkraft)."
            />
          </div>
          <div
            role="group"
            aria-label="Darstellung Kaufkraft heute oder Nominal"
            className="grid grid-cols-2 lg:inline-flex lg:flex-wrap rounded-xl border border-white/10 bg-[#0d0d0d] p-1 gap-1.5 lg:gap-1"
          >
            <button
              type="button"
              onClick={() =>
                onChangeLegacyConfig({ ...legacyConfig, adjustInflation: true })
              }
              className={`inline-flex min-h-[44px] items-center justify-center rounded-lg px-2.5 lg:px-3 py-1.5 text-[12.5px] lg:text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                showReal
                  ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              <span className="lg:hidden">Kaufkraft (real)</span>
              <span className="hidden lg:inline">Kaufkraft heute (real, 2 % Infl.)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeLegacyConfig({ ...legacyConfig, adjustInflation: false })
              }
              className={`inline-flex min-h-[44px] items-center justify-center rounded-lg px-2.5 lg:px-3 py-1.5 text-[12.5px] lg:text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                !showReal
                  ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
              }`}
            >
              Nominal
            </button>
          </div>
          <span className="hidden lg:inline-flex">
            <InfoTooltip
              title="Kaufkraft heute vs. Nominal"
              text="Nominal zeigt den künftigen Kontostand in Euro. Kaufkraft heute rechnet 2 % Inflation pro Jahr heraus (über 90 Jahre entspricht 1 € nominal nur noch ca. 0,17 € heutiger Kaufkraft)."
            />
          </span>
        </div>
      </div>

      {/* Vollständige Steuerung (1 ruhiger Block auf Mobile ohne Box-in-Box; SURFACE_CONTROL auf Desktop) */}
      <div className="wb-no-print rounded-2xl border border-white/[0.11] bg-[#181615] bg-gradient-to-b from-white/[0.025] to-transparent p-3.5 sm:p-4 lg:p-5 space-y-3.5 lg:space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-3.5 text-xs">
          {/* 1. Startkapital */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <label
                  htmlFor="legacy-start-capital"
                  className="text-[11.5px] lg:text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap"
                >
                  Startkapital
                </label>
                <InfoTooltip
                  title="Startkapital"
                  text="Dein vorhandenes Anfangsvermögen zu Beginn von Generation 1 (live aus Tab 01 · Fundament → 02 Kapitalverteilung). Eine manuelle Änderung schaltet automatisch auf „Eigene Annahmen“ um."
                />
              </div>
              <SyncBadge
                compactOnMobile
                mode={syncFundament ? 'sync' : 'manual'}
                sourceLabel="01 Fundament → 03 Kapitalverteilung"
                valuePreview={formatEuro(fundamentStartCapital)}
                detail={
                  syncFundament
                    ? 'Gesamtvermögen aus deiner Kapitalverteilung.'
                    : 'Aktuell manuell überschrieben.'
                }
                onReset={!syncFundament ? () => handleSwitchMode(true) : undefined}
              />
            </div>
            <div className="relative mt-1.5">
              <input
                id="legacy-start-capital"
                type="text"
                inputMode="numeric"
                value={formatIntDE(effectiveStartCapital)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  const next = digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                  if (Number.isFinite(next)) {
                    handleManualOverride({ startCapital: next });
                  }
                }}
                className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-sm font-medium text-[#efe7dd] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
              >
                €
              </span>
            </div>
          </div>

          {/* 2. Sparrate Stufe 1 */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <label
                  htmlFor="legacy-monthly-savings"
                  className="text-[11.5px] lg:text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap"
                >
                  Sparrate
                </label>
                <InfoTooltip
                  title="Sparrate Stufe 1"
                  text="Monatliche Einzahlung ausschließlich während Stufe 1 (Generation 1). In Generation 2 und 3 fließen 0 € neue Sparraten nach."
                />
              </div>
              <SyncBadge
                compactOnMobile
                mode={syncFundament ? 'sync' : 'manual'}
                sourceLabel="01 Fundament → 01 Basisdaten"
                valuePreview={`${formatEuro(fundamentMonthlySavings)}/Mt.`}
                detail={
                  syncFundament
                    ? 'Monatliche Sparrate aus deinen Basisdaten.'
                    : 'Aktuell manuell überschrieben.'
                }
                onReset={!syncFundament ? () => handleSwitchMode(true) : undefined}
              />
            </div>
            <div className="relative mt-1.5">
              <input
                id="legacy-monthly-savings"
                type="text"
                inputMode="numeric"
                value={formatIntDE(effectiveMonthlySavings)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  const next = digits === '' ? 0 : Math.min(250_000, Number(digits));
                  if (Number.isFinite(next)) {
                    handleManualOverride({ monthlySavings: next });
                  }
                }}
                className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-12 text-sm font-semibold text-[#e0937a] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
              >
                €/Mt.
              </span>
            </div>
          </div>

          {/* 3. Stufe 1 Dauer (20–40 J., Default 30) — ohne Extra-Rahmen auf Mobile */}
          <div className="min-w-0 col-span-2 lg:col-span-1 pt-0.5 lg:pt-0">
            <div className="flex items-center justify-between gap-1.5 tabular-nums">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="legacy-stage1-years"
                  className="text-[11.5px] lg:text-[11px] font-medium text-[#efe7dd]/75"
                >
                  Stufe 1 Dauer
                </label>
                <InfoTooltip
                  title="Dauer Stufe 1 (20–40 Jahre)"
                  text="Wie lange du in Generation 1 aktiv einzahlst (Standard: 30 Jahre). Danach folgen je 30 Jahre für Generation 2 und Generation 3."
                />
              </div>
              <strong className="text-xs font-semibold lg:font-bold text-[#e0937a]">
                {genSim.s1} Jahre
              </strong>
            </div>
            <div className="mt-1.5 flex min-h-[32px] lg:min-h-[44px] items-center lg:rounded-xl lg:border lg:border-white/15 lg:bg-[#0b0b0b] lg:px-3">
              <input
                id="legacy-stage1-years"
                type="range"
                min={10}
                max={50}
                step={1}
                aria-label="Anlagedauer Stufe 1 in Jahren"
                value={genSim.s1}
                onChange={(e) =>
                  onChangeLegacyConfig({
                    ...legacyConfig,
                    stage1Years: clamp(Number(e.target.value), 10, 50),
                  })
                }
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((genSim.s1 - 10) / 40) * 100}%, #222222 ${((genSim.s1 - 10) / 40) * 100}%, #222222 100%)`,
                }}
              />
            </div>
            {typeof fundamentAge === 'number' &&
              typeof fundamentTargetAge === 'number' &&
              fundamentTargetAge > fundamentAge &&
              clamp(fundamentTargetAge - fundamentAge, 10, 50) !== genSim.s1 && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeLegacyConfig({
                      ...legacyConfig,
                      stage1Years: clamp(fundamentTargetAge - fundamentAge, 10, 50),
                    })
                  }
                  className="wb-no-print mt-1 text-[11px] lg:text-[10.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-2 cursor-pointer bg-transparent border-0 p-0"
                >
                  Auf Zielalter {fundamentTargetAge} ({clamp(fundamentTargetAge - fundamentAge, 10, 50)} J.) setzen
                </button>
              )}
          </div>

          {/* 4. Rendite */}
          <div className="min-w-0 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <label
                  htmlFor="legacy-return-pct"
                  className="text-[11.5px] lg:text-[11px] font-medium text-[#efe7dd]/75 whitespace-nowrap"
                >
                  Rendite
                </label>
                <InfoTooltip
                  title="Erwartete Rendite (% p. a.)"
                  text="Nominale Jahresrendite vor Steuern. Im Fundament-Sync wird exakt deine gewichtete Gesamt-Rendite inkl. Sicherheitsbausteinen genutzt."
                />
              </div>
              <SyncBadge
                compactOnMobile
                mode={syncFundament ? 'sync' : 'manual'}
                sourceLabel="01 Fundament → 03 Kapitalverteilung"
                valuePreview={`${formatPercent(fundamentReturnPct, 2, 2)} p.\u00a0a.`}
                detail={
                  syncFundament
                    ? 'Gewichtete Rendite aller Positionen.'
                    : 'Aktuell manuell überschrieben.'
                }
                onReset={!syncFundament ? () => handleSwitchMode(true) : undefined}
              />
            </div>
            <div className="relative mt-1.5">
              <input
                id="legacy-return-pct"
                type="text"
                inputMode="decimal"
                value={returnText}
                onFocus={() => setIsEditingReturn(true)}
                onChange={(e) => {
                  const raw = e.target.value;
                  setReturnText(raw);
                  const normalized = raw.replace(',', '.').replace(/[^\d.]/g, '');
                  const parsedNum = Number.parseFloat(normalized);
                  if (Number.isFinite(parsedNum) && parsedNum >= 0 && parsedNum <= 999) {
                    handleManualOverride({
                      returnPct: Math.round(parsedNum * 100) / 100,
                    });
                  }
                }}
                onBlur={() => {
                  setIsEditingReturn(false);
                  const normalized = returnText.replace(',', '.').replace(/[^\d.]/g, '');
                  const parsedNum = Number.parseFloat(normalized);
                  const safe = Number.isFinite(parsedNum)
                    ? clamp(Math.round(parsedNum * 100) / 100, 0, 999)
                    : Math.round(effectiveReturnPct * 100) / 100;
                  if (Math.abs(safe - effectiveReturnPct) >= 0.005) {
                    handleManualOverride({ returnPct: safe });
                  } else {
                    setReturnText(
                      new Intl.NumberFormat('de-DE', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }).format(effectiveReturnPct)
                    );
                  }
                }}
                className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-14 text-sm font-medium text-[#efe7dd] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
              >
                % p. a.
              </span>
            </div>
            <div className="mt-1.5">
              <OptimisticReturnHint ratePct={effectiveReturnPct} />
            </div>
          </div>
        </div>

        {/* Zweite Steuerungszeile: Entnahme in Gen 2 & 3 + Erbschaftsteuer-Übergang */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-3.5 pt-3 lg:pt-3.5 border-t border-white/[0.07] lg:border-white/10">
          {/* Erträge in Gen 2 & 3 nutzen — ohne inneren Rahmen auf Mobile */}
          <div className="lg:col-span-7 space-y-2 lg:rounded-xl lg:border lg:border-white/10 lg:bg-[#0d0d0d]/85 lg:p-3.5 lg:space-y-2.5">
            <div className="flex items-center justify-between gap-2 tabular-nums">
              <div className="flex items-center gap-1.5 min-w-0">
                <label
                  htmlFor="legacy-drawdown-slider"
                  className="text-[12px] font-semibold text-[#efe7dd]"
                >
                  <span className="lg:hidden">Erträge in Gen 2 &amp; 3 nutzen</span>
                  <span className="hidden lg:inline">Erträge in Gen 2 &amp; 3 teilweise nutzen</span>
                </label>
                <InfoTooltip
                  title="Laufende Entnahme in Gen 2 & 3"
                  text="Prüft realistisch, wie viel Vermögen über 90 Jahre bleibt, wenn Generation 2 und 3 jährlich z. B. 2,0 % oder 2,5 % des Depots für Bildung, Wohnen oder das Leben nutzen."
                />
              </div>
              <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#e0937a] lg:rounded-full lg:border lg:border-[#e0937a]/35 lg:bg-[#e0937a]/[0.12] lg:px-2.5 lg:py-0.5 lg:font-bold">
                {formatPercent(drawdownPct, 1, drawdownPct % 1 === 0 ? 0 : 1)} p. a.
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex min-h-[30px] lg:min-h-[44px] flex-1 items-center lg:rounded-xl lg:border lg:border-white/10 lg:bg-[#141414] lg:px-3">
                <input
                  id="legacy-drawdown-slider"
                  type="range"
                  min={0}
                  max={3.5}
                  step={0.5}
                  aria-label="Jährliche Entnahme in Generation 2 und 3 in Prozent"
                  value={drawdownPct}
                  onChange={(e) =>
                    onChangeDrawdownPct(clamp(Number(e.target.value), 0, 3.5))
                  }
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(drawdownPct / 3.5) * 100}%, #222222 ${(drawdownPct / 3.5) * 100}%, #222222 100%)`,
                  }}
                />
              </div>
              <div className="hidden lg:flex lg:flex-wrap gap-1.5">
                {DRAWDOWN_QUICK_STEPS.map((stepVal) => {
                  const isActive = Math.abs(drawdownPct - stepVal) < 0.01;
                  return (
                    <button
                      key={stepVal}
                      type="button"
                      onClick={() => onChangeDrawdownPct(stepVal)}
                      className={`min-h-[44px] rounded-lg border px-2.5 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                        isActive
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#141414] text-[#efe7dd]/65 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                      }`}
                    >
                      {formatPercent(stepVal, 1, 0)}
                    </button>
                  );
                })}
              </div>
            </div>
            {drawdownPct === 0 && (
              <p className="lg:hidden text-[11px] text-[#efe7dd]/50">
                0 % = volles Weiterarbeiten
              </p>
            )}
          </div>

          {/* Toggle Erbschaftsteuer-Übergang (Richtwert) — ohne inneren Rahmen auf Mobile */}
          <div className="lg:col-span-5 border-t border-white/[0.07] pt-3 lg:rounded-xl lg:border lg:border-white/10 lg:bg-[#0d0d0d]/85 lg:p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center lg:items-start justify-between gap-3">
              <div className="space-y-0.5 lg:space-y-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12px] font-semibold text-[#efe7dd]">
                    Erbschaftsteuer-Übergang
                    <span className="hidden lg:inline"> (Richtwert)</span>
                  </span>
                  <InfoTooltip
                    title="Erbschaftsteuer-Richtwert (§ 16 / § 19 ErbStG)"
                    text="Simuliert einen ungeplanten Einmal-Übergang an 1 Kind (Steuerklasse I, 400.000 € Freibetrag, 7–30 % Tarif, Stand 2026) nach Stufe 1 und Stufe 2 – zeigt den Mehrwert rechtzeitiger 10-Jahres-Schenkungen."
                  />
                </div>
                <p className="lg:hidden text-[11px] leading-snug text-[#efe7dd]/55 tabular-nums">
                  1 Kind · Kl. I · 400k&nbsp;€ Freibetrag
                </p>
                <p
                  className={`lg:hidden text-[11px] leading-snug tabular-nums ${
                    modelErbSt ? STATUS_HINT.text : 'text-[#efe7dd]/65'
                  }`}
                >
                  {modelErbSt
                    ? `An · Abzug ${formatApproxEuro(genSim.taxGen1to2)}\u00a0(J.\u00a0${genSim.s1}) · ${formatApproxEuro(genSim.taxGen2to3)}\u00a0(J.\u00a0${genSim.s1 + 30})`
                    : `Aus · ohne 10-J.-Planung ${formatApproxEuro(genSim.taxGen1to2 + genSim.taxGen2to3)}\u00a0ErbSt`}
                </p>
                <p className="hidden lg:block text-[11px] leading-snug text-[#efe7dd]/65">
                  1 Kind (Kl. I · 400k&nbsp;€ frei) bei Gen 1→2 &amp; Gen 2→3
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={modelErbSt}
                aria-label="Erbschaftsteuer-Übergang als Richtwert einbeziehen"
                onClick={() => onChangeModelErbSt(!modelErbSt)}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center cursor-pointer"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
                    modelErbSt
                      ? 'border-[#e0937a] bg-[#e0937a]/25'
                      : 'border-white/[0.12] bg-[#181818]'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full transition-transform ${
                      modelErbSt
                        ? 'translate-x-5 bg-[#e0937a]'
                        : 'translate-x-1 bg-neutral-400'
                    }`}
                  />
                </span>
              </button>
            </div>

            <p
              className={`hidden lg:block text-[11px] tabular-nums ${
                modelErbSt ? STATUS_HINT.text : 'text-[#efe7dd]/50'
              }`}
            >
              {modelErbSt
                ? `ErbSt-Abzug: ${formatApproxEuro(genSim.taxGen1to2)} (J. ${genSim.s1}) · ${formatApproxEuro(genSim.taxGen2to3)} (J. ${genSim.s1 + 30})`
                : `Aus · Ohne 10-J.-Planung fielen ${formatApproxEuro(genSim.taxGen1to2 + genSim.taxGen2to3)}\u00a0ErbSt an`}
            </p>
          </div>
        </div>
      </div>

      {/* 3 klare Stufen-Karten (Mobil < lg: 1 + 2 Hero-Layout mit Gen 3 oben; Desktop/Print: 1-2-3) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 print:grid-cols-3 gap-2.5 lg:gap-3.5 tabular-nums">
        {/* Stufe 1 (Gen 1) */}
        <div
          className={`wb-print-bg-soft ${SURFACE_DATA} order-2 col-span-1 lg:order-1 print:order-1 flex flex-col justify-between p-3 lg:p-4`}
        >
          <div className="space-y-1 lg:space-y-1.5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#efe7dd]/80">
                <span className="lg:hidden print:hidden">Gen 1 · {genSim.s1} J.</span>
                <span className="hidden lg:inline print:inline">
                  Stufe 1 · Gen 1 ({genSim.s1} J.)
                </span>
              </p>
              <span className="lg:hidden print:hidden text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                {baseCalendarYear}–{baseCalendarYear + genSim.s1}
                {typeof fundamentAge === 'number'
                  ? ` · A${fundamentAge}→${fundamentAge + genSim.s1}`
                  : ''}
              </span>
              <span className="hidden lg:inline print:inline text-[10px] text-[#efe7dd]/55">
                {typeof fundamentAge === 'number'
                  ? `Alter ${fundamentAge}→${fundamentAge + genSim.s1} · `
                  : ''}
                {baseCalendarYear}–{baseCalendarYear + genSim.s1}
              </span>
            </div>
            <p className="yc-privacy-masked font-serif-elegant text-[19px] leading-tight lg:text-2xl font-semibold lg:font-bold text-[#efe7dd] wb-print-ink">
              {formatLegacyHeadlineEuro(
                showReal ? genSim.stage1End.real : genSim.stage1End.nominal
              )}
            </p>
            <p className="text-[11px] text-[#efe7dd]/65">
              <span className="lg:hidden print:hidden">
                {showReal
                  ? `${formatApproxEuro(genSim.stage1End.nominal)} nom.`
                  : `${formatApproxEuro(genSim.stage1End.real)} real`}
              </span>
              <span className="hidden lg:inline print:inline">
                {showReal
                  ? `${formatApproxEuro(genSim.stage1End.nominal)} nominal`
                  : `${formatApproxEuro(genSim.stage1End.real)} Kaufkraft heute`}
              </span>
            </p>
          </div>
          <p className="mt-2 pt-2 lg:mt-1.5 lg:pt-1 border-t border-white/[0.07] text-[11px] lg:text-[10.5px] text-[#efe7dd]/55">
            <span className="lg:hidden print:hidden">
              {modelErbSt && genSim.taxGen1to2 > 0
                ? `${formatApproxEuro(genSim.taxGen1to2)}\u00a0ErbSt`
                : `${formatCompactEuroShort(genSim.contribTotal)} Einz.`}
            </span>
            <span className="hidden lg:inline print:inline">
              {modelErbSt && genSim.taxGen1to2 > 0
                ? `Nach ${formatApproxEuro(genSim.taxGen1to2)}\u00a0ErbSt-Abzug (vorher ${formatApproxEuro(
                    showReal ? genSim.stage1End.noTaxReal : genSim.stage1End.noTaxNominal
                  )})`
                : `Eigene Einzahlung: ${formatEuro(genSim.contribTotal)}`}
            </span>
          </p>
        </div>

        {/* Stufe 2 (Gen 2 · +30 J.) */}
        <div className="wb-print-bg-soft order-3 col-span-1 lg:order-2 print:order-2 flex flex-col justify-between rounded-2xl border border-[#e0937a]/30 bg-[#151210] p-3 lg:p-4">
          <div className="space-y-1 lg:space-y-1.5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5 lg:gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
                <span className="lg:hidden print:hidden">Gen 2 · +30 J.</span>
                <span className="hidden lg:inline print:inline">
                  Stufe 2 · Gen 2 (+30 J.)
                </span>
              </p>
              <span className="lg:hidden print:hidden text-[10.5px] text-[#efe7dd]/50 tabular-nums">
                {baseCalendarYear + genSim.s1}–{baseCalendarYear + genSim.s1 + 30}
              </span>
              <span className="hidden lg:inline print:inline text-[10px] text-[#efe7dd]/55">
                {baseCalendarYear + genSim.s1}–{baseCalendarYear + genSim.s1 + 30}
              </span>
            </div>
            <p className="font-serif-elegant text-[19px] leading-tight lg:text-2xl font-semibold lg:font-bold text-[#e0937a] wb-print-accent">
              {formatLegacyHeadlineEuro(
                showReal ? genSim.stage2End.real : genSim.stage2End.nominal
              )}
            </p>
            <p className="text-[11px] text-[#efe7dd]/70">
              <span className="lg:hidden print:hidden">
                {showReal
                  ? `${formatApproxEuro(genSim.stage2End.nominal)} nom.`
                  : `${formatApproxEuro(genSim.stage2End.real)} real`}
              </span>
              <span className="hidden lg:inline print:inline">
                {showReal
                  ? `${formatApproxEuro(genSim.stage2End.nominal)} nominal`
                  : `${formatApproxEuro(genSim.stage2End.real)} Kaufkraft heute`}
              </span>
            </p>
          </div>
          <p className="mt-2 pt-2 lg:mt-1.5 lg:pt-1 border-t border-white/[0.07] text-[11px] lg:text-[10.5px] text-[#efe7dd]/55 lg:text-[#efe7dd]/60">
            <span className="lg:hidden print:hidden">
              {modelErbSt && genSim.taxGen2to3 > 0
                ? `${formatApproxEuro(genSim.taxGen2to3)}\u00a0ErbSt`
                : drawdownPct > 0
                  ? `0\u00a0€ Einz. · ${formatPercent(drawdownPct, 1, 0)}`
                  : '0\u00a0€ neue Einz.'}
            </span>
            <span className="hidden lg:inline print:inline">
              {modelErbSt && genSim.taxGen2to3 > 0
                ? `Nach ${formatApproxEuro(genSim.taxGen2to3)}\u00a0ErbSt-Abzug (ohne Abzug ${formatApproxEuro(
                    showReal ? genSim.stage2End.noTaxReal : genSim.stage2End.noTaxNominal
                  )})`
                : drawdownPct > 0
                  ? `0 € Einzahlung · ${formatPercent(drawdownPct, 1, 0)} p. a. genutzt`
                  : `Ab Jahr ${genSim.s1}: 0\u00a0€ weitere Einzahlung`}
            </span>
          </p>
        </div>

        {/* Stufe 3 (Gen 3 · +60 J.) — Mobil oben als Hero */}
        <div className="wb-print-bg-soft order-1 col-span-2 lg:order-3 lg:col-span-1 print:order-3 print:col-span-1 rounded-2xl border border-[#e0937a]/35 bg-[#e0937a]/[0.05] lg:border-[#e0937a]/45 lg:bg-gradient-to-br lg:from-[#211814] lg:to-[#12100f] p-3.5 lg:p-4 space-y-1.5 flex flex-col justify-between">
          <div className="space-y-1 lg:space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#f3c1ae]">
                Stufe 3 · Gen 3 (+60 J.)
              </p>
              <span className="text-[11px] lg:text-[10px] text-[#efe7dd]/60 tabular-nums">
                {baseCalendarYear + genSim.s1 + 30}–{baseCalendarYear + genSim.totalYears}
              </span>
            </div>
            <p className="font-serif-elegant text-[28px] leading-tight lg:text-2xl font-bold text-[#f3c1ae] wb-print-accent">
              {formatLegacyHeadlineEuro(
                showReal ? genSim.stage3End.real : genSim.stage3End.nominal
              )}
            </p>
            {/* Mobil (< lg): klare Zeile + eigener Aktions-Link */}
            <p className="lg:hidden print:hidden text-[11.5px] text-[#efe7dd]/75 tabular-nums">
              {showReal
                ? `${formatApproxEuro(genSim.stage3End.nominal)} nom.`
                : `${formatApproxEuro(genSim.stage3End.real)} real`}{' '}
              · Faktor {genSim.factor.toFixed(1).replace('.', ',')}×
            </p>
            <p className="hidden lg:block print:block text-[11px] text-[#efe7dd]/80">
              {showReal
                ? `${formatApproxEuro(genSim.stage3End.nominal)} nominal`
                : `${formatApproxEuro(genSim.stage3End.real)} Kaufkraft heute`}
            </p>
            {modelErbSt && (
              <p className={`text-[10.5px] ${STATUS_POSITIVE.text}`}>
                Mit 10-J.-Planung bis zu{' '}
                {formatLegacyHeadlineEuro(
                  showReal ? genSim.stage3End.noTaxReal : genSim.stage3End.noTaxNominal
                )}
              </p>
            )}
          </div>

          <div className="wb-no-print pt-1.5 border-t border-white/[0.08] lg:border-white/10">
            <button
              type="button"
              onClick={onJumpToSchenkung}
              className="inline-flex min-h-[34px] lg:min-h-[44px] items-center gap-1.5 text-[12px] lg:text-[11.5px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 p-0 whitespace-nowrap"
            >
              <span>Schenkungs-Planung</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* Aufgewerteter 90-Jahres-Chart (1 ruhige Karte, Area-Gradient, 3 Stufenpunkte + klare Labels) */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#12100f]/75 p-3 lg:p-4 space-y-2.5">
        {/* Legende + kompakter Pill-Button „0 % Cash vergleichen“ */}
        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2 lg:gap-x-4 text-[11px] text-[#efe7dd]/75">
          {/* Mobile 1-Zeilen-Legende */}
          <div className="flex lg:hidden flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: primaryColor }}
              />
              <span className="font-medium text-[#efe7dd]">
                {showReal ? 'Kaufkraft' : 'Nominal'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0 w-3 border-t-2 border-dashed"
                style={{ borderColor: genSim.secondaryColor }}
              />
              <span>{mobileSecondaryShortLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-3 border-t border-dotted border-[#efe7dd]/55" />
              <span>Einzahl.</span>
            </span>
            {showZeroCashCompare && (
              <span className="inline-flex items-center gap-1.5 text-[#c96a61] font-medium">
                <span className="h-2 w-2 rounded-full bg-[#c96a61] shrink-0" />
                <span>0&nbsp;% Cash</span>
              </span>
            )}
          </div>

          {/* Desktop-Legende (vollständig) */}
          <div className="hidden lg:flex lg:flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: primaryColor }}
              />
              <span className="font-medium text-[#efe7dd]">
                Vermögen ({showReal ? 'Kaufkraft heute' : 'Nominal'}
                {modelErbSt ? ', nach Erb-Richtwert' : ''})
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-4 border-t-2 border-dashed"
                style={{ borderColor: genSim.secondaryColor }}
              />
              <span>{genSim.secondaryLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-[#efe7dd]/45" />
              <span className="tabular-nums">
                Eigene Einzahlungen ({formatAxisLegacyEuro(genSim.contribTotal)})
              </span>
            </span>
            {showZeroCashCompare && (
              <span className="inline-flex items-center gap-1.5 text-[#c96a61] font-medium">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#c96a61]" />
                <span className="tabular-nums">
                  0 % Cash real (Ende: {formatEuro(endCashReal)})
                </span>
              </span>
            )}
          </div>

          <button
            type="button"
            aria-pressed={showZeroCashCompare}
            onClick={() => setShowZeroCashCompare((prev) => !prev)}
            className={`wb-no-print self-start lg:self-auto inline-flex min-h-[32px] lg:min-h-[38px] items-center gap-1.5 rounded-full lg:rounded-xl border px-3 py-1 lg:py-1.5 text-[11px] lg:text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              showZeroCashCompare
                ? 'border-[#c96a61]/55 bg-[#c96a61]/[0.12] text-[#c96a61]'
                : 'border-white/15 bg-[#12100f] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
            }`}
          >
            <span className="lg:hidden">0&nbsp;% Cash vergleichen</span>
            <span className="hidden lg:inline">Uninvestiert (0 % Cash) vergleichen</span>
          </button>
        </div>

        {/* Chart-Fläche mit glatter HTML-Y-Achse + Area-Gradient + 3 Stufenpunkten */}
        <div className="flex items-stretch gap-2">
          <div className="flex w-9 lg:w-16 shrink-0 flex-col justify-between text-right text-[10px] lg:text-[11px] text-[#efe7dd]/45 lg:text-[#efe7dd]/65 tabular-nums py-0.5">
            {genSim.axis.ticks.map((tick) => (
              <span key={tick} className="whitespace-nowrap leading-none">
                <span className="lg:hidden">{formatAxisLegacyShort(tick)}</span>
                <span className="hidden lg:inline">{formatAxisLegacyEuro(tick)}</span>
              </span>
            ))}
          </div>

          <div
            className="relative flex-1 h-[220px] sm:h-[230px] lg:h-64 min-w-0 rounded-xl border border-white/[0.05] bg-[#0b0a0a]/80 overflow-hidden"
            onMouseLeave={() => setHoveredYear(null)}
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse' && e.buttons === 0) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
              setHoveredYear(Math.round(ratio * genSim.totalYears));
            }}
          >
            {/* Zentrierte Generationen-Kopfzeile in den 3 Bändern */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1.5 z-10 flex text-[10px] font-medium tabular-nums"
            >
              <div
                style={{ width: `${s1Pct}%` }}
                className="text-center px-1 text-[#efe7dd]/55"
              >
                <span className="hidden sm:inline">
                  Gen 1 · {baseCalendarYear}–{baseCalendarYear + genSim.s1}
                </span>
                <span className="sm:hidden">Gen 1</span>
              </div>
              <div
                style={{ width: `${s2Pct - s1Pct}%` }}
                className="text-center px-1 text-[#e0937a]/80"
              >
                <span className="hidden sm:inline">
                  Gen 2 · {baseCalendarYear + genSim.s1}–{baseCalendarYear + genSim.s1 + 30}
                </span>
                <span className="sm:hidden">Gen 2</span>
              </div>
              <div
                style={{ width: `${100 - s2Pct}%` }}
                className="text-center px-1 text-[#f3c1ae]/85"
              >
                <span className="hidden sm:inline">
                  Gen 3 · {baseCalendarYear + genSim.s1 + 30}–{baseCalendarYear + genSim.totalYears}
                </span>
                <span className="sm:hidden">Gen 3</span>
              </div>
            </div>

            <svg
              viewBox="0 0 600 220"
              preserveAspectRatio="none"
              className="block h-full w-full"
              role="img"
              aria-label="90-Jahres-Vermögenskurve über drei Generationen"
            >
              <defs>
                <linearGradient id={primaryGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={primaryColor} stopOpacity={0.22} />
                  <stop offset="72%" stopColor={primaryColor} stopOpacity={0.05} />
                  <stop offset="100%" stopColor={primaryColor} stopOpacity={0} />
                </linearGradient>
              </defs>

              {/* 3 sehr dezente Generationen-Bänder */}
              <rect
                x={0}
                y={0}
                width={(genSim.s1 / genSim.totalYears) * 600}
                height={220}
                fill="rgba(239,231,221,0.01)"
              />
              <rect
                x={(genSim.s1 / genSim.totalYears) * 600}
                y={0}
                width={(30 / genSim.totalYears) * 600}
                height={220}
                fill="rgba(224,147,122,0.025)"
              />
              <rect
                x={((genSim.s1 + 30) / genSim.totalYears) * 600}
                y={0}
                width={(30 / genSim.totalYears) * 600}
                height={220}
                fill="rgba(224,147,122,0.05)"
              />

              {/* Horizontale Gitterlinien passend zu den glatten Y-Ticks */}
              {genSim.axis.ticks.map((tick) => {
                const yPos =
                  220 - clamp(tick / genSim.axis.max, 0, 1) * 220;
                return (
                  <line
                    key={tick}
                    x1={0}
                    x2={600}
                    y1={yPos}
                    y2={yPos}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}

              {/* Vertikale Übergangs-Trennlinien Gen 1->2 und Gen 2->3 */}
              <line
                x1={(genSim.s1 / genSim.totalYears) * 600}
                x2={(genSim.s1 / genSim.totalYears) * 600}
                y1={0}
                y2={220}
                stroke="rgba(224,147,122,0.22)"
                strokeDasharray="4 4"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={((genSim.s1 + 30) / genSim.totalYears) * 600}
                x2={((genSim.s1 + 30) / genSim.totalYears) * 600}
                y1={0}
                y2={220}
                stroke="rgba(224,147,122,0.28)"
                strokeDasharray="4 4"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />

              {/* Sanfter Flächenverlauf (Area Gradient) unter der Hauptkurve */}
              <path
                d={`${genSim.pts
                  .map((p, i) => {
                    const x = (p.year / genSim.totalYears) * 600;
                    const y =
                      220 -
                      clamp(genSim.primaryGetter(p) / genSim.axis.max, 0, 1) * 220;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')} L 600 220 L 0 220 Z`}
                fill={`url(#${primaryGradId})`}
              />

              {/* 1. Gedämpfte Basislinie: Eigene Einzahlungen */}
              <path
                d={genSim.pts
                  .map((p, i) => {
                    const x = (p.year / genSim.totalYears) * 600;
                    const y = 220 - clamp(p.contrib / genSim.axis.max, 0, 1) * 220;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="rgba(239,231,221,0.40)"
                strokeWidth={1.5}
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />

              {/* Optional: 0-%-Cash real entwertet durch 2 % Inflation (Warnlinie #c96a61) */}
              {showZeroCashCompare && (
                <path
                  d={genSim.pts
                    .map((p, i) => {
                      const x = (p.year / genSim.totalYears) * 600;
                      const y =
                        220 - clamp(p.cashReal / genSim.axis.max, 0, 1) * 220;
                      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#c96a61"
                  strokeOpacity={0.95}
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {/* 2. Semantisch gefärbte gestrichelte Vergleichslinie (#7ab093 oder Bronze #d8a47f) */}
              <path
                d={genSim.pts
                  .map((p, i) => {
                    const x = (p.year / genSim.totalYears) * 600;
                    const y =
                      220 -
                      clamp(genSim.secondaryGetter(p) / genSim.axis.max, 0, 1) * 220;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke={genSim.secondaryColor}
                strokeOpacity={0.88}
                strokeWidth={1.8}
                strokeDasharray="6 4"
                vectorEffect="non-scaling-stroke"
              />

              {/* 3. Hauptkurve: Vermögen in Kupfer (Nominal) bzw. Salbei (Kaufkraft real) */}
              <path
                d={genSim.pts
                  .map((p, i) => {
                    const x = (p.year / genSim.totalYears) * 600;
                    const y =
                      220 -
                      clamp(genSim.primaryGetter(p) / genSim.axis.max, 0, 1) * 220;
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke={primaryColor}
                strokeWidth={2.6}
                vectorEffect="non-scaling-stroke"
                style={{
                  filter: showReal
                    ? 'drop-shadow(0 0 6px rgba(122,176,147,0.34))'
                    : 'drop-shadow(0 0 6px rgba(224,147,122,0.36))',
                }}
              />

              {/* Interaktive Hover-/Tap-Zonen */}
              {genSim.pts.map((p) => {
                const slot = 600 / genSim.totalYears;
                const cx = (p.year / genSim.totalYears) * 600;
                return (
                  <rect
                    key={p.year}
                    x={Math.max(0, cx - slot / 2)}
                    y={0}
                    width={slot}
                    height={220}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredYear(p.year)}
                    onTouchStart={() => setHoveredYear(p.year)}
                    onClick={() => setHoveredYear(p.year)}
                  />
                );
              })}
            </svg>

            {/* 3 exakt runde Stufenpunkte mit Halo-Ring & konturierten Labels (HTML-Overlay, null Verzerrung!) */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              {stageMarkers.map((m) => {
                const labelBelow = m.yPct < 20;
                return (
                  <div
                    key={m.key}
                    className="absolute"
                    style={{
                      left: m.align === 'right' ? 'calc(100% - 4px)' : `${m.xPct}%`,
                      top: `${clamp(m.yPct, 3, 97)}%`,
                    }}
                  >
                    <span
                      className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20"
                      style={{ backgroundColor: primaryColor }}
                    />
                    <span
                      className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#0b0a0a]"
                      style={{ backgroundColor: primaryColor }}
                    />
                    <span
                      className={`absolute whitespace-nowrap rounded border border-white/[0.09] bg-[#0b0a0a]/90 px-1.5 py-0.5 text-[10px] font-medium leading-none text-[#efe7dd] tabular-nums shadow-sm ${
                        m.align === 'right'
                          ? 'right-1'
                          : '-translate-x-1/2'
                      } ${labelBelow ? 'top-2.5' : 'bottom-2.5'}`}
                    >
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {hoveredYear !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#f3c1ae]/70"
                style={{ left: `${(hoveredYear / genSim.totalYears) * 100}%` }}
              />
            )}
          </div>
        </div>

        {/* HTML-X-Achse mit echten Kalenderjahren */}
        <div className="flex justify-between pl-11 lg:pl-[72px] text-[10.5px] text-[#efe7dd]/55 lg:text-[#efe7dd]/65 tabular-nums">
          <span>{baseCalendarYear}</span>
          <span>
            {baseCalendarYear + genSim.s1}{' '}
            <span className="hidden sm:inline text-[#efe7dd]/45">(J. {genSim.s1})</span>
          </span>
          <span>
            {baseCalendarYear + genSim.s1 + 30}{' '}
            <span className="hidden sm:inline text-[#efe7dd]/45">
              (J. {genSim.s1 + 30})
            </span>
          </span>
          <span>
            {baseCalendarYear + genSim.totalYears}{' '}
            <span className="hidden sm:inline text-[#efe7dd]/45">
              (J. {genSim.totalYears})
            </span>
          </span>
        </div>

        {/* Schlanke Mobile Readout-Leiste (3 Spalten, ohne ...-Abschnitt bei Mio. €) */}
        <div className="lg:hidden space-y-1.5">
          <div className="wb-print-bg-soft grid grid-cols-[auto_1fr_1fr] gap-2.5 rounded-xl border border-white/[0.09] bg-[#12100f] px-2.5 py-2 tabular-nums">
            <div className="shrink-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/45 leading-none whitespace-nowrap">
                J{activePoint.year} · {activePoint.calendarYear}
              </p>
              <p className="mt-1 text-[12.5px] font-semibold text-[#efe7dd] leading-tight whitespace-nowrap">
                Gen {activePoint.stage}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/45 leading-none whitespace-nowrap">
                Nominal
              </p>
              <p className="mt-1 text-[12.5px] font-semibold text-[#e0937a] leading-tight whitespace-nowrap">
                {formatLegacyHeadlineEuro(activePoint.nominal)}
              </p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/45 leading-none whitespace-nowrap">
                Heute real
              </p>
              <p className="mt-1 text-[12.5px] font-semibold text-[#7ab093] leading-tight whitespace-nowrap">
                {formatLegacyHeadlineEuro(activePoint.real)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-1 text-[11px] text-[#efe7dd]/55 tabular-nums">
            <span>Eigene Einzahlungen: {formatEuro(activePoint.contrib)}</span>
            {showZeroCashCompare && (
              <span className="text-[#c96a61]">
                0&nbsp;% Cash real: {formatEuro(activePoint.cashReal)}
              </span>
            )}
          </div>
        </div>

        {/* Desktop Interaktive Fokuszeile */}
        <div className="hidden lg:flex wb-print-bg-soft min-h-[44px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-white/10 bg-[#0d0c0c] px-3.5 py-2.5 text-[11px] tabular-nums">
          <span className="font-semibold text-[#efe7dd]">
            Jahr {activePoint.year} · {activePoint.calendarYear} (Gen {activePoint.stage})
          </span>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span className="text-[#efe7dd]/65">
              Einzahlungen: <strong>{formatEuro(activePoint.contrib)}</strong>
            </span>
            {showZeroCashCompare && (
              <span className="text-[#c96a61]">
                0 % Cash real: <strong>{formatEuro(activePoint.cashReal)}</strong>
              </span>
            )}
            <span className="text-[#e0937a]">
              Nominal: <strong>{formatLegacyHeadlineEuro(activePoint.nominal)}</strong>
            </span>
            <span className="text-[#7ab093]">
              Kaufkraft heute:{' '}
              <strong>{formatLegacyHeadlineEuro(activePoint.real)}</strong>
            </span>
          </div>
        </div>

        {/* 1-Satz-Warnhinweis bei aktivem 0-%-Cash-Vergleich */}
        {showZeroCashCompare && (
          <CompactWarningBanner
            tone="caution"
            summary={`0-%-Cash: \u2212${formatPercent(cashRealLossPct, 1, 1)} realer Kaufkraftverlust`}
          >
            Reine 0-%-Geldhaltung entwertet{' '}
            <strong>{formatEuro(genSim.contribTotal)}</strong> eigene Einzahlungen bei 2 % Inflation über {genSim.totalYears} Jahre auf nur noch{' '}
            <strong>ca.&nbsp;{formatEuro(endCashReal)}</strong> heutige Kaufkraft (realer Kaufkraftverlust:{' '}
            <strong>
              {'\u2212'}
              {formatEuro(cashRealLossEuro)}
            </strong>{' '}
            bzw. {'\u2212'}
            {formatPercent(cashRealLossPct, 1, 1)}).
          </CompactWarningBanner>
        )}
      </div>

      {/* Mini-Rechner Junior-Depot / Start-Geschenk (Praxis-Upgrade mit Welt-ETF 7,0 % & NV-Hinweis) */}
      <div className="rounded-2xl border border-[#e0937a]/25 bg-[#12100f] overflow-hidden">
        <button
          type="button"
          aria-expanded={isJuniorOpen}
          onClick={() => setIsJuniorOpen((prev) => !prev)}
          className="wb-no-print flex min-h-[56px] lg:min-h-[48px] w-full items-center justify-between gap-3 px-3.5 lg:px-4 py-3 text-left hover:bg-white/[0.02] transition cursor-pointer"
        >
          {/* Mobile 2-Zeilen-App-Header */}
          <span className="flex lg:hidden items-center gap-3 min-w-0 flex-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/20 bg-[#e0937a]/10 text-[#e0937a]">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold leading-tight text-[#efe7dd]">
                Junior-Depot
              </span>
              <span className="mt-0.5 block text-[11.5px] leading-snug text-[#efe7dd]/60 tabular-nums">
                Start-Geschenk · {formatEuro(juniorMonthly)}/Mt. ·{' '}
                {juniorReturnMode === 'world7'
                  ? 'ETF 7,0\u00a0%'
                  : `Fundament ${formatPercent(fundamentReturnPct, 2, 2)}`}
              </span>
            </span>
          </span>

          {/* Desktop-Header */}
          <span className="hidden lg:flex flex-wrap items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <span className="text-sm font-semibold text-[#efe7dd]">
              Junior-Depot / Start-Geschenk ab Geburt
            </span>
            <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-bold text-[#e0937a] tabular-nums">
              {formatEuro(juniorMonthly)} / Mt. ·{' '}
              {juniorReturnMode === 'world7'
                ? 'ETF (7,0 %)'
                : `Fundament (${formatPercent(fundamentReturnPct, 2, 2)})`}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
              isJuniorOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {isJuniorOpen && (
          <div className="border-t border-white/[0.08] px-3.5 lg:px-4 py-3.5 lg:py-4 space-y-3.5">
            {/* Mobile Steuerung: Rendite-Basis grid-cols-2 + Sparrate 1 Gruppe */}
            <div className="wb-no-print lg:hidden space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11.5px]">
                  <span className="font-medium text-[#efe7dd]/70">Rendite-Basis</span>
                  <InfoTooltip
                    title="Junior-Depot Rendite-Basis"
                    text="Ein Kinder-Depot ab Geburt hat mindestens 18 Jahre Horizont und braucht keinen Erwachsenen-Notgroschen – daher ist ein 100-%-Aktien-ETF (langfristiger Richtwert ca. 7,0 % p. a. nominal) der praxisübliche Standard."
                  />
                </div>
                <div
                  role="group"
                  aria-label="Rendite-Basis für das Junior-Depot"
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0b0b0b] p-1"
                >
                  <button
                    type="button"
                    onClick={() => onChangeJuniorReturnMode('world7')}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg px-2 py-1.5 leading-tight transition cursor-pointer ${
                      juniorReturnMode === 'world7'
                        ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="text-[13px] font-semibold">ETF</span>
                    <span
                      className={`mt-0.5 text-[11px] tabular-nums ${
                        juniorReturnMode === 'world7' ? 'text-[#e0937a]' : 'text-[#efe7dd]/55'
                      }`}
                    >
                      7,0&nbsp;% p.&nbsp;a.
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeJuniorReturnMode('fundament')}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg px-2 py-1.5 leading-tight transition cursor-pointer ${
                      juniorReturnMode === 'fundament'
                        ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="text-[13px] font-semibold">Fundament</span>
                    <span
                      className={`mt-0.5 text-[11px] tabular-nums ${
                        juniorReturnMode === 'fundament' ? 'text-[#e0937a]' : 'text-[#efe7dd]/55'
                      }`}
                    >
                      {formatPercent(fundamentReturnPct, 2, 2)} live
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="junior-monthly-mobile"
                    className="text-[12px] font-medium text-[#efe7dd]/75"
                  >
                    Monatl. Sparrate
                  </label>
                  <div className="relative w-[116px] shrink-0">
                    <input
                      id="junior-monthly-mobile"
                      type="text"
                      inputMode="numeric"
                      aria-label="Individuelle monatliche Junior-Depot Sparrate in Euro"
                      value={formatIntDE(juniorMonthly)}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '');
                        const next = digits === '' ? 0 : Math.min(10_000, Number(digits));
                        if (Number.isFinite(next)) onChangeJuniorMonthly(next);
                      }}
                      className="wb-unit-input min-h-[42px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-2.5 pr-11 text-right text-[13px] font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[10px] font-semibold text-[#efe7dd]/55"
                    >
                      €/Mt.
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {JUNIOR_QUICK_RATES.map((rate) => {
                    const isActive = Math.round(juniorMonthly) === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => onChangeJuniorMonthly(rate)}
                        className={`min-h-[38px] rounded-xl border px-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                          isActive
                            ? 'border-[#e0937a]/65 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                        }`}
                      >
                        {rate}&nbsp;€
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Desktop Steuerung (unverändert) */}
            <div className="wb-no-print hidden lg:flex lg:items-center lg:justify-between gap-3">
              {/* 2-Pill-Renditewahl: Welt-ETF (7,0 % p. a.) | Fundament */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Rendite-Basis für das Junior-Depot"
                  className="inline-flex flex-wrap rounded-xl border border-white/10 bg-[#0b0b0b] p-1 gap-1"
                >
                  <button
                    type="button"
                    onClick={() => onChangeJuniorReturnMode('world7')}
                    className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums transition cursor-pointer ${
                      juniorReturnMode === 'world7'
                        ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    ETF (7,0 % p. a.)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeJuniorReturnMode('fundament')}
                    className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums transition cursor-pointer ${
                      juniorReturnMode === 'fundament'
                        ? 'border border-[#e0937a]/50 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                    }`}
                  >
                    Fundament ({formatPercent(fundamentReturnPct, 2, 2)})
                  </button>
                </div>
                <InfoTooltip
                  title="Junior-Depot Rendite-Basis"
                  text="Ein Kinder-Depot ab Geburt hat mindestens 18 Jahre Horizont und braucht keinen Erwachsenen-Notgroschen – daher ist ein 100-%-Aktien-ETF (langfristiger Richtwert ca. 7,0 % p. a. nominal) der praxisübliche Standard."
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {JUNIOR_QUICK_RATES.map((rate) => {
                  const isActive = Math.round(juniorMonthly) === rate;
                  return (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => onChangeJuniorMonthly(rate)}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold tabular-nums transition cursor-pointer ${
                        isActive
                          ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                      }`}
                    >
                      {rate} €/Mt.
                    </button>
                  );
                })}

                <div className="relative w-28">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Individuelle monatliche Junior-Depot Sparrate in Euro"
                    value={formatIntDE(juniorMonthly)}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      const next = digits === '' ? 0 : Math.min(10_000, Number(digits));
                      if (Number.isFinite(next)) onChangeJuniorMonthly(next);
                    }}
                    className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-2.5 pr-11 text-xs font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[10px] font-semibold text-[#efe7dd]/55"
                  >
                    €/Mt.
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile divide-y Timeline-Block */}
            <div className="lg:hidden rounded-xl border border-white/[0.09] bg-[#151413] divide-y divide-white/[0.07] tabular-nums">
              {juniorSim.map((m, idx) => {
                const dotCls =
                  idx === 0
                    ? 'bg-[#e0937a]/45'
                    : idx === 1
                      ? 'bg-[#e0937a]/75'
                      : 'bg-[#e0937a] shadow-[0_0_8px_rgba(224,147,122,0.5)]';
                return (
                  <div
                    key={m.age}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${dotCls}`}
                      />
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[#efe7dd] leading-tight">
                          Alter {m.age}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#efe7dd]/55 leading-snug">
                          {m.mobileTag}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-[15px] font-bold leading-tight ${
                          idx === 2 ? 'text-[#e0937a]' : 'text-[#efe7dd]'
                        }`}
                      >
                        {formatLegacyHeadlineEuro(showReal ? m.real : m.nominal)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-[#efe7dd]/55 leading-snug">
                        {showReal
                          ? `${formatApproxEuro(m.nominal)} nom.`
                          : `${formatApproxEuro(m.real)} real`}{' '}
                        · {formatEuro(m.contrib)} Einz.
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop 3-Karten-Raster (unverändert) */}
            <div className="hidden lg:grid grid-cols-3 gap-2.5 tabular-nums">
              {juniorSim.map((m) => (
                <div
                  key={m.age}
                  className="rounded-xl border border-white/10 bg-[#0b0b0b] p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#e0937a]">
                      Alter {m.age}
                    </span>
                    <span className="text-[10px] text-[#efe7dd]/50">{m.tag}</span>
                  </div>
                  <p className="font-serif-elegant text-xl font-bold text-[#efe7dd]">
                    {formatLegacyHeadlineEuro(showReal ? m.real : m.nominal)}
                  </p>
                  <p className="text-[10.5px] text-[#efe7dd]/65">
                    {showReal
                      ? `${formatApproxEuro(m.nominal)} nominal`
                      : `${formatApproxEuro(m.real)} Kaufkraft heute`}
                  </p>
                  <p className="text-[10px] text-[#efe7dd]/45">
                    Einzahlung: {formatEuro(m.contrib)}
                  </p>
                </div>
              ))}
            </div>

            {/* NV-Bescheinigung & GKV-Familienversicherung: Mobil klappbar, Desktop immer offen */}
            <div className="lg:hidden">
              <button
                type="button"
                aria-expanded={isNvOpenMobile}
                onClick={() => setIsNvOpenMobile((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/20 bg-[#0d0c0b] px-3.5 py-2.5 text-left text-[12px] font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/35 transition cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Info className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>NV-Bescheinigung &amp; Familienversicherung (§ 10 SGB V)</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                    isNvOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isNvOpenMobile && (
                <div className="mt-1.5 rounded-xl border border-[#e0937a]/15 bg-[#0d0c0b]/80 px-3.5 py-3 text-[11.5px] leading-relaxed text-[#efe7dd]/75">
                  Kinder ohne eigenes Einkommen können über eine{' '}
                  <strong className="text-[#efe7dd]">Nichtveranlagungs-(NV-)Bescheinigung</strong> beim Finanzamt Kapitalerträge bis über den Grundfreibetrag hinaus legal steuerfrei realisieren.{' '}
                  <strong className="text-[#d8a47f]">Wichtig:</strong> Prüfe vorab bei deiner Krankenkasse die jährliche Einkommensgrenze der kostenlosen{' '}
                  <strong className="text-[#efe7dd]">GKV-Familienversicherung</strong> (§ 10 SGB V), damit hohe Gewinnrealisierungen keine eigenen KV-Beiträge auslösen.
                </div>
              )}
            </div>

            <div className="hidden lg:flex items-start gap-2.5 rounded-xl border border-[#e0937a]/20 bg-[#0d0c0b] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#efe7dd]/75">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>
                <strong>NV-Bescheinigung &amp; Krankenkasse:</strong> Kinder ohne eigenes Einkommen können über eine{' '}
                <strong className="text-[#efe7dd]">Nichtveranlagungs-(NV-)Bescheinigung</strong> beim Finanzamt Kapitalerträge bis über den Grundfreibetrag hinaus legal steuerfrei realisieren.{' '}
                <strong className="text-[#d8a47f]">Wichtig:</strong> Prüfe vorab bei deiner Krankenkasse die jährliche Einkommensgrenze der kostenlosen{' '}
                <strong className="text-[#efe7dd]">GKV-Familienversicherung</strong> (§ 10 SGB V), damit hohe Gewinnrealisierungen keine eigenen KV-Beiträge auslösen.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerationsLeverCard;
