import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Check,
  ChevronDown,
  Clock,
  FileText,
  History,
  Printer,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Loader2,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { todayFormattedDE } from './dateUtils';
import {
  MobileCollapsibleCheckCard,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  activateMobileZone,
  getCheckStatusMeta,
} from './MobileTabHelpers';

const STRESS_MOBILE_ZONES = [
  { id: 'stress-zone-1', num: '01', label: 'Crash-Simulator' },
  { id: 'stress-zone-2', num: '02', label: 'Historische Krisen' },
  { id: 'notfallzettel', num: '03', label: 'Notfallzettel' },
] as const;
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_TOOL,
  SURFACE_LEDGER,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { CrashReplayStage } from './CrashReplayStage';
import type { CrashReplayPoint } from './CrashReplayStage';
import type { DashboardTabId } from './dashboardConfig';
import type {
  AggregatedWealth,
  PositiveWealthGroup,
  WealthItem,
} from './WealthAllocationCard';
import { migrateLegacyWealthGroup } from './WealthAllocationCard';
import {
  HISTORICAL_CRASHES_META_NOTE,
  HISTORICAL_CRASH_REPLAYS,
  computeReplayBucketDropPct,
  computeReplayEffectiveDrop,
} from './historicalCrashesData';
import type {
  HistoricalCrashReplay,
  StressCurveShape,
} from './historicalCrashesData';
import { useToast } from '../components/ToastProvider';
import { buildExportFileBaseName } from './exports/exportHelpers';
import { exportPortalToPdf, formatPdfExportErrorToast } from './exports/pdfGenerator';
import { PrintCrashNote } from './exports/PrintCrashNote';

export type { StressCurveShape };

export interface StressCommitments {
  keepSavings?: boolean;
  monthlyCheck?: boolean;
  protectEmergency?: boolean;
  wait72h?: boolean;
  [key: string]: boolean | undefined;
}

export interface StressAssetBetas {
  reserve: number;
  etfs: number;
  einzelaktien: number;
  krypto: number;
}

export const DEFAULT_STRESS_ASSET_BETAS: StressAssetBetas = {
  reserve: 0.0,
  etfs: 1.0,
  einzelaktien: 1.15,
  krypto: 1.6,
};

export interface StresstestTabProps {
  wealthItems: WealthItem[];
  wealthAgg: AggregatedWealth;
  planAlloc: Record<PositiveWealthGroup, number>;
  monthlyNet: number;
  monthlyFixed: number;
  monthlySavings: number;
  emergencyTargetMonths: number;
  emergencyTargetEuro: number;
  targetCapital: number;
  // Persisted controls
  stressDropPct: number;
  onChangeStressDropPct: (next: number) => void;
  stressCurveShape: StressCurveShape;
  onChangeStressCurveShape: (next: StressCurveShape) => void;
  stressUseReserve: boolean;
  onChangeStressUseReserve: (next: boolean) => void;
  stressReserveDeployPct: 50 | 100;
  onChangeStressReserveDeployPct: (next: 50 | 100) => void;
  stressAssetBetas: StressAssetBetas;
  onChangeStressAssetBetas: (next: StressAssetBetas) => void;
  stressHorizonMonths: number | null;
  onChangeStressHorizonMonths: (next: number | null) => void;
  stressActiveReplayId: string | null;
  onChangeStressActiveReplayId: (next: string | null) => void;
  stressNote: string;
  onChangeStressNote: (next: string) => void;
  // Job-Schock & Notfallzettel Leitplanken
  stressJobLossEnabled?: boolean;
  onChangeStressJobLossEnabled?: (next: boolean) => void;
  stressJobLossMonths?: number;
  onChangeStressJobLossMonths?: (next: number) => void;
  stressJobLossIncomePct?: number;
  onChangeStressJobLossIncomePct?: (next: number) => void;
  stressJobLossLivingCost?: number;
  onChangeStressJobLossLivingCost?: (next: number) => void;
  stressCommitments?: Record<string, boolean>;
  onChangeStressCommitments?: (next: Record<string, boolean>) => void;
  userDisplayName?: string;
  coolDownHours?: number;
  // Navigation
  onNavigateTab: (tab: DashboardTabId) => void;
}

type CheckId = 'liquidity' | 'pain' | 'crypto' | 'reserve' | 'rule';
type CheckTone = 'ok' | 'work' | 'warn';

interface CurveMeta {
  id: StressCurveShape;
  label: string;
  shortLabel: string;
  troughMonth: number;
  flatMonths: number;
  defaultHorizon: number;
  tooltipTitle: string;
  tooltipText: string;
  description: string;
}

const CURVE_SHAPES: Record<StressCurveShape, CurveMeta> = {
  v: {
    id: 'v',
    label: 'V-Crash (schnell)',
    shortLabel: 'V-Crash',
    troughMonth: 3,
    flatMonths: 0,
    defaultHorizon: 36,
    tooltipTitle: 'V-Crash (schneller Einbruch)',
    tooltipText:
      '3 Monate schneller Rückgang bis zum Tiefpunkt, danach direkte Erholung. Ähnlich dem Corona-Einbruch 2020.',
    description: '3 Mt. runter · danach direkte Erholung',
  },
  u: {
    id: 'u',
    label: 'U-Bärenmarkt (klassisch)',
    shortLabel: 'U-Bärenmarkt',
    troughMonth: 12,
    flatMonths: 3,
    defaultHorizon: 60,
    tooltipTitle: 'U-Bärenmarkt (klassisch)',
    tooltipText:
      '12 Monate schrittweiser Rückgang, 3 Monate Bodenbildung, danach langsame Erholung. Typisch für klassische Bärenmärkte.',
    description: '12 Mt. runter + 3 Mt. Bodenbildung',
  },
  l: {
    id: 'l',
    label: 'L-Durststrecke (zäh)',
    shortLabel: 'L-Durststrecke',
    troughMonth: 18,
    flatMonths: 18,
    defaultHorizon: 84,
    tooltipTitle: 'L-Durststrecke (zähe Seitwärtsphase)',
    tooltipText:
      '18 Monate Rückgang plus 18 Monate Seitwärtsphase am Boden. Ähnlich der langen Durststrecke 2000–2007.',
    description: '18 Mt. runter + 18 Mt. Seitwärtsboden · danach Erholung',
  },
};

interface RuleTemplate {
  id: string;
  label: string;
  shortLabel: string;
  text: string;
}

const RULE_TEMPLATES: readonly RuleTemplate[] = [
  {
    id: 'calm',
    label: 'Ruhiger Sparplan',
    shortLabel: 'Ruhig',
    text: 'Ich halte meinen automatisierten Sparplan ohne Unterbrechung weiter aufrecht, öffne mein Depot höchstens einmal im Monat und treffe im Sturm keine spontanen Verkaufsentscheidungen. Mein Notgroschen bleibt vollständig unangetastet.',
  },
  {
    id: 'buyer',
    label: 'Aktiver Nachkäufer',
    shortLabel: 'Nachkauf',
    text: 'Ich lasse meinen Sparplan weiterlaufen und schichte ausschließlich meine getrennte Investitions-Reserve in klaren Tranchen (50 % ab −20 %, 50 % ab −30 %) ruhig um. Mein Notgroschen wird für Nachkäufe niemals angerührt.',
  },
  {
    id: 'cautious',
    label: 'Vorsichtig mit Check-Termin',
    shortLabel: 'Vorsichtig',
    text: 'Wenn die Märkte stark fallen, halte ich meine Positionen, deaktiviere Push-Mitteilungen und prüfe meine Strategie erst nach 72 Stunden Bedenkzeit an einem ruhigen Sonntagabend gemeinsam mit diesem Notfallzettel.',
  },
];

const COMPACT_CRISIS_LABELS: Record<string, string> = {
  'dotcom-2000': 'Dotcom · 2000–02',
  'gfc-2008': 'Finanzkrise · 2007–09',
  'corona-2020': 'Corona · 2020',
  'rates-2022': 'Zinswende · 2022',
  'tariffs-2025': 'Zollkrieg · 2025',
  'market-2026': 'Markt-Check · 12/26',
};

const CurveMiniSvg: React.FC<{ shape: StressCurveShape }> = ({ shape }) => (
  <svg
    width="22"
    height="12"
    viewBox="0 0 22 12"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    {shape === 'v' && (
      <path
        d="M1 2.5 L8.5 10 L14 3.5 L21 2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
    {shape === 'u' && (
      <path
        d="M1 2.5 C4 2.5 5 9.8 8.5 9.8 L13.5 9.8 C17 9.8 18 2.5 21 2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
    {shape === 'l' && (
      <path
        d="M1 2.5 L6.5 9.5 L15.5 9.5 L21 7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )}
  </svg>
);

const COMMITMENT_ITEMS: readonly {
  id: string;
  label: string;
  tooltipTitle?: string;
  tooltipText?: string;
}[] = [
  { id: 'keepSavings', label: 'Sparplan bleibt aktiv' },
  { id: 'monthlyCheck', label: 'Depot max. 1× / Monat öffnen' },
  { id: 'protectEmergency', label: 'Notgroschen unangetastet' },
  {
    id: 'wait72h',
    label: '72 Std. Bedenkzeit vor jedem Verkauf',
    tooltipTitle: 'Die 72-Stunden-Regel',
    tooltipText:
      'Schützt dich vor Kurzschluss-Verkäufen in der Panik: Bevor du eine Order erteilst, schläfst du drei Nächte darüber und liest deinen Notfallzettel erneut in Ruhe.',
  },
];

const DEFAULT_COMMITMENTS: Record<string, boolean> = {
  keepSavings: false,
  monthlyCheck: false,
  protectEmergency: false,
  wait72h: false,
};

interface BucketSpec {
  id: PositiveWealthGroup;
  label: string;
  shortLabel: string;
  color: string;
  maxCapPct: number;
  fixedBeta?: number;
  minBeta?: number;
  maxBeta?: number;
  stepBeta?: number;
  tooltipTitle: string;
  tooltipText: string;
}

const BUCKET_SPECS: readonly BucketSpec[] = [
  {
    id: 'notgroschen',
    label: 'Notgroschen / Tagesgeld',
    shortLabel: 'Notgroschen',
    color: '#e5dcd0',
    maxCapPct: 0,
    fixedBeta: 0.0,
    tooltipTitle: 'Notgroschen (geschützt)',
    tooltipText:
      'Liegt auf einem separaten Tagesgeldkonto und schwankt im Börsencrash nicht. Bleibt bei Nachkäufen immer 100 % unangetastet.',
  },
  {
    id: 'reserve',
    label: 'Investitions-Reserve',
    shortLabel: 'Inv.-Reserve',
    color: '#a89b8d',
    maxCapPct: 50,
    minBeta: 0.0,
    maxBeta: 0.5,
    stepBeta: 0.05,
    tooltipTitle: 'Investitions-Reserve (Cash)',
    tooltipText:
      'Standard ist 0,0× (Tagesgeld = 0 € Rückgang). Nur falls du die Reserve in kurzfristigen Anleihen/Geldmarkt hältst, kannst du manuell z. B. 0,05× setzen.',
  },
  {
    id: 'etfs',
    label: 'ETFs',
    shortLabel: 'ETFs',
    color: '#e0937a',
    maxCapPct: 95,
    fixedBeta: 1.0,
    tooltipTitle: 'ETFs (Basis-Aktienmarkt)',
    tooltipText:
      'Referenzwert 1,0×: Ein −30 %-Aktienmarkt-Crash trifft breit gestreute Aktien-ETFs direkt mit −30 %.',
  },
  {
    id: 'einzelaktien',
    label: 'Einzelaktien',
    shortLabel: 'Einzelaktien',
    color: '#c47a63',
    maxCapPct: 95,
    minBeta: 0.8,
    maxBeta: 1.8,
    stepBeta: 0.05,
    tooltipTitle: 'Einzelaktien (höhere Schwankung)',
    tooltipText:
      'Einzelne Titel schwanken im Bärenmarkt oft stärker als ein breiter Index. Standard: 1,15× (gedeckelt bei max. −95 %).',
  },
  {
    id: 'krypto',
    label: 'Krypto (z. B. Bitcoin)',
    shortLabel: 'Krypto',
    color: '#d4b37e',
    maxCapPct: 90,
    minBeta: 1.0,
    maxBeta: 2.5,
    stepBeta: 0.1,
    tooltipTitle: 'Krypto (historisch sehr volatil)',
    tooltipText:
      'Bitcoin fiel in vergangenen Zyklen historisch zwischen −77 % und −87 % vom Hoch. Deshalb ist Krypto hier bei max. −90 % gedeckelt (Standard: 1,60×).',
  },
];

const QUICK_PRESETS: readonly { value: number; title: string; subtitle: string }[] = [
  { value: 15, title: '−15 %', subtitle: 'Korrektur' },
  { value: 30, title: '−30 %', subtitle: 'Bärenmarkt' },
  { value: 50, title: '−50 %', subtitle: 'Schwerer Crash' },
];

const DEFAULT_RULE_TEMPLATE =
  'Ich halte meinen automatisierten Sparplan ohne Unterbrechung weiter aufrecht, öffne mein Depot höchstens einmal im Monat und schichte erst ab −20 % / −30 % gemäß vorher festgelegter Tranchen ruhig aus meiner Investitions-Reserve um. Mein Notgroschen bleibt vollständig unangetastet.';

const clamp = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const roundAbsLoss = (rawLoss: number): number => Math.round(Math.abs(rawLoss));

const formatEuro = (value: number): string => {
  const absRounded = roundAbsLoss(value);
  const absFormatted = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(absRounded);
  return value < 0 && absRounded > 0 ? `−${absFormatted}` : absFormatted;
};

const formatEuroAbs = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(roundAbsLoss(value));

const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(value)} %`;

const formatNumber = (value: number, digits = 1): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

const formatDurationCa = (months: number | null): string => {
  if (months === null) return '> 40 J.';
  if (months <= 0) return '0 Mt.';
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  if (yrs === 0) return `ca. ${rem} Mt.`;
  if (rem === 0) return `ca. ${yrs} J.`;
  return `ca. ${yrs} J. · ${rem} Mt.`;
};

const dotCls = (tone: CheckTone): string =>
  tone === 'ok'
    ? `${STATUS_POSITIVE.dot} shadow-[0_0_8px_rgba(122,176,147,0.45)]`
    : tone === 'warn'
      ? `${STATUS_CAUTION.dot} shadow-[0_0_8px_rgba(201,106,97,0.45)]`
      : `${STATUS_HINT.dot} shadow-[0_0_8px_rgba(216,164,127,0.42)]`;

const metricToneCls = (tone: CheckTone): string =>
  tone === 'ok'
    ? STATUS_POSITIVE.text
    : tone === 'warn'
      ? STATUS_CAUTION.text
      : STATUS_HINT.text;

const tileBorderCls = (tone: CheckTone, isOpen: boolean): string => {
  if (isOpen) {
    return 'border-[#e0937a]/55 bg-[#221a17]';
  }
  if (tone === 'warn') return 'border-[#c96a61]/[0.28] bg-[#161313] hover:border-[#c96a61]/50';
  if (tone === 'ok') return 'border-[#7ab093]/[0.24] bg-[#141715] hover:border-[#7ab093]/45';
  return 'border-white/[0.09] bg-[#161514] hover:border-[#e0937a]/35';
};

export const StresstestTab: React.FC<StresstestTabProps> = ({
  wealthItems,
  wealthAgg,
  planAlloc,
  monthlyNet,
  monthlyFixed,
  monthlySavings,
  emergencyTargetMonths,
  emergencyTargetEuro,
  targetCapital,
  stressDropPct,
  onChangeStressDropPct,
  stressCurveShape,
  onChangeStressCurveShape,
  stressUseReserve,
  onChangeStressUseReserve,
  stressReserveDeployPct,
  onChangeStressReserveDeployPct,
  stressAssetBetas,
  onChangeStressAssetBetas,
  stressHorizonMonths,
  onChangeStressHorizonMonths,
  stressActiveReplayId,
  onChangeStressActiveReplayId,
  stressNote,
  onChangeStressNote,
  stressJobLossEnabled = true,
  onChangeStressJobLossEnabled,
  stressJobLossMonths = 6,
  onChangeStressJobLossMonths,
  stressJobLossIncomePct = 60,
  onChangeStressJobLossIncomePct,
  stressJobLossLivingCost = 400,
  onChangeStressJobLossLivingCost,
  stressCommitments = DEFAULT_COMMITMENTS,
  onChangeStressCommitments,
  userDisplayName = '',
  coolDownHours = 72,
  onNavigateTab,
}) => {
  const { showToast } = useToast();
  const [openCheckId, setOpenCheckId] = useState<CheckId | null>(null);
  const [showBetas, setShowBetas] = useState(false);
  const [cryptoAsEquityPre2013, setCryptoAsEquityPre2013] = useState(false);
  const [replayAutoStartId, setReplayAutoStartId] = useState(0);
  const [replaySource, setReplaySource] = useState<'zone1' | 'zone2' | null>(null);
  const [pauseSavingsInJobLoss, setPauseSavingsInJobLoss] = useState(true);
  const [showManualMarketBox, setShowManualMarketBox] = useState(false);
  const [manualMarketDropPct, setManualMarketDropPct] = useState(12);
  const [showPainScaleMobile, setShowPainScaleMobile] = useState(false);
  const [expandedCrisisMobileId, setExpandedCrisisMobileId] = useState<string | null>(null);
  const [showJobShockMobile, setShowJobShockMobile] = useState(false);
  const [showDelayTrapMobile, setShowDelayTrapMobile] = useState(false);
  const [showRuleCardsMobile, setShowRuleCardsMobile] = useState(false);
  const replayStageRef = useRef<HTMLElement | null>(null);

  const safeDropPct = clamp(Math.round(stressDropPct * 10) / 10, 5, 65);
  const dropLabel = formatPercent(safeDropPct, safeDropPct % 1 === 0 ? 0 : 1);
  const activeReplay = HISTORICAL_CRASH_REPLAYS.find(
    (r) => r.id === stressActiveReplayId
  );
  const baseCurveMeta = CURVE_SHAPES[stressCurveShape] ?? CURVE_SHAPES.u;
  const curveMeta: CurveMeta = activeReplay
    ? {
        ...baseCurveMeta,
        troughMonth: activeReplay.troughMonth,
        flatMonths: activeReplay.flatMonths,
        defaultHorizon: activeReplay.horizonMonths,
        description: `${activeReplay.downDurationLabel} · ${activeReplay.recoveryLabel}`,
      }
    : baseCurveMeta;
  const horizonMonths = clamp(
    stressHorizonMonths ?? curveMeta.defaultHorizon,
    24,
    120
  );
  // Immobilien bleiben im Aktien-Stresstest als separater Sachwert (0 % Aktien-Crash-Beta).
  const startCapital = Math.max(
    0,
    wealthAgg.grossAssets - (wealthAgg.currentImmobilieEuro ?? 0)
  );
  const weightedReturn = Math.max(0, wealthAgg.weightedPlanReturn);
  const investedReturn = Math.max(weightedReturn, wealthAgg.investedReturn || 0);
  const monthlyRate = Math.pow(1 + weightedReturn / 100, 1 / 12) - 1;
  const monthlyRiskRate = Math.pow(1 + investedReturn / 100, 1 / 12) - 1;

  // Exact Euro amounts per positive financial bucket from live wealthItems (ohne Immobilien/Schulden)
  const bucketAmounts = useMemo(() => {
    const sums: Record<PositiveWealthGroup, number> = {
      notgroschen: 0,
      reserve: 0,
      etfs: 0,
      einzelaktien: 0,
      krypto: 0,
    };
    const financialPos = wealthItems.filter(
      (it) => it.group !== 'schuld' && it.group !== 'immobilie'
    );
    const total = financialPos.reduce((s, it) => s + Math.max(0, it.amount || 0), 0);
    if (total > 0) {
      for (const it of financialPos) {
        const g = migrateLegacyWealthGroup(it.group);
        if (g !== 'schuld') {
          sums[g] += Math.max(0, it.amount || 0);
        }
      }
    } else if (startCapital > 0) {
      const denom = Math.max(
        1,
        (planAlloc.notgroschen ?? 0) +
          (planAlloc.reserve ?? 0) +
          (planAlloc.etfs ?? 0) +
          (planAlloc.einzelaktien ?? 0) +
          (planAlloc.krypto ?? 0)
      );
      sums.notgroschen = (startCapital * (planAlloc.notgroschen ?? 0)) / denom;
      sums.reserve = (startCapital * (planAlloc.reserve ?? 0)) / denom;
      sums.etfs = (startCapital * (planAlloc.etfs ?? 0)) / denom;
      sums.einzelaktien = (startCapital * (planAlloc.einzelaktien ?? 0)) / denom;
      sums.krypto = (startCapital * (planAlloc.krypto ?? 0)) / denom;
    }
    return sums;
  }, [wealthItems, planAlloc, startCapital]);

  const notgroschenEuro = bucketAmounts.notgroschen;
  const reserveEuro = bucketAmounts.reserve;
  const investedEuro =
    bucketAmounts.etfs + bucketAmounts.einzelaktien + bucketAmounts.krypto;

  const getBetaForBucket = (id: PositiveWealthGroup): number => {
    if (id === 'notgroschen') return 0.0;
    if (id === 'etfs') return 1.0;
    if (id === 'reserve') return clamp(stressAssetBetas.reserve, 0.0, 0.5);
    if (id === 'einzelaktien') return clamp(stressAssetBetas.einzelaktien, 0.8, 1.8);
    return clamp(stressAssetBetas.krypto, 1.0, 2.5);
  };

  // Per-bucket book value drop (with pre-2013 crypto anachronism protection!)
  const bucketEffectsRaw = useMemo(() => {
    const reserveBeta = clamp(stressAssetBetas.reserve, 0.0, 0.5);
    const stockBeta = clamp(stressAssetBetas.einzelaktien, 0.8, 1.8);
    const cryptoBeta = clamp(stressAssetBetas.krypto, 1.0, 2.5);
    const isPre2013Replay = Boolean(activeReplay && !activeReplay.hasCrypto);
    return BUCKET_SPECS.map((spec) => {
      const startVal = bucketAmounts[spec.id];
      let beta =
        spec.id === 'notgroschen'
          ? 0.0
          : spec.id === 'etfs'
            ? 1.0
            : spec.id === 'reserve'
              ? reserveBeta
              : spec.id === 'einzelaktien'
                ? stockBeta
                : cryptoBeta;
      let dropPct: number;
      if (isPre2013Replay && spec.id === 'krypto') {
        if (cryptoAsEquityPre2013) {
          beta = 1.0;
          dropPct = clamp(safeDropPct * 1.0, 0, spec.maxCapPct);
        } else {
          beta = 0.0;
          dropPct = 0;
        }
      } else if (activeReplay) {
        dropPct = computeReplayBucketDropPct(activeReplay, {
          id: spec.id,
          startVal,
          beta,
          maxCapPct: spec.maxCapPct,
        });
      } else {
        dropPct =
          spec.id === 'notgroschen'
            ? 0
            : clamp(safeDropPct * beta, 0, spec.maxCapPct);
      }
      const dropEuro = startVal * (dropPct / 100);
      return {
        spec,
        startVal,
        beta,
        dropPct,
        dropEuro,
      };
    });
  }, [bucketAmounts, safeDropPct, stressAssetBetas, activeReplay, cryptoAsEquityPre2013]);

  const roundedStart = roundAbsLoss(startCapital);

  // Every asset loss is rounded as a positive integer FIRST; totalLoss is their exact sum.
  // This guarantees KPI, Chart-Badge, Panik-Karte, Schmerz-Skala and Buchwert-Effekt match 100 %.
  const bucketEffects = useMemo(
    () =>
      bucketEffectsRaw.map((item) => ({
        ...item,
        roundedDropEuro: roundAbsLoss(item.dropEuro),
      })),
    [bucketEffectsRaw]
  );

  const roundedLoss = bucketEffects.reduce((s, it) => s + it.roundedDropEuro, 0);
  const bookValueDropEuro = roundedLoss;
  const roundedTrough = Math.max(0, roundedStart - roundedLoss);

  const effectiveDropPct =
    roundedStart > 0 ? clamp((roundedLoss / roundedStart) * 100, 0, 95) : 0;
  const troughCapital = roundedTrough;
  const maxBucketDropEuro = Math.max(1, ...bucketEffects.map((e) => e.roundedDropEuro));

  // Tranche deployment logic from Investitions-Reserve only (Notgroschen 100 % protected)
  const deployPoolEuro = stressUseReserve
    ? reserveEuro * (stressReserveDeployPct / 100)
    : 0;
  const tranche1Triggered = stressUseReserve && deployPoolEuro > 0 && safeDropPct >= 20;
  const tranche2Triggered = stressUseReserve && deployPoolEuro > 0 && safeDropPct >= 30;
  const tranche1Euro = tranche1Triggered ? deployPoolEuro * 0.5 : 0;
  const tranche2Euro = tranche2Triggered ? deployPoolEuro * 0.5 : 0;
  const totalDeployedEuro = tranche1Euro + tranche2Euro;
  const remainingReserveEuro = Math.max(0, reserveEuro - totalDeployedEuro);
  const protectedCashTotal = notgroschenEuro + remainingReserveEuro;

  // Determine exact trigger months along the cosine drop curve
  const trancheMonths = useMemo(() => {
    const tM = curveMeta.troughMonth;
    let m20: number | null = null;
    let m30: number | null = null;
    for (let m = 1; m <= tM; m += 1) {
      const progress = 0.5 - 0.5 * Math.cos((Math.PI * m) / tM);
      const marketDropNow = safeDropPct * progress;
      if (m20 === null && marketDropNow >= 19.99) m20 = m;
      if (m30 === null && marketDropNow >= 29.99) m30 = m;
    }
    return { m20, m30 };
  }, [curveMeta.troughMonth, safeDropPct]);

  // Simulate full month-by-month trajectories (EXACT Euro accounting!)
  const simulation = useMemo(() => {
    const tM = curveMeta.troughMonth;
    const flatEnd = tM + curveMeta.flatMonths;
    const H = horizonMonths;

    // 1. Portfolio index for holdOnly (tracks total portfolio starting at startCapital)
    const holdOnlyValues: number[] = [];
    const phases: string[] = [];
    const marketDropAtMonth: number[] = [];

    for (let m = 0; m <= H; m += 1) {
      if (m === 0) {
        holdOnlyValues.push(roundedStart);
        phases.push('Start');
        marketDropAtMonth.push(0);
      } else if (m <= tM) {
        const progress = 0.5 - 0.5 * Math.cos((Math.PI * m) / tM);
        holdOnlyValues.push(Math.max(0, roundedStart - bookValueDropEuro * progress));
        phases.push(m === tM ? 'Tiefpunkt' : 'Rückgang');
        marketDropAtMonth.push(safeDropPct * progress);
      } else if (m <= flatEnd) {
        holdOnlyValues.push(troughCapital);
        phases.push('Bodenbildung');
        marketDropAtMonth.push(safeDropPct);
      } else {
        const prev = holdOnlyValues[m - 1];
        holdOnlyValues.push(prev * (1 + monthlyRate));
        phases.push('Erholung');
        marketDropAtMonth.push(
          Math.max(0, safeDropPct * (1 - (m - flatEnd) / Math.max(12, H - flatEnd)))
        );
      }
    }

    // 2. Unit-return factor r_m for Durchhalten + Sparplan
    // Also separate starting capital vs. new monthly savings so decomposition is EXACT!
    const series: CrashReplayPoint[] = [];
    let peakWith = Math.max(1, roundedStart);
    let peakWithout = Math.max(1, roundedStart);

    let savingsSleeve = 0;
    let extraReserveRiskSleeve = 0;
    let extraReserveCashLeft = deployPoolEuro;

    // Risk-sleeve return ratio used when reserve cash enters the market
    const riskDropRatio =
      investedEuro > 0
        ? clamp(
            (bucketEffects
              .filter(
                (e) =>
                  e.spec.id === 'etfs' ||
                  e.spec.id === 'einzelaktien' ||
                  e.spec.id === 'krypto'
              )
              .reduce((s, e) => s + e.dropEuro, 0) /
              investedEuro),
            0,
            0.95
          )
        : clamp(safeDropPct / 100, 0, 0.95);

    const riskPriceIdx: number[] = [];
    for (let m = 0; m <= H; m += 1) {
      if (m === 0) riskPriceIdx.push(1);
      else if (m <= tM) {
        const p = 0.5 - 0.5 * Math.cos((Math.PI * m) / tM);
        riskPriceIdx.push(Math.max(0.05, 1 - riskDropRatio * p));
      } else if (m <= flatEnd) {
        riskPriceIdx.push(Math.max(0.05, 1 - riskDropRatio));
      } else {
        riskPriceIdx.push(riskPriceIdx[m - 1] * (1 + monthlyRiskRate));
      }
    }

    for (let m = 0; m <= H; m += 1) {
      const holdOnlyNow = holdOnlyValues[m];
      let firedNow = 0;

      if (m > 0) {
        const stepRet =
          holdOnlyValues[m - 1] > 0
            ? holdOnlyNow / holdOnlyValues[m - 1] - 1
            : monthlyRate;
        savingsSleeve = savingsSleeve * (1 + stepRet) + monthlySavings;

        // Reserve-Nachkauf differential vs. keeping deployPoolEuro in cash
        const riskStepRet =
          riskPriceIdx[m - 1] > 0
            ? riskPriceIdx[m] / riskPriceIdx[m - 1] - 1
            : monthlyRiskRate;
        extraReserveRiskSleeve = extraReserveRiskSleeve * (1 + riskStepRet);

        if (tranche1Triggered && trancheMonths.m20 === m) {
          extraReserveCashLeft -= tranche1Euro;
          extraReserveRiskSleeve += tranche1Euro;
          firedNow += tranche1Euro;
        }
        if (tranche2Triggered && trancheMonths.m30 === m) {
          extraReserveCashLeft -= tranche2Euro;
          extraReserveRiskSleeve += tranche2Euro;
          firedNow += tranche2Euro;
        }
      }

      const withSavingsNow = holdOnlyNow + savingsSleeve;
      const reserveNetDelta =
        extraReserveCashLeft + extraReserveRiskSleeve - deployPoolEuro;
      const withReserveNow = stressUseReserve
        ? withSavingsNow + reserveNetDelta
        : withSavingsNow;

      // Panic-Verkauf im Tief + Cash (same total monthlySavings deposits at 0 %!)
      // Before/at trough: start depot drops along holdOnly + deposits go to 0 % cash
      // After trough: start depot is locked at troughCapital + deposits continue at 0 %
      const panicStartPart = m <= tM ? holdOnlyNow : troughCapital;
      const panicCashNow = panicStartPart + monthlySavings * m;

      // Running peak for true Drawdown ("Unter Wasser %")
      if (holdOnlyNow > peakWithout) peakWithout = holdOnlyNow;
      if (withSavingsNow > peakWith) peakWith = withSavingsNow;
      const ddWithout =
        peakWithout > 0 ? Math.min(0, (holdOnlyNow / peakWithout - 1) * 100) : 0;
      const ddWith =
        peakWith > 0 ? Math.min(0, (withSavingsNow / peakWith - 1) * 100) : 0;

      // Normalized share price (Start = 100 €) for Sparplan-Rabatt view
      const sharePriceIdx =
        startCapital > 0 ? Math.max(0.05, holdOnlyNow / startCapital) : 1;
      const sharesBought =
        monthlySavings > 0 ? monthlySavings / (100 * sharePriceIdx) : 0;

      series.push({
        month: m,
        phase: phases[m],
        withSavings: withSavingsNow,
        withReserve: withReserveNow,
        withoutSavings: holdOnlyNow,
        panicCash: panicCashNow,
        savingsSleeveValue: savingsSleeve,
        drawdownWithPct: ddWith,
        drawdownWithoutPct: ddWithout,
        sharePriceIdx,
        sharesBought,
        reserveTrancheFired: firedNow,
      });
    }

    // Recovery months from Crash-Start (m = 0) back to startCapital!
    // (Exact check against break-even startCapital after passing through the drop)
    let recoveryWithSavings: number | null = bookValueDropEuro <= 0 ? 0 : null;
    let recoveryWithoutSavings: number | null = bookValueDropEuro <= 0 ? 0 : null;

    if (bookValueDropEuro > 0) {
      let balW = startCapital;
      let balO = startCapital;
      for (let m = 1; m <= 480; m += 1) {
        if (m <= tM) {
          const p = 0.5 - 0.5 * Math.cos((Math.PI * m) / tM);
          const nextO = Math.max(0, startCapital - bookValueDropEuro * p);
          const stepRet = balO > 0 ? nextO / balO - 1 : 0;
          balO = nextO;
          balW = balW * (1 + stepRet) + monthlySavings;
        } else if (m <= flatEnd) {
          balO = troughCapital;
          balW = balW + monthlySavings;
        } else {
          balO = balO * (1 + monthlyRate);
          balW = balW * (1 + monthlyRate) + monthlySavings;
        }
        if (recoveryWithSavings === null && m >= tM && balW >= startCapital) {
          recoveryWithSavings = m;
        }
        if (recoveryWithoutSavings === null && m >= tM && balO >= startCapital) {
          recoveryWithoutSavings = m;
        }
        if (recoveryWithSavings !== null && recoveryWithoutSavings !== null) break;
      }
    }

    return {
      series,
      recoveryWithSavings,
      recoveryWithoutSavings,
    };
  }, [
    curveMeta,
    horizonMonths,
    startCapital,
    bookValueDropEuro,
    troughCapital,
    monthlyRate,
    monthlyRiskRate,
    monthlySavings,
    safeDropPct,
    stressUseReserve,
    deployPoolEuro,
    investedEuro,
    bucketEffects,
    tranche1Triggered,
    tranche2Triggered,
    tranche1Euro,
    tranche2Euro,
    trancheMonths,
  ]);

  const endPoint = simulation.series[simulation.series.length - 1];
  const roundedDeposits = Math.round(monthlySavings * horizonMonths);
  const roundedPanicEnd = roundedTrough + roundedDeposits;
  const roundedHoldEnd = Math.round(Math.round(endPoint.withSavings * 100) / 100);
  const roundedReserveEnd = Math.round(Math.round(endPoint.withReserve * 100) / 100);
  const roundedAdvantage = roundedHoldEnd - roundedPanicEnd;
  const roundedRecoveryGain =
    Math.round(Math.round(endPoint.withoutSavings * 100) / 100) - roundedTrough;
  const roundedDcaGain = roundedAdvantage - roundedRecoveryGain;
  const roundedReserveDelta = roundedReserveEnd - roundedHoldEnd;

  // Pain scale in Euro: Heute | 100.000 € | Target Capital
  const painScaleCards = useMemo(() => {
    const ratio = effectiveDropPct / 100;
    const safeNet = Math.max(1, monthlyNet);
    const safeSavings = Math.max(1, monthlySavings);
    const buildCard = (
      id: string,
      title: string,
      capital: number,
      highlight: boolean
    ) => {
      const lossEuro = id === 'heute' ? roundedLoss : roundAbsLoss(capital * ratio);
      const netMonths = lossEuro / safeNet;
      const savingsMonths = monthlySavings > 0 ? lossEuro / safeSavings : null;
      const workWeeks = netMonths * 4.33;
      const netYears = netMonths / 12;
      return {
        id,
        title,
        capital,
        lossEuro,
        netMonths,
        savingsMonths,
        workWeeks,
        netYears,
        highlight,
      };
    };
    return [
      buildCard('heute', `Heute (${formatEuroAbs(roundedStart)})`, roundedStart, false),
      buildCard('100k', 'Bei 100.000 € Depot', 100_000, false),
      buildCard(
        'ziel',
        `Bei deinem Ziel (${formatEuroAbs(targetCapital)})`,
        targetCapital,
        true
      ),
    ];
  }, [effectiveDropPct, roundedStart, roundedLoss, targetCapital, monthlyNet, monthlySavings]);

  // 5 Live Ampeln for Stresstest-Check
  const checkItems = useMemo(() => {
    const emMonths =
      monthlyFixed > 0 ? notgroschenEuro / monthlyFixed : 0;
    const liqTone: CheckTone =
      monthlyFixed <= 0
        ? 'work'
        : emMonths >= 6
          ? 'ok'
          : emMonths >= 3
            ? 'work'
            : 'warn';

    const targetLossEuro = targetCapital * (effectiveDropPct / 100);
    const targetPainMonths = monthlyNet > 0 ? targetLossEuro / monthlyNet : 0;
    const painTone: CheckTone =
      monthlyNet <= 0
        ? 'work'
        : targetPainMonths <= 18
          ? 'ok'
          : targetPainMonths <= 36
            ? 'work'
            : 'warn';

    const cryptoPct = wealthAgg.kryptoPct ?? 0;
    const cryptoTone: CheckTone =
      cryptoPct <= 10 ? 'ok' : cryptoPct <= 20 ? 'work' : 'warn';

    const reserveTone: CheckTone = reserveEuro > 0 ? 'ok' : 'work';

    const ruleWritten = stressNote.trim().length >= 30;
    const ruleTone: CheckTone = ruleWritten ? 'ok' : 'work';

    return [
      {
        id: 'liquidity' as CheckId,
        title: 'Liquiditäts-Puffer',
        metric:
          monthlyFixed > 0
            ? `${formatNumber(emMonths, 1)} Mt.`
            : 'Fixkosten fehlen',
        badge:
          liqTone === 'ok'
            ? 'Stark'
            : liqTone === 'work'
              ? 'Ausbau'
              : 'Knapp',
        tone: liqTone,
        detail: `Dein Notgroschen (${formatEuroAbs(notgroschenEuro)}) deckt bei ${formatEuroAbs(monthlyFixed)} Fixkosten ca. ${formatNumber(emMonths, 1)} Monate ab. Ziel: ${emergencyTargetMonths} Monate (${formatEuroAbs(emergencyTargetEuro)}).`,
        actionLabel: 'Zum Fundament',
        onAction: () => onNavigateTab('fundament'),
      },
      {
        id: 'pain' as CheckId,
        title: 'Schmerz-Faktor (Ziel)',
        metric:
          monthlyNet > 0
            ? `${formatNumber(targetPainMonths, 0)} Mt.-Netto`
            : 'Netto fehlt',
        badge:
          painTone === 'ok'
            ? 'Ruhig'
            : painTone === 'work'
              ? 'Beachten'
              : 'Sehr spürbar',
        tone: painTone,
        detail: `Ein Rückgang von −${formatPercent(effectiveDropPct, 1)} entspricht an deinem Zielkapital (${formatEuroAbs(targetCapital)}) rund −${formatEuroAbs(roundAbsLoss(targetLossEuro))} bzw. ca. ${formatNumber(targetPainMonths, 1)} Monats-Nettogehältern.`,
        actionLabel: 'Zur Schmerz-Skala',
        onAction: () => {
          setShowPainScaleMobile(true);
          requestAnimationFrame(() => {
            document
              .getElementById('stress-pain-scale')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
        },
      },
      {
        id: 'crypto' as CheckId,
        title: 'Krypto-Anteil',
        metric: `${formatPercent(cryptoPct, 1)}`,
        badge:
          cryptoTone === 'ok'
            ? 'Stabil'
            : cryptoTone === 'work'
              ? 'Schwankungsreich'
              : 'Sehr volatil',
        tone: cryptoTone,
        detail: `Bei ${formatPercent(cryptoPct, 1)} Krypto-Anteil (${formatEuroAbs(bucketAmounts.krypto)}) prägen extreme Rückgänge die psychologische Belastung im Crash stark mit.`,
        actionLabel: 'Allokation prüfen',
        onAction: () => onNavigateTab('fundament'),
      },
      {
        id: 'reserve' as CheckId,
        title: 'Nachkauf-Reserve',
        metric: reserveEuro > 0 ? formatEuroAbs(reserveEuro) : '0 €',
        badge: reserveEuro > 0 ? 'Einsatzbereit' : 'Nicht getrennt',
        tone: reserveTone,
        detail:
          reserveEuro > 0
            ? `Du hältst ${formatEuroAbs(reserveEuro)} getrennt vom Notgroschen bereit. Mit dem Toggle unten kannst du Tranchen bei −20 % / −30 % testen.`
            : 'Aktuell ist keine separate Investitions-Reserve hinterlegt. Der Notgroschen bleibt im Crash immer unangetastet.',
        actionLabel: stressUseReserve ? 'Aktiv im Simulator' : 'Nachkauf testen',
        onAction: () => {
          if (reserveEuro > 0) onChangeStressUseReserve(true);
          document
            .getElementById('stress-controls')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        },
      },
      {
        id: 'rule' as CheckId,
        title: 'Notfall-Regel',
        metric: ruleWritten ? 'Geschrieben ✓' : 'Noch offen',
        badge: ruleWritten ? 'Erledigt' : 'Offen',
        tone: ruleTone,
        detail: ruleWritten
          ? 'Deine persönliche Spielregel für ruhige Entscheidungen im Sturm ist gespeichert und druckbar.'
          : 'Schreibe heute bei klarem Kopf mindestens einen konkreten Satz auf, wie du bei −30 % reagierst.',
        actionLabel: 'Zum Notfallzettel',
        onAction: () =>
          document
            .getElementById('notfallzettel')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      },
    ];
  }, [
    monthlyFixed,
    notgroschenEuro,
    emergencyTargetMonths,
    emergencyTargetEuro,
    targetCapital,
    effectiveDropPct,
    monthlyNet,
    wealthAgg.kryptoPct,
    bucketAmounts.krypto,
    reserveEuro,
    stressNote,
    stressUseReserve,
    onNavigateTab,
    onChangeStressUseReserve,
  ]);

  // Kombi-Stresstest „Börsencrash + Jobverlust“ (strikte Trennung: Notgroschen vs. Investitions-Reserve!)
  const safeJobLossMonths = clamp(Math.round(stressJobLossMonths), 1, 18);
  const safeIncomePct = clamp(Math.round(stressJobLossIncomePct), 0, 100);
  const safeLivingCost = Math.max(0, Math.round(stressJobLossLivingCost));
  const extraSavingsOutflow = pauseSavingsInJobLoss ? 0 : monthlySavings;
  const pflichtAusgaben = monthlyFixed + safeLivingCost + extraSavingsOutflow;
  const restNetto = monthlyNet * (safeIncomePct / 100);
  const monthlyJobGap = Math.max(0, pflichtAusgaben - restNetto);
  const totalJobGapNeed = monthlyJobGap * safeJobLossMonths;
  const notgroschenRestEuro = notgroschenEuro - totalJobGapNeed;
  const notgroschenReachMonths =
    monthlyJobGap > 0 ? notgroschenEuro / monthlyJobGap : null;
  const jobLossCovered = totalJobGapNeed <= notgroschenEuro;
  const jobLossForcedSale = Math.max(0, totalJobGapNeed - notgroschenEuro);
  const forcedSaleAfterReserve = Math.max(0, jobLossForcedSale - reserveEuro);
  const dropFrac = clamp(effectiveDropPct / 100, 0, 0.9);
  const jobLossPenaltyEuro =
    jobLossForcedSale > 0 && dropFrac > 0
      ? jobLossForcedSale * (dropFrac / Math.max(0.1, 1 - dropFrac))
      : 0;
  const pausedSavingsEuro = monthlySavings * safeJobLossMonths;

  // Mini-Aha-Box „Zöger-Falle“ (6 Mt. / 12 Mt. zu spät wieder einsteigen)
  // Modell-Orientierung: Im Schnitt der ersten 24 Mt. nach dem Tief holt der Markt den Großteil auf.
  const hesitateMiss6Euro = Math.round(roundedLoss * (6 / 24));
  const hesitateMiss12Euro = Math.round(roundedLoss * (12 / 24));

  const handleSelectCurveShape = (shape: StressCurveShape) => {
    onChangeStressCurveShape(shape);
    onChangeStressHorizonMonths(CURVE_SHAPES[shape].defaultHorizon);
    onChangeStressActiveReplayId(null);
    setReplaySource(null);
  };

  const scrollToReplayStage = () => {
    activateMobileZone('stress-zone-1', { tabKey: 'stresstest' });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = replayStageRef.current ?? document.getElementById('crash-zeitmaschine');
        if (!el) return;
        const offset = typeof window !== 'undefined' && window.innerWidth < 1024 ? 76 : 96;
        const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: 'smooth' });
      });
    });
  };

  const handleApplyReplay = (replay: HistoricalCrashReplay, source: 'zone1' | 'zone2' = 'zone2') => {
    onChangeStressDropPct(replay.marketDropPct);
    onChangeStressCurveShape(replay.curveShape);
    onChangeStressHorizonMonths(replay.horizonMonths);
    onChangeStressActiveReplayId(replay.id);
    setReplaySource(source);
    setReplayAutoStartId((n) => n + 1);
    if (source === 'zone2') {
      scrollToReplayStage();
    }
  };

  const handleJumpToAllCrises = () => {
    activateMobileZone('stress-zone-2', { tabKey: 'stresstest' });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.getElementById('stress-zone-2');
        if (!el) return;
        const offset = typeof window !== 'undefined' && window.innerWidth < 1024 ? 76 : 96;
        const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: 'smooth' });
      });
    });
  };

  const handleApplyManualMarket = () => {
    const safeManual = clamp(Math.round(manualMarketDropPct * 10) / 10, 5, 65);
    onChangeStressActiveReplayId(null);
    setReplaySource(null);
    onChangeStressCurveShape('v');
    onChangeStressHorizonMonths(CURVE_SHAPES.v.defaultHorizon);
    onChangeStressDropPct(safeManual);
    setReplayAutoStartId((n) => n + 1);
    scrollToReplayStage();
  };

  const handleResetReplay = () => {
    onChangeStressActiveReplayId(null);
    setReplaySource(null);
    onChangeStressDropPct(30);
    onChangeStressCurveShape('u');
    onChangeStressHorizonMonths(CURVE_SHAPES.u.defaultHorizon);
  };

  const handleToggleCommitment = (id: string) => {
    if (!onChangeStressCommitments) return;
    onChangeStressCommitments({
      ...stressCommitments,
      [id]: !stressCommitments[id],
    });
  };

  const [isExportingCrashPdf, setIsExportingCrashPdf] = useState<boolean>(false);

  const handlePrintEmergencySheet = async () => {
    if (isExportingCrashPdf) return;
    setIsExportingCrashPdf(true);
    try {
      await exportPortalToPdf({
        mode: 'crash',
        baseName: buildExportFileBaseName('Crash-Notfallzettel', userDisplayName),
        titleLabel: 'Crash-Notfallzettel',
      });
    } catch (err) {
      console.error('[PDF-Export] Crash-Notfallzettel fehlgeschlagen:', err);
      showToast({
        message: formatPdfExportErrorToast(err),
        tone: 'error',
      });
    } finally {
      setIsExportingCrashPdf(false);
    }
  };

  const handleResetBetas = () => {
    onChangeStressAssetBetas({ ...DEFAULT_STRESS_ASSET_BETAS });
  };

  const sliderProgress = ((safeDropPct - 5) / 60) * 100;
  const replayKey = `${safeDropPct}|${stressCurveShape}|${horizonMonths}|${stressActiveReplayId ?? 'custom'}|${cryptoAsEquityPre2013}`;

  return (
    <MobileZoneProvider tabKey="stresstest" zones={STRESS_MOBILE_ZONES}>
    <div className="space-y-6">
      <MobileZoneJumpBar
        ariaLabel="Abschnitte im Bereich Stresstest"
        zones={STRESS_MOBILE_ZONES}
      />

      {/* ===== STRESSTEST-CHECK (5 Live-Ampeln) ===== */}
      {(() => {
        const stressOkCount = checkItems.filter((c) => c.tone === 'ok').length;
        const stressCheckStatus = getCheckStatusMeta(stressOkCount, checkItems.length);
        return (
      <MobileCollapsibleCheckCard
        title="Stresstest-Check"
        passedCount={stressOkCount}
        totalCount={checkItems.length}
      >
      <section className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-5 space-y-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#e0937a] shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#e0937a] wb-print-accent">
              Stresstest-Check · 5 Live-Ampeln
            </h3>
            <InfoTooltip
              title="Dein persönlicher Krisen-Check"
              text="Prüft live aus deinem Fundament, wie gut dein Puffer, deine Nervenstärke am Zielkapital, dein Krypto-Anteil, deine Reserve und deine schriftliche Regel aufgestellt sind. Tippe eine Kachel an für Details."
            />
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${stressCheckStatus.pillClass}`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${stressCheckStatus.dotClass}`} />
            <span>{stressCheckStatus.label}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2 items-start">
          {checkItems.map((item) => {
            const isOpen = openCheckId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition ${tileBorderCls(item.tone, isOpen)}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenCheckId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[44px] w-full flex-col gap-1.5 p-2.5 text-left cursor-pointer"
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotCls(item.tone)}`} />
                      <span className="text-[11px] font-semibold leading-snug text-[#efe7dd] wb-print-ink truncate">
                        {item.title}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#efe7dd]/50 transition-transform ${
                        isOpen ? 'rotate-180 text-[#e0937a]' : ''
                      }`}
                    />
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-1.5 gap-y-0.5 pl-3.5">
                    <span
                      className={`text-[12px] font-bold tabular-nums leading-tight whitespace-nowrap ${metricToneCls(
                        item.tone
                      )}`}
                    >
                      {item.metric}
                    </span>
                    <span className="text-[9.5px] text-[#efe7dd]/60 leading-tight whitespace-nowrap shrink-0">
                      {item.badge}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-white/[0.08] px-3 pb-3 pt-2.5 space-y-2.5">
                    <p className="text-[11.5px] leading-relaxed text-[#efe7dd]/[0.78]">
                      {item.detail}
                    </p>
                    <button
                      type="button"
                      onClick={item.onAction}
                      className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      </MobileCollapsibleCheckCard>
        );
      })()}

      <MobileZonePanel zoneId="stress-zone-1" className="space-y-6">
      {/* ===== TRENN-LABEL ZONE 01 ===== */}
      <ZoneHeader id="stress-zone-1" num="01" title="Crash-Simulator & Verhaltens-Duell" className="scroll-mt-28 pt-1" />

      {/* ===== A) STEUERPULT (SURFACE_CONTROL) ===== */}
      <section
        id="stress-controls"
        className={`wb-card wb-print-bg-soft ${SURFACE_CONTROL} p-4 sm:p-6 space-y-5`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="wb-print-ink inline-flex items-center gap-1.5 font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              <span>Crash-Szenario einstellen</span>
              <InfoTooltip
                title="−15 % / −30 % / −50 %"
                text="Korrektur (−10 bis −19 %) kommt statistisch alle paar Jahre vor, Bärenmarkt (−20 bis −39 %) etwa alle 4–6 Jahre, schwere Crashs (−40 %+) selten — dann aber heftig."
              />
            </h3>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Prüfe Tiefe, Verlaufsform und optionalen Nachkauf aus deiner Reserve. Dein Notgroschen bleibt immer unberührt.
            </p>
          </div>

          {/* Quick-Presets */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="grid grid-cols-3 gap-2 items-stretch">
              {QUICK_PRESETS.map((preset) => {
                const active = safeDropPct === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      onChangeStressDropPct(preset.value);
                      onChangeStressActiveReplayId(null);
                      setReplaySource(null);
                    }}
                    className={`flex h-[54px] min-h-[54px] flex-col items-center justify-center rounded-xl border px-3 py-1.5 text-center transition cursor-pointer ${
                      active
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/45'
                    }`}
                  >
                    <span className="text-xs font-bold tabular-nums leading-tight whitespace-nowrap">
                      {preset.title}
                    </span>
                    <span className="text-[10px] text-[#efe7dd]/[0.58] leading-tight whitespace-nowrap">
                      {preset.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Historical Replay Banner */}
        {activeReplay && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.08] px-3.5 py-2.5 text-xs">
            <div className="space-y-0.5 text-[#efe7dd]/90">
              <p>
                <span className="mr-2 inline-flex items-center gap-1 rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#e0937a]">
                  Aktiv im Chart
                </span>
                <strong className="text-[#efe7dd]">
                  {activeReplay.period} · {activeReplay.title}
                </strong>{' '}
                <span className="text-[#efe7dd]/70 tabular-nums">
                  (−{formatPercent(activeReplay.marketDropPct, 1)} · {activeReplay.badgeLabel} ·{' '}
                  {activeReplay.downDurationLabel})
                </span>
              </p>
              {!activeReplay.hasCrypto && (
                <p className="text-[11px] text-[#d8a47f]">
                  {activeReplay.cryptoNote}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleResetReplay}
              className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-white/15 bg-[#0e0c0c] px-3 text-[11px] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/55 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
            >
              Zurück zu frei wählbar
            </button>
          </div>
        )}

        {/* Slider −5 % bis −65 % */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <label htmlFor="stress-drop-slider" className="text-[#efe7dd]/80 font-medium">
                Simulierter Aktienmarkt-Rückgang
              </label>
              <InfoTooltip
                title="Simulierter Aktienmarkt-Rückgang"
                text="Bezieht sich auf reine Aktien-ETFs (ETF-Kern = 1,00×). Dein Gesamtdepot fällt weniger stark, solange Notgroschen und Reserve in Cash liegen — Krypto dagegen stärker."
              />
            </div>
            <span className="wb-print-accent font-bold text-[#e0937a] tabular-nums">
              −{dropLabel}{' '}
              <span className="font-normal text-[#efe7dd]/65">
                (Depot gesamt: −{formatPercent(effectiveDropPct, 1)})
              </span>
            </span>
          </div>
          <input
            id="stress-drop-slider"
            type="range"
            min={5}
            max={65}
            step={1}
            value={safeDropPct}
            onChange={(e) => {
              onChangeStressDropPct(Number(e.target.value));
              onChangeStressActiveReplayId(null);
              setReplaySource(null);
            }}
            className="wb-slider"
            style={{
              background: `linear-gradient(to right, #e0937a 0%, #e0937a ${sliderProgress}%, #252220 ${sliderProgress}%, #252220 100%)`,
            }}
          />
          <div className="flex justify-between text-[10.5px] text-[#efe7dd]/50 tabular-nums">
            <span>−5 %</span>
            <span>−20 %</span>
            <span>−35 %</span>
            <span>−50 %</span>
            <span>−65 %</span>
          </div>
        </div>

        {/* Verlaufsform V / U / L + Nachkauf-Toggle */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 pt-1 items-stretch">
          <div className="xl:col-span-7 flex flex-col gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/65">
              Verlaufsform wählen
            </p>
            {/* Mobile (< lg): kompaktes grid-cols-3 Segmented-Control + 1 Beschreibungszeile + Sprunglink */}
            <div className="lg:hidden print:hidden space-y-1.5">
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#0d0c0c] p-1">
                {(['v', 'u', 'l'] as StressCurveShape[]).map((shapeId) => {
                  const isActive = stressCurveShape === shapeId;
                  const compactLabel =
                    shapeId === 'v' ? 'V-Crash' : shapeId === 'u' ? 'U-Markt' : 'L-Phase';
                  return (
                    <button
                      key={shapeId}
                      type="button"
                      onClick={() => handleSelectCurveShape(shapeId)}
                      aria-pressed={isActive}
                      className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'border border-[#e0937a]/60 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
                      }`}
                    >
                      <span className={isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]/55'}>
                        <CurveMiniSvg shape={shapeId} />
                      </span>
                      <span>{compactLabel}</span>
                    </button>
                  );
                })}
              </div>
              <div className="space-y-0.5 px-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#efe7dd]/65 leading-snug tabular-nums">
                    {CURVE_SHAPES[stressCurveShape].description} ·{' '}
                    {CURVE_SHAPES[stressCurveShape].defaultHorizon} Mt.
                  </p>
                  <span className="shrink-0">
                    <InfoTooltip
                      title={CURVE_SHAPES[stressCurveShape].tooltipTitle}
                      text={CURVE_SHAPES[stressCurveShape].tooltipText}
                    />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={scrollToReplayStage}
                  className="inline-flex min-h-[28px] items-center gap-1 text-[11px] font-medium text-[#e0937a]/90 hover:text-[#e0937a] transition cursor-pointer"
                >
                  <span>Steuert die Zeitmaschine ↓</span>
                </button>
              </div>
            </div>

            {/* Desktop (lg+) & Print: 3 Vollkarten gleich hoch + ruhige 2-Zeilen-Subline */}
            <div className="hidden lg:grid print:grid grid-cols-3 gap-2 items-stretch flex-1">
              {(['v', 'u', 'l'] as StressCurveShape[]).map((shapeId) => {
                const meta = CURVE_SHAPES[shapeId];
                const isActive = stressCurveShape === shapeId;
                return (
                  <div
                    key={shapeId}
                    className={`flex h-full min-h-[68px] items-start justify-between gap-1.5 rounded-xl border px-3 py-2.5 transition ${
                      isActive
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.14] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0d0c0c] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/45'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectCurveShape(shapeId)}
                      aria-pressed={isActive}
                      className="flex h-full flex-1 flex-col items-start justify-center text-left cursor-pointer"
                    >
                      <span className="text-xs font-semibold leading-tight whitespace-nowrap">
                        {meta.label}
                      </span>
                      <span className="mt-1 text-[10.5px] text-[#efe7dd]/[0.58] leading-snug tabular-nums">
                        {meta.troughMonth}{'\u00a0'}Mt. runter · ca.{'\u00a0'}{meta.defaultHorizon}{'\u00a0'}Mt. Erholung
                      </span>
                    </button>
                    <span className="pt-0.5 shrink-0">
                      <InfoTooltip title={meta.tooltipTitle} text={meta.tooltipText} />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-5 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/65">
                Nachkauf-Option
              </p>
              <InfoTooltip
                title="Investitions-Reserve in Tranchen nutzen"
                text="Eine Tranche ist eine Teil-Portion: Du investierst deine Reserve nicht auf einmal, sondern gestaffelt (z. B. 50 % bei −20 % und 50 % bei −30 %). Dein Notgroschen bleibt unberührt."
              />
            </div>
            <div
              className={`rounded-xl border px-3 py-2.5 transition flex flex-col justify-center ${
                stressUseReserve
                  ? 'space-y-2.5 border-[#7ab093]/40 bg-[#7ab093]/[0.07]'
                  : 'lg:flex-1 lg:h-full border-white/10 bg-[#0d0c0c]'
              }`}
            >
              <button
                type="button"
                role="switch"
                aria-checked={stressUseReserve}
                onClick={() => onChangeStressUseReserve(!stressUseReserve)}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-[#efe7dd]">
                    + Investitions-Reserve in Tranchen nutzen
                  </span>
                  <span className="block text-[10.5px] text-[#efe7dd]/60">
                    {reserveEuro > 0
                      ? `Verfügbar: ${formatEuroAbs(reserveEuro)} · Notgroschen bleibt geschützt`
                      : 'Keine Investitions-Reserve vorhanden (0 €)'}
                  </span>
                </span>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                    stressUseReserve
                      ? 'border-[#7ab093]/70 bg-[#7ab093]/35'
                      : 'border-white/20 bg-white/[0.06]'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full transition-transform ${
                      stressUseReserve
                        ? 'translate-x-5 bg-[#7ab093]'
                        : 'translate-x-1 bg-[#efe7dd]/65'
                    }`}
                  />
                </span>
              </button>

              {stressUseReserve && (
                <div className="space-y-2 border-t border-white/[0.08] pt-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-[#efe7dd]/75">Anteil der Reserve:</span>
                    <div className="flex items-center gap-1.5">
                      {([50, 100] as const).map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => onChangeStressReserveDeployPct(pct)}
                          className={`min-h-[44px] sm:min-h-[36px] rounded-lg border px-3 text-xs font-semibold tabular-nums transition cursor-pointer ${
                            stressReserveDeployPct === pct
                              ? 'border-[#7ab093] bg-[#7ab093]/20 text-[#7ab093]'
                              : 'border-white/10 bg-[#121212] text-[#efe7dd]/70 hover:border-[#7ab093]/45'
                          }`}
                        >
                          {pct} %
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[10.5px] leading-snug text-[#efe7dd]/65 tabular-nums">
                    {reserveEuro <= 0
                      ? 'Trage im Tab Fundament eine Investitions-Reserve ein, um Tranchen zu testen.'
                      : safeDropPct < 20
                        ? 'Tranchen starten erst ab −20 % und −30 % Rückgang.'
                        : safeDropPct < 30
                          ? `Tranche 1 greift bei −20 % (${formatEuroAbs(tranche1Euro)}). Tranche 2 erst ab −30 %.`
                          : `Tranche 1 bei −20 % (${formatEuroAbs(tranche1Euro)}) + Tranche 2 bei −30 % (${formatEuroAbs(tranche2Euro)}). Notgroschen (${formatEuroAbs(notgroschenEuro)}) bleibt 100 % unangetastet.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Aufklappbare Crash-Faktoren je Assetklasse */}
        <div className="border-t border-white/[0.08] pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBetas((prev) => !prev)}
              aria-expanded={showBetas}
              className="flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-xl px-1 text-left cursor-pointer hover:text-[#e0937a] transition"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-[#efe7dd]/85">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#e0937a]" />
                <span>Crash-Faktoren je Assetklasse anpassen</span>
                <span className="hidden sm:inline text-[11px] font-normal text-[#efe7dd]/55 tabular-nums">
                  (Reserve: {formatNumber(getBetaForBucket('reserve'), 2)}× · ETFs:{' '}
                  {formatNumber(getBetaForBucket('etfs'), 2)}× · Aktien:{' '}
                  {formatNumber(getBetaForBucket('einzelaktien'), 2)}× · Krypto:{' '}
                  {formatNumber(getBetaForBucket('krypto'), 2)}×)
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#efe7dd]/55 transition-transform ${
                  showBetas ? 'rotate-180 text-[#e0937a]' : ''
                }`}
              />
            </button>
            <InfoTooltip
              title="Crash-Faktoren je Assetklasse"
              text="Beispiel 1,60× = fällt 1,6-mal so stark wie ein breit gestreuter Aktien-ETF (bei −30 % Markt also ca. −48 %). 0,00× = bleibt stabil."
            />
          </div>

          {showBetas && (
            <div className="mt-3 space-y-3 rounded-xl border border-white/[0.08] bg-[#121110] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#efe7dd]/[0.68]">
                  Steuere, wie stark jede Anlageklasse auf den Aktienmarkt-Rückgang reagiert.
                </p>
                <button
                  type="button"
                  onClick={handleResetBetas}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 px-3 text-[11px] font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Standardwerte</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {BUCKET_SPECS.map((spec) => {
                  const beta = getBetaForBucket(spec.id);
                  const dropHere =
                    spec.id === 'notgroschen'
                      ? 0
                      : clamp(safeDropPct * beta, 0, spec.maxCapPct);
                  const isFixed = spec.fixedBeta !== undefined;
                  return (
                    <div
                      key={spec.id}
                      className="rounded-xl border border-white/[0.07] bg-[#181615] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#efe7dd] leading-tight">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: spec.color }}
                          />
                          <span>{spec.shortLabel}</span>
                        </span>
                        <InfoTooltip
                          title={spec.tooltipTitle}
                          text={spec.tooltipText}
                        />
                      </div>

                      <div className="flex items-baseline justify-between gap-1 tabular-nums">
                        <span className="text-sm font-bold text-[#e0937a]">
                          {formatNumber(beta, 2)}×
                        </span>
                        <span
                          className={`text-[11px] ${
                            dropHere === 0
                              ? STATUS_POSITIVE.text
                              : 'text-[#efe7dd]/65'
                          }`}
                        >
                          {dropHere === 0
                            ? spec.id === 'notgroschen'
                              ? '0 € · geschützt'
                              : '0 € (stabil)'
                            : `−${formatPercent(dropHere, 0)}`}
                        </span>
                      </div>

                      {isFixed ? (
                        <p className="text-[10.5px] text-[#efe7dd]/50 leading-snug">
                          {spec.id === 'notgroschen'
                            ? 'Fest geschützt'
                            : 'Basis-Referenz'}
                        </p>
                      ) : (
                        <input
                          type="range"
                          min={spec.minBeta}
                          max={spec.maxBeta}
                          step={spec.stepBeta}
                          value={beta}
                          aria-label={`Crash-Faktor ${spec.label}`}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onChangeStressAssetBetas({
                              ...stressAssetBetas,
                              [spec.id]: val,
                            });
                          }}
                          className="wb-slider"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===== B) 4 KLARE KPI-KARTEN (SURFACE_DATA) ===== */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 lg:gap-3">
        <div className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-3 lg:p-4 space-y-1 lg:space-y-1.5`}>
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[10px] lg:text-[10.5px] font-semibold uppercase tracking-[0.1em] lg:tracking-[0.14em] text-[#efe7dd]/65 leading-tight">
              Buchwert-Rückgang
              <span className="hidden lg:inline"> (Tief)</span>
            </span>
            <InfoTooltip
              title="Buchwert-Rückgang am Tiefpunkt"
              text="Zeigt den reinen Kursrückgang im tiefsten Punkt der Simulation – solange du nicht verkaufst, ist das nur ein Buchverlust auf dem Papier."
            />
          </div>
          <p className="wb-print-ink font-serif-elegant text-lg sm:text-2xl font-bold text-[#c96a61] tabular-nums leading-tight">
            {roundedLoss > 0 ? `−${formatEuroAbs(roundedLoss)}` : '0 €'}
          </p>
          <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
            −{formatPercent(effectiveDropPct, 1)} · Tief: {formatEuroAbs(troughCapital)}
          </p>
        </div>

        <div className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-3 lg:p-4 space-y-1 lg:space-y-1.5`}>
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[10px] lg:text-[10.5px] font-semibold uppercase tracking-[0.1em] lg:tracking-[0.14em] text-[#efe7dd]/65 leading-tight">
              Geschützte Liquidität
            </span>
            <InfoTooltip
              title="Deine sichere Cash-Basis"
              text="Notgroschen plus verbleibende Investitions-Reserve. Wenn der Reserve-Nachkauf aktiv ist, sinkt nur die Reserve um die ausgelösten Tranchen – der Notgroschen bleibt 100 % unberührt."
            />
          </div>
          <p className="wb-print-ink font-serif-elegant text-lg sm:text-2xl font-bold text-[#7ab093] tabular-nums leading-tight">
            {formatEuroAbs(protectedCashTotal)}
          </p>
          <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
            <span className="lg:hidden">
              NG {formatEuroAbs(notgroschenEuro)} + Res. {formatEuroAbs(remainingReserveEuro)}
            </span>
            <span className="hidden lg:inline">
              Notgroschen {formatEuroAbs(notgroschenEuro)} + Reserve{' '}
              {formatEuroAbs(remainingReserveEuro)}
            </span>
          </p>
        </div>

        <div className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-3 lg:p-4 space-y-1 lg:space-y-1.5`}>
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[10px] lg:text-[10.5px] font-semibold uppercase tracking-[0.1em] lg:tracking-[0.14em] text-[#efe7dd]/65 leading-tight">
              Erholung mit Sparplan
            </span>
            <InfoTooltip
              title="Dauer ab Crash-Start mit Sparrate"
              text={`Misst die Monate vom Crash-Start (Monat 0) bis dein Depot inklusive weiterlaufendem Sparplan (${formatEuroAbs(monthlySavings)}/Mt.) wieder bei ${formatEuroAbs(startCapital)} steht.`}
            />
          </div>
          <p className="wb-print-ink font-serif-elegant text-lg sm:text-2xl font-bold text-[#e0937a] tabular-nums leading-tight">
            {formatDurationCa(simulation.recoveryWithSavings)}
          </p>
          <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
            bis {formatEuroAbs(startCapital)}
            <span className="hidden lg:inline"> ab Crash-Start</span>
          </p>
        </div>

        <div className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-3 lg:p-4 space-y-1 lg:space-y-1.5`}>
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[10px] lg:text-[10.5px] font-semibold uppercase tracking-[0.1em] lg:tracking-[0.14em] text-[#efe7dd]/65 leading-tight">
              Erholung ohne Sparplan
            </span>
            <InfoTooltip
              title="Reine Rendite-Erholung"
              text="Misst die Dauer vom Crash-Start bis zur Rückkehr allein durch Kursgewinne ohne neue Einzahlungen. Echte Krisen dauerten historisch zwischen ca. 6 Monaten und über 13 Jahren."
            />
          </div>
          <p className="wb-print-ink font-serif-elegant text-lg sm:text-2xl font-bold text-[#efe7dd] tabular-nums leading-tight">
            {formatDurationCa(simulation.recoveryWithoutSavings)}
          </p>
          <p className="text-[10.5px] lg:text-[11px] text-[#efe7dd]/65 tabular-nums leading-snug">
            Rendite {formatPercent(weightedReturn, 2, 2)} p.{'\u00a0'}a.
          </p>
        </div>
      </section>

      {/* ===== C & D) ANIMIERTE CRASH-ZEITMASCHINE + PANIK VS. DURCHHALTEN ===== */}
      <CrashReplayStage
        containerRef={replayStageRef}
        series={simulation.series}
        horizonMonths={horizonMonths}
        troughMonth={curveMeta.troughMonth}
        flatMonths={curveMeta.flatMonths}
        recoveryWithSavings={simulation.recoveryWithSavings}
        recoveryWithoutSavings={simulation.recoveryWithoutSavings}
        startCapital={roundedStart}
        troughCapital={roundedTrough}
        roundedLoss={roundedLoss}
        effectiveDropPct={effectiveDropPct}
        monthlySavings={monthlySavings}
        weightedReturn={weightedReturn}
        reserveEuro={reserveEuro}
        notgroschenEuro={notgroschenEuro}
        totalDeployedEuro={totalDeployedEuro}
        stressUseReserve={stressUseReserve}
        curveShortLabel={curveMeta.shortLabel}
        curveSubtitle={curveMeta.description}
        activeReplay={activeReplay}
        replaySource={replaySource}
        onSelectReplay={(replay) => {
          if (!replay) {
            handleResetReplay();
          } else {
            handleApplyReplay(replay, 'zone1');
          }
        }}
        onJumpToAllCrises={handleJumpToAllCrises}
        onTriggerReserveBuy={() => onChangeStressUseReserve(true)}
        replayKey={replayKey}
        autoPlayToken={replayAutoStartId}
        roundedPanicEnd={roundedPanicEnd}
        roundedHoldEnd={roundedHoldEnd}
        roundedReserveEnd={roundedReserveEnd}
        roundedDeposits={roundedDeposits}
        roundedAdvantage={roundedAdvantage}
        roundedRecoveryGain={roundedRecoveryGain}
        roundedDcaGain={roundedDcaGain}
        roundedReserveDelta={roundedReserveDelta}
      />

      {/* ===== E) NEUES AHA-HIGHLIGHT: SCHMERZ-SKALA IN EURO ===== */}
      <section
        id="stress-pain-scale"
        className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-6 space-y-4`}
      >
        <div className="space-y-1 lg:space-y-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="sm:hidden shrink-0">
                <InfoTooltip
                  title="Was bedeutet ein Crash in echten Arbeitsmonaten?"
                  text="Prozentzahlen klingen harmlos – Euro-Beträge in Monats-Nettogehältern zeigen ehrlich, ob du deine Asset-Aufteilung auch bei großem Depot noch ruhig aushältst."
                />
              </span>
              <h3 className="text-xs font-bold uppercase tracking-[0.14em] sm:tracking-[0.16em] lg:tracking-[0.18em] text-[#e0937a] wb-print-accent truncate sm:whitespace-normal">
                <span className="sm:hidden">Schmerz-Skala (−{formatPercent(effectiveDropPct, 1)})</span>
                <span className="hidden sm:inline">
                  Schmerz-Skala in Euro · derselbe Rückgang (−{formatPercent(effectiveDropPct, 1)})
                </span>
              </h3>
              <span className="hidden sm:inline-flex shrink-0">
                <InfoTooltip
                  title="Was bedeutet ein Crash in echten Arbeitsmonaten?"
                  text="Prozentzahlen klingen harmlos – Euro-Beträge in Monats-Nettogehältern zeigen ehrlich, ob du deine Asset-Aufteilung auch bei großem Depot noch ruhig aushältst."
                />
              </span>
            </div>
            <span className="hidden lg:inline print:inline shrink-0 text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
              Basis: {formatEuroAbs(monthlyNet)} Netto/Mt.
            </span>
            <button
              type="button"
              aria-expanded={showPainScaleMobile}
              onClick={() => setShowPainScaleMobile((v) => !v)}
              className="wb-no-print lg:hidden print:hidden inline-flex shrink-0 min-h-[38px] items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 text-[11px] font-semibold text-[#e0937a] cursor-pointer whitespace-nowrap"
            >
              <span>{showPainScaleMobile ? 'Einklappen' : 'Öffnen'}</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showPainScaleMobile ? 'rotate-180' : ''}`} />
            </button>
          </div>
          <p className="lg:hidden print:hidden text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
            Basis: {formatEuroAbs(monthlyNet)} Netto/Mt.
          </p>
        </div>

        <div className={showPainScaleMobile ? 'space-y-4' : 'hidden lg:block lg:space-y-4 print:block'}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {painScaleCards.map((card) => (
            <div
              key={card.id}
              className={`rounded-xl border p-4 space-y-1.5 ${
                card.highlight
                  ? 'border-[#e0937a]/40 bg-[#181311]'
                  : 'border-white/[0.09] bg-[#141312]'
              }`}
            >
              <p className="text-[11px] font-semibold text-[#efe7dd]/[0.72]">
                {card.title}
              </p>
              <p className="font-serif-elegant text-2xl font-bold text-[#c96a61] tabular-nums">
                {card.lossEuro > 0 ? `−${formatEuroAbs(card.lossEuro)}` : '0 €'}
              </p>
              <div className="space-y-0.5 text-[11.5px] text-[#efe7dd]/[0.72] tabular-nums">
                <p>
                  ca. <strong className="text-[#efe7dd]">{formatNumber(card.netMonths, 1)}</strong>{' '}
                  Monats-Netto
                </p>
                <p className={card.netMonths >= 12 ? 'text-[#e0937a]/90 font-medium' : 'text-[#efe7dd]/65'}>
                  {card.netMonths < 12
                    ? `ca. ${Math.round(card.workWeeks)} Arbeitswochen Netto`
                    : `ca. ${formatNumber(card.netYears, 1)} Jahre Netto-Arbeit`}
                </p>
                <p className="text-[11px] text-[#efe7dd]/50">
                  {card.savingsMonths !== null
                    ? `ca. ${formatNumber(card.savingsMonths, 1)} Monats-Sparraten`
                    : 'Keine Sparrate hinterlegt'}
                </p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs sm:text-sm leading-relaxed text-[#efe7dd]/80">
          <strong className="text-[#e0937a]">Wichtig:</strong> Prüfe nicht nur, ob du{' '}
          <strong className="tabular-nums text-[#efe7dd]">
            {painScaleCards[0].lossEuro > 0 ? `−${formatEuroAbs(painScaleCards[0].lossEuro)}` : '0 €'}
          </strong>{' '}
          heute aushältst – sondern ob du auch bei{' '}
          <strong className="tabular-nums text-[#efe7dd]">
            {painScaleCards[2].lossEuro > 0 ? `−${formatEuroAbs(painScaleCards[2].lossEuro)}` : '0 €'}
          </strong>{' '}
          später noch ruhig schlafen kannst.
        </p>
        </div>
      </section>

      {/* ===== F) BUCHWERT-EFFEKT JE ASSETKLASSE (SURFACE_LEDGER) ===== */}
      <section className={`wb-card wb-print-bg-soft ${SURFACE_LEDGER} p-4 sm:p-5 lg:py-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#e0937a] wb-print-accent">
              Buchwert-Effekt je Assetklasse
            </h3>
            <InfoTooltip
              title="Aufschlüsselung des Rückgangs"
              text="Zeigt exakt, welche Anlageklasse wie viel zum Buchwert-Rückgang beiträgt. Notgroschen und Investitions-Reserve stehen standardmäßig bei 0 € (stabil)."
            />
          </div>
          <span className="text-[11px] text-[#efe7dd]/65 tabular-nums">
            Start: {formatEuroAbs(startCapital)} → Tief: {formatEuroAbs(troughCapital)}
          </span>
        </div>

        <div className="space-y-3 lg:space-y-2">
          {bucketEffects.map((item) => {
            const barWidth =
              item.roundedDropEuro > 0
                ? Math.max(4, (item.roundedDropEuro / maxBucketDropEuro) * 100)
                : 0;
            const isNeutralPre2013Crypto =
              item.spec.id === 'krypto' &&
              activeReplay &&
              !activeReplay.hasCrypto &&
              !cryptoAsEquityPre2013;
            return (
              <div key={item.spec.id} className="space-y-1.5 lg:space-y-0">
                {/* Mobile (< lg): alle 5 Zeilen strikt einheitlich — Zeile 1 Kurzname + Betrag, Zeile 2 Balken + Meta */}
                <div className="lg:hidden print:hidden space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="flex min-w-0 items-center gap-1.5 text-[#efe7dd]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.spec.color }}
                      />
                      <span className="truncate font-medium">{item.spec.shortLabel}</span>
                      <span className="shrink-0">
                        <InfoTooltip
                          title={item.spec.tooltipTitle}
                          text={item.spec.tooltipText}
                        />
                      </span>
                    </span>
                    <span
                      className={`shrink-0 whitespace-nowrap font-semibold ${
                        item.roundedDropEuro === 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                      }`}
                    >
                      {isNeutralPre2013Crypto
                        ? '0 € (neutral)'
                        : item.roundedDropEuro === 0
                          ? '0 € (stabil)'
                          : `−${formatEuroAbs(item.roundedDropEuro)} (−${formatPercent(item.dropPct, 0)})`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                      {barWidth > 0 ? (
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${barWidth}%`,
                            backgroundColor: item.spec.color,
                          }}
                        />
                      ) : (
                        <div className="h-full w-full bg-[#7ab093]/[0.22]" />
                      )}
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-[10.5px] text-[#efe7dd]/[0.48] tabular-nums">
                      {formatEuroAbs(item.startVal)} · {formatNumber(item.beta, 2)}×
                    </span>
                  </div>
                </div>

                {/* Desktop (lg+) & Print: kompaktere Abstände, damit alle 5 Assetklassen auf 1 Blick sitzen */}
                <div className="hidden lg:block print:block space-y-1 py-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="flex items-center gap-2 text-[#efe7dd]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.spec.color }}
                      />
                      <span>{item.spec.label}</span>
                      <span className="text-[11px] text-[#efe7dd]/[0.48]">
                        ({formatEuroAbs(item.startVal)} · {formatNumber(item.beta, 2)}×)
                      </span>
                      <InfoTooltip
                        title={item.spec.tooltipTitle}
                        text={item.spec.tooltipText}
                      />
                    </span>
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        item.roundedDropEuro === 0 ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                      }`}
                    >
                      {isNeutralPre2013Crypto
                        ? '0 € (neutral · Bitcoin existierte noch nicht)'
                        : item.roundedDropEuro === 0
                          ? '0 € (stabil)'
                          : `−${formatEuroAbs(item.roundedDropEuro)} (−${formatPercent(item.dropPct, 0)})`}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    {barWidth > 0 ? (
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: item.spec.color,
                        }}
                      />
                    ) : (
                      <div className="h-full w-full bg-[#7ab093]/[0.22]" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Info-Pill + optionaler Toggle für Krisen vor 2013 */}
        {activeReplay && !activeReplay.hasCrypto && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8a47f]/[0.28] bg-[#d8a47f]/[0.07] px-3.5 py-2.5 text-xs">
            <span className="text-[#d8a47f]">
              Historisch korrekt: In der Krise <strong>{activeReplay.period}</strong> existierte Bitcoin noch nicht — Krypto ist deshalb neutral (0,0×) gewertet.
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={cryptoAsEquityPre2013}
              onClick={() => setCryptoAsEquityPre2013((v) => !v)}
              className={`min-h-[44px] sm:min-h-[34px] rounded-lg border px-3 text-[11px] font-semibold transition cursor-pointer ${
                cryptoAsEquityPre2013
                  ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                  : 'border-white/15 bg-[#121010] text-[#efe7dd]/80 hover:border-[#e0937a]/45'
              }`}
            >
              {cryptoAsEquityPre2013
                ? '✓ Als Aktie gerechnet (1,0×)'
                : 'Krypto trotzdem wie Aktie (1,0×) rechnen'}
            </button>
          </div>
        )}
      </section>
      </MobileZonePanel>

      <MobileZonePanel zoneId="stress-zone-2" className="space-y-6">
      {/* ===== TRENN-LABEL ZONE 02 ===== */}
      <ZoneHeader id="stress-zone-2" num="02" title="Historische Krisen & Kombi-Stresstest" className="scroll-mt-28 pt-2" />

      {/* 1. 6 KLICKBARE historische Krisen-Replays (Stand: 26.12.2026) */}
      <section className={`wb-card wb-print-bg-soft ${SURFACE_DATA} p-3 sm:p-6 space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#e0937a] shrink-0" />
              <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                Echte Krisen direkt in der Zeitmaschine abspielen
              </h3>
              <InfoTooltip
                title="Warum fällt dein Depot weniger stark als der Markt?"
                text="Der Rückgang „Auf deinem Depot“ fällt kleiner aus als beim reinen Aktienindex, weil Notgroschen und Reserve in Cash stabil bleiben. V = schneller Absturz & Erholung, U = klassischer Bärenmarkt, L = lange Seitwärtsphase."
              />
            </div>
            <p className="text-xs text-[#efe7dd]/[0.68]">
              Klicke eine Krise an — Tiefe, Dauer, Verlauf und Krypto-Sonderregel laden direkt in die Crash-Zeitmaschine und starten automatisch.
            </p>
          </div>
          <div className="flex flex-col items-start lg:items-end gap-1.5">
            <p className="max-w-[40ch] text-[10.5px] leading-snug text-[#efe7dd]/[0.58] lg:text-right">
              {HISTORICAL_CRASHES_META_NOTE}
            </p>
            <div className="hidden lg:flex print:flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualMarketBox((v) => !v)}
                aria-expanded={showManualMarketBox}
                className="min-h-[34px] rounded-lg border border-white/15 bg-[#121010] px-3 text-[11px] font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
              >
                Aktuelle Marktlage manuell testen
              </button>
              {activeReplay && (
                <button
                  type="button"
                  onClick={handleResetReplay}
                  className="min-h-[34px] rounded-lg border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                >
                  Zurück zu frei wählbar
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Aufklappbarer Helfer: Eigene Marktlage heute eintragen */}
        {showManualMarketBox && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 rounded-xl border border-[#e0937a]/[0.28] bg-[#121010] p-3.5">
            <div className="space-y-1.5 flex-1">
              <label
                htmlFor="manual-market-drop"
                className="block text-xs font-semibold text-[#efe7dd]"
              >
                Aktueller Rückgang vom Hoch (%)
              </label>
              <div className="flex items-center gap-2">
                <div className="relative w-28">
                  <input
                    id="manual-market-drop"
                    type="number"
                    min={5}
                    max={65}
                    step={0.5}
                    value={manualMarketDropPct}
                    onChange={(e) =>
                      setManualMarketDropPct(
                        clamp(Number(e.target.value) || 5, 5, 65)
                      )
                    }
                    className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#181615] pl-3 pr-7 text-right text-sm font-bold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-[#efe7dd]/55">
                    %
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[#efe7dd]/60">
                  Tagesaktuelle Index-Rückgänge prüfst du bei deinem Broker oder Finanzportal – wir senden bewusst keine Daten nach außen.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleApplyManualMarket}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/55 bg-[#e0937a]/[0.16] px-4 text-xs font-bold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141110] transition cursor-pointer whitespace-nowrap"
            >
              <span>▶ Im Simulator testen</span>
            </button>
          </div>
        )}

        {/* Mobile (< lg): Alle 6 Krisen kompakt & direkt sichtbar in einem divide-y-Block */}
        <div className="lg:hidden print:hidden space-y-2.5">
          <div className="rounded-xl border border-white/[0.09] bg-[#121110] divide-y divide-white/[0.07] overflow-hidden">
            {HISTORICAL_CRASH_REPLAYS.map((replay) => {
              const isActive = stressActiveReplayId === replay.id;
              const isExpanded = expandedCrisisMobileId === replay.id;
              const eff = computeReplayEffectiveDrop(
                replay,
                bucketEffects.map((b) => ({
                  id: b.spec.id,
                  startVal: b.startVal,
                  beta: b.beta,
                  maxCapPct: b.spec.maxCapPct,
                })),
                startCapital
              );
              const compactTitle =
                COMPACT_CRISIS_LABELS[replay.id] ?? `${replay.title} · ${replay.period}`;
              const shapeBadge =
                replay.id === 'market-2026' ? '12/26' : replay.curveShape.toUpperCase();

              return (
                <div
                  key={replay.id}
                  className={`transition-colors ${isActive ? 'bg-[#211814]/85' : ''}`}
                >
                  <div className="flex min-h-[54px] items-center justify-between gap-1.5 px-2.5 py-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span
                        className={`block text-[11.5px] font-semibold leading-tight break-words ${
                          isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]'
                        }`}
                      >
                        {compactTitle}
                      </span>
                      <div className="flex items-center gap-1.5 leading-tight">
                        <span className="text-[10.5px] text-[#efe7dd]/55 tabular-nums whitespace-nowrap">
                          S&amp;P −{formatPercent(replay.marketDropPct, 1)}
                        </span>
                        <span className="inline-flex shrink-0 items-center rounded border border-white/[0.12] bg-white/[0.04] px-1 py-[1px] text-[9px] font-bold leading-none text-[#efe7dd]/65">
                          {shapeBadge}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="text-right tabular-nums whitespace-nowrap leading-tight">
                        <span className="block text-[11.5px] font-bold text-[#c96a61]">
                          {eff.dropEuro > 0 ? `−${formatEuroAbs(eff.dropEuro)}` : '0 €'}
                        </span>
                        <span className="block text-[10px] text-[#efe7dd]/55">
                          −{formatPercent(eff.dropPct, 0)}
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={`Details zu ${compactTitle}`}
                        onClick={() =>
                          setExpandedCrisisMobileId(isExpanded ? null : replay.id)
                        }
                        className={`inline-flex min-h-[36px] shrink-0 items-center gap-0.5 rounded-lg border px-1.5 text-[10px] font-semibold transition cursor-pointer whitespace-nowrap ${
                          isExpanded
                            ? 'border-[#e0937a]/50 bg-[#e0937a]/15 text-[#e0937a]'
                            : 'border-white/[0.12] bg-white/[0.03] text-[#efe7dd]/70'
                        }`}
                      >
                        <span>Info</span>
                        <ChevronDown
                          className={`h-3 w-3 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        aria-label={`${compactTitle} in Zeitmaschine abspielen`}
                        onClick={() => handleApplyReplay(replay)}
                        className={`inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border text-xs transition cursor-pointer ${
                          isActive
                            ? 'border-[#e0937a] bg-[#e0937a] text-[#141110]'
                            : 'border-[#e0937a]/45 bg-[#e0937a]/[0.12] text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141110]'
                        }`}
                      >
                        <span aria-hidden="true" className="translate-x-[0.5px] leading-none">
                          ▶
                        </span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-white/[0.06] bg-[#0e0c0c]/70 px-3 py-2.5 space-y-1.5 text-[11px] leading-relaxed">
                      <p className="text-[#efe7dd]/[0.78]">{replay.referenceNote}</p>
                      <p
                        className={
                          !replay.hasCrypto ? STATUS_HINT.text : 'text-[#efe7dd]/60'
                        }
                      >
                        {replay.cryptoNote}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10.5px] text-[#efe7dd]/55 tabular-nums">
                        <span>
                          {replay.downDurationLabel} · {replay.recoveryLabel}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#e0937a]">
                            <Check className="h-3 w-3" /> Aktiv im Chart
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowManualMarketBox((v) => !v)}
              aria-expanded={showManualMarketBox}
              className="flex-1 min-h-[44px] rounded-xl border border-white/15 bg-[#121010] px-3 text-[11px] font-semibold text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
            >
              Aktuelle Marktlage manuell testen
            </button>
            {activeReplay && (
              <button
                type="button"
                onClick={handleResetReplay}
                className="min-h-[44px] rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
              >
                Frei wählbar
              </button>
            )}
          </div>
        </div>

        {/* Desktop (lg+) & Print: bisherige große Krisen-Karten unverändert */}
        <div className="hidden lg:grid print:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {HISTORICAL_CRASH_REPLAYS.map((replay) => {
            const isActive = stressActiveReplayId === replay.id;
            const eff = computeReplayEffectiveDrop(
              replay,
              bucketEffects.map((b) => ({
                id: b.spec.id,
                startVal: b.startVal,
                beta: b.beta,
                maxCapPct: b.spec.maxCapPct,
              })),
              startCapital
            );

            return (
              <button
                key={replay.id}
                type="button"
                onClick={() => handleApplyReplay(replay)}
                aria-pressed={isActive}
                className={`flex min-h-[44px] flex-col items-start justify-between gap-2.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                  isActive
                    ? 'border-[#e0937a] bg-[#211814] shadow-[0_0_24px_-12px_rgba(224,147,122,0.5)]'
                    : 'border-white/[0.09] bg-[#121110] hover:border-[#e0937a]/45'
                }`}
              >
                <div className="space-y-1.5 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 text-[10.5px] font-semibold uppercase tracking-wider text-[#e0937a] tabular-nums">
                      {replay.period} · S&amp;P 500 −{formatPercent(replay.marketDropPct, 1)}
                    </span>
                    {isActive ? (
                      <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border border-[#e0937a]/55 bg-[#e0937a]/[0.18] px-2 py-0.5 text-[10px] font-bold text-[#e0937a]">
                        <Check className="h-2.5 w-2.5" /> Aktiv im Chart
                      </span>
                    ) : (
                      <span className="shrink-0 whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-[#efe7dd]/65">
                        {replay.badgeLabel}
                      </span>
                    )}
                  </div>

                  <h4 className="font-serif-elegant text-base font-semibold text-[#efe7dd] leading-snug">
                    {replay.title}
                  </h4>

                  <p className="text-[11px] leading-relaxed text-[#efe7dd]/[0.72]">
                    {replay.referenceNote}
                  </p>

                  <p
                    className={`text-[10.5px] leading-snug ${
                      !replay.hasCrypto ? STATUS_HINT.text : 'text-[#efe7dd]/[0.58]'
                    }`}
                  >
                    {replay.cryptoNote}
                  </p>
                </div>

                <div className="w-full flex flex-wrap items-center justify-between gap-1 border-t border-white/[0.08] pt-2 text-[11.5px] tabular-nums text-[#efe7dd]/[0.82]">
                  <span>
                    Auf deinem Depot:{' '}
                    <strong className="text-[#c96a61]">
                      {eff.dropEuro > 0 ? `−${formatEuroAbs(eff.dropEuro)}` : '0 €'} (−{formatPercent(eff.dropPct, 1)})
                    </strong>
                  </span>
                  <span className="whitespace-nowrap text-[10.5px] text-[#e0937a] font-semibold">
                    ▶ In Zeitmaschine abspielen
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. NEUES KERN-FEATURE: Kombi-Stresstest Börsencrash + Jobverlust (SURFACE_TOOL) */}
      <section className={`wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-[#e0937a] shrink-0" />
              <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                Kombi-Stresstest: Börsencrash + Jobverlust
              </h3>
              <InfoTooltip
                title="Der echte Reality-Check"
                text="Wirtschaftskrisen treffen Börse und Einkommen oft gleichzeitig. Hier prüfst du live, wie viele Monate dein Notgroschen eine echte Einkommens-Lücke auffängt – ohne im Crash Anteile verkaufen zu müssen."
              />
            </div>
            <p className="text-xs text-[#efe7dd]/70">
              Was, wenn Krise &amp; Jobverlust gleichzeitig kommen? Vorbelegt mit deinen Fundament-Werten.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={stressJobLossEnabled}
            onClick={() => onChangeStressJobLossEnabled?.(!stressJobLossEnabled)}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-between gap-3 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer ${
              stressJobLossEnabled
                ? 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#efe7dd]'
                : 'border-white/[0.12] bg-[#121010] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
            }`}
          >
            <span>{stressJobLossEnabled ? 'Kombi-Test aktiv' : 'Kombi-Test öffnen'}</span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                stressJobLossEnabled
                  ? 'border-[#e0937a] bg-[#e0937a]/40'
                  : 'border-white/20 bg-white/[0.06]'
              }`}
            >
              <span
                className={`h-3.5 w-3.5 rounded-full transition-transform ${
                  stressJobLossEnabled
                    ? 'translate-x-4 bg-[#e0937a]'
                    : 'translate-x-0.5 bg-[#efe7dd]/65'
                }`}
              />
            </span>
          </button>
        </div>

        {stressJobLossEnabled && (
          <>
            <button
              type="button"
              aria-expanded={showJobShockMobile}
              onClick={() => setShowJobShockMobile((v) => !v)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#141110] px-3.5 py-2 text-left text-[12px] font-semibold text-[#efe7dd] cursor-pointer"
            >
              <span className="truncate tabular-nums">
                {jobLossCovered
                  ? `Stabil: Notgroschen trägt ${safeJobLossMonths} Mt.`
                  : `Lücke: ca. ${formatEuroAbs(jobLossForcedSale)} nach ${formatNumber(notgroschenReachMonths ?? 0, 1)} Mt.`}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#e0937a] whitespace-nowrap">
                <span>{showJobShockMobile ? 'Einklappen' : 'Details'}</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showJobShockMobile ? 'rotate-180' : ''}`} />
              </span>
            </button>
            <div className={showJobShockMobile ? 'space-y-5' : 'hidden lg:block lg:space-y-5 print:block'}>
            {/* Eingaben */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 rounded-xl border border-white/[0.08] bg-[#121010]/85 p-4">
              {/* Dauer */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-[#efe7dd]/80">
                    <span>Dauer ohne Job</span>
                    <InfoTooltip
                      title="Überbrückungsdauer"
                      text="Wähle, wie viele Monate du eine Einkommens-Lücke (z. B. Jobwechsel, Kurzarbeit oder längere Krankheit) aus dem Notgroschen abfangen möchtest."
                    />
                  </span>
                  <span className="font-bold text-[#e0937a] tabular-nums">
                    {safeJobLossMonths} Monate
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[3, 6, 9, 12].map((m) => {
                    const active = safeJobLossMonths === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeStressJobLossMonths?.(m)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-lg border text-xs font-bold tabular-nums transition cursor-pointer ${
                          active
                            ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                            : 'border-white/10 bg-[#181615] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/45'
                        }`}
                      >
                        {m} Mt.
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Einkommens-Deckung */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-[#efe7dd]/80">
                    <span>Einkommens-Deckung</span>
                    <InfoTooltip
                      title="ALG-I-Richtwert"
                      text="Orientierung: Gesetzliches Arbeitslosengeld I liegt in der Regel bei 60 % (bzw. 67 % mit Kind) des pauschalierten Netto-Entgelts bis zur Beitragsbemessungsgrenze und ist in der Regel zeitlich befristet."
                    />
                  </span>
                  <span className="font-bold text-[#e0937a] tabular-nums">
                    {safeIncomePct} % ({formatEuroAbs(restNetto)}/Mt.)
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { pct: 0, label: '0 %', sub: 'Komplettausfall' },
                    { pct: 60, label: '60 %', sub: 'ALG I Richtwert' },
                    { pct: 67, label: '67 %', sub: 'ALG I mit Kind' },
                  ].map((opt) => {
                    const active = safeIncomePct === opt.pct;
                    return (
                      <button
                        key={opt.pct}
                        type="button"
                        onClick={() => onChangeStressJobLossIncomePct?.(opt.pct)}
                        aria-pressed={active}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-2 py-1 text-center transition cursor-pointer ${
                          active
                            ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                            : 'border-white/10 bg-[#181615] text-[#efe7dd]/[0.72] hover:border-[#e0937a]/45'
                        }`}
                      >
                        <span className="text-xs font-bold tabular-nums leading-tight">
                          {opt.label}
                        </span>
                        <span className="text-[10px] text-[#efe7dd]/[0.58] leading-tight">
                          {opt.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pflicht-Ausgaben */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="stress-living-cost"
                    className="flex items-center gap-1.5 font-medium text-[#efe7dd]/80"
                  >
                    <span>Alltag &amp; Essen (€/Mt.)</span>
                    <InfoTooltip
                      title="Alltag & Essen mitrechnen"
                      text="Niemand lebt 6 Monate von 0 € Lebensmitteln. Zu deinen Fixkosten addieren wir deshalb standardmäßig 400 €/Mt. für Alltag & Essen (frei editierbar)."
                    />
                  </label>
                  <span className="font-bold text-[#efe7dd] tabular-nums">
                    {formatEuroAbs(pflichtAusgaben)}/Mt.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-[11px] text-[#efe7dd]/60 tabular-nums">
                    Fix {formatEuroAbs(monthlyFixed)} + Alltag:
                  </span>
                  <div className="relative flex-1 min-w-[96px]">
                    <input
                      id="stress-living-cost"
                      type="number"
                      min={0}
                      max={10000}
                      step={50}
                      value={safeLivingCost}
                      onChange={(e) =>
                        onChangeStressJobLossLivingCost?.(
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#181615] pl-3 pr-7 text-right text-sm font-semibold text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-[#efe7dd]/55">
                      €
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Toggle: Sparplan in dieser Zeit pausieren */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={pauseSavingsInJobLoss}
                  onClick={() => setPauseSavingsInJobLoss((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-2.5 text-xs text-[#efe7dd]/[0.82] cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                      pauseSavingsInJobLoss
                        ? 'border-[#7ab093]/70 bg-[#7ab093]/35'
                        : 'border-white/20 bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className={`h-3.5 w-3.5 rounded-full transition-transform ${
                        pauseSavingsInJobLoss
                          ? 'translate-x-4 bg-[#7ab093]'
                          : 'translate-x-0.5 bg-[#efe7dd]/65'
                      }`}
                    />
                  </span>
                  <span>
                    Sparplan in dieser Zeit pausieren ({formatEuroAbs(monthlySavings)}/Mt. Entlastung)
                  </span>
                </button>
                <InfoTooltip
                  title="Sparplan pausieren im Jobverlust"
                  text="Standardmäßig aktiv: Bei Einkommensverlust stoppst du neue ETF-Sparraten vorübergehend, damit dein Notgroschen deutlich länger trägt."
                />
              </div>
              <span className="text-[11px] text-[#efe7dd]/[0.58] tabular-nums">
                {pauseSavingsInJobLoss
                  ? `${formatEuroAbs(pausedSavingsEuro)} weniger Einzahlung in ${safeJobLossMonths} Mt.`
                  : 'Sparplan läuft weiter und erhöht die monatliche Lücke.'}
              </span>
            </div>

            {/* Widerspruchsfreie Auswertung (3 Karten — strikt ohne Reserve vermischt!) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className={`${SURFACE_DATA} p-3.5 space-y-1`}>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/[0.62]">
                  Monatliche Lücke
                </p>
                <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] tabular-nums">
                  {formatEuroAbs(monthlyJobGap)} / Mt.
                </p>
                <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                  {formatEuroAbs(pflichtAusgaben)} − {formatEuroAbs(restNetto)} Rest-Netto
                </p>
              </div>

              <div className={`${SURFACE_DATA} p-3.5 space-y-1`}>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/[0.62]">
                  Notgroschen-Rest (ohne Reserve!)
                </p>
                <p
                  className={`font-serif-elegant text-2xl font-bold tabular-nums ${
                    notgroschenRestEuro >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                  }`}
                >
                  {notgroschenRestEuro >= 0
                    ? formatEuroAbs(notgroschenRestEuro)
                    : formatEuro(notgroschenRestEuro)}
                </p>
                <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                  {notgroschenEuro > 0 ? formatEuroAbs(notgroschenEuro) : '0 €'} −{' '}
                  {formatEuroAbs(totalJobGapNeed)} ({safeJobLossMonths} Mt.)
                </p>
              </div>

              <div className={`${SURFACE_DATA} p-3.5 space-y-1`}>
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/[0.62]">
                  Notgroschen-Reichweite
                </p>
                <p
                  className={`font-serif-elegant text-2xl font-bold tabular-nums ${
                    notgroschenReachMonths === null ||
                    notgroschenReachMonths >= safeJobLossMonths
                      ? STATUS_POSITIVE.text
                      : STATUS_CAUTION.text
                  }`}
                >
                  {notgroschenReachMonths === null
                    ? '∞ (gedeckt)'
                    : `${formatNumber(notgroschenReachMonths, 1)} Monate`}
                </p>
                <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                  {jobLossCovered
                    ? `Nach ${safeJobLossMonths}\u00a0Mt.: 0\u00a0€ Rest-Lücke (gedeckt)`
                    : `Nach ${safeJobLossMonths}\u00a0Mt.: ${formatEuroAbs(jobLossForcedSale)} Rest-Lücke`}
                  <span className="block text-[10px] text-[#efe7dd]/45">
                    rechnerisch bei dauerhafter Deckung
                  </span>
                </p>
              </div>
            </div>

            {/* Notgroschen-Balken Monat für Monat */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#efe7dd]/70">
                <span className="font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/[0.62]">
                  Notgroschen-Verlauf Monat für Monat (Mt. 1–{safeJobLossMonths})
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#7ab093]" /> Gedeckt
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#d8a47f]" /> Teil-Monat
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#c96a61]" /> Depot-Notverkauf
                  </span>
                </div>
              </div>

              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(safeJobLossMonths, 18)}, minmax(0, 1fr))`,
                }}
                role="img"
                aria-label="Monatlicher Notgroschen-Verlauf während Jobverlust"
              >
                {Array.from({ length: safeJobLossMonths }, (_, idx) => {
                  const m = idx + 1;
                  const needBefore = monthlyJobGap * idx;
                  const needAfter = monthlyJobGap * m;
                  const status =
                    monthlyJobGap === 0 || needAfter <= notgroschenEuro
                      ? 'ok'
                      : needBefore < notgroschenEuro
                        ? 'partial'
                        : 'empty';
                  const barCls =
                    status === 'ok'
                      ? 'bg-[#7ab093]/55 border-[#7ab093]/55'
                      : status === 'partial'
                        ? 'bg-[#d8a47f]/65 border-[#d8a47f]/60'
                        : 'bg-[#c96a61]/70 border-[#c96a61]/60';
                  return (
                    <div key={m} className="space-y-1 text-center">
                      <div
                        className={`h-7 w-full rounded-md border transition-colors ${barCls}`}
                        title={`Monat ${m}: Bedarf kumuliert ${formatEuroAbs(needAfter)} vs. Notgroschen ${formatEuroAbs(notgroschenEuro)}`}
                      />
                      <span className="block text-[9.5px] text-[#efe7dd]/55 tabular-nums">
                        {safeJobLossMonths > 12 && m % 2 === 0 && m !== safeJobLossMonths
                          ? ''
                          : m}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Klartext-Urteil + Button */}
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 ${
                jobLossCovered ? STATUS_POSITIVE.box : STATUS_CAUTION.box
              }`}
            >
              <div className="space-y-1 text-xs sm:text-sm leading-relaxed text-[#efe7dd]/90 tabular-nums">
                {jobLossCovered ? (
                  <p>
                    <strong className={STATUS_POSITIVE.text}>Stabil ✓:</strong>{' '}
                    Notgroschen fängt alle <strong>{safeJobLossMonths} Monate</strong> ab —{' '}
                    <strong>kein Depot-Verkauf nötig!</strong>
                  </p>
                ) : (
                  <>
                    <p>
                      <strong className={STATUS_CAUTION.text}>Lücke: {formatEuroAbs(jobLossForcedSale)}:</strong>{' '}
                      Dein Notgroschen ist nach{' '}
                      <strong>{formatNumber(notgroschenReachMonths ?? 0, 1)} Monaten</strong> leer.{' '}
                      Zusatz-Schaden durch Zwangsverkauf im Tief:{' '}
                      <strong className={STATUS_CAUTION.text}>
                        ca. −{formatEuroAbs(jobLossPenaltyEuro)}
                      </strong>.
                    </p>
                    {reserveEuro > 0 && (
                      <p className="text-[11.5px] text-[#efe7dd]/[0.72]">
                        Falls du zusätzlich deine Investitions-Reserve ({formatEuroAbs(reserveEuro)}) auflöst, sinkt der nötige Depot-Verkauf auf{' '}
                        <strong className="text-[#efe7dd]">
                          {formatEuroAbs(forcedSaleAfterReserve)}
                        </strong>.
                      </p>
                    )}
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('fundament')}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#121010] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
              >
                <span>Notgroschen in Fundament anpassen</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          </>
        )}
      </section>

      {/* 3. Mini-Aha-Box: Die „Zöger-Falle“ (Zu spät wieder einsteigen) */}
      <section className={`wb-card wb-print-bg-soft ${SURFACE_LEDGER} p-4 sm:p-5 space-y-3.5`}>
        {/* Mobile (< lg): saubere 1-Zeilen-Kopfzeile */}
        <div className="lg:hidden print:hidden flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#e0937a] shrink-0" />
            <h3 className="text-sm font-semibold text-[#efe7dd] truncate">
              Zöger-Falle
            </h3>
            <span className="shrink-0 rounded-full border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/60 whitespace-nowrap">
              Faustregel
            </span>
            <span className="shrink-0">
              <InfoTooltip
                title="Wie die Zöger-Falle berechnet wird"
                text="Modell-Orientierung: Nach dem Tiefpunkt holt der Markt im Schnitt der ersten 24 Monate einen Großteil des Rückgangs auf. Wer 6 bzw. 12 Monate abwartet, steigt erst nach ca. 25 % bzw. 50 % der Erholung wieder ein."
              />
            </span>
          </div>
          <button
            type="button"
            aria-expanded={showDelayTrapMobile}
            onClick={() => setShowDelayTrapMobile((v) => !v)}
            className="wb-no-print inline-flex shrink-0 min-h-[36px] items-center gap-1 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 text-[11px] font-semibold text-[#e0937a] cursor-pointer whitespace-nowrap"
          >
            <span>{showDelayTrapMobile ? 'Einklappen' : 'Öffnen'}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showDelayTrapMobile ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Desktop (lg+) & Print: unverändert */}
        <div className="hidden lg:flex print:flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#e0937a] shrink-0" />
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-[#e0937a] wb-print-accent">
              Die „Zöger-Falle“ · Zu spät wieder einsteigen
            </h3>
            <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/60 whitespace-nowrap">
              grobe Faustregel
            </span>
            <InfoTooltip
              title="Wie die Zöger-Falle berechnet wird"
              text="Modell-Orientierung: Nach dem Tiefpunkt holt der Markt im Schnitt der ersten 24 Monate einen Großteil des Rückgangs auf. Wer 6 bzw. 12 Monate abwartet, steigt erst nach ca. 25 % bzw. 50 % der Erholung wieder ein."
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('einstieg')}
            className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[#e0937a] hover:underline cursor-pointer"
          >
            <span>Einstieg</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="text-xs text-[#efe7dd]/[0.72]">
          Was passiert, wenn du am Tiefpunkt verkaufst und aus Angst erst später wieder einsteigst?
        </p>

        <div className={`${showDelayTrapMobile ? 'block' : 'hidden lg:block print:block'} space-y-3.5`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#7ab093]/[0.28] bg-[#121714] p-3.5 space-y-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7ab093]">
              Sofort drin geblieben
            </p>
            <p className="font-serif-elegant text-xl font-bold text-[#7ab093] tabular-nums">
              0 € Timing-Verlust
            </p>
            <p className="text-[11px] text-[#efe7dd]/65">
              Du nimmst die komplette Erholung mit.
            </p>
          </div>

          <div className="rounded-xl border border-[#d8a47f]/[0.28] bg-[#171411] p-3.5 space-y-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#d8a47f]">
              6 Mt. gewartet
            </p>
            <p className="font-serif-elegant text-xl font-bold text-[#d8a47f] tabular-nums">
              {hesitateMiss6Euro > 0 ? `−${formatEuroAbs(hesitateMiss6Euro)}` : '0 €'}
            </p>
            <p className="text-[11px] text-[#efe7dd]/65">
              ca. 25 % des Rebounds im Cash verpasst.
            </p>
          </div>

          <div className="rounded-xl border border-[#c96a61]/30 bg-[#171212] p-3.5 space-y-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#c96a61]">
              12 Mt. gewartet
            </p>
            <p className="font-serif-elegant text-xl font-bold text-[#c96a61] tabular-nums">
              {hesitateMiss12Euro > 0 ? `−${formatEuroAbs(hesitateMiss12Euro)}` : '0 €'}
            </p>
            <p className="text-[11px] text-[#efe7dd]/65">
              ca. 50 % der Erholungsstrecke teurer nachgekauft.
            </p>
          </div>
        </div>

        <p className="text-[11px] text-[#efe7dd]/[0.58]">
          Für die genaue Auswirkung von Order-Arten &amp; gestaffeltem Einstieg →{' '}
          <button
            type="button"
            onClick={() => onNavigateTab('einstieg')}
            className="inline-flex min-h-[44px] sm:min-h-[28px] items-center font-semibold text-[#e0937a] hover:underline cursor-pointer"
          >
            Einstieg →
          </button>
        </p>
        </div>
      </section>
      </MobileZonePanel>

      <MobileZonePanel zoneId="notfallzettel" className="space-y-6">
      {/* ===== TRENN-LABEL ZONE 03 ===== */}
      <ZoneHeader num="03" title="Dein persönlicher Notfallzettel & Regeln" className="pt-2" />

      {/* 4. Druckbarer 1-Seiten-Crash-Notfallzettel */}
      <section
        id="notfallzettel"
        className={`scroll-mt-28 wb-card wb-print-bg-soft ${SURFACE_TOOL} p-4 sm:p-6 space-y-4`}
      >
        <div id="notfallzettel-print-sheet" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FileText className="h-4 w-4 text-[#e0937a] shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                  Mein persönlicher Notfallzettel
                </span>
                {(() => {
                  const checkedCount = COMMITMENT_ITEMS.filter((it) =>
                    Boolean(stressCommitments[it.id])
                  ).length;
                  const allChecked = checkedCount === COMMITMENT_ITEMS.length;
                  const noteDone = stressNote.trim().length >= 30;
                  const pillCls =
                    allChecked || noteDone
                      ? STATUS_POSITIVE.pill
                      : 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]';
                  const pillText = allChecked
                    ? 'Bereit · 4/4'
                    : noteDone
                      ? 'Geschrieben ✓'
                      : 'Entwurf';
                  return (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${pillCls}`}
                    >
                      {pillText}
                    </span>
                  );
                })()}
              </div>
              <label
                htmlFor="wb-emergency-rule"
                className="wb-print-ink block font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]"
              >
                Was ich mache, wenn das Depot um {dropLabel} fällt
              </label>
              <p className="text-[11px] text-[#efe7dd]/[0.62] tabular-nums">
                {userDisplayName ? `${userDisplayName} · ` : ''}
                Datum: {todayFormattedDE()} · Notgroschen:{' '}
                {formatEuroAbs(notgroschenEuro)} (100 % geschützt) · Sparrate:{' '}
                {formatEuroAbs(monthlySavings)}/Mt.
              </p>
            </div>

            <button
              type="button"
              onClick={handlePrintEmergencySheet}
              disabled={isExportingCrashPdf}
              className="yc-emergency-hide-in-sheet wb-no-print inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#e0937a]/50 bg-[#e0937a]/[0.14] px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap disabled:opacity-65 disabled:cursor-wait"
            >
              {isExportingCrashPdf ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>PDF wird erstellt …</span>
                </>
              ) : (
                <>
                  <Printer className="h-4 w-4" />
                  <span>Notfallzettel drucken / PDF</span>
                </>
              )}
            </button>
          </div>

          {/* 3 auswählbare Vorlagen-Buttons */}
          <div className="yc-emergency-hide-in-sheet wb-no-print space-y-1.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/[0.58]">
              Vorlage als Startpunkt wählen
            </p>
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2">
              {RULE_TEMPLATES.map((tpl) => {
                const isSelected = stressNote.trim() === tpl.text.trim();
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    title={tpl.label}
                    onClick={() => onChangeStressNote(tpl.text)}
                    className={`min-h-[44px] rounded-xl border px-2 sm:px-3.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/[0.12] bg-[#121010] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                    }`}
                  >
                    <span className="sm:hidden">{tpl.shortLabel}</span>
                    <span className="hidden sm:inline">{tpl.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 kompakte „Ich verpflichte mich“-Leitplanken-Checkboxen */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#efe7dd]/[0.62]">
                Ich verpflichte mich zu folgenden 4 Grundsätzen:
              </p>
              <span className="text-[11px] font-semibold tabular-nums text-[#efe7dd]/65">
                {COMMITMENT_ITEMS.filter((it) => Boolean(stressCommitments[it.id])).length}/4 ausgewählt
              </span>
            </div>
            {/* Mobile (< lg): 1 gemeinsamer Block mit divide-y */}
            <div className="lg:hidden print:hidden rounded-xl border border-white/10 bg-[#121010] divide-y divide-white/[0.07] overflow-hidden">
              {COMMITMENT_ITEMS.map((item) => {
                const checked = Boolean(stressCommitments[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`flex min-h-[44px] items-center justify-between gap-2 px-3 py-1 text-xs transition ${
                      checked ? 'bg-[#7ab093]/[0.08] text-[#efe7dd]' : 'text-[#efe7dd]/75'
                    }`}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => handleToggleCommitment(item.id)}
                      className="flex flex-1 min-h-[44px] items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          checked
                            ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                            : 'border-[#e0937a]/45 bg-transparent'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </span>
                      <span className="font-medium leading-snug">{item.label}</span>
                    </button>
                    {item.tooltipTitle && item.tooltipText && (
                      <span className="shrink-0">
                        <InfoTooltip
                          title={item.tooltipTitle}
                          text={item.tooltipText}
                        />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop (lg+) & Print: 2×2-Raster unverändert */}
            <div className="hidden lg:grid print:grid grid-cols-2 gap-2">
              {COMMITMENT_ITEMS.map((item) => {
                const checked = Boolean(stressCommitments[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs transition ${
                      checked
                        ? 'border-[#7ab093]/40 bg-[#7ab093]/[0.08] text-[#efe7dd]'
                        : 'border-white/10 bg-[#121010] text-[#efe7dd]/70 hover:border-[#e0937a]/40'
                    }`}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => handleToggleCommitment(item.id)}
                      className="flex flex-1 min-h-[44px] items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          checked
                            ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                            : 'border-[#e0937a]/45 bg-transparent'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                      </span>
                      <span className="font-medium leading-snug">{item.label}</span>
                    </button>
                    {item.tooltipTitle && item.tooltipText && (
                      <InfoTooltip
                        title={item.tooltipTitle}
                        text={item.tooltipText}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Persönliches Regel-Versprechen */}
          <textarea
            id="wb-emergency-rule"
            rows={4}
            value={stressNote}
            onChange={(e) => onChangeStressNote(e.target.value)}
            placeholder="Schreibe hier in 2–3 Sätzen deinen eigenen Plan auf – oder wähle oben eine der 3 Vorlagen als Startpunkt."
            className="w-full resize-none rounded-xl border border-white/15 bg-[#0c0b0b] p-3.5 text-sm leading-relaxed text-[#efe7dd] outline-none focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/20"
          />

          <p className="text-[11px] text-[#efe7dd]/[0.58]">
            Wird lokal in deinem Browser gespeichert. Der Druck-Button erstellt ein ruhiges 1-Seiten-Blatt nur mit deinen Regeln und Grundsätzen.
          </p>
        </div>
      </section>

      {/* 3 Ruhige Spielregel-Karten (mobil einklappbar) */}
      <div className="space-y-3">
        <button
          type="button"
          aria-expanded={showRuleCardsMobile}
          onClick={() => setShowRuleCardsMobile((v) => !v)}
          className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/30 bg-[#151413] px-3.5 py-2 text-left text-[12px] font-semibold text-[#efe7dd] cursor-pointer"
        >
          <span>3 ruhige Crash-Spielregeln</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#e0937a] whitespace-nowrap">
            <span>{showRuleCardsMobile ? 'Einklappen' : 'Öffnen'}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showRuleCardsMobile ? 'rotate-180' : ''}`} />
          </span>
        </button>
        <div className={`${showRuleCardsMobile ? 'grid' : 'hidden lg:grid print:grid'} grid-cols-1 md:grid-cols-3 gap-3.5`}>
        <div className={`wb-card wb-print-bg-soft ${SURFACE_RULE} p-4 sm:p-5 space-y-1.5`}>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
            01 · Vorab-Regel
          </p>
          <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
            Vor dem Sturm festlegen
          </h4>
          <p className="text-xs leading-relaxed text-[#efe7dd]/[0.72]">
            Gute Entscheidungen entstehen an ruhigen Tagen. Wer seine Regeln vorher schriftlich festhält, handelt im Crash nicht aus Panik.
          </p>
        </div>
        <div className={`wb-card wb-print-bg-soft ${SURFACE_RULE} p-4 sm:p-5 space-y-1.5`}>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
            02 · Nachkauf-Tranchen
          </p>
          <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
            Aus der Reserve handeln
          </h4>
          <p className="text-xs leading-relaxed text-[#efe7dd]/[0.72]">
            Der Notgroschen bleibt unantastbar. Nur deine getrennte Investitions-Reserve wird ruhig in Stufen (−20 %, −30 %) genutzt.
          </p>
        </div>
        <div className={`wb-card wb-print-bg-soft ${SURFACE_RULE} p-4 sm:p-5 space-y-1.5`}>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
            03 · Sparplan-Disziplin
          </p>
          <h4 className="font-serif-elegant text-lg font-semibold text-[#efe7dd]">
            Autopilot laufen lassen
          </h4>
          <p className="text-xs leading-relaxed text-[#efe7dd]/[0.72] tabular-nums">
            Dein monatlicher Sparplan ({formatEuroAbs(monthlySavings)}) kauft in Rückgängen automatisch mehr Anteile zum selben Preis.
          </p>
        </div>
      </div>
      </div>

      {/* 5. Ruhiges Schluss-Band: Vertiefend weiterrechnen (nur Desktop) */}
      <div className="wb-no-print hidden lg:block space-y-3 pt-1">
        <ZoneHeader title="Vertiefend weiterrechnen" className="pt-0" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              tab: 'einstieg' as DashboardTabId,
              title: 'Einstieg',
              desc: 'Nachkauf-Tranchen & .ics-Termine',
            },
            {
              tab: 'projektion' as DashboardTabId,
              title: 'Projektion',
              desc: '500-Pfade-Korridor & Coast FIRE',
            },
            {
              tab: 'entnahme' as DashboardTabId,
              title: 'Entnahme & Rente',
              desc: 'Reihenfolge-Risiko bei Entnahmen im Alter',
            },
            {
              tab: 'regeln' as DashboardTabId,
              title: 'Regeln & Audit',
              desc: 'Vollständige Anlagestrategie & Audit',
            },
          ].map((link) => (
            <button
              key={link.tab}
              type="button"
              onClick={() => onNavigateTab(link.tab)}
              className={`${SURFACE_DATA} group flex min-h-[68px] items-center justify-between gap-3 p-4 text-left hover:border-[#e0937a]/45 transition-colors cursor-pointer`}
            >
              <div className="min-w-0 space-y-0.5">
                <span className="block text-xs font-bold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors">
                  {link.title}
                </span>
                <span className="block text-[11px] text-[#efe7dd]/60 leading-snug">
                  {link.desc}
                </span>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#e0937a]/70 group-hover:translate-x-0.5 group-hover:text-[#e0937a] transition" />
            </button>
          ))}
        </div>
      </div>

      {/* Isoliertes 1-Seiten-A4-Portal für den Crash-Notfallzettel */}
      <PrintCrashNote
        ownerName={userDisplayName || ''}
        marketDropPct={safeDropPct}
        effectiveDepotDropPct={effectiveDropPct}
        startCapitalEuro={roundedStart}
        troughCapitalEuro={roundedTrough}
        notgroschenEuro={notgroschenEuro}
        reserveEuro={reserveEuro}
        monthlySavingsEuro={monthlySavings}
        commitments={stressCommitments}
        stressNote={stressNote}
        coolDownHours={coolDownHours}
      />
      </MobileZonePanel>
      <MobileZoneFooterNav tabTitle="Stresstest" />
    </div>
    </MobileZoneProvider>
  );
};

export default StresstestTab;
