import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronDown,
  AlertTriangle,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  Copy,
  Database,
  FilePlus2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  BookOpen,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { QuietSelect } from './QuietSelect';
import { CompactWarningBanner } from './CompactWarningBanner';
import {
  MobileCollapsibleSection,
  MobileZonePanel,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';
import { getLocalTodayIso } from './dateUtils';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  SURFACE_LEDGER,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import type {
  LockedOverlayRenderProps,
  PhaseChecklistItem,
  RegelnBlockId,
  RegelnBlockMeta,
} from './RegelnAuditTab';

export interface AuditProtocolItem2 {
  id: string;
  cadence: string;
  label: string;
  targetTab: DashboardTabId;
  jumpLabel: string;
}

export interface AuditHistoryEntry {
  id: string;
  date: string;
  label: string;
  netWorth: number;
  monthlySavings: number;
  scorePct: number;
  doneItems: number;
  totalItems: number;
  note: string;
}

export interface DecisionLogEntry {
  id: string;
  date: string;
  title: string;
  reason: string;
  linkedTab?: DashboardTabId;
}

/** 8 praxisnahe Kontrollpunkte (bestehende 4 IDs q-savings, q-emergency, y-alloc, y-tax 1:1 erhalten!). */
export const AUDIT_PROTOCOL_ITEMS_8: readonly AuditProtocolItem2[] = [
  {
    id: 'q-savings',
    cadence: 'Quartal',
    label: 'Sparrate prüfen & bei Gehaltserhöhung anpassen',
    targetTab: 'fundament',
    jumpLabel: 'Fundament',
  },
  {
    id: 'q-emergency',
    cadence: 'Quartal',
    label: 'Notgroschen-Höhe gegen aktuelle Fixkosten checken',
    targetTab: 'fundament',
    jumpLabel: 'Fundament',
  },
  {
    id: 'q-subs',
    cadence: 'Quartal',
    label: 'Unnötige Abos, Verträge & Konto-Gebühren prüfen',
    targetTab: 'kosten',
    jumpLabel: 'Kosten-Röntgen',
  },
  {
    id: 'y-alloc',
    cadence: 'Halbjahr / Jahr',
    label: 'Gewichtung der Assetklassen prüfen & sanft nachführen',
    targetTab: 'stellschrauben',
    jumpLabel: 'Stellschrauben',
  },
  {
    id: 'y-tax',
    cadence: 'Jahr',
    label:
      'Freistellungsaufträge (≤ 1.000 / 2.000 €), Verlusttöpfe (15. Dez.) & Vorabpauschale abgleichen',
    targetTab: 'steuern',
    jumpLabel: 'Steuern & FIFO',
  },
  {
    id: 'y-retire',
    cadence: 'Jahr',
    label: 'Renteninformation & Entnahme-/Zielplan kurz abgleichen',
    targetTab: 'entnahme',
    jumpLabel: 'Entnahme & Rente',
  },
  {
    id: 'y-folder',
    cadence: 'Jahr',
    label: 'Notfall-Ordner & Vollmachten (10 Bereiche) gegenprüfen',
    targetTab: 'vermaechtnis',
    jumpLabel: 'Vermächtnis',
  },
  {
    id: 'y-backup',
    cadence: 'Quartal',
    label: 'Lokales JSON-Backup in Fundament aktualisieren',
    targetTab: 'fundament',
    jumpLabel: 'Fundament',
  },
];

const VALID_TAB_IDS: readonly DashboardTabId[] = [
  'fundament',
  'einstieg',
  'kosten',
  'lebensplan',
  'immobilie',
  'projektion',
  'stresstest',
  'stellschrauben',
  'entnahme',
  'steuern',
  'vermaechtnis',
  'regeln',
];

const TAB_SELECT_OPTIONS: readonly { id: DashboardTabId; label: string }[] = [
  { id: 'fundament', label: '01 · Fundament' },
  { id: 'depot', label: '02 · Depot' },
  { id: 'einstieg', label: '03 · Einstieg' },
  { id: 'kosten', label: '04 · Kosten-Röntgen' },
  { id: 'lebensplan', label: '05 · Lebensplan' },
  { id: 'immobilie', label: '06 · Immobilie' },
  { id: 'projektion', label: '07 · Projektion' },
  { id: 'stresstest', label: '08 · Stresstest' },
  { id: 'stellschrauben', label: '09 · Stellschrauben' },
  { id: 'entnahme', label: '10 · Entnahme & Rente' },
  { id: 'steuern', label: '11 · Steuern & FIFO' },
  { id: 'vermaechtnis', label: '12 · Vermächtnis' },
  { id: 'regeln', label: '13 · Regeln & Audit' },
];

const TAB_SHORT_NAMES: Record<DashboardTabId, string> = {
  fundament: 'Fundament',
  depot: 'Depot',
  einstieg: 'Einstieg',
  kosten: 'Kosten-Röntgen',
  lebensplan: 'Lebensplan',
  immobilie: 'Immobilie',
  projektion: 'Projektion',
  stresstest: 'Stresstest',
  stellschrauben: 'Stellschrauben',
  entnahme: 'Entnahme & Rente',
  steuern: 'Steuern & FIFO',
  vermaechtnis: 'Vermächtnis',
  regeln: 'Regeln & Audit',
};

const MODULE_JUMP_TARGETS: Record<
  string,
  {
    tab: DashboardTabId;
    label: string;
    scrollToId?: string;
    scrollDir?: 'up' | 'down';
  }
> = {
  m1: { tab: 'fundament', label: 'Fundament' },
  m2: { tab: 'fundament', label: 'Fundament' },
  m3: { tab: 'kosten', label: 'Kosten-Röntgen' },
  m4: { tab: 'fundament', label: 'Fundament' },
  m5: { tab: 'einstieg', label: 'Einstieg' },
  m6: { tab: 'steuern', label: 'Steuern & FIFO' },
  m7: { tab: 'einstieg', label: 'Einstieg' },
  m8: { tab: 'einstieg', label: 'Einstieg' },
  m9: { tab: 'stellschrauben', label: 'Stellschrauben' },
  m10: { tab: 'stellschrauben', label: 'Stellschrauben' },
  m11: {
    tab: 'regeln',
    label: 'IPS-Grundsätze (Z01)',
    scrollToId: 'ips-guardrails-zone',
  },
  m12: {
    tab: 'regeln',
    label: 'IPS-Grundsätze (Z01)',
    scrollToId: 'ips-guardrails-zone',
  },
  m13: { tab: 'stresstest', label: 'Stresstest' },
  m14: {
    tab: 'regeln',
    label: 'Sparraten-Verteiler (Z04)',
    scrollToId: 'regeln-sparraten-verteiler',
  },
  m15: { tab: 'steuern', label: 'Steuern & FIFO' },
  m16: { tab: 'entnahme', label: 'Entnahme & Rente' },
};

export const sanitizeAuditHistory = (raw: unknown): AuditHistoryEntry[] => {
  if (!Array.isArray(raw)) return [];
  const out: AuditHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || typeof obj.date !== 'string') continue;
    const netWorth =
      typeof obj.netWorth === 'number' && Number.isFinite(obj.netWorth)
        ? Math.round(obj.netWorth)
        : 0;
    const monthlySavings =
      typeof obj.monthlySavings === 'number' && Number.isFinite(obj.monthlySavings)
        ? Math.max(0, Math.round(obj.monthlySavings))
        : 0;
    const scorePct =
      typeof obj.scorePct === 'number' && Number.isFinite(obj.scorePct)
        ? Math.min(100, Math.max(0, Math.round(obj.scorePct)))
        : 0;
    const doneItems =
      typeof obj.doneItems === 'number' && Number.isFinite(obj.doneItems)
        ? Math.max(0, Math.round(obj.doneItems))
        : 0;
    const totalItems =
      typeof obj.totalItems === 'number' && Number.isFinite(obj.totalItems)
        ? Math.max(1, Math.round(obj.totalItems))
        : 8;
    out.push({
      id: obj.id,
      date: obj.date.slice(0, 10),
      label: typeof obj.label === 'string' && obj.label ? obj.label : 'Audit',
      netWorth,
      monthlySavings,
      scorePct,
      doneItems,
      totalItems,
      note: typeof obj.note === 'string' ? obj.note.slice(0, 240) : '',
    });
    if (out.length >= 12) break;
  }
  return out;
};

export const sanitizeDecisionLog = (raw: unknown): DecisionLogEntry[] => {
  if (!Array.isArray(raw)) return [];
  const out: DecisionLogEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      typeof obj.date !== 'string' ||
      typeof obj.title !== 'string' ||
      !obj.title.trim()
    ) {
      continue;
    }
    const linkedTab =
      typeof obj.linkedTab === 'string' &&
      (VALID_TAB_IDS as readonly string[]).includes(obj.linkedTab)
        ? (obj.linkedTab as DashboardTabId)
        : undefined;
    out.push({
      id: obj.id,
      date: obj.date.slice(0, 10),
      title: obj.title.trim().slice(0, 160),
      reason: typeof obj.reason === 'string' ? obj.reason.trim().slice(0, 500) : '',
      linkedTab,
    });
    if (out.length >= 50) break;
  }
  return out;
};

const fmtEuro = (val: number): string =>
  `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(val))}\u00a0€`;

const fmtIntDe = (val: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.max(0, Math.round(val))
  );

const fmtPct = (val: number, digits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(val)}\u00a0%`;

const fmtOneDec = (val: number): string =>
  new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(val);

const formatDateDE = (iso: string): string => {
  if (!iso || iso.length < 10) return iso;
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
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

const getNextQuarterDueInfo = (): {
  nextYear: number;
  nextMonth: number;
  dateDE: string;
  daysUntil: number;
} => {
  const now = new Date();
  const year = now.getFullYear();
  const quarterMonths = [0, 3, 6, 9]; // Jan, Apr, Jul, Okt
  let nextYear = year;
  let nextMonth = 0;
  const upcoming = quarterMonths.find(
    (m) => m > now.getMonth() || (m === now.getMonth() && now.getDate() === 1)
  );
  if (upcoming !== undefined) {
    nextMonth = upcoming;
  } else {
    nextYear = year + 1;
    nextMonth = 0;
  }
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dueUtc = Date.UTC(nextYear, nextMonth, 1);
  const daysUntil = Math.max(0, Math.round((dueUtc - todayUtc) / 86_400_000));
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const dateDE = `01.${pad2(nextMonth + 1)}.${nextYear}`;
  return { nextYear, nextMonth, dateDE, daysUntil };
};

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

const scrollToIdWithOffset = (id: string) => {
  scrollToZoneWithOffset(id);
};

const buildQuarterLabel = (dateObj: Date): string => {
  const q = Math.floor(dateObj.getMonth() / 3) + 1;
  return `Q${q} ${dateObj.getFullYear()}`;
};

const downloadQuarterlyAuditIcs = (bandPct: number) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const now = new Date();
  const { nextYear, nextMonth } = getNextQuarterDueInfo();

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const dtStart = `${nextYear}${pad2(nextMonth + 1)}01`;
  const dtEnd = `${nextYear}${pad2(nextMonth + 1)}02`;
  const stamp = `${now.getUTCFullYear()}${pad2(now.getUTCMonth() + 1)}${pad2(
    now.getUTCDate()
  )}T${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}${pad2(
    now.getUTCSeconds()
  )}Z`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Yagibasan Capital//Finanz-Dashboard Audit//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:yc-quarterly-audit-${nextYear}@yagibasan-capital.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    'RRULE:FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1',
    'SUMMARY:Yagibasan Capital – 10-Minuten Quartals-Audit & Backup',
    `DESCRIPTION:Ruhiger 10-Minuten-Systemcheck im Finanz-Dashboard:\\n1. Sparrate & Notgroschen pruefen\\n2. ${bandPct}/25-Drift ueber naechste Sparrate pruefen\\n3. Audit-Check-in speichern & lokales JSON-Backup sichern`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'yagibasan-quartals-audit.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export interface AuditChecklistsAndLogProps {
  isUnlocked: boolean;
  LockedOverlay: React.ComponentType<LockedOverlayRenderProps>;
  onOpenAudit: () => void;
  onOpenCodeModal: () => void;
  blocks: readonly RegelnBlockMeta[];
  modules16: readonly PhaseChecklistItem[];
  auditProtocolItems: readonly AuditProtocolItem2[];
  moduleChecked: Record<string, boolean>;
  onToggleModule: (moduleId: string) => void;
  planAlloc: Record<RegelnBlockId, number>;
  planTotalRaw: number;
  monthlySavingsEuro: number;
  netWorthEuro: number;
  overallScorePct: number;
  rebalanceBandPct: number;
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
  lastBackupDate: string | null;
  onExportBackup: () => void;
  onNavigateTab: (tab: DashboardTabId) => void;
  onNavigateToBackup: () => void;
  focusModuleChapterRequest?: {
    chapterPhasePrefix: '01' | '02' | '03' | '04';
    nonce: number;
  } | null;
}

type ModuleFilterMode = 'all' | 'open' | 'done';

export const AuditChecklistsAndLog: React.FC<AuditChecklistsAndLogProps> = ({
  isUnlocked,
  LockedOverlay,
  onOpenAudit,
  onOpenCodeModal,
  blocks,
  modules16,
  auditProtocolItems,
  moduleChecked,
  onToggleModule,
  planAlloc,
  planTotalRaw,
  monthlySavingsEuro,
  netWorthEuro,
  overallScorePct,
  rebalanceBandPct,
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
  lastBackupDate,
  onExportBackup,
  onNavigateTab,
  onNavigateToBackup,
  focusModuleChapterRequest,
}) => {
  const [moduleFilter, setModuleFilter] = useState<ModuleFilterMode>('all');
  const [checkInNote, setCheckInNote] = useState<string>('');
  const [justSavedCheckIn, setJustSavedCheckIn] = useState<boolean>(false);

  const [decisionTitle, setDecisionTitle] = useState<string>('');
  const [decisionTitleTouched, setDecisionTitleTouched] = useState<boolean>(false);
  const [decisionReason, setDecisionReason] = useState<string>('');
  const [decisionTab, setDecisionTab] = useState<string>('');
  const [notesCopied, setNotesCopied] = useState<boolean>(false);

  // --- Zone 02: 16-Modul-Checkliste Kennzahlen ---
  const modulesDoneCount = useMemo(
    () => modules16.filter((m) => Boolean(moduleChecked[m.id])).length,
    [modules16, moduleChecked]
  );
  const modulesOpenCount = Math.max(0, modules16.length - modulesDoneCount);
  const modulesProgressPct = Math.round(
    (modulesDoneCount / Math.max(1, modules16.length)) * 100
  );
  const allModulesDone = modulesDoneCount === modules16.length;

  const modulePhases = useMemo(
    () => Array.from(new Set(modules16.map((m) => m.phase))),
    [modules16]
  );

  // Mobil & Tablet (< lg): Kapitel 01 startet offen, Kapitel 02–04 geschlossen
  const [openModulePhases, setOpenModulePhases] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!focusModuleChapterRequest) return;
    const targetPhase = modulePhases.find((p) =>
      p.startsWith(focusModuleChapterRequest.chapterPhasePrefix)
    );
    if (!targetPhase) return;
    setModuleFilter('all');
    setOpenModulePhases((prev) => ({ ...prev, [targetPhase]: true }));
    const chapterElId = `regeln-module-chapter-${focusModuleChapterRequest.chapterPhasePrefix}`;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(chapterElId);
      if (el) {
        const y = Math.max(
          0,
          Math.round(el.getBoundingClientRect().top + window.scrollY - 96)
        );
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusModuleChapterRequest, modulePhases]);
  const isPhaseOpenMobile = (phaseName: string, phaseIdx: number): boolean => {
    if (moduleFilter === 'done') return true;
    if (Object.prototype.hasOwnProperty.call(openModulePhases, phaseName)) {
      return Boolean(openModulePhases[phaseName]);
    }
    return phaseIdx === 0;
  };
  const togglePhaseMobile = (phaseName: string, phaseIdx: number) => {
    setOpenModulePhases((prev) => ({
      ...prev,
      [phaseName]: !isPhaseOpenMobile(phaseName, phaseIdx),
    }));
  };

  // --- Zone 03: Sparraten-Verteiler mit dynamischem Band, ehrlichem Leer-Zustand & 25-%-Trigger ---
  const rebalancingData = useMemo(() => {
    const raw = actualHoldings ?? {};
    const denom = Math.max(1, planTotalRaw);
    const totalActual = blocks.reduce(
      (s, b) => s + Math.max(0, Number(raw[b.id] ?? 0) || 0),
      0
    );
    const hasCustomIst = totalActual > 0;
    const monthlyTarget = Math.max(0, Math.round(monthlySavingsEuro));
    const postTotal = totalActual + monthlyTarget;
    const absBand = Math.max(1, rebalanceBandPct || 5);
    const scaleMax = Math.max(10, Math.ceil((absBand * 1.5) / 5) * 5);

    const baseRows = blocks.map((block) => {
      const istEuro = Math.max(0, Number(raw[block.id] ?? 0) || 0);
      const targetPct = ((planAlloc[block.id] ?? 0) / denom) * 100;
      const actualPct = hasCustomIst ? (istEuro / totalActual) * 100 : targetPct;
      const diffPct = actualPct - targetPct;
      const absDiff = Math.abs(diffPct);
      const triggerPct =
        targetPct > 0 ? Math.min(absBand, targetPct * 0.25) : absBand;
      const isAbsBreach = absDiff >= absBand - 1e-9;
      const isRelBreach =
        targetPct > 0 ? absDiff / targetPct >= 0.25 - 1e-9 : absDiff > 0.05;
      const needsAction = hasCustomIst && (isAbsBreach || isRelBreach);

      const isZeroTargetHeld = targetPct === 0 && istEuro > 0;
      const criticalPct = targetPct > 0 ? triggerPct * 2 : 0;
      const driftStatus: 'basis' | 'ok' | 'warning' | 'critical' = !hasCustomIst
        ? 'basis'
        : isZeroTargetHeld || (targetPct > 0 && absDiff >= criticalPct - 1e-9)
          ? 'critical'
          : isAbsBreach || isRelBreach
            ? 'warning'
            : 'ok';

      const idealPostEuro = postTotal * (targetPct / 100);
      const deficitEuro = Math.max(0, idealPostEuro - istEuro);

      return {
        block,
        istEuro,
        targetPct,
        actualPct,
        diffPct,
        absDiff,
        triggerPct,
        criticalPct,
        isZeroTargetHeld,
        driftStatus,
        needsAction,
        deficitEuro,
      };
    });

    const totalDeficit = baseRows.reduce((s, r) => s + r.deficitEuro, 0);
    const weights = baseRows.map((r) =>
      !hasCustomIst || totalDeficit <= 0 ? r.targetPct : r.deficitEuro
    );
    const roundedEuros = roundToExactTotal(weights, monthlyTarget);

    const rows = baseRows.map((r, idx) => ({
      ...r,
      recommendedEuro: roundedEuros[idx],
    }));

    const sumRecommendedEuro = rows.reduce((s, r) => s + r.recommendedEuro, 0);
    const breachCount = rows.filter((r) => r.needsAction).length;
    const warningCount = rows.filter((r) => r.driftStatus === 'warning').length;
    const criticalCount = rows.filter((r) => r.driftStatus === 'critical').length;
    const criticalRows = rows
      .filter((r) => r.driftStatus === 'critical')
      .sort((a, b) => b.absDiff - a.absDiff);

    return {
      rows,
      totalActual,
      hasCustomIst,
      monthlyTarget,
      sumRecommendedEuro,
      breachCount,
      warningCount,
      criticalCount,
      criticalRows,
      absBand,
      scaleMax,
    };
  }, [
    actualHoldings,
    blocks,
    monthlySavingsEuro,
    planAlloc,
    planTotalRaw,
    rebalanceBandPct,
  ]);

  // --- Zone 04: Audit-Protokoll & Check-in-Historie ---
  const auditDoneCount = useMemo(
    () => auditProtocolItems.filter((i) => Boolean(auditChecklist[i.id])).length,
    [auditProtocolItems, auditChecklist]
  );

  const nextQuarterInfo = useMemo(() => getNextQuarterDueInfo(), []);

  const handleSaveAuditCheckIn = () => {
    const now = new Date();
    const todayIso = getLocalTodayIso();
    const entry: AuditHistoryEntry = {
      id: `chk-${Date.now()}`,
      date: todayIso,
      label: buildQuarterLabel(now),
      netWorth: Math.round(netWorthEuro),
      monthlySavings: Math.round(monthlySavingsEuro),
      scorePct: Math.round(overallScorePct),
      doneItems: auditDoneCount,
      totalItems: auditProtocolItems.length,
      note: checkInNote.trim(),
    };
    const nextHistory = [entry, ...auditHistory].slice(0, 12);
    onChangeAuditHistory(nextHistory);
    setCheckInNote('');
    setJustSavedCheckIn(true);
  };

  const handleDeleteHistoryEntry = (id: string) => {
    onChangeAuditHistory(auditHistory.filter((e) => e.id !== id));
  };

  // --- Zone 05: Entscheidungs-Tagebuch & Notizen ---
  const canAddDecision = decisionTitle.trim().length > 0;

  const handleAddDecision = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = decisionTitle.trim();
    if (!cleanTitle) {
      setDecisionTitleTouched(true);
      return;
    }
    const todayIso = getLocalTodayIso();
    const validTab = (VALID_TAB_IDS as readonly string[]).includes(decisionTab)
      ? (decisionTab as DashboardTabId)
      : undefined;
    const entry: DecisionLogEntry = {
      id: `dec-${Date.now()}`,
      date: todayIso,
      title: cleanTitle,
      reason: decisionReason.trim(),
      linkedTab: validTab,
    };
    onChangeDecisionLog([entry, ...decisionLog]);
    setDecisionTitle('');
    setDecisionTitleTouched(false);
    setDecisionReason('');
    setDecisionTab('');
  };

  const handleDeleteDecision = (id: string) => {
    onChangeDecisionLog(decisionLog.filter((d) => d.id !== id));
  };

  const handleInsertCallTemplate = () => {
    const todayDE = formatDateDE(getLocalTodayIso());
    const template = [
      `--- Mentoring-Call / Check-in (${todayDE}) ---`,
      '• Aktueller Fokus & wichtigste Veränderung:',
      '• Offene Fragen zu Struktur, Allokation oder Steuern:',
      '• Konkreter nächster Schritt bis zum nächsten Quartal:',
    ].join('\n');
    const next = auditNotes.trim()
      ? `${auditNotes.trimEnd()}\n\n${template}\n`
      : `${template}\n`;
    onChangeAuditNotes(next);
  };

  const handleCopyNotes = async () => {
    if (!auditNotes.trim()) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(auditNotes);
      } else {
        const ta = document.createElement('textarea');
        ta.value = auditNotes;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setNotesCopied(true);
      window.setTimeout(() => setNotesCopied(false), 2000);
    } catch {
      // Fallback still
    }
  };

  const backupDays = calcDaysSinceIso(lastBackupDate);
  const backupTone =
    lastBackupDate && backupDays !== null
      ? backupDays <= 90
        ? STATUS_POSITIVE
        : STATUS_CAUTION
      : STATUS_HINT;

  return (
    <div className="space-y-6">
      <MobileZonePanel zoneId="regeln-modules-card" className="space-y-3">
      {/* ======================== ZONE 03 · 16-MODUL-CHECKLISTE 2.0 ======================== */}
      <div className="space-y-3">
        <ZoneHeader num="03" title="16-Modul-Checkliste" className="pt-1" />

        <div
          id="regeln-modules-card"
          className={`wb-card scroll-mt-24 ${SURFACE_DATA} p-5 sm:p-6 space-y-4`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
                16-Modul-Checkliste
              </h3>
              <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/70">
                {isUnlocked
                  ? 'Hake umgesetzte Schritte ab und springe bei Bedarf direkt in den passenden Fach-Tab.'
                  : '4 Mentoring-Phasen mit je 4 praktischen Modulen.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`wb-print-accent rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${
                  isUnlocked && allModulesDone
                    ? STATUS_POSITIVE.pill
                    : isUnlocked && modulesDoneCount > 0
                      ? 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                      : 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/65'
                }`}
              >
                {isUnlocked
                  ? `${modulesDoneCount} / ${modules16.length} (${modulesProgressPct}\u00a0%)`
                  : '4 Phasen · 16 Module'}
              </span>

              {isUnlocked && (
                <div
                  role="group"
                  aria-label="Module filtern"
                  className="wb-no-print grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
                >
                  {(
                    [
                      { id: 'all' as const, label: `Alle (${modules16.length})` },
                      { id: 'open' as const, label: `Offen (${modulesOpenCount})` },
                      { id: 'done' as const, label: `Erledigt (${modulesDoneCount})` },
                    ] as const
                  ).map((tab) => {
                    const active = moduleFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setModuleFilter(tab.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl border px-2 sm:px-3 py-2 text-[11.5px] sm:text-xs font-semibold tabular-nums transition cursor-pointer whitespace-nowrap text-center ${
                          active
                            ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                            : 'border-white/[0.11] bg-[#0e0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {isUnlocked && (
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.09]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  allModulesDone
                    ? 'bg-[#7ab093]'
                    : 'bg-gradient-to-r from-[#c07a63] to-[#e0937a]'
                }`}
                style={{ width: `${modulesProgressPct}%` }}
              />
            </div>
          )}

          <LockedOverlay
            isUnlocked={isUnlocked}
            title="Dein roter Faden in 16 klaren Schritten"
            description="So setzt du jede Entscheidung in der richtigen Reihenfolge um, statt dich in Details zu verlieren. Im Mentoring enthalten, mit Fortschrittsanzeige über alle vier Phasen."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={onOpenCodeModal}
          >
            {moduleFilter === 'done' && modulesDoneCount === 0 ? (
              <div className="rounded-xl border border-white/[0.09] bg-[#100f0f] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#efe7dd]/70">
                <span>
                  Noch kein Modul als erledigt markiert – hake deinen ersten Schritt in
                  „Alle ({modules16.length})“ ab.
                </span>
                <button
                  type="button"
                  onClick={() => setModuleFilter('all')}
                  className="min-h-[44px] rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                >
                  Alle ({modules16.length}) anzeigen
                </button>
              </div>
            ) : moduleFilter === 'open' && modulesOpenCount === 0 ? (
              <div
                className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${STATUS_POSITIVE.box}`}
              >
                <span className="font-semibold">
                  Alle 16 Mentoring-Module sind vollständig umgesetzt ✓
                </span>
                <button
                  type="button"
                  onClick={() => setModuleFilter('all')}
                  className="min-h-[44px] rounded-xl border border-[#7ab093]/40 bg-[#7ab093]/15 px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:bg-[#7ab093]/25 transition cursor-pointer"
                >
                  Alle ({modules16.length}) anzeigen
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 pt-1">
                {modulePhases.map((phaseName, phaseIdx) => {
                  const allPhaseItems = modules16.filter((m) => m.phase === phaseName);
                  const doneInPhase = allPhaseItems.filter((m) =>
                    Boolean(moduleChecked[m.id])
                  ).length;
                  const visibleItems = allPhaseItems.filter((m) => {
                    const isDone = Boolean(moduleChecked[m.id]);
                    if (moduleFilter === 'open') return !isDone;
                    if (moduleFilter === 'done') return isDone;
                    return true;
                  });

                  if (visibleItems.length === 0) return null;
                  const phaseOpen = isPhaseOpenMobile(phaseName, phaseIdx);
                  const chapterPrefix = phaseName.match(/^(\d{2})/)?.[1] ?? String(phaseIdx + 1).padStart(2, '0');

                  return (
                    <div
                      key={phaseName}
                      id={`regeln-module-chapter-${chapterPrefix}`}
                      className="scroll-mt-24 wb-print-bg-soft overflow-hidden rounded-xl border border-white/[0.09] bg-[#111111] lg:p-4 lg:space-y-2.5"
                    >
                      {/* Mobil (< lg): Accordion-Header */}
                      <button
                        type="button"
                        aria-expanded={phaseOpen}
                        onClick={() => togglePhaseMobile(phaseName, phaseIdx)}
                        className={`lg:hidden flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition cursor-pointer bg-transparent border-0 ${
                          phaseOpen ? 'border-b border-white/[0.09]' : ''
                        }`}
                      >
                        <h4 className="wb-print-ink text-[13px] font-semibold text-[#efe7dd] leading-snug">
                          {phaseName}
                        </h4>
                        <span className="flex shrink-0 items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                              doneInPhase === allPhaseItems.length
                                ? STATUS_POSITIVE.pill
                                : doneInPhase > 0
                                  ? 'border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]'
                                  : 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/50'
                            }`}
                          >
                            {isUnlocked
                              ? `${doneInPhase}/${allPhaseItems.length}`
                              : `${allPhaseItems.length}`}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                              phaseOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </span>
                      </button>

                      {/* Desktop (lg+): unveränderter Kapitel-Kopf */}
                      <div className="hidden lg:flex items-center justify-between gap-2 border-b border-white/[0.09] pb-2">
                        <h4 className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">
                          {phaseName}
                        </h4>
                        <span
                          className={`wb-print-accent text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                            doneInPhase === allPhaseItems.length
                              ? STATUS_POSITIVE.text
                              : doneInPhase > 0
                                ? 'text-[#e0937a]'
                                : 'text-[#efe7dd]/50'
                          }`}
                        >
                          {isUnlocked
                            ? `${doneInPhase}/${allPhaseItems.length}`
                            : `${allPhaseItems.length} Module`}
                        </span>
                      </div>

                      {/* Mobil (< lg): kompakte divide-y-Zeilen */}
                      <div className={`${phaseOpen ? 'block' : 'hidden'} lg:hidden divide-y divide-white/[0.07]`}>
                        {visibleItems.map((mod) => {
                          const checked = Boolean(moduleChecked[mod.id]);
                          const jumpMeta = MODULE_JUMP_TARGETS[mod.id] ?? {
                            tab: 'fundament' as DashboardTabId,
                            label: 'Fundament',
                          };
                          const modIndex = modules16.findIndex((item) => item.id === mod.id);
                          const modNum = String(modIndex >= 0 ? modIndex + 1 : 0).padStart(2, '0');
                          const shortJumpLabel =
                            jumpMeta.label === 'Sparraten-Verteiler (Z04)'
                              ? 'Sparraten (Z04)'
                              : jumpMeta.label === 'IPS-Grundsätze (Z01)'
                                ? 'IPS (Z01)'
                                : jumpMeta.label === 'Kosten-Röntgen'
                                  ? 'Kosten'
                                  : jumpMeta.label === 'Steuern & FIFO'
                                    ? 'Steuern'
                                    : jumpMeta.label === 'Entnahme & Rente'
                                      ? 'Entnahme'
                                      : jumpMeta.label;

                          return (
                            <div
                              key={mod.id}
                              className={`px-3.5 py-2.5 space-y-1 transition ${
                                checked ? 'bg-[#e0937a]/[0.06]' : ''
                              }`}
                            >
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={checked}
                                onClick={() => onToggleModule(mod.id)}
                                className="flex min-h-[40px] w-full items-start gap-2.5 text-left cursor-pointer bg-transparent border-0 p-0"
                              >
                                <span
                                  className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition ${
                                    checked
                                      ? 'border-[#e0937a] bg-[#e0937a] text-[#0a0a0a]'
                                      : 'border-[#e0937a]/40 bg-[#141414]'
                                  }`}
                                >
                                  {checked && <Check className="h-3 w-3 stroke-[3]" />}
                                </span>
                                <span
                                  className="w-[20px] shrink-0 pt-0.5 text-[11px] font-semibold tabular-nums text-[#efe7dd]/40"
                                  aria-hidden="true"
                                >
                                  {modNum}
                                </span>
                                <span
                                  className={`min-w-0 flex-1 text-[13.5px] font-medium leading-snug ${
                                    checked
                                      ? 'text-[#efe7dd]/45 line-through'
                                      : 'wb-print-ink text-[#efe7dd]'
                                  }`}
                                >
                                  {mod.title}
                                </span>
                              </button>

                              <div className="flex items-end justify-between gap-2 pl-7">
                                <span className="wb-print-muted min-w-0 flex-1 text-[11.5px] leading-snug text-[#efe7dd]/65">
                                  {mod.desc}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (jumpMeta.scrollToId) {
                                      scrollToIdWithOffset(jumpMeta.scrollToId);
                                    } else {
                                      onNavigateTab(jumpMeta.tab);
                                    }
                                  }}
                                  className="wb-no-print inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/[0.09] bg-[#151312] px-2 py-1 text-[10.5px] font-semibold text-[#e0937a] hover:border-[#e0937a]/45 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
                                >
                                  <span>{shortJumpLabel}</span>
                                  {jumpMeta.scrollDir === 'up' ? (
                                    <ArrowUp className="h-3 w-3 shrink-0" />
                                  ) : jumpMeta.scrollDir === 'down' ? (
                                    <ArrowDown className="h-3 w-3 shrink-0" />
                                  ) : (
                                    <ArrowRight className="h-3 w-3 shrink-0" />
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop (lg+): unveränderte Karten-Optik */}
                      <div className="hidden lg:block space-y-2">
                        {visibleItems.map((mod) => {
                          const checked = Boolean(moduleChecked[mod.id]);
                          const jumpMeta = MODULE_JUMP_TARGETS[mod.id] ?? {
                            tab: 'fundament' as DashboardTabId,
                            label: 'Fundament',
                          };
                          const modIndex = modules16.findIndex((item) => item.id === mod.id);
                          const modNum = String(modIndex >= 0 ? modIndex + 1 : 0).padStart(2, '0');

                          return (
                            <div
                              key={mod.id}
                              className={`rounded-xl border p-2.5 transition ${
                                checked
                                  ? 'border-[#e0937a]/40 bg-[#e0937a]/[0.07]'
                                  : 'border-white/[0.09] bg-[#0a0a0a]/65 hover:border-[#e0937a]/35'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={checked}
                                  onClick={() => onToggleModule(mod.id)}
                                  className="flex min-h-[44px] flex-1 items-start gap-2.5 text-left cursor-pointer"
                                >
                                  <span
                                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                      checked
                                        ? 'border-[#e0937a] bg-[#e0937a] text-[#0a0a0a]'
                                        : 'border-[#e0937a]/40 bg-[#141414]'
                                    }`}
                                  >
                                    {checked && <Check className="h-3 w-3 stroke-[3]" />}
                                  </span>
                                  <span
                                    className="w-[20px] shrink-0 pt-0.5 text-[11px] font-semibold tabular-nums text-[#efe7dd]/40"
                                    aria-hidden="true"
                                  >
                                    {modNum}
                                  </span>
                                  <span className="min-w-0">
                                    <span
                                      className={`block text-xs font-semibold ${
                                        checked
                                          ? 'text-[#efe7dd]/45 line-through'
                                          : 'wb-print-ink text-[#efe7dd]'
                                      }`}
                                    >
                                      {mod.title}
                                    </span>
                                    <span className="wb-print-muted mt-0.5 block text-[11px] leading-snug text-[#efe7dd]/65">
                                      {mod.desc}
                                    </span>
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (jumpMeta.scrollToId) {
                                      scrollToIdWithOffset(jumpMeta.scrollToId);
                                    } else {
                                      onNavigateTab(jumpMeta.tab);
                                    }
                                  }}
                                  className="wb-no-print self-end sm:self-center inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-white/[0.10] bg-[#151312] px-2.5 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:border-[#e0937a]/45 hover:bg-[#e0937a]/15 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                                >
                                  {jumpMeta.scrollDir === 'up' ? (
                                    <ArrowUp className="h-3 w-3 shrink-0" />
                                  ) : jumpMeta.scrollDir === 'down' ? (
                                    <ArrowDown className="h-3 w-3 shrink-0" />
                                  ) : (
                                    <ArrowRight className="h-3 w-3 shrink-0" />
                                  )}
                                  <span>{jumpMeta.label}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </LockedOverlay>
        </div>
      </div>
      </MobileZonePanel>

      {/* ======================== ZONEN 03–05 (GESPERRT IM VORSCHAU-MODUS) ======================== */}
      <LockedOverlay
        isUnlocked={isUnlocked}
        title="Ruhig nachjustieren & Entscheidungen festhalten"
        description="Ohne schriftliches Protokoll vergisst man schnell, warum man etwas gekauft oder gehalten hat. Hier verteilst du deine Sparrate steuerschonend, gehst acht feste Prüfpunkte durch und führst dein eigenes Tagebuch."
        onOpenAudit={onOpenAudit}
        onOpenCodeModal={onOpenCodeModal}
        className="space-y-6"
      >
        <MobileZonePanel zoneId="regeln-sparraten-verteiler" className="space-y-3">
        {/* ======================== ZONE 04 · MONATLICHER SPARRATEN-VERTEILER ======================== */}
        <MobileCollapsibleSection
          eyebrow="04 · Rebalancing"
          title="Monatlicher Sparraten-Verteiler"
          summary={`ab ±${rebalancingData.absBand}\u00a0% · ${fmtEuro(monthlySavingsEuro)}/Mt.`}
          defaultOpenMobile
        >
        <div className="space-y-3">
          <ZoneHeader num="04" title="Monatlicher Sparraten-Verteiler" className="hidden lg:flex pt-1" />

          <div
            id="regeln-sparraten-verteiler"
            className={`wb-card scroll-mt-24 ${SURFACE_CONTROL} p-4 sm:p-6 space-y-3.5 sm:space-y-4`}
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="space-y-1">
                <p className="hidden lg:block wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                  Steuerschonend über Zuflüsse nachführen
                </p>
                <h3 className="hidden lg:block wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
                  Wohin mit der nächsten Sparrate?
                </h3>
                <p className="wb-print-muted text-xs text-[#efe7dd]/70 leading-relaxed tabular-nums">
                  Lenke deine laufende Monats-Sparrate ({fmtEuro(monthlySavingsEuro)}) auf deine Zielquoten zurück – ohne Verkaufssteuern.
                </p>
                <p className="hidden lg:block text-[11px] text-[#efe7dd]/55 leading-snug">
                  Soll-Quoten entsprechen aktuell deinem Fundament-Stand; passe hier aktuelle
                  Kurswerte an, um Drift zu prüfen.
                </p>
              </div>

              <div className="wb-no-print flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onChangeActualHoldings({ ...fundamentHoldingsByBlock })
                  }
                  className="inline-flex min-h-[42px] lg:min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3 lg:px-3.5 py-2 text-[11.5px] lg:text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span>Aktuelle Ist-Werte aus Fundament laden</span>
                </button>

                {rebalancingData.hasCustomIst && (
                  <button
                    type="button"
                    onClick={() => onChangeActualHoldings({})}
                    className="inline-flex min-h-[42px] lg:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0b0b0b] px-3 lg:px-3.5 py-2 text-[11.5px] lg:text-xs font-medium text-[#efe7dd]/70 hover:text-[#efe7dd] hover:border-[#e0937a]/35 transition cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>Leeren</span>
                  </button>
                )}
              </div>
            </div>

            {/* Mobil (< md): exakt 2 saubere Zeilen pro Asset in 1 divide-y-Block (0 Umbrüche auf 360px) */}
            <div className="md:hidden divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/[0.08] bg-[#121110] text-xs tabular-nums">
              {rebalancingData.rows.map((row) => {
                const rawVal = actualHoldings?.[row.block.id];
                const formattedVal =
                  rawVal !== undefined && rawVal > 0 ? fmtIntDe(rawVal) : '';
                const diffFormatted = !rebalancingData.hasCustomIst
                  ? '–'
                  : row.diffPct < -0.04
                    ? `\u2212${row.absDiff.toFixed(1).replace('.', ',')}\u00a0%`
                    : row.diffPct > 0.04
                      ? `+${row.absDiff.toFixed(1).replace('.', ',')}\u00a0%`
                      : `0,0\u00a0%`;

                return (
                  <div key={row.block.id} className="px-3.5 py-2.5 space-y-2">
                    {/* Zeile 1: Farbpunkt + Kurzname + Soll-% | Betrag fett */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.block.color }}
                        />
                        <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                          {row.block.shortName}
                        </span>
                        <span className="text-[10.5px] font-medium text-[#efe7dd]/50 whitespace-nowrap">
                          Soll {fmtPct(row.targetPct, 0)}
                        </span>
                      </span>
                      <span className="text-[13px] font-bold text-[#e0937a] whitespace-nowrap">
                        {fmtEuro(row.recommendedEuro)}
                      </span>
                    </div>

                    {/* Zeile 2: Ist-Wert-Feld (132px) | 1-Zeilen-Status */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative w-[132px] shrink-0">
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label={`Aktueller Ist-Wert für ${row.block.name}`}
                          placeholder="Ist-Wert"
                          value={formattedVal}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/[^\d]/g, '');
                            const nextNum =
                              digits === ''
                                ? 0
                                : Math.min(100_000_000, Number(digits) || 0);
                            onChangeActualHoldings({
                              ...(actualHoldings ?? {}),
                              [row.block.id]: nextNum,
                            });
                          }}
                          className="wb-unit-input min-h-[40px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] pl-3 pr-7 text-xs font-medium text-[#efe7dd] placeholder:text-[#efe7dd]/[0.35] tabular-nums outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a]"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-[#efe7dd]/50"
                        >
                          €
                        </span>
                      </div>

                      {row.driftStatus === 'basis' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.10] bg-[#161514] px-2.5 py-1 text-[10.5px] text-[#efe7dd]/65 whitespace-nowrap shrink-0">
                          Ist: – · Basis
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                          <span
                            className={`text-[10.5px] font-semibold whitespace-nowrap ${
                              row.driftStatus === 'critical'
                                ? STATUS_CAUTION.text
                                : row.driftStatus === 'warning'
                                  ? STATUS_HINT.text
                                  : STATUS_POSITIVE.text
                            }`}
                          >
                            {fmtPct(row.actualPct, 1)} ({diffFormatted})
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                              row.driftStatus === 'critical'
                                ? STATUS_CAUTION.pill
                                : row.driftStatus === 'warning'
                                  ? STATUS_HINT.pill
                                  : STATUS_POSITIVE.pill
                            }`}
                          >
                            {row.driftStatus === 'critical'
                              ? row.isZeroTargetHeld || row.diffPct > 0
                                ? 'Zu hoch'
                                : 'Zu niedrig'
                              : row.driftStatus === 'warning'
                                ? 'Handeln'
                                : 'Passt ✓'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="px-3.5 py-2.5 bg-[#161413] flex items-center justify-between gap-2 text-xs font-semibold text-[#efe7dd]">
                <span className="whitespace-nowrap">
                  Summe{' '}
                  {rebalancingData.hasCustomIst
                    ? fmtEuro(rebalancingData.totalActual)
                    : `(100\u00a0%)`}
                </span>
                <span className="text-[#e0937a] whitespace-nowrap">
                  {fmtEuro(monthlySavingsEuro)}/Mt.
                </span>
              </div>
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/[0.09] text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                    <th className="py-2.5 pr-3 font-semibold">Assetklasse</th>
                    <th className="py-2.5 px-2 font-semibold">Ist-Wert (€)</th>
                    <th className="py-2.5 px-2 text-right font-semibold">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Soll / Ist</span>
                        <InfoTooltip
                          title="Soll- vs. Ist-Gewichtung"
                          text="Vergleicht deine Zielquote aus deinem Anlageplan mit dem tatsächlichen Anteil am aktuell geladenen oder eingetragenen Gesamtbestand."
                        />
                      </span>
                    </th>
                    <th className="py-2.5 px-2 text-right font-semibold">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Abweichung</span>
                        <InfoTooltip
                          title={`Abweichung & Schwelle ±${rebalancingData.absBand}\u00a0%`}
                          text={`Differenz zwischen Ist- und Soll-Quote in Prozentpunkten. Der schattierte Bereich im Balken markiert pro Zeile das wirksame Toleranzfenster nach der ${rebalancingData.absBand}/25-Regel (also höchstens ±${rebalancingData.absBand} %-Pkt. bzw. ein Viertel der Zielquote bei kleinen Klassen).`}
                        />
                      </span>
                    </th>
                    <th className="py-2.5 px-2 text-center font-semibold">
                      <span className="inline-flex items-center justify-center gap-1">
                        <span>{rebalancingData.absBand}/25-Status</span>
                        <InfoTooltip
                          title={`Swedroe-${rebalancingData.absBand}/25-Regel (3-stufig)`}
                          text={`Grün (Passt ✓) innerhalb des wirksamen Triggers · Bronze (Handeln sinnvoll) ab Trigger (höchstens ±${rebalancingData.absBand} %-Pkt. bzw. 25 % der Zielquote) · Rot (Deutlich zu hoch / zu niedrig) ab dem Doppelten des Triggers oder bei Bestand trotz 0-%-Ziel.`}
                        />
                      </span>
                    </th>
                    <th className="py-2.5 pl-2 text-right font-semibold text-[#e0937a]">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>Nächste Rate</span>
                        <InfoTooltip
                          title="Empfohlene nächste Monatsrate"
                          text="Lenkt deine monatliche Sparrate gezielt in untergewichtete Bausteine, sodass dein Depot ohne Verkäufe und ohne Steuerabzug in die Zielquote zurückkehrt."
                        />
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.06]">
                  {rebalancingData.rows.map((row) => {
                    const rawVal = actualHoldings?.[row.block.id];
                    const formattedVal =
                      rawVal !== undefined && rawVal > 0 ? fmtIntDe(rawVal) : '';
                    const diffFormatted = !rebalancingData.hasCustomIst
                      ? '–'
                      : row.diffPct < -0.04
                        ? `\u2212${row.absDiff.toFixed(1).replace('.', ',')}\u00a0%`
                        : row.diffPct > 0.04
                          ? `+${row.absDiff.toFixed(1).replace('.', ',')}\u00a0%`
                          : `0,0\u00a0%`;

                    // Dynamischer Drift-Balken auf Skala −scaleMax .. +scaleMax %-Pkt. (wirksames Band je Zeile)
                    const { scaleMax } = rebalancingData;
                    const effBandHalfPct = (row.triggerPct / scaleMax) * 50;
                    const clampedDrift = Math.max(
                      -scaleMax,
                      Math.min(scaleMax, row.diffPct)
                    );
                    const barWidthPct = (Math.abs(clampedDrift) / scaleMax) * 50;
                    const barLeftPct =
                      clampedDrift >= 0 ? 50 : 50 - barWidthPct;

                    return (
                      <tr key={row.block.id}>
                        <td className="py-2.5 pr-3">
                          <span className="flex items-center gap-2 text-[#efe7dd] wb-print-ink whitespace-nowrap font-medium">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: row.block.color }}
                            />
                            <span>{row.block.name}</span>
                          </span>
                        </td>

                        <td className="py-2 px-2">
                          <div className="relative w-28 sm:w-32">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Aktueller Ist-Wert für ${row.block.name}`}
                              placeholder="0"
                              value={formattedVal}
                              onChange={(e) => {
                                const digits = e.target.value.replace(/[^\d]/g, '');
                                const nextNum =
                                  digits === ''
                                    ? 0
                                    : Math.min(100_000_000, Number(digits) || 0);
                                onChangeActualHoldings({
                                  ...(actualHoldings ?? {}),
                                  [row.block.id]: nextNum,
                                });
                              }}
                              className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] pl-3 pr-7 text-xs font-medium text-[#efe7dd] placeholder:text-[#efe7dd]/[0.28] tabular-nums outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a]"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-[#efe7dd]/50"
                            >
                              €
                            </span>
                          </div>
                        </td>

                        <td className="py-2.5 px-2 text-right text-[#efe7dd]/75 whitespace-nowrap">
                          {fmtPct(row.targetPct, 0)} /{' '}
                          {rebalancingData.hasCustomIst ? (
                            <strong className="text-[#efe7dd]">
                              {fmtPct(row.actualPct, 1)}
                            </strong>
                          ) : (
                            <span className="text-[#efe7dd]/45">–</span>
                          )}
                        </td>

                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span
                              className={`font-semibold ${
                                row.driftStatus === 'critical'
                                  ? STATUS_CAUTION.text
                                  : row.driftStatus === 'warning'
                                    ? STATUS_HINT.text
                                    : !rebalancingData.hasCustomIst || row.absDiff < 0.5
                                      ? 'text-[#efe7dd]/55'
                                      : 'text-[#efe7dd]/85'
                              }`}
                            >
                              {diffFormatted}
                            </span>
                            <div
                              aria-hidden="true"
                              title={`Abweichung ${diffFormatted} – schattierte Zone zeigt das für diese Assetklasse wirksame Band nach der ${rebalancingData.absBand}/25-Regel (±${fmtOneDec(row.triggerPct)}\u00a0%-Pkt. auf ±${scaleMax}-%-Skala).`}
                              className="relative h-2 w-24 overflow-hidden rounded-full border border-white/[0.08] bg-[#0b0b0b]"
                            >
                              {/* Dynamische wirksame Toleranzzone je Zeile (effBandHalfPct) */}
                              <span
                                className="absolute inset-y-0 bg-white/[0.09] transition-all duration-200"
                                style={{
                                  left: `${50 - effBandHalfPct}%`,
                                  width: `${effBandHalfPct * 2}%`,
                                }}
                              />
                              {/* Null-Linie */}
                              <span className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
                              {rebalancingData.hasCustomIst && barWidthPct > 0.4 && (
                                <span
                                  className="absolute inset-y-0 rounded-full transition-all duration-200"
                                  style={{
                                    left: `${barLeftPct}%`,
                                    width: `${barWidthPct}%`,
                                    backgroundColor:
                                      row.driftStatus === 'critical'
                                        ? '#c96a61'
                                        : row.driftStatus === 'warning'
                                          ? '#d8a47f'
                                          : '#7ab093',
                                  }}
                                />
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <div className="inline-flex flex-col items-center gap-0.5">
                            {row.driftStatus === 'basis' ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-[#161514] px-2.5 py-0.5 text-[10.5px] font-medium text-[#efe7dd]/65">
                                Soll-Basis
                              </span>
                            ) : row.driftStatus === 'critical' ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${STATUS_CAUTION.pill}`}
                              >
                                {row.isZeroTargetHeld || row.diffPct > 0
                                  ? 'Deutlich zu hoch'
                                  : 'Deutlich zu niedrig'}
                              </span>
                            ) : row.driftStatus === 'warning' ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${STATUS_HINT.pill}`}
                              >
                                Handeln sinnvoll
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${STATUS_POSITIVE.pill}`}
                              >
                                Passt ✓
                              </span>
                            )}
                            <span className="text-[9.5px] text-[#efe7dd]/45 tabular-nums">
                              {row.driftStatus === 'critical'
                                ? row.isZeroTargetHeld
                                  ? 'Ziel: 0\u00a0%'
                                  : `Rot ab ±${fmtOneDec(row.criticalPct)}\u00a0%-Pkt.`
                                : `Trigger: ±${fmtOneDec(row.triggerPct)}\u00a0%-Pkt.`}
                            </span>
                          </div>
                        </td>

                        <td className="py-2.5 pl-2 text-right font-bold text-[#e0937a] wb-print-accent whitespace-nowrap">
                          {fmtEuro(row.recommendedEuro)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                <tfoot>
                  <tr className="border-t border-white/[0.12] bg-[#121110] font-semibold text-[#efe7dd]">
                    <td className="py-3 pr-3">Summe / Rundungs-Check</td>
                    <td className="py-3 px-2 whitespace-nowrap">
                      {rebalancingData.hasCustomIst
                        ? fmtEuro(rebalancingData.totalActual)
                        : '–'}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap text-[#efe7dd]/75">
                      100{'\u00a0'}% /{' '}
                      {rebalancingData.hasCustomIst ? `100,0\u00a0%` : '–'}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-0.5">
                        <span className="text-[11px] text-[#efe7dd]/70">
                          ab ±{rebalancingData.absBand}{'\u00a0'}% Abw.
                        </span>
                        <span className="flex w-24 justify-between text-[9.5px] font-normal text-[#efe7dd]/45 tabular-nums">
                          <span>
                            {'\u2212'}
                            {rebalancingData.scaleMax}
                          </span>
                          <span>0</span>
                          <span>+{rebalancingData.scaleMax}</span>
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center whitespace-nowrap">
                      {!rebalancingData.hasCustomIst ? (
                        <span className="text-[11px] font-medium text-[#efe7dd]/60">
                          Soll-Basis
                        </span>
                      ) : rebalancingData.criticalCount > 0 &&
                        rebalancingData.warningCount > 0 ? (
                        <span className={`text-[11px] font-semibold ${STATUS_CAUTION.text}`}>
                          {rebalancingData.criticalCount}× stark · {rebalancingData.warningCount}× Hinweis
                        </span>
                      ) : rebalancingData.criticalCount > 0 ? (
                        <span className={`text-[11px] font-semibold ${STATUS_CAUTION.text}`}>
                          {rebalancingData.criticalCount}× stark außerhalb
                        </span>
                      ) : rebalancingData.warningCount > 0 ? (
                        <span className={`text-[11px] font-semibold ${STATUS_HINT.text}`}>
                          {rebalancingData.warningCount}× außerhalb
                        </span>
                      ) : (
                        <span className={`text-[11px] font-semibold ${STATUS_POSITIVE.text}`}>
                          Alles passt
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-2 text-right font-bold text-[#7ab093] whitespace-nowrap">
                      {fmtEuro(rebalancingData.sumRecommendedEuro)} ✓
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <p className="wb-print-muted text-[11px] text-[#efe7dd]/60 tabular-nums">
              {rebalancingData.hasCustomIst
                ? `Erfasster Ist-Bestand: ${fmtEuro(rebalancingData.totalActual)} · Die 5 Einzelraten ergeben gerundet exakt deine Monats-Sparrate von ${fmtEuro(rebalancingData.monthlyTarget)}.`
                : `Klicke auf „Aktuelle Ist-Werte aus Fundament laden“, um deine echten Bestände aus Tab 01 direkt gegen deine ±${rebalancingData.absBand}-%/25-%-Schwelle zu prüfen (aktuell Ziel-Aufteilung über ${fmtEuro(rebalancingData.monthlyTarget)} / Mt.).`}
            </p>

            {/* Kompakte rote Hinweis-Box bei starker Abweichung */}
            {rebalancingData.criticalCount > 0 &&
              (() => {
                const overRows = rebalancingData.criticalRows.filter(
                  (r) => r.isZeroTargetHeld || r.diffPct > 0
                );
                const underRows = rebalancingData.criticalRows.filter(
                  (r) => !r.isZeroTargetHeld && r.diffPct < 0
                );
                const fmtRowItem = (r: (typeof rebalancingData.criticalRows)[number]) => {
                  if (r.isZeroTargetHeld) {
                    return `${r.block.name} (Bestand trotz 0-%-Ziel)`;
                  }
                  const sign = r.diffPct > 0 ? '+' : '\u2212';
                  return `${r.block.name} (${sign}${fmtOneDec(r.absDiff)}\u00a0%-Pkt.)`;
                };
                const parts: string[] = [];
                if (overRows.length > 0) {
                  parts.push(
                    `${overRows.map(fmtRowItem).join(', ')} ${
                      overRows.length === 1 ? 'liegt' : 'liegen'
                    } deutlich über der Zielquote`
                  );
                }
                if (underRows.length > 0) {
                  parts.push(
                    overRows.length > 0
                      ? `${underRows.map(fmtRowItem).join(', ')} deutlich darunter`
                      : `${underRows.map(fmtRowItem).join(', ')} ${
                          underRows.length === 1 ? 'liegt' : 'liegen'
                        } deutlich unter der Zielquote`
                  );
                }
                return (
                  <CompactWarningBanner
                    tone="caution"
                    summary={`Starke Abweichung: ${parts.join(', ')}`}
                  >
                    Prüfe, ob das schrittweise Nachführen über die nächste Sparrate ausreicht oder
                    ob eine bewusste Umschichtung (Steuerwirkung in Tab 11 beachten)
                    sinnvoll ist.
                  </CompactWarningBanner>
                );
              })()}

            {/* Ruhig getrennte Tab-Navigation zu Tab 08 */}
            <div className="wb-no-print flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121110] px-3.5 py-2 lg:px-4 lg:py-3">
              <p className="text-xs text-[#efe7dd]/70">
                <span className="lg:hidden">Zielquoten ändern?</span>
                <span className="hidden lg:inline">
                  Du willst deine festen Zielquoten grundsätzlich umbauen (nicht nur die
                  nächste Sparrate lenken)?
                </span>
              </p>
              <button
                type="button"
                onClick={() => {
                  onNavigateTab('stellschrauben');
                }}
                className="group inline-flex min-h-[42px] lg:min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 lg:px-4 py-2 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
              >
                <span className="lg:hidden">Stellschrauben</span>
                <span className="hidden lg:inline">Zu Tab 09 · Stellschrauben</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>

        {/* 4 Grundregeln: Mobil (< lg) 1 ruhiger divide-y-Block */}
        <div className="lg:hidden divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#161514]">
          {[
            {
              title: 'Rebalancing-Rhythmus',
              text: `1–2× pro Jahr ruhig prüfen und Abweichungen vorrangig über neue Sparraten nach der ${rebalancingData.absBand}/25-Regel zurückführen.`,
            },
            {
              title: 'Kein Hebel / kein FOMO',
              text: 'Keine Kredite für den Markt, keine schnellen Trend-Käufe aus Angst etwas zu verpassen.',
            },
            {
              title: 'FIFO- & Steuer-Ordnung',
              text: 'Freistellungsauftrag jährlich prüfen, Verlusttöpfe vor dem 15.\u00a0Dez. und Kaufbelege sauber ablegen.',
            },
            {
              title: 'Jährlicher Kassensturz',
              text: 'Einmal im Jahr Einnahmen, Fixkosten, Sparrate, Notgroschen und Notfall-Ordner nüchtern aktualisieren.',
            },
          ].map((rule) => (
            <div key={rule.title} className="px-4 py-3 space-y-1">
              <div className="flex items-center gap-2 text-[#e0937a] wb-print-accent">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <h4 className="text-[11px] font-semibold uppercase tracking-wider">
                  {rule.title}
                </h4>
              </div>
              <p className="wb-print-muted pl-5 text-xs leading-snug text-[#efe7dd]/75">
                {rule.text}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop (lg+): unveränderte 4 Regel-Karten */}
        <div className="hidden lg:grid lg:grid-cols-4 gap-3.5">
          {[
            {
              title: 'Rebalancing-Rhythmus',
              text: `1–2× pro Jahr ruhig prüfen und Abweichungen vorrangig über neue Sparraten nach der ${rebalancingData.absBand}/25-Regel zurückführen.`,
            },
            {
              title: 'Kein Hebel / kein FOMO',
              text: 'Keine Kredite für den Markt, keine schnellen Trend-Käufe aus Angst etwas zu verpassen.',
            },
            {
              title: 'FIFO- & Steuer-Ordnung',
              text: 'Freistellungsauftrag jährlich prüfen, Verlusttöpfe vor dem 15.\u00a0Dez. und Kaufbelege sauber ablegen.',
            },
            {
              title: 'Jährlicher Kassensturz',
              text: 'Einmal im Jahr Einnahmen, Fixkosten, Sparrate, Notgroschen und Notfall-Ordner nüchtern aktualisieren.',
            },
          ].map((rule) => (
            <div key={rule.title} className={`wb-card ${SURFACE_DATA} p-4`}>
              <div className="flex items-center gap-2 text-[#e0937a] wb-print-accent">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <h4 className="text-xs font-semibold uppercase tracking-wider">
                  {rule.title}
                </h4>
              </div>
              <p className="wb-print-muted mt-2 text-xs leading-relaxed text-[#efe7dd]/75">
                {rule.text}
              </p>
            </div>
          ))}
        </div>
        </MobileCollapsibleSection>
        </MobileZonePanel>

        <MobileZonePanel zoneId="regeln-audit-card" className="space-y-6">
        {/* ======================== ZONE 05A · QUARTALS- & JAHRES-AUDIT-PROTOKOLL 2.0 ======================== */}
        <MobileCollapsibleSection
          eyebrow="05A · Routine-Checkliste"
          title="Quartals- & Jahres-Audit-Protokoll"
          summary={`${auditDoneCount}/${auditProtocolItems.length} · Stichtag: ${nextQuarterInfo.dateDE}`}
          defaultOpenMobile
        >
        <div className="space-y-4">
          <ZoneHeader num="05A" title="Quartals- & Jahres-Audit-Protokoll & Check-in-Historie" className="hidden lg:flex pt-1" />

          <div
            id="regeln-audit-card"
            className={`wb-card scroll-mt-24 ${SURFACE_DATA} p-4 sm:p-6 space-y-3.5 sm:space-y-4`}
          >
            {/* Sauberer 2-Zeilen-Kopf: oben Titel + Stichtag links | 2 Buttons in einer Reihe rechts; darunter Notiz über volle Breite */}
            <div className="space-y-3 border-b border-white/[0.08] pb-3.5 sm:pb-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="hidden lg:block wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
                      Quartals- &amp; Jahres-Audit-Protokoll
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums whitespace-nowrap ${
                        auditDoneCount === auditProtocolItems.length
                          ? STATUS_POSITIVE.pill
                          : auditDoneCount > 0
                            ? 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                            : 'border-[#e0937a]/[0.16] bg-[#14110f] text-[#efe7dd]/65'
                      }`}
                    >
                      {auditDoneCount} / {auditProtocolItems.length} erledigt
                    </span>
                    <span className="rounded-full border border-white/[0.10] bg-[#111010] px-2.5 py-0.5 text-[11px] font-medium text-[#efe7dd]/70 tabular-nums whitespace-nowrap">
                      Stichtag: {nextQuarterInfo.dateDE} ·{' '}
                      {nextQuarterInfo.daysUntil === 0
                        ? 'heute'
                        : `in ${nextQuarterInfo.daysUntil}\u00a0Tg.`}
                    </span>
                  </div>
                  <p className="wb-print-muted mt-1 text-xs text-[#efe7dd]/65">
                    8 ruhige Kontrollpunkte für deine laufende Pflege – hake deinen Durchlauf
                    ab und halte ihn als datierten Check-in fest.
                  </p>
                </div>

                <div className="wb-no-print grid grid-cols-2 gap-2 lg:flex lg:flex-nowrap lg:items-center shrink-0">
                  <button
                    type="button"
                    onClick={handleSaveAuditCheckIn}
                    aria-label="Audit-Check-in speichern"
                    title="Audit-Check-in speichern"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/45 bg-[#e0937a]/15 px-2.5 lg:px-3.5 py-2 text-[11.5px] lg:text-xs font-bold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5 shrink-0" />
                    <span className="lg:hidden">Check-in speichern</span>
                    <span className="hidden lg:inline">Audit-Check-in speichern</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadQuarterlyAuditIcs(rebalancingData.absBand)
                    }
                    aria-label="Quartals-Audit als Kalendertermin (.ics) laden"
                    title="Quartals-Audit (.ics)"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#100f0f] px-2.5 lg:px-3.5 py-2 text-[11.5px] lg:text-xs font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span className="lg:hidden">Termin (.ics)</span>
                    <span className="hidden lg:inline">Quartals-Audit (.ics)</span>
                  </button>
                </div>
              </div>

              <div className="wb-no-print">
                <input
                  type="text"
                  maxLength={140}
                  aria-label="Kurze Abschluss-Notiz für den Audit-Check-in"
                  placeholder="Kurze Check-in-Notiz (optional) …"
                  value={checkInNote}
                  onChange={(e) => setCheckInNote(e.target.value)}
                  className="min-h-[42px] lg:min-h-[44px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] px-3.5 text-xs text-[#efe7dd] outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a]"
                />
              </div>
            </div>

            {/* Optionaler 1-Klick-Reset nach gespeichertem Check-in (oder sobald Häkchen gesetzt sind) */}
            {(justSavedCheckIn || auditDoneCount > 0) && (
              <div
                className={`wb-no-print flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                  justSavedCheckIn
                    ? STATUS_POSITIVE.box
                    : 'border-white/[0.09] bg-[#111010] text-[#efe7dd]/75'
                }`}
              >
                <span>
                  {justSavedCheckIn
                    ? 'Audit-Check-in wurde in deiner lokalen Historie gespeichert ✓'
                    : `${auditDoneCount} von ${auditProtocolItems.length} Punkten in dieser Periode abgehakt.`}
                </span>
                {auditDoneCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetAuditChecklist();
                      setJustSavedCheckIn(false);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#141210] px-3 py-1.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/15 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>Häkchen für nächste Periode zurücksetzen</span>
                  </button>
                )}
              </div>
            )}

            {/* 8 Kontrollpunkte: Mobil (< lg) 1 ruhiger divide-y-Block */}
            <div className="lg:hidden divide-y divide-white/[0.07] overflow-hidden rounded-xl border border-white/[0.09] bg-[#111010]">
              {auditProtocolItems.map((item) => {
                const checked = Boolean(auditChecklist[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`px-3.5 py-2.5 space-y-1 transition ${
                      checked ? 'bg-[#e0937a]/[0.06]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => onToggleAuditItem(item.id)}
                      className="flex min-h-[40px] w-full items-start gap-2.5 text-left cursor-pointer bg-transparent border-0 p-0"
                    >
                      <span
                        className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition ${
                          checked
                            ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                            : 'border-[#e0937a]/40 bg-[#141414]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`min-w-0 flex-1 text-[13px] font-medium leading-snug ${
                          checked
                            ? 'text-[#efe7dd]/45 line-through'
                            : 'wb-print-ink text-[#efe7dd]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>

                    <div className="flex items-center justify-between gap-2 pl-7">
                      <span className="rounded-full border border-white/[0.09] bg-[#161514] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/65 whitespace-nowrap">
                        {item.cadence}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.id === 'y-backup') {
                            onNavigateToBackup();
                          } else {
                            onNavigateTab(item.targetTab);
                          }
                        }}
                        className="wb-no-print inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-white/[0.09] bg-[#151312] px-2 py-1 text-[10.5px] font-semibold text-[#e0937a] hover:border-[#e0937a]/45 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
                      >
                        <span>{item.jumpLabel}</span>
                        <ArrowRight className="h-3 w-3 shrink-0" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop (lg+): unveränderte 8 Kontrollpunkte */}
            <div className="hidden lg:grid lg:grid-cols-2 gap-2.5">
              {auditProtocolItems.map((item) => {
                const checked = Boolean(auditChecklist[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
                      checked
                        ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.08]'
                        : 'border-white/[0.09] bg-[#0b0b0b]/80 hover:border-[#e0937a]/35'
                    }`}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => onToggleAuditItem(item.id)}
                      className="flex min-h-[44px] flex-1 items-center gap-3 text-left text-xs sm:text-sm cursor-pointer"
                    >
                      <span
                        className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border transition ${
                          checked
                            ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                            : 'border-[#e0937a]/40 bg-[#141414]'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span
                        className={
                          checked
                            ? 'text-[#efe7dd]/45 line-through leading-snug'
                            : 'wb-print-ink text-[#efe7dd] leading-snug'
                        }
                      >
                        {item.label}
                      </span>
                    </button>

                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <span className="rounded-full border border-white/[0.09] bg-[#161616] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/65 whitespace-nowrap">
                        {item.cadence}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.id === 'y-backup') {
                            onNavigateToBackup();
                          } else {
                            onNavigateTab(item.targetTab);
                          }
                        }}
                        className="wb-no-print inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-white/[0.10] bg-[#151312] px-2.5 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:border-[#e0937a]/45 hover:bg-[#e0937a]/15 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                      >
                        <ArrowRight className="h-3 w-3 shrink-0" />
                        <span>{item.jumpLabel}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Check-in-Historie-Tabelle (max. 12 Einträge, löschbar) */}
            <div className={`${SURFACE_LEDGER} p-4 space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#efe7dd]">
                    Check-in-Historie
                  </h4>
                  <p className="text-[11px] text-[#efe7dd]/60">
                    Deine letzten Quartals- &amp; Jahres-Reviews (lokal gespeichert, max. 12
                    Einträge).
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-[#e0937a] tabular-nums">
                  {auditHistory.length} / 12 gespeichert
                </span>
              </div>

              {auditHistory.length === 0 ? (
                <p className="rounded-xl border border-white/[0.07] bg-[#0d0d0e] px-3.5 py-3 text-xs text-[#efe7dd]/60">
                  Noch kein Audit-Check-in gespeichert – klicke oben auf „Audit-Check-in
                  speichern“, um deinen heutigen Stand als ersten Meilenstein festzuhalten.
                </p>
              ) : (
                <>
                  {/* Mobil (< md): kompakte Historien-Karten ohne horizontales Scrollen */}
                  <div className="md:hidden divide-y divide-white/[0.07] rounded-xl border border-white/[0.08] bg-[#121110] text-xs tabular-nums">
                    {auditHistory.map((entry, idx) => {
                      const prevEntry = auditHistory[idx + 1];
                      const delta = prevEntry
                        ? entry.netWorth - prevEntry.netWorth
                        : null;
                      return (
                        <div key={entry.id} className="px-3.5 py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-[#efe7dd]">
                                {formatDateDE(entry.date)}
                              </span>
                              <span className="rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                                {entry.label}
                              </span>
                            </div>
                            <button
                              type="button"
                              aria-label={`Audit-Check-in vom ${formatDateDE(entry.date)} löschen`}
                              onClick={() => handleDeleteHistoryEntry(entry.id)}
                              className="wb-no-print inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-bold text-[#efe7dd]">
                              {fmtEuro(entry.netWorth)}
                              {delta !== null && (
                                <span
                                  className={`ml-1.5 text-[11px] font-semibold ${
                                    delta > 0
                                      ? STATUS_POSITIVE.text
                                      : delta < 0
                                        ? STATUS_CAUTION.text
                                        : 'text-[#efe7dd]/55'
                                  }`}
                                >
                                  (
                                  {delta > 0
                                    ? `+${fmtEuro(delta)}`
                                    : delta < 0
                                      ? `\u2212${fmtEuro(Math.abs(delta))}`
                                      : '±0 €'}
                                  )
                                </span>
                              )}
                            </span>
                            <span className="text-[11px] font-semibold text-[#e0937a]">
                              {fmtPct(entry.scorePct, 0)} · {entry.doneItems}/{entry.totalItems}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#efe7dd]/65">
                            Sparrate: {fmtEuro(entry.monthlySavings)}/Mt.
                            {entry.note ? ` · ${entry.note}` : ''}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full min-w-[560px] border-collapse text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-white/[0.09] text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/60">
                        <th className="py-2 pr-3 font-semibold">Datum / Periode</th>
                        <th className="py-2 px-2 text-right font-semibold">
                          Nettovermögen (Δ)
                        </th>
                        <th className="py-2 px-2 text-right font-semibold">Sparrate</th>
                        <th className="py-2 px-2 text-right font-semibold">Yagibasan-Score</th>
                        <th className="py-2 px-2 text-center font-semibold">Punkte</th>
                        <th className="py-2 px-2 font-semibold">Notiz</th>
                        <th className="wb-no-print py-2 pl-2 text-right font-semibold">
                          Löschen
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {auditHistory.map((entry, idx) => {
                        const prevEntry = auditHistory[idx + 1];
                        const delta = prevEntry
                          ? entry.netWorth - prevEntry.netWorth
                          : null;

                        return (
                          <tr key={entry.id}>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span className="font-semibold text-[#efe7dd]">
                                {formatDateDE(entry.date)}
                              </span>
                              <span className="ml-1.5 rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a]">
                                {entry.label}
                              </span>
                            </td>

                            <td className="py-2.5 px-2 text-right whitespace-nowrap">
                              <span className="font-semibold text-[#efe7dd]">
                                {fmtEuro(entry.netWorth)}
                              </span>
                              {delta !== null && (
                                <span
                                  className={`ml-1.5 text-[11px] font-semibold ${
                                    delta > 0
                                      ? STATUS_POSITIVE.text
                                      : delta < 0
                                        ? STATUS_CAUTION.text
                                        : 'text-[#efe7dd]/55'
                                  }`}
                                >
                                  (
                                  {delta > 0
                                    ? `+${fmtEuro(delta)}`
                                    : delta < 0
                                      ? `\u2212${fmtEuro(Math.abs(delta))}`
                                      : '±0 €'}
                                  )
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-2 text-right text-[#efe7dd]/80 whitespace-nowrap">
                              {fmtEuro(entry.monthlySavings)}/Mt.
                            </td>

                            <td className="py-2.5 px-2 text-right font-semibold text-[#e0937a] whitespace-nowrap">
                              {fmtPct(entry.scorePct, 0)}
                            </td>

                            <td className="py-2.5 px-2 text-center text-[#efe7dd]/80 whitespace-nowrap">
                              {entry.doneItems}/{entry.totalItems}
                            </td>

                            <td className="py-2.5 px-2 text-[#efe7dd]/70 max-w-[200px]">
                              {entry.note || '–'}
                            </td>

                            <td className="wb-no-print py-1.5 pl-2 text-right">
                              <button
                                type="button"
                                aria-label={`Audit-Check-in vom ${formatDateDE(entry.date)} löschen`}
                                onClick={() => handleDeleteHistoryEntry(entry.id)}
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          </div>
        </div>
        </MobileCollapsibleSection>

        {/* ======================== ZONE 05B · ENTSCHEIDUNGS- & CALL-TAGEBUCH & BACKUP ======================== */}
        <MobileCollapsibleSection
          id="regeln-diary-card"
          eyebrow="05B · Tagebuch"
          title="Entscheidungs-Tagebuch & Datensicherung"
          summary={`${decisionLog.length} ${decisionLog.length === 1 ? 'Eintrag' : 'Einträge'} · JSON-Backup`}
          defaultOpenMobile
        >
        <div className="space-y-4 sm:space-y-5">
          <ZoneHeader num="05B" title="Entscheidungs- & Call-Tagebuch & Datensicherung" className="hidden lg:flex pt-1" />

          {/* 5.1 Strukturiertes Entscheidungs-Tagebuch */}
          <div className={`wb-card ${SURFACE_DATA} p-5 sm:p-6 space-y-4`}>
            <div>
              <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                Schutz vor Rückschau-Fehlern
              </p>
              <h3 className="wb-print-ink mt-1 font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd] flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#e0937a] shrink-0" />
                <span>Entscheidungs-Tagebuch</span>
                <InfoTooltip
                  title="Warum ein Entscheidungs-Tagebuch?"
                  text="Halte wichtige Weichenstellungen mit deiner damaligen Begründung fest. In unruhigen Börsenphasen erinnert dich dein eigenes Protokoll daran, warum du deine Regeln bei klarem Kopf genau so gewählt hast."
                />
              </h3>
              <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
                Dokumentiere Strategie-Entscheidungen mit Datum, Begründung und optionalem
                Fach-Modul.
              </p>
            </div>

            <form
              onSubmit={handleAddDecision}
              className="wb-no-print rounded-2xl border border-white/[0.09] bg-[#111010] p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="decision-log-title"
                      className="block text-[11px] font-medium text-[#efe7dd]/75"
                    >
                      Titel der Entscheidung
                    </label>
                    {decisionTitleTouched && !canAddDecision && (
                      <span className="text-[10.5px] text-[#d8a47f]">
                        Bitte mindestens einen Titel eingeben
                      </span>
                    )}
                  </div>
                  <input
                    id="decision-log-title"
                    type="text"
                    maxLength={160}
                    placeholder={'z. B. Krypto dauerhaft auf 10\u00a0%'}
                    value={decisionTitle}
                    onChange={(e) => setDecisionTitle(e.target.value)}
                    onBlur={() => {
                      if (decisionTitle.length > 0 && !decisionTitle.trim()) {
                        setDecisionTitleTouched(true);
                      }
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] px-3.5 text-xs sm:text-sm text-[#efe7dd] outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a]"
                  />
                </div>

                <div className="sm:col-span-5">
                  <span className="block text-[11px] font-medium text-[#efe7dd]/75 mb-1">
                    Verknüpftes Modul (optional)
                  </span>
                  <QuietSelect
                    id="decision-log-tab"
                    ariaLabel="Verknüpftes Modul (optional)"
                    sheetTitle="Verknüpftes Modul"
                    value={decisionTab}
                    onChange={(val) => setDecisionTab(val)}
                    options={[
                      { value: '', label: 'Kein Modul verknüpft' },
                      ...TAB_SELECT_OPTIONS.map((opt) => ({
                        value: opt.id,
                        label: opt.label,
                      })),
                    ]}
                    triggerClassName="bg-[#0b0b0b] text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="decision-log-reason"
                    className="block text-[11px] font-medium text-[#efe7dd]/75 mb-1"
                  >
                    Begründung / verbindliche Regel
                  </label>
                  <input
                    id="decision-log-reason"
                    type="text"
                    maxLength={400}
                    placeholder="z. B. Ruhe vor Maximalrendite"
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-white/[0.14] bg-[#0b0b0b] px-3.5 text-xs sm:text-sm text-[#efe7dd] outline-none transition hover:border-[#e0937a]/35 focus:border-[#e0937a]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!canAddDecision}
                  title={
                    canAddDecision
                      ? 'Entscheidung speichern'
                      : 'Bitte mindestens einen Titel eingeben'
                  }
                  className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                    canAddDecision
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/15 text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] cursor-pointer'
                      : 'border-white/[0.10] bg-[#141414] text-[#efe7dd]/50 opacity-45 cursor-not-allowed'
                  }`}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Entscheidung festhalten</span>
                </button>
              </div>
            </form>

            {decisionLog.length === 0 ? (
              <p className="rounded-xl border border-white/[0.07] bg-[#100f0f] px-3.5 py-3 text-xs text-[#efe7dd]/60">
                Noch keine Einträge im Entscheidungs-Tagebuch – halte oben deine wichtigsten
                Depot-Grundsätze mit klarer Begründung fest.
              </p>
            ) : (
              <div className="space-y-2.5">
                {decisionLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-white/[0.09] bg-[#100f0f] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold text-[#e0937a] tabular-nums">
                          {formatDateDE(entry.date)}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-[#efe7dd]">
                          {entry.title}
                        </h4>
                      </div>
                      {entry.reason && (
                        <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                          {entry.reason}
                        </p>
                      )}
                    </div>

                    <div className="wb-no-print flex items-center justify-end gap-2 shrink-0">
                      {entry.linkedTab && (
                        <button
                          type="button"
                          onClick={() => {
                            if (entry.linkedTab) {
                              onNavigateTab(entry.linkedTab);
                            }
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-white/[0.11] bg-[#161413] px-3 py-1.5 text-[11px] font-semibold text-[#e0937a] hover:border-[#e0937a]/45 hover:bg-[#e0937a]/15 transition cursor-pointer whitespace-nowrap"
                        >
                          <ArrowRight className="h-3 w-3 shrink-0" />
                          <span>{TAB_SHORT_NAMES[entry.linkedTab]}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label={`Entscheidung „${entry.title}“ löschen`}
                        onClick={() => handleDeleteDecision(entry.id)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5.2 Bestehendes Freitext-Feld Persönliche Notizen, Call-Mitschnitte & offene Fragen */}
          <div className={`wb-card ${SURFACE_DATA} p-5 sm:p-6 space-y-3.5`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <label
                htmlFor="wb-audit-notes"
                className="wb-print-ink block font-serif-elegant text-xl font-semibold text-[#efe7dd]"
              >
                Persönliche Notizen, Call-Mitschnitte &amp; offene Fragen
              </label>

              <div className="wb-no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={handleInsertCallTemplate}
                  aria-label="Call-Fragen-Gerüst einfügen"
                  title="Call-Fragen-Gerüst einfügen"
                  className="inline-flex min-h-[40px] lg:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 lg:px-3 py-2 text-[11.5px] lg:text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                >
                  <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="lg:hidden">Fragen-Gerüst</span>
                  <span className="hidden lg:inline">Call-Fragen-Gerüst einfügen</span>
                </button>

                <button
                  type="button"
                  disabled={!auditNotes.trim()}
                  title={
                    auditNotes.trim()
                      ? 'Notizen in die Zwischenablage kopieren'
                      : 'Erst aktiv, sobald Notiztext eingetragen ist'
                  }
                  onClick={handleCopyNotes}
                  className={`inline-flex min-h-[40px] lg:min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 lg:px-3 py-2 text-[11.5px] lg:text-xs font-semibold transition whitespace-nowrap ${
                    notesCopied
                      ? STATUS_POSITIVE.pill
                      : auditNotes.trim()
                        ? 'border-white/[0.12] bg-[#100f0f] text-[#efe7dd]/85 hover:border-[#e0937a]/40 hover:text-[#e0937a] cursor-pointer'
                        : 'border-white/[0.08] bg-[#100f0f] text-[#efe7dd]/45 opacity-45 cursor-not-allowed'
                  }`}
                >
                  {notesCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span>Kopiert ✓</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                      <span>Kopieren</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <textarea
              id="wb-audit-notes"
              rows={6}
              placeholder="Erkenntnisse aus Gesprächen, offene Fragen oder Entscheidungen festhalten …"
              value={auditNotes}
              onChange={(e) => onChangeAuditNotes(e.target.value)}
              className={`w-full resize-none rounded-xl border border-white/[0.14] bg-[#0b0b0b] p-4 text-sm leading-relaxed text-[#efe7dd] outline-none focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/20 ${
                auditNotes ? 'overflow-y-auto' : 'overflow-hidden'
              }`}
            />
          </div>

          {/* 5.3 Dezenter Backup- & Datenschutz-Abschlussblock */}
          <div
            className={`wb-no-print ${SURFACE_STAGE} p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4`}
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                  Backup &amp; Datenschutz
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${backupTone.pill}`}
                >
                  <Database className="h-3 w-3 shrink-0" />
                  <span>
                    {lastBackupDate
                      ? `Letztes Backup: ${formatDateDE(lastBackupDate)}`
                      : 'Noch kein Backup erstellt!'}
                  </span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#efe7dd]/75">
                Alle Eingaben aus deinen 13 Bereichen liegen zu 100{'\u00a0'}% lokal auf
                deinem Gerät – sichere deinen aktuellen Gesamtstand mit einem Klick als
                JSON-Datei.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e0937a]/50 bg-[#e0937a] px-4 py-2.5 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap"
              >
                <Database className="h-4 w-4 shrink-0" />
                <span>Backup jetzt sichern (JSON)</span>
              </button>

              <button
                type="button"
                onClick={onNavigateToBackup}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#111010] px-3.5 py-2 text-xs font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
              >
                <span>Import &amp; Verlauf in Fundament</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              </button>
            </div>
          </div>

          {/* 5.4 Einmaliges Abschluss-Band: Zurück in deinen Plan */}
          <div className={`wb-no-print ${SURFACE_DATA} p-5 space-y-3.5`}>
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                Zurück in deinen Plan
              </p>
              <p className="text-xs text-[#efe7dd]/65">
                Springe direkt in die vier wichtigsten Kern-Module deiner laufenden Pflege.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(
                [
                  {
                    id: 'fundament' as const,
                    title: '01 · Fundament',
                    sub: 'Basisdaten, Assets & Verlauf',
                  },
                  {
                    id: 'stresstest' as const,
                    title: '08 · Stresstest',
                    sub: 'Crash-Notfallzettel prüfen',
                  },
                  {
                    id: 'steuern' as const,
                    title: '11 · Steuern & FIFO',
                    sub: 'FSA & Verlust-Stichtag 15. Dez.',
                  },
                  {
                    id: 'vermaechtnis' as const,
                    title: '12 · Vermächtnis',
                    sub: 'Notfall-Ordner & Familienbrief',
                  },
                ] as const
              ).map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab(card.id);
                  }}
                  className="group flex min-h-[60px] flex-col justify-between rounded-xl border border-white/[0.09] bg-[#100f0f] p-3.5 text-left hover:border-[#e0937a]/45 hover:bg-[#161311] transition cursor-pointer"
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-bold text-[#efe7dd] group-hover:text-[#e0937a] transition-colors">
                    <span>{card.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="mt-1 text-[11px] text-[#efe7dd]/60">
                    {card.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        </MobileCollapsibleSection>
        </MobileZonePanel>
      </LockedOverlay>
    </div>
  );
};

export default AuditChecklistsAndLog;
