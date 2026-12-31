import React, { useState, useMemo } from 'react';
import {
  Check,
  X,
  AlertTriangle,
  Sparkles,
  Scale,
  CalendarClock,
  ChevronDown,
  ArrowRight,
  ClipboardCheck,
  Coins,
  Info,
  ShieldCheck,
  Home,
  SlidersHorizontal,
  Wallet,
  HeartHandshake,
  Globe,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import type { PortfolioState } from './portfolio/types';
import { getLocalTodayIso, formatDateDE as formatIsoDateDE } from './dateUtils';
import { computeSection23DepotSummary } from './section23DepotEngine';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { CompactWarningBanner } from './CompactWarningBanner';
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
import type { TaxKiStPct } from './SteuernFifoTab';
import { calcCombinedTaxRateFromKiSt } from './VorabpauschaleCard';
import type { VpAllowanceTotal } from './VorabpauschaleCard';

export type FsaBucketId = 'tagesgeld' | 'depotA' | 'depotB' | 'sonstiges';

export interface FsaAllocationItem {
  id: FsaBucketId;
  amount: number;
}

export const DEFAULT_FSA_ITEMS: readonly FsaAllocationItem[] = [
  { id: 'tagesgeld', amount: 120 },
  { id: 'depotA', amount: 530 },
  { id: 'depotB', amount: 200 },
  { id: 'sonstiges', amount: 150 },
];

export const getDefaultCryptoPurchaseDate = (): string => {
  const now = new Date();
  const past = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 180);
  const yyyy = past.getFullYear();
  const mm = String(past.getMonth() + 1).padStart(2, '0');
  const dd = String(past.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatIsoOffsetDaysAgo = (daysAgo: number): string => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatDateDE = (date: Date): string => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
};

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(value) ? value : 0)
  );

const formatEuro = (value: number): string => {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  if (rounded < 0) {
    return `\u2212${formatIntDE(Math.abs(rounded))}\u00a0€`;
  }
  return `${formatIntDE(rounded)}\u00a0€`;
};

const formatEuroExact = (value: number): string => {
  const safe = Number.isFinite(value) ? value : 0;
  const absStr = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${safe < -0.004 ? '\u2212' : ''}${absStr}\u00a0€`;
};

const formatSignedEuroExact = (value: number): string => {
  const safe = Number.isFinite(value) ? value : 0;
  if (safe > 0.004) return `+${formatEuroExact(safe)}`;
  return formatEuroExact(safe);
};

const formatQtyDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  }).format(Number.isFinite(value) ? value : 0);

const formatPercent = (value: number, maxDec = 2, minDec = 0): string => {
  const absStr = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(Math.abs(value));
  return `${value < 0 ? '\u2212' : ''}${absStr}\u00a0%`;
};

const BASIC_ALLOWANCE_SINGLE_2026 = 12_348;

/**
 * Exakte Einkommensteuer-Formel nach § 32a Abs. 1 EStG (Tarif 2026, Grundtarif).
 * Bei manuell verändertem Grundfreibetrag wird die Null-Steuer-Zone sauber verschoben.
 */
const calcEStGrundtarif2026 = (
  zveEuro: number,
  customBasicAllowanceSingle = BASIC_ALLOWANCE_SINGLE_2026
): number => {
  const shifted =
    Math.floor(Math.max(0, zveEuro)) -
    (customBasicAllowanceSingle - BASIC_ALLOWANCE_SINGLE_2026);
  const x = Math.floor(Math.max(0, shifted));
  if (x <= 12_348) return 0;
  if (x <= 17_799) {
    const y = (x - 12_348) / 10_000;
    return Math.floor((914.51 * y + 1_400) * y);
  }
  if (x <= 69_878) {
    const z = (x - 17_799) / 10_000;
    return Math.floor((173.1 * z + 2_397) * z + 1_034.87);
  }
  if (x <= 277_825) {
    return Math.floor(0.42 * x - 11_135.63);
  }
  return Math.floor(0.45 * x - 19_470.38);
};

const calcEStByTariff = (
  zveEuro: number,
  isSplitting: boolean,
  basicAllowanceTotal: number
): number => {
  if (isSplitting) {
    const halfBasic = Math.max(0, Math.round(basicAllowanceTotal / 2));
    return 2 * calcEStGrundtarif2026(zveEuro / 2, halfBasic);
  }
  return calcEStGrundtarif2026(zveEuro, basicAllowanceTotal);
};

interface FormattedEuroInputProps {
  id: string;
  ariaLabel: string;
  value: number;
  min?: number;
  max?: number;
  accent?: boolean;
  alignRight?: boolean;
  onChange: (next: number) => void;
}

const FormattedEuroInput: React.FC<FormattedEuroInputProps> = ({
  id,
  ariaLabel,
  value,
  min = 0,
  max = 10_000_000,
  accent = false,
  alignRight = false,
  onChange,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = isFocused ? draft : formatIntDE(value);

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={displayValue}
        onFocus={() => {
          setIsFocused(true);
          setDraft(formatIntDE(value));
        }}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          if (digits === '') {
            setDraft('');
            onChange(0);
            return;
          }
          const parsed = clamp(Number(digits) || 0, 0, max);
          setDraft(formatIntDE(parsed));
          onChange(parsed);
        }}
        onBlur={() => {
          setIsFocused(false);
          const clamped = clamp(Math.round(value), min, max);
          if (clamped !== value) onChange(clamped);
        }}
        className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-sm tabular-nums outline-none transition focus:border-[#e0937a] ${
          alignRight ? 'text-right' : ''
        } ${accent ? 'font-semibold text-[#e0937a]' : 'text-[#efe7dd]'}`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[#efe7dd]/45"
      >
        €
      </span>
    </div>
  );
};

export const KAP_CHECKLIST_ITEMS: readonly {
  id: string;
  label: string;
  hint: string;
}[] = [
  {
    id: 'kap-fsa',
    label: 'Freistellungsaufträge bei allen Banken geprüft (Summe ≤ 1.000\u00a0/\u00a02.000\u00a0€)',
    hint: 'Verhindert unnötigen Steuerabzug ebenso wie eine Meldung ans BZSt wegen Überverteilung.',
  },
  {
    id: 'kap-verlust',
    label: 'Verlustbescheinigung bis 15.\u00a0Dezember beantragt (falls mehrere Broker)',
    hint: 'Pflichttermin (§\u00a043a Abs.\u00a03 EStG), wenn Verluste bei Broker\u00a0A mit Gewinnen bei Broker\u00a0B verrechnet werden sollen.',
  },
  {
    id: 'kap-guenstiger',
    label: 'Günstigerprüfung angekreuzt (bei Teilzeit, Studium oder Ruhestand)',
    hint: 'In Zeile\u00a04 der Anlage\u00a0KAP beantragen – das Finanzamt rechnet automatisch nur zu deinen Gunsten.',
  },
  {
    id: 'kap-ausland',
    label: 'Ausländische Broker-Erträge / Vorabpauschale manuell erklärt (falls kein DE-Broker)',
    hint: 'Auslandsbroker führen keine deutsche Abgeltungsteuer oder Vorabpauschale automatisch ab (Anlage\u00a0KAP\u00a0/\u00a0KAP-INV).',
  },
  {
    id: 'kap-kist',
    label: 'Kirchensteuer-Automatik / Sperrvermerk geprüft',
    hint: 'Bei Sperrvermerk gegen den automatischen Abruf beim BZSt muss die Kirchensteuer über die Anlage\u00a0KAP nacherklärt werden.',
  },
  {
    id: 'kap-krypto',
    label: 'Krypto-Transaktionen & Wallet-FIFO dokumentiert (§\u00a023 EStG)',
    hint: 'Kaufdaten, Kurse & Gebühren als CSV/Export gesichert — belegt Haltefrist (>\u00a01\u00a0J.) und Herkunft lückenlos.',
  },
];

const FSA_ROW_META: readonly {
  id: FsaBucketId;
  title: string;
  color: string;
  tooltip: string;
}[] = [
  {
    id: 'tagesgeld',
    title: 'Tagesgeld / Notgroschen',
    color: '#e5dcd0',
    tooltip:
      'Zinsen auf Tagesgeld oder Geldmarktkonten unterliegen zu 100 % der Abgeltungsteuer (0 % Teilfreistellung) – ein passender Freistellungsauftrag schützt sie direkt.',
  },
  {
    id: 'depotA',
    title: 'Depot A (Haupt-ETF)',
    color: '#e0937a',
    tooltip:
      'Sollte mindestens die jährliche Vorabpauschale (nach Teilfreistellung) aus Zone 02 abdecken, damit im Januar kein Cash eingezogen wird.',
  },
  {
    id: 'depotB',
    title: 'Depot B / Split-Depot',
    color: '#7ab093',
    tooltip:
      'Zweit-Depot für FIFO-Splitting oder Teildepotübertrag – deckt dortige Vorabpauschalen oder kleinere Verkäufe ab.',
  },
  {
    id: 'sonstiges',
    title: 'Aktien & Dividenden',
    color: '#d8a47f',
    tooltip:
      'Freier Puffer für Aktiendividenden (ohne Teilfreistellung) oder unterjährige Gewinnmitnahmen zum Jahresende.',
  },
];

export interface TaxRulesExtraState {
  fsaItems: FsaAllocationItem[];
  guenstIncome: number;
  cryptoPurchaseDate: string;
  cryptoGainEuro: number;
  kapChecklist: Record<string, boolean>;
}

export interface TaxRulesAndPotsCardProps {
  allowanceTotal: VpAllowanceTotal;
  onChangeAllowanceTotal: (next: VpAllowanceTotal) => void;
  kistPct: TaxKiStPct;
  suggestedCashInterestEuro: number;
  suggestedVorabAfterTfsEuro: number;
  fundamentStocksEuro: number;
  isSplitActive: boolean;
  rulesState: TaxRulesExtraState;
  onPatchRulesState: (patch: Partial<TaxRulesExtraState>) => void;
  onNavigateTab?: (tab: DashboardTabId) => void;
  portfolioState?: PortfolioState;
  section23InputMode?: 'manual' | 'depot';
  onChangeSection23InputMode?: (next: 'manual' | 'depot') => void;
  section23TaxYear?: number;
  onChangeSection23TaxYear?: (next: number) => void;
}

export const TaxRulesAndPotsCard: React.FC<TaxRulesAndPotsCardProps> = ({
  allowanceTotal,
  onChangeAllowanceTotal,
  kistPct,
  suggestedCashInterestEuro,
  suggestedVorabAfterTfsEuro,
  fundamentStocksEuro,
  isSplitActive,
  rulesState,
  onPatchRulesState,
  onNavigateTab,
  portfolioState,
  section23InputMode = 'manual',
  onChangeSection23InputMode,
  section23TaxYear,
  onChangeSection23TaxYear,
}) => {
  const [localSection23Mode, setLocalSection23Mode] = useState<'manual' | 'depot'>('manual');
  const [localSection23Year, setLocalSection23Year] = useState<number>(
    Number(getLocalTodayIso().slice(0, 4)) || new Date().getFullYear()
  );
  const effSection23Mode = onChangeSection23InputMode ? section23InputMode : localSection23Mode;
  const setEffSection23Mode = onChangeSection23InputMode ?? setLocalSection23Mode;
  const effSection23Year =
    onChangeSection23TaxYear && typeof section23TaxYear === 'number'
      ? section23TaxYear
      : localSection23Year;
  const setEffSection23Year = onChangeSection23TaxYear ?? setLocalSection23Year;
  const section23Depot = useMemo(
    () =>
      computeSection23DepotSummary(
        portfolioState,
        effSection23Year,
        getLocalTodayIso()
      ),
    [portfolioState, effSection23Year]
  );
  const [isKapOpen, setIsKapOpen] = useState<boolean>(true);
  // Mobile Hub-Accordion-Zustände (< lg; Desktop lg+ & Print bleiben immer offen!)
  const [mobilePotsOpen, setMobilePotsOpen] = useState(false);
  const [mobileGuenstOpen, setMobileGuenstOpen] = useState(false);
  const [mobileCryptoOpen, setMobileCryptoOpen] = useState(false);
  const [mobileWhtOpen, setMobileWhtOpen] = useState(false);
  const [mobileKapOpen, setMobileKapOpen] = useState(false);
  // Feingranulare mobile Aufklapper innerhalb der Module (< lg)
  const [fsaHintsOpenMobile, setFsaHintsOpenMobile] = useState(false);
  const [bverfgOpenMobile, setBverfgOpenMobile] = useState(false);
  const [termingeschOpenMobile, setTermingeschOpenMobile] = useState(false);
  const [potSimOpenMobile, setPotSimOpenMobile] = useState(false);
  const [guenstTariffOpenMobile, setGuenstTariffOpenMobile] = useState(false);
  const [nvHintOpenMobile, setNvHintOpenMobile] = useState(false);
  const [cryptoNotesOpenMobile, setCryptoNotesOpenMobile] = useState(false);
  const [whtFootnoteOpenMobile, setWhtFootnoteOpenMobile] = useState(false);
  const [openWhtCountryId, setOpenWhtCountryId] = useState<string | null>(null);

  // Lokale Editier-Richtwerte im Günstigerprüfungs-Rechner (§ 32a EStG 2026)
  const [guenstIsSplitting, setGuenstIsSplitting] = useState<boolean>(
    allowanceTotal === 2000
  );
  const [guenstBasicAllowanceEuro, setGuenstBasicAllowanceEuro] = useState<number>(
    allowanceTotal === 2000
      ? BASIC_ALLOWANCE_SINGLE_2026 * 2
      : BASIC_ALLOWANCE_SINGLE_2026
  );
  const [guenstCapGainAfterTfsEuro, setGuenstCapGainAfterTfsEuro] =
    useState<number>(3_500);
  const [guenstManualOverride, setGuenstManualOverride] = useState<boolean>(false);
  const [guenstManualRatePct, setGuenstManualRatePct] = useState<number>(24);

  // Interaktiver Verlusttopf-Mini-Simulator
  const [potStockLossEuro, setPotStockLossEuro] = useState<number>(3_000);
  const [potEtfGainEuro, setPotEtfGainEuro] = useState<number>(4_000);
  const [potStockGainEuro, setPotStockGainEuro] = useState<number>(0);

  // Auslands-Dividenden & Quellensteuer Beispielbetrag
  const [whtDividendEuro, setWhtDividendEuro] = useState<number>(1_000);

  // --- 1. Freistellungsauftrag-Verteiler ---
  const fsaMap = useMemo(() => {
    const map: Record<FsaBucketId, number> = {
      tagesgeld: 0,
      depotA: 0,
      depotB: 0,
      sonstiges: 0,
    };
    for (const item of rulesState.fsaItems) {
      if (item && item.id in map) {
        map[item.id] = Math.max(0, Math.round(item.amount || 0));
      }
    }
    return map;
  }, [rulesState.fsaItems]);

  const fsaTotal =
    fsaMap.tagesgeld + fsaMap.depotA + fsaMap.depotB + fsaMap.sonstiges;
  const fsaDiff = fsaTotal - allowanceTotal;
  const isFsaOver = fsaDiff > 0;
  const isFsaExact = fsaDiff === 0;

  const handleUpdateFsaBucket = (bucketId: FsaBucketId, nextAmount: number) => {
    const nextList: FsaAllocationItem[] = FSA_ROW_META.map((row) => ({
      id: row.id,
      amount: row.id === bucketId ? Math.max(0, Math.round(nextAmount)) : fsaMap[row.id],
    }));
    onPatchRulesState({ fsaItems: nextList });
  };

  const handleSuggestOptimalFsa = () => {
    const limit = allowanceTotal;
    const vorabNeed = Math.min(
      limit,
      Math.ceil(Math.max(0, suggestedVorabAfterTfsEuro) / 10) * 10
    );
    const cashNeed = Math.min(
      Math.max(0, limit - vorabNeed),
      Math.ceil(Math.max(0, suggestedCashInterestEuro) / 10) * 10
    );
    let remaining = Math.max(0, limit - vorabNeed - cashNeed);

    let stocksDivNeed = 0;
    if (remaining > 0) {
      const estDiv =
        fundamentStocksEuro > 0
          ? Math.ceil((fundamentStocksEuro * 0.025) / 10) * 10
          : 100;
      stocksDivNeed = Math.min(remaining, Math.max(80, Math.min(300, estDiv)));
      remaining -= stocksDivNeed;
    }

    let depotBAlloc = 0;
    if (remaining > 0 && isSplitActive) {
      depotBAlloc = Math.min(remaining, Math.round((remaining * 0.4) / 10) * 10);
      remaining -= depotBAlloc;
    }

    // Restpuffer auf Haupt-ETF-Depot A legen, damit exakt 100 % des Limits sauber verteilt sind
    const depotAAlloc = vorabNeed + remaining;

    onPatchRulesState({
      fsaItems: [
        { id: 'tagesgeld', amount: cashNeed },
        { id: 'depotA', amount: depotAAlloc },
        { id: 'depotB', amount: depotBAlloc },
        { id: 'sonstiges', amount: stocksDivNeed },
      ],
    });
  };

  // --- 3A. Günstigerprüfung & NV-Check (§ 32d Abs. 6 & § 32a EStG 2026) ---
  const guenstSim = useMemo(() => {
    const income = Math.max(0, Math.round(rulesState.guenstIncome));
    const capGainAfterTfs = Math.max(0, Math.round(guenstCapGainAfterTfsEuro));
    const basicAllowance = Math.max(0, Math.round(guenstBasicAllowanceEuro));
    const taxableCapAfterPausch = Math.max(0, capGainAfterTfs - allowanceTotal);

    const totalZveWithCap = income + taxableCapAfterPausch;
    const isEligibleForNv = totalZveWithCap <= basicAllowance;

    // Echte § 32a EStG Differenzrechnung: ESt(zvE + steuerpfl. KapErtrag) − ESt(zvE)
    const estBaseEuro = calcEStByTariff(income, guenstIsSplitting, basicAllowance);
    const estWithCapEuro = calcEStByTariff(
      totalZveWithCap,
      guenstIsSplitting,
      basicAllowance
    );
    const tariffDiffTaxEuro = Math.max(0, estWithCapEuro - estBaseEuro);

    const abgeltungRate = calcCombinedTaxRateFromKiSt(kistPct);
    const abgeltungTaxEuro = taxableCapAfterPausch * abgeltungRate;

    let personalTaxEuro = tariffDiffTaxEuro;
    if (guenstManualOverride) {
      const capPortionAboveBasic = Math.max(
        0,
        totalZveWithCap - Math.max(income, basicAllowance)
      );
      personalTaxEuro = isEligibleForNv
        ? 0
        : capPortionAboveBasic * (clamp(guenstManualRatePct, 0, 45) / 100);
    }

    const effectivePersonalPctOnTaxableCap =
      taxableCapAfterPausch > 0
        ? (personalTaxEuro / taxableCapAfterPausch) * 100
        : isEligibleForNv
          ? 0
          : 0;

    // Aktueller Differenz-Steuersatz auf 1.000 € Zusatz-Kapitalertrag (nur zur Orientierung)
    const marginalNextEuroPct =
      !isEligibleForNv && taxableCapAfterPausch === 0
        ? ((calcEStByTariff(income + 1_000, guenstIsSplitting, basicAllowance) -
            estBaseEuro) /
            1_000) *
          100
        : effectivePersonalPctOnTaxableCap;

    const savingsEuro =
      Math.round(abgeltungTaxEuro) - Math.round(personalTaxEuro);

    return {
      income,
      capGainAfterTfs,
      basicAllowance,
      taxableCapAfterPausch,
      totalZveWithCap,
      isEligibleForNv,
      estBaseEuro,
      estWithCapEuro,
      abgeltungRatePct: abgeltungRate * 100,
      abgeltungTaxRounded: Math.round(abgeltungTaxEuro),
      personalRatePct: marginalNextEuroPct,
      personalTaxRounded: Math.round(personalTaxEuro),
      savingsEuro,
      isPersonalCheaper:
        isEligibleForNv ||
        Math.round(personalTaxEuro) < Math.round(abgeltungTaxEuro),
    };
  }, [
    rulesState.guenstIncome,
    guenstCapGainAfterTfsEuro,
    guenstBasicAllowanceEuro,
    guenstIsSplitting,
    guenstManualOverride,
    guenstManualRatePct,
    allowanceTotal,
    kistPct,
  ]);

  const handleToggleGuenstTariff = (splitting: boolean) => {
    setGuenstIsSplitting(splitting);
    setGuenstBasicAllowanceEuro(
      splitting ? BASIC_ALLOWANCE_SINGLE_2026 * 2 : BASIC_ALLOWANCE_SINGLE_2026
    );
  };

  const handleIncomeChange = (nextIncome: number) => {
    onPatchRulesState({ guenstIncome: nextIncome });
  };

  // --- 2B. Interaktiver Verlusttopf-Mini-Simulator ---
  const potSim = useMemo(() => {
    const stockLoss = Math.max(0, Math.round(potStockLossEuro));
    const etfGain = Math.max(0, Math.round(potEtfGainEuro));
    const stockGain = Math.max(0, Math.round(potStockGainEuro));
    const combinedRate = calcCombinedTaxRateFromKiSt(kistPct);

    const remainingStockLoss = Math.max(0, stockLoss - stockGain);
    const taxableStockAfterLoss = Math.max(0, stockGain - stockLoss);
    const taxableEtf = etfGain * 0.7; // 30 % Teilfreistellung Aktien-ETF
    const actualTaxEuro = Math.round(
      (taxableStockAfterLoss + taxableEtf) * combinedRate
    );

    // Vergleich: Wäre der ETF-Gewinn ein Aktiengewinn (0 % TFS, aber 1:1 verrechenbar)?
    const compareAsStockTaxEuro = Math.round(
      Math.max(0, etfGain + stockGain - stockLoss) * combinedRate
    );
    const extraTaxTodayEuro = actualTaxEuro - compareAsStockTaxEuro;

    return {
      stockLoss,
      etfGain,
      stockGain,
      combinedRatePct: combinedRate * 100,
      remainingStockLoss,
      actualTaxEuro,
      compareAsStockTaxEuro,
      extraTaxTodayEuro,
    };
  }, [potStockLossEuro, potEtfGainEuro, potStockGainEuro, kistPct]);

  // --- 3C. Auslands-Dividenden & Quellensteuer (exakter Soli nur auf verbleibende DE-KapESt!) ---
  const whtRows = useMemo(() => {
    const gross = Math.max(0, Math.round(whtDividendEuro));
    const k = clamp(kistPct, 0, 9) / 100;
    const baseKapRate = 0.25 / (1 + 0.25 * k);
    const deKapTotalExact = gross * baseKapRate;

    const countries = [
      {
        id: 'de',
        name: 'Deutschland (0\u00a0%)',
        shortName: 'Deutschland (0\u00a0%)',
        whtPct: 0,
        creditablePct: 0,
        note: 'Kein Mehraufwand, volle Abgeltung über Broker',
      },
      {
        id: 'us',
        name: 'USA (15\u00a0% Quellensteuer)',
        shortName: 'USA (15\u00a0%)',
        whtPct: 15,
        creditablePct: 15,
        note: 'Voll anrechenbar (mit W-8BEN / QI-Broker) — minimal mehr netto dank Soli!',
      },
      {
        id: 'fr128',
        name: 'Frankreich (12,8\u00a0% QSt · Standard)',
        shortName: 'Frankreich (12,8\u00a0%)',
        whtPct: 12.8,
        creditablePct: 12.8,
        note: 'BZSt-Stand 01.01.2026: voll anrechenbar bei Vorab-Meldung',
      },
      {
        id: 'fr30',
        name: 'Frankreich (ohne Vorab-Meldung: 30\u00a0%)',
        shortName: 'Frankreich (30\u00a0%)',
        whtPct: 30,
        creditablePct: 12.8,
        note: '17,2\u00a0% Rückforderungs-Lücke ohne Vorab-Meldung',
      },
      {
        id: 'ch',
        name: 'Schweiz (35\u00a0% Quellensteuer)',
        shortName: 'Schweiz (35\u00a0%)',
        whtPct: 35,
        creditablePct: 15,
        note: '20\u00a0% Rückerstattungs-Aufwand über ESTV-Formular',
      },
    ] as const;

    return countries.map((c) => {
      const whtEuroExact = gross * (c.whtPct / 100);
      const creditableExact = Math.min(deKapTotalExact, gross * (c.creditablePct / 100));
      const deKapRestExact = Math.max(0, deKapTotalExact - creditableExact);
      const deSoliExact = deKapRestExact * 0.055;
      const deKiStExact = deKapRestExact * k;
      const deRestTaxExact = deKapRestExact + deSoliExact + deKiStExact;
      const reclaimPct = Math.max(0, Math.round((c.whtPct - c.creditablePct) * 10) / 10);
      const reclaimEuroExact = Math.max(0, whtEuroExact - creditableExact);
      const netImmediateExact = Math.max(0, gross - whtEuroExact - deRestTaxExact);

      return {
        ...c,
        whtEuroExact,
        creditableEuro: Math.round(creditableExact),
        deKapRestExact,
        deSoliExact,
        deKiStExact,
        deRestTaxExact,
        reclaimPct,
        reclaimEuro: Math.round(reclaimEuroExact),
        netImmediateEuro: Math.round(netImmediateExact),
        netImmediateExact,
      };
    });
  }, [whtDividendEuro, kistPct]);

  const estStocksDivPuffer =
    fundamentStocksEuro > 0
      ? Math.ceil((fundamentStocksEuro * 0.025) / 10) * 10
      : 100;

  // --- 3B. Krypto-1-Jahr-Rechner (§ 23 EStG) ---
  const cryptoSim = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const msPerDay = 86_400_000;

    const rawIso = rulesState.cryptoPurchaseDate;
    let buyDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 180
    );
    if (typeof rawIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawIso)) {
      const [yy, mm, dd] = rawIso.split('-').map(Number);
      const candidate = new Date(yy, mm - 1, dd);
      if (!Number.isNaN(candidate.getTime())) {
        buyDate = candidate;
      }
    }

    const buyY = buyDate.getFullYear();
    const buyM = buyDate.getMonth();
    const buyD = buyDate.getDate();

    // Exaktes 1-Jahres-Fristende (inkl. Schaltjahr-Behandlung 365 vs. 366 Tage, §§ 187, 188 BGB)
    const maxDayTargetMonth = new Date(buyY + 1, buyM + 1, 0).getDate();
    const oneYearEnd = new Date(
      buyY + 1,
      buyM,
      Math.min(buyD, maxDayTargetMonth)
    );
    // Erster sicher steuerfreier Verkaufstag (> 1 volles Kalenderjahr Haltedauer)
    const firstTaxFreeSaleDay = new Date(
      oneYearEnd.getFullYear(),
      oneYearEnd.getMonth(),
      oneYearEnd.getDate() + 1
    );

    const yearWindowDays = Math.max(
      365,
      Math.round((oneYearEnd.getTime() - buyDate.getTime()) / msPerDay)
    );
    const elapsedDays = Math.max(
      0,
      Math.round((todayStart.getTime() - buyDate.getTime()) / msPerDay)
    );
    const isFutureBuy = buyDate.getTime() > todayStart.getTime();
    const daysUntilTaxFree = isFutureBuy
      ? yearWindowDays
      : Math.max(
          0,
          Math.round((firstTaxFreeSaleDay.getTime() - todayStart.getTime()) / msPerDay)
        );
    const isTaxFreeByHolding = !isFutureBuy && daysUntilTaxFree === 0;
    const progressPct = isFutureBuy
      ? 0
      : clamp((elapsedDays / yearWindowDays) * 100, 0, 100);

    const gainEuro = Math.max(0, Math.round(rulesState.cryptoGainEuro));
    // § 23 Abs. 3 Satz 5 EStG (seit 2024): steuerfrei nur wenn Gesamtgewinn im Kalenderjahr < 1.000 € (ab 1.000 € voll steuerpflichtig!)
    const exceedsFreigrenze = gainEuro >= 1000;

    return {
      buyDate,
      firstTaxFreeSaleDay,
      yearWindowDays,
      elapsedDays,
      daysUntilTaxFree,
      isFutureBuy,
      isTaxFreeByHolding,
      progressPct,
      gainEuro,
      exceedsFreigrenze,
    };
  }, [rulesState.cryptoPurchaseDate, rulesState.cryptoGainEuro]);

  // --- 4. Anlage-KAP-Checkliste ---
  const kapDoneCount = KAP_CHECKLIST_ITEMS.filter((item) =>
    Boolean(rulesState.kapChecklist[item.id])
  ).length;

  const handleToggleKapItem = (id: string) => {
    onPatchRulesState({
      kapChecklist: {
        ...rulesState.kapChecklist,
        [id]: !rulesState.kapChecklist[id],
      },
    });
  };

  return (
    <div className="space-y-3 lg:space-y-6">
      {/* ======================== 1. INTERAKTIVER FREISTELLUNGSAUFTRAG-VERTEILER ======================== */}
      <div className={`wb-card ${SURFACE_CONTROL} p-4 sm:p-5 lg:p-6 space-y-4 lg:space-y-5`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 lg:gap-3.5 border-b border-white/[0.09] pb-3.5 lg:pb-4">
          <div className="space-y-1 min-w-0">
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Sparer-Pauschbetrag sauber aufteilen (§ 20 Abs. 9 EStG)
            </p>
            <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd] leading-snug">
              Freistellungsauftrag-Verteiler
              <span className="inline-flex align-middle ml-1.5">
                <InfoTooltip
                  title="Freistellungsauftrag auf mehrere Banken verteilen"
                  text="Du darfst deinen Sparer-Pauschbetrag beliebig auf mehrere Konten und Broker aufteilen – die Summe aller erteilten Aufträge darf aber 1.000 € (Einzeln) bzw. 2.000 € (Zusammen) nicht überschreiten."
                />
              </span>
            </h3>
            <p className="wb-print-muted text-xs text-[#efe7dd]/65">
              Verknüpft Zins-Schätzung aus deinem Fundament mit der geschätzten Vorabpauschale aus Zone&nbsp;02.
            </p>
          </div>

          <div className="wb-no-print grid grid-cols-2 gap-1.5 lg:flex lg:flex-wrap lg:items-center lg:gap-2 shrink-0">
            {([
              { val: 1000 as const, label: '1.000 € Limit' },
              { val: 2000 as const, label: '2.000 € Ehepaar' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => {
                  onChangeAllowanceTotal(opt.val);
                  const split = opt.val === 2000;
                  setGuenstIsSplitting(split);
                  setGuenstBasicAllowanceEuro(
                    split
                      ? BASIC_ALLOWANCE_SINGLE_2026 * 2
                      : BASIC_ALLOWANCE_SINGLE_2026
                  );
                }}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition cursor-pointer ${
                  allowanceTotal === opt.val
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleSuggestOptimalFsa}
              className="col-span-2 lg:col-span-1 inline-flex min-h-[42px] lg:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>Optimal nach Bedarf vorschlagen</span>
            </button>
          </div>
        </div>

        {/* Live-Summen-Balken + Status */}
        <div className={`${SURFACE_LEDGER} p-4 space-y-2.5 tabular-nums`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#efe7dd]">
              Summe verteilt:{' '}
              <strong
                className={
                  isFsaOver
                    ? STATUS_CAUTION.text
                    : isFsaExact
                      ? STATUS_POSITIVE.text
                      : 'text-[#e0937a]'
                }
              >
                {formatEuro(fsaTotal)} / {formatEuro(allowanceTotal)}
              </strong>
            </span>

            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                isFsaOver
                  ? STATUS_CAUTION.pill
                  : isFsaExact
                    ? STATUS_POSITIVE.pill
                    : STATUS_HINT.pill
              }`}
            >
              {isFsaOver
                ? `Überverteilung: +${formatEuro(fsaDiff)} zu viel!`
                : isFsaExact
                  ? 'Exakt 100 % verteilt ✓'
                  : `Noch ${formatEuro(allowanceTotal - fsaTotal)} frei`}
            </span>
          </div>

          {/* Gestapelter Balken über die 4 Töpfe */}
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            {FSA_ROW_META.map((row) => {
              const val = fsaMap[row.id];
              const denom = Math.max(allowanceTotal, fsaTotal, 1);
              const pct = (val / denom) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={row.id}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: isFsaOver ? '#c96a61' : row.color,
                  }}
                  className="h-full border-r border-[#131314] last:border-r-0 transition-all duration-300"
                  title={`${row.title}: ${formatEuro(val)}`}
                />
              );
            })}
          </div>

          {isFsaOver && (
            <CompactWarningBanner
              tone="caution"
              summary={`Freistellungs-Limit um ${formatEuro(fsaDiff)} überschritten`}
            >
              Deine verteilten Aufträge liegen um{' '}
              <strong>{formatEuro(fsaDiff)}</strong> über den erlaubten{' '}
              {formatEuro(allowanceTotal)}. Alle Banken melden tatsächlich
              freigestellte Erträge elektronisch an das Bundeszentralamt für
              Steuern (BZSt) – reduziere die Summe rechtzeitig vor Jahresende.
            </CompactWarningBanner>
          )}
        </div>

        {/* Mobil (< lg): 4 Kontenzeilen in 1 gemeinsamen divide-y-Block */}
        <div className="lg:hidden print:hidden rounded-xl border border-white/[0.08] bg-[#161514] divide-y divide-white/[0.07] text-xs">
          {FSA_ROW_META.map((row) => {
            const compactNeed =
              row.id === 'tagesgeld'
                ? `ca. ${formatEuro(suggestedCashInterestEuro)}`
                : row.id === 'depotA'
                  ? `ca. ${formatEuro(suggestedVorabAfterTfsEuro)}`
                  : row.id === 'depotB'
                    ? isSplitActive
                      ? 'Split-Reserve'
                      : 'Optional Zweit-Depot'
                    : `ca. ${formatEuro(estStocksDivPuffer)}`;

            return (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                    />
                    <label
                      htmlFor={`fsa-input-mob-${row.id}`}
                      className="text-[11.5px] font-semibold text-[#efe7dd] leading-tight"
                    >
                      {row.title}
                    </label>
                    <span className="shrink-0">
                      <InfoTooltip title={row.title} text={row.tooltip} />
                    </span>
                  </div>
                  <p className="pl-3 text-[11px] text-[#e0937a]/90 tabular-nums leading-snug">
                    {compactNeed}
                  </p>
                </div>

                <div className="w-[96px] sm:w-[104px] shrink-0">
                  <FormattedEuroInput
                    id={`fsa-input-mob-${row.id}`}
                    ariaLabel={`Freistellungsauftrag für ${row.title} in Euro`}
                    value={fsaMap[row.id]}
                    min={0}
                    max={10_000}
                    alignRight
                    onChange={(val) => handleUpdateFsaBucket(row.id, val)}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop (lg+ & Print): 4 editierbare Verteilungs-Karten (mit genau 1 (i) pro Zeile!) */}
        <div className="hidden lg:grid print:grid lg:grid-cols-4 gap-3.5 text-xs">
          {FSA_ROW_META.map((row) => {
            const suggestionLabel =
              row.id === 'tagesgeld'
                ? `Zins-Bedarf (Fundament): ca. ${formatEuro(suggestedCashInterestEuro)}`
                : row.id === 'depotA'
                  ? `Vorabpauschale: ca. ${formatEuro(suggestedVorabAfterTfsEuro)}`
                  : row.id === 'depotB'
                    ? isSplitActive
                      ? 'Zweit-/Split-Depot Reserve'
                      : 'Optional bei Zweit-Depot'
                    : `Dividenden-Puffer: ca. ${formatEuro(estStocksDivPuffer)}`;

            return (
              <div
                key={row.id}
                className={`${SURFACE_DATA} p-3.5 flex flex-col justify-between space-y-2.5`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <label
                      htmlFor={`fsa-input-${row.id}`}
                      className="flex min-w-0 items-center gap-1.5 font-semibold text-[#efe7dd] leading-snug"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="leading-snug">{row.title}</span>
                    </label>
                    <InfoTooltip title={row.title} text={row.tooltip} />
                  </div>
                  <p className="text-[11px] text-[#e0937a]/90 tabular-nums leading-snug">
                    {suggestionLabel}
                  </p>
                </div>

                <FormattedEuroInput
                  id={`fsa-input-${row.id}`}
                  ariaLabel={`Freistellungsauftrag für ${row.title} in Euro`}
                  value={fsaMap[row.id]}
                  min={0}
                  max={10_000}
                  onChange={(val) => handleUpdateFsaBucket(row.id, val)}
                />
              </div>
            );
          })}
        </div>

        {/* Mobil (< lg): Zins-Schätzung & Ehegatten-Verrechnung hinter 1 ruhige Zeile eingeklappt */}
        <div className="lg:hidden print:hidden border-t border-white/[0.07] pt-2">
          <button
            type="button"
            aria-expanded={fsaHintsOpenMobile}
            onClick={() => setFsaHintsOpenMobile((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11.5px] font-medium text-[#efe7dd]/70 hover:text-[#e0937a] transition cursor-pointer"
          >
            <span>Hinweise: Zins-Schätzung &amp; Ehegatten-Verrechnung</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a]/80 transition-transform ${
                fsaHintsOpenMobile ? 'rotate-180' : ''
              }`}
            />
          </button>
          {fsaHintsOpenMobile && (
            <div className="mt-1.5 space-y-2 pb-1 text-[11px] leading-relaxed text-[#efe7dd]/65 tabular-nums">
              <p className="rounded-xl border border-white/[0.07] bg-[#121110] px-3 py-2">
                <strong className="text-[#efe7dd]/85">Transparenz zur Zins-Schätzung:</strong>{' '}
                Der Wert <strong className="text-[#efe7dd]">ca.&nbsp;{formatEuro(suggestedCashInterestEuro)}</strong> stammt direkt aus deinen Rücklagen im Tab <em>Fundament</em> (Notgroschen &amp; Investitions-Reserve multipliziert mit ihrem jeweiligen Zinssatz — ohne pauschalen Zins-Aufschlag auf unverzinste 0-%-Konten). Du kannst jedes Feld oben jederzeit frei überschreiben.
              </p>
              <p className="px-0.5">
                <strong className="text-[#efe7dd]/85">
                  Ehegatten-übergreifende Verlustverrechnung:
                </strong>{' '}
                Erteilen Ehepaare einer Bank einen <em>gemeinsamen</em>{' '}
                Freistellungsauftrag (auch über 0&nbsp;€ möglich!), verrechnet die Bank
                am Jahresende Gewinne des einen Partners automatisch mit offenen
                Verlusttöpfen des anderen Partners (§&nbsp;43a Abs.&nbsp;3 Satz&nbsp;2 EStG).
              </p>
            </div>
          )}
        </div>

        {/* Desktop (lg+ & Print): Transparente Herleitungs-Zeile & Ehegatten-Hinweis */}
        <p className="hidden lg:block print:block rounded-xl border border-white/[0.07] bg-[#121110] px-3.5 py-2 text-[11px] leading-relaxed text-[#efe7dd]/65 tabular-nums">
          <strong className="text-[#efe7dd]/85">Transparenz zur Zins-Schätzung:</strong>{' '}
          Der Wert <strong className="text-[#efe7dd]">ca.&nbsp;{formatEuro(suggestedCashInterestEuro)}</strong> stammt direkt aus deinen Rücklagen im Tab <em>Fundament</em> (Notgroschen &amp; Investitions-Reserve multipliziert mit ihrem jeweiligen Zinssatz — ohne pauschalen Zins-Aufschlag auf unverzinste 0-%-Konten). Du kannst jedes Feld oben jederzeit frei überschreiben.
        </p>

        <p className="hidden lg:block print:block text-[11.5px] leading-relaxed text-[#efe7dd]/65">
          <strong className="text-[#efe7dd]/85">
            Ehegatten-übergreifende Verlustverrechnung:
          </strong>{' '}
          Erteilen Ehepaare einer Bank einen <em>gemeinsamen</em>{' '}
          Freistellungsauftrag (auch über 0&nbsp;€ möglich!), verrechnet die Bank
          am Jahresende Gewinne des einen Partners automatisch mit offenen
          Verlusttöpfen des anderen Partners (§&nbsp;43a Abs.&nbsp;3 Satz&nbsp;2 EStG).
        </p>
      </div>

      {/* ======================== 2. KLARTEXT-MATRIX: DIE 3 GETRENNTEN VERLUSTTÖPFE ======================== */}
      <div className={`wb-card ${SURFACE_STAGE} p-4 sm:p-5 lg:p-6 space-y-4 lg:space-y-5`}>
        {/* Mobil (< lg): Schlanker Hub-Accordion-Header mit Live-Ergebnis */}
        <button
          type="button"
          aria-expanded={mobilePotsOpen}
          onClick={() => setMobilePotsOpen((prev) => !prev)}
          className={`lg:hidden print:hidden flex min-h-[56px] w-full items-center justify-between gap-3 text-left cursor-pointer ${
            mobilePotsOpen ? 'border-b border-white/[0.09] pb-3' : ''
          }`}
        >
          <div className="min-w-0 space-y-0.5">
            <span className="block text-sm font-semibold text-[#efe7dd] leading-snug">
              Verlusttöpfe &amp; Simulator
            </span>
            <span className="block text-[11.5px] text-[#d8a47f] tabular-nums leading-snug">
              Aktien isoliert · Sim.{' '}
              {potSim.extraTaxTodayEuro > 0
                ? `+${formatEuro(potSim.extraTaxTodayEuro)}`
                : formatEuro(potSim.extraTaxTodayEuro)}{' '}
              Mehrsteuer
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#efe7dd]/60 transition-transform ${
              mobilePotsOpen ? 'rotate-180 text-[#e0937a]' : ''
            }`}
          />
        </button>

        <div className={`${mobilePotsOpen ? 'block' : 'hidden lg:block'} print:block space-y-4 lg:space-y-5`}>
        {/* Mobil (< lg): kurze §-Zeile mit inline (i) */}
        <div className="lg:hidden print:hidden flex items-center gap-1.5 text-[11px] font-medium text-[#e0937a]">
          <span>Die 3 getrennten Verlusttöpfe (§&nbsp;20 Abs.&nbsp;6 EStG)</span>
          <InfoTooltip
            title="Warum trennt die Bank Verlusttöpfe?"
            text="Deutsche Broker führen getrennte Verlustverrechnungstöpfe. Der häufigste Denkfehler: Verluste aus Einzelaktien dürfen gesetzlich niemals mit ETF-Gewinnen, Dividenden oder Tagesgeldzinsen verrechnet werden!"
          />
        </div>

        {/* Desktop (lg+ & Print): Original-Header mit inline (i) direkt neben Titel */}
        <div className="hidden lg:block print:block space-y-1 border-b border-white/[0.09] pb-4">
          <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            § 20 Abs. 6 EStG · Was darf mit was verrechnet werden?
          </p>
          <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd] leading-snug">
            Die 3 getrennten Verlusttöpfe im{' '}
            <span className="whitespace-nowrap">
              Überblick
              <span className="inline-flex align-middle ml-1.5">
                <InfoTooltip
                  title="Warum trennt die Bank Verlusttöpfe?"
                  text="Deutsche Broker führen getrennte Verlustverrechnungstöpfe. Der häufigste Denkfehler: Verluste aus Einzelaktien dürfen gesetzlich niemals mit ETF-Gewinnen, Dividenden oder Tagesgeldzinsen verrechnet werden!"
                />
              </span>
            </span>
          </h3>
          <p className="wb-print-muted text-xs text-[#efe7dd]/65">
            Verluste mindern deine Steuerlast vor dem Sparer-Pauschbetrag – aber streng getrennt nach Topf-Regeln.
          </p>
        </div>

        {/* Mobil (< lg): Kompakte 3-Spalten-Verrechnungs-Matrix */}
        <div className="lg:hidden print:hidden space-y-2.5 text-xs">
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#121110]">
            <div className="grid grid-cols-[1.45fr_0.9fr_0.85fr] items-center border-b border-white/[0.08] bg-white/[0.025] px-3 py-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              <span>Gewinn-Art</span>
              <span className="text-center text-[#e0937a]">Aktien-Topf</span>
              <span className="text-center text-[#7ab093]">Sonstiger</span>
            </div>
            <div className="divide-y divide-white/[0.06]">
              {[
                { label: 'Einzelaktien-Gewinne', stockOk: true, otherOk: true },
                { label: 'ETFs / Vorabpauschale', stockOk: false, otherOk: true },
                { label: 'Dividenden & Zinsen', stockOk: false, otherOk: true },
              ].map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-[1.45fr_0.9fr_0.85fr] items-center px-3 py-2.5 gap-1.5"
                >
                  <span className="text-[11.5px] font-medium text-[#efe7dd]/85 leading-snug">
                    {row.label}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center gap-0.5 text-[11px] font-bold ${
                      row.stockOk ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                    }`}
                  >
                    {row.stockOk ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    ) : (
                      <X className="h-3.5 w-3.5 stroke-[2.5]" />
                    )}
                    <span>{row.stockOk ? 'Ja' : 'Nein'}</span>
                  </span>
                  <span
                    className={`inline-flex items-center justify-center gap-0.5 text-[11px] font-bold ${
                      row.otherOk ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>Ja</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#121110] divide-y divide-white/[0.07]">
            <div>
              <button
                type="button"
                aria-expanded={bverfgOpenMobile}
                onClick={() => setBverfgOpenMobile((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 text-left text-[11.5px] font-medium text-[#d8a47f] cursor-pointer"
              >
                <span>BVerfG 2 BvL 3/21 (Frist 31.12.2027)</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    bverfgOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {bverfgOpenMobile && (
                <p className="px-3 pb-3 text-[11px] leading-relaxed text-[#efe7dd]/70">
                  Die Verlustverrechnungsbeschränkung für Aktien ist{' '}
                  <strong>mit Art.&nbsp;3 Abs.&nbsp;1&nbsp;GG unvereinbar (verfassungswidrig)</strong>{' '}
                  (Beschluss vom 17.11.2026, PM vom 08.12.2026). Der Gesetzgeber muss bis spätestens{' '}
                  <strong>31.12.2027</strong> eine Neuregelung treffen —{' '}
                  <strong>bis dahin (längstens bis 31.12.2027) bleiben die getrennten Topf-Regeln weiter anwendbar!</strong>
                </p>
              )}
            </div>

            <div>
              <button
                type="button"
                aria-expanded={termingeschOpenMobile}
                onClick={() => setTermingeschOpenMobile((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 text-left text-[11.5px] font-medium text-[#efe7dd]/80 cursor-pointer"
              >
                <span>Topf 3 · Termingeschäfte (geänderte Rechtslage)</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#d8a47f] transition-transform ${
                    termingeschOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {termingeschOpenMobile && (
                <div className="space-y-1.5 px-3 pb-3 text-[11px] leading-relaxed text-[#efe7dd]/70">
                  <p>
                    <strong className="text-[#d8a47f]">Geänderte Rechtslage:</strong>{' '}
                    Die früheren starren Verrechnungsgrenzen für Termingeschäfte (Optionen, Futures, CFDs) wurden vom Gesetzgeber aufgehoben.
                  </p>
                  <p className="text-[#efe7dd]/60">
                    Da Broker-Abrechnungssysteme und Übergangsregeln (insb. bei Auslandsbrokern oder wertlosen Ausbuchungen) variieren können, Details stets in der Jahressteuerbescheinigung bzw. mit Steuerberater prüfen.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Desktop (lg+ & Print): 3-Spalten-Ampel-Matrix */}
        <div className="hidden lg:grid print:grid grid-cols-1 lg:grid-cols-3 gap-3.5 text-xs">
          {/* Spalte 1: Aktien-Verlusttopf */}
          <div className={`${SURFACE_DATA} p-4 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-[#e0937a]">
                Topf 1 · Streng isoliert
              </span>
            </div>
            <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Aktien-Verlusttopf
            </h4>
            <p className="text-[11.5px] text-[#efe7dd]/65 leading-relaxed">
              Enthält ausschließlich realisierte Kursverluste aus dem Verkauf einzelner Aktien.
            </p>

            <div className="space-y-2 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#efe7dd]/80">Mit Einzelaktien-Gewinnen?</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_POSITIVE.pill}`}
                >
                  <Check className="h-3 w-3 stroke-[2.5]" />
                  <span>Ja</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#efe7dd]/80">
                  Mit ETFs / Vorabpauschale?
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_CAUTION.pill}`}
                >
                  <X className="h-3 w-3 stroke-[2.5]" />
                  <span>Nein</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#efe7dd]/80">
                  Mit Dividenden &amp; Zinsen?
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_CAUTION.pill}`}
                >
                  <X className="h-3 w-3 stroke-[2.5]" />
                  <span>Nein</span>
                </span>
              </div>
            </div>

            <CompactWarningBanner
              tone="hint"
              summary="BVerfG-Urteil 2 BvL 3/21: Übergangsfrist bis 31.12.2027"
            >
              Die Verlustverrechnungsbeschränkung für Aktien ist{' '}
              <strong>mit Art.&nbsp;3 Abs.&nbsp;1&nbsp;GG unvereinbar (verfassungswidrig)</strong>{' '}
              (Beschluss vom 17.11.2026, PM vom 08.12.2026). Der Gesetzgeber muss bis spätestens{' '}
              <strong>31.12.2027</strong> eine Neuregelung treffen —{' '}
              <strong>bis dahin (längstens bis 31.12.2027) bleiben die getrennten Topf-Regeln weiter anwendbar!</strong>
            </CompactWarningBanner>
          </div>

          {/* Spalte 2: Sonstiger Verlusttopf */}
          <div className={`${SURFACE_DATA} ${STATUS_POSITIVE.border} p-4 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${STATUS_POSITIVE.pill}`}
              >
                Topf 2 · Universal-Topf
              </span>
            </div>
            <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Sonstiger Verlusttopf
            </h4>
            <p className="text-[11.5px] text-[#efe7dd]/65 leading-relaxed">
              Enthält realisierte Verluste aus ETFs, Investmentfonds, Anleihen, Zertifikaten und gezahlten Stückzinsen.
            </p>

            <div className="space-y-2 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#efe7dd]/80">
                  Mit ETF-Gewinnen &amp; Vorabpauschale?
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_POSITIVE.pill}`}
                >
                  <Check className="h-3 w-3 stroke-[2.5]" />
                  <span>Ja</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#efe7dd]/80">
                  Mit Dividenden &amp; Tagesgeldzinsen?
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_POSITIVE.pill}`}
                >
                  <Check className="h-3 w-3 stroke-[2.5]" />
                  <span>Ja</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#efe7dd]/80">
                  Mit Einzelaktien-Gewinnen?
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_POSITIVE.pill}`}
                >
                  <Check className="h-3 w-3 stroke-[2.5]" />
                  <span>Ja</span>
                </span>
              </div>
            </div>
          </div>

          {/* Spalte 3: Termingeschäfte */}
          <div className={`${SURFACE_DATA} ${STATUS_HINT.border} p-4 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${STATUS_HINT.pill}`}
              >
                Topf 3 · Sonderbereich
              </span>
            </div>
            <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Termingeschäfte
            </h4>
            <p className="text-[11.5px] text-[#efe7dd]/65 leading-relaxed">
              Optionen, Futures, CFDs sowie besondere Ausbuchungs- und Ausfalltatbestände.
            </p>

            <div className="space-y-2 border-t border-white/[0.08] pt-3 text-[11.5px] leading-relaxed text-[#efe7dd]/75">
              <p>
                <strong className="text-[#d8a47f]">Geänderte Rechtslage:</strong>{' '}
                Die früheren starren Verrechnungsgrenzen für Termingeschäfte wurden vom Gesetzgeber aufgehoben.
              </p>
              <p className="text-[#efe7dd]/60">
                Da Broker-Abrechnungssysteme und Übergangsregeln (insb. bei Auslandsbrokern oder wertlosen Ausbuchungen) variieren können, Details stets in der Jahressteuerbescheinigung bzw. mit Steuerberater prüfen.
              </p>
            </div>
          </div>
        </div>

        {/* Mobil (< lg): Mini-Simulator eingeklappt + grid-cols-2 Vergleich */}
        <div className="lg:hidden print:hidden rounded-xl border border-white/[0.08] bg-[#131314] tabular-nums">
          <button
            type="button"
            aria-expanded={potSimOpenMobile}
            onClick={() => setPotSimOpenMobile((prev) => !prev)}
            className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-[#efe7dd] cursor-pointer"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#c96a61]" />
              <span className="truncate">
                Topf-Trennungs-Simulator · ca.{' '}
                {potSim.extraTaxTodayEuro > 0
                  ? `+${formatEuro(potSim.extraTaxTodayEuro)}`
                  : formatEuro(potSim.extraTaxTodayEuro)}{' '}
                Mehrsteuer
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#efe7dd]/60 transition-transform ${
                potSimOpenMobile ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </button>

          {potSimOpenMobile && (
            <div className="space-y-3 border-t border-white/[0.07] px-3 py-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="pot-stock-loss-mob"
                    className="block text-[11px] font-medium text-[#efe7dd]/75"
                  >
                    Aktienverlust
                  </label>
                  <FormattedEuroInput
                    id="pot-stock-loss-mob"
                    ariaLabel="Realisierter Aktienverlust in Euro"
                    value={potStockLossEuro}
                    min={0}
                    max={1_000_000}
                    onChange={setPotStockLossEuro}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="pot-etf-gain-mob"
                    className="block text-[11px] font-medium text-[#efe7dd]/75"
                  >
                    ETF-Gewinn (n. Teilfr.)
                  </label>
                  <FormattedEuroInput
                    id="pot-etf-gain-mob"
                    ariaLabel="Realisierter ETF-Gewinn nach Teilfreistellung in Euro"
                    value={potEtfGainEuro}
                    min={0}
                    max={1_000_000}
                    onChange={setPotEtfGainEuro}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="pot-stock-gain-mob"
                  className="block text-[11px] font-medium text-[#efe7dd]/75"
                >
                  Aktiengewinn
                </label>
                <FormattedEuroInput
                  id="pot-stock-gain-mob"
                  ariaLabel="Realisierter Aktiengewinn in Euro"
                  value={potStockGainEuro}
                  min={0}
                  max={1_000_000}
                  onChange={setPotStockGainEuro}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className={`rounded-xl border p-2.5 ${STATUS_CAUTION.border} bg-[#c96a61]/[0.07]`}>
                  <span className="block text-[10.5px] text-[#efe7dd]/70">Topf-Trennung</span>
                  <strong className="text-sm text-[#efe7dd]">
                    ca. {formatEuro(potSim.actualTaxEuro)}
                  </strong>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#121110] p-2.5">
                  <span className="block text-[10.5px] text-[#efe7dd]/70">Verrechnet</span>
                  <strong className="text-sm text-[#efe7dd]">
                    ca. {formatEuro(potSim.compareAsStockTaxEuro)}
                  </strong>
                </div>
              </div>

              <div className="space-y-1 text-[11px]">
                <p
                  className={`font-semibold ${
                    potSim.extraTaxTodayEuro > 0 ? STATUS_CAUTION.text : STATUS_POSITIVE.text
                  }`}
                >
                  Mehrsteuer: ca.{' '}
                  {potSim.extraTaxTodayEuro > 0
                    ? `+${formatEuro(potSim.extraTaxTodayEuro)}`
                    : formatEuro(potSim.extraTaxTodayEuro)}
                  {potSim.remainingStockLoss > 0
                    ? ` · ${formatEuro(potSim.remainingStockLoss)} bleiben im Aktien-Topf`
                    : ''}
                </p>
                <p className="text-[#efe7dd]/60">
                  1.000&nbsp;€ ETF-Verlust = 700&nbsp;€ im sonstigen Topf
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Desktop (lg+ & Print): Interaktiver Mini-Simulator */}
        <div className={`hidden lg:block print:block ${SURFACE_LEDGER} p-4 sm:p-5 space-y-4 tabular-nums`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#c96a61]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#efe7dd]">
                Was kostet die Topf-Trennung? (Mini-Simulator)
              </h4>
              <InfoTooltip
                title="Echte Auswirkung isolierter Verlusttöpfe"
                text="Testet live, wie viel Steuer du heute trotz Aktienverlust zahlen musst, wenn dein Gewinn aus einem Aktien-ETF (30 % Teilfreistellung) statt aus einer Einzelaktie stammt."
              />
            </div>
            <span className="text-[11px] text-[#efe7dd]/55">
              Steuersatz: {kistPct === 0 ? formatPercent(potSim.combinedRatePct, 3, 3) : formatPercent(potSim.combinedRatePct, 2, 2)} ({kistPct}&nbsp;% KiSt)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-1">
              <label
                htmlFor="pot-stock-loss"
                className="block text-[11px] font-medium text-[#efe7dd]/75"
              >
                Aktienverlust (€)
              </label>
              <FormattedEuroInput
                id="pot-stock-loss"
                ariaLabel="Realisierter Aktienverlust in Euro"
                value={potStockLossEuro}
                min={0}
                max={1_000_000}
                onChange={setPotStockLossEuro}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="pot-etf-gain"
                className="block text-[11px] font-medium text-[#efe7dd]/75"
              >
                ETF-Gewinn (€ · 30&nbsp;% Teilfr.)
              </label>
              <FormattedEuroInput
                id="pot-etf-gain"
                ariaLabel="Realisierter ETF-Gewinn in Euro"
                value={potEtfGainEuro}
                min={0}
                max={1_000_000}
                onChange={setPotEtfGainEuro}
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="pot-stock-gain"
                className="block text-[11px] font-medium text-[#efe7dd]/75"
              >
                Aktiengewinn (€)
              </label>
              <FormattedEuroInput
                id="pot-stock-gain"
                ariaLabel="Realisierter Aktiengewinn in Euro"
                value={potStockGainEuro}
                min={0}
                max={1_000_000}
                onChange={setPotStockGainEuro}
              />
            </div>
          </div>

          <div
            className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
              potSim.remainingStockLoss > 0 && potSim.etfGain > 0
                ? STATUS_CAUTION.box
                : STATUS_POSITIVE.box
            }`}
          >
            <p>
              Mit{' '}
              <strong>&minus;{formatEuro(potSim.stockLoss)} Aktienverlust</strong>{' '}
              und{' '}
              <strong>+{formatEuro(potSim.etfGain)} ETF-Gewinn</strong>
              {potSim.stockGain > 0 && (
                <>
                  {' '}
                  sowie <strong>+{formatEuro(potSim.stockGain)} Aktiengewinn</strong>
                </>
              )}{' '}
              zahlst du{' '}
              <strong>ca. {formatEuro(potSim.actualTaxEuro)}</strong> Steuer statt{' '}
              <strong>ca. {formatEuro(potSim.compareAsStockTaxEuro)}</strong> bei
              gleich hohem Aktiengewinn ({formatEuro(potSim.etfGain)}) — deine{' '}
              <strong>&minus;{formatEuro(potSim.remainingStockLoss)}</strong>{' '}
              bleiben im Aktien-Verlusttopf liegen!
            </p>
            <p className="mt-1.5 text-[11px] text-[#efe7dd]/70">
              Auch bei ETF-<strong>Verlusten</strong> gilt die 30-%-Teilfreistellung (1.000&nbsp;€ ETF-Verlust ergeben 700&nbsp;€ im sonstigen Verlusttopf).
            </p>
          </div>
        </div>

        {/* Prominenter Stichtag-Hinweis 15. Dezember */}
        <CompactWarningBanner
          tone="hint"
          summary="Stichtag 15. Dezember: Verlustbescheinigung beantragen"
        >
          Willst du Verluste bei Broker&nbsp;A mit Gewinnen bei Broker&nbsp;B über
          die Steuererklärung (Anlage&nbsp;KAP) verrechnen? Beantrage bis
          spätestens <strong>15.&nbsp;Dezember</strong> eine{' '}
          <strong>Verlustbescheinigung</strong> (§&nbsp;43a Abs.&nbsp;3 EStG) – sonst bleiben sie im Topf bei
          Broker&nbsp;A liegen und werden dort automatisch ins Folgejahr
          vorgetragen!
        </CompactWarningBanner>
        </div>
      </div>

      {/* ======================== 3. ZWEI SPEZIAL-RECHNER NEBENEINANDER ======================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4">
        {/* A) Günstigerprüfung & NV-Check (§ 32d Abs. 6 EStG) */}
        <div className={`wb-card ${SURFACE_CONTROL} p-4 sm:p-5 lg:p-6 flex flex-col justify-between space-y-4`}>
          {/* Mobil (< lg): Schlanker Hub-Accordion-Header mit Live-Ergebnis */}
          <button
            type="button"
            aria-expanded={mobileGuenstOpen}
            onClick={() => setMobileGuenstOpen((prev) => !prev)}
            className={`lg:hidden print:hidden flex min-h-[56px] w-full items-center justify-between gap-3 text-left cursor-pointer ${
              mobileGuenstOpen ? 'border-b border-white/[0.09] pb-3' : ''
            }`}
          >
            <div className="min-w-0 space-y-0.5">
              <span className="block text-sm font-semibold text-[#efe7dd] leading-snug">
                Günstigerprüfung &amp; NV-Check
              </span>
              <span
                className={`block text-[11.5px] tabular-nums leading-snug ${
                  guenstSim.isEligibleForNv || guenstSim.isPersonalCheaper
                    ? STATUS_POSITIVE.text
                    : STATUS_HINT.text
                }`}
              >
                {guenstSim.isEligibleForNv
                  ? 'NV möglich · 0\u00a0€ Steuer'
                  : guenstSim.isPersonalCheaper
                    ? `ESt günstig · ca. +${formatEuro(Math.max(0, guenstSim.savingsEuro))}`
                    : 'Abgeltungsst. günstig'}
              </span>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#efe7dd]/60 transition-transform ${
                mobileGuenstOpen ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </button>

          <div className={`${mobileGuenstOpen ? 'flex flex-col flex-1 justify-between space-y-4' : 'hidden lg:flex lg:flex-col lg:flex-1 lg:justify-between lg:space-y-4'} print:flex print:flex-col print:space-y-4`}>
          <div className="space-y-4">
            <div className="space-y-1 lg:border-b lg:border-white/[0.09] lg:pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="wb-print-accent hidden lg:block print:block text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  § 32d Abs. 6 &amp; § 32a EStG · Tarif 2026
                </p>
                {/* Grundtarif / Splittingtarif Toggle */}
                <div className="wb-no-print inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleToggleGuenstTariff(false)}
                    className={`min-h-[44px] rounded-lg px-2.5 font-semibold transition cursor-pointer ${
                      !guenstIsSplitting
                        ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Grundtarif
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleGuenstTariff(true)}
                    className={`min-h-[44px] rounded-lg px-2.5 font-semibold transition cursor-pointer ${
                      guenstIsSplitting
                        ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Splitting
                  </button>
                </div>
                <span className="lg:hidden print:hidden inline-flex items-center">
                  <InfoTooltip
                    title="Günstigerprüfung in der Anlage KAP"
                    text="Berechnet exakt nach § 32a EStG (Tarif 2026) die Differenz ESt(zvE + steuerpfl. KapErtrag) − ESt(zvE). Ist dein persönlicher Steuersatz günstiger als die Abgeltungsteuer, erstattet das Finanzamt die Differenz automatisch!"
                  />
                </span>
              </div>
              <h3 className="wb-print-ink hidden lg:block print:block font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd] leading-snug">
                Günstigerprüfung &amp; NV-Check
                <span className="inline-flex align-middle ml-1.5">
                  <InfoTooltip
                    title="Günstigerprüfung in der Anlage KAP"
                    text="Berechnet exakt nach § 32a EStG (Tarif 2026) die Differenz ESt(zvE + steuerpfl. KapErtrag) − ESt(zvE). Ist dein persönlicher Steuersatz günstiger als die Abgeltungsteuer, erstattet das Finanzamt die Differenz automatisch!"
                  />
                </span>
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5 lg:gap-3.5 text-xs">
              {/* zvE ohne Kapitalerträge */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="guenst-income"
                    className="text-[11px] font-medium text-[#efe7dd]/75 leading-tight"
                  >
                    <span className="lg:hidden">zvE (€/J.)</span>
                    <span className="hidden lg:inline">Zu versteuerndes Einkommen (€/J.)</span>
                  </label>
                  <InfoTooltip
                    title="Einkommen ohne Kapitalerträge"
                    text="Dein geschätztes jährliches zu versteuerndes Einkommen (Brutto abzüglich Werbungskosten, Sozialabgaben & Sonderausgaben) ohne Kapitalerträge."
                  />
                </div>
                <FormattedEuroInput
                  id="guenst-income"
                  ariaLabel="Geschätztes zu versteuerndes Einkommen ohne Kapitalerträge pro Jahr"
                  value={rulesState.guenstIncome}
                  min={0}
                  max={500_000}
                  onChange={handleIncomeChange}
                />
              </div>

              {/* Kapitalertrag nach Teilfreistellung */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="guenst-capgain"
                    className="text-[11px] font-medium text-[#efe7dd]/75 leading-tight"
                  >
                    <span className="lg:hidden">Kapitalertrag (n. Teilfr.)</span>
                    <span className="hidden lg:inline">Kapitalertrag nach Teilfr. (€/J.)</span>
                  </label>
                  <InfoTooltip
                    title="Kapitalerträge nach Teilfreistellung"
                    text={`Deine gesamten steuerrelevanten Kapitalerträge des Jahres nach Teilfreistellung (vor Abzug des Pauschbetrags von ${formatEuro(allowanceTotal)}).`}
                  />
                </div>
                <FormattedEuroInput
                  id="guenst-capgain"
                  ariaLabel="Kapitalertrag nach Teilfreistellung pro Jahr"
                  value={guenstCapGainAfterTfsEuro}
                  min={0}
                  max={1_000_000}
                  onChange={setGuenstCapGainAfterTfsEuro}
                />
              </div>

              {/* Mobil (< lg): Tarif-Details & Grundfreibetrag klappbar */}
              <div className="col-span-2 lg:hidden print:hidden border-t border-white/[0.07] pt-1">
                <button
                  type="button"
                  aria-expanded={guenstTariffOpenMobile}
                  onClick={() => setGuenstTariffOpenMobile((prev) => !prev)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11.5px] font-medium text-[#efe7dd]/75 cursor-pointer"
                >
                  <span>Tarif-Details &amp; Grundfreibetrag ({formatEuro(guenstBasicAllowanceEuro)})</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#e0937a]/80 transition-transform ${
                      guenstTariffOpenMobile ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Editierbarer Grundfreibetrag-Richtwert */}
              <div className={`space-y-1.5 col-span-2 ${guenstTariffOpenMobile ? 'block' : 'hidden lg:block'} print:block`}>
                <div className="flex items-center justify-between gap-1.5">
                  <label
                    htmlFor="guenst-basic-allowance"
                    className="text-[11px] font-medium text-[#efe7dd]/75"
                  >
                    Grundfreibetrag ({guenstIsSplitting ? 'Splittingtarif' : 'Grundtarif'} 2026)
                  </label>
                  <InfoTooltip
                    title="Grundfreibetrag (amtlich 2026)"
                    text="2025: 12.096 € · amtlich 2026: 12.348 € (Splittingtarif: 24.696 €) — für ältere oder künftige Jahre frei editierbar."
                  />
                </div>
                <FormattedEuroInput
                  id="guenst-basic-allowance"
                  ariaLabel="Grundfreibetrag-Richtwert in Euro"
                  value={guenstBasicAllowanceEuro}
                  min={0}
                  max={100_000}
                  onChange={setGuenstBasicAllowanceEuro}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                  <span className="text-[#d8a47f]">
                    Amtlich 2026 (12.348&nbsp;€ Einzeln / 24.696&nbsp;€ Splitting) — für andere Jahre editierbar
                  </span>
                  <button
                    type="button"
                    onClick={() => setGuenstManualOverride((prev) => !prev)}
                    className="wb-no-print inline-flex min-h-[44px] items-center rounded-lg px-1 text-[#e0937a] underline underline-offset-2 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    {guenstManualOverride
                      ? 'Zurück zu § 32a EStG Automatik'
                      : 'Satz manuell überschreiben'}
                  </button>
                </div>
              </div>

              {/* Optionaler manueller Override-Slider */}
              {guenstManualOverride && (
                <div className={`col-span-2 ${guenstTariffOpenMobile ? 'block' : 'hidden lg:block'} print:block space-y-1.5 rounded-xl border border-white/[0.08] bg-[#121110] p-3`}>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-[#efe7dd]/80 tabular-nums">
                      Manueller Steuersatz (Override):{' '}
                      <strong className="text-[#e0937a]">
                        {formatPercent(guenstManualRatePct, 1, 1)}
                      </strong>
                    </span>
                    <InfoTooltip
                      title="Manuelle Überschreibung"
                      text="Nur nutzen, wenn du deinen individuellen Differenzsteuersatz (z. B. aus deinem Steuerprogramm inkl. Progressionsvorbehalt) exakt kennst."
                    />
                  </div>
                  <div className="flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#0b0b0b] px-3">
                    <input
                      type="range"
                      min={0}
                      max={45}
                      step={0.5}
                      aria-label="Manueller Steuersatz Override in Prozent"
                      value={guenstManualRatePct}
                      onChange={(e) =>
                        setGuenstManualRatePct(Number(e.target.value))
                      }
                      className="wb-slider"
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(guenstManualRatePct / 45) * 100}%, #222222 ${(guenstManualRatePct / 45) * 100}%, #222222 100%)`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Schnellwahl-Szenarien */}
            <div className="wb-no-print grid grid-cols-3 gap-1.5">
              {[
                { label: 'Studium / 0 €', shortLabel: 'Studium', inc: 0 },
                { label: 'Teilzeit / Rente', shortLabel: 'Teilzeit', inc: 18_000 },
                { label: 'Vollzeit', shortLabel: 'Vollzeit', inc: 48_000 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleIncomeChange(preset.inc)}
                  className={`min-h-[44px] rounded-xl border px-2 text-[11px] font-semibold transition cursor-pointer ${
                    Math.round(rulesState.guenstIncome) === preset.inc
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="lg:hidden">{preset.shortLabel}</span>
                  <span className="hidden lg:inline">{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Vergleichs-Ergebnis */}
          <div className={`${SURFACE_DATA} p-4 space-y-2.5 tabular-nums`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#efe7dd]/65">
                {guenstManualOverride
                  ? 'Manueller Vergleich'
                  : `§\u00a032a\u00a0EStG ${guenstIsSplitting ? 'Splitting' : 'Grundtarif'}`}{' '}
                (nach {formatEuro(allowanceTotal)} Pauschbetrag):
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  guenstSim.isEligibleForNv || guenstSim.isPersonalCheaper
                    ? STATUS_POSITIVE.pill
                    : STATUS_HINT.pill
                }`}
              >
                {guenstSim.isEligibleForNv
                  ? 'NV-Bescheinigung / 0 € Steuer möglich ✓'
                  : guenstSim.isPersonalCheaper
                    ? `ESt-Tarif günstiger (ca. +${formatEuro(Math.max(0, guenstSim.savingsEuro))} Vorteil)`
                    : 'Abgeltungsteuer deckelt günstiger'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-white/[0.07] bg-[#121110] p-3">
                <span className="text-[10.5px] text-[#efe7dd]/60">
                  Abgeltungsteuer ({kistPct === 0 ? formatPercent(guenstSim.abgeltungRatePct, 3, 3) : formatPercent(guenstSim.abgeltungRatePct, 2, 2)})
                </span>
                <p className="mt-0.5 text-base font-bold text-[#efe7dd]">
                  ca. {formatEuro(guenstSim.abgeltungTaxRounded)}
                </p>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  guenstSim.isPersonalCheaper
                    ? `${STATUS_POSITIVE.border} bg-[#7ab093]/[0.06]`
                    : 'border-white/[0.07] bg-[#121110]'
                }`}
              >
                <span className="text-[10.5px] text-[#efe7dd]/60">
                  Einkommensteuer (eff. Differenzsatz ca.{' '}
                  {formatPercent(guenstSim.personalRatePct, 1, 1)})
                </span>
                <p
                  className={`mt-0.5 text-base font-bold ${
                    guenstSim.isPersonalCheaper
                      ? STATUS_POSITIVE.text
                      : 'text-[#efe7dd]'
                  }`}
                >
                  ca. {formatEuro(guenstSim.personalTaxRounded)}
                </p>
              </div>
            </div>

            {!guenstManualOverride && (
              <p className="text-[10.5px] text-[#efe7dd]/55 leading-relaxed">
                Formel: ESt({formatEuro(guenstSim.totalZveWithCap)}) &minus; ESt({formatEuro(guenstSim.income)}) = {formatEuro(guenstSim.estWithCapEuro)} &minus; {formatEuro(guenstSim.estBaseEuro)} = {formatEuro(Math.max(0, guenstSim.estWithCapEuro - guenstSim.estBaseEuro))} · Ehrlicher Richtwert ohne Kirchensteuer-Abweichung / Sonderfälle.
              </p>
            )}

            {/* Mobil (< lg): NV-Bescheinigung klappbar */}
            <div className="lg:hidden print:hidden border-t border-white/[0.07] pt-1">
              <button
                type="button"
                aria-expanded={nvHintOpenMobile}
                onClick={() => setNvHintOpenMobile((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11px] font-medium text-[#efe7dd]/75 cursor-pointer"
              >
                <span>Wann lohnt sich eine NV-Bescheinigung?</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a]/80 transition-transform ${
                    nvHintOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {nvHintOpenMobile && (
                <p className="pb-1 text-[11px] leading-relaxed text-[#efe7dd]/65">
                  Bleibt dein Gesamteinkommen inkl. Kapitalerträgen dauerhaft unter dem
                  Grundfreibetrag (z.&nbsp;B. im Studium, Sabbatical oder Frühruhestand),
                  befreit eine Nichtveranlagungsbescheinigung des Finanzamts dich schon
                  direkt bei der Bank vom Steuerabzug.
                </p>
              )}
            </div>

            <p className="hidden lg:block print:block text-[11px] leading-relaxed text-[#efe7dd]/65">
              <strong className="text-[#efe7dd]/85">NV-Bescheinigung:</strong>{' '}
              Bleibt dein Gesamteinkommen inkl. Kapitalerträgen dauerhaft unter dem
              Grundfreibetrag (z.&nbsp;B. im Studium, Sabbatical oder Frühruhestand),
              befreit eine Nichtveranlagungsbescheinigung des Finanzamts dich schon
              direkt bei der Bank vom Steuerabzug.
            </p>
          </div>
          </div>
        </div>

        {/* B) Krypto-1-Jahr-Rechner (§ 23 EStG, privat) */}
        <div className={`wb-card ${SURFACE_CONTROL} p-4 sm:p-5 lg:p-6 flex flex-col justify-between space-y-4`}>
          {/* Mobil (< lg): Schlanker Hub-Accordion-Header mit Live-Ergebnis */}
          <button
            type="button"
            aria-expanded={mobileCryptoOpen}
            onClick={() => setMobileCryptoOpen((prev) => !prev)}
            className={`lg:hidden print:hidden flex min-h-[56px] w-full items-center justify-between gap-3 text-left cursor-pointer ${
              mobileCryptoOpen ? 'border-b border-white/[0.09] pb-3' : ''
            }`}
          >
            <div className="min-w-0 space-y-0.5">
              <span className="block text-sm font-semibold text-[#efe7dd] leading-snug">
                Krypto, Gold &amp; § 23 EStG
              </span>
              <span
                className={`block text-[11.5px] tabular-nums leading-snug yc-privacy-masked ${
                  effSection23Mode === 'depot'
                    ? section23Depot.exceedsFreigrenze
                      ? STATUS_CAUTION.text
                      : section23Depot.hasRelevantPositions
                        ? STATUS_POSITIVE.text
                        : STATUS_HINT.text
                    : cryptoSim.isTaxFreeByHolding
                      ? STATUS_POSITIVE.text
                      : cryptoSim.exceedsFreigrenze
                        ? STATUS_CAUTION.text
                        : STATUS_HINT.text
                }`}
              >
                {effSection23Mode === 'depot'
                  ? section23Depot.hasRelevantPositions
                    ? `Depot ${section23Depot.taxYear}: ${formatEuroExact(section23Depot.realizedShortTermNetEur)} realisiert · ${section23Depot.openLots.length} Tranchen`
                    : 'Aus Depot (live): 0 relevante Tranchen'
                  : cryptoSim.isTaxFreeByHolding
                    ? 'steuerfrei (> 1\u00a0J.)'
                    : `noch ${cryptoSim.daysUntilTaxFree} ${cryptoSim.daysUntilTaxFree === 1 ? 'Tag' : 'Tage'} · ${cryptoSim.exceedsFreigrenze ? 'ab 1.000\u00a0€ steuerpfl.' : 'unter 1.000\u00a0€'}`}
              </span>
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#efe7dd]/60 transition-transform ${
                mobileCryptoOpen ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </button>

          <div className={`${mobileCryptoOpen ? 'flex flex-col flex-1 justify-between space-y-4' : 'hidden lg:flex lg:flex-col lg:flex-1 lg:justify-between lg:space-y-4'} print:flex print:flex-col print:space-y-4`}>
          <div className="space-y-4">
            <div className="space-y-2.5 lg:border-b lg:border-white/[0.09] lg:pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="wb-print-accent hidden lg:block print:block text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  § 23 EStG · Krypto &amp; physisches Edelmetall
                </p>
                <div className="wb-no-print inline-flex rounded-xl border border-white/10 bg-[#0b0b0b] p-0.5 text-[11px]">
                  <button
                    type="button"
                    aria-pressed={effSection23Mode === 'manual'}
                    onClick={() => setEffSection23Mode('manual')}
                    className={`min-h-[36px] rounded-lg px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                      effSection23Mode === 'manual'
                        ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Manuell
                  </button>
                  <button
                    type="button"
                    aria-pressed={effSection23Mode === 'depot'}
                    onClick={() => setEffSection23Mode('depot')}
                    className={`min-h-[36px] rounded-lg px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                      effSection23Mode === 'depot'
                        ? 'bg-[#e0937a]/20 text-[#efe7dd]'
                        : 'text-[#efe7dd]/60 hover:text-[#efe7dd]'
                    }`}
                  >
                    Aus Depot (live)
                  </button>
                </div>
              </div>
              <h3 className="wb-print-ink font-serif-elegant text-[15px] lg:text-xl font-semibold text-[#efe7dd] leading-snug">
                Krypto-1-Jahr-Rechner &amp;{' '}
                <span className="whitespace-nowrap">
                  1.000-€-Freigrenze
                  <span className="inline-flex align-middle ml-1.5">
                    <InfoTooltip
                      title="Krypto & Edelmetalle im Privatvermögen (§ 23 EStG)"
                      text="Direkt gehaltene Kryptowährungen und physisches Edelmetall ohne ISIN fallen unter § 23 EStG: Nach über 1 vollem Kalenderjahr Haltedauer steuerfrei — davor gilt gemeinsam eine strenge 1.000-€-Freigrenze (kein Freibetrag!). ETFs, Aktien & Tagesgeld sind strikt ausgeschlossen."
                    />
                  </span>
                </span>
              </h3>
            </div>

            {effSection23Mode === 'depot' ? (
              <div className="space-y-3.5 text-xs">
                {/* Steuerjahr-Auswahl */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#efe7dd]/70">
                    Steuerjahr (realisierte §-23-Verkäufe):
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {section23Depot.availableTaxYears.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setEffSection23Year(yr)}
                        className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                          section23Depot.taxYear === yr
                            ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>

                {!section23Depot.hasRelevantPositions && !section23Depot.hasEtcReviewItems ? (
                  <div className={`${SURFACE_LEDGER} p-4 text-center space-y-2.5`}>
                    <p className="text-xs font-semibold text-[#efe7dd]">
                      Keine Krypto- oder physischen Edelmetall-Positionen in 02 Depot
                    </p>
                    <p className="text-[11px] text-[#efe7dd]/60 leading-relaxed">
                      ETFs, Einzelaktien und Tagesgeld werden hier bewusst nicht eingerechnet (und Krypto/Gold fließen niemals in die Vorabpauschale).
                    </p>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('depot')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3 text-[11.5px] font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer"
                      >
                        <span>Zu 02 Depot</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* 1. Realisierter §-23-Jahrestopf (1.000-€-Freigrenze!) */}
                    <div className={`${SURFACE_DATA} p-3.5 space-y-2.5 tabular-nums`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#e0937a]">
                          Realisiert {section23Depot.taxYear} (≤ 1 J. · Krypto + Gold)
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                            section23Depot.exceedsFreigrenze
                              ? STATUS_CAUTION.pill
                              : STATUS_POSITIVE.pill
                          }`}
                        >
                          {section23Depot.exceedsFreigrenze
                            ? 'Freigrenze erreicht (voll steuerpfl.)'
                            : 'Unter 1.000,00 € (0,00 € steuerpfl.)'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div className="rounded-lg border border-white/[0.07] bg-[#111010] p-2.5">
                          <span className="block text-[10px] text-[#efe7dd]/55">
                            Gewinne / Verluste ≤ 1 J.
                          </span>
                          <span className="yc-privacy-masked block mt-0.5 text-xs font-semibold text-[#efe7dd]">
                            {formatSignedEuroExact(section23Depot.realizedShortTermGainsEur)}
                          </span>
                          <span className={`yc-privacy-masked block text-[10.5px] ${STATUS_CAUTION.text}`}>
                            {formatEuroExact(section23Depot.realizedShortTermLossesEur)}
                          </span>
                        </div>
                        <div className="rounded-lg border border-white/[0.07] bg-[#111010] p-2.5">
                          <span className="block text-[10px] text-[#efe7dd]/55">
                            Netto-Ergebnis {section23Depot.taxYear}
                          </span>
                          <strong
                            className={`yc-privacy-masked block mt-0.5 text-sm font-bold ${
                              section23Depot.exceedsFreigrenze
                                ? STATUS_CAUTION.text
                                : 'text-[#efe7dd]'
                            }`}
                          >
                            {formatSignedEuroExact(section23Depot.realizedShortTermNetEur)}
                          </strong>
                          <span className="block text-[10px] text-[#efe7dd]/50">
                            getrennt von Aktien-Topf
                          </span>
                        </div>
                        <div className="col-span-2 sm:col-span-1 rounded-lg border border-white/[0.07] bg-[#111010] p-2.5">
                          <span className="block text-[10px] text-[#efe7dd]/55">
                            Steuerpflichtig (§ 23 EStG)
                          </span>
                          <strong
                            className={`yc-privacy-masked block mt-0.5 text-sm font-bold ${
                              section23Depot.exceedsFreigrenze
                                ? STATUS_CAUTION.text
                                : STATUS_POSITIVE.text
                            }`}
                          >
                            {formatEuroExact(section23Depot.taxableShortTermEur)}
                          </strong>
                          <span className="yc-privacy-masked block text-[10px] text-[#efe7dd]/50">
                            {section23Depot.exceedsFreigrenze
                              ? 'ab dem 1. Euro (ESt-Tarif)'
                              : `Rest: ${formatEuroExact(section23Depot.remainingHeadroomEur)}`}
                          </span>
                        </div>
                      </div>

                      {section23Depot.realizedLongTermNetEur !== 0 && (
                        <p className="text-[10.5px] text-[#efe7dd]/65">
                          Zusätzlich realisiert (&gt; 1 J. · steuerfrei):{' '}
                          <strong className={`yc-privacy-masked ${STATUS_POSITIVE.text}`}>
                            {formatSignedEuroExact(section23Depot.realizedLongTermNetEur)}
                          </strong>{' '}
                          (belastet die 1.000-€-Freigrenze nicht).
                        </p>
                      )}

                      {section23Depot.missingCostBasisRealizedCount > 0 && (
                        <p className="text-[10.5px] text-[#d8a47f]">
                          {section23Depot.missingCostBasisRealizedCount} realisierte{' '}
                          {section23Depot.missingCostBasisRealizedCount === 1 ? 'Buchung' : 'Buchungen'}{' '}
                          ohne bekannten Einstand (kein Scheingewinn berechnet).
                        </p>
                      )}

                      {section23Depot.realizedSlices.length > 0 && (
                        <div className="border-t border-white/[0.06] pt-2 space-y-1.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/50">
                            Realisierte Tranchen {section23Depot.taxYear} ({section23Depot.realizedSlices.length})
                          </p>
                          {section23Depot.realizedSlices.map((sl, i) => (
                            <div
                              key={`${sl.txId}-${i}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#111010] px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-[#efe7dd]">
                                  {sl.ticker}
                                </span>{' '}
                                <span className="text-[#efe7dd]/55">
                                  ({formatIsoDateDE(sl.purchaseDate)} → {formatIsoDateDE(sl.saleDate)})
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`rounded-full border px-1.5 py-0.2 text-[9.5px] font-semibold ${
                                    sl.isOverOneYear ? STATUS_POSITIVE.pill : STATUS_HINT.pill
                                  }`}
                                >
                                  {sl.isOverOneYear ? '> 1 J. frei' : `≤ 1 J. (${sl.holdingDays} T.)`}
                                </span>
                                <strong
                                  className={`yc-privacy-masked ${
                                    sl.missingCostBasis
                                      ? 'text-[#d8a47f]'
                                      : sl.realizedGainPreTaxEur >= 0
                                        ? STATUS_POSITIVE.text
                                        : STATUS_CAUTION.text
                                  }`}
                                >
                                  {sl.missingCostBasis
                                    ? 'Einstand fehlt'
                                    : formatSignedEuroExact(sl.realizedGainPreTaxEur)}
                                </strong>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 2. Offene (noch nicht verkaufte / latente) FIFO-Tranchen */}
                    <div className={`${SURFACE_LEDGER} p-3.5 space-y-2.5 tabular-nums`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#efe7dd]/75">
                          Offene Tranchen ({section23Depot.openLots.length})
                        </span>
                        <span className="text-[10.5px] text-[#efe7dd]/55">
                          Latent ≤ 1 J.:{' '}
                          <strong className="yc-privacy-masked text-[#efe7dd]/80">
                            {formatSignedEuroExact(section23Depot.openShortTermUnrealizedNetEur)}
                          </strong>
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[#efe7dd]/55 leading-relaxed">
                        Noch nicht verkauft — erst bei Verkauf innerhalb der Frist steuerrelevant. Offene Gewinne belasten die realisierte 1.000-€-Freigrenze oben <strong>nicht</strong>.
                      </p>

                      {section23Depot.openLots.length === 0 ? (
                        <p className="text-[11px] text-[#efe7dd]/55">
                          Aktuell keine offenen Krypto- oder physischen Edelmetall-Tranchen.
                        </p>
                      ) : (
                        <>
                          {/* Mobil (< lg): gestapelte Karten */}
                          <div className="space-y-2 lg:hidden">
                            {section23Depot.openLots.map((lot) => (
                              <div
                                key={lot.lotId}
                                className="rounded-xl border border-white/[0.08] bg-[#121110] p-3 space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-[#efe7dd]">
                                      {lot.ticker}
                                    </span>
                                    <span className="text-[10.5px] text-[#efe7dd]/55">
                                      {formatIsoDateDE(lot.purchaseDate)} · {formatQtyDE(lot.remainingQty)} Stk.
                                    </span>
                                  </div>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${
                                      lot.holding.isOverOneYear
                                        ? STATUS_POSITIVE.pill
                                        : STATUS_HINT.pill
                                    }`}
                                  >
                                    {lot.holding.isOverOneYear
                                      ? '> 1 J. · steuerfrei (§ 23 EStG)'
                                      : `≤ 1 J. · noch ${lot.holding.daysRemaining} ${lot.holding.daysRemaining === 1 ? 'Tag' : 'Tage'}`}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                  <span className="yc-privacy-masked text-[#efe7dd]/60">
                                    {lot.missingCostBasis || lot.costBasisEur === null
                                      ? 'Einstand fehlt'
                                      : `Einstand ${formatEuroExact(lot.costBasisEur)}`}
                                  </span>
                                  <strong
                                    className={`yc-privacy-masked ${
                                      lot.unrealizedGainEur === null
                                        ? 'text-[#d8a47f]'
                                        : lot.unrealizedGainEur >= 0
                                          ? STATUS_POSITIVE.text
                                          : STATUS_CAUTION.text
                                    }`}
                                  >
                                    {lot.unrealizedGainEur === null
                                      ? 'Kein Scheingewinn'
                                      : `G/V ${formatSignedEuroExact(lot.unrealizedGainEur)}`}
                                  </strong>
                                </div>
                                {(lot.migrated || lot.transferredFromAccountId) && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {lot.transferredFromAccountId && (
                                      <span className="rounded-full border border-white/15 px-1.5 py-0.2 text-[9.5px] text-[#efe7dd]/65">
                                        Übertragen (altes Kaufdatum)
                                      </span>
                                    )}
                                    {lot.migrated && (
                                      <span className="rounded-full border border-[#d8a47f]/35 px-1.5 py-0.2 text-[9.5px] text-[#d8a47f]">
                                        Kaufdatum prüfen
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Desktop (lg+): ruhige kompakte Zeilen */}
                          <div className="hidden lg:block divide-y divide-white/[0.06]">
                            {section23Depot.openLots.map((lot) => (
                              <div
                                key={lot.lotId}
                                className="flex items-center justify-between gap-2 py-2"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-[#efe7dd]">
                                      {lot.ticker}
                                    </span>
                                    <span className="text-[11px] text-[#efe7dd]/60">
                                      {formatIsoDateDE(lot.purchaseDate)} · {formatQtyDE(lot.remainingQty)} Stk.
                                    </span>
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold whitespace-nowrap ${
                                        lot.holding.isOverOneYear
                                          ? STATUS_POSITIVE.pill
                                          : STATUS_HINT.pill
                                      }`}
                                    >
                                      {lot.holding.isOverOneYear
                                        ? '> 1 J. · steuerfrei (§ 23 EStG)'
                                        : `≤ 1 J. · noch ${lot.holding.daysRemaining} ${lot.holding.daysRemaining === 1 ? 'Tag' : 'Tage'}`}
                                    </span>
                                    {lot.transferredFromAccountId && (
                                      <span className="rounded-full border border-white/15 px-1.5 py-0.2 text-[9.5px] text-[#efe7dd]/60">
                                        Übertragen
                                      </span>
                                    )}
                                    {lot.migrated && (
                                      <span className="rounded-full border border-[#d8a47f]/35 px-1.5 py-0.2 text-[9.5px] text-[#d8a47f]">
                                        Kaufdatum prüfen
                                      </span>
                                    )}
                                  </div>
                                  <p className="yc-privacy-masked text-[10.5px] text-[#efe7dd]/50">
                                    {lot.missingCostBasis || lot.costBasisEur === null
                                      ? 'Einstand fehlt (kein Scheingewinn)'
                                      : `Einstand ${formatEuroExact(lot.costBasisEur)} · Wert ${formatEuroExact(lot.marketValueEur)}`}
                                    {' · '}
                                    {lot.accountName}
                                  </p>
                                </div>
                                <strong
                                  className={`yc-privacy-masked shrink-0 text-xs ${
                                    lot.unrealizedGainEur === null
                                      ? 'text-[#d8a47f]'
                                      : lot.unrealizedGainEur >= 0
                                        ? STATUS_POSITIVE.text
                                        : STATUS_CAUTION.text
                                  }`}
                                >
                                  {lot.unrealizedGainEur === null
                                    ? '–'
                                    : formatSignedEuroExact(lot.unrealizedGainEur)}
                                </strong>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>

                    {/* 3. Separat: Edelmetall-ETCs / Krypto-ETPs mit ISIN */}
                    {section23Depot.hasEtcReviewItems && (
                      <div className="rounded-xl border border-[#d8a47f]/35 bg-[#d8a47f]/[0.06] p-3 space-y-2">
                        <p className="text-[11px] font-semibold text-[#e5be9d]">
                          Separater Einzelfall-Hinweis (mit ISIN · nicht im §-23-Topf addiert)
                        </p>
                        <p className="text-[10.5px] text-[#efe7dd]/70 leading-relaxed">
                          Einzelfall / Auslieferungsanspruch prüfen — §&nbsp;23 EStG, keine Steuerberatung.
                        </p>
                        {section23Depot.etcReviewOpenLots.map((etc) => (
                          <div
                            key={etc.lotId}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-t border-white/[0.06] pt-1.5"
                          >
                            <span className="text-[#efe7dd]">
                              <strong>{etc.assetName}</strong>{' '}
                              <span className="text-[#efe7dd]/55">
                                ({etc.isin}) · {formatIsoDateDE(etc.purchaseDate)}
                              </span>
                            </span>
                            <span className="yc-privacy-masked text-[#efe7dd]/80 tabular-nums">
                              {etc.unrealizedGainEur === null
                                ? 'Einstand fehlt'
                                : `G/V ${formatSignedEuroExact(etc.unrealizedGainEur)}`}
                            </span>
                          </div>
                        ))}
                        {section23Depot.etcReviewRealizedSlices.map((sl, i) => (
                          <div
                            key={`${sl.txId}-etc-${i}`}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-t border-white/[0.06] pt-1.5"
                          >
                            <span className="text-[#efe7dd]">
                              <strong>{sl.assetName}</strong>{' '}
                              <span className="text-[#efe7dd]/55">
                                Verkauf {formatIsoDateDE(sl.saleDate)} ({sl.isin})
                              </span>
                            </span>
                            <span className="yc-privacy-masked text-[#efe7dd]/80 tabular-nums">
                              {sl.missingCostBasis
                                ? 'Einstand fehlt'
                                : `real. ${formatSignedEuroExact(sl.realizedGainPreTaxEur)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-[10.5px] leading-relaxed text-[#efe7dd]/55 border-t border-white/[0.06] pt-2">
                      Unverbindliche Modellrechnung — keine Steuerberatung (sonstige private Veräußerungsgeschäfte, Staking-/Lending-Fristverlängerungen, Kirchensteuer und individueller Steuersatz bleiben unberücksichtigt).
                    </p>
                  </div>
                )}
              </div>
            ) : (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              {/* Kaufdatum */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <label
                    htmlFor="crypto-buy-date"
                    className="text-[11px] font-medium text-[#efe7dd]/75"
                  >
                    Kaufdatum der Tranche
                  </label>
                  <InfoTooltip
                    title="Exakte 1-Jahres-Haltefrist (365 / 366 Tage)"
                    text="Für jede gekaufte Krypto-Tranche läuft eine eigene 1-Jahres-Frist (FIFO gilt auch hier). In einem Schaltjahr mit dem 29. Februar umfasst das volle Jahr 366 statt 365 Tage."
                  />
                </div>
                <input
                  id="crypto-buy-date"
                  type="date"
                  aria-label="Kaufdatum Krypto-Tranche"
                  value={rulesState.cryptoPurchaseDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      onPatchRulesState({ cryptoPurchaseDate: e.target.value });
                    }
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm text-[#efe7dd] tabular-nums outline-none transition focus:border-[#e0937a]"
                />
                <div className="wb-no-print grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      onPatchRulesState({
                        cryptoPurchaseDate: formatIsoOffsetDaysAgo(100),
                      })
                    }
                    className="min-h-[44px] rounded-xl border border-white/10 bg-[#0e0d0d] px-2 text-[11px] font-semibold text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    Vor 100 Tagen
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onPatchRulesState({
                        cryptoPurchaseDate: formatIsoOffsetDaysAgo(400),
                      })
                    }
                    className="min-h-[44px] rounded-xl border border-white/10 bg-[#0e0d0d] px-2 text-[11px] font-semibold text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer"
                  >
                    Vor 400 Tagen
                  </button>
                </div>
              </div>

              {/* Gewinn (€) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <label
                    htmlFor="crypto-gain-euro"
                    className="text-[11px] font-medium text-[#efe7dd]/75"
                  >
                    Realisierter Gewinn im Jahr (€)
                  </label>
                  <InfoTooltip
                    title="1.000-€-Freigrenze (seit 2024)"
                    text="Seit 2024 gilt für alle privaten Veräußerungsgeschäfte (§ 23 EStG) zusammen: unter 1.000 € steuerfrei · ab genau 1.000 € voll steuerpflichtig (Freigrenze, kein Freibetrag!)."
                  />
                </div>
                <FormattedEuroInput
                  id="crypto-gain-euro"
                  ariaLabel="Realisierter Krypto-Gewinn im Jahr in Euro"
                  value={rulesState.cryptoGainEuro}
                  min={0}
                  max={10_000_000}
                  accent
                  onChange={(val) => onPatchRulesState({ cryptoGainEuro: val })}
                />
                <div className="wb-no-print grid grid-cols-3 gap-1.5 pt-0.5">
                  {[800, 1200, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onPatchRulesState({ cryptoGainEuro: amt })}
                      className={`min-h-[44px] rounded-xl border px-2 text-[11px] font-semibold tabular-nums transition cursor-pointer ${
                        Math.round(rulesState.cryptoGainEuro) === amt
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                      }`}
                    >
                      {formatEuro(amt)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

          {/* Krypto-Ergebnis & Freigrenze-Warnung */}
          <div className={`${SURFACE_DATA} p-4 space-y-3 tabular-nums`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Coins className="h-4 w-4 shrink-0 text-[#e0937a]" />
                <span className="text-xs font-bold text-[#efe7dd]">
                  {cryptoSim.isTaxFreeByHolding ? (
                    <span className={STATUS_POSITIVE.text}>
                      Steuerfrei nach 1 Jahr ✓
                    </span>
                  ) : (
                    <span>
                      Noch{' '}
                      <strong className="text-[#e0937a]">
                        {cryptoSim.daysUntilTaxFree}{' '}
                        {cryptoSim.daysUntilTaxFree === 1 ? 'Tag' : 'Tage'}
                      </strong>{' '}
                      bis steuerfrei
                    </span>
                  )}
                </span>
              </div>

              <span className="text-[11px] text-[#efe7dd]/60">
                Steuerfrei ab: {formatDateDE(cryptoSim.firstTaxFreeSaleDay)} (
                {cryptoSim.yearWindowDays} Tage)
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  cryptoSim.isTaxFreeByHolding ? 'bg-[#7ab093]' : 'bg-[#e0937a]'
                }`}
                style={{ width: `${cryptoSim.progressPct}%` }}
              />
            </div>

            {/* Freigrenze ≠ Freibetrag Auswertung */}
            {cryptoSim.isTaxFreeByHolding ? (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${STATUS_POSITIVE.box}`}
              >
                <strong>Haltefrist von 1 Jahr erfüllt:</strong> Dein Gewinn von{' '}
                <strong>{formatEuro(cryptoSim.gainEuro)}</strong> ist im
                Privatvermögen komplett steuerfrei – unabhängig von der
                1.000-€-Freigrenze.
              </div>
            ) : cryptoSim.exceedsFreigrenze ? (
              <CompactWarningBanner
                tone="caution"
                summary={`Freigrenze erreicht: ${formatEuro(cryptoSim.gainEuro)} voll steuerpflichtig`}
              >
                Achtung: <strong>Freigrenze ≠ Freibetrag!</strong> Es gilt:{' '}
                <strong>unter 1.000&nbsp;€ steuerfrei · ab genau 1.000&nbsp;€ voll steuerpflichtig</strong>.
                Bei Verkauf vor Ablauf des Jahres werden die{' '}
                <strong>gesamten {formatEuro(cryptoSim.gainEuro)}</strong> mit
                deinem persönlichen Einkommensteuersatz versteuert – oder du
                wartest noch {cryptoSim.daysUntilTaxFree}{' '}
                {cryptoSim.daysUntilTaxFree === 1 ? 'Tag' : 'Tage'}.
              </CompactWarningBanner>
            ) : (
              <CompactWarningBanner
                tone="hint"
                summary="Unter 1.000-€-Freigrenze (seit 2024)"
              >
                Es gilt exakt:{' '}
                <strong>unter 1.000&nbsp;€ steuerfrei · ab genau 1.000&nbsp;€ voll steuerpflichtig</strong>{' '}
                (Summe <em>aller</em> privaten §-23-Gewinne im Kalenderjahr).
              </CompactWarningBanner>
            )}

            {/* Mobil (< lg): Staking, DAC8 & Verluste klappbar */}
            <div className="lg:hidden print:hidden border-t border-white/[0.06] pt-1">
              <button
                type="button"
                aria-expanded={cryptoNotesOpenMobile}
                onClick={() => setCryptoNotesOpenMobile((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11px] font-medium text-[#efe7dd]/75 cursor-pointer"
              >
                <span>Staking, DAC8 &amp; Verluste</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a]/80 transition-transform ${
                    cryptoNotesOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {cryptoNotesOpenMobile && (
                <p className="pb-1 text-[11px] leading-relaxed text-[#efe7dd]/60">
                  Staking-Rewards: <strong>unter 256&nbsp;€ steuerfrei · ab genau 256&nbsp;€ voll steuerpflichtig</strong> (Haltefrist für Zahlungs-Token bleibt 1&nbsp;Jahr laut BMF-Schreiben 06.03.2025). Hinweis: <strong>Krypto-Plattformen erfassen Daten ab 2026 (erste automatische DAC8-Meldung ans BZSt bis 31.07.2027)</strong>; mögliche Gesetzesänderungen zur Haltefrist bitte beobachten. Verluste nach &gt;&nbsp;1&nbsp;Jahr sind <strong>nicht</strong> steuerlich verrechenbar!
                </p>
              )}
            </div>

            <p className="hidden lg:block print:block text-[11px] leading-relaxed text-[#efe7dd]/60 border-t border-white/[0.06] pt-2.5">
              <strong className="text-[#efe7dd]/80">Staking &amp; Verluste:</strong>{' '}
              Staking-Rewards: <strong>unter 256&nbsp;€ steuerfrei · ab genau 256&nbsp;€ voll steuerpflichtig</strong> (Haltefrist für Zahlungs-Token bleibt 1&nbsp;Jahr laut BMF-Schreiben 06.03.2025). Hinweis: <strong>Krypto-Plattformen erfassen Daten ab 2026 (erste automatische DAC8-Meldung ans BZSt bis 31.07.2027)</strong>; mögliche Gesetzesänderungen zur Haltefrist bitte beobachten. Verluste nach &gt;&nbsp;1&nbsp;Jahr sind <strong>nicht</strong> steuerlich verrechenbar!
            </p>
          </div>
            </>
            )}
          </div>
        </div>
      </div>
      </div>

      {/* ======================== 3C. NEUE KARTE: AUSLANDS-DIVIDENDEN & QUELLENSTEUER ======================== */}
      <div className={`wb-card ${SURFACE_CONTROL} p-4 sm:p-5 lg:p-6 space-y-4 tabular-nums`}>
        {/* Mobil (< lg): Schlanker Hub-Accordion-Header mit Live-Ergebnis */}
        <button
          type="button"
          aria-expanded={mobileWhtOpen}
          onClick={() => setMobileWhtOpen((prev) => !prev)}
          className={`lg:hidden print:hidden flex min-h-[56px] w-full items-center justify-between gap-3 text-left cursor-pointer ${
            mobileWhtOpen ? 'border-b border-white/[0.09] pb-3' : ''
          }`}
        >
          <div className="min-w-0 space-y-0.5">
            <span className="block text-sm font-semibold text-[#efe7dd] leading-snug">
              Auslands-Dividenden &amp; Quellensteuer
            </span>
            <span className="block text-[11.5px] text-[#d8a47f] tabular-nums leading-snug">
              {formatEuro(whtDividendEuro)} brutto · FR/CH Rückf.
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#efe7dd]/60 transition-transform ${
              mobileWhtOpen ? 'rotate-180 text-[#e0937a]' : ''
            }`}
          />
        </button>

        <div className={`${mobileWhtOpen ? 'block' : 'hidden lg:block'} print:block space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/[0.09] pb-3.5">
          <div className="space-y-1 min-w-0">
            <p className="wb-print-accent hidden lg:block print:block text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              Speziell für Aktien-Anleger · DBA-Anrechnung
            </p>
            <h3 className="wb-print-ink font-serif-elegant text-[15px] lg:text-xl font-semibold text-[#efe7dd] leading-snug">
              <Globe className="inline-block h-4 w-4 align-[-2px] mr-1.5 text-[#e0937a]" />
              Auslands-Dividenden &amp;{' '}
              <span className="whitespace-nowrap">
                Quellensteuer
                <span className="inline-flex align-middle ml-1.5">
                  <InfoTooltip
                    title="Quellensteuer & Rückerstattung"
                    text="Viele Länder behalten bei Dividenden direkt an der Quelle Steuer ein. Deutschland rechnet meist höchstens 15 % (Frankreich: 12,8 %) auf die Abgeltungsteuer an – darüber hinausgehende Beträge musst du im Ausland selbst zurückfordern."
                  />
                </span>
              </span>
            </h3>
          </div>

          <div className="w-full sm:w-48 shrink-0 space-y-1">
            <label
              htmlFor="wht-dividend"
              className="block text-[10.5px] font-medium text-[#efe7dd]/70"
            >
              Brutto-Dividende (€)
            </label>
            <FormattedEuroInput
              id="wht-dividend"
              ariaLabel="Brutto-Dividende für Quellensteuer-Vergleich in Euro"
              value={whtDividendEuro}
              min={0}
              max={1_000_000}
              onChange={setWhtDividendEuro}
            />
          </div>
        </div>

        {/* Mobil (< lg): 5 Länder als kompakter divide-y-Block (2 enge Zeilen, Zusatzinfo auf Tap) */}
        <div className="lg:hidden print:hidden rounded-xl border border-white/[0.08] bg-[#121110] divide-y divide-white/[0.07] text-xs">
          {whtRows.map((row) => {
            const isNoteOpen = openWhtCountryId === row.id;
            return (
              <div
                key={row.id}
                className={row.reclaimEuro > 0 ? 'bg-[#d8a47f]/[0.04]' : ''}
              >
                <button
                  type="button"
                  aria-expanded={isNoteOpen}
                  onClick={() =>
                    setOpenWhtCountryId((prev) => (prev === row.id ? null : row.id))
                  }
                  className="flex min-h-[52px] w-full flex-col justify-center gap-1 px-3 py-2 text-left cursor-pointer"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="font-semibold text-[#efe7dd] leading-snug truncate">
                      {row.shortName}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-bold text-[#efe7dd] whitespace-nowrap">
                      <span>ca. {formatEuro(row.netImmediateEuro)}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-[#efe7dd]/50 transition-transform ${
                          isNoteOpen ? 'rotate-180 text-[#e0937a]' : ''
                        }`}
                      />
                    </span>
                  </span>
                  <span className="flex w-full items-center justify-between gap-2 text-[11px] leading-snug">
                    <span className="text-[#efe7dd]/65">
                      {row.creditablePct > 0
                        ? `Anrechenb.: ${formatEuro(row.creditableEuro)}`
                        : `DE-Steuer: ${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.deRestTaxExact)}\u00a0€`}
                    </span>
                    <span className="whitespace-nowrap">
                      {row.reclaimEuro > 0 ? (
                        <strong className={STATUS_HINT.text}>
                          Rückf.: {formatEuro(row.reclaimEuro)} ({formatPercent(row.reclaimPct, 1, 0)})
                        </strong>
                      ) : (
                        <span className={STATUS_POSITIVE.text}>0&nbsp;€ Rückf. ✓</span>
                      )}
                    </span>
                  </span>
                </button>
                {isNoteOpen && (
                  <p className="px-3 pb-2.5 text-[11px] leading-snug text-[#efe7dd]/65">
                    {row.note}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden lg:block print:block overflow-x-auto rounded-xl border border-white/[0.08] bg-[#121110]">
          <table className="w-full min-w-[560px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-left text-[10.5px] uppercase tracking-wider text-[#efe7dd]/55">
                <th className="py-2.5 pl-3.5 pr-2 font-semibold whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span>Land &amp; Satz</span>
                    <InfoTooltip
                      title="Ausländischer Quellensteuersatz"
                      text="Typischer gesetzlicher Einbehalt auf Dividenden bei einem deutschen Broker ohne besondere Vorabbefreiung."
                    />
                  </span>
                </th>
                <th className="py-2.5 px-2 text-right font-semibold whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span>Anrechenbar / DE-Rest</span>
                    <InfoTooltip
                      title="Anrechnung in Deutschland"
                      text="Bis zu 15 % (Frankreich: 12,8 %) werden direkt vom deutschen Broker gegen die Abgeltungsteuer verrechnet."
                    />
                  </span>
                </th>
                <th className="py-2.5 px-2 text-right font-semibold text-[#d8a47f] whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span>Rückforderung</span>
                    <InfoTooltip
                      title="Rückerstattungs-Lücke"
                      text="Diesen Anteil über der anrechenbaren Grenze zieht der ausländische Staat zusätzlich ein – er geht verloren, sofern du keine Erstattung beantragst."
                    />
                  </span>
                </th>
                <th className="py-2.5 pl-2 pr-3.5 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span>Netto sofort</span>
                    <InfoTooltip
                      title="Sofort auf dem Konto"
                      text="Auszahlungsbetrag direkt nach Dividendenzahlung ohne ausländische Rückerstattung (mit erfolgreicher Erstattung meist auf DE-/US-Niveau)."
                    />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {whtRows.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.reclaimEuro > 0 ? 'bg-[#d8a47f]/[0.04]' : ''
                  }
                >
                  <td className="py-2.5 pl-3.5 pr-2">
                    <span className="block font-semibold text-[#efe7dd]">
                      {row.name}
                    </span>
                    <span className="block text-[10.5px] text-[#efe7dd]/55">
                      {row.note}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap text-[#efe7dd]/80">
                    {row.creditablePct > 0
                      ? `${formatEuro(row.creditableEuro)} + ${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(row.deKapRestExact)}\u00a0€ KapESt + ${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.deSoliExact)}\u00a0€ Soli${
                          row.deKiStExact > 0.005
                            ? ` + ${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.deKiStExact)}\u00a0€ KiSt`
                            : ''
                        }`
                      : `Steuer ${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.deRestTaxExact)}\u00a0€`}
                  </td>
                  <td className="py-2.5 px-2 text-right whitespace-nowrap">
                    {row.reclaimEuro > 0 ? (
                      <strong className={STATUS_HINT.text}>
                        {formatPercent(row.reclaimPct, 1, 0)} ({formatEuro(row.reclaimEuro)})
                      </strong>
                    ) : (
                      <span className={STATUS_POSITIVE.text}>0&nbsp;€ ✓</span>
                    )}
                  </td>
                  <td className="py-2.5 pl-2 pr-3.5 text-right whitespace-nowrap font-bold text-[#efe7dd]">
                    ca. {formatEuro(row.netImmediateEuro)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobil (< lg): Soli-Effekt & Pauschbetrag-Falle klappbar */}
        <div className="lg:hidden print:hidden border-t border-white/[0.07] pt-1">
          <button
            type="button"
            aria-expanded={whtFootnoteOpenMobile}
            onClick={() => setWhtFootnoteOpenMobile((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left text-[11px] font-medium text-[#efe7dd]/70 cursor-pointer"
          >
            <span>Soli-Effekt &amp; Pauschbetrag-Falle</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a]/80 transition-transform ${
                whtFootnoteOpenMobile ? 'rotate-180' : ''
              }`}
            />
          </button>
          {whtFootnoteOpenMobile && (
            <p className="pb-1 text-[11px] leading-relaxed text-[#efe7dd]/60">
              Der Soli (5,5&nbsp;%) fällt nur auf die nach Quellensteuer-Anrechnung verbleibende deutsche KapESt an — deshalb bleiben bei USA/FR minimal mehr netto als in DE. Richtwerte bei {kistPct}&nbsp;% KiSt (BZSt-Stand 01.01.2026); Quellensteuer-Sätze und Erstattungsverfahren können sich ändern.{' '}
              <strong className="text-[#d8a47f]">Achtung:</strong> Liegt deine Dividende komplett im freien Sparer-Pauschbetrag, lässt sich ausländische Quellensteuer nicht anrechnen und verfällt am Jahresende.
            </p>
          )}
        </div>

        <p className="hidden lg:block print:block text-[11px] leading-relaxed text-[#efe7dd]/60">
          Der Soli (5,5&nbsp;%) fällt nur auf die nach Quellensteuer-Anrechnung verbleibende deutsche KapESt an — deshalb bleiben bei USA/FR minimal mehr netto als in DE. Richtwerte bei {kistPct}&nbsp;% KiSt (BZSt-Stand 01.01.2026); Quellensteuer-Sätze und Erstattungsverfahren können sich ändern.{' '}
          <strong className="text-[#d8a47f]">Achtung:</strong> Liegt deine Dividende komplett im freien Sparer-Pauschbetrag, lässt sich ausländische Quellensteuer nicht anrechnen und verfällt am Jahresende.
        </p>
        </div>
      </div>

      {/* ======================== 4. AUFKLAPPBARE ANLAGE-KAP-CHECKLISTE ======================== */}
      <div className={`wb-card ${SURFACE_CONTROL} p-4 sm:p-5 lg:p-6 space-y-4`}>
        {/* Mobil (< lg): sauberer 2-Zeilen-Header */}
        <button
          type="button"
          aria-expanded={mobileKapOpen}
          onClick={() => setMobileKapOpen((prev) => !prev)}
          className="lg:hidden print:hidden flex min-h-[56px] w-full flex-col justify-center gap-1 text-left cursor-pointer"
        >
          <span className="flex w-full items-center justify-between gap-1.5">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
                <ClipboardCheck className="h-3.5 w-3.5" />
              </span>
              <span className="text-[12.5px] sm:text-sm font-semibold text-[#efe7dd] leading-tight whitespace-nowrap">
                Anlage-KAP-Checkliste
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
              <span
                className={`rounded-full border px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold tabular-nums ${
                  kapDoneCount === KAP_CHECKLIST_ITEMS.length
                    ? STATUS_POSITIVE.pill
                    : kapDoneCount > 0
                      ? 'border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]'
                      : 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/65'
                }`}
              >
                {kapDoneCount} / {KAP_CHECKLIST_ITEMS.length} erledigt
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#efe7dd]/60 transition-transform ${
                  mobileKapOpen ? 'rotate-180 text-[#e0937a]' : ''
                }`}
              />
            </span>
          </span>
          <span className="w-full text-[11.5px] leading-snug text-[#efe7dd]/60">
            {KAP_CHECKLIST_ITEMS.length} Kontrollpunkte für deine Jahresend-Routine (lokal)
          </span>
        </button>

        {/* Desktop (lg+ & Print): Original-Header */}
        <button
          type="button"
          aria-expanded={isKapOpen}
          onClick={() => setIsKapOpen((prev) => !prev)}
          className="hidden lg:flex print:flex min-h-[44px] w-full items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.12] text-[#e0937a]">
              <ClipboardCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                Anlage-KAP- &amp; Jahresend-Checkliste
              </h3>
              <p className="wb-print-muted text-xs text-[#efe7dd]/65">
                {KAP_CHECKLIST_ITEMS.length} ruhige Kontrollpunkte für deine jährliche Steuer-Routine (lokal gespeichert)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold tabular-nums whitespace-nowrap ${
                kapDoneCount === KAP_CHECKLIST_ITEMS.length
                  ? STATUS_POSITIVE.pill
                  : kapDoneCount > 0
                    ? 'border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]'
                    : 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/65'
              }`}
            >
              {kapDoneCount} / {KAP_CHECKLIST_ITEMS.length} erledigt
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#efe7dd]/60 transition-transform ${
                isKapOpen ? 'rotate-180 text-[#e0937a]' : ''
              }`}
            />
          </div>
        </button>

        {/* Mobil (< lg): 1 kompakter divide-y-Block */}
        {mobileKapOpen && (
          <div className="lg:hidden print:hidden rounded-xl border border-white/[0.08] bg-[#11100f] divide-y divide-white/[0.07]">
            {KAP_CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(rulesState.kapChecklist[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleKapItem(item.id)}
                  className={`flex min-h-[44px] w-full items-start gap-3 px-3 py-2.5 text-left transition cursor-pointer ${
                    checked ? 'bg-[#7ab093]/[0.07]' : ''
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                      checked
                        ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                        : 'border-[#e0937a]/40 bg-[#181615]'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                  <span className="min-w-0 space-y-0.5">
                    <span
                      className={`block text-xs font-semibold leading-snug ${
                        checked
                          ? 'text-[#efe7dd]/60 line-through'
                          : 'text-[#efe7dd]'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="block text-[11.5px] leading-snug text-[#efe7dd]/60">
                      {item.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Desktop (lg+ & Print): 3-Spalten-Grid */}
        {isKapOpen && (
          <div className="hidden lg:grid print:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 border-t border-white/[0.09] pt-4">
            {KAP_CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(rulesState.kapChecklist[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleToggleKapItem(item.id)}
                  className={`flex min-h-[48px] w-full items-start gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                    checked
                      ? `${STATUS_POSITIVE.border} bg-[#7ab093]/[0.07]`
                      : 'border-white/[0.08] bg-[#11100f] hover:border-[#e0937a]/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                      checked
                        ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                        : 'border-[#e0937a]/40 bg-[#181615]'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                  <span className="min-w-0 space-y-0.5">
                    <span
                      className={`block text-xs font-semibold leading-snug ${
                        checked
                          ? 'text-[#efe7dd]/60 line-through'
                          : 'text-[#efe7dd] wb-print-ink'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="wb-print-muted block text-[11px] leading-relaxed text-[#efe7dd]/60">
                      {item.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================== 5. EINMALIGES ABSCHLUSS-BAND: VERTIEFEND WEITERRECHNEN (nur Desktop lg+) ======================== */}
      {onNavigateTab && (
        <div className={`wb-no-print hidden lg:block ${SURFACE_LEDGER} p-5 space-y-3.5`}>
          <ZoneHeader
            title="Vertiefend weiterrechnen"
            className="pt-0"
            right={
              <span className="text-[11px] text-[#efe7dd]/55">
                Angrenzende Steuer- &amp; Planungsfragen in den Spezial-Tabs
              </span>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                tab: 'immobilie' as DashboardTabId,
                title: 'Immobilie',
                sub: 'AfA & 10-Jahres-Spekulationsfrist',
                icon: Home,
              },
              {
                tab: 'stellschrauben' as DashboardTabId,
                title: 'Stellschrauben',
                sub: 'Steuerfreies Sparplan-Rebalancing',
                icon: SlidersHorizontal,
              },
              {
                tab: 'entnahme' as DashboardTabId,
                title: 'Entnahme & Rente',
                sub: 'Brutto-vs.-Netto-Bedarf im Alter',
                icon: Wallet,
              },
              {
                tab: 'vermaechtnis' as DashboardTabId,
                title: 'Vermächtnis',
                sub: 'Erben, Schenken & Freibeträge',
                icon: HeartHandshake,
              },
            ].map((link) => {
              const Icon = link.icon;
              return (
                <button
                  key={link.tab}
                  type="button"
                  onClick={() => onNavigateTab(link.tab)}
                  className="group flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#171615] px-3.5 py-3 text-left hover:border-[#e0937a]/45 hover:bg-[#1b1816] transition cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[#efe7dd]">
                        {link.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[#efe7dd]/60">
                        {link.sub}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a] transition-transform group-hover:translate-x-0.5" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Genau 1 ruhiger 2-Zeilen-Disclaimer ganz unten am Ende von Zone 03 */}
      <p className="wb-print-muted flex items-start gap-2 px-1 pt-1 text-[11px] leading-relaxed text-[#efe7dd]/55">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
        <span>
          Unverbindliche Modellrechnung zur Finanzbildung (Stand&nbsp;12/2026) — keine individuelle Steuer- oder Anlageberatung.
        </span>
      </p>
    </div>
  );
};

export default TaxRulesAndPotsCard;
