import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  ArrowRight,
  Wallet,
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  Settings,
  Plus,
  Minus,
  PieChart,
  LineChart,
} from 'lucide-react';

export interface BruttoNettoRechnerModalProps {
  /** Steuert die Sichtbarkeit des Modals */
  isOpen?: boolean;
  /** Callback zum Schließen des Modals */
  onClose?: () => void;
  /** Callback zum Wechseln ins 1:1 Mentoring-Audit */
  onOpenAudit?: () => void;
  /** Callback zum Scrollen zum kostenlosen Budgetplaner */
  onNavigateToBudget?: () => void;
  /** Brücke: Übergibt das berechnete Monats-Netto direkt in den Budget-Rechner */
  onTransferToBudgetRechner?: (monthlyNetAmount: number) => void;
  /** Brücke: Übergibt eine Sparrate (z. B. 10 % / 20 % des Nettos) in den Zinseszins-Rechner */
  onTransferToCompound?: (monthlySavingsAmount: number) => void;
}

type PayInterval = 'monthly' | 'yearly';
type TaxClass = 1 | 2 | 3 | 4 | 5 | 6;
type SavingsPresetPct = 10 | 20;

interface BundeslandOption {
  id: string;
  name: string;
  shortName: string;
  churchTaxRate: 0.08 | 0.09;
  isSachsen: boolean;
}

const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';

const GROSS_LIMITS = {
  monthly: { min: 1000, max: 15000, step: 50, defaultValue: 4000 },
  yearly: { min: 12000, max: 180000, step: 500, defaultValue: 48000 },
} as const;

const TAX_CLASSES: ReadonlyArray<{
  value: TaxClass;
  roman: string;
  hint: string;
}> = [
  { value: 1, roman: 'I', hint: 'Ledig / Standard' },
  { value: 2, roman: 'II', hint: 'Alleinerziehend (mit Entlastungsbetrag)' },
  { value: 3, roman: 'III', hint: 'Verheiratet (höheres Einkommen)' },
  { value: 4, roman: 'IV', hint: 'Verheiratet (ähnliches Einkommen)' },
  { value: 5, roman: 'V', hint: 'Verheiratet (geringeres Einkommen)' },
  { value: 6, roman: 'VI', hint: 'Zweit- oder Nebenjob' },
];

const BUNDESLAENDER: readonly BundeslandOption[] = [
  { id: 'BW', name: 'Baden-Württemberg', shortName: 'BW', churchTaxRate: 0.08, isSachsen: false },
  { id: 'BY', name: 'Bayern', shortName: 'BY', churchTaxRate: 0.08, isSachsen: false },
  { id: 'BE', name: 'Berlin', shortName: 'BE', churchTaxRate: 0.09, isSachsen: false },
  { id: 'BB', name: 'Brandenburg', shortName: 'BB', churchTaxRate: 0.09, isSachsen: false },
  { id: 'HB', name: 'Bremen', shortName: 'HB', churchTaxRate: 0.09, isSachsen: false },
  { id: 'HH', name: 'Hamburg', shortName: 'HH', churchTaxRate: 0.09, isSachsen: false },
  { id: 'HE', name: 'Hessen', shortName: 'HE', churchTaxRate: 0.09, isSachsen: false },
  { id: 'MV', name: 'Mecklenburg-Vorpommern', shortName: 'MV', churchTaxRate: 0.09, isSachsen: false },
  { id: 'NI', name: 'Niedersachsen', shortName: 'NI', churchTaxRate: 0.09, isSachsen: false },
  { id: 'NW', name: 'Nordrhein-Westfalen', shortName: 'NRW', churchTaxRate: 0.09, isSachsen: false },
  { id: 'RP', name: 'Rheinland-Pfalz', shortName: 'RP', churchTaxRate: 0.09, isSachsen: false },
  { id: 'SL', name: 'Saarland', shortName: 'SL', churchTaxRate: 0.09, isSachsen: false },
  { id: 'SN', name: 'Sachsen', shortName: 'SN', churchTaxRate: 0.09, isSachsen: true },
  { id: 'ST', name: 'Sachsen-Anhalt', shortName: 'ST', churchTaxRate: 0.09, isSachsen: false },
  { id: 'SH', name: 'Schleswig-Holstein', shortName: 'SH', churchTaxRate: 0.09, isSachsen: false },
  { id: 'TH', name: 'Thüringen', shortName: 'TH', churchTaxRate: 0.09, isSachsen: false },
];

const DEFAULT_BUNDESLAND = 'NW';
const DEFAULT_KV_ZUSATZ = 2.5;

// Tarif- & Beitragsbemessungsgrenzen (Deutschland, Stand 2025/2026)
const BBG_RV_ANNUAL = 96600; // 8.050 € / Monat bundeseinheitlich
const BBG_KV_ANNUAL = 66150; // 5.512,50 € / Monat

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Berechnet die exakte horizontale Mitte des 22px-Slider-Thumbs für Skalen-Labels */
const sliderThumbCenterLeft = (
  value: number,
  min: number,
  max: number
): string => {
  const ratio = (value - min) / (max - min);
  const pct = ratio * 100;
  const thumbOffsetPx = (0.5 - ratio) * 22;
  return `calc(${pct.toFixed(4)}% + ${thumbOffsetPx.toFixed(2)}px)`;
};

const formatGermanInt = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(value)
  );

const formatGermanDecimal = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatPercent = (value: number, maxDecimals = 1): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value)} %`;

/** Tarifliche Einkommensteuer nach § 32a EStG (Tarifstand 2025/2026) */
const calcTarifESt = (rawZvE: number): number => {
  const zvE = Math.floor(Math.max(0, rawZvE));
  if (zvE <= 12096) return 0;
  if (zvE <= 17443) {
    const y = (zvE - 12096) / 10000;
    return Math.floor((932.3 * y + 1400) * y);
  }
  if (zvE <= 68480) {
    const z = (zvE - 17443) / 10000;
    return Math.floor((176.64 * z + 2397) * z + 1015.13);
  }
  if (zvE <= 277825) {
    return Math.floor(0.42 * zvE - 10911.92);
  }
  return Math.floor(0.45 * zvE - 19246.67);
};

/** Lohnsteuer nach Steuerklasse I–VI (BMF-Modellrechnung) */
const calcLohnsteuerByClass = (zvE: number, taxClass: TaxClass): number => {
  const x = Math.max(0, zvE);
  if (x <= 0) return 0;

  if (taxClass === 3) {
    return 2 * calcTarifESt(x / 2);
  }
  if (taxClass === 5 || taxClass === 6) {
    const st1 = calcTarifESt(1.25 * x);
    const st2 = calcTarifESt(0.75 * x);
    const diff = (st1 - st2) * 2;
    const minTax = 0.14 * x;
    const maxTax = 0.45 * x;
    return Math.floor(clamp(diff, minTax, maxTax));
  }
  return calcTarifESt(x);
};

/** Komplette Brutto-Netto-Modellrechnung (Deutschland, Arbeitnehmer) */
const calculateBruttoNetto = (params: {
  grossAnnual: number;
  taxClass: TaxClass;
  children: number;
  churchTax: boolean;
  bundesland: BundeslandOption;
  kvZusatzPercent: number;
  childlessSurcharge: boolean;
}) => {
  const {
    grossAnnual,
    taxClass,
    children,
    churchTax,
    bundesland,
    kvZusatzPercent,
    childlessSurcharge,
  } = params;

  // 1. Sozialabgaben (Arbeitnehmeranteil)
  const rvBase = Math.min(grossAnnual, BBG_RV_ANNUAL);
  const kvBase = Math.min(grossAnnual, BBG_KV_ANNUAL);

  const rvAnnual = rvBase * 0.093; // 9,3 %
  const avAnnual = rvBase * 0.013; // 1,3 %
  const kvRateEmployee = 0.073 + kvZusatzPercent / 200; // 7,3 % + halber Zusatzbeitrag
  const kvAnnual = kvBase * kvRateEmployee;

  // Pflegeversicherung (2025/2026 PUEG: 1,8 % AN / 2,3 % Sachsen + 0,6 % Kinderlosenzuschlag ab 23 J. / -0,25 % je Kind ab 2. Kind)
  let pvRateEmployee = bundesland.isSachsen ? 0.023 : 0.018;
  if (children === 0 && childlessSurcharge) {
    pvRateEmployee += 0.006;
  } else if (children >= 2) {
    const discountSteps = Math.min(4, children - 1);
    pvRateEmployee = Math.max(0.008, pvRateEmployee - discountSteps * 0.0025);
  }
  const pvAnnual = kvBase * pvRateEmployee;

  const totalSocialAnnual = rvAnnual + avAnnual + kvAnnual + pvAnnual;

  // 2. Zu versteuerndes Einkommen (zvE) für Lohnsteuer
  const werbungskosten = taxClass === 6 ? 0 : 1230;
  const sonderausgaben = taxClass === 6 ? 0 : 36;
  const entlastungStKl2 =
    taxClass === 2 ? 4260 + Math.max(0, children - 1) * 240 : 0;

  // Vorsorgepauschale (anrechenbare RV + Basis-KV/PV)
  const kvBasisAbzug = kvBase * (0.073 * 0.96 + kvZusatzPercent / 200);
  const vorsorgePauschale = Math.max(
    1900,
    rvAnnual + kvBasisAbzug + pvAnnual
  );

  const zvE = Math.max(
    0,
    grossAnnual -
      werbungskosten -
      sonderausgaben -
      entlastungStKl2 -
      vorsorgePauschale
  );

  const lohnsteuerAnnual = calcLohnsteuerByClass(zvE, taxClass);

  // Kinderfreibetrag-Berücksichtigung für Soli & Kirchensteuer
  const kinderFreibetragPerChild =
    taxClass === 2 || taxClass === 3 ? 9600 : 4800;
  const zvEForSoliKist = Math.max(0, zvE - children * kinderFreibetragPerChild);
  const soliKistLStBasis = calcLohnsteuerByClass(zvEForSoliKist, taxClass);

  // Solidaritätszuschlag (Freigrenze 19.950 € / 39.900 € in StKl III)
  const soliThreshold = taxClass === 3 ? 39900 : 19950;
  let soliAnnual = 0;
  if (soliKistLStBasis > soliThreshold) {
    soliAnnual = Math.min(
      soliKistLStBasis * 0.055,
      (soliKistLStBasis - soliThreshold) * 0.119
    );
  }

  // Kirchensteuer (8 % BY/BW, sonst 9 %)
  const kirchensteuerAnnual = churchTax
    ? soliKistLStBasis * bundesland.churchTaxRate
    : 0;

  const totalTaxesAnnual =
    lohnsteuerAnnual + soliAnnual + kirchensteuerAnnual;
  const netAnnual = Math.max(
    0,
    grossAnnual - totalTaxesAnnual - totalSocialAnnual
  );

  const monthlyGross = grossAnnual / 12;
  const monthlyNet = netAnnual / 12;
  const monthlyTaxes = totalTaxesAnnual / 12;
  const monthlySocial = totalSocialAnnual / 12;

  const netSharePct = grossAnnual > 0 ? (netAnnual / grossAnnual) * 100 : 0;
  const taxSharePct =
    grossAnnual > 0 ? (totalTaxesAnnual / grossAnnual) * 100 : 0;
  const socialSharePct = Math.max(0, 100 - netSharePct - taxSharePct);

  return {
    grossAnnual,
    netAnnual,
    monthlyGross,
    monthlyNet,
    monthlyTaxes,
    monthlySocial,
    netSharePct,
    taxSharePct,
    socialSharePct,
    monthlyLohnsteuer: lohnsteuerAnnual / 12,
    monthlySoli: soliAnnual / 12,
    monthlyKirchensteuer: kirchensteuerAnnual / 12,
    monthlyRv: rvAnnual / 12,
    monthlyAv: avAnnual / 12,
    monthlyKv: kvAnnual / 12,
    monthlyPv: pvAnnual / 12,
    pvRatePercent: pvRateEmployee * 100,
  };
};

export const BruttoNettoRechnerModal: React.FC<
  BruttoNettoRechnerModalProps
> = ({
  isOpen = false,
  onClose,
  onOpenAudit,
  onNavigateToBudget,
  onTransferToBudgetRechner,
  onTransferToCompound,
}) => {
  const [interval, setInterval] = useState<PayInterval>('monthly');
  const [grossAmount, setGrossAmount] = useState<number>(
    GROSS_LIMITS.monthly.defaultValue
  );
  const [grossInput, setGrossInput] = useState<string>(
    formatGermanInt(GROSS_LIMITS.monthly.defaultValue)
  );
  const [taxClass, setTaxClass] = useState<TaxClass>(1);
  const [children, setChildren] = useState<number>(0);
  const [churchTax, setChurchTax] = useState<boolean>(false);

  // Optional aufklappbarer Bereich „Weitere Angaben“
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [bundeslandId, setBundeslandId] = useState<string>(DEFAULT_BUNDESLAND);
  const [kvZusatz, setKvZusatz] = useState<number>(DEFAULT_KV_ZUSATZ);
  const [childlessSurcharge, setChildlessSurcharge] = useState<boolean>(true);

  // Schnellwahl für Zinseszins-Übergabe (10 % oder 20 % des Nettos)
  const [transferSavingsPct, setTransferSavingsPct] =
    useState<SavingsPresetPct>(20);

  const [copied, setCopied] = useState<boolean>(false);
  const [headerLogoError, setHeaderLogoError] = useState<boolean>(false);

  const copyTimerRef = useRef<number | null>(null);
  const mouseDownOnBackdropRef = useRef<boolean>(false);

  const activeLimits = GROSS_LIMITS[interval];

  const bundesland = useMemo(
    () =>
      BUNDESLAENDER.find((b) => b.id === bundeslandId) ??
      BUNDESLAENDER.find((b) => b.id === DEFAULT_BUNDESLAND)!,
    [bundeslandId]
  );

  const activeTaxClassMeta = useMemo(
    () => TAX_CLASSES.find((t) => t.value === taxClass) ?? TAX_CLASSES[0],
    [taxClass]
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // ESC-Taste schließt das Modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const grossAnnual = interval === 'monthly' ? grossAmount * 12 : grossAmount;

  const calc = useMemo(
    () =>
      calculateBruttoNetto({
        grossAnnual,
        taxClass,
        children,
        churchTax,
        bundesland,
        kvZusatzPercent: kvZusatz,
        childlessSurcharge,
      }),
    [
      grossAnnual,
      taxClass,
      children,
      churchTax,
      bundesland,
      kvZusatz,
      childlessSurcharge,
    ]
  );

  const grossFillPercent =
    ((grossAmount - activeLimits.min) / (activeLimits.max - activeLimits.min)) *
    100;
  const kvZusatzFillPercent = (kvZusatz / 4.5) * 100;

  const isDefaultState =
    interval === 'monthly' &&
    grossAmount === GROSS_LIMITS.monthly.defaultValue &&
    taxClass === 1 &&
    children === 0 &&
    !churchTax &&
    bundeslandId === DEFAULT_BUNDESLAND &&
    kvZusatz === DEFAULT_KV_ZUSATZ &&
    childlessSurcharge;

  if (!isOpen) {
    return null;
  }

  const handleBackdropMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    mouseDownOnBackdropRef.current = event.target === event.currentTarget;
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (
      mouseDownOnBackdropRef.current &&
      event.target === event.currentTarget
    ) {
      onClose?.();
    }
    mouseDownOnBackdropRef.current = false;
  };

  const handleReset = () => {
    setInterval('monthly');
    setGrossAmount(GROSS_LIMITS.monthly.defaultValue);
    setGrossInput(formatGermanInt(GROSS_LIMITS.monthly.defaultValue));
    setTaxClass(1);
    setChildren(0);
    setChurchTax(false);
    setBundeslandId(DEFAULT_BUNDESLAND);
    setKvZusatz(DEFAULT_KV_ZUSATZ);
    setChildlessSurcharge(true);
    setShowAdvanced(false);
    setTransferSavingsPct(20);
  };

  const handleIntervalSwitch = (nextInterval: PayInterval) => {
    if (nextInterval === interval) return;
    setInterval(nextInterval);
    const nextLimits = GROSS_LIMITS[nextInterval];
    const converted =
      nextInterval === 'yearly'
        ? Math.round(clamp(grossAmount * 12, nextLimits.min, nextLimits.max))
        : Math.round(clamp(grossAmount / 12, nextLimits.min, nextLimits.max));
    setGrossAmount(converted);
    setGrossInput(formatGermanInt(converted));
  };

  const updateGrossAmount = (val: number) => {
    const clamped = Math.round(clamp(val, activeLimits.min, activeLimits.max));
    setGrossAmount(clamped);
    setGrossInput(formatGermanInt(clamped));
  };

  const handleGrossText = (raw: string) => {
    setGrossInput(raw);
    const cleaned = raw.replace(/\./g, '').replace(/\s/g, '').replace(',', '.');
    const parsed = Number(cleaned);
    if (cleaned !== '' && !Number.isNaN(parsed)) {
      setGrossAmount(
        Math.round(clamp(parsed, activeLimits.min, activeLimits.max))
      );
    }
  };

  const monthlyGrossRounded = Math.round(calc.monthlyGross);
  const monthlyNetRounded = Math.round(calc.monthlyNet);
  const monthlyDeductionsRounded = Math.max(
    0,
    monthlyGrossRounded - monthlyNetRounded
  );
  const monthlyTaxesRounded = Math.min(
    monthlyDeductionsRounded,
    Math.round(calc.monthlyTaxes)
  );
  const monthlySocialRounded = Math.max(
    0,
    monthlyDeductionsRounded - monthlyTaxesRounded
  );
  const savingsRate10 = Math.max(25, Math.round(monthlyNetRounded * 0.1));
  const savingsRate20 = Math.max(25, Math.round(monthlyNetRounded * 0.2));
  const selectedSavingsRate =
    transferSavingsPct === 10 ? savingsRate10 : savingsRate20;

  const handleCopyResult = async () => {
    const shareText = [
      `Yagibasan Brutto-Netto-Rechner`,
      `Brutto: ${formatEuro(calc.monthlyGross)} / Monat (${formatEuro(
        calc.grossAnnual
      )} / Jahr) · Steuerklasse ${activeTaxClassMeta.roman} · ${children} ${
        children === 1 ? 'Kind' : 'Kinder'
      } · ${bundesland.name}`,
      `Netto: ${formatEuro(calc.monthlyNet)} / Monat (${formatEuro(
        calc.netAnnual
      )} / Jahr) · ${formatPercent(calc.netSharePct)} Netto-Anteil`,
      `Steuern: ${formatEuro(calc.monthlyTaxes)} / Monat · Sozialabgaben: ${formatEuro(
        calc.monthlySocial
      )} / Monat`,
      `Werte für Generationen · yagibasan-capital.de`,
    ].join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center overflow-y-auto bg-[#0a0a0a]/92 p-0 sm:p-6 backdrop-blur-md font-['Montserrat',sans-serif] text-[#efe7dd]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brutto-netto-title"
    >
      <style>{`
        .font-serif-elegant {
          font-family: 'Playfair Display', Georgia, serif;
        }

        .yagibasan-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
        }

        .yagibasan-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
        }

        .yagibasan-slider::-webkit-slider-thumb:hover {
          transform: scale(1.08);
          background: #efe7dd;
        }

        .yagibasan-slider::-moz-range-thumb {
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease, background 0.15s ease;
        }
      `}</style>

      {/* Mobile: Fullscreen/Scroll-Sheet; Desktop: Zentriertes Dark-Luxury-Modal (max-w-2xl) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative min-h-screen sm:min-h-0 sm:my-auto w-full max-w-2xl overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border sm:border-white/10 bg-[#111111] shadow-[0_25px_80px_rgba(0,0,0,0.85)]"
      >
        {/* Top-Akzentlinie */}
        <div className="h-1 w-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#c07a63]" />

        {/* 1. Header */}
        <div className="relative border-b border-white/10 bg-[#1a1a1a]/65 px-4 py-4 sm:px-8 sm:py-6">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Brutto-Netto-Rechner schließen"
              className="absolute right-3.5 top-3.5 sm:right-6 sm:top-6 flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/10 bg-[#0a0a0a]/80 text-neutral-400 transition hover:border-[#e0937a]/50 hover:text-[#efe7dd] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 px-12 sm:justify-start sm:gap-3 sm:pl-0 sm:pr-11">
            <div className="flex w-full items-center justify-center sm:w-auto sm:justify-start">
              {!headerLogoError ? (
                <img
                  src={LOGO_SRC}
                  alt="Yagibasan Capital Logo"
                  onError={() => setHeaderLogoError(true)}
                  className="h-9 sm:h-10 w-auto object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.22)]"
                />
              ) : (
                <span className="font-serif-elegant text-base sm:text-lg font-semibold tracking-wider text-[#efe7dd]">
                  YAGIBASAN <span className="text-[#e0937a]">CAPITAL</span>
                </span>
              )}
            </div>
            <span className="hidden sm:inline-block h-4 w-px bg-white/15" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold tracking-[0.14em] text-[#e0937a] whitespace-nowrap">
              <Wallet className="h-3 w-3 shrink-0" />
              <span>Brutto-Netto-Rechner</span>
            </span>
            <span className="text-[11px] font-medium text-[#e0937a]/80 tabular-nums whitespace-nowrap">
              Schritt 1 / 6
            </span>
          </div>

          <div className="mt-2 sm:mt-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 sm:gap-3">
            <div className="min-w-0 flex-1 sm:pr-2">
              <h2
                id="brutto-netto-title"
                className="font-serif-elegant text-2xl sm:text-3xl font-semibold tracking-tight text-[#efe7dd]"
              >
                Dein Netto aus dem Brutto
              </h2>
              <p className="mt-1.5 sm:mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-neutral-400">
                Sieh sofort, was von deinem Gehalt wirklich ankommt – und leite
                es direkt in dein Budget weiter.
              </p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              disabled={isDefaultState}
              aria-label="Brutto-Netto-Rechner zurücksetzen"
              className={`inline-flex min-h-[44px] sm:min-h-[34px] w-fit shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                isDefaultState
                  ? 'border-white/5 bg-[#0a0a0a]/40 text-neutral-600 cursor-default'
                  : 'border-white/15 bg-[#0a0a0a]/80 text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd] cursor-pointer'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#e0937a]" />
              <span>Zurücksetzen</span>
            </button>
          </div>
        </div>

        <div className="space-y-6 p-4 pb-8 sm:p-8">
          {/* 2. Kompakte Eingaben */}
          <div className="space-y-5 rounded-xl border border-white/10 bg-[#1a1a1a]/55 p-4 sm:p-5">
            {/* Bruttogehalt + Intervall-Toggle */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                <label
                  htmlFor="bn-gross-input"
                  className="text-xs sm:text-sm font-medium text-neutral-200"
                >
                  Bruttogehalt
                </label>

                <div
                  role="group"
                  aria-label="Gehaltsintervall wählen"
                  className="inline-flex items-center rounded-full border border-white/10 bg-[#0a0a0a] p-1"
                >
                  <button
                    type="button"
                    onClick={() => handleIntervalSwitch('monthly')}
                    aria-pressed={interval === 'monthly'}
                    className={`min-h-[44px] sm:min-h-[30px] rounded-full px-3.5 py-1.5 sm:py-1 text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                      interval === 'monthly'
                        ? 'bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#0a0a0a] shadow-[0_2px_10px_rgba(224,147,122,0.3)]'
                        : 'text-neutral-400 hover:text-[#efe7dd]'
                    }`}
                  >
                    Pro Monat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleIntervalSwitch('yearly')}
                    aria-pressed={interval === 'yearly'}
                    className={`min-h-[44px] sm:min-h-[30px] rounded-full px-3.5 py-1.5 sm:py-1 text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                      interval === 'yearly'
                        ? 'bg-gradient-to-r from-[#c07a63] to-[#e0937a] text-[#0a0a0a] shadow-[0_2px_10px_rgba(224,147,122,0.3)]'
                        : 'text-neutral-400 hover:text-[#efe7dd]'
                    }`}
                  >
                    Pro Jahr
                  </button>
                </div>
              </div>

              <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#0a0a0a] px-3.5 py-2 focus-within:border-[#e0937a] min-h-[44px]">
                <span className="text-xs text-neutral-400 whitespace-nowrap">
                  {interval === 'monthly'
                    ? 'Monatsbrutto'
                    : 'Jahresbrutto'}
                </span>
                <div className="flex items-center">
                  <input
                    id="bn-gross-input"
                    type="text"
                    inputMode="numeric"
                    value={grossInput}
                    onChange={(e) => handleGrossText(e.target.value)}
                    onBlur={() => updateGrossAmount(grossAmount)}
                    aria-label={
                      interval === 'monthly'
                        ? 'Bruttogehalt pro Monat in Euro'
                        : 'Bruttogehalt pro Jahr in Euro'
                    }
                    className="w-28 bg-transparent text-right text-lg sm:text-xl font-bold text-[#e0937a] tabular-nums outline-none"
                  />
                  <span className="ml-1.5 text-xs sm:text-sm font-semibold text-neutral-400 whitespace-nowrap">
                    {interval === 'monthly' ? '€ / Monat' : '€ / Jahr'}
                  </span>
                </div>
              </div>

              <input
                id="bn-gross-slider"
                type="range"
                min={activeLimits.min}
                max={activeLimits.max}
                step={activeLimits.step}
                value={grossAmount}
                onChange={(e) => updateGrossAmount(Number(e.target.value))}
                aria-label="Bruttogehalt Schieberegler"
                aria-valuetext={`${formatEuro(grossAmount)} ${
                  interval === 'monthly' ? 'pro Monat' : 'pro Jahr'
                }`}
                className="yagibasan-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${grossFillPercent}%, #0a0a0a ${grossFillPercent}%, #0a0a0a 100%)`,
                }}
              />

              <div className="relative mt-1.5 h-4 text-[11px] text-neutral-500 tabular-nums">
                {interval === 'monthly' ? (
                  <>
                    <span className="absolute left-0 top-0 whitespace-nowrap">
                      1.000 €
                    </span>
                    <span
                      className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                      style={{
                        left: sliderThumbCenterLeft(
                          5000,
                          activeLimits.min,
                          activeLimits.max
                        ),
                      }}
                    >
                      5.000 €
                    </span>
                    <span
                      className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                      style={{
                        left: sliderThumbCenterLeft(
                          10000,
                          activeLimits.min,
                          activeLimits.max
                        ),
                      }}
                    >
                      10.000 €
                    </span>
                    <span className="absolute right-0 top-0 whitespace-nowrap">
                      15.000 €
                    </span>
                  </>
                ) : (
                  <>
                    <span className="absolute left-0 top-0 whitespace-nowrap">
                      12.000 €
                    </span>
                    <span
                      className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                      style={{
                        left: sliderThumbCenterLeft(
                          60000,
                          activeLimits.min,
                          activeLimits.max
                        ),
                      }}
                    >
                      60.000 €
                    </span>
                    <span
                      className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                      style={{
                        left: sliderThumbCenterLeft(
                          120000,
                          activeLimits.min,
                          activeLimits.max
                        ),
                      }}
                    >
                      120.000 €
                    </span>
                    <span className="absolute right-0 top-0 whitespace-nowrap">
                      180.000 €
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="h-px bg-white/10" />

            {/* Steuerklasse I–VI als kompakte Klick-Pills */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium text-neutral-200">
                  Steuerklasse
                </span>
                <span className="text-[11px] text-neutral-400">
                  {activeTaxClassMeta.roman} · {activeTaxClassMeta.hint}
                </span>
              </div>

              <div
                className="grid grid-cols-3 sm:grid-cols-6 gap-2"
                role="radiogroup"
                aria-label="Steuerklasse wählen"
              >
                {TAX_CLASSES.map((tc) => {
                  const isActive = taxClass === tc.value;
                  return (
                    <button
                      key={tc.value}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => setTaxClass(tc.value)}
                      className={`min-h-[44px] rounded-xl border text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                        isActive
                          ? 'border-[#e0937a] bg-gradient-to-r from-[#c07a63]/25 to-[#e0937a]/25 text-[#efe7dd] shadow-[0_0_16px_rgba(224,147,122,0.2)]'
                          : 'border-white/10 bg-[#0a0a0a]/80 text-neutral-300 hover:border-[#e0937a]/50 hover:text-[#efe7dd]'
                      }`}
                    >
                      {tc.roman}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Kinder & Kirchensteuer */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Kinder-Zähler */}
              <div className="flex min-h-[56px] items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-3.5 py-2.5">
                <div>
                  <span className="block text-xs sm:text-sm font-medium text-[#efe7dd]">
                    Kinder
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    {children === 0
                      ? 'Keine Kinder'
                      : `${children} ${children === 1 ? 'Kind' : 'Kinder'}`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChildren((prev) => Math.max(0, prev - 1))}
                    disabled={children <= 0}
                    aria-label="Anzahl Kinder verringern"
                    className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#111111] text-neutral-300 transition hover:border-[#e0937a]/60 hover:text-[#efe7dd] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm sm:text-base font-bold text-[#efe7dd] tabular-nums">
                    {children}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChildren((prev) => Math.min(6, prev + 1))}
                    disabled={children >= 6}
                    aria-label="Anzahl Kinder erhöhen"
                    className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/15 bg-[#111111] text-neutral-300 transition hover:border-[#e0937a]/60 hover:text-[#efe7dd] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Kirchensteuer-Toggle */}
              <div className="flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0a0a0a]/75 px-3.5 py-2.5">
                <div className="min-w-0">
                  <label
                    htmlFor="bn-church-toggle"
                    onClick={() => setChurchTax((prev) => !prev)}
                    className="block text-xs sm:text-sm font-medium text-[#efe7dd] cursor-pointer select-none"
                  >
                    Kirchensteuer
                  </label>
                  <span className="text-[11px] text-neutral-400 tabular-nums whitespace-nowrap">
                    {churchTax
                      ? `Aktiv (${Math.round(
                          bundesland.churchTaxRate * 100
                        )} % in ${bundesland.shortName})`
                      : 'Keine Kirchensteuer'}
                  </span>
                </div>
                <button
                  id="bn-church-toggle"
                  type="button"
                  role="switch"
                  aria-checked={churchTax}
                  aria-label="Kirchensteuer umschalten"
                  onClick={() => setChurchTax((prev) => !prev)}
                  className={`relative flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 cursor-pointer ${
                    churchTax
                      ? 'border-[#e0937a] bg-[#e0937a]/25'
                      : 'border-white/20 bg-[#111111]'
                  }`}
                >
                  <span
                    className={`block h-4 w-4 rounded-full transition-transform duration-300 ${
                      churchTax
                        ? 'translate-x-5 bg-[#e0937a] shadow-[0_0_8px_rgba(224,147,122,0.8)]'
                        : 'translate-x-0 bg-neutral-500'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Optional aufklappbarer Bereich „Weitere Angaben“ */}
            <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/65 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                aria-expanded={showAdvanced}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-neutral-300 hover:text-[#efe7dd] transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Settings className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Weitere Angaben</span>
                </span>
                <span className="inline-flex items-center gap-2 text-[11px] text-neutral-400">
                  <span className="tabular-nums whitespace-nowrap">
                    {bundesland.shortName} · KV +{formatGermanDecimal(kvZusatz)}{' '}
                    %
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#e0937a] transition-transform duration-200 ${
                      showAdvanced ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {showAdvanced && (
                <div className="space-y-4 border-t border-white/10 p-3.5 sm:p-4">
                  {/* Bundesland */}
                  <div>
                    <label
                      htmlFor="bn-bundesland-select"
                      className="mb-1.5 block text-xs font-medium text-neutral-300"
                    >
                      Bundesland (Kirchensteuer &amp; Pflege-Sonderregelung
                      Sachsen)
                    </label>
                    <select
                      id="bn-bundesland-select"
                      value={bundeslandId}
                      onChange={(e) => setBundeslandId(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#111111] px-3 py-2 text-xs sm:text-sm text-[#efe7dd] outline-none focus:border-[#e0937a] cursor-pointer"
                    >
                      {BUNDESLAENDER.map((bl) => (
                        <option key={bl.id} value={bl.id}>
                          {bl.name}
                          {bl.isSachsen ? ' (erhöhter AN-Pflegeanteil)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Krankenkassen-Zusatzbeitrag */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="bn-kv-zusatz-slider"
                        className="text-xs font-medium text-neutral-300"
                      >
                        Krankenkassen-Zusatzbeitrag
                      </label>
                      <span className="text-xs sm:text-sm font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {formatGermanDecimal(kvZusatz)} %
                      </span>
                    </div>
                    <input
                      id="bn-kv-zusatz-slider"
                      type="range"
                      min={0}
                      max={4.5}
                      step={0.1}
                      value={kvZusatz}
                      onChange={(e) =>
                        setKvZusatz(Math.round(Number(e.target.value) * 10) / 10)
                      }
                      aria-label="Krankenkassen-Zusatzbeitrag in Prozent"
                      className="yagibasan-slider"
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${kvZusatzFillPercent}%, #111111 ${kvZusatzFillPercent}%, #111111 100%)`,
                      }}
                    />
                    <div className="mt-1 flex justify-between text-[10px] text-neutral-500">
                      <span>0,0 %</span>
                      <span>2,5 % (Ø)</span>
                      <span>4,5 %</span>
                    </div>
                  </div>

                  {/* Pflege-Kinderlosenzuschlag (relevant bei 0 Kindern) */}
                  <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111111]/80 px-3 py-2">
                    <div className="min-w-0">
                      <label
                        htmlFor="bn-pv-surcharge-toggle"
                        onClick={() =>
                          children === 0 &&
                          setChildlessSurcharge((prev) => !prev)
                        }
                        className="block text-xs font-medium text-[#efe7dd] cursor-pointer select-none"
                      >
                        Pflege-Kinderlosenzuschlag (ab 23 J., +0,6 %)
                      </label>
                      <span className="text-[11px] text-neutral-400">
                        {children > 0
                          ? `Entfällt bei ${children} ${
                              children === 1 ? 'Kind' : 'Kindern'
                            } (AN-Satz: ${formatPercent(calc.pvRatePercent, 2)})`
                          : `Aktueller AN-Pflegesatz: ${formatPercent(
                              calc.pvRatePercent,
                              2
                            )}`}
                      </span>
                    </div>
                    <button
                      id="bn-pv-surcharge-toggle"
                      type="button"
                      role="switch"
                      disabled={children > 0}
                      aria-checked={children === 0 && childlessSurcharge}
                      aria-label="Pflege-Kinderlosenzuschlag umschalten"
                      onClick={() => setChildlessSurcharge((prev) => !prev)}
                      className={`relative flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300 ${
                        children > 0
                          ? 'opacity-40 cursor-not-allowed border-white/10 bg-[#0a0a0a]'
                          : childlessSurcharge
                          ? 'border-[#e0937a] bg-[#e0937a]/25 cursor-pointer'
                          : 'border-white/20 bg-[#0a0a0a] cursor-pointer'
                      }`}
                    >
                      <span
                        className={`block h-4 w-4 rounded-full transition-transform duration-300 ${
                          children === 0 && childlessSurcharge
                            ? 'translate-x-5 bg-[#e0937a]'
                            : 'translate-x-0 bg-neutral-500'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Ergebnisbereich: Großes Netto, Verteilungsbalken, Aufschlüsselung & 1-Zeilen-Fazit */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/50 bg-gradient-to-b from-[#1a1a1a] via-[#111111] to-[#0a0a0a] p-5 sm:p-7 shadow-[0_16px_50px_rgba(0,0,0,0.65)]">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-[#e0937a]/12 blur-3xl" />

            <div className="relative z-10 space-y-5">
              {/* Kopfzeile + Netto-Quote Pill */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e0937a]">
                  Dein geschätztes Netto
                </span>
                <span className="inline-flex items-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                  {formatPercent(calc.netSharePct)} Netto-Anteil
                </span>
              </div>

              {/* Großes Netto-Ergebnis (Monat + Jahr) */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-neutral-400">
                    Netto pro Monat
                  </p>
                  <div className="mt-1 font-serif-elegant text-4xl sm:text-5xl font-bold tracking-tight tabular-nums whitespace-nowrap">
                    <span className="bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] bg-clip-text text-transparent">
                      {formatEuro(calc.monthlyNet)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 px-3.5 py-2.5 sm:text-right">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                    Netto pro Jahr
                  </p>
                  <p className="mt-0.5 text-lg sm:text-xl font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                    {formatEuro(calc.netAnnual)}
                  </p>
                </div>
              </div>

              {/* Gestapelter Verteilungsbalken (Netto, Steuern, Sozialabgaben) */}
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5">
                <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-white/5 bg-[#1a1a1a]">
                  <div
                    className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                    style={{ width: `${calc.netSharePct}%` }}
                  />
                  <div
                    className="h-full bg-[#efe7dd]/60 transition-all duration-300"
                    style={{ width: `${calc.taxSharePct}%` }}
                  />
                  <div
                    className="h-full bg-[#efe7dd]/25 transition-all duration-300"
                    style={{ width: `${calc.socialSharePct}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] tabular-nums">
                  <div className="flex items-center justify-between sm:justify-start gap-1.5 text-[#e0937a]">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#e0937a]" />
                      <span>Netto</span>
                    </span>
                    <span className="font-semibold whitespace-nowrap">
                      {formatPercent(calc.netSharePct, 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between sm:justify-center gap-1.5 text-[#efe7dd]/85">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#efe7dd]/65" />
                      <span>Steuern</span>
                    </span>
                    <span className="font-semibold whitespace-nowrap">
                      {formatPercent(calc.taxSharePct, 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-1.5 text-neutral-400">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#efe7dd]/30" />
                      <span>Sozialabgaben</span>
                    </span>
                    <span className="font-semibold whitespace-nowrap">
                      {formatPercent(calc.socialSharePct, 0)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Kompakte Aufschlüsselung: Steuern & Sozialabgaben (pro Monat) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Steuern */}
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <span className="text-xs font-semibold text-[#efe7dd]">
                      Steuern
                    </span>
                    <span className="text-xs font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                      −{formatEuro(monthlyTaxesRounded)} / Mt.
                    </span>
                  </div>
                  <dl className="mt-2.5 space-y-1.5 text-[11px] sm:text-xs tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">Lohnsteuer</dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlyLohnsteuer)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">Solidaritätszuschlag</dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlySoli)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">Kirchensteuer</dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlyKirchensteuer)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Sozialabgaben */}
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/80 p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <span className="text-xs font-semibold text-[#efe7dd]">
                      Sozialabgaben
                    </span>
                    <span className="text-xs font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                      −{formatEuro(monthlySocialRounded)} / Mt.
                    </span>
                  </div>
                  <dl className="mt-2.5 space-y-1.5 text-[11px] sm:text-xs tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">Rentenversicherung</dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlyRv)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">
                        Arbeitslosenversicherung
                      </dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlyAv)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">Krankenversicherung</dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlyKv)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">Pflegeversicherung</dt>
                      <dd className="font-medium text-neutral-200 whitespace-nowrap">
                        {formatEuro(calc.monthlyPv)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* 1-Zeilen-Fazit (rundungskonsistent zu den angezeigten Beträgen) */}
              <p className="rounded-lg border border-white/5 bg-[#0a0a0a]/65 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-300">
                Von{' '}
                <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                  {formatEuro(monthlyGrossRounded)} Brutto
                </span>{' '}
                kommen{' '}
                <span className="font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                  {formatEuro(monthlyNetRounded)} Netto
                </span>{' '}
                (
                <span className="font-semibold text-[#efe7dd] tabular-nums whitespace-nowrap">
                  {formatPercent(calc.netSharePct)}
                </span>
                ) an –{' '}
                <span className="tabular-nums whitespace-nowrap">
                  {formatEuro(monthlyTaxesRounded + monthlySocialRounded)}
                </span>{' '}
                fließen in Steuern &amp; Sozialabgaben.
              </p>
            </div>
          </div>

          {/* 4. Nahtlose Übergaben (Budget-Rechner & Zinseszins-Rechner) */}
          <div className="relative overflow-hidden rounded-2xl border border-[#e0937a]/60 bg-gradient-to-br from-[#231814] via-[#151110] to-[#0a0a0a] p-4 sm:p-5 shadow-[0_16px_45px_rgba(0,0,0,0.65),0_0_24px_rgba(224,147,122,0.12)]">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#e0937a]">
                  Direkt mit deinem Netto weiterrechnen
                </span>
                <span className="text-[11px] text-neutral-400 tabular-nums whitespace-nowrap">
                  Basis: {formatEuro(monthlyNetRounded)} / Monat
                </span>
              </div>

              {/* Übergabe 1: In Budget-Rechner übernehmen */}
              {onTransferToBudgetRechner && (
                <button
                  type="button"
                  onClick={() => onTransferToBudgetRechner(monthlyNetRounded)}
                  className="inline-flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-[#e0937a] bg-gradient-to-r from-[#c07a63]/25 via-[#e0937a]/20 to-[#c07a63]/25 px-4 py-3 text-left text-xs sm:text-sm font-semibold text-[#efe7dd] shadow-[0_6px_20px_rgba(224,147,122,0.16)] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 min-w-0 whitespace-nowrap">
                    <PieChart className="h-4 w-4 shrink-0 text-[#e0937a]" />
                    <span className="truncate">
                      In Budget-Rechner ·{' '}
                      <span className="tabular-nums">
                        {formatEuro(monthlyNetRounded)}
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              )}

              {/* Übergabe 2: In Zinseszins-Rechner übernehmen (10 % oder 20 % des Nettos) */}
              {onTransferToCompound && (
                <div className="rounded-xl border border-white/10 bg-[#0a0a0a]/75 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-neutral-300">
                      Start-Sparrate aus deinem Netto wählen:
                    </span>
                    <div
                      role="group"
                      aria-label="Sparquote für Zinseszins-Übergabe wählen"
                      className="inline-flex items-center gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => setTransferSavingsPct(10)}
                        aria-pressed={transferSavingsPct === 10}
                        className={`min-h-[44px] sm:min-h-[32px] rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                          transferSavingsPct === 10
                            ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#e0937a]'
                            : 'border-white/15 bg-[#111111] text-neutral-400 hover:text-[#efe7dd]'
                        }`}
                      >
                        10 % · {formatEuro(savingsRate10)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransferSavingsPct(20)}
                        aria-pressed={transferSavingsPct === 20}
                        className={`min-h-[44px] sm:min-h-[32px] rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                          transferSavingsPct === 20
                            ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#e0937a]'
                            : 'border-white/15 bg-[#111111] text-neutral-400 hover:text-[#efe7dd]'
                        }`}
                      >
                        20 % · {formatEuro(savingsRate20)}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTransferToCompound(selectedSavingsRate)}
                    className="inline-flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#1a1a1a] px-4 py-3 text-left text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:border-[#e0937a] hover:bg-[#e0937a]/15 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 whitespace-nowrap">
                      <LineChart className="h-4 w-4 shrink-0 text-[#e0937a]" />
                      <span className="truncate">
                        In Zinseszins-Rechner ·{' '}
                        <span className="tabular-nums">
                          {formatEuro(selectedSavingsRate)}/Mt.
                        </span>
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a]" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Schlichter Marken-Abschluss */}
          <div className="flex flex-col items-center border-t border-white/10 pt-3.5 text-center">
            <p className="font-serif-elegant text-[11px] sm:text-xs font-medium uppercase tracking-[0.32em] text-[#efe7dd]/90">
              WERTE FÜR GENERATIONEN
            </p>
            <p className="mt-1 text-[10px] font-medium tracking-[0.22em] text-[#e0937a]/80">
              yagibasan-capital.de
            </p>
          </div>

          {/* Einheitliche „Nächster Schritt“-Karte (01 → 02) */}
          {onTransferToBudgetRechner && (
            <div className="rounded-xl border border-[#e0937a]/25 bg-[#111] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#e0937a]">
                    Nächster Schritt
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                    Teile dein Monats-Netto von{' '}
                    <span className="font-semibold text-[#efe7dd] tabular-nums">
                      {formatEuro(monthlyNetRounded)}
                    </span>{' '}
                    direkt auf Fixkosten, Freizeit &amp; Vermögensaufbau auf.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onTransferToBudgetRechner(monthlyNetRounded)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/65 bg-[#e0937a]/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#efe7dd] transition hover:bg-[#e0937a] hover:text-[#0a0a0a] cursor-pointer whitespace-nowrap"
                >
                  <span>In Budget-Rechner</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </div>
          )}

          {/* 5. Bestands-CTAs */}
          <div className="flex flex-col gap-3 pt-1">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onNavigateToBudget?.()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#e0937a]/60 bg-[#1a1a1a] px-4 py-3.5 text-xs sm:text-sm font-semibold text-[#efe7dd] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition hover:border-[#e0937a] hover:bg-[#e0937a]/15 cursor-pointer"
              >
                <span>Kostenlosen Budgetplaner sichern</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a]" />
              </button>

              <button
                type="button"
                onClick={() => onOpenAudit?.()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#c07a63] to-[#e0937a] px-4 py-3.5 text-xs sm:text-sm font-semibold text-[#0a0a0a] shadow-[0_8px_25px_rgba(224,147,122,0.3)] transition hover:from-[#efe7dd] hover:to-[#efe7dd] cursor-pointer"
              >
                <span>1:1 Mentoring-Audit anfragen</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyResult}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium transition cursor-pointer ${
                copied
                  ? 'border-[#e0937a]/70 bg-[#e0937a]/15 text-[#efe7dd]'
                  : 'border-white/15 bg-[#1a1a1a] text-neutral-300 hover:border-[#e0937a]/60 hover:text-[#efe7dd]'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#e0937a]" />
                  <span>Ergebnis kopiert</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#e0937a]" />
                  <span>Ergebnis kopieren</span>
                </>
              )}
            </button>
          </div>

          {/* 6. Orientierungs-Hinweis (keine Steuerberatung) */}
          <p className="border-t border-white/10 pt-4 text-center text-[11px] leading-relaxed text-[#efe7dd]/55">
            Hinweis: Modellrechnung zur allgemeinen Orientierung (Tarifstand
            2025/2026) – ersetzt keine steuerliche Beratung.
          </p>
        </div>
      </div>
    </div>
  );
};

export default BruttoNettoRechnerModal;
