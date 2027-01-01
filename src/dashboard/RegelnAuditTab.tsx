import React, { useState, useMemo } from 'react';
import {
  Check,
  ChevronDown,
  Lock,
  Printer,
  ShieldCheck,
  Database,
  ClipboardCheck,
  FileCheck2,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import {
  MobileCollapsibleCheckCard,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  getCheckStatusMeta,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const REGELN_MOBILE_ZONES = [
  { id: 'ips-hexagon-zone', num: '01', label: 'Score & IPS' },
  { id: 'regeln-manifest-card', num: '02', label: 'Manifest' },
  { id: 'regeln-modules-card', num: '03', label: '16 Module' },
  { id: 'regeln-sparraten-verteiler', num: '04', label: 'Sparraten' },
  { id: 'regeln-audit-card', num: '05', label: 'Audit & Log' },
] as const;
import {
  SURFACE_STAGE,
  SURFACE_TOOL,
  SURFACE_RULE,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { IpsSummaryCard } from './IpsSummaryCard';
import type {
  IpsGuardrailsState,
  IpsPillarBreakdownItem,
  IpsPillarItem,
  IpsSummaryData,
} from './IpsSummaryCard';
import { AuditChecklistsAndLog } from './AuditChecklistsAndLog';
import type {
  AuditHistoryEntry,
  AuditProtocolItem2,
  DecisionLogEntry,
} from './AuditChecklistsAndLog';
import { useToast } from '../components/ToastProvider';
import { buildExportFileBaseName } from './exports/exportHelpers';
import { exportPortalToPdf, formatPdfExportErrorToast } from './exports/pdfGenerator';

export type RegelnBlockId =
  | 'notgroschen'
  | 'reserve'
  | 'etfs'
  | 'einzelaktien'
  | 'krypto';

export interface RegelnBlockMeta {
  id: RegelnBlockId;
  name: string;
  shortName: string;
  color: string;
}

export interface PhaseChecklistItem {
  id: string;
  phase: string;
  title: string;
  desc: string;
}

export interface ManifestPrincipleItem {
  num: string;
  title: string;
  text: string;
}

export interface LockedOverlayRenderProps {
  isUnlocked: boolean;
  title: string;
  description: string;
  onOpenAudit: () => void;
  onOpenCodeModal: () => void;
  children: React.ReactNode;
  className?: string;
}

export interface RegelnAuditSignals {
  ownerName: string;
  age: number;
  targetAge: number;
  netWorthEuro: number;
  grossAssetsEuro?: number;
  debtsEuro?: number;
  startCapitalEuro: number;
  targetCapitalEuro: number;
  monthlySavingsEuro: number;
  savingsRatePct: number;
  emergencyTargetEuro: number;
  emergencyTargetMonths: number;
  emergencyCoveragePct: number;
  currentNotgroschenEuro: number;
  separateEmergencyChecked: boolean;
  planAlloc: Record<RegelnBlockId, number>;
  costOrderFeeEuro: number;
  costDepotFeeAnnual: number;
  subscriptionsCount: number;
  stressDropPct: number;
  stressNote: string;
  stressCommitments: Record<string, boolean>;
  retireSwrPct: number;
  retireExitAge: number;
  retirePensionAge: number;
  retireIncludeHealthInsurance: boolean;
  retirePensionNetToday: number;
  taxFifoStrategy: string;
  fsaTotalEuro: number;
  fsaLimitEuro: number;
  fundamentFreeTaxChecked: boolean;
  kapChecklist: Record<string, boolean>;
  efDoneCount: number;
  efTotalCount: number;
  lastBackupDate: string | null;
}

export interface RegelnAuditTabProps {
  isUnlocked: boolean;
  LockedOverlay: React.ComponentType<LockedOverlayRenderProps>;
  onOpenAudit: () => void;
  onOpenCodeModal: () => void;
  signals: RegelnAuditSignals;
  guardrails: IpsGuardrailsState;
  onPatchGuardrails: (patch: Partial<IpsGuardrailsState>) => void;
  blocks: readonly RegelnBlockMeta[];
  modules16: readonly PhaseChecklistItem[];
  auditProtocolItems: readonly AuditProtocolItem2[];
  manifestPrinciples: readonly ManifestPrincipleItem[];
  moduleChecked: Record<string, boolean>;
  onToggleModule: (moduleId: string) => void;
  fundamentHoldingsByBlock: Record<RegelnBlockId, number>;
  actualHoldings: Partial<Record<RegelnBlockId, number>>;
  onChangeActualHoldings: (next: Partial<Record<RegelnBlockId, number>>) => void;
  auditChecklist: Record<string, boolean>;
  onToggleAuditItem: (itemId: string) => void;
  onResetAuditChecklist: () => void;
  auditHistory: readonly AuditHistoryEntry[];
  onChangeAuditHistory: (next: AuditHistoryEntry[]) => void;
  decisionLog: readonly DecisionLogEntry[];
  onChangeDecisionLog: (next: DecisionLogEntry[]) => void;
  auditNotes: string;
  onChangeAuditNotes: (notes: string) => void;
  manifestSigned: boolean;
  effectiveManifestDate: string;
  onToggleManifestSigned: () => void;
  onExportBackup: () => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  onNavigateToBackup: () => void;
  trackerXRayBridge?: {
    positionCount: number;
    topHoldingName: string | null;
    topHoldingTicker: string | null;
    topHoldingPct: number;
    maxSingleStockLimitPct: number;
    breachedSingleStockCount: number;
    usPct: number;
    maxUsLimitPct: number;
    exceedsUsLimit: boolean;
    edelmetalleEuro: number;
    onJumpToXRay: () => void;
  } | null;
}

const fmtEuro = (val: number): string =>
  `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(val))}\u00a0€`;

const fmtPct = (val: number, digits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(val)}\u00a0%`;

const formatDateDE = (iso: string): string => {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
};

const clampNum = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const sumEarned = (items: readonly IpsPillarBreakdownItem[]): number =>
  clampNum(
    items.reduce((s, it) => s + it.earned, 0),
    0,
    100
  );

/** Rundet Anteile mit Largest-Remainder-Methode exakt auf Summe `targetTotal`. */
const roundToExactTotal = (rawValues: number[], targetTotal: number): number[] => {
  const safeTarget = Math.max(0, Math.round(targetTotal));
  const sumRaw = rawValues.reduce((s, v) => s + Math.max(0, v), 0);
  if (safeTarget === 0 || sumRaw <= 0) {
    return rawValues.map(() => 0);
  }
  const scaled = rawValues.map((v) => (Math.max(0, v) / sumRaw) * safeTarget);
  const floors = scaled.map((v) => Math.floor(v));
  let remainder = safeTarget - floors.reduce((s, v) => s + v, 0);
  const order = scaled
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    floors[order[i].idx] += 1;
    remainder -= 1;
  }
  return floors;
};

const calcDaysSinceIso = (iso: string | null): number | null => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const thenUtc = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((todayUtc - thenUtc) / 86_400_000));
};

const mapFifoStrategyLabel = (strategy: string): string => {
  switch (strategy) {
    case 'multiEtf':
      return 'Mehr-ETF-Splitting';
    case 'partialTransfer':
    case 'transfer':
      return 'Teildepot-Übertrag';
    case 'single':
    case 'classic':
      return 'Klassisch (1 ETF)';
    default:
      return strategy || 'Mehr-ETF-Splitting';
  }
};

const scrollToIdWithOffset = (id: string) => {
  scrollToZoneWithOffset(id);
};

// Single-Source-of-Truth-Helfer direkt aus dem 16-Modul-Datenarray
const getModuleTitle = (
  modules: readonly PhaseChecklistItem[],
  id: string
): string => modules.find((m) => m.id === id)?.title ?? '';

const getModuleNumber = (
  modules: readonly PhaseChecklistItem[],
  id: string
): string => {
  const idx = modules.findIndex((m) => m.id === id);
  if (idx >= 0) return String(idx + 1).padStart(2, '0');
  const parsed = Number.parseInt(id.replace(/\D/g, ''), 10);
  return Number.isFinite(parsed) ? String(parsed).padStart(2, '0') : '00';
};

const getChapterMeta = (
  modules: readonly PhaseChecklistItem[],
  chapterPrefix: '01' | '02' | '03' | '04'
): { num: string; phase: string; shortName: string } => {
  const found = modules.find((m) => m.phase.startsWith(chapterPrefix));
  const phase = found?.phase ?? `Kapitel ${chapterPrefix}`;
  const shortName = phase.replace(/^\d+\s+/, '').trim();
  return { num: chapterPrefix, phase, shortName };
};

export function computeIpsPillarSummary(params: {
  signals: RegelnAuditSignals;
  guardrails: Pick<IpsGuardrailsState, 'ipsMaxStockPct' | 'ipsMaxCryptoPct'>;
  moduleChecked: Record<string, boolean>;
  auditDoneCount: number;
  auditTotalCount: number;
  manifestSigned: boolean;
}): readonly IpsPillarItem[] {
  const {
    signals,
    guardrails,
    moduleChecked,
    auditDoneCount,
    auditTotalCount,
    manifestSigned,
  } = params;

  const rawOrder: RegelnBlockId[] = [
    'notgroschen',
    'reserve',
    'etfs',
    'einzelaktien',
    'krypto',
  ];
  const rawVals = rawOrder.map((id) => Math.max(0, signals.planAlloc[id] ?? 0));
  const sumRaw = rawVals.reduce((s, v) => s + v, 0);
  const rounded =
    sumRaw > 0 ? roundToExactTotal(rawVals, 100) : [15, 10, 50, 15, 10];
  const [, , etfsPct, stocksPct, cryptoPct] = rounded;

  // 01 Basis
  const covPct = clampNum(signals.emergencyCoveragePct, 0, 100);
  const covScore = Math.round(covPct * 0.5);
  const savScore =
    signals.savingsRatePct >= 15
      ? 30
      : signals.savingsRatePct > 0
        ? Math.round((signals.savingsRatePct / 15) * 30)
        : 0;
  const sepScore = signals.separateEmergencyChecked ? 20 : 0;
  const p1 = clampNum(covScore + savScore + sepScore, 0, 100);

  // 02 Kosten & Automatik
  const m5to8Done = ['m5', 'm6', 'm7', 'm8'].filter((id) => Boolean(moduleChecked[id])).length;
  const modAutoScore = m5to8Done * 15;
  const sparActiveScore = signals.monthlySavingsEuro > 0 ? 10 : 0;
  const etfCoreScore = etfsPct >= 30 ? 10 : 0;
  const feeCleanScore =
    signals.costDepotFeeAnnual === 0 && signals.costOrderFeeEuro <= 2 ? 10 : 0;
  const costAuditScore =
    signals.subscriptionsCount > 0 ||
    Boolean(moduleChecked['m2']) ||
    Boolean(moduleChecked['m3'])
      ? 10
      : 0;
  const p2 = clampNum(
    modAutoScore + sparActiveScore + etfCoreScore + feeCleanScore + costAuditScore,
    0,
    100
  );

  // 03 Risiko
  const commitsDone = ['keepSavings', 'monthlyCheck', 'protectEmergency', 'wait72h'].filter(
    (k) => Boolean(signals.stressCommitments[k])
  ).length;
  const commitScore = commitsDone * 10;
  const noteLen = signals.stressNote.trim().length;
  const noteScore = noteLen >= 30 ? 25 : noteLen > 0 ? 12 : 0;
  const guardrailScore =
    stocksPct <= guardrails.ipsMaxStockPct && cryptoPct <= guardrails.ipsMaxCryptoPct
      ? 15
      : 0;
  const m13Score = moduleChecked['m13'] ? 20 : 0;
  const p3 = clampNum(commitScore + noteScore + guardrailScore + m13Score, 0, 100);

  // 04 Ziel & Entnahme
  const targetCapScore = signals.targetCapitalEuro > 0 ? 25 : 0;
  const horizonScore = signals.targetAge > signals.age ? 10 : 0;
  const swrScore =
    signals.retireSwrPct > 0 && signals.retireSwrPct <= 4.0
      ? 30
      : signals.retireSwrPct <= 4.5
        ? 15
        : 0;
  const pensionOrGkvScore =
    signals.retireIncludeHealthInsurance || signals.retirePensionNetToday > 0 ? 20 : 0;
  const m16Score = moduleChecked['m16'] ? 15 : 0;
  const p4 = clampNum(
    targetCapScore + horizonScore + swrScore + pensionOrGkvScore + m16Score,
    0,
    100
  );

  // 05 Steuer-Ordnung
  const fsaInBounds =
    signals.fsaTotalEuro > 0 && signals.fsaTotalEuro <= signals.fsaLimitEuro;
  const fsaOver = signals.fsaTotalEuro > signals.fsaLimitEuro;
  const fsaScore = fsaInBounds
    ? signals.fsaTotalEuro >= signals.fsaLimitEuro * 0.8
      ? 40
      : 25
    : fsaOver
      ? 10
      : 0;
  const kapDoneRaw = Object.values(signals.kapChecklist).filter(Boolean).length;
  const kapScore = Math.min(4, kapDoneRaw) * 10;
  const brokerFsaScore = signals.fundamentFreeTaxChecked ? 10 : 0;
  const m15Score = moduleChecked['m15'] ? 10 : 0;
  const p5 = clampNum(fsaScore + kapScore + brokerFsaScore + m15Score, 0, 100);

  // 06 Nachlass & Regeln
  const efScore = Math.round(
    (signals.efDoneCount / Math.max(1, signals.efTotalCount)) * 40
  );
  const manifestScore = manifestSigned ? 30 : 0;
  const auditScore = Math.round(
    (auditDoneCount / Math.max(1, auditTotalCount)) * 30
  );
  const p6 = clampNum(efScore + manifestScore + auditScore, 0, 100);

  return [
    {
      id: 'basis',
      num: '01',
      shortLabel: 'Basis',
      title: 'Basis & Notgroschen',
      score: p1,
      summaryLine: 'Sicherheitsreserve, Sparquote und Kontentrennung.',
      breakdown: [],
      reason: '',
      nextStep: '',
      targetTab: 'fundament',
      jumpLabel: 'Zu Fundament',
    },
    {
      id: 'kosten',
      num: '02',
      shortLabel: 'Kosten',
      title: 'Kosten & Automatik',
      score: p2,
      summaryLine: 'Sparplan-Automatik, Gebührenstruktur und ETF-Basis.',
      breakdown: [],
      reason: '',
      nextStep: '',
      targetTab: 'kosten',
      jumpLabel: 'Zu Kosten-Röntgen',
    },
    {
      id: 'risiko',
      num: '03',
      shortLabel: 'Risiko',
      title: 'Risiko & Krisenplan',
      score: p3,
      summaryLine: 'Schriftliche Crash-Regeln und IPS-Risiko-Obergrenzen.',
      breakdown: [],
      reason: '',
      nextStep: '',
      targetTab: 'stresstest',
      jumpLabel: 'Zu Stresstest',
    },
    {
      id: 'entnahme',
      num: '04',
      shortLabel: 'Ziel & Rente',
      title: 'Ziel & Entnahme',
      score: p4,
      summaryLine: 'Zielkapital, Zeithorizont, Entnahmequote und Rentenbasis.',
      breakdown: [],
      reason: '',
      nextStep: '',
      targetTab: 'entnahme',
      jumpLabel: 'Zu Entnahme & Rente',
    },
    {
      id: 'steuern',
      num: '05',
      shortLabel: 'Steuern',
      title: 'Steuer-Ordnung',
      score: p5,
      summaryLine: 'Freistellungsauftrag, Jahres-Steuercheck und FIFO-Struktur.',
      breakdown: [],
      reason: '',
      nextStep: '',
      targetTab: 'steuern',
      jumpLabel: 'Zu Steuern & FIFO',
    },
    {
      id: 'nachlass',
      num: '06',
      shortLabel: 'Nachlass',
      title: 'Nachlass & Regeln',
      score: p6,
      summaryLine: 'Notfall-Ordner, Investment-Manifest und Quartals-Routine.',
      breakdown: [],
      reason: '',
      nextStep: '',
      targetTab: 'vermaechtnis',
      jumpLabel: 'Zu Vermächtnis',
    },
  ];
}

export function computeFinancialMaturityPct(params: {
  signals: RegelnAuditSignals;
  guardrails: Pick<IpsGuardrailsState, 'ipsMaxStockPct' | 'ipsMaxCryptoPct'>;
  moduleChecked: Record<string, boolean>;
  auditDoneCount: number;
  auditTotalCount: number;
  manifestSigned: boolean;
}): number {
  const pillars = computeIpsPillarSummary(params);
  const sum = pillars.reduce((acc, p) => acc + p.score, 0);
  return Math.round(sum / Math.max(1, pillars.length));
}

export const RegelnAuditTab: React.FC<RegelnAuditTabProps> = ({
  isUnlocked,
  LockedOverlay,
  onOpenAudit,
  onOpenCodeModal,
  signals,
  guardrails,
  onPatchGuardrails,
  blocks,
  modules16,
  auditProtocolItems,
  manifestPrinciples,
  moduleChecked,
  onToggleModule,
  fundamentHoldingsByBlock,
  actualHoldings,
  onChangeActualHoldings,
  auditChecklist,
  onToggleAuditItem,
  onResetAuditChecklist,
  auditHistory,
  onChangeAuditHistory,
  decisionLog,
  onChangeDecisionLog,
  auditNotes,
  onChangeAuditNotes,
  manifestSigned,
  effectiveManifestDate,
  onToggleManifestSigned,
  onExportBackup,
  onNavigateTab,
  onNavigateToBackup,
  trackerXRayBridge = null,
}) => {
  const { showToast } = useToast();
  const [openCheckId, setOpenCheckId] = useState<string | null>(null);
  const [isExportingIpsPdf, setIsExportingIpsPdf] = useState<boolean>(false);
  const [focusModuleChapterRequest, setFocusModuleChapterRequest] = useState<{
    chapterPhasePrefix: '01' | '02' | '03' | '04';
    nonce: number;
  } | null>(null);

  const handleJumpToModulesChapter = (
    chapterPrefix: '01' | '02' | '03' | '04'
  ) => {
    setFocusModuleChapterRequest({
      chapterPhasePrefix: chapterPrefix,
      nonce: Date.now(),
    });
    scrollToIdWithOffset('regeln-modules-card');
  };

  // --- Echter A4-IPS-&-Manifest-PDF-Export (Desktop, iOS & Android) ---
  const handlePrintIps = async () => {
    if (!isUnlocked || isExportingIpsPdf) return;
    setIsExportingIpsPdf(true);
    try {
      await exportPortalToPdf({
        mode: 'ips',
        baseName: buildExportFileBaseName('Anlagestrategie-IPS', signals.ownerName),
        titleLabel: 'Anlagestrategie (IPS) & Investment-Manifest',
      });
    } catch (err) {
      console.error('[PDF-Export] IPS/Manifest fehlgeschlagen:', err);
      showToast({
        message: formatPdfExportErrorToast(err),
        tone: 'error',
      });
    } finally {
      setIsExportingIpsPdf(false);
    }
  };

  // --- Konsistent gerundete Ziel-Allokation (Summe immer exakt 100 %) ---
  const normalizedAlloc = useMemo(() => {
    const rawOrder: RegelnBlockId[] = [
      'notgroschen',
      'reserve',
      'etfs',
      'einzelaktien',
      'krypto',
    ];
    const rawVals = rawOrder.map((id) => Math.max(0, signals.planAlloc[id] ?? 0));
    const sumRaw = rawVals.reduce((s, v) => s + v, 0);
    const rounded =
      sumRaw > 0 ? roundToExactTotal(rawVals, 100) : [15, 10, 50, 15, 10];
    const [notgroschenPct, reservePct, etfsPct, stocksPct, cryptoPct] = rounded;
    return {
      notgroschenPct,
      reservePct,
      liquidPct: notgroschenPct + reservePct,
      etfsPct,
      stocksPct,
      cryptoPct,
      planTotalRaw: sumRaw > 0 ? sumRaw : 100,
    };
  }, [signals.planAlloc]);

  const modulesDoneCount = useMemo(
    () => modules16.filter((m) => Boolean(moduleChecked[m.id])).length,
    [modules16, moduleChecked]
  );
  const modulesProgressPct = Math.round(
    (modulesDoneCount / Math.max(1, modules16.length)) * 100
  );

  const auditDoneCount = useMemo(
    () => auditProtocolItems.filter((i) => Boolean(auditChecklist[i.id])).length,
    [auditProtocolItems, auditChecklist]
  );

  // --- Deterministische 6-Säulen-Berechnung mit Single-Source-of-Truth breakdown (je max 100 Pkt.) ---
  const pillars: readonly IpsPillarItem[] = useMemo(() => {
    // 01 Basis & Notgroschen (50 + 30 + 20 = 100)
    const covPct = clampNum(signals.emergencyCoveragePct, 0, 100);
    const covScore = Math.round(covPct * 0.5);
    const savScore =
      signals.savingsRatePct >= 15
        ? 30
        : signals.savingsRatePct > 0
          ? Math.round((signals.savingsRatePct / 15) * 30)
          : 0;
    const sepScore = signals.separateEmergencyChecked ? 20 : 0;

    const p1Breakdown: readonly IpsPillarBreakdownItem[] = [
      {
        id: 'b-notgroschen',
        label: 'Notgroschen-Deckungsgrad',
        currentText: `ca. ${Math.round(covPct)}\u00a0% (${fmtEuro(
          signals.currentNotgroschenEuro
        )} von ${fmtEuro(signals.emergencyTargetEuro)})`,
        missingText: 'Notgroschen schrittweise auf dein volles Monatsziel auffüllen.',
        earned: covScore,
        max: 50,
        status: covScore >= 50 ? 'ok' : covScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Fundament',
        targetTab: 'fundament',
      },
      {
        id: 'b-sparquote',
        label: 'Monatliche Sparquote (Ziel ≥ 15 %)',
        currentText: `${fmtPct(signals.savingsRatePct, 1)} (${fmtEuro(
          signals.monthlySavingsEuro
        )}/Mt.)`,
        missingText: 'Sparrate in Fundament oder über Kosten-Röntgen Richtung 15 % ausbauen.',
        earned: savScore,
        max: 30,
        status: savScore >= 30 ? 'ok' : savScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Fundament',
        targetTab: 'fundament',
      },
      {
        id: 'b-tagesgeld',
        label: 'Separates Tagesgeldkonto bestätigt',
        currentText: signals.separateEmergencyChecked
          ? 'Getrennt vom Girokonto ✓'
          : 'Noch nicht abgehakt',
        missingText: 'Im Fundament-Check bestätigen, dass der Notgroschen separat liegt.',
        earned: sepScore,
        max: 20,
        status: sepScore === 20 ? 'ok' : 'open',
        jumpLabel: 'Fundament',
        targetTab: 'fundament',
      },
    ];
    const p1Score = sumEarned(p1Breakdown);

    // 02 Kosten & Automatik (60 + 10 + 10 + 10 + 10 = 100)
    const m5to8Ids = ['m5', 'm6', 'm7', 'm8'];
    const m5to8Done = m5to8Ids.filter((id) => Boolean(moduleChecked[id])).length;
    const modAutoScore = m5to8Done * 15;
    const sparActiveScore = signals.monthlySavingsEuro > 0 ? 10 : 0;
    const etfCoreScore = normalizedAlloc.etfsPct >= 30 ? 10 : 0;
    const feeClean =
      signals.costDepotFeeAnnual === 0 && signals.costOrderFeeEuro <= 2;
    const feeCleanScore = feeClean ? 10 : 0;
    const costAuditDone =
      signals.subscriptionsCount > 0 ||
      Boolean(moduleChecked['m2']) ||
      Boolean(moduleChecked['m3']);
    const costAuditScore = costAuditDone ? 10 : 0;
    const ch02 = getChapterMeta(modules16, '02');
    const titleM2 = getModuleTitle(modules16, 'm2');
    const titleM3 = getModuleTitle(modules16, 'm3');
    const titleM13 = getModuleTitle(modules16, 'm13');
    const numM13 = getModuleNumber(modules16, 'm13');
    const titleM15 = getModuleTitle(modules16, 'm15');
    const numM15 = getModuleNumber(modules16, 'm15');
    const titleM16 = getModuleTitle(modules16, 'm16');
    const numM16 = getModuleNumber(modules16, 'm16');

    const p2Breakdown: readonly IpsPillarBreakdownItem[] = [
      {
        id: 'k-m5to8',
        label: 'ETF-Automatik (4 Module)',
        currentText: `${m5to8Done} / 4 Module abgehakt`,
        missingText: `Kapitel ${ch02.num} · ETF-Automatik in der 16-Modul-Checkliste abhaken.`,
        earned: modAutoScore,
        max: 60,
        status: m5to8Done === 4 ? 'ok' : m5to8Done > 0 ? 'partial' : 'open',
        jumpLabel: 'Zone 03 · ETF-Automatik',
        scrollToId: 'regeln-modules-card',
        scrollToChapterPrefix: '02',
      },
      {
        id: 'k-sparplan',
        label: 'Monatlicher Dauerauftrag aktiv',
        currentText: `${fmtEuro(signals.monthlySavingsEuro)}/Mt.`,
        missingText: 'Monatliche Sparrate größer 0 € in Fundament hinterlegen.',
        earned: sparActiveScore,
        max: 10,
        status: sparActiveScore === 10 ? 'ok' : 'open',
        jumpLabel: 'Fundament',
        targetTab: 'fundament',
      },
      {
        id: 'k-etfkern',
        label: 'ETF-Kern (≥ 30 % Zielgewicht)',
        currentText: `${fmtPct(normalizedAlloc.etfsPct, 0)} Zielquote`,
        missingText: 'Breit gestreuten ETF-Kern auf mindestens 30 % setzen.',
        earned: etfCoreScore,
        max: 10,
        status: etfCoreScore === 10 ? 'ok' : 'open',
        jumpLabel: 'Einstieg',
        targetTab: 'einstieg',
      },
      {
        id: 'k-gebuehren',
        label: 'Depot 0\u00a0€ p.\u00a0a. & Order ≤ 2\u00a0€',
        currentText: `Depot ${fmtEuro(signals.costDepotFeeAnnual)}/J. · Order ${new Intl.NumberFormat(
          'de-DE',
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        ).format(signals.costOrderFeeEuro)} €`,
        missingText: 'Depot- und Ausführungsgebühren in Kosten-Röntgen optimieren.',
        earned: feeCleanScore,
        max: 10,
        status: feeCleanScore === 10 ? 'ok' : 'open',
        jumpLabel: 'Kosten-Röntgen',
        targetTab: 'kosten',
      },
      {
        id: 'k-abos',
        label: 'Abo- & Fixkosten-Check durchgeführt',
        currentText: costAuditDone
          ? signals.subscriptionsCount > 0
            ? `${signals.subscriptionsCount} Verträge erfasst`
            : `Über „${titleM2}“ / „${titleM3}“ bestätigt`
          : 'Noch offen',
        missingText: `Verträge in Kosten-Röntgen prüfen oder „${titleM2}“ oder „${titleM3}“ abhaken.`,
        earned: costAuditScore,
        max: 10,
        status: costAuditScore === 10 ? 'ok' : 'open',
        jumpLabel: 'Kosten-Röntgen',
        targetTab: 'kosten',
      },
    ];
    const p2Score = sumEarned(p2Breakdown);

    // 03 Risiko & Krisenplan (40 + 25 + 15 + 20 = 100)
    const commitKeys = ['keepSavings', 'monthlyCheck', 'protectEmergency', 'wait72h'];
    const commitsDone = commitKeys.filter((k) =>
      Boolean(signals.stressCommitments[k])
    ).length;
    const commitScore = commitsDone * 10;
    const noteLen = signals.stressNote.trim().length;
    const noteScore = noteLen >= 30 ? 25 : noteLen > 0 ? 12 : 0;
    const guardrailsOk =
      normalizedAlloc.stocksPct <= guardrails.ipsMaxStockPct &&
      normalizedAlloc.cryptoPct <= guardrails.ipsMaxCryptoPct;
    const guardrailScore = guardrailsOk ? 15 : 0;
    const m13Score = moduleChecked['m13'] ? 20 : 0;

    const p3Breakdown: readonly IpsPillarBreakdownItem[] = [
      {
        id: 'r-commits',
        label: 'Stresstest-Zusagen (4 Krisen-Regeln)',
        currentText: `${commitsDone} / 4 Zusagen aktiv`,
        missingText: 'Alle 4 Verhaltens-Zusagen für Markteinbrüche in Stresstest aktivieren.',
        earned: commitScore,
        max: 40,
        status: commitsDone === 4 ? 'ok' : commitsDone > 0 ? 'partial' : 'open',
        jumpLabel: 'Stresstest',
        targetTab: 'stresstest',
        isDefaultNote: !moduleChecked['m13'],
      },
      {
        id: 'r-notfallzettel',
        label: 'Persönlicher Notfallzettel (≥ 30 Zeichen)',
        currentText:
          noteLen >= 30
            ? `Schriftlich hinterlegt (${noteLen} Z.)`
            : noteLen > 0
              ? `Noch kurz (${noteLen} Z.)`
              : 'Noch leer',
        missingText:
          'Persönliche Crash-Spielregel (mind. 30 Zeichen) in Stresstest formulieren.',
        earned: noteScore,
        max: 25,
        status: noteScore === 25 ? 'ok' : noteScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Stresstest',
        targetTab: 'stresstest',
        isDefaultNote: !moduleChecked['m13'],
      },
      {
        id: 'r-guardrails',
        label: 'IPS-Risiko-Obergrenzen eingehalten',
        currentText: guardrailsOk
          ? `Aktien ${normalizedAlloc.stocksPct}\u00a0% (≤ ${guardrails.ipsMaxStockPct}\u00a0%) · Krypto ${normalizedAlloc.cryptoPct}\u00a0% (≤ ${guardrails.ipsMaxCryptoPct}\u00a0%)`
          : `Zielquote über Limit (max. ${guardrails.ipsMaxStockPct}/${guardrails.ipsMaxCryptoPct}\u00a0%)`,
        missingText:
          'Zielgewichte für Einzelaktien/Krypto und deine IPS-Grundsätze aufeinander abstimmen.',
        earned: guardrailScore,
        max: 15,
        status: guardrailsOk ? 'ok' : 'open',
        jumpLabel: 'IPS-Grundsätze',
        scrollToId: 'ips-guardrails-zone',
      },
      {
        id: 'r-m13',
        label: `${titleM13} (Nr. ${numM13})`,
        currentText: moduleChecked['m13'] ? 'Erledigt ✓' : 'Noch offen',
        missingText: `Notfallzettel prüfen und „${titleM13}“ (Nr. ${numM13}) in Zone 03 abhaken.`,
        earned: m13Score,
        max: 20,
        status: m13Score === 20 ? 'ok' : 'open',
        jumpLabel: 'Zone 03 · Krisen-Modul',
        scrollToId: 'regeln-modules-card',
        scrollToChapterPrefix: '04',
      },
    ];
    const p3Score = sumEarned(p3Breakdown);

    // 04 Ziel & Entnahme (25 + 10 + 30 + 20 + 15 = 100)
    const targetCapScore = signals.targetCapitalEuro > 0 ? 25 : 0;
    const horizonScore = signals.targetAge > signals.age ? 10 : 0;
    const swrScore =
      signals.retireSwrPct > 0 && signals.retireSwrPct <= 4.0
        ? 30
        : signals.retireSwrPct <= 4.5
          ? 15
          : 0;
    const pensionOrGkvScore =
      signals.retireIncludeHealthInsurance || signals.retirePensionNetToday > 0
        ? 20
        : 0;
    const m16Score = moduleChecked['m16'] ? 15 : 0;

    const p4Breakdown: readonly IpsPillarBreakdownItem[] = [
      {
        id: 'e-target',
        label: 'Zielkapital definiert',
        currentText: fmtEuro(signals.targetCapitalEuro),
        missingText: 'Persönliches Zielkapital größer 0 € in Fundament festlegen.',
        earned: targetCapScore,
        max: 25,
        status: targetCapScore === 25 ? 'ok' : 'open',
        jumpLabel: 'Fundament',
        targetTab: 'fundament',
        isDefaultNote: !moduleChecked['m16'],
      },
      {
        id: 'e-horizon',
        label: 'Plausibler Aufbau-Horizont',
        currentText: `Alter ${signals.age} → Zielalter ${signals.targetAge}`,
        missingText: 'Zielalter höher als aktuelles Alter setzen.',
        earned: horizonScore,
        max: 10,
        status: horizonScore === 10 ? 'ok' : 'open',
        jumpLabel: 'Projektion',
        targetTab: 'projektion',
      },
      {
        id: 'e-swr',
        label: 'Tragfähige Entnahmequote (≤ 4,0 %)',
        currentText: `${fmtPct(signals.retireSwrPct, 1)} p. a.`,
        missingText: 'Entnahmequote in Entnahme & Rente konservativ (≤ 4,0 %) kalibrieren.',
        earned: swrScore,
        max: 30,
        status: swrScore === 30 ? 'ok' : swrScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Entnahme & Rente',
        targetTab: 'entnahme',
      },
      {
        id: 'e-rente-gkv',
        label: 'Renten- oder GKV-Basis berücksichtigt',
        currentText: signals.retireIncludeHealthInsurance
          ? 'GKV-Puffer & Rente berücksichtigt'
          : signals.retirePensionNetToday > 0
            ? `Rente ca. ${fmtEuro(signals.retirePensionNetToday)}/Mt.`
            : 'Noch offen',
        missingText: 'Gesetzliche Rente oder GKV im Frühruhestand in Tab 10 ergänzen.',
        earned: pensionOrGkvScore,
        max: 20,
        status: pensionOrGkvScore === 20 ? 'ok' : 'open',
        jumpLabel: 'Entnahme & Rente',
        targetTab: 'entnahme',
        isDefaultNote: !moduleChecked['m16'],
      },
      {
        id: 'e-m16',
        label: `${titleM16} (Nr. ${numM16})`,
        currentText: moduleChecked['m16'] ? 'Erledigt ✓' : 'Noch offen',
        missingText: `Entnahmephase prüfen und „${titleM16}“ (Nr. ${numM16}) in Zone 03 abhaken.`,
        earned: m16Score,
        max: 15,
        status: m16Score === 15 ? 'ok' : 'open',
        jumpLabel: 'Zone 03 · Zielalter-Modul',
        scrollToId: 'regeln-modules-card',
        scrollToChapterPrefix: '04',
      },
    ];
    const p4Score = sumEarned(p4Breakdown);

    // 05 Steuer-Ordnung (40 + 40 + 10 + 10 = 100)
    const fsaInBounds =
      signals.fsaTotalEuro > 0 && signals.fsaTotalEuro <= signals.fsaLimitEuro;
    const fsaOver = signals.fsaTotalEuro > signals.fsaLimitEuro;
    const fsaScore = fsaInBounds
      ? signals.fsaTotalEuro >= signals.fsaLimitEuro * 0.8
        ? 40
        : 25
      : fsaOver
        ? 10
        : 0;
    const kapDoneRaw = Object.values(signals.kapChecklist).filter(Boolean).length;
    const kapCapped = Math.min(4, kapDoneRaw);
    const kapScore = kapCapped * 10;
    const brokerFsaScore = signals.fundamentFreeTaxChecked ? 10 : 0;
    const m15Score = moduleChecked['m15'] ? 10 : 0;

    const p5Breakdown: readonly IpsPillarBreakdownItem[] = [
      {
        id: 's-fsa',
        label: 'Sparer-Pauschbetrag verteilt (80–100 %)',
        currentText: `${fmtEuro(signals.fsaTotalEuro)} von ${fmtEuro(signals.fsaLimitEuro)}${
          fsaOver ? ' (über Limit!)' : ''
        }`,
        missingText: fsaOver
          ? 'Verteilte Freistellungsaufträge auf maximal dein gesetzliches Limit senken.'
          : 'Freistellungsauftrag in Steuern & FIFO zu mindestens 80 % ausschöpfen.',
        earned: fsaScore,
        max: 40,
        status: fsaScore === 40 ? 'ok' : fsaScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Steuern & FIFO',
        targetTab: 'steuern',
      },
      {
        id: 's-kapcheck',
        label: 'Jahres-Steuer-Checkliste (Stichtag 15. Dez.)',
        currentText: `${kapCapped} / 4 Kernpunkte abgehakt`,
        missingText: 'Verlusttöpfe, Vorabpauschale und Belege in Steuern & FIFO abhaken.',
        earned: kapScore,
        max: 40,
        status: kapScore === 40 ? 'ok' : kapScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Steuern & FIFO',
        targetTab: 'steuern',
      },
      {
        id: 's-fundament-fsa',
        label: 'FSA beim Broker bestätigt (Fundament)',
        currentText: signals.fundamentFreeTaxChecked ? 'Bestätigt ✓' : 'Noch offen',
        missingText: 'Im Fundament-Check bestätigen, dass dein FSA beim Broker aktiv ist.',
        earned: brokerFsaScore,
        max: 10,
        status: brokerFsaScore === 10 ? 'ok' : 'open',
        jumpLabel: 'Fundament',
        targetTab: 'fundament',
      },
      {
        id: 's-m15',
        label: 'Steuer- & FIFO-Ordnung (Checkliste)',
        currentText: moduleChecked['m15'] ? 'Erledigt ✓' : 'Noch offen',
        missingText: `„${titleM15}“ (Nr. ${numM15}) in Zone 03 abhaken.`,
        earned: m15Score,
        max: 10,
        status: m15Score === 10 ? 'ok' : 'open',
        jumpLabel: 'Zone 03 · Steuer-Modul',
        scrollToId: 'regeln-modules-card',
        scrollToChapterPrefix: '04',
      },
    ];
    const p5Score = sumEarned(p5Breakdown);

    // 06 Nachlass & Regeln (40 + 30 + 30 = 100)
    const efTotal = Math.max(1, signals.efTotalCount);
    const efScore = Math.round((signals.efDoneCount / efTotal) * 40);
    const manifestScore = manifestSigned ? 30 : 0;
    const auditTotal = Math.max(1, auditProtocolItems.length);
    const auditScore = Math.round((auditDoneCount / auditTotal) * 30);

    const p6Breakdown: readonly IpsPillarBreakdownItem[] = [
      {
        id: 'n-ordner',
        label: 'Notfall-Ordner (10 Lebensbereiche)',
        currentText: `${signals.efDoneCount} / ${signals.efTotalCount} Bereiche dokumentiert`,
        missingText: 'Ablageorte und Kontakte (ohne Passwörter) in Tab Vermächtnis ergänzen.',
        earned: efScore,
        max: 40,
        status: efScore === 40 ? 'ok' : efScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Notfall-Ordner',
        targetTab: 'vermaechtnis',
      },
      {
        id: 'n-manifest',
        label: 'Investment-Manifest digital bestätigt',
        currentText: manifestSigned
          ? `Bestätigt am ${effectiveManifestDate}`
          : 'Noch nicht bestätigt',
        missingText: 'Die 6 Grundsätze in Zone 02 · Manifest bestätigen.',
        earned: manifestScore,
        max: 30,
        status: manifestScore === 30 ? 'ok' : 'open',
        jumpLabel: 'Zum Manifest',
        scrollToId: 'regeln-manifest-card',
      },
      {
        id: 'n-audit',
        label: `Audit-Protokoll (${auditProtocolItems.length} Kontrollpunkte)`,
        currentText: `${auditDoneCount} / ${auditProtocolItems.length} Punkte abgehakt`,
        missingText: 'Offene Punkte im Quartals- & Jahres-Audit-Protokoll durchgehen.',
        earned: auditScore,
        max: 30,
        status: auditScore === 30 ? 'ok' : auditScore > 0 ? 'partial' : 'open',
        jumpLabel: 'Audit-Protokoll',
        scrollToId: 'regeln-audit-card',
      },
    ];
    const p6Score = sumEarned(p6Breakdown);

    return [
      {
        id: 'basis',
        num: '01',
        shortLabel: 'Basis',
        title: 'Basis & Notgroschen',
        score: p1Score,
        summaryLine:
          'Prüft, ob Sicherheitsreserve, monatliche Sparquote und saubere Kontentrennung stabil stehen.',
        breakdown: p1Breakdown,
        reason: `Notgroschen-Deckung ca. ${fmtPct(Math.round(covPct), 0)} (${fmtEuro(signals.currentNotgroschenEuro)} von ${fmtEuro(signals.emergencyTargetEuro)}) · Sparquote ${fmtPct(signals.savingsRatePct, 1)} · Separates Tagesgeldkonto ${signals.separateEmergencyChecked ? 'bestätigt' : 'noch nicht abgehakt'}.`,
        nextStep: !signals.separateEmergencyChecked
          ? 'In Fundament prüfen, ob dein Notgroschen strikt getrennt auf einem eigenen Tagesgeldkonto liegt.'
          : covPct < 100
            ? 'Notgroschen schrittweise auf dein volles Monatsziel auffüllen.'
            : 'Basis steht stabil – Dauerauftrag konstant weiterlaufen lassen.',
        targetTab: 'fundament',
        jumpLabel: 'Zu Fundament',
      },
      {
        id: 'kosten',
        num: '02',
        shortLabel: 'Kosten',
        title: 'Kosten & Automatik',
        score: p2Score,
        summaryLine:
          'Misst Sparplan-Automatisierung, schlanke Gebührenstruktur und die 4 Module zu ETF-Automatik (Kapitel 02).',
        breakdown: p2Breakdown,
        reason: `ETF-Automatik (Kapitel ${ch02.num}): ${m5to8Done}/4 abgehakt · Sparplan ${fmtEuro(signals.monthlySavingsEuro)}/Mt. · ETF-Kern ${fmtPct(normalizedAlloc.etfsPct, 0)} · Abo-Inventar: ${signals.subscriptionsCount} Einträge.`,
        nextStep:
          m5to8Done < 4
            ? 'Konten-Trennung, Broker-Ordnung und Sparplan-Automatik in der 16-Modul-Checkliste vervollständigen.'
            : 'Laufende Verträge einmal jährlich in Kosten-Röntgen gegenprüfen.',
        targetTab: 'kosten',
        jumpLabel: 'Zu Kosten-Röntgen',
      },
      {
        id: 'risiko',
        num: '03',
        shortLabel: 'Risiko',
        title: 'Risiko & Krisenplan',
        score: p3Score,
        summaryLine: `Bewertet deine schriftlichen Crash-Regeln, deine IPS-Obergrenzen und „${titleM13}“ (Nr. ${numM13}).`,
        isPrefilledHint: !moduleChecked['m13'] && commitsDone === 4 && noteLen >= 30,
        breakdown: p3Breakdown,
        reason: `Stresstest-Zusagen: ${commitsDone}/4 aktiv · Notfallzettel ${noteLen >= 30 ? 'schriftlich hinterlegt' : 'noch kurz/offen'} · IPS-Grundsätze ${guardrailsOk ? 'eingehalten' : 'überschritten'} · Nr. ${numM13} ${moduleChecked['m13'] ? 'erledigt' : 'noch offen'}.`,
        nextStep: !guardrailsOk
          ? 'Einzelaktien- oder Krypto-Gewichtung mit deinen IPS-Obergrenzen in Einklang bringen.'
          : !moduleChecked['m13']
            ? `Deinen persönlichen Notfallzettel in Stresstest prüfen und „${titleM13}“ (Nr. ${numM13}) in Zone 03 abhaken.`
            : 'Krisenprotokoll steht – an ruhigen Tagen unverändert lassen.',
        targetTab: 'stresstest',
        jumpLabel: 'Zu Stresstest',
      },
      {
        id: 'entnahme',
        num: '04',
        shortLabel: 'Ziel & Rente',
        title: 'Ziel & Entnahme',
        score: p4Score,
        summaryLine:
          'Prüft Zielkapital, Zeithorizont, konservative Entnahmequote (≤ 4,0 %) sowie Renten- und GKV-Basis.',
        isPrefilledHint:
          !moduleChecked['m16'] &&
          signals.targetCapitalEuro > 0 &&
          signals.retirePensionNetToday > 0,
        breakdown: p4Breakdown,
        reason: `Zielkapital ${fmtEuro(signals.targetCapitalEuro)} (Zielalter ${signals.targetAge}) · Entnahmequote ${fmtPct(signals.retireSwrPct, 1)} · Renten-/GKV-Basis ${signals.retireIncludeHealthInsurance || signals.retirePensionNetToday > 0 ? 'berücksichtigt' : 'offen'} · Nr. ${numM16} ${moduleChecked['m16'] ? 'erledigt' : 'noch offen'}.`,
        nextStep:
          signals.retireSwrPct > 4.0
            ? 'Entnahmequote über 4,0 % in Entnahme & Rente auf Langlebigkeitsrisiken prüfen.'
            : !moduleChecked['m16']
              ? `Zwei-Phasen-Übergang vor und ab Renteneintritt prüfen und „${titleM16}“ (Nr. ${numM16}) in Zone 03 abhaken.`
              : 'Entnahmeparameter stimmig verankert.',
        targetTab: 'entnahme',
        jumpLabel: 'Zu Entnahme & Rente',
      },
      {
        id: 'steuern',
        num: '05',
        shortLabel: 'Steuern',
        title: 'Steuer-Ordnung',
        score: p5Score,
        summaryLine:
          'Kontrolliert Freistellungsauftrag, Jahres-Steuercheck (Stichtag 15. Dez.) und saubere FIFO-Ordnung.',
        breakdown: p5Breakdown,
        reason: `Freistellungsauftrag: ${fmtEuro(signals.fsaTotalEuro)} von ${fmtEuro(signals.fsaLimitEuro)} verteilt${fsaOver ? ' (über Limit!)' : ''} · Jahres-Steuercheck: ${kapCapped}/4 Punkte abgehakt · Nr. ${numM15} ${moduleChecked['m15'] ? 'erledigt' : 'offen'}.`,
        nextStep: fsaOver
          ? 'Freistellungsaufträge in Steuern & FIFO auf maximal deinen gesetzlichen Pauschbetrag begrenzen.'
          : kapCapped < 4
            ? 'Freistellungsauftrag und Steuer-Checkliste (Stichtag 15. Dez.) in Steuern & FIFO durchgehen.'
            : 'Steuer- und FIFO-Struktur sauber gepflegt.',
        targetTab: 'steuern',
        jumpLabel: 'Zu Steuern & FIFO',
      },
      {
        id: 'nachlass',
        num: '06',
        shortLabel: 'Nachlass',
        title: 'Nachlass & Regeln',
        score: p6Score,
        summaryLine:
          'Bündelt deinen 10-Punkte-Notfall-Ordner, das bestätigte Investment-Manifest und deine Quartals-Routine.',
        breakdown: p6Breakdown,
        reason: `Notfall-Ordner: ${signals.efDoneCount}/${signals.efTotalCount} Bereiche dokumentiert · Investment-Manifest ${manifestSigned ? 'bestätigt' : 'noch nicht bestätigt'} · Audit-Routine ${auditDoneCount}/${auditProtocolItems.length} abgehakt.`,
        nextStep: !manifestSigned
          ? 'Das Investment-Manifest in Zone 02 · Manifest bestätigen und deine IPS-Urkunde sichern.'
          : signals.efDoneCount < signals.efTotalCount
            ? 'Fehlende Ablageorte im Notfall-Ordner (Tab Vermächtnis) ohne Passwörter ergänzen.'
            : 'Vorsorge, Manifest und Audit-Routine sind vollständig.',
        targetTab: 'vermaechtnis',
        jumpLabel: 'Zu Vermächtnis',
      },
    ];
  }, [
    signals,
    modules16,
    moduleChecked,
    normalizedAlloc,
    guardrails.ipsMaxStockPct,
    guardrails.ipsMaxCryptoPct,
    manifestSigned,
    effectiveManifestDate,
    auditDoneCount,
    auditProtocolItems.length,
  ]);

  const overallScore = useMemo(() => {
    if (pillars.length === 0) return 0;
    const total = pillars.reduce((sum, p) => sum + p.score, 0);
    return Math.round(total / pillars.length);
  }, [pillars]);

  const weakestPillar = useMemo(
    () =>
      pillars.reduce(
        (min, p) => (p.score < min.score ? p : min),
        pillars[0]
      ),
    [pillars]
  );

  // --- 5 Live-Ampeln für den Audit-Check (leeres 0/8-Check-in färbt NICHT grün!) ---
  const daysSinceBackup = calcDaysSinceIso(signals.lastBackupDate);
  const latestCheckIn = auditHistory[0] ?? null;
  const daysSinceCheckIn = calcDaysSinceIso(latestCheckIn ? latestCheckIn.date : null);

  const auditChecks = useMemo(() => {
    const overallTone: 'positive' | 'hint' | 'caution' =
      overallScore >= 80 ? 'positive' : overallScore >= 50 ? 'hint' : 'caution';
    const overallLabel =
      overallScore >= 80
        ? `${fmtPct(overallScore, 0)} · Stark`
        : overallScore >= 50
          ? `${fmtPct(overallScore, 0)} · Hinweis`
          : `${fmtPct(overallScore, 0)} · Ausbau`;

    const manifestTone: 'positive' | 'hint' = manifestSigned ? 'positive' : 'hint';
    const manifestLabel = manifestSigned
      ? `Bestätigt ✓ (${effectiveManifestDate})`
      : 'Noch nicht bestätigt';

    const modulesTone: 'positive' | 'hint' =
      modulesDoneCount >= 12 ? 'positive' : 'hint';
    const modulesLabel = `${modulesDoneCount} / ${modules16.length} erledigt`;

    const hasRecentCheckIn =
      daysSinceCheckIn !== null && daysSinceCheckIn <= 95;
    const routineTone: 'positive' | 'hint' | 'caution' =
      auditDoneCount === auditProtocolItems.length ||
      (hasRecentCheckIn && (latestCheckIn?.doneItems ?? 0) >= 6)
        ? 'positive'
        : daysSinceCheckIn !== null && daysSinceCheckIn > 120
          ? 'caution'
          : 'hint';
    const routineSuffix =
      daysSinceCheckIn === null
        ? ''
        : daysSinceCheckIn === 0
          ? ' · heute'
          : ` · vor ${daysSinceCheckIn} Tg.`;
    const routineLabel = `${auditDoneCount} / ${auditProtocolItems.length} abgehakt${routineSuffix}`;
    const routineDetail =
      latestCheckIn && daysSinceCheckIn !== null
        ? `Letzter gespeicherter Check-in (${latestCheckIn.label}, ${latestCheckIn.doneItems}/${
            latestCheckIn.totalItems
          } Punkte) am ${formatDateDE(latestCheckIn.date)} (vor ${daysSinceCheckIn} ${
            daysSinceCheckIn === 1 ? 'Tag' : 'Tagen'
          }). Für Status „Stark“ mindestens 6 Punkte beim Check-in erledigen.`
        : `${auditProtocolItems.length} praxisnahe Kontrollpunkte für Quartal und Jahr – speichere deinen Durchlauf in Zone 05 · Audit & Log.`;

    let backupTone: 'positive' | 'hint' | 'caution' = 'hint';
    let backupLabel = 'Noch kein Backup';
    let backupDetail =
      'Alle Eingaben liegen ausschließlich lokal in deinem Browser. Sichere deinen Stand in Zone 05 · Audit & Log oder in Tab 01 · Fundament als JSON-Datei.';
    if (signals.lastBackupDate && daysSinceBackup !== null) {
      const formattedBackup = formatDateDE(signals.lastBackupDate);
      if (daysSinceBackup <= 90) {
        backupTone = 'positive';
        backupLabel = `Aktuell (${formattedBackup})`;
        backupDetail = `Letzte lokale JSON-Sicherung am ${formattedBackup} (vor ${daysSinceBackup} ${
          daysSinceBackup === 1 ? 'Tag' : 'Tagen'
        } – innerhalb des 90-Tage-Rhythmus).`;
      } else {
        backupTone = 'caution';
        backupLabel = 'Backup überfällig!';
        backupDetail = `Letzte Sicherung am ${formattedBackup} (vor ${daysSinceBackup} Tagen – älter als 90 Tage). Erstelle jetzt eine frische Sicherungskopie.`;
      }
    }

    return [
      {
        id: 'reifegrad',
        title: 'Yagibasan-Score',
        value: overallLabel,
        tone: overallTone,
        detail: `Durchschnitt über alle 6 Säulen aus Tabs 01–12. Größtes Potenzial aktuell in „${weakestPillar.title}“ (${fmtPct(weakestPillar.score, 0)}).`,
        actionLabel: 'Zum 6-Säulen-Hexagon ↓',
        onAction: () => scrollToIdWithOffset('ips-hexagon-zone'),
      },
      {
        id: 'manifest',
        title: 'Investment-Manifest',
        value: manifestLabel,
        tone: manifestTone,
        detail: manifestSigned
          ? `Deine 6 Grundsätze wurden am ${effectiveManifestDate} bestätigt und sind auf deiner A4-IPS-Urkunde hinterlegt.`
          : 'Bestätige die 6 ruhigen Leitgedanken in Zone 02 · Manifest, um deine persönliche Anlagestrategie verbindlich abzuschließen.',
        actionLabel: 'Zone 02 · Manifest →',
        onAction: () => scrollToIdWithOffset('regeln-manifest-card'),
      },
      {
        id: 'module16',
        title: '16-Modul-Checkliste',
        value: modulesLabel,
        tone: modulesTone,
        detail: `Aktuell sind ${modulesProgressPct}\u00a0% aller 4 Mentoring-Phasen umgesetzt. Hake erledigte Schritte ruhig nacheinander ab.`,
        actionLabel: 'Zone 03 · 16 Module →',
        onAction: () => scrollToIdWithOffset('regeln-modules-card'),
      },
      {
        id: 'routine',
        title: 'Audit-Routine',
        value: routineLabel,
        tone: routineTone,
        detail: routineDetail,
        actionLabel: 'Zone 05 · Audit & Log →',
        onAction: () => scrollToIdWithOffset('regeln-audit-card'),
      },
      {
        id: 'backup',
        title: 'Lokales Backup',
        value: backupLabel,
        tone: backupTone,
        detail: backupDetail,
        actionLabel: 'Backup in Fundament →',
        onAction: onNavigateToBackup,
      },
    ];
  }, [
    overallScore,
    weakestPillar,
    manifestSigned,
    effectiveManifestDate,
    modulesDoneCount,
    modules16.length,
    modulesProgressPct,
    auditDoneCount,
    auditProtocolItems.length,
    latestCheckIn,
    daysSinceCheckIn,
    signals.lastBackupDate,
    daysSinceBackup,
    onNavigateToBackup,
  ]);

  const okCount = auditChecks.filter((c) => c.tone === 'positive').length;
  const restCount = auditChecks.length - okCount;
  const auditCheckStatus = getCheckStatusMeta(okCount, auditChecks.length);

  // --- IPS Summary Data ---
  const ipsSummary: IpsSummaryData = useMemo(
    () => ({
      ownerName: signals.ownerName,
      age: signals.age,
      targetAge: signals.targetAge,
      netWorthEuro: signals.netWorthEuro,
      grossAssetsEuro: signals.grossAssetsEuro,
      debtsEuro: signals.debtsEuro,
      targetCapitalEuro: signals.targetCapitalEuro,
      monthlySavingsEuro: signals.monthlySavingsEuro,
      savingsRatePct: signals.savingsRatePct,
      emergencyTargetEuro: signals.emergencyTargetEuro,
      emergencyTargetMonths: signals.emergencyTargetMonths,
      notgroschenPct: normalizedAlloc.notgroschenPct,
      reservePct: normalizedAlloc.reservePct,
      liquidPct: normalizedAlloc.liquidPct,
      etfsPct: normalizedAlloc.etfsPct,
      stocksPct: normalizedAlloc.stocksPct,
      cryptoPct: normalizedAlloc.cryptoPct,
      stressDropPct: signals.stressDropPct,
      stressNote: signals.stressNote,
      retireSwrPct: signals.retireSwrPct,
      retireExitAge: signals.retireExitAge,
      retirePensionAge: signals.retirePensionAge,
      fifoStrategyLabel: mapFifoStrategyLabel(signals.taxFifoStrategy),
      fsaTotalEuro: signals.fsaTotalEuro,
      fsaLimitEuro: signals.fsaLimitEuro,
      efDoneCount: signals.efDoneCount,
      efTotalCount: signals.efTotalCount,
      manifestSigned,
      effectiveManifestDate,
      manifestPrinciples,
    }),
    [
      signals,
      normalizedAlloc,
      manifestSigned,
      effectiveManifestDate,
      manifestPrinciples,
    ]
  );

  const displayOwner = signals.ownerName.trim() || 'Persönlicher Plan';

  return (
    <MobileZoneProvider tabKey="regeln" zones={REGELN_MOBILE_ZONES}>
    <div className="space-y-6">
      {/* Quiet-Luxury-Seitenkopf */}
      <div className="space-y-1">
        <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
          13 · REGELN &amp; AUDIT
        </p>
        <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
          Dein System im Überblick
        </h2>
        <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
          Bündle alle Entscheidungen aus deinem Finanz-Dashboard in einer verbindlichen
          Anlagestrategie – und pflege sie ruhig in 10 Minuten pro Quartal.
        </p>
      </div>

      {isUnlocked && (
        <MobileZoneJumpBar
          ariaLabel="Abschnitte im Bereich Regeln & Audit"
          zones={REGELN_MOBILE_ZONES}
        />
      )}

      {/* Audit-Check + Zone 01 (im Vorschau-Modus sauber gesperrt wie 08 Stresstest — ohne Unter-Tabs/Footer-Nav) */}
      <LockedOverlay
        isUnlocked={isUnlocked}
        title="Dein festes Regelwerk & Quartals-Check"
        description="Gute Entscheidungen entstehen, bevor Hektik an der Börse ausbricht. Hier bündelst du deine persönlichen Leitplanken, deine 16-Modul-Checkliste, die ruhige Sparraten-Verteilung und dein 10-Minuten-Protokoll für jedes Quartal."
        onOpenAudit={onOpenAudit}
        onOpenCodeModal={onOpenCodeModal}
        className="space-y-6"
      >
        {/* Audit-Check: 5 Live-Ampeln (wb-no-print analog Fundament-Check, openCheckId: string | null, items-start) */}
        <MobileCollapsibleCheckCard
          title="Audit-Check"
          passedCount={okCount}
          totalCount={auditChecks.length}
          className="wb-no-print"
        >
        <div className={`wb-no-print wb-card ${SURFACE_TOOL} p-4 sm:p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#e0937a] shrink-0" />
              <h3 className="wb-print-ink text-xs sm:text-sm font-bold uppercase tracking-[0.18em] text-[#efe7dd]">
                Audit-Check
              </h3>
              <InfoTooltip
                title="Audit-Check (5 Live-Ampeln)"
                text="Zeigt auf einen Blick den Yagibasan-Score über alle 13 Bereiche, dein Investment-Manifest, den Fortschritt der 16 Module, deine Quartals-Routine inkl. letztem Check-in und den Stand deiner lokalen Datensicherung."
              />
            </div>

            <div className="flex items-center gap-2 tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap ${auditCheckStatus.pillClass}`}
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${auditCheckStatus.dotClass}`} />
                <span>{auditCheckStatus.label}</span>
              </span>
              {restCount > 0 && (
                <span className="text-[11px] text-[#efe7dd]/55 whitespace-nowrap">
                  {restCount}{'\u00a0'}{restCount === 1 ? 'Hinweis' : 'Hinweise'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3 items-start">
            {auditChecks.map((item) => {
              const isOpen = openCheckId === item.id;
              const statusTokens =
                item.tone === 'positive'
                  ? STATUS_POSITIVE
                  : item.tone === 'caution'
                    ? STATUS_CAUTION
                    : STATUS_HINT;

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border transition ${
                    isOpen
                      ? 'border-[#e0937a]/50 bg-[#141110]'
                      : 'border-white/[0.09] bg-[#131110]/90 hover:border-[#e0937a]/35'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenCheckId((prev) => (prev === item.id ? null : item.id))
                    }
                    className="flex min-h-[64px] w-full items-start justify-between gap-2 px-3.5 py-3 text-left cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full shrink-0 ${statusTokens.dot}`}
                        />
                        <span className="text-[11px] font-semibold text-[#efe7dd]/75 leading-snug">
                          {item.title}
                        </span>
                      </div>
                      <p
                        className={`text-xs font-bold leading-snug tabular-nums ${statusTokens.text}`}
                      >
                        {item.value}
                      </p>
                    </div>
                    <ChevronDown
                      className={`mt-0.5 h-4 w-4 shrink-0 text-[#efe7dd]/50 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#e0937a]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="border-t border-white/[0.08] px-3.5 py-3 space-y-2.5 text-xs">
                      <p className="leading-relaxed text-[#efe7dd]/75 tabular-nums">
                        {item.detail}
                      </p>
                      <button
                        type="button"
                        onClick={item.onAction}
                        className="wb-no-print inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-3 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer"
                      >
                        {item.id === 'backup' && (
                          <Database className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{item.actionLabel}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        </MobileCollapsibleCheckCard>

        {/* Transparente Depot-X-Ray-Brücke (Bronze bei Leitplanken-Überschreitung) */}
        {trackerXRayBridge &&
          (trackerXRayBridge.positionCount > 0 ||
            trackerXRayBridge.edelmetalleEuro > 0) && (() => {
            const hasBreach =
              trackerXRayBridge.breachedSingleStockCount > 0 ||
              trackerXRayBridge.exceedsUsLimit;
            return (
              <div
                className={`wb-no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border px-4 py-3 text-xs tabular-nums ${
                  hasBreach
                    ? STATUS_HINT.box
                    : 'border-white/10 bg-[#151413] text-[#efe7dd]/85'
                }`}
              >
                <div className="space-y-1 min-w-0 leading-relaxed">
                  {trackerXRayBridge.positionCount > 0 && (
                    <p>
                      <strong className="text-[#efe7dd]">
                        {hasBreach
                          ? 'Depot-X-Ray-Hinweis (Klumpen-Check):'
                          : 'Depot-X-Ray (Look-Through im Rahmen):'}
                      </strong>{' '}
                      {trackerXRayBridge.topHoldingName
                        ? `Größter durchleuchteter Einzeltitel ${trackerXRayBridge.topHoldingName} (${
                            trackerXRayBridge.topHoldingTicker ?? ''
                          }): ca. ${fmtPct(
                            trackerXRayBridge.topHoldingPct,
                            1
                          )} (Limit ${trackerXRayBridge.maxSingleStockLimitPct} %)`
                        : 'Keine Einzeltitel-Aufschlüsselung'}{' '}
                      · USA-Quote ca. {fmtPct(trackerXRayBridge.usPct, 1)} (Limit{' '}
                      {trackerXRayBridge.maxUsLimitPct} %).
                    </p>
                  )}
                  {trackerXRayBridge.edelmetalleEuro > 0 && (
                    <p className="text-[11px] text-[#efe7dd]/65">
                      Hinweis Sachwerte: {fmtEuro(trackerXRayBridge.edelmetalleEuro)}{' '}
                      Edelmetalle sind im 5-Blöcke-Rebalancing konsistent dem
                      Sachwert-/ETF-Kern zugeordnet (Rendite im Plan konservativ 2,0 % p. a.).
                    </p>
                  )}
                </div>

                {trackerXRayBridge.positionCount > 0 && (
                  <button
                    type="button"
                    onClick={trackerXRayBridge.onJumpToXRay}
                    className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 self-start sm:self-auto items-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#161312] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
                  >
                    <span>Zum Depot-X-Ray (Tab 02) →</span>
                  </button>
                )}
              </div>
            );
          })()}

        <MobileZonePanel zoneId="ips-hexagon-zone" className="space-y-4">
        {/* Zone 01 · GESAMT-REIFEGRAD & ANLAGESTRATEGIE (IPS) */}
        <div className="space-y-4">
          <ZoneHeader num="01" title="Yagibasan-Score & IPS" className="pt-1" />

          <IpsSummaryCard
            isUnlocked={isUnlocked}
            pillars={pillars}
            overallScore={overallScore}
            summary={ipsSummary}
            guardrails={guardrails}
            recentDecisions={decisionLog.slice(0, 3)}
            onPatchGuardrails={onPatchGuardrails}
            onNavigateTab={onNavigateTab}
            onJumpToModulesChapter={handleJumpToModulesChapter}
            onPrintIps={handlePrintIps}
            isExportingIpsPdf={isExportingIpsPdf}
          />
        </div>
        </MobileZonePanel>
      </LockedOverlay>

      {isUnlocked && (
      <>
      <MobileZonePanel zoneId="regeln-manifest-card" className="space-y-4">
      <ZoneHeader num="02" title="Investment-Manifest" className="pt-1" />
      {/* Das Investment-Manifest (Teaser-Kopf bleibt sichtbar im Vorschau-Modus!) */}
      <div
        id="regeln-manifest-card"
        className={`wb-card wb-print-bg-soft scroll-mt-24 relative overflow-hidden ${SURFACE_STAGE} p-6 sm:p-8 space-y-5`}
      >
        <div className="flex flex-wrap items-end justify-between gap-2.5 border-b border-[#e0937a]/20 pb-4">
          <div>
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              Leitgedanken · Im Mentoring enthalten
            </p>
            <h3 className="wb-print-ink mt-1 font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Das Investment-Manifest
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="wb-print-muted text-[11px] text-[#efe7dd]/70">
              6 Grundsätze für ruhige Entscheidungen
            </span>
            {isUnlocked && manifestSigned && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums ${STATUS_POSITIVE.pill}`}
              >
                <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                <span>Manifest bestätigt am {effectiveManifestDate}</span>
              </span>
            )}
            {!isUnlocked && (
              <span className="wb-no-print inline-flex items-center gap-1 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap">
                <Lock className="h-2.5 w-2.5" /> Mit Zugangscode
              </span>
            )}
          </div>
        </div>

        <LockedOverlay
          isUnlocked={isUnlocked}
          title="Sechs feste Grundsätze für ruhige Phasen"
          description="Dein persönlicher Kompass, wenn Schlagzeilen laut werden. Im Mentoring enthalten — inklusive digitaler Bestätigung und druckbarer Seite."
          onOpenAudit={onOpenAudit}
          onOpenCodeModal={onOpenCodeModal}
          className="space-y-4"
        >
          {/* Mobil & Tablet (< lg): eine einheitliche Charter-Urkunde statt 6 Einzelkarten */}
          <div className="lg:hidden divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-[#e0937a]/25 bg-[#151413] wb-print-bg-soft">
            {manifestPrinciples.map((p) => (
              <div
                key={p.num}
                className="flex items-start gap-3.5 px-4 py-3"
              >
                <span className="w-7 shrink-0 pt-0.5 font-serif-elegant text-xl font-bold leading-none text-[#e0937a]/85 wb-print-accent tabular-nums">
                  {p.num}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <h4 className="wb-print-ink font-serif-elegant text-[15px] font-semibold leading-snug text-[#efe7dd]">
                    {p.title}
                  </h4>
                  <p className="wb-print-muted text-xs leading-relaxed text-[#efe7dd]/75">
                    {p.text}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop (lg+): unverändertes 3-Spalten-Raster */}
          <div className="hidden lg:grid lg:grid-cols-3 gap-4">
            {manifestPrinciples.map((p) => (
              <div
                key={p.num}
                className={`${SURFACE_RULE} p-4 space-y-1.5 wb-print-bg-soft`}
              >
                <span className="font-serif-elegant text-2xl font-bold text-[#e0937a]/85 wb-print-accent leading-none">
                  {p.num}
                </span>
                <h4 className="wb-print-ink font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
                  {p.title}
                </h4>
                <p className="wb-print-muted text-xs leading-relaxed text-[#efe7dd]/75">
                  {p.text}
                </p>
              </div>
            ))}
          </div>

          <p className="lg:hidden px-1 text-center text-[11.5px] leading-relaxed text-[#efe7dd]/65 wb-print-muted">
            Zusammen mit deiner Anlagestrategie (IPS) direkt als ruhige 1-Seiten-A4-Urkunde druckbar.
          </p>

          <div className="hidden lg:block rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/[0.07] px-4 py-3 text-xs leading-relaxed text-[#efe7dd]/85 wb-print-bg-soft">
            Kurzübersicht der Leitgedanken – zusammen mit deiner verbindlichen Anlagestrategie
            (IPS) kannst du alle 6 Grundsätze direkt als ruhige 1-Seiten-A4-Urkunde drucken oder
            als PDF ablegen.
          </div>

          {/* Digitale Manifest-Bestätigung (mit Salbei-Siegel & einheitlichem IPS-Druck-Button) */}
          <div
            className={`wb-print-cert rounded-xl border px-4 py-4 sm:px-5 sm:py-4 space-y-4 transition ${
              manifestSigned
                ? `${STATUS_POSITIVE.border} bg-[#101613]`
                : 'border-[#e0937a]/30 bg-[#0c0b0a]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={manifestSigned}
                onClick={onToggleManifestSigned}
                className="flex min-h-[44px] items-start sm:items-center gap-3 text-left cursor-pointer"
              >
                <span
                  className={`mt-0.5 sm:mt-0 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                    manifestSigned
                      ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                      : 'border-[#e0937a]/45 bg-[#141414]'
                  }`}
                >
                  {manifestSigned && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
                <span className="wb-print-ink text-xs sm:text-sm font-medium text-[#efe7dd]">
                  Ich richte mein Handeln an diesen 6 Grundsätzen aus.
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {manifestSigned ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${STATUS_POSITIVE.pill}`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>Manifest bestätigt am {effectiveManifestDate}</span>
                  </span>
                ) : (
                  <span className="wb-print-muted text-[11px] text-[#efe7dd]/65 tabular-nums whitespace-nowrap">
                    Datum: {effectiveManifestDate}
                  </span>
                )}

                <button
                  type="button"
                  onClick={handlePrintIps}
                  className="wb-no-print inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-3.5 py-2 text-xs font-bold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5 shrink-0" />
                  <span>IPS &amp; Manifest drucken / PDF</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.09]">
              <div>
                <p className="wb-print-muted text-[10px] uppercase tracking-[0.16em] text-[#efe7dd]/55">
                  Unterzeichner / Inhaber
                </p>
                <p className="wb-print-ink mt-1 font-serif-elegant text-base sm:text-lg italic text-[#efe7dd]">
                  {displayOwner}
                </p>
              </div>
              <div className="flex flex-col justify-end">
                <div
                  className={`border-b pb-1 min-h-[24px] flex items-end ${
                    manifestSigned ? 'border-[#7ab093]/45' : 'border-[#e0937a]/40'
                  }`}
                >
                  {manifestSigned && (
                    <span
                      className={`wb-print-accent font-serif-elegant italic text-sm ${STATUS_POSITIVE.text}`}
                    >
                      {displayOwner} · digital bestätigt am {effectiveManifestDate}
                    </span>
                  )}
                </div>
                <p className="wb-print-muted mt-1 text-[10px] uppercase tracking-[0.16em] text-[#efe7dd]/55">
                  Unterschrift / Bestätigung
                </p>
              </div>
            </div>
          </div>
        </LockedOverlay>
      </div>
      </MobileZonePanel>

      {/* Zonen 02–05: 16-Modul-Checkliste 2.0, 5/25-Sparraten-Verteiler, 8-Punkte-Audit + Historie & Tagebuch */}
      <AuditChecklistsAndLog
        isUnlocked={isUnlocked}
        LockedOverlay={LockedOverlay}
        onOpenAudit={onOpenAudit}
        onOpenCodeModal={onOpenCodeModal}
        blocks={blocks}
        modules16={modules16}
        auditProtocolItems={auditProtocolItems}
        moduleChecked={moduleChecked}
        onToggleModule={onToggleModule}
        planAlloc={signals.planAlloc}
        planTotalRaw={normalizedAlloc.planTotalRaw}
        monthlySavingsEuro={signals.monthlySavingsEuro}
        netWorthEuro={signals.netWorthEuro}
        overallScorePct={overallScore}
        rebalanceBandPct={guardrails.ipsRebalanceBandPct}
        fundamentHoldingsByBlock={fundamentHoldingsByBlock}
        actualHoldings={actualHoldings}
        onChangeActualHoldings={onChangeActualHoldings}
        auditChecklist={auditChecklist}
        onToggleAuditItem={onToggleAuditItem}
        onResetAuditChecklist={onResetAuditChecklist}
        auditHistory={auditHistory}
        onChangeAuditHistory={onChangeAuditHistory}
        decisionLog={decisionLog}
        onChangeDecisionLog={onChangeDecisionLog}
        auditNotes={auditNotes}
        onChangeAuditNotes={onChangeAuditNotes}
        lastBackupDate={signals.lastBackupDate}
        onExportBackup={onExportBackup}
        onNavigateTab={onNavigateTab}
        onNavigateToBackup={onNavigateToBackup}
        focusModuleChapterRequest={focusModuleChapterRequest}
      />
      <MobileZoneFooterNav tabTitle="Regeln & Audit" />
      </>
      )}
    </div>
    </MobileZoneProvider>
  );
};

export default RegelnAuditTab;
