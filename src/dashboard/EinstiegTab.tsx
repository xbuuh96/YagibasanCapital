import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ShieldCheck,
  SkipForward,
  Target,
} from 'lucide-react';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader, splitZoneLabel } from './ZoneHeading';
import { QuietSelect } from './QuietSelect';
import {
  MobileStickyResultBar,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  scrollToZoneWithOffset,
} from './MobileTabHelpers';

const EINSTIEG_MOBILE_ZONES = [
  { id: 'einstieg-zone-1', num: '01', label: 'Vergleich & Plan' },
  { id: 'einstieg-zone-2', num: '02', label: 'Handelszeiten' },
  { id: 'einstieg-zone-3', num: '03', label: 'Umsetzung' },
] as const;
import { getLocalTodayIso } from './dateUtils';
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
import type { AggregatedWealth, PositiveWealthGroup, WealthItem } from './WealthAllocationCard';

export type EntryDuration = 'sofort' | '3' | '6' | '12' | '24';
export type EntrySourceMode = 'reserve' | 'custom' | 'withoutEmergency';
export type EntryCadence = 'monthly' | 'biweekly' | 'quarterly';
export type EntryShockScenario = 'calm' | 'crash20' | 'crash35' | 'drawdown';
export type EntryExecutionRule = 'secondTradingDay' | 'day15' | 'lastTradingDay';
export type EntryYAxisMode = 'detail' | 'zero';
export type EntryTrackerFilter = 'next6' | 'open' | 'all';

const INFLATION_RATE = 0.02;

const ORDER_COMPASS_CHECKS: readonly { id: string; label: string }[] = [
  { id: 'limit', label: 'Limit-Order gesetzt' },
  { id: 'spread', label: 'Spread kurz geprüft' },
  { id: 'hours', label: 'Kernhandelszeit gewählt' },
  { id: 'budget', label: 'Budget & Freistellungsauftrag' },
];

const MONTH_SHORT_DE = [
  'Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun',
  'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez',
];

const WEEKDAY_SHORT_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatFeeLabel = (fee: number): string =>
  fee === 0
    ? '0 €'
    : `${new Intl.NumberFormat('de-DE', {
        minimumFractionDigits: fee % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(fee)} €`;

const formatThousandInt = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.max(0, Math.round(value || 0))
  );

const formatPercent = (value: number, maxDigits = 1, minDigits = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
  }).format(value)} %`;

const formatDurationMinutes = (minsRaw: number): string => {
  const mins = Math.max(1, Math.round(minsRaw));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h <= 0) return `${m} Min.`;
  if (m === 0) return `${h} Std.`;
  return `${h} Std. ${m} Min.`;
};

/** Rundet einen Maximalwert sauber auf glatte Achsenschritte auf. */
const calcNiceMax = (rawMax: number): number => {
  const safe = Math.max(1000, rawMax);
  if (safe <= 5000) return Math.ceil(safe / 500) * 500;
  if (safe <= 15000) return Math.ceil(safe / 2500) * 2500;
  if (safe <= 50000) return Math.ceil(safe / 5000) * 5000;
  if (safe <= 150000) return Math.ceil(safe / 10000) * 10000;
  return Math.ceil(safe / 25000) * 25000;
};

const formatAxisK = (val: number): string => {
  if (val === 0) return '0 €';
  if (val >= 1000) {
    const k = val / 1000;
    const isInt = Math.abs(k - Math.round(k)) < 0.01;
    return `${new Intl.NumberFormat('de-DE', {
      maximumFractionDigits: isInt ? 0 : 1,
    }).format(k)}k €`;
  }
  return formatEuro(val);
};

/** Algorithmische Osterformel (Meeus/Jones/Butcher) für bewegliche Xetra-Feiertage. */
const getEasterSunday = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
};

const sameYmd = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Prüft deutsche Xetra-Feiertage (Neujahr, Karfreitag, Ostermontag, 1. Mai, 24.–26.12., 31.12.). */
export const isGermanTradingHoliday = (date: Date): boolean => {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  if (
    (m === 0 && d === 1) ||
    (m === 4 && d === 1) ||
    (m === 11 && (d === 24 || d === 25 || d === 26 || d === 31))
  ) {
    return true;
  }
  const easter = getEasterSunday(y);
  const goodFriday = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 2);
  const easterMonday = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 1);
  return sameYmd(date, goodFriday) || sameYmd(date, easterMonday);
};

const isTradingDay = (date: Date): boolean => {
  const wd = date.getDay();
  return wd !== 0 && wd !== 6 && !isGermanTradingHoliday(date);
};

const adjustToNextTradingDay = (date: Date): Date => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 15, 45, 0);
  while (!isTradingDay(d)) {
    d.setDate(d.getDate() + 1);
  }
  return d;
};

const getNextTradingDayStrictlyAfter = (date: Date): Date => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 9, 0, 0);
  while (!isTradingDay(d)) {
    d.setDate(d.getDate() + 1);
  }
  return d;
};

const getExecutionDateForMonth = (
  year: number,
  monthIndex: number,
  rule: EntryExecutionRule
): Date => {
  if (rule === 'secondTradingDay') {
    let count = 0;
    for (let day = 1; day <= 15; day += 1) {
      const d = new Date(year, monthIndex, day, 15, 45, 0);
      if (isTradingDay(d)) {
        count += 1;
        if (count === 2) return d;
      }
    }
    return adjustToNextTradingDay(new Date(year, monthIndex, 2, 15, 45, 0));
  }
  if (rule === 'lastTradingDay') {
    const lastDay = new Date(year, monthIndex + 1, 0, 15, 45, 0);
    while (!isTradingDay(lastDay)) {
      lastDay.setDate(lastDay.getDate() - 1);
    }
    return lastDay;
  }
  return adjustToNextTradingDay(new Date(year, monthIndex, 15, 15, 45, 0));
};

const toYm = (year: number, monthIndex: number): string =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

const parseYm = (ym: string): { year: number; monthIndex: number } | null => {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return null;
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1;
  if (!Number.isFinite(year) || monthIndex < 0 || monthIndex > 11) return null;
  return { year, monthIndex };
};

export const getDefaultStartMonth = (rule: EntryExecutionRule = 'secondTradingDay'): string => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const thisMonthExec = getExecutionDateForMonth(now.getFullYear(), now.getMonth(), rule);
  const thisExecStart = new Date(
    thisMonthExec.getFullYear(),
    thisMonthExec.getMonth(),
    thisMonthExec.getDate()
  ).getTime();
  if (thisExecStart > todayStart) {
    return toYm(now.getFullYear(), now.getMonth());
  }
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return toYm(next.getFullYear(), next.getMonth());
};

const getShortLabel = (item: WealthItem): string => {
  if (item.group === 'etfs' && item.name.trim() === 'Welt-ETF') return 'ETFs';
  if (item.group === 'einzelaktien' && item.name.trim() === 'Einzelaktien') return 'Aktien';
  if (item.group === 'krypto') return 'Krypto';
  const stripped = item.name.replace(/\s*\(.*?\)\s*/g, '').trim();
  return stripped.length > 0 ? stripped : item.name;
};

const getCompactLegendLabel = (item: WealthItem, syncTickerById?: Record<string, string>): string => {
  if (item.group === 'krypto') return 'Krypto';
  const ticker = syncTickerById?.[item.id]?.trim();
  if (ticker) return ticker.toUpperCase();
  const short = getShortLabel(item);
  if (short.length <= 10) return short;
  return short.split(/\s+/)[0].slice(0, 10);
};

const getCompactDetailLabel = (item: WealthItem, syncTickerById?: Record<string, string>): string => {
  if (item.group === 'krypto') return 'Krypto';
  const ticker = syncTickerById?.[item.id]?.trim()?.toUpperCase();
  if (ticker) {
    if (item.syncDistPolicy === 'dist') return `${ticker} · Dist`;
    if (item.syncDistPolicy === 'acc') return `${ticker} · Acc`;
    return ticker;
  }
  return getShortLabel(item);
};

const formatIcsDateTime = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
};

const escapeIcsText = (txt: string): string =>
  txt.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

export interface BerlinClockInfo {
  minutesOfDay: number;
  label: string;
  statusHeadline: string;
  countdownText: string;
  shortStatusLine: string;
  isOpen: boolean;
  isOverlap: boolean;
  dotColorClass: string;
  liveBadgeDotClass: string;
}

/** Berechnet 24h-Status & nächsten Xetra-Countdown 100 % lokal in Europe/Berlin. */
export const computeBerlinClockInfo = (now: Date = new Date()): BerlinClockInfo => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const year = Number(parts.find((p) => p.type === 'year')?.value ?? now.getFullYear());
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? now.getMonth() + 1) - 1;
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? now.getDate());
    const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

    const berlinDate = new Date(year, month, day, hour, minute, 0);
    const minutesOfDay = hour * 60 + minute;
    const label = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} Uhr`;
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmtNextDay = (d: Date) =>
      `${WEEKDAY_SHORT_DE[d.getDay()]} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;

    const isClosedDay = !isTradingDay(berlinDate);
    if (isClosedDay) {
      const nextTd = getNextTradingDayStrictlyAfter(berlinDate);
      const isWeekend = berlinDate.getDay() === 0 || berlinDate.getDay() === 6;
      return {
        minutesOfDay,
        label,
        statusHeadline: isWeekend
          ? 'Wochenende · Reguläre Börsen geschlossen'
          : 'Feiertag · Xetra geschlossen',
        countdownText: `Nächstes Xetra-Fenster: ${fmtNextDay(nextTd)} ab 09:00 Uhr`,
        shortStatusLine: `${isWeekend ? 'Wochenende' : 'Feiertag'} · Xetra ${fmtNextDay(nextTd)} ab 09:00 Uhr`,
        isOpen: false,
        isOverlap: false,
        dotColorClass: 'bg-[#8e857c] shadow-[0_0_8px_rgba(142,133,124,0.6)]',
        liveBadgeDotClass: 'bg-[#8e857c]',
      };
    }

    if (minutesOfDay < 9 * 60) {
      return {
        minutesOfDay,
        label,
        statusHeadline: 'Randzeit · Spreads oft breiter',
        countdownText: `Xetra-Kernzeit öffnet in ${formatDurationMinutes(9 * 60 - minutesOfDay)} (09:00 Uhr)`,
        shortStatusLine: `Randzeit · Xetra-Kernzeit in ${formatDurationMinutes(9 * 60 - minutesOfDay)} (09:00 Uhr)`,
        isOpen: false,
        isOverlap: false,
        dotColorClass: 'bg-[#d8a47f] shadow-[0_0_10px_rgba(216,164,127,0.7)]',
        liveBadgeDotClass: 'bg-[#d8a47f]/80',
      };
    }

    if (minutesOfDay < 15 * 60 + 30) {
      return {
        minutesOfDay,
        label,
        statusHeadline: 'Xetra-Kernzeit · meist stabile Spreads',
        countdownText: `USA-Überlappung startet in ${formatDurationMinutes(15 * 60 + 30 - minutesOfDay)} (üblicherweise ca. 15:30\u00a0Uhr)`,
        shortStatusLine: `Xetra-Kernzeit · USA-Overlap in ${formatDurationMinutes(15 * 60 + 30 - minutesOfDay)} (ca. 15:30\u00a0Uhr)`,
        isOpen: true,
        isOverlap: false,
        dotColorClass: 'bg-[#c4956a] shadow-[0_0_10px_rgba(196,149,106,0.8)]',
        liveBadgeDotClass: 'bg-[#c4956a] animate-pulse',
      };
    }

    if (minutesOfDay <= 17 * 60 + 30) {
      return {
        minutesOfDay,
        label,
        statusHeadline: 'Optimales Fenster · EU & USA geöffnet',
        countdownText: `noch ${formatDurationMinutes(17 * 60 + 30 - minutesOfDay)} bis ca. 17:30\u00a0Uhr`,
        shortStatusLine: `EU & USA geöffnet · noch ${formatDurationMinutes(17 * 60 + 30 - minutesOfDay)} (bis ca. 17:30\u00a0Uhr)`,
        isOpen: true,
        isOverlap: true,
        dotColorClass: 'bg-[#7ab093] shadow-[0_0_12px_rgba(122,176,147,0.85)]',
        liveBadgeDotClass: 'bg-[#7ab093] animate-pulse',
      };
    }

    const nextTd = getNextTradingDayStrictlyAfter(berlinDate);
    return {
      minutesOfDay,
      label,
      statusHeadline: 'Randzeit · Spreads oft breiter',
      countdownText: `Nächstes Xetra-Fenster: ${fmtNextDay(nextTd)} ab 09:00\u00a0Uhr`,
      shortStatusLine: `Randzeit · Xetra ${fmtNextDay(nextTd)} ab 09:00\u00a0Uhr`,
      isOpen: false,
      isOverlap: false,
      dotColorClass: 'bg-[#d8a47f] shadow-[0_0_10px_rgba(216,164,127,0.7)]',
      liveBadgeDotClass: 'bg-[#8e857c]',
    };
  } catch {
    return {
      minutesOfDay: 12 * 60,
      label: 'MEZ',
      statusHeadline: 'Xetra-Kernzeit · Regulärer Handel ca. 09:00–17:30\u00a0Uhr',
      countdownText: 'USA-Überlappung üblicherweise ca. 15:30–17:30\u00a0Uhr',
      shortStatusLine: 'Xetra-Kernzeit · USA-Overlap ca. 15:30–17:30\u00a0Uhr',
      isOpen: true,
      isOverlap: false,
      dotColorClass: 'bg-[#c4956a]',
      liveBadgeDotClass: 'bg-[#c4956a]',
    };
  }
};

export interface EinstiegTabProps {
  wealthItems: WealthItem[];
  wealthAgg: AggregatedWealth;
  monthlySavings: number;
  entrySourceMode: EntrySourceMode;
  onChangeSourceMode: (mode: EntrySourceMode) => void;
  entryCustomAmount: number;
  onChangeCustomAmount: (val: number) => void;
  entryIncludeMonthlySavings: boolean;
  onChangeIncludeMonthlySavings: (val: boolean) => void;
  entryDuration: EntryDuration;
  onChangeDuration: (dur: EntryDuration) => void;
  entryCadence: EntryCadence;
  onChangeCadence: (cad: EntryCadence) => void;
  parkReservePct: number;
  onChangeParkReservePct: (pct: number) => void;
  entryReserveRate: number;
  onChangeReserveRate: (rate: number) => void;
  entryShockScenario: EntryShockScenario;
  onChangeShockScenario: (scen: EntryShockScenario) => void;
  entryStartMonth: string;
  onChangeStartMonth: (ym: string) => void;
  entryExecutionRule: EntryExecutionRule;
  onChangeExecutionRule: (rule: EntryExecutionRule) => void;
  entryOrderFee: number;
  onChangeOrderFee: (fee: number) => void;
  entryShowRealValue: boolean;
  onChangeShowRealValue: (val: boolean) => void;
  entryActiveGroups: string[];
  onChangeActiveGroups: (groups: string[]) => void;
  entryYAxisMode: EntryYAxisMode;
  onChangeYAxisMode: (mode: EntryYAxisMode) => void;
  entryTrackerFilter: EntryTrackerFilter;
  onChangeTrackerFilter: (filter: EntryTrackerFilter) => void;
  entryCompletedTranches: Record<string, boolean>;
  onToggleTrancheCompleted: (key: string) => void;
  entrySkippedTranches: Record<string, boolean>;
  onToggleTrancheSkipped: (key: string) => void;
  entryActualAmounts: Record<string, number>;
  onChangeActualAmount: (key: string, amount: number | null) => void;
  entryTrancheNotes: Record<string, string>;
  onChangeTrancheNote: (key: string, note: string) => void;
  orderCompassChecked: Record<string, boolean>;
  onToggleOrderCompass: (id: string) => void;
  entryChecked: Record<string, boolean>;
  onToggleEntryCheck: (id: string) => void;
  entryNotes: Record<string, string>;
  onChangeEntryNote: (phaseId: string, note: string) => void;
  separateEmergencyChecked: boolean;
  onToggleSeparateEmergency: () => void;
  freeTaxChecked: boolean;
  onToggleFreeTax: () => void;
  syncTickerById?: Record<string, string>;
}

interface AssetPart {
  id: string;
  group: PositiveWealthGroup;
  label: string;
  shortLabel: string;
  compactLabel: string;
  detailLabel: string;
  color: string;
  pct: number;
  amount: number;
  active: boolean;
}

interface TrancheItem {
  key: string;
  index: number;
  date: Date;
  monthLabel: string;
  dateLabel: string;
  total: number;
  parts: AssetPart[];
  isPast: boolean;
}

const ZoneDivider: React.FC<{ id?: string; label: string }> = ({ id, label }) => {
  const { num, title } = splitZoneLabel(label);
  return <ZoneHeader id={id} num={num} title={title} className="scroll-mt-28 pt-1" />;
};

/**
 * Verteilt einen Gesamtbetrag per Largest-Remainder-Verfahren ganzzahlig auf aktive Positionen,
 * sodass die Summe exakt dem gerundeten Gesamtbetrag entspricht (keine 1-€-Widersprüche).
 */
const distributeEuroAmounts = (
  totalEuro: number,
  weights: { id: string; weight: number }[]
): Record<string, number> => {
  const result: Record<string, number> = {};
  const target = Math.max(0, Math.round(totalEuro));
  const positive = weights.filter((w) => w.weight > 0);
  const weightSum = positive.reduce((s, w) => s + w.weight, 0);
  weights.forEach((w) => {
    result[w.id] = 0;
  });
  if (positive.length === 0 || weightSum <= 0 || target <= 0) {
    return result;
  }
  const exacts = positive.map((w, idx) => {
    const raw = (target * w.weight) / weightSum;
    const floored = Math.floor(raw);
    return { id: w.id, idx, floored, rem: raw - floored };
  });
  const remainder = target - exacts.reduce((s, e) => s + e.floored, 0);
  const ranked = [...exacts].sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : a.idx - b.idx));
  for (let i = 0; i < remainder; i += 1) {
    ranked[i % ranked.length].floored += 1;
  }
  exacts.forEach((e) => {
    result[e.id] = e.floored;
  });
  return result;
};

export const EinstiegTab: React.FC<EinstiegTabProps> = ({
  wealthItems,
  wealthAgg,
  monthlySavings,
  entrySourceMode,
  onChangeSourceMode,
  entryCustomAmount,
  onChangeCustomAmount,
  entryIncludeMonthlySavings,
  onChangeIncludeMonthlySavings,
  entryDuration,
  onChangeDuration,
  entryCadence,
  onChangeCadence,
  parkReservePct,
  onChangeParkReservePct,
  entryReserveRate,
  onChangeReserveRate,
  entryShockScenario,
  onChangeShockScenario,
  entryStartMonth,
  onChangeStartMonth,
  entryExecutionRule,
  onChangeExecutionRule,
  entryOrderFee,
  onChangeOrderFee,
  entryShowRealValue,
  onChangeShowRealValue,
  entryActiveGroups,
  onChangeActiveGroups,
  entryYAxisMode,
  onChangeYAxisMode,
  entryTrackerFilter,
  onChangeTrackerFilter,
  entryCompletedTranches,
  onToggleTrancheCompleted,
  entrySkippedTranches,
  onToggleTrancheSkipped,
  entryActualAmounts,
  onChangeActualAmount,
  entryTrancheNotes,
  onChangeTrancheNote,
  orderCompassChecked,
  onToggleOrderCompass,
  entryChecked,
  onToggleEntryCheck,
  entryNotes,
  onChangeEntryNote,
  syncTickerById,
}) => {
  const [openTrancheKeys, setOpenTrancheKeys] = useState<string[]>([]);
  const [openEntryPhase, setOpenEntryPhase] = useState<string>('p1');
  const [openNotePhases, setOpenNotePhases] = useState<string[]>([]);
  const [simHorizonMonths, setSimHorizonMonths] = useState<36 | 60>(36);
  const [hoveredSimMonth, setHoveredSimMonth] = useState<number | null>(null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [chartOptsOpenMobile, setChartOptsOpenMobile] = useState<boolean>(false);
  const [reserveOpenMobile, setReserveOpenMobile] = useState<boolean>(false);
  const [allocOpenMobile, setAllocOpenMobile] = useState<boolean>(false);
  const [transferOpenMobile, setTransferOpenMobile] = useState<boolean>(false);
  const [icsFeedback, setIcsFeedback] = useState<string>('');
  const [copiedTrancheKey, setCopiedTrancheKey] = useState<string | null>(null);
  const [berlinClock, setBerlinClock] = useState<BerlinClockInfo>(() => computeBerlinClockInfo());

  useEffect(() => {
    const id = window.setInterval(() => {
      setBerlinClock(computeBerlinClockInfo());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  // --- Startmonat-Optionen (stets Zukunft!) ---
  const defaultStartYm = useMemo(
    () => getDefaultStartMonth(entryExecutionRule),
    [entryExecutionRule]
  );

  const startMonthOptions = useMemo(() => {
    const parsed = parseYm(defaultStartYm);
    const baseYear = parsed ? parsed.year : new Date().getFullYear();
    const baseMonth = parsed ? parsed.monthIndex : new Date().getMonth();
    const opts: { value: string; label: string }[] = [];
    for (let i = 0; i < 6; i += 1) {
      const d = new Date(baseYear, baseMonth + i, 1);
      opts.push({
        value: toYm(d.getFullYear(), d.getMonth()),
        label: `${MONTH_SHORT_DE[d.getMonth()]} ${d.getFullYear()}`,
      });
    }
    return opts;
  }, [defaultStartYm]);

  const effectiveStartYm = useMemo(() => {
    const valid = startMonthOptions.some((o) => o.value === entryStartMonth);
    if (valid) return entryStartMonth;
    return entryStartMonth > defaultStartYm ? entryStartMonth : defaultStartYm;
  }, [startMonthOptions, entryStartMonth, defaultStartYm]);

  // --- 1. Startkapital berechnen (Notgroschen immer geschützt!) ---
  const reserveTotal = Math.max(0, wealthAgg.currentReserveEuro);
  const withoutEmergencyTotal = Math.max(
    0,
    wealthAgg.grossAssets - wealthAgg.currentNotgroschenEuro
  );
  const sourceCapital =
    entrySourceMode === 'reserve'
      ? reserveTotal
      : entrySourceMode === 'custom'
        ? Math.max(0, entryCustomAmount)
        : withoutEmergencyTotal;

  const durationMonths = entryDuration === 'sofort' ? 1 : Number(entryDuration);
  const safeParkPct = clamp(parkReservePct, 0, 50);
  const permanentReserveEuro = Math.round(sourceCapital * (safeParkPct / 100));
  const investableBaseEuro = Math.max(0, sourceCapital - permanentReserveEuro);
  const startSumEuro = investableBaseEuro + permanentReserveEuro;

  const effectiveCadence: EntryCadence =
    entryDuration === 'sofort' ? 'monthly' : entryCadence;

  const trancheCount = useMemo(() => {
    if (entryDuration === 'sofort') return 1;
    if (effectiveCadence === 'biweekly') return Math.max(1, durationMonths * 2);
    if (effectiveCadence === 'quarterly') return Math.max(1, Math.ceil(durationMonths / 3));
    return Math.max(1, durationMonths);
  }, [entryDuration, effectiveCadence, durationMonths]);

  const extraMonthly = entryIncludeMonthlySavings ? Math.max(0, monthlySavings) : 0;
  const totalScheduledSavings =
    entryDuration === 'sofort' ? 0 : extraMonthly * durationMonths;
  const totalDeployCapital = investableBaseEuro + totalScheduledSavings;
  const basePerTranche = trancheCount > 0 ? totalDeployCapital / trancheCount : 0;

  // --- 2. Wählbare Ziel-Assets je Tranche ---
  const candidateAssets = useMemo(() => {
    const raw = wealthItems.filter(
      (i) => i.group !== 'schuld' && i.group !== 'notgroschen' && i.group !== 'reserve' && i.amount > 0
    );
    if (raw.length > 0) {
      return raw.map((it) => ({
        id: it.id,
        group: it.group as PositiveWealthGroup,
        label: it.name,
        shortLabel: getShortLabel(it),
        compactLabel: getCompactLegendLabel(it, syncTickerById),
        detailLabel: getCompactDetailLabel(it, syncTickerById),
        color: it.color,
        baseAmount: it.amount,
      }));
    }
    return [
      {
        id: 'fallback-etf',
        group: 'etfs' as PositiveWealthGroup,
        label: 'ETFs',
        shortLabel: 'ETFs',
        compactLabel: 'ETFs',
        detailLabel: 'ETFs',
        color: '#e0937a',
        baseAmount: 100,
      },
    ];
  }, [wealthItems, syncTickerById]);

  const activeSet = useMemo(() => {
    const allowed = new Set(candidateAssets.map((c) => c.group));
    const filtered = entryActiveGroups.filter((g) => allowed.has(g as PositiveWealthGroup));
    if (filtered.length > 0) return new Set(filtered);
    return new Set(candidateAssets.map((c) => c.group));
  }, [candidateAssets, entryActiveGroups]);

  const handleToggleAssetGroup = (grp: PositiveWealthGroup) => {
    const currentlyActive = activeSet.has(grp);
    if (currentlyActive && activeSet.size <= 1) return;
    const next = new Set(activeSet);
    if (currentlyActive) {
      next.delete(grp);
    } else {
      next.add(grp);
    }
    onChangeActiveGroups(Array.from(next));
  };

  const hasEtfCandidate = candidateAssets.some((c) => c.group === 'etfs');

  const trancheParts = useMemo<AssetPart[]>(() => {
    const activeItems = candidateAssets.filter((c) => activeSet.has(c.group));
    const activeSum = activeItems.reduce((s, it) => s + it.baseAmount, 0);
    const allocated = distributeEuroAmounts(
      basePerTranche,
      activeItems.map((it) => ({ id: it.id, weight: it.baseAmount }))
    );

    return candidateAssets.map((asset) => {
      const isActive = activeSet.has(asset.group);
      if (!isActive || activeSum <= 0) {
        return {
          id: asset.id,
          group: asset.group,
          label: asset.label,
          shortLabel: asset.shortLabel,
          compactLabel: asset.compactLabel,
          detailLabel: asset.detailLabel,
          color: asset.color,
          pct: 0,
          amount: 0,
          active: false,
        };
      }
      const pct = (asset.baseAmount / activeSum) * 100;
      return {
        id: asset.id,
        group: asset.group,
        label: asset.label,
        shortLabel: asset.shortLabel,
        compactLabel: asset.compactLabel,
        detailLabel: asset.detailLabel,
        color: asset.color,
        pct,
        amount: allocated[asset.id] ?? 0,
        active: true,
      };
    });
  }, [candidateAssets, activeSet, basePerTranche]);

  const activeTrancheParts = useMemo(
    () => trancheParts.filter((p) => p.active),
    [trancheParts]
  );

  const hasSmallActivePart = activeTrancheParts.some((p) => p.amount > 0 && p.amount < 500);

  // --- 3. Termine (Wochenenden & Xetra-Feiertage bereinigt!) ---
  const tranches = useMemo<TrancheItem[]>(() => {
    const parsed = parseYm(effectiveStartYm) ?? {
      year: new Date().getFullYear(),
      monthIndex: new Date().getMonth(),
    };
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const pad = (n: number) => String(n).padStart(2, '0');
    const list: TrancheItem[] = [];

    for (let i = 0; i < trancheCount; i += 1) {
      let d: Date;
      if (effectiveCadence === 'biweekly') {
        const start = getExecutionDateForMonth(parsed.year, parsed.monthIndex, entryExecutionRule);
        d = adjustToNextTradingDay(new Date(start.getTime() + i * 14 * 24 * 60 * 60 * 1000));
      } else if (effectiveCadence === 'quarterly') {
        const target = new Date(parsed.year, parsed.monthIndex + i * 3, 1);
        d = getExecutionDateForMonth(target.getFullYear(), target.getMonth(), entryExecutionRule);
      } else {
        const target = new Date(parsed.year, parsed.monthIndex + i, 1);
        d = getExecutionDateForMonth(target.getFullYear(), target.getMonth(), entryExecutionRule);
      }
      const key = `t-${effectiveCadence}-${durationMonths}-${i + 1}`;
      const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      list.push({
        key,
        index: i + 1,
        date: d,
        monthLabel: `${MONTH_SHORT_DE[d.getMonth()]} ${d.getFullYear()}`,
        dateLabel: `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`,
        total: Math.round(basePerTranche),
        parts: activeTrancheParts,
        isPast: dStart < todayStart,
      });
    }
    return list;
  }, [
    effectiveStartYm,
    entryExecutionRule,
    trancheCount,
    effectiveCadence,
    durationMonths,
    basePerTranche,
    activeTrancheParts,
  ]);

  const nextOpenTrancheKey = useMemo(
    () =>
      tranches.find((t) => !entryCompletedTranches[t.key] && !entrySkippedTranches[t.key])?.key ??
      null,
    [tranches, entryCompletedTranches, entrySkippedTranches]
  );

  const completedTrancheCount = tranches.filter(
    (t) => Boolean(entryCompletedTranches[t.key])
  ).length;
  const skippedTrancheCount = tranches.filter(
    (t) => Boolean(entrySkippedTranches[t.key])
  ).length;
  const effectiveDenominator = Math.max(1, tranches.length - skippedTrancheCount);
  const trancheProgressPct = clamp(
    Math.round((completedTrancheCount / effectiveDenominator) * 100),
    0,
    100
  );

  const visibleTranches = useMemo(() => {
    if (entryTrackerFilter === 'open') {
      return tranches.filter(
        (t) => !entryCompletedTranches[t.key] && !entrySkippedTranches[t.key]
      );
    }
    if (entryTrackerFilter === 'next6') {
      return tranches
        .filter((t) => !entryCompletedTranches[t.key] && !entrySkippedTranches[t.key])
        .slice(0, 6);
    }
    return tranches;
  }, [tranches, entryTrackerFilter, entryCompletedTranches, entrySkippedTranches]);

  // --- 4. Parkzins ---
  const parkRateAnnual = clamp(entryReserveRate, 0, 15);
  const parkRateMonthly = Math.pow(1 + parkRateAnnual / 100, 1 / 12) - 1;
  const estimatedEntryInterest = useMemo(() => {
    let interestSum = 0;
    let waiting = investableBaseEuro;
    const perMonthDeploy =
      entryDuration === 'sofort'
        ? investableBaseEuro
        : investableBaseEuro / Math.max(1, durationMonths);
    for (let m = 0; m < durationMonths; m += 1) {
      waiting = Math.max(0, waiting - perMonthDeploy);
      interestSum += (waiting + permanentReserveEuro) * parkRateMonthly;
    }
    return Math.round(interestSum);
  }, [investableBaseEuro, permanentReserveEuro, entryDuration, durationMonths, parkRateMonthly]);

  // --- 5. Highlight-Simulation mit sauberer startSum-Referenz & Einstiegs-Marker ---
  const equityAnnualPct =
    wealthAgg.investedReturn > 0 ? wealthAgg.investedReturn : 7.0;
  const baseMonthlyEquityRate = Math.pow(1 + equityAnnualPct / 100, 1 / 12) - 1;
  const activeAssetCount = Math.max(1, activeTrancheParts.length);
  const feePerOrder = Math.max(0, entryOrderFee);
  const lumpSumOrderCount = activeAssetCount;
  const tranchesOrderCount =
    entryDuration === 'sofort' ? activeAssetCount : activeAssetCount * trancheCount;
  const lumpSumTotalFees = feePerOrder * lumpSumOrderCount;
  const tranchesTotalFees = feePerOrder * tranchesOrderCount;

  const simData = useMemo(() => {
    const getMarketMonthReturn = (month: number): number => {
      if (month === 0) return 0;
      if (entryShockScenario === 'crash20') {
        if (month === 2) return -0.20;
        if (month >= 3 && month <= 14) return baseMonthlyEquityRate + 0.018;
      } else if (entryShockScenario === 'crash35') {
        if (month === 3) return -0.35;
        if (month >= 4 && month <= 18) return baseMonthlyEquityRate + 0.029;
      } else if (entryShockScenario === 'drawdown') {
        if (month >= 2 && month <= 10) return -0.032;
        if (month >= 11 && month <= 24) return baseMonthlyEquityRate + 0.021;
      }
      return baseMonthlyEquityRate;
    };

    const points: {
      month: number;
      lumpSum: number;
      tranchesVal: number;
      waitVal: number;
    }[] = [];

    let marketIndex = 1.0;
    let totalBoughtAmt = 0;
    let totalBoughtShares = 0;

    let lumpEquity = Math.max(0, investableBaseEuro - lumpSumTotalFees);
    let lumpReserve = permanentReserveEuro;

    let trEquity = 0;
    let trWaiting = investableBaseEuro;
    let trReserve = permanentReserveEuro;

    let waitCash = investableBaseEuro + permanentReserveEuro;

    const perMonthDeployBase =
      entryDuration === 'sofort'
        ? investableBaseEuro
        : investableBaseEuro / Math.max(1, durationMonths);
    const feePerMonthDuringEntry =
      entryDuration === 'sofort'
        ? lumpSumTotalFees
        : tranchesTotalFees / Math.max(1, durationMonths);

    if (entryDuration === 'sofort') {
      trEquity = Math.max(0, investableBaseEuro - lumpSumTotalFees);
      trWaiting = 0;
      totalBoughtAmt = investableBaseEuro;
      totalBoughtShares = investableBaseEuro;
    }

    for (let m = 0; m <= simHorizonMonths; m += 1) {
      if (m > 0) {
        const mRet = getMarketMonthReturn(m);
        marketIndex *= 1 + mRet;

        lumpEquity = lumpEquity * (1 + mRet) + extraMonthly;
        lumpReserve *= 1 + parkRateMonthly;

        trEquity *= 1 + mRet;
        trWaiting *= 1 + parkRateMonthly;
        trReserve *= 1 + parkRateMonthly;
        if (entryDuration !== 'sofort' && m <= durationMonths) {
          const move = Math.min(trWaiting, perMonthDeployBase);
          trWaiting -= move;
          trEquity = Math.max(0, trEquity + move - feePerMonthDuringEntry);
          totalBoughtAmt += move;
          totalBoughtShares += marketIndex > 0 ? move / marketIndex : 0;
        }
        trEquity += extraMonthly;

        waitCash = waitCash * (1 + parkRateMonthly) + extraMonthly;
      } else if (entryDuration !== 'sofort') {
        const move = Math.min(trWaiting, perMonthDeployBase);
        trWaiting -= move;
        trEquity = Math.max(0, trEquity + move - feePerMonthDuringEntry);
        totalBoughtAmt += move;
        totalBoughtShares += move / marketIndex;
      }

      const deflator = entryShowRealValue
        ? Math.pow(1 + INFLATION_RATE, m / 12)
        : 1;
      points.push({
        month: m,
        lumpSum: Math.round((lumpEquity + lumpReserve) / deflator),
        tranchesVal: Math.round((trEquity + trWaiting + trReserve) / deflator),
        waitVal: Math.round(waitCash / deflator),
      });
    }

    const avgEntryPrice = totalBoughtShares > 0 ? totalBoughtAmt / totalBoughtShares : 1;
    const avgEntryDiscountPct = (1 - avgEntryPrice) * 100;

    const allVals = points.flatMap((p) => [p.lumpSum, p.tranchesVal, p.waitVal]);
    const rawMax = Math.max(...allVals, startSumEuro, 1000);
    const rawMin = Math.min(...allVals);

    let maxY = calcNiceMax(rawMax * 1.04);
    let minY = 0;
    if (entryYAxisMode === 'detail' && rawMin > 0) {
      const step = rawMax <= 10000 ? 500 : rawMax <= 50000 ? 1000 : 2500;
      const smallStep = rawMax <= 10000 ? 100 : step;
      if (rawMin >= startSumEuro - Math.max(25, startSumEuro * 0.015)) {
        // Keine Kurve fällt unter Startkapital → exakt bei startSum starten (auf glatte 100 € abgerundet, falls krumm)
        minY = Math.max(0, Math.floor(startSumEuro / smallStep) * smallStep);
      } else {
        // Kurve fällt unter Startkapital (z. B. Crash / Inflation) → sauber abrunden
        minY = Math.max(0, Math.floor((rawMin * 0.96) / step) * step);
      }
      const span = Math.max(200, rawMax - minY);
      maxY = Math.ceil((rawMax + span * 0.12) / smallStep) * smallStep;
    }
    const spanY = Math.max(200, maxY - minY);

    return {
      points,
      maxY,
      minY,
      spanY,
      end: points[points.length - 1],
      avgEntryDiscountPct,
    };
  }, [
    entryShockScenario,
    baseMonthlyEquityRate,
    parkRateMonthly,
    investableBaseEuro,
    permanentReserveEuro,
    startSumEuro,
    lumpSumTotalFees,
    tranchesTotalFees,
    entryDuration,
    durationMonths,
    extraMonthly,
    simHorizonMonths,
    entryShowRealValue,
    entryYAxisMode,
  ]);

  const activeSimPoint =
    hoveredSimMonth !== null
      ? simData.points[clamp(hoveredSimMonth, 0, simData.points.length - 1)]
      : simData.end;

  const diffTranchesVsLump = simData.end.tranchesVal - simData.end.lumpSum;
  const diffTranchesVsWait = simData.end.tranchesVal - simData.end.waitVal;

  const insightSentence = useMemo(() => {
    const labelMap: Record<EntryShockScenario, string> = {
      calm: 'Im ruhigen Markt',
      crash20: 'Bei einem frühen Crash (−20 %)',
      crash35: 'Bei einem starken Crash (−35 %)',
      drawdown: 'Im schleichenden Rückgang (M2–M10)',
    };
    const lead =
      diffTranchesVsLump >= 0
        ? `liegt dein Tranchenplan vorn (+${formatEuro(diffTranchesVsLump)})`
        : `liegt die Sofortanlage leicht vorn (+${formatEuro(Math.abs(diffTranchesVsLump))})`;
    const feePart =
      feePerOrder > 0
        ? `; deine Tranchen-Ordergebühren kosten bei ${formatFeeLabel(feePerOrder)} insgesamt ca. ${formatEuro(tranchesTotalFees)}`
        : '';
    const inflPart = entryShowRealValue ? ' (reale Kaufkraft nach ca. 2 % Inflation)' : '';
    const entryAdvPart =
      entryShockScenario !== 'calm' && entryDuration !== 'sofort' && simData.avgEntryDiscountPct > 0.2
        ? ` Durch das Nachkaufen liegt dein durchschnittlicher Einstiegskurs ca. ${formatPercent(simData.avgEntryDiscountPct, 1)} unter dem Startkurs.`
        : '';
    return `${labelMap[entryShockScenario]} ${lead}${feePart}${inflPart}.${entryAdvPart}`;
  }, [
    entryShockScenario,
    entryDuration,
    diffTranchesVsLump,
    feePerOrder,
    tranchesTotalFees,
    entryShowRealValue,
    simData.avgEntryDiscountPct,
  ]);

  // --- 6. Gestapeltes Balkendiagramm: Kapital-Überführung ---
  const barSeries = useMemo(() => {
    const parsed = parseYm(effectiveStartYm) ?? {
      year: new Date().getFullYear(),
      monthIndex: new Date().getMonth(),
    };
    const totalBars = entryDuration === 'sofort' ? 6 : durationMonths;
    const bars: {
      index: number;
      label: string;
      invested: number;
      waiting: number;
      reserve: number;
      total: number;
      investedPct: number;
    }[] = [];
    for (let i = 0; i < totalBars; i += 1) {
      const d = new Date(parsed.year, parsed.monthIndex + i, 1);
      const frac =
        entryDuration === 'sofort' ? 1 : clamp((i + 1) / Math.max(1, durationMonths), 0, 1);
      const invested = Math.round(
        investableBaseEuro * frac + (entryDuration === 'sofort' ? 0 : extraMonthly * (i + 1))
      );
      const waiting = Math.round(investableBaseEuro * (1 - frac));
      const reserve = permanentReserveEuro;
      const deployTarget = Math.max(1, invested + waiting);
      bars.push({
        index: i + 1,
        label: `${MONTH_SHORT_DE[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
        invested,
        waiting,
        reserve,
        total: invested + waiting + reserve,
        investedPct: clamp((invested / deployTarget) * 100, 0, 100),
      });
    }
    const maxVal = calcNiceMax(Math.max(...bars.map((b) => b.total), 1000));
    return { bars, maxVal };
  }, [effectiveStartYm, entryDuration, durationMonths, investableBaseEuro, extraMonthly, permanentReserveEuro]);

  const activeBar =
    barSeries.bars[
      hoveredBarIdx !== null ? clamp(hoveredBarIdx, 0, barSeries.bars.length - 1) : 0
    ];

  // --- 7. Unabhängige 3-Phasen Umsetzungs-Checkliste (kein Auto-Sync, alles startet abgewählt) ---
  const phases = useMemo(() => {
    const phase2Window =
      entryDuration === 'sofort'
        ? 'Woche 1–2'
        : `Monat 1–${Math.max(1, Math.ceil(durationMonths / 2))}`;
    const phase3Window =
      entryDuration === 'sofort'
        ? 'Monat 1–3'
        : durationMonths <= 3
          ? `Monat ${durationMonths}`
          : `Monat ${Math.ceil(durationMonths / 2) + 1}–${durationMonths}`;

    return [
      {
        id: 'p1',
        title: 'Phase 1 · Vorbereitung & Kontentrennung',
        window: 'Woche 1–2',
        steps: [
          {
            id: 'p1-1',
            label: 'Tagesgeld-/Notgroschenkonto sauber vom Girokonto trennen',
          },
          {
            id: 'p1-2',
            label: 'Freistellungsauftrag und Depot-Einstellungen prüfen',
          },
          {
            id: 'p1-3',
            label: 'Feste Ausführungszeit (z. B. 15:30–17:30 Uhr) festlegen',
          },
        ],
      },
      {
        id: 'p2',
        title: 'Phase 2 · Kern-Aufbau in Tranchen',
        window: phase2Window,
        steps: [
          {
            id: 'p2-1',
            label: `Erste Tranche (${formatEuro(basePerTranche)}) ruhig nach Plan umsetzen`,
          },
          {
            id: 'p2-2',
            label: 'Monatlichen Sparplan direkt nach Gehaltseingang aktivieren',
          },
          {
            id: 'p2-3',
            label: 'Kurse zwischen den Terminen bewusst ausblenden',
          },
        ],
      },
      {
        id: 'p3',
        title: 'Phase 3 · Abschluss & Routine',
        window: phase3Window,
        steps: [
          {
            id: 'p3-1',
            label: 'Verbleibende Tranchen ohne Timing-Experimente abschließen',
          },
          {
            id: 'p3-2',
            label: `Dauer-Reserve (${formatEuro(permanentReserveEuro)}) unberührt lassen`,
          },
          {
            id: 'p3-3',
            label: 'Halbjährlichen Review-Termin im Kalender eintragen',
          },
        ],
      },
    ];
  }, [entryDuration, durationMonths, basePerTranche, permanentReserveEuro]);

  const isStepChecked = (stepId: string): boolean => Boolean(entryChecked[stepId]);

  const handleToggleStep = (stepId: string) => {
    onToggleEntryCheck(stepId);
  };

  const totalChecklistSteps = phases.reduce((acc, p) => acc + p.steps.length, 0);
  const doneChecklistSteps = phases.reduce(
    (acc, p) => acc + p.steps.filter((s) => isStepChecked(s.id)).length,
    0
  );
  const checklistPct =
    totalChecklistSteps > 0 ? Math.round((doneChecklistSteps / totalChecklistSteps) * 100) : 0;

  // --- 8. .ics Kalender-Export & Order-Text kopieren ---
  const handleExportIcs = () => {
    const openFuture = tranches.filter(
      (t) => !entryCompletedTranches[t.key] && !entrySkippedTranches[t.key] && !t.isPast
    );
    if (openFuture.length === 0) {
      setIcsFeedback('Keine offenen zukünftigen Termine zum Exportieren vorhanden.');
      return;
    }
    const stamp = formatIcsDateTime(new Date());
    const events = openFuture.map((t) => {
      const end = new Date(t.date.getTime() + 15 * 60 * 1000);
      const breakdown = t.parts
        .filter((p) => p.amount > 0)
        .map((p) => `${p.shortLabel}: ${formatEuro(p.amount)}`)
        .join('\n');
      const desc = `Tranche ${t.index} von ${tranches.length} (${formatEuro(t.total)})\n${breakdown}\n\nCheck: Limit-Order, Spread & Kernhandelszeit (z. B. 15:30–17:30 Uhr).`;
      return [
        'BEGIN:VEVENT',
        `UID:yc-tranche-${t.key}-${t.dateLabel}@yagibasan-capital.de`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${formatIcsDateTime(t.date)}`,
        `DTEND:${formatIcsDateTime(end)}`,
        `SUMMARY:${escapeIcsText(`Einstiegs-Tranche ${t.index}/${tranches.length} (${formatEuro(t.total)})`)}`,
        `DESCRIPTION:${escapeIcsText(desc)}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT30M',
        'ACTION:DISPLAY',
        'DESCRIPTION:Einstiegs-Tranche prüfen',
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n');
    });

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Yagibasan Capital//Finanz-Dashboard//DE',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yagibasan-einstiegsplan-${getLocalTodayIso()}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIcsFeedback(`${openFuture.length} offene Termine als .ics heruntergeladen.`);
  };

  const handleCopyTrancheOrder = (tr: TrancheItem) => {
    const lines = [
      `Yagibasan Capital · Einstiegs-Tranche ${tr.index}/${tranches.length}`,
      `Termin: ${tr.dateLabel} (${tr.monthLabel})`,
      `Summe: ${formatEuro(tr.total)}`,
      ...tr.parts
        .filter((p) => p.amount > 0)
        .map((p) => `- ${p.shortLabel}: ${formatEuro(p.amount)} (${formatPercent(p.pct, 0)})`),
      'Hinweis: Limit-Order in Xetra-/USA-Kernzeit (ca. 15:30–17:30 Uhr) prüfen.',
    ];
    try {
      navigator.clipboard?.writeText(lines.join('\n'));
    } catch {
      // Clipboard optional
    }
    setCopiedTrancheKey(tr.key);
    window.setTimeout(() => {
      setCopiedTrancheKey((prev) => (prev === tr.key ? null : prev));
    }, 2000);
  };

  // --- SVG Pfad-Hilfen ---
  const svgW = 680;
  const svgH = 220;
  const toX = (m: number) => (m / Math.max(1, simHorizonMonths)) * svgW;
  const toY = (v: number) => svgH - ((v - simData.minY) / simData.spanY) * svgH;
  const makePath = (getter: (p: typeof simData.points[number]) => number) =>
    simData.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.month).toFixed(1)} ${toY(getter(p)).toFixed(1)}`)
      .join(' ');
  const diffAreaPath = [
    ...simData.points.map(
      (p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.month).toFixed(1)} ${toY(p.lumpSum).toFixed(1)}`
    ),
    ...[...simData.points]
      .reverse()
      .map((p) => `L ${toX(p.month).toFixed(1)} ${toY(p.tranchesVal).toFixed(1)}`),
    'Z',
  ].join(' ');

  const startRefPct =
    startSumEuro >= simData.minY && startSumEuro <= simData.maxY
      ? clamp((1 - (startSumEuro - simData.minY) / simData.spanY) * 100, 0, 100)
      : null;
  const zeroModeTicks = useMemo(() => {
    if (entryYAxisMode !== 'zero' || simData.minY !== 0) return null;
    const maxV = Math.max(1000, simData.maxY);
    const roughStep = maxV / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const mult = roughStep / mag;
    let niceMult = 1;
    if (mult > 5) niceMult = 10;
    else if (mult > 2.5) niceMult = 5;
    else if (mult > 2) niceMult = 2.5;
    else if (mult > 1) niceMult = 2;
    const step = niceMult * mag;
    const ticks: number[] = [];
    for (let v = 0; v < maxV - step * 0.05; v += step) {
      ticks.push(Math.round(v));
    }
    if (ticks[ticks.length - 1] !== Math.round(maxV)) {
      ticks.push(Math.round(maxV));
    }
    return ticks.reverse();
  }, [entryYAxisMode, simData.minY, simData.maxY]);
  const tranchesZeroAreaPath =
    entryYAxisMode === 'zero'
      ? [
          ...simData.points.map(
            (p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.month).toFixed(1)} ${toY(p.tranchesVal).toFixed(1)}`
          ),
          `L ${toX(simHorizonMonths).toFixed(1)} ${svgH}`,
          `L 0 ${svgH}`,
          'Z',
        ].join(' ')
      : '';
  const showEntryFinishMarker =
    entryDuration !== 'sofort' && durationMonths > 0 && durationMonths < simHorizonMonths;
  const entryFinishPct = (durationMonths / Math.max(1, simHorizonMonths)) * 100;

  const compassDone = ORDER_COMPASS_CHECKS.filter((c) => Boolean(orderCompassChecked[c.id])).length;
  const berlinLeftPct = clamp((berlinClock.minutesOfDay / 1440) * 100, 1, 99);
  const reserveTargetLinePct = clamp(
    (permanentReserveEuro / Math.max(1, barSeries.maxVal)) * 100,
    0,
    100
  );

  return (
    <MobileZoneProvider tabKey="einstieg" zones={EINSTIEG_MOBILE_ZONES}>
    <div className="space-y-6">
      <MobileZoneJumpBar
        ariaLabel="Abschnitte im Bereich Einstieg"
        zones={EINSTIEG_MOBILE_ZONES}
      />

      <MobileZonePanel zoneId="einstieg-zone-1" className="space-y-4 lg:space-y-6 pb-4 lg:pb-0 print:pb-0">
      {/* ================= ZONE 1: VERGLEICH & PLAN (EINZIGES 2-SPALTEN-GRID!) ================= */}
      <ZoneDivider id="einstieg-zone-1" label="01 · Vergleich & Plan" />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[340px_1fr] xl:gap-5 xl:items-stretch">
        {/* Karte A: Startkapital & Rhythmus (Desktop Reihe 1, links) */}
        <div className={`wb-card ${SURFACE_CONTROL} p-4 space-y-3 min-w-0 xl:order-1 xl:col-start-1 xl:row-start-1 flex flex-col`}>
            <div className="border-b border-white/10 pb-2.5">
              <h3 className="wb-print-ink font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
                Startkapital &amp; Rhythmus
              </h3>
              <p className="wb-print-muted text-[10.5px] text-[#efe7dd]/65 tabular-nums">
                Notgroschen ({formatEuro(wealthAgg.currentNotgroschenEuro)}) bleibt geschützt.
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                Startkapital
              </p>
              {/* Mobil (< lg): 1 kompaktes QuietSelect */}
              <div className="lg:hidden">
                <QuietSelect
                  ariaLabel="Startkapital"
                  sheetTitle="Startkapital-Quelle"
                  value={entrySourceMode}
                  onChange={(val) => onChangeSourceMode(val as EntrySourceMode)}
                  options={[
                    { value: 'reserve', label: `Inv.-Reserve · ${formatEuro(reserveTotal)}` },
                    { value: 'custom', label: `Eigener Betrag · ${formatEuro(entryCustomAmount)}` },
                    { value: 'withoutEmergency', label: `Ohne Notgroschen · ${formatEuro(withoutEmergencyTotal)}` },
                  ]}
                  className="w-full"
                />
              </div>
              {/* Desktop (lg+): unverändert */}
              <div className="hidden lg:grid grid-cols-2 xl:grid-cols-1 gap-1.5">
                {(
                  [
                    { id: 'reserve', label: 'Inv.-Reserve', value: reserveTotal },
                    { id: 'custom', label: 'Eigener Betrag', value: entryCustomAmount },
                    { id: 'withoutEmergency', label: 'Ohne Notgroschen', value: withoutEmergencyTotal },
                  ] as { id: EntrySourceMode; label: string; value: number }[]
                ).map((opt, idx) => {
                  const active = entrySourceMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeSourceMode(opt.id)}
                      className={`flex min-h-[42px] xl:min-h-[38px] w-full flex-col xl:flex-row items-start xl:items-center justify-center xl:justify-between gap-0.5 xl:gap-2 rounded-xl border px-2.5 xl:px-3 py-1.5 text-[11.5px] xl:text-xs transition cursor-pointer tabular-nums ${
                        idx === 2 ? 'col-span-2 xl:col-span-1 flex-row items-center justify-between' : ''
                      } ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd] font-semibold'
                          : 'border-white/10 bg-[#100f0e] text-[#efe7dd]/75 hover:border-[#e0937a]/40'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      <span className={`whitespace-nowrap ${active ? 'text-[#e0937a]' : 'text-[#efe7dd]/55'}`}>
                        {formatEuro(opt.value)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {entrySourceMode === 'custom' && (
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Eigener Startbetrag in Euro"
                  value={formatThousandInt(entryCustomAmount)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    onChangeCustomAmount(digits === '' ? 0 : Number(digits));
                  }}
                  className="min-h-[44px] xl:min-h-[40px] w-full rounded-xl border border-[#e0937a]/45 bg-[#0e0d0c] pl-3 pr-8 text-sm font-semibold text-[#e0937a] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-[#efe7dd]/60">
                  €
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onChangeIncludeMonthlySavings(!entryIncludeMonthlySavings)}
              className={`wb-no-print flex min-h-[44px] xl:min-h-[38px] w-full items-center gap-2.5 rounded-xl border px-3 py-1.5 text-left text-[11.5px] transition cursor-pointer ${
                entryIncludeMonthlySavings
                  ? 'border-[#e0937a]/55 bg-[#e0937a]/10 text-[#efe7dd]'
                  : 'border-white/10 bg-[#100f0e] text-[#efe7dd]/75 hover:border-white/25'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                  entryIncludeMonthlySavings
                    ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                    : 'border-[#e0937a]/45 bg-[#141414]'
                }`}
              >
                {entryIncludeMonthlySavings && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
              <span className="tabular-nums truncate">
                + Sparrate ({formatEuro(monthlySavings)}/Mt.)
              </span>
            </button>

            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                Dauer
              </p>
              <div className="grid grid-cols-5 gap-1">
                {(['sofort', '3', '6', '12', '24'] as EntryDuration[]).map((dur) => {
                  const active = entryDuration === dur;
                  return (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => onChangeDuration(dur)}
                      className={`min-h-[42px] xl:min-h-[34px] rounded-lg border px-1 text-[12px] xl:text-[10.5px] font-medium transition cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a] text-[#141414] font-bold'
                          : 'border-white/10 bg-[#100f0e] text-[#efe7dd]/75 hover:border-[#e0937a]/45'
                      }`}
                    >
                      {dur === 'sofort' ? 'Sofort' : `${dur}M`}
                    </button>
                  );
                })}
              </div>
            </div>

            {entryDuration !== 'sofort' && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Rhythmus ({trancheCount} Tranchen)
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'monthly', label: 'Monatlich' },
                      { id: 'biweekly', label: '2 Wochen' },
                      { id: 'quarterly', label: 'Quartal' },
                    ] as { id: EntryCadence; label: string }[]
                  ).map((cad) => {
                    const active = entryCadence === cad.id;
                    return (
                      <button
                        key={cad.id}
                        type="button"
                        onClick={() => onChangeCadence(cad.id)}
                        className={`min-h-[44px] xl:min-h-[32px] rounded-lg border px-1.5 text-[10.5px] font-medium transition cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                            : 'border-white/10 bg-[#100f0e] text-[#efe7dd]/70 hover:border-[#e0937a]/40'
                        }`}
                      >
                        {cad.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reserve & Parkzins: Mobil (< lg) eingeklappt hinter 1 Zeile, Desktop unverändert */}
            <div className="border-t border-white/10 pt-2">
              <button
                type="button"
                aria-expanded={reserveOpenMobile}
                onClick={() => setReserveOpenMobile((prev) => !prev)}
                className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
              >
                <span className="min-w-0 truncate text-[12px] text-[#efe7dd]/80 tabular-nums">
                  <strong className="font-semibold text-[#efe7dd]">Reserve &amp; Parkzins</strong>
                  <span className="text-[#efe7dd]/55">
                    {' '}· {safeParkPct}&nbsp;% · {String(entryReserveRate).replace('.', ',')}&nbsp;% (ca.&nbsp;{formatEuro(estimatedEntryInterest)})
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                    reserveOpenMobile ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div className={`${reserveOpenMobile ? 'block pt-2 space-y-2.5' : 'hidden lg:block lg:space-y-2.5 print:block print:space-y-2.5'}`}>
                <div className="space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-[#efe7dd]/80 font-medium min-w-0">
                        <span className="truncate">Dauerhaft als Reserve</span>
                        <InfoTooltip
                          title="Dauerhaft als Reserve behalten"
                          text="Dieser Teil wird bewusst nicht investiert und bleibt für Chancen oder spätere Ausgaben geparkt."
                        />
                      </span>
                      <span className="font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                        {safeParkPct} %
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={5}
                      value={safeParkPct}
                      onChange={(e) => onChangeParkReservePct(Number(e.target.value))}
                      className="wb-slider mt-1.5"
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${safeParkPct * 2}%, #222222 ${safeParkPct * 2}%, #222222 100%)`,
                      }}
                    />
                    <p className="mt-1 text-[10px] text-[#efe7dd]/55 tabular-nums">
                      Reserve: <strong className="text-[#efe7dd]">{formatEuro(permanentReserveEuro)}</strong> · Investierbar: <strong className="text-[#e0937a]">{formatEuro(investableBaseEuro)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-[#efe7dd]/75">
                      <span>Parkzins p. a.</span>
                      <InfoTooltip
                        title="Parkzins p. a."
                        text="Trag hier den Zins ein, den deine Bank auf der gewählten Reserve aktuell zahlt."
                      />
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[0, 1.5, 2.5].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => onChangeReserveRate(rate)}
                          className={`min-h-[30px] rounded-md border px-2 text-[10px] font-medium tabular-nums transition cursor-pointer whitespace-nowrap ${
                            Math.abs(entryReserveRate - rate) < 0.05
                              ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                              : 'border-white/10 bg-[#100f0e] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          {String(rate).replace('.', ',')} %
                        </button>
                      ))}
                      <div className="relative w-[84px] shrink-0">
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          max={15}
                          aria-label="Parkzins in Prozent pro Jahr"
                          value={entryReserveRate}
                          onChange={(e) => onChangeReserveRate(clamp(Number(e.target.value) || 0, 0, 15))}
                          className="wb-unit-input min-h-[34px] xl:min-h-[30px] w-full rounded-md border border-white/15 bg-[#0e0d0c] pl-2 pr-7 text-[11.5px] font-semibold text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[10px] text-[#efe7dd]/55">
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#100f0e] px-3 py-2.5 text-[10.5px] text-[#efe7dd]/75 space-y-0.5">
                  <div className="flex items-center justify-between gap-2 tabular-nums">
                    <span>Geschätzter Parkzins (vor Steuern)</span>
                    <strong className="text-[#efe7dd] whitespace-nowrap">
                      ca. {formatEuro(estimatedEntryInterest)}
                    </strong>
                  </div>
                  <p className="text-[10px] text-[#efe7dd]/50">
                    für die wartenden Tranchen &amp; Reserve in der Einstiegsphase
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Karte B: Aufteilung je Tranche (Desktop Reihe 2, links — bündig mit Kapital-Überführung) */}
          <div className={`wb-card ${SURFACE_CONTROL} px-4 py-2.5 lg:p-4 space-y-0 lg:space-y-3 min-w-0 xl:order-3 xl:col-start-1 xl:row-start-2 flex flex-col`}>
            <button
              type="button"
              aria-expanded={allocOpenMobile}
              onClick={() => setAllocOpenMobile((prev) => !prev)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
            >
              <span className="min-w-0 truncate text-[12.5px] font-semibold text-[#efe7dd] tabular-nums">
                Aufteilung je Tranche{' '}
                <span className="font-normal text-[#efe7dd]/60">
                  · {formatEuro(basePerTranche)} ({activeTrancheParts.length} Pos.)
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                  allocOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className="hidden lg:flex print:flex items-baseline justify-between gap-2 border-b border-white/10 pb-2">
              <h3 className="wb-print-ink font-serif-elegant text-base font-semibold text-[#efe7dd]">
                Aufteilung je Tranche
              </h3>
              <span className="text-xs font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                {formatEuro(basePerTranche)}
              </span>
            </div>

            <div className={`${allocOpenMobile ? 'block pt-2.5 border-t border-white/10 space-y-2.5' : 'hidden lg:block lg:space-y-3 print:block print:space-y-3'}`}>
            <div className="divide-y divide-white/[0.06] lg:divide-y-0 lg:space-y-2.5">
              {trancheParts.map((part) => {
                const isLastActive = part.active && activeSet.size <= 1;
                return (
                  <div key={part.id} className="py-1.5 lg:py-0 lg:space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <button
                        type="button"
                        disabled={isLastActive}
                        title={
                          isLastActive
                            ? 'Mindestens eine Anlageklasse muss für die Tranchen-Verteilung aktiv bleiben'
                            : undefined
                        }
                        onClick={() => handleToggleAssetGroup(part.group)}
                        aria-label={`${part.shortLabel} in Tranchen einbeziehen`}
                        className={`flex min-h-[34px] items-center gap-2 min-w-0 text-left bg-transparent border-0 p-0 ${
                          isLastActive ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            part.active
                              ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                              : 'border-white/25 bg-[#0b0b0b]'
                          }`}
                        >
                          {part.active && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: part.color,
                            opacity: part.active ? 1 : 0.35,
                          }}
                        />
                        <span
                          className={`truncate ${
                            part.active ? 'text-[#efe7dd]/90 font-medium' : 'text-[#efe7dd]/40 line-through'
                          }`}
                        >
                          <span className="lg:hidden">{part.detailLabel}</span>
                          <span className="hidden lg:inline">{part.shortLabel}</span>
                        </span>
                      </button>
                      <span
                        className={`whitespace-nowrap font-semibold ${
                          part.active ? 'text-[#efe7dd]' : 'text-[#efe7dd]/35'
                        }`}
                      >
                        {formatEuro(part.amount)}{' '}
                        <span className="text-[10px] font-normal text-[#efe7dd]/50">
                          ({formatPercent(part.pct, 0)})
                        </span>
                      </span>
                    </div>
                    <div className="hidden lg:block h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${clamp(part.pct, 0, 100)}%`,
                          backgroundColor: part.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {hasSmallActivePart && (
              <div className={`rounded-xl border px-3 py-2.5 text-[10.5px] leading-snug space-y-2 ${STATUS_HINT.box}`}>
                <div className="flex items-start gap-1.5">
                  <p className="flex-1 text-[#efe7dd]/90">
                    Beträge unter 500 € lohnen sich meist eher als Sparplan statt per Einzelorder.
                  </p>
                  <InfoTooltip
                    title="Sparplan vs. Einzelorder"
                    text="Fixe Ordergebühren von z. B. 4,95 € machen bei 27 € sofort über 18 % Kosten aus. Ein günstiger oder kostenloser Sparplan spart diese Hürde."
                  />
                </div>
                {hasEtfCandidate && activeSet.size > 1 && (
                  <button
                    type="button"
                    onClick={() => onChangeActiveGroups(['etfs'])}
                    className={`wb-no-print inline-flex min-h-[36px] items-center rounded-lg border px-2.5 text-[10.5px] font-semibold transition cursor-pointer hover:bg-[#d8a47f]/20 ${STATUS_HINT.pill}`}
                  >
                    Nur ETFs aktivieren
                  </button>
                )}
              </div>
            )}

            <p className="text-[10px] text-[#efe7dd]/45 leading-snug">
              Änderungen gelten nur für diesen Einstiegsplan – dein Fundament bleibt unverändert.
            </p>
            </div>
          </div>

          {/* Analyse-Bühne: Sofort vs. Tranchen vs. Warten (Desktop Reihe 1, rechts) */}
          <div id="einstieg-chart-stage" className={`wb-card ${SURFACE_STAGE} scroll-mt-24 p-4 sm:p-6 space-y-3.5 sm:space-y-4 min-w-0 xl:order-2 xl:col-start-2 xl:row-start-1 flex flex-col`}>
            <div className="space-y-2.5 sm:space-y-3">
              <div className="w-full min-w-0">
                <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                  Sofort vs. Tranchen vs. Warten
                </h3>
                <p className="wb-print-muted mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#efe7dd]/65 tabular-nums">
                  <span className="whitespace-nowrap">Basis: {formatEuro(investableBaseEuro)} investiert</span>
                  <span>+</span>
                  <span className="whitespace-nowrap">{formatEuro(permanentReserveEuro)} Dauer-Reserve</span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">{formatPercent(equityAnnualPct, 1, 1)} Depot</span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">{formatPercent(parkRateAnnual, 1, 1)} Parkzins</span>
                  {entryShowRealValue && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="whitespace-nowrap">Kaufkraft</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* 4 Szenario-Pills (immer direkt sichtbar) */}
            <div className="wb-no-print flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'calm', label: 'Ruhiger Markt' },
                  { id: 'crash20', label: 'Crash −20 % (M2)' },
                  { id: 'crash35', label: 'Crash −35 % (M3)' },
                  { id: 'drawdown', label: 'Rückgang M2–M10' },
                ] as { id: EntryShockScenario; label: string }[]
              ).map((sc) => {
                const active = entryShockScenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onChangeShockScenario(sc.id)}
                    className={`min-h-[38px] sm:min-h-[34px] rounded-full border px-2.5 sm:px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd] font-semibold'
                        : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>

            {/* Chart-Optionen Toggle (nur Mobil < lg) */}
            <button
              type="button"
              aria-expanded={chartOptsOpenMobile}
              onClick={() => setChartOptsOpenMobile((prev) => !prev)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#0d0d0d]/90 px-3 py-1.5 text-[11.5px] font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/40 transition cursor-pointer"
            >
              <span className="truncate">
                <strong className="font-semibold text-[#e0937a]">Chart-Optionen</strong>
                <span className="text-[#efe7dd]/55 tabular-nums">
                  {' '}· {entryYAxisMode === 'detail' ? 'Detail' : 'ab 0 €'} · {simHorizonMonths === 36 ? '3 J.' : '5 J.'} · {formatFeeLabel(entryOrderFee)}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
                  chartOptsOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={`${chartOptsOpenMobile ? 'space-y-2.5' : 'hidden lg:block lg:space-y-2.5 print:block print:space-y-2.5'}`}>
              <div className="wb-no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[10.5px] border-t border-white/[0.06] pt-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[#efe7dd]/50">
                    <span>Achse:</span>
                    <InfoTooltip
                      title="Achse: Detail | ab 0 €"
                      text="‚Detail‘ zoomt auf den Wertebereich der Kurven, damit Unterschiede klar sichtbar sind. ‚ab 0 €‘ zeigt das volle Gesamtbild von null an."
                    />
                  </span>
                  {(['detail', 'zero'] as EntryYAxisMode[]).map((ym) => (
                    <button
                      key={ym}
                      type="button"
                      onClick={() => onChangeYAxisMode(ym)}
                      className={`min-h-[38px] rounded-full border px-2.5 font-semibold transition cursor-pointer whitespace-nowrap ${
                        entryYAxisMode === ym
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {ym === 'detail' ? 'Detail' : 'ab 0 €'}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[#efe7dd]/50">
                    <span>Ausblick:</span>
                    <InfoTooltip
                      title="Ausblick: 3 J. | 5 J."
                      text="Deine Einstiegsdauer legt fest, wie schnell investiert wird. Der Ausblick zeigt, wie sich Sofortanlage, Tranchenplan und Warten danach weiterentwickeln."
                    />
                  </span>
                  {([36, 60] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setSimHorizonMonths(h)}
                      className={`min-h-[38px] rounded-full border px-2.5 font-semibold transition cursor-pointer whitespace-nowrap tabular-nums ${
                        simHorizonMonths === h
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/60 hover:text-[#efe7dd]'
                      }`}
                    >
                      {h === 36 ? '3 J.' : '5 J.'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Realitäts-Regler: Kaufkraft & Ordergebühr + Tooltips */}
              <div className="wb-no-print rounded-xl border border-white/[0.08] bg-[#0d0d0d]/90 px-3 py-2 text-[11px] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeShowRealValue(!entryShowRealValue)}
                      className="inline-flex min-h-[36px] items-center gap-2 text-left cursor-pointer bg-transparent border-0"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                          entryShowRealValue
                            ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                            : 'border-white/25 bg-[#141414]'
                        }`}
                      >
                        {entryShowRealValue && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span className={entryShowRealValue ? 'text-[#efe7dd] font-semibold' : 'text-[#efe7dd]/70'}>
                        Kaufkraft (ca. 2 % Inflation)
                      </span>
                    </button>
                    <InfoTooltip
                      title="Kaufkraft (ca. 2 % Inflation)"
                      text="Rechnet alle Kurven in heutige Kaufkraft um. So siehst du ehrlich, was uninvestiertes Geld durch Preissteigerung real verliert."
                    />
                  </div>

                  <div className="w-full lg:w-auto flex flex-col lg:flex-row lg:items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[#efe7dd]/55 whitespace-nowrap">
                      <span>Ordergebühr / Kauf:</span>
                      <InfoTooltip
                        title="Ordergebühr / Kauf"
                        text="Was dein Broker pro Einzelorder berechnet. Bei vielen Tranchen und mehreren Assets summieren sich Gebühren spürbar."
                      />
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 lg:flex lg:items-center">
                    {[0, 1, 4.95].map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => onChangeOrderFee(fee)}
                        className={`min-h-[38px] lg:min-h-[34px] rounded-lg border px-2 text-[10.5px] font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                          Math.abs(entryOrderFee - fee) < 0.01
                            ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                            : 'border-white/10 bg-[#141414] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                        }`}
                      >
                        {formatFeeLabel(fee)}
                      </button>
                    ))}
                    </div>
                  </div>
                </div>

                {feePerOrder > 0 && (
                  <p className="border-t border-white/[0.06] pt-1.5 text-[10px] text-[#efe7dd]/55 tabular-nums">
                    Tranchen: {tranchesOrderCount} Käufe = {formatEuro(tranchesTotalFees)} · Sofort: {lumpSumOrderCount} {lumpSumOrderCount === 1 ? 'Kauf' : 'Käufe'} = {formatEuro(lumpSumTotalFees)}
                  </p>
                )}
              </div>
            </div>

            {/* Hover-/Tap-Detailzeile */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0b0b0b] px-3.5 py-2 text-[11px] tabular-nums">
              <span className="font-semibold text-[#efe7dd]">
                Monat {activeSimPoint.month}
                {activeSimPoint.month === simHorizonMonths ? ' (Ende)' : ''}
                {entryYAxisMode === 'detail' && simData.minY > 0 && (
                  <span className="ml-2 rounded bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] font-normal text-[#efe7dd]/55">
                    Ausschnitt
                  </span>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]">
                  <span className="h-2 w-2 rounded-full bg-[#efe7dd]" />
                  Sofort: <strong>{formatEuro(activeSimPoint.lumpSum)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                  <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                  Tranchen: <strong>{formatEuro(activeSimPoint.tranchesVal)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#a89b8d]">
                  <span className="h-2 w-2 rounded-full bg-[#a89b8d]" />
                  Warten: <strong>{formatEuro(activeSimPoint.waitVal)}</strong>
                </span>
              </div>
            </div>

            {/* 3-Linien-SVG mit Start-Referenzlinie & vertikalem Einstiegs-Marker */}
            <div className="flex items-stretch gap-2 lg:gap-3.5">
              <div className="relative flex flex-col justify-between py-0.5 text-right text-[10px] text-[#efe7dd]/50 tabular-nums w-14 shrink-0">
                {zeroModeTicks ? (
                  zeroModeTicks.map((tv) => (
                    <span
                      key={tv}
                      className="absolute right-0 -translate-y-1/2 whitespace-nowrap leading-none"
                      style={{ top: `${clamp((1 - tv / Math.max(1, simData.maxY)) * 100, 0, 100)}%` }}
                    >
                      {formatAxisK(tv)}
                    </span>
                  ))
                ) : (
                  <>
                    <span>{formatAxisK(simData.maxY)}</span>
                    <span>{formatAxisK((simData.maxY + simData.minY) / 2)}</span>
                    <span>{formatAxisK(simData.minY)}</span>
                  </>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="relative h-48 sm:h-56 w-full touch-pan-y"
                  onMouseLeave={() => setHoveredSimMonth(null)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const frac = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
                    setHoveredSimMonth(Math.round(frac * simHorizonMonths));
                  }}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const frac = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
                    setHoveredSimMonth(Math.round(frac * simHorizonMonths));
                  }}
                >
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="h-full w-full"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="Vergleich Sofort investiert vs. Tranchenplan vs. Warten"
                  >
                    {entryYAxisMode === 'zero' && (
                      <defs>
                        <linearGradient id="einstiegZeroGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#e0937a" stopOpacity="0.14" />
                          <stop offset="100%" stopColor="#e0937a" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                    )}
                    {zeroModeTicks ? (
                      zeroModeTicks.map((tv) => {
                        const gy = toY(tv);
                        const isZero = tv === 0;
                        return (
                          <line
                            key={tv}
                            x1="0"
                            y1={gy}
                            x2={svgW}
                            y2={gy}
                            stroke={isZero ? 'rgba(239,231,221,0.14)' : 'rgba(239,231,221,0.06)'}
                            strokeDasharray={isZero ? undefined : '4 4'}
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })
                    ) : (
                      <>
                        <line x1="0" y1="0" x2={svgW} y2="0" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                        <line x1="0" y1={svgH / 2} x2={svgW} y2={svgH / 2} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                        <line x1="0" y1={svgH} x2={svgW} y2={svgH} stroke="rgba(255,255,255,0.1)" vectorEffect="non-scaling-stroke" />
                      </>
                    )}
                    {entryYAxisMode === 'zero' && tranchesZeroAreaPath && (
                      <path d={tranchesZeroAreaPath} fill="url(#einstiegZeroGrad)" />
                    )}
                    <path d={diffAreaPath} fill="rgba(224,147,122,0.12)" />
                    <path
                      d={makePath((p) => p.waitVal)}
                      fill="none"
                      stroke="#a89b8d"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={makePath((p) => p.lumpSum)}
                      fill="none"
                      stroke="#efe7dd"
                      strokeWidth="2.2"
                      strokeOpacity="0.92"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={makePath((p) => p.tranchesVal)}
                      fill="none"
                      stroke="#e0937a"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  {/* 3 saubere Endpunkte rechts (perfekt rund, da HTML statt gestrecktes SVG) */}
                  {[
                    { val: simData.end.waitVal, cls: 'bg-[#a89b8d]' },
                    { val: simData.end.lumpSum, cls: 'bg-[#efe7dd]' },
                    { val: simData.end.tranchesVal, cls: 'bg-[#e0937a]' },
                  ].map((pt, idx) => (
                    <span
                      key={idx}
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-0 h-1.5 w-1.5 translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#121010] ${pt.cls}`}
                      style={{
                        top: `${clamp((1 - (pt.val - simData.minY) / simData.spanY) * 100, 0, 100)}%`,
                      }}
                    />
                  ))}

                  {/* Horizontale Startkapital-Referenzlinie */}
                  {startRefPct !== null && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#efe7dd]/25"
                      style={{ top: `${startRefPct}%` }}
                    >
                      <span
                        className={`absolute left-2 ${
                          startRefPct <= 22 ? 'top-1.5' : 'bottom-1.5'
                        } rounded border border-[#efe7dd]/15 bg-[#121010]/90 px-1.5 py-0.5 text-[9.5px] font-medium text-[#efe7dd]/80 tabular-nums whitespace-nowrap`}
                      >
                        Start: {formatEuro(startSumEuro)}
                      </span>
                    </div>
                  )}

                  {/* Vertikaler Einstiegs-Marker */}
                  {showEntryFinishMarker && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#e0937a]/45"
                      style={{ left: `${entryFinishPct}%` }}
                    >
                      <span className="absolute top-1 left-1.5 rounded border border-[#e0937a]/30 bg-[#181311]/95 px-1.5 py-0.5 text-[9px] font-semibold text-[#e0937a] whitespace-nowrap">
                        Einstieg fertig (M{durationMonths})
                      </span>
                    </div>
                  )}

                  {hoveredSimMonth !== null && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 w-px bg-[#e0937a]/65"
                      style={{ left: `${(hoveredSimMonth / simHorizonMonths) * 100}%` }}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-[#efe7dd]/50 tabular-nums">
                  <span className="lg:pl-1">Start</span>
                  <span>{simHorizonMonths === 36 ? '1,5 J.' : '2,5 J.'}</span>
                  <span>{simHorizonMonths === 36 ? '3 J.' : '5 J.'}</span>
                </div>
              </div>
            </div>

            {/* 3 Ergebnis-Kacheln: Mobil (< lg) kompakte 1-Zeilen-grid-cols-3, Desktop unverändert */}
            <div className="grid grid-cols-3 gap-1.5 lg:hidden">
              <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0c0c] p-2.5 min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight truncate">
                  Sofort
                </p>
                <p className="mt-0.5 font-serif-elegant text-[14px] font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                  {formatEuro(simData.end.lumpSum)}
                </p>
              </div>
              <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.07] p-2.5 min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-[#e0937a] leading-tight truncate">
                  Tranchen
                </p>
                <p className="mt-0.5 font-serif-elegant text-[14px] font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                  {formatEuro(simData.end.tranchesVal)}
                </p>
                <p
                  className={`mt-0.5 text-[9.5px] font-medium tabular-nums whitespace-nowrap leading-none ${
                    diffTranchesVsLump >= 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/60'
                  }`}
                >
                  {diffTranchesVsLump >= 0 ? '+' : '−'}
                  {formatEuro(Math.abs(diffTranchesVsLump))}
                </p>
              </div>
              <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0c0c] p-2.5 min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight truncate">
                  vs. Warten
                </p>
                <p
                  className={`mt-0.5 font-serif-elegant text-[14px] font-bold tabular-nums whitespace-nowrap ${
                    diffTranchesVsWait >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                  }`}
                >
                  {diffTranchesVsWait >= 0 ? '+' : '−'}
                  {formatEuro(Math.abs(diffTranchesVsWait))}
                </p>
              </div>
            </div>

            <div className="hidden lg:grid grid-cols-3 gap-2.5">
              <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0c0c] p-2.5 sm:p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight">
                  Sofort investiert
                </p>
                <p className="mt-0.5 font-serif-elegant text-[16px] sm:text-lg font-bold text-[#efe7dd] tabular-nums whitespace-nowrap">
                  {formatEuro(simData.end.lumpSum)}
                </p>
                {feePerOrder > 0 && (
                  <p className="mt-0.5 text-[10px] text-[#efe7dd]/50 tabular-nums">
                    Gebühren: ca. {formatEuro(lumpSumTotalFees)}
                  </p>
                )}
              </div>
              <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/[0.07] p-2.5 sm:p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#e0937a] leading-tight">
                  Dein Tranchenplan
                </p>
                <p className="mt-0.5 font-serif-elegant text-[16px] sm:text-lg font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                  {formatEuro(simData.end.tranchesVal)}
                </p>
                <p
                  className={`mt-0.5 text-[10px] font-medium tabular-nums whitespace-nowrap ${
                    diffTranchesVsLump >= 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/65'
                  }`}
                >
                  vs. Sofort: {diffTranchesVsLump >= 0 ? '+' : '−'}
                  {formatEuro(Math.abs(diffTranchesVsLump))}
                </p>
              </div>
              <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0c0c] p-2.5 sm:p-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-[#efe7dd]/60 leading-tight">
                    Vorsprung vs. Warten
                  </p>
                </div>
                <p
                  className={`mt-0.5 font-serif-elegant text-[16px] sm:text-lg font-bold tabular-nums whitespace-nowrap ${
                    diffTranchesVsWait >= 0 ? STATUS_POSITIVE.text : STATUS_CAUTION.text
                  }`}
                >
                  {diffTranchesVsWait >= 0 ? '+' : '−'}
                  {formatEuro(Math.abs(diffTranchesVsWait))}
                </p>
                {entryShowRealValue && (
                  <p className="mt-0.5 text-[10px] text-[#efe7dd]/55">Kaufkraft heute</p>
                )}
              </div>
            </div>

            <p className="rounded-xl border border-white/[0.08] bg-[#0b0a0a] px-3.5 py-2.5 text-[11.5px] text-[#efe7dd]/80 leading-relaxed">
              {insightSentence}
            </p>
          </div>

          {/* Zweit-Grafik: Kapital-Überführung (Desktop Reihe 2, rechts — bündig mit Aufteilung je Tranche) */}
          <div className={`wb-card ${SURFACE_DATA} px-4 py-2.5 lg:p-6 space-y-0 lg:space-y-4 min-w-0 xl:order-4 xl:col-start-2 xl:row-start-2 flex flex-col`}>
            <button
              type="button"
              aria-expanded={transferOpenMobile}
              onClick={() => setTransferOpenMobile((prev) => !prev)}
              className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
            >
              <span className="min-w-0 text-[12.5px] font-semibold text-[#efe7dd] whitespace-nowrap">
                Kapital-Überführung{' '}
                <span className="font-normal text-[#efe7dd]/60 tabular-nums">
                  ({barSeries.bars.length} Mon.)
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                  transferOpenMobile ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={`${transferOpenMobile ? 'block pt-2.5 border-t border-white/10 space-y-3.5' : 'hidden lg:block lg:space-y-4 print:block print:space-y-4'}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="wb-print-ink hidden lg:block print:block font-serif-elegant text-lg font-semibold text-[#efe7dd]">
                Kapital-Überführung
              </h3>
              {/* Mobile kurze Ticker-Legende */}
              <div className="flex lg:hidden flex-wrap items-center gap-x-3 gap-y-1.5 text-[10.5px] text-[#efe7dd]/75">
                {activeTrancheParts.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: p.color }} />
                    {p.compactLabel}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-[#574d45] border border-white/15" />
                  Wartend
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm border-t-2 border-t-[#b8a898] border border-white/20"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(-45deg, #2f2924, #2f2924 2px, #473d35 2px, #473d35 4px)',
                    }}
                  />
                  Reserve
                </span>
              </div>
              {/* Desktop Legende */}
              <div className="hidden lg:flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#efe7dd]/75">
                {activeTrancheParts.map((p) => (
                  <span key={p.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
                    {p.shortLabel}
                  </span>
                ))}
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#574d45] border border-white/15" /> Wartend
                </span>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="h-2.5 w-2.5 rounded-sm border-t-2 border-t-[#b8a898] border border-white/25"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(-45deg, #2f2924, #2f2924 2px, #473d35 2px, #473d35 4px)',
                    }}
                  />
                  <span>Dauer-Reserve</span>
                  <InfoTooltip
                    title="Dauer-Reserve"
                    text="Dieser Anteil bleibt gemäß deinem Schieberegler bewusst geparkt und wird nicht automatisch investiert."
                  />
                </span>
              </div>
            </div>

            <div className="flex items-stretch gap-2">
              <div className="flex flex-col justify-between py-0.5 text-right text-[10px] text-[#efe7dd]/50 tabular-nums w-14 shrink-0">
                <span>{formatAxisK(barSeries.maxVal)}</span>
                <span>{formatAxisK(barSeries.maxVal / 2)}</span>
                <span>0 €</span>
              </div>
              <div
                className="relative flex flex-1 items-end gap-1 sm:gap-1.5 h-36 sm:h-44 border-b border-white/10 pt-2"
                onMouseLeave={() => setHoveredBarIdx(null)}
              >
                {permanentReserveEuro > 0 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#efe7dd]/30"
                    style={{ bottom: `${reserveTargetLinePct}%` }}
                  />
                )}
                {barSeries.bars.map((bar, idx) => {
                  const denom = Math.max(1, barSeries.maxVal);
                  const hWait = (bar.waiting / denom) * 100;
                  const hRes = (bar.reserve / denom) * 100;
                  const isActive = activeBar?.label === bar.label;
                  return (
                    <button
                      key={bar.label}
                      type="button"
                      aria-label={`${bar.label}: ${formatEuro(bar.invested)} investiert`}
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onClick={() => setHoveredBarIdx(idx)}
                      className={`flex h-full flex-1 flex-col justify-end rounded-t-sm transition-opacity cursor-pointer bg-transparent border-0 p-0 ${
                        hoveredBarIdx !== null && !isActive ? 'opacity-50' : 'opacity-100'
                      }`}
                    >
                      <div
                        className={`flex w-full flex-col justify-end overflow-hidden rounded-t-sm h-full ${
                          isActive ? 'ring-1 ring-[#f3c1ae]/60' : ''
                        }`}
                      >
                        {hWait > 0 && (
                          <div className="w-full bg-[#574d45]" style={{ height: `${hWait}%` }} />
                        )}
                        {activeTrancheParts.map((p) => {
                          const segPct = ((bar.invested * (p.pct / 100)) / denom) * 100;
                          if (segPct <= 0) return null;
                          return (
                            <div
                              key={p.id}
                              className="w-full"
                              style={{ height: `${segPct}%`, backgroundColor: p.color }}
                            />
                          );
                        })}
                        {hRes > 0 && (
                          <div
                            className="w-full border-t-2 border-t-[#b8a898]/85"
                            style={{
                              height: `${hRes}%`,
                              backgroundImage:
                                'repeating-linear-gradient(-45deg, #2f2924, #2f2924 3px, #443a33 3px, #443a33 6px)',
                            }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-between pl-16 text-[10px] text-[#efe7dd]/50 tabular-nums">
              <span>{barSeries.bars[0]?.label}</span>
              {barSeries.bars.length > 2 && (
                <span>{barSeries.bars[Math.floor(barSeries.bars.length / 2)]?.label}</span>
              )}
              <span>{barSeries.bars[barSeries.bars.length - 1]?.label}</span>
            </div>

            {activeBar && (() => {
              const activeBarAllocated = distributeEuroAmounts(
                activeBar.invested,
                candidateAssets
                  .filter((c) => activeSet.has(c.group))
                  .map((c) => ({ id: c.id, weight: c.baseAmount }))
              );
              return (
              <div className="wb-print-bg-soft min-h-[68px] rounded-xl border border-white/[0.08] bg-[#100f0e] px-3.5 py-2.5 space-y-2 text-[11px] tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#efe7dd]">
                    {activeBar.label}{' '}
                    <span className="font-normal text-[#efe7dd]/55">(Monat {activeBar.index})</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="lg:hidden text-[9.5px] text-[#efe7dd]/45 whitespace-nowrap">
                      Monat antippen
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10.5px] font-bold text-[#e0937a] whitespace-nowrap">
                      <span>Investitionsgrad: {formatPercent(activeBar.investedPct, 0)}</span>
                      <InfoTooltip
                        title="Investitionsgrad"
                        text="Zeigt, wie viel Prozent des investierbaren Betrags schon im Markt liegt – deine Dauer-Reserve wird dabei nicht mitgezählt."
                      />
                    </span>
                  </div>
                </div>
                {/* Mobile 1-Zeilen-Liste */}
                <div className="lg:hidden space-y-1">
                  {activeTrancheParts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-[#efe7dd]/80">
                      <span className="inline-flex items-center gap-2 min-w-0 truncate">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="truncate">{p.detailLabel}</span>
                      </span>
                      <strong className="shrink-0 text-[#efe7dd] font-semibold">
                        {formatEuro(activeBarAllocated[p.id] ?? 0)}
                      </strong>
                    </div>
                  ))}
                  <div className="border-t border-white/[0.07] pt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[#efe7dd]/75">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#574d45] border border-white/15" />
                        Wartend
                      </span>
                      <strong className="shrink-0 text-[#efe7dd]">{formatEuro(activeBar.waiting)}</strong>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[#efe7dd]/75">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/20 border-t-2 border-t-[#b8a898]"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(-45deg, #2f2924, #2f2924 2px, #473d35 2px, #473d35 4px)',
                          }}
                        />
                        Dauer-Reserve
                      </span>
                      <strong className="shrink-0 text-[#efe7dd]">{formatEuro(activeBar.reserve)}</strong>
                    </div>
                  </div>
                </div>
                {/* Desktop unverändert */}
                <div className="hidden lg:flex flex-wrap gap-x-4 gap-y-1 text-[#efe7dd]/75">
                  {activeTrancheParts.map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                      {p.shortLabel}:{' '}
                      <strong className="text-[#efe7dd]">
                        {formatEuro(activeBarAllocated[p.id] ?? 0)}
                      </strong>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-[#574d45] border border-white/20" />
                    Wartend: <strong className="text-[#efe7dd]">{formatEuro(activeBar.waiting)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span
                      className="h-2 w-2 rounded-full border border-[#b8a898]/70"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(-45deg, #2f2924, #2f2924 2px, #473d35 2px, #473d35 4px)',
                      }}
                    />
                    Dauer-Reserve: <strong className="text-[#efe7dd]">{formatEuro(activeBar.reserve)}</strong>
                  </span>
                </div>
              </div>
              );
            })()}
            </div>
          </div>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="einstieg-zone-2" className="space-y-6">
      {/* ================= ZONE 2: PRAXIS & HANDELSZEITEN (VOLLE BREITE!) ================= */}
      <ZoneDivider id="einstieg-zone-2" label="02 · Praxis & Handelszeiten" />

      {/* Mobil (< lg): 1 zusammengelegter Block mit divide-y */}
      <div className="wb-card rounded-xl border border-white/[0.08] bg-[#151413] divide-y divide-white/[0.07] lg:hidden">
        {[
          { icon: Clock, title: 'Kernhandelszeiten', text: 'Nachmittags handeln – schmalere Spreads.' },
          { icon: Target, title: 'Limit-Order', text: 'Klares Preislimit gegen Ausreißer.' },
          { icon: Calendar, title: 'Feste Taktung', text: 'Termine vorab setzen, ruhig umsetzen.' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="flex items-center gap-3 px-4 py-3"
            >
              <Icon className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#efe7dd]">{item.title}</p>
                <p className="text-[11px] text-[#efe7dd]/60 leading-snug">{item.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop (lg+): unverändert 3 Karten */}
      <div className="hidden lg:grid grid-cols-3 gap-3">
        {[
          { icon: Clock, title: 'Kernhandelszeiten', text: 'Nachmittags handeln – schmalere Spreads.' },
          { icon: Target, title: 'Limit-Order', text: 'Klares Preislimit gegen Ausreißer.' },
          { icon: Calendar, title: 'Feste Taktung', text: 'Termine vorab setzen, ruhig umsetzen.' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className={`wb-card flex items-center gap-3 px-4 py-3 ${SURFACE_RULE}`}
            >
              <Icon className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#efe7dd]">{item.title}</p>
                <p className="text-[11px] text-[#efe7dd]/60 leading-snug">{item.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live-Werkzeug: Order-Kompass (Mobil ruhiger border-[#e0937a]/25, Desktop unverändert SURFACE_TOOL) */}
      <div className="wb-card bg-[#1e1917] bg-[radial-gradient(ellipse_at_top_right,rgba(224,147,122,0.11),transparent_58%)] rounded-2xl border border-[#e0937a]/25 lg:border-[#e0937a]/[0.32] lg:border-t-2 lg:border-t-[#e0937a]/65 shadow-[0_12px_36px_-18px_rgba(224,147,122,0.2)] lg:shadow-[0_12px_36px_-18px_rgba(224,147,122,0.26)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#e0937a]" />
            <span className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">
              Order-Kompass (Vor-Kauf-Check)
            </span>
            <InfoTooltip
              title="Order-Kompass & Spread"
              text="Der Spread ist die Differenz zwischen Kauf- und Verkaufskurs. Zu Kernhandelszeiten ist er meist schmaler als abends oder am Wochenende."
            />
          </div>
          <div className="flex items-center gap-2 text-[10.5px] tabular-nums">
            <span className="wb-no-print inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#120f0e] px-2.5 py-0.5 text-[#efe7dd]/80 whitespace-nowrap">
              <span className={`h-2 w-2 rounded-full ${berlinClock.liveBadgeDotClass}`} />
              Berlin: <strong className="text-[#efe7dd]">{berlinClock.label}</strong>
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-bold whitespace-nowrap ${
                compassDone >= ORDER_COMPASS_CHECKS.length
                  ? STATUS_POSITIVE.pill
                  : compassDone > 0
                    ? 'border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]'
                    : 'border-[#e0937a]/[0.16] bg-[#120f0e] text-[#efe7dd]/65'
              }`}
            >
              {compassDone} / {ORDER_COMPASS_CHECKS.length} geprüft
            </span>
          </div>
        </div>

        {/* Proportionale 24h-Zeitleiste (harmonisiert: Champagner-Bronze & Salbei-Smaragd!) */}
        <div className="space-y-2">
          <div className="relative h-7 w-full rounded-lg border border-white/10 bg-[#0c0a09]">
            <div
              className="absolute inset-y-0 rounded-l-lg bg-[#27221f]"
              style={{ left: '0%', width: '37.5%' }}
              title="00:00–09:00 Uhr · Randzeit"
            />
            <div
              className="absolute inset-y-0 bg-[#c4956a]/45"
              style={{ left: '37.5%', width: '27.0833%' }}
              title="09:00–15:30 Uhr · Xetra-Kernzeit"
            />
            <div
              className="absolute inset-y-0 bg-[#5f967a]/65"
              style={{ left: '64.5833%', width: '8.3333%' }}
              title="15:30–17:30 Uhr · EU + USA Überlappung"
            />
            <div
              className="absolute inset-y-0 rounded-r-lg bg-[#27221f]"
              style={{ left: '72.9167%', width: '27.0833%' }}
              title="17:30–24:00 Uhr · Randzeit"
            />
            <span
              aria-hidden="true"
              title={`Jetzt (${berlinClock.label})`}
              className={`wb-no-print absolute top-1/2 z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#1e1917] ${berlinClock.dotColorClass}`}
              style={{ left: `${berlinLeftPct}%` }}
            />
          </div>

          <div className="relative h-4 w-full text-[9.5px] sm:text-[10px] text-[#efe7dd]/55 tabular-nums">
            <span className="absolute left-0 top-0 whitespace-nowrap">00:00</span>
            <span
              className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[#d8a47f]/90"
              style={{ left: '37.5%' }}
            >
              09:00
            </span>
            <span
              className="absolute top-0 -translate-x-1/2 whitespace-nowrap font-semibold text-[#7ab093]"
              style={{ left: '68.75%' }}
            >
              15:30–17:30
            </span>
            <span className="absolute right-0 top-0 whitespace-nowrap">24:00</span>
          </div>

          <div className="wb-no-print rounded-xl border border-white/[0.09] bg-[#120f0e]/90 px-3.5 py-2.5 text-[11px] leading-snug space-y-1">
            <p className="lg:hidden text-[#efe7dd]/90">
              {berlinClock.shortStatusLine}
            </p>
            <p className="hidden lg:block text-[#efe7dd]/90 leading-relaxed">
              <strong className="text-[#e0937a]">Jetzt:</strong> {berlinClock.statusHeadline}
              <span className="text-[#efe7dd]/65"> · {berlinClock.countdownText}</span>
            </p>
            <p className="text-[11px] lg:text-[10px] text-[#efe7dd]/50 lg:text-[#efe7dd]/45">
              Um die EU-/US-Zeitumstellung teils 14:30–17:30{'\u00a0'}Uhr.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {ORDER_COMPASS_CHECKS.map((item) => {
            const checked = Boolean(orderCompassChecked[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleOrderCompass(item.id)}
                className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                  checked
                    ? STATUS_POSITIVE.box
                    : 'border-white/10 bg-[#120f0e]/85 text-[#efe7dd]/80 hover:border-[#e0937a]/45'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                    checked
                      ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                      : 'border-[#e0937a]/50 bg-[#181413]'
                  }`}
                >
                  {checked && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      </MobileZonePanel>

      <MobileZonePanel zoneId="einstieg-zone-3" className="space-y-6">
      {/* ================= ZONE 3: UMSETZUNG & PROTOKOLL (VOLLE BREITE!) ================= */}
      <ZoneDivider id="einstieg-zone-3" label="03 · Umsetzung & Protokoll" />

      {/* Ausführungsplan & Order-Tracker (volle Breite!) */}
      <div className={`wb-card ${SURFACE_LEDGER} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Ausführungsplan &amp; Order-Tracker
            </h3>
            <p className="wb-print-muted text-[11px] text-[#efe7dd]/65 tabular-nums">
              {completedTrancheCount} / {Math.max(0, tranches.length - skippedTrancheCount)} erledigt ({trancheProgressPct} %)
              {skippedTrancheCount > 0 ? ` · ${skippedTrancheCount} übersprungen` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportIcs}
            className="wb-no-print inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e0937a]/50 bg-[#e0937a]/[0.12] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap"
          >
            <CalendarPlus className="h-4 w-4 shrink-0" />
            <span>Termine in Kalender (.ics)</span>
          </button>
        </div>

        {/* Startmonat & Ausführungstag: Mobil (< lg) nebeneinander ohne doppelte Innen-Boxen, Desktop unverändert */}
        <div className="wb-no-print grid grid-cols-2 items-end gap-2.5 lg:hidden">
          <div className="space-y-1 min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              Startmonat
            </span>
            <QuietSelect
              ariaLabel="Startmonat"
              sheetTitle="Startmonat"
              value={effectiveStartYm}
              onChange={(val) => onChangeStartMonth(val)}
              options={startMonthOptions.map((opt) => ({
                value: opt.value,
                label: opt.label,
              }))}
              compact
              className="w-full"
            />
          </div>
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/60">
              <span>Ausführungstag</span>
              <InfoTooltip
                title="Ausführungstag"
                text="Handelstage überspringen automatisch Wochenenden und deutsche Börsenfeiertage. So landet kein Termin auf einem geschlossenen Markt."
              />
            </span>
            <QuietSelect
              ariaLabel="Ausführungstag"
              sheetTitle="Ausführungstag"
              value={entryExecutionRule}
              onChange={(val) => onChangeExecutionRule(val as EntryExecutionRule)}
              options={[
                { value: 'secondTradingDay', label: '2. Handelstag' },
                { value: 'day15', label: '15. des Monats' },
                { value: 'lastTradingDay', label: 'Letzter Handelstag' },
              ]}
              compact
              className="w-full"
            />
          </div>
        </div>

        <div className="wb-no-print hidden lg:grid grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d0d0e] pl-3 pr-1.5 py-1 text-xs">
            <span className="text-[#efe7dd]/60 whitespace-nowrap">Startmonat</span>
            <QuietSelect
              ariaLabel="Startmonat"
              sheetTitle="Startmonat"
              value={effectiveStartYm}
              onChange={(val) => onChangeStartMonth(val)}
              options={startMonthOptions.map((opt) => ({
                value: opt.value,
                label: opt.label,
              }))}
              compact
              align="right"
              className="w-[155px]"
              triggerClassName="border-transparent bg-transparent hover:border-white/15 text-xs font-semibold"
            />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d0d0e] pl-3 pr-1.5 py-1 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/60 whitespace-nowrap">
              <span>Ausführungstag</span>
              <InfoTooltip
                title="Ausführungstag"
                text="Handelstage überspringen automatisch Wochenenden und deutsche Börsenfeiertage. So landet kein Termin auf einem geschlossenen Markt."
              />
            </span>
            <QuietSelect
              ariaLabel="Ausführungstag"
              sheetTitle="Ausführungstag"
              value={entryExecutionRule}
              onChange={(val) => onChangeExecutionRule(val as EntryExecutionRule)}
              options={[
                { value: 'secondTradingDay', label: '2. Handelstag' },
                { value: 'day15', label: '15. des Monats' },
                { value: 'lastTradingDay', label: 'Letzter Handelstag' },
              ]}
              compact
              align="right"
              className="w-[158px]"
              triggerClassName="border-transparent bg-transparent hover:border-white/15 text-xs font-semibold"
            />
          </div>
        </div>

        <div className="wb-no-print flex items-center justify-between gap-1.5 lg:flex-wrap lg:gap-2">
          <div className="flex flex-nowrap lg:flex-wrap gap-1.5 min-w-0">
            {(
              [
                { id: 'next6', label: 'Nächste 6' },
                { id: 'open', label: 'Offen' },
                { id: 'all', label: `Alle (${tranches.length})` },
              ] as { id: EntryTrackerFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeTrackerFilter(f.id)}
                className={`min-h-[38px] rounded-full border px-2.5 lg:px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap tabular-nums ${
                  entryTrackerFilter === f.id
                    ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                    : 'border-white/10 bg-[#0d0d0e] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {openTrancheKeys.length > 0 && (
            <button
              type="button"
              onClick={() => setOpenTrancheKeys([])}
              className="min-h-[36px] shrink-0 text-[10.5px] lg:text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 whitespace-nowrap"
            >
              Alle zuklappen
            </button>
          )}
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
            style={{ width: `${trancheProgressPct}%` }}
          />
        </div>

        {icsFeedback && (
          <p className={`wb-no-print rounded-xl border px-3 py-2 text-xs ${STATUS_POSITIVE.box}`}>
            {icsFeedback}
          </p>
        )}

        <div className="divide-y divide-white/[0.06] border-t border-white/[0.07] lg:border lg:border-white/[0.09] lg:rounded-xl lg:bg-[#0e0e0f] lg:overflow-hidden">
          {visibleTranches.map((tr) => {
            const isDone = Boolean(entryCompletedTranches[tr.key]);
            const isSkipped = Boolean(entrySkippedTranches[tr.key]);
            const isOpen = openTrancheKeys.includes(tr.key);
            const isNext = nextOpenTrancheKey === tr.key;
            const actualVal = entryActualAmounts[tr.key];
            const hasActual = typeof actualVal === 'number' && Number.isFinite(actualVal);

            const toggleOpen = () =>
              setOpenTrancheKeys((prev) =>
                prev.includes(tr.key) ? prev.filter((k) => k !== tr.key) : [...prev, tr.key]
              );

            return (
              <div
                key={tr.key}
                className={`wb-print-bg-soft transition-all ${
                  isOpen ? 'bg-[#1a1817]/75 lg:bg-[#1a1817] border-l-2 border-l-[#e0937a]/65' : ''
                } ${isSkipped ? 'opacity-50' : 'opacity-100'}`}
              >
                <div className="flex items-center justify-between gap-2 lg:gap-3 px-1 py-2 lg:px-4">
                  <div className="flex items-center gap-1.5 lg:gap-2 min-w-0 flex-1">
                    <button
                      type="button"
                      aria-label={`Tranche ${tr.index} als erledigt markieren`}
                      onClick={() => onToggleTrancheCompleted(tr.key)}
                      className="wb-no-print flex h-11 w-10 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg hover:bg-white/[0.04] cursor-pointer"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                          isDone
                            ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                            : 'border-[#e0937a]/50 bg-[#141414]'
                        }`}
                      >
                        {isDone && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleOpen}
                      className="flex min-h-[40px] min-w-0 flex-1 flex-wrap items-center gap-x-2 lg:gap-x-3 gap-y-1 text-left cursor-pointer"
                    >
                      <span
                        className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                          isDone || isSkipped ? 'text-[#efe7dd]/45 line-through' : 'text-[#efe7dd]'
                        }`}
                      >
                        {tr.monthLabel}
                      </span>
                      <span className="hidden sm:inline text-[11px] text-[#efe7dd]/45 tabular-nums whitespace-nowrap">
                        {tr.dateLabel}
                      </span>
                      {isNext && (
                        <span className="rounded-full border border-[#e0937a]/45 bg-[#e0937a]/15 px-2 py-0.5 text-[9.5px] font-bold text-[#e0937a] whitespace-nowrap">
                          <span className="lg:hidden">Nächster</span>
                          <span className="hidden lg:inline">Nächster Termin</span>
                        </span>
                      )}
                      {isSkipped && (
                        <span className="rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[9.5px] text-[#efe7dd]/65 whitespace-nowrap">
                          Übersprungen
                        </span>
                      )}
                      <span className="hidden md:flex flex-wrap gap-1.5">
                        {tr.parts.map((p) => (
                          <span
                            key={p.id}
                            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#141414] px-2 py-0.5 text-[10px] text-[#efe7dd]/75 whitespace-nowrap"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            <span>{p.shortLabel}</span>
                          </span>
                        ))}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleTrancheSkipped(tr.key)}
                      title={isSkipped ? 'Tranche wieder aktivieren' : 'Tranche überspringen'}
                      aria-label={isSkipped ? 'Tranche wieder aktivieren' : 'Tranche überspringen'}
                      className="wb-no-print hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-[#efe7dd]/45 hover:bg-white/[0.05] hover:text-[#efe7dd] transition cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={toggleOpen}
                      className="flex min-h-[40px] shrink-0 items-center gap-2 cursor-pointer"
                    >
                      <span
                        className={`text-xs font-bold tabular-nums whitespace-nowrap ${
                          isDone || isSkipped ? 'text-[#efe7dd]/45 line-through' : 'text-[#e0937a]'
                        }`}
                      >
                        {formatEuro(hasActual ? actualVal : tr.total)}
                      </span>
                      <ChevronDown
                        className={`wb-no-print h-4 w-4 text-[#efe7dd]/50 transition-transform ${
                          isOpen ? 'rotate-180 text-[#e0937a]' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div
                  className={`${isOpen ? 'block' : 'hidden'} wb-print-block border-t border-[#e0937a]/20 bg-[#1a1817]/60 lg:bg-[#1a1817] px-3 py-3 lg:px-4 lg:py-3.5 space-y-3`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 lg:gap-2 text-xs tabular-nums">
                    {tr.parts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#0e0d0c] px-3 py-2"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="truncate text-[#efe7dd]/80">
                            <span className="lg:hidden">{p.detailLabel}</span>
                            <span className="hidden lg:inline">{p.shortLabel}</span>
                          </span>
                        </span>
                        <strong className="text-[#efe7dd] shrink-0">{formatEuro(p.amount)}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="wb-no-print grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                        Tatsächlich investiert (€, optional)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder={`Plan: ${formatEuro(tr.total)}`}
                        value={hasActual ? formatThousandInt(actualVal) : ''}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^\d]/g, '');
                          onChangeActualAmount(tr.key, digits === '' ? null : Number(digits));
                        }}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0e0d0c] px-3 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/55">
                        Broker / Ausführungskurs / Notiz
                      </span>
                      <input
                        type="text"
                        placeholder="z. B. Trade Republic · Limit 104,20 €"
                        value={entryTrancheNotes[tr.key] ?? ''}
                        onChange={(e) => onChangeTrancheNote(tr.key, e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-white/15 bg-[#0e0d0c] px-3 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                      />
                    </label>
                  </div>

                  <div className="wb-no-print grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center lg:justify-end">
                    <button
                      type="button"
                      onClick={() => onToggleTrancheSkipped(tr.key)}
                      className="inline-flex min-h-[42px] lg:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0e0d0c] px-2 lg:px-3 text-[11px] font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
                    >
                      <SkipForward className="h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
                      <span>{isSkipped ? 'Wieder aktivieren' : 'Überspringen'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyTrancheOrder(tr)}
                      className="inline-flex min-h-[42px] lg:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0e0d0c] px-2 lg:px-3 text-[11px] font-semibold text-[#efe7dd]/85 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                    >
                      {copiedTrancheKey === tr.key ? (
                        <>
                          <Check className={`h-3.5 w-3.5 ${STATUS_POSITIVE.text}`} />
                          <span className={STATUS_POSITIVE.text}>Kopiert ✓</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#e0937a]" />
                          <span>Order-Text kopieren</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {visibleTranches.length === 0 && (
            <p className="px-4 py-4 text-center text-xs text-[#efe7dd]/60">
              Keine offenen Tranchen im gewählten Filter.
            </p>
          )}
        </div>
      </div>

      {/* Umsetzungs-Checkliste (volle Breite!) */}
      <div className={`wb-card ${SURFACE_LEDGER} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="wb-print-ink font-serif-elegant text-lg font-semibold text-[#efe7dd]">
              Umsetzungs-Checkliste
            </h3>
            <p className="wb-print-muted text-[11px] text-[#efe7dd]/65">
              Hake jeden Schritt erst ab, sobald du ihn tatsächlich umgesetzt hast.
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-[11px] font-bold tabular-nums whitespace-nowrap ${
              doneChecklistSteps >= totalChecklistSteps && totalChecklistSteps > 0
                ? STATUS_POSITIVE.pill
                : doneChecklistSteps > 0
                  ? 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                  : 'border-[#e0937a]/[0.16] bg-[#120f0e] text-[#efe7dd]/65'
            }`}
          >
            {doneChecklistSteps} / {totalChecklistSteps} erledigt
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
            style={{ width: `${checklistPct}%` }}
          />
        </div>

        <div className="space-y-3 pt-1">
          {phases.map((phase) => {
            const isOpen = openEntryPhase === phase.id;
            const phaseDone = phase.steps.filter((s) => isStepChecked(s.id)).length;
            return (
              <div
                key={phase.id}
                className={`wb-print-bg-soft overflow-hidden rounded-xl border transition-colors ${
                  isOpen ? 'border-[#e0937a]/25 bg-[#1a1817]' : 'border-white/[0.08] bg-[#0e0e0f]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenEntryPhase(isOpen ? '' : phase.id)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="wb-print-ink text-[15px] leading-snug lg:text-sm font-semibold text-[#efe7dd]">
                      {phase.title}
                    </p>
                    <p className="wb-print-muted text-[11px] text-[#efe7dd]/65 tabular-nums">
                      {phase.window} · {phaseDone}/{phase.steps.length} erledigt
                    </p>
                  </div>
                  <ChevronDown
                    className={`wb-no-print h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <div
                  className={`${isOpen ? 'block' : 'hidden'} wb-print-block border-t border-white/10 px-4 py-3 space-y-2.5`}
                >
                  {phase.steps.map((step) => {
                    const checked = isStepChecked(step.id);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => handleToggleStep(step.id)}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-lg border border-transparent hover:border-white/10 px-2 py-1.5 text-left text-xs transition cursor-pointer"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            checked
                              ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                              : 'border-[#e0937a]/50 bg-[#141414]'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className={checked ? 'text-[#efe7dd]/55 line-through' : 'text-[#efe7dd]/85'}>
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                  {(() => {
                    const noteVal = entryNotes[phase.id] ?? '';
                    const isNoteOpen = noteVal.trim().length > 0 || openNotePhases.includes(phase.id);
                    return (
                      <div className="wb-no-print pt-1">
                        {!isNoteOpen && (
                          <button
                            type="button"
                            onClick={() =>
                              setOpenNotePhases((prev) =>
                                prev.includes(phase.id) ? prev : [...prev, phase.id]
                              )
                            }
                            className="lg:hidden inline-flex min-h-[38px] items-center gap-1.5 text-[11.5px] font-medium text-[#e0937a]/85 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0 p-0"
                          >
                            <span>+ Notiz ergänzen</span>
                          </button>
                        )}
                        <label className={`${isNoteOpen ? 'block' : 'hidden lg:block'}`}>
                          <span className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                            Notiz zu dieser Phase
                          </span>
                          <textarea
                            rows={2}
                            placeholder="Persönliche Termine, Broker-Hinweise oder Fragen …"
                            value={noteVal}
                            onChange={(e) => onChangeEntryNote(phase.id, e.target.value)}
                            className="mt-1 w-full resize-none rounded-lg border border-white/15 bg-[#0e0d0c] px-3 py-2 lg:py-1.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                          />
                        </label>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      </MobileZonePanel>
      <MobileZoneFooterNav tabTitle="Einstieg" />
      <MobileStickyResultBar
        visibleInZoneId="einstieg-zone-1"
        hideWhenVisibleSelector="#einstieg-chart-stage"
        eyebrow={`TRANCHENPLAN (M${simHorizonMonths})`}
        value={`${formatEuro(simData.end.tranchesVal)} (${diffTranchesVsLump >= 0 ? '+' : '−'}${formatEuro(Math.abs(diffTranchesVsLump))} vs. Sofort)`}
        tone="copper"
        actionLabel="Chart ↓"
        onAction={() => scrollToZoneWithOffset('einstieg-chart-stage')}
      />
    </div>
    </MobileZoneProvider>
  );
};
