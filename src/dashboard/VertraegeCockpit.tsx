import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  CalendarPlus,
  ArrowRight,
  Check,
  Sparkles,
  RotateCcw,
  Pencil,
  Download,
  X,
  ChevronDown,
} from 'lucide-react';
import {
  SURFACE_LEDGER,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { QuietSelect } from './QuietSelect';
import { getLocalTodayIso } from './dateUtils';
import {
  clamp,
  formatEuro,
  formatIntegerDE,
  formatPercent,
} from './KostenRoentgenParts';

export type SubscriptionRhythm = 'monthly' | 'quarterly' | 'yearly';
export type SubscriptionCategory =
  | 'Abos'
  | 'Handy/Internet'
  | 'Wohnen/Strom'
  | 'Versicherung'
  | 'Mobilität'
  | 'Konto/Bank'
  | 'Sonstiges';
export type SubscriptionStatus = 'keep' | 'review';
export type NoticePeriodMonths = 0 | 1 | 3 | 6;

export interface SubscriptionItem {
  id: string;
  name: string;
  amount: number;
  rhythm: SubscriptionRhythm;
  category: SubscriptionCategory;
  cancelDate?: string; // Stichtag / Verlängerung (YYYY-MM-DD)
  noticePeriodMonths?: number; // 0/1 = jederzeit/1 Mt., 3, 6
  billingCycle?: SubscriptionRhythm; // Alias für Migration
  annualReserveHint?: boolean;
  isExample?: boolean;
  status: SubscriptionStatus;
}

export const SUB_CATEGORIES: readonly SubscriptionCategory[] = [
  'Abos',
  'Handy/Internet',
  'Wohnen/Strom',
  'Versicherung',
  'Mobilität',
  'Konto/Bank',
  'Sonstiges',
];

const CATEGORY_COLORS: Record<SubscriptionCategory, string> = {
  'Wohnen/Strom': '#efe7dd',
  Versicherung: '#e0937a',
  Mobilität: '#c47a63',
  'Handy/Internet': '#d8a47f',
  Abos: '#b89f8d',
  'Konto/Bank': '#9b8b7e',
  Sonstiges: '#6f655d',
};

const QUICK_TEMPLATES: readonly {
  label: string;
  name: string;
  amount: number;
  rhythm: SubscriptionRhythm;
  category: SubscriptionCategory;
  noticePeriodMonths: NoticePeriodMonths;
}[] = [
  {
    label: 'Streaming (14 €)',
    name: 'Streaming',
    amount: 14,
    rhythm: 'monthly',
    category: 'Abos',
    noticePeriodMonths: 1,
  },
  {
    label: 'Mobilfunk (30 €)',
    name: 'Mobilfunk',
    amount: 30,
    rhythm: 'monthly',
    category: 'Handy/Internet',
    noticePeriodMonths: 1,
  },
  {
    label: 'Fitness (35 €)',
    name: 'Fitness',
    amount: 35,
    rhythm: 'monthly',
    category: 'Sonstiges',
    noticePeriodMonths: 1,
  },
  {
    label: 'Girokonto (9 €)',
    name: 'Girokonto-Gebühr',
    amount: 9,
    rhythm: 'monthly',
    category: 'Konto/Bank',
    noticePeriodMonths: 1,
  },
  {
    label: 'Strom/Gas (110 €)',
    name: 'Strom/Gas',
    amount: 110,
    rhythm: 'monthly',
    category: 'Wohnen/Strom',
    noticePeriodMonths: 1,
  },
  {
    label: 'Kfz-Vers. (600 €/J.)',
    name: 'Kfz-Versicherung',
    amount: 600,
    rhythm: 'yearly',
    category: 'Versicherung',
    noticePeriodMonths: 3,
  },
  {
    label: 'Zusatz-Vers. (25 €)',
    name: 'Zusatz-Versicherung',
    amount: 25,
    rhythm: 'monthly',
    category: 'Versicherung',
    noticePeriodMonths: 3,
  },
];

export const monthlyEquivalent = (item: SubscriptionItem): number => {
  const cycle = item.rhythm ?? item.billingCycle ?? 'monthly';
  if (cycle === 'yearly') return item.amount / 12;
  if (cycle === 'quarterly') return item.amount / 3;
  return item.amount;
};

export const rhythmLabel = (rhythm: SubscriptionRhythm): string => {
  if (rhythm === 'yearly') return '/ Jahr';
  if (rhythm === 'quarterly') return '/ Quartal';
  return '/ Monat';
};

const formatDateShortDE = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

// Sicheres Zurückrechnen um N Kalendermonate (inkl. Monatsende-Klemmung)
export const subtractMonthsIso = (iso: string, months: number): string => {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return iso;
  if (!months || months <= 0) return iso;
  const totalMonths = parts[0] * 12 + (parts[1] - 1) - months;
  const newYear = Math.floor(totalMonths / 12);
  const newMonthIdx = ((totalMonths % 12) + 12) % 12;
  const lastDayInMonth = new Date(Date.UTC(newYear, newMonthIdx + 1, 0)).getUTCDate();
  const clampedDay = Math.min(parts[2], lastDayInMonth);
  const dt = new Date(Date.UTC(newYear, newMonthIdx, clampedDay));
  return dt.toISOString().slice(0, 10);
};

export interface DeadlineInfo {
  lastCancelIso: string;
  daysLeft: number;
  urgency: 'past' | 'urgent' | 'soon' | 'ok';
}

export const calcContractDeadline = (item: SubscriptionItem): DeadlineInfo | null => {
  if (!item.cancelDate) return null;
  const notice = typeof item.noticePeriodMonths === 'number' ? item.noticePeriodMonths : 0;
  const lastCancelIso = notice > 0 ? subtractMonthsIso(item.cancelDate, notice) : item.cancelDate;
  const [y, m, d] = lastCancelIso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const targetUtc = Date.UTC(y, m - 1, d);
  const daysLeft = Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
  let urgency: DeadlineInfo['urgency'] = 'ok';
  if (daysLeft < 0) urgency = 'past';
  else if (daysLeft <= 14) urgency = 'urgent';
  else if (daysLeft <= 60) urgency = 'soon';
  return { lastCancelIso, daysLeft, urgency };
};

const addOneDayIso = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};

const toIcsDate = (iso: string): string => iso.replace(/-/g, '');

const escapeIcsText = (text: string): string =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');

const buildExampleContracts = (): SubscriptionItem[] => {
  const now = new Date();
  const addDays = (days: number) => {
    const dt = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days)
    );
    return dt.toISOString().slice(0, 10);
  };
  return [
    {
      id: `ex-kfz-${Date.now()}`,
      name: 'Kfz-Versicherung',
      amount: 600,
      rhythm: 'yearly',
      billingCycle: 'yearly',
      category: 'Versicherung',
      cancelDate: addDays(130),
      noticePeriodMonths: 3,
      annualReserveHint: true,
      isExample: true,
      status: 'review',
    },
    {
      id: `ex-stream-${Date.now() + 1}`,
      name: 'Streaming-Paket',
      amount: 14,
      rhythm: 'monthly',
      billingCycle: 'monthly',
      category: 'Abos',
      cancelDate: addDays(40),
      noticePeriodMonths: 1,
      isExample: true,
      status: 'review',
    },
    {
      id: `ex-mobil-${Date.now() + 2}`,
      name: 'Mobilfunk-Tarif',
      amount: 30,
      rhythm: 'monthly',
      billingCycle: 'monthly',
      category: 'Handy/Internet',
      cancelDate: addDays(200),
      noticePeriodMonths: 1,
      isExample: true,
      status: 'keep',
    },
    {
      id: `ex-strom-${Date.now() + 3}`,
      name: 'Strom/Gas Abschlag',
      amount: 110,
      rhythm: 'monthly',
      billingCycle: 'monthly',
      category: 'Wohnen/Strom',
      cancelDate: addDays(75),
      noticePeriodMonths: 1,
      isExample: true,
      status: 'keep',
    },
  ];
};

type ListFilterMode = 'all' | 'review' | 'highest' | 'deadline';

export interface VertraegeCockpitProps {
  subscriptionsList: SubscriptionItem[];
  onChangeSubscriptionsList: (next: SubscriptionItem[]) => void;
  monthlyFixed: number;
  monthlyNet: number;
  onImportReviewToChallenge: () => void;
  onJumpToFundament?: () => void;
}

export const VertraegeCockpit: React.FC<VertraegeCockpitProps> = ({
  subscriptionsList,
  onChangeSubscriptionsList,
  monthlyFixed,
  monthlyNet,
  onImportReviewToChallenge,
  onJumpToFundament,
}) => {
  const [subName, setSubName] = useState<string>('');
  const [subAmount, setSubAmount] = useState<number>(25);
  const [subRhythm, setSubRhythm] = useState<SubscriptionRhythm>('monthly');
  const [subCategory, setSubCategory] = useState<SubscriptionCategory>('Abos');
  const [subCancelDate, setSubCancelDate] = useState<string>('');
  const [subNoticeMonths, setSubNoticeMonths] = useState<NoticePeriodMonths>(1);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>('review');
  const [filterMode, setFilterMode] = useState<ListFilterMode>('all');
  const [icsFeedback, setIcsFeedback] = useState<string>('');
  const [csvFeedback, setCsvFeedback] = useState<string>('');
  const [transferDone, setTransferDone] = useState<boolean>(false);
  const [showAllTemplatesMobile, setShowAllTemplatesMobile] = useState<boolean>(false);

  // Inline-Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    amount: number;
    rhythm: SubscriptionRhythm;
    category: SubscriptionCategory;
    cancelDate: string;
    noticePeriodMonths: NoticePeriodMonths;
  } | null>(null);

  const totals = useMemo(() => {
    const totalMonthly = subscriptionsList.reduce((acc, it) => acc + monthlyEquivalent(it), 0);
    const reviewMonthly = subscriptionsList.reduce(
      (acc, it) => acc + (it.status === 'review' ? monthlyEquivalent(it) : 0),
      0
    );
    const reviewCount = subscriptionsList.filter((it) => it.status === 'review').length;
    const nonMonthlyReserve = subscriptionsList.reduce((acc, it) => {
      if (it.rhythm === 'yearly' || it.rhythm === 'quarterly') {
        return acc + monthlyEquivalent(it);
      }
      return acc;
    }, 0);
    const hasNonMonthly = subscriptionsList.some(
      (it) => it.rhythm === 'yearly' || it.rhythm === 'quarterly'
    );

    const catMap = new Map<SubscriptionCategory, number>();
    for (const it of subscriptionsList) {
      const m = monthlyEquivalent(it);
      if (m <= 0) continue;
      catMap.set(it.category, (catMap.get(it.category) ?? 0) + m);
    }
    const categories = Array.from(catMap.entries())
      .map(([cat, amount]) => ({
        cat,
        amount,
        share: totalMonthly > 0 ? (amount / totalMonthly) * 100 : 0,
        color: CATEGORY_COLORS[cat],
      }))
      .sort((a, b) => b.amount - a.amount);

    const fixedSharePct =
      monthlyFixed > 0 ? (totalMonthly / monthlyFixed) * 100 : 0;
    const netSharePct = monthlyNet > 0 ? (totalMonthly / monthlyNet) * 100 : 0;

    return {
      totalMonthly,
      totalYearly: totalMonthly * 12,
      reviewMonthly,
      reviewCount,
      nonMonthlyReserve,
      hasNonMonthly,
      categories,
      fixedSharePct,
      netSharePct,
    };
  }, [subscriptionsList, monthlyFixed, monthlyNet]);

  const displayedItems = useMemo(() => {
    let list = [...subscriptionsList];
    if (filterMode === 'review') {
      list = list.filter((it) => it.status === 'review');
    } else if (filterMode === 'highest') {
      list.sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
    } else if (filterMode === 'deadline') {
      list.sort((a, b) => {
        const da = calcContractDeadline(a)?.daysLeft ?? 99999;
        const db = calcContractDeadline(b)?.daysLeft ?? 99999;
        return da - db;
      });
    }
    return list;
  }, [subscriptionsList, filterMode]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = subName.trim();
    if (!trimmed || subAmount <= 0) return;
    const item: SubscriptionItem = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      amount: subAmount,
      rhythm: subRhythm,
      billingCycle: subRhythm,
      category: subCategory,
      cancelDate: subCancelDate || undefined,
      noticePeriodMonths: subNoticeMonths,
      annualReserveHint: subRhythm !== 'monthly',
      status: subStatus,
    };
    onChangeSubscriptionsList([item, ...subscriptionsList]);
    setSubName('');
    setSubCancelDate('');
    setTransferDone(false);
  };

  const handleAddTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    const item: SubscriptionItem = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: tpl.name,
      amount: tpl.amount,
      rhythm: tpl.rhythm,
      billingCycle: tpl.rhythm,
      category: tpl.category,
      noticePeriodMonths: tpl.noticePeriodMonths,
      annualReserveHint: tpl.rhythm !== 'monthly',
      status: 'review',
    };
    onChangeSubscriptionsList([item, ...subscriptionsList]);
    setTransferDone(false);
  };

  const handleToggleStatus = (id: string) => {
    onChangeSubscriptionsList(
      subscriptionsList.map((it) =>
        it.id === id ? { ...it, status: it.status === 'review' ? 'keep' : 'review' } : it
      )
    );
    setTransferDone(false);
  };

  const handleDelete = (id: string) => {
    onChangeSubscriptionsList(subscriptionsList.filter((it) => it.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setEditDraft(null);
    }
    setTransferDone(false);
  };

  const handleStartEdit = (item: SubscriptionItem) => {
    setEditingId(item.id);
    setEditDraft({
      name: item.name,
      amount: item.amount,
      rhythm: item.rhythm,
      category: item.category,
      cancelDate: item.cancelDate ?? '',
      noticePeriodMonths: (
        item.noticePeriodMonths === 3 || item.noticePeriodMonths === 6
          ? item.noticePeriodMonths
          : 1
      ) as NoticePeriodMonths,
    });
  };

  const handleSaveEdit = () => {
    if (!editingId || !editDraft || !editDraft.name.trim() || editDraft.amount <= 0) {
      return;
    }
    onChangeSubscriptionsList(
      subscriptionsList.map((it) =>
        it.id === editingId
          ? {
              ...it,
              name: editDraft.name.trim(),
              amount: editDraft.amount,
              rhythm: editDraft.rhythm,
              billingCycle: editDraft.rhythm,
              category: editDraft.category,
              cancelDate: editDraft.cancelDate || undefined,
              noticePeriodMonths: editDraft.noticePeriodMonths,
              annualReserveHint: editDraft.rhythm !== 'monthly',
              isExample: false,
            }
          : it
      )
    );
    setEditingId(null);
    setEditDraft(null);
    setTransferDone(false);
  };

  const handleExportCsv = () => {
    if (subscriptionsList.length === 0) return;
    const esc = (v: string | number) => {
      const s = String(v).replace(/"/g, '""');
      return `"${s}"`;
    };
    const header = [
      'Name',
      'Betrag',
      'Rhythmus',
      'Monatswert',
      'Kategorie',
      'Stichtag',
      'Kuendigungsfrist_Monate',
      'Letztes_Kuendigungsdatum',
      'Status',
    ].join(';');
    const rows = subscriptionsList.map((it) => {
      const mEq = monthlyEquivalent(it).toFixed(2).replace('.', ',');
      const amtStr = it.amount.toFixed(2).replace('.', ',');
      const dl = calcContractDeadline(it);
      const rhythmDE =
        it.rhythm === 'yearly'
          ? 'Jährlich'
          : it.rhythm === 'quarterly'
            ? 'Quartalsweise'
            : 'Monatlich';
      return [
        esc(it.name),
        esc(amtStr),
        esc(rhythmDE),
        esc(mEq),
        esc(it.category),
        esc(it.cancelDate ? formatDateShortDE(it.cancelDate) : ''),
        esc(it.noticePeriodMonths ?? 0),
        esc(dl ? formatDateShortDE(dl.lastCancelIso) : ''),
        esc(it.status === 'review' ? 'Prüfen' : 'Behalten'),
      ].join(';');
    });
    const csv = '\uFEFF' + [header, ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yagibasan-vertraege-${getLocalTodayIso()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setCsvFeedback(`CSV mit ${subscriptionsList.length} Einträgen heruntergeladen.`);
  };

  const handleExportIcs = (item: SubscriptionItem) => {
    const deadline = calcContractDeadline(item);
    if (!deadline) return;
    const targetIso = deadline.lastCancelIso;
    const dtStart = toIcsDate(targetIso);
    const dtEnd = toIcsDate(addOneDayIso(targetIso));
    const uid = `${item.id}@yagibasan-capital.de`;
    const dtStamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
    const noticeInfo =
      typeof item.noticePeriodMonths === 'number' && item.noticePeriodMonths > 0
        ? ` (Frist: ${item.noticePeriodMonths} Mt. vor Stichtag ${formatDateShortDE(item.cancelDate ?? targetIso)})`
        : '';
    const summary = `Letzte Kündigung: ${item.name}`;
    const desc = `Vertrag: ${item.name} · Betrag: ${formatEuro(item.amount)} ${rhythmLabel(
      item.rhythm
    )} · Kategorie: ${item.category}${noticeInfo}. Lokal erstellt im Yagibasan Capital Finanz-Dashboard.`;

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Yagibasan Capital//Finanz-Dashboard//DE',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`In 14 Tagen: ${summary}`)}`,
      'TRIGGER:-P14D',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = item.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    link.download = `kuendigung-${slug || 'vertrag'}-${targetIso}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIcsFeedback(
      `Erinnerung (.ics) für „${item.name}“ geladen (14 Tage vor ${formatDateShortDE(
        targetIso
      )}).`
    );
  };

  const handleImportClick = () => {
    onImportReviewToChallenge();
    setTransferDone(true);
  };

  return (
    <div className={`wb-card ${SURFACE_LEDGER} p-5 sm:p-6 space-y-5`}>
      {/* Kopfzeile */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div>
          <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
            Vertrags-Cockpit · 100 % lokal
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
              Persönliches Abo- &amp; Vertrags-Inventar
            </h3>
            <InfoTooltip
              title="Kündigungsfristen in Deutschland"
              text="Viele Verbraucherverträge (z. B. Handy, Strom, Fitness) sind nach Ablauf der Mindestlaufzeit typischerweise monatlich kündbar (Fairer-Verbraucherverträge-Gesetz). Bei Versicherungen gelten meist eigene Fristen — immer kurz im Vertrag prüfen."
            />
          </div>
          <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
            Erfasse deine echten Abos &amp; Verträge lokal im Browser – ohne Bankzugang, ohne Maklermandat.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs tabular-nums">
          <span className="text-[#efe7dd]/65">
            Gesamt / Mt.:{' '}
            <strong className="text-[#efe7dd]">
              {formatEuro(totals.totalMonthly)}
            </strong>
          </span>
          <span className="text-[#efe7dd]/65">
            Gesamt / Jahr:{' '}
            <strong className="text-[#efe7dd]">
              {formatEuro(totals.totalYearly)}
            </strong>
          </span>
          <span className={totals.reviewMonthly > 0 ? STATUS_POSITIVE.text : 'text-[#efe7dd]/60'}>
            Prüfen: <strong>{formatEuro(totals.reviewMonthly)} / Mt.</strong>
          </span>
        </div>
      </div>

      {/* Erweiterte Eingabe */}
      <form
        onSubmit={handleAdd}
        className="wb-no-print space-y-3 rounded-xl border border-white/[0.07] bg-[#0c0c0d]/80 p-3.5 sm:p-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          <label className="block sm:col-span-2 lg:col-span-5 min-w-0">
            <span className="block text-[10.5px] font-medium text-[#efe7dd]/70">
              Name
            </span>
            <input
              type="text"
              placeholder="z. B. Kfz-Versicherung"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-sm text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]"
            />
          </label>

          <label className="block lg:col-span-2 min-w-0">
            <span className="block text-[10.5px] font-medium text-[#efe7dd]/70">
              Betrag
            </span>
            <div className="relative mt-1">
              <input
                type="text"
                inputMode="numeric"
                aria-label="Vertragsbetrag in Euro"
                value={formatIntegerDE(subAmount)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  const num = digits === '' ? 0 : Number(digits);
                  if (Number.isFinite(num)) setSubAmount(clamp(num, 0, 100_000));
                }}
                className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] pl-3 pr-7 text-sm font-medium text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
              <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-[#efe7dd]/60">
                €
              </span>
            </div>
          </label>

          <div className="block lg:col-span-2 min-w-0">
            <span className="block text-[10.5px] font-medium text-[#efe7dd]/70 mb-1">
              Rhythmus
            </span>
            <QuietSelect
              ariaLabel="Rhythmus"
              sheetTitle="Abrechnungsrhythmus"
              value={subRhythm}
              onChange={(val) => setSubRhythm(val as SubscriptionRhythm)}
              options={[
                { value: 'monthly', label: 'Monatlich' },
                { value: 'quarterly', label: 'Quartalsweise' },
                { value: 'yearly', label: 'Jährlich' },
              ]}
              triggerClassName="bg-[#0b0b0b] text-sm rounded-lg"
            />
          </div>

          <div className="block sm:col-span-2 lg:col-span-3 min-w-0">
            <span className="block text-[10.5px] font-medium text-[#efe7dd]/70 mb-1">
              Kategorie
            </span>
            <QuietSelect
              ariaLabel="Kategorie"
              sheetTitle="Kategorie"
              value={subCategory}
              onChange={(val) => setSubCategory(val as SubscriptionCategory)}
              options={SUB_CATEGORIES.map((cat) => ({
                value: cat,
                label: cat,
              }))}
              triggerClassName="bg-[#0b0b0b] text-sm rounded-lg"
            />
          </div>
        </div>

        {/* Reihe 2: Stichtag / Verlängerung + Kündigungsfrist sauber nebeneinander */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          <label className="block lg:col-span-3 min-w-0">
            <span className="block text-[10.5px] font-medium text-[#efe7dd]/70">
              Stichtag / Verlängerung
            </span>
            <input
              type="date"
              value={subCancelDate}
              onChange={(e) => setSubCancelDate(e.target.value)}
              style={{ colorScheme: 'dark' }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a] [color-scheme:dark]"
            />
          </label>

          <div className="block lg:col-span-3 min-w-0">
            <span className="block text-[10.5px] font-medium text-[#efe7dd]/70 mb-1">
              Kündigungsfrist
            </span>
            <QuietSelect
              ariaLabel="Kündigungsfrist"
              sheetTitle="Kündigungsfrist"
              value={String(subNoticeMonths)}
              onChange={(val) =>
                setSubNoticeMonths(Number(val) as NoticePeriodMonths)
              }
              options={[
                { value: '1', label: 'Jederzeit / 1 Mt.' },
                { value: '3', label: '3 Monate' },
                { value: '6', label: '6 Monate' },
              ]}
              triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
            />
          </div>

          <div className="lg:col-span-3 flex items-center gap-1.5 min-h-[44px]">
            {(['review', 'keep'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSubStatus(st)}
                className={`min-h-[44px] flex-1 rounded-lg border px-3 text-[11px] font-medium transition cursor-pointer ${
                  subStatus === st
                    ? st === 'review'
                      ? STATUS_HINT.pill
                      : 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#f3c1ae]'
                    : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/55 hover:text-[#efe7dd]'
                }`}
              >
                {st === 'review' ? 'Prüfen' : 'Behalten'}
              </button>
            ))}
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={!subName.trim() || subAmount <= 0}
              title={
                !subName.trim() || subAmount <= 0
                  ? 'Bitte Vertragsname und Betrag größer als 0 € eingeben'
                  : undefined
              }
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-bold transition whitespace-nowrap ${
                subName.trim() && subAmount > 0
                  ? 'bg-[#e0937a] text-[#141414] hover:bg-[#efe7dd] cursor-pointer'
                  : 'bg-white/10 text-[#efe7dd]/35 cursor-not-allowed'
              }`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Vertrag hinzufügen</span>
            </button>
          </div>
        </div>

        {/* Praxisnahe deutsche 1-Klick-Vorlagen */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2.5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-[#efe7dd]/45 mr-0.5 whitespace-nowrap">
            1-Klick-Vorlagen:
          </span>
          {QUICK_TEMPLATES.map((tpl, idx) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => handleAddTemplate(tpl)}
              className={`${
                !showAllTemplatesMobile && idx >= 3 ? 'hidden lg:inline-flex' : 'inline-flex'
              } min-h-[44px] lg:min-h-[34px] items-center rounded-full border border-white/10 bg-[#0b0b0b] px-3 lg:px-2 text-[11px] lg:text-[10px] text-[#efe7dd]/70 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer tabular-nums whitespace-nowrap`}
            >
              + {tpl.label}
            </button>
          ))}
          {QUICK_TEMPLATES.length > 3 && (
            <button
              type="button"
              aria-expanded={showAllTemplatesMobile}
              onClick={() => setShowAllTemplatesMobile((v) => !v)}
              className="lg:hidden inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-3 text-[11px] font-semibold text-[#e0937a] transition cursor-pointer whitespace-nowrap"
            >
              <span>{showAllTemplatesMobile ? 'Weniger' : `Alle Vorlagen (${QUICK_TEMPLATES.length})`}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showAllTemplatesMobile ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
      </form>

      {/* Kategorie-Verteilungs-Balken & Fixkosten-Abgleich */}
      {subscriptionsList.length > 0 && (
        <div className="wb-print-bg-soft rounded-xl border border-white/[0.08] bg-[#0e0e0f] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs tabular-nums">
            <p className="text-[#efe7dd]/80 leading-snug">
              Erfasst:{' '}
              <strong className="text-[#efe7dd]">
                {formatEuro(totals.totalMonthly)} / Mt.
              </strong>
              {monthlyFixed > 0 && totals.totalMonthly <= monthlyFixed && (
                <span>
                  {' '}
                  · Noch nicht einzeln erfasst (zu {formatEuro(monthlyFixed)} Fixkosten):{' '}
                  <strong className="text-[#e0937a]">
                    {formatEuro(monthlyFixed - totals.totalMonthly)} / Mt.
                  </strong>
                </span>
              )}
              {monthlyNet > 0 && (
                <span className="text-[#efe7dd]/55">
                  {' '}
                  ({formatPercent(totals.netSharePct, 1, 1)} vom Netto)
                </span>
              )}
            </p>
            <div className="wb-no-print flex flex-wrap items-center gap-3 self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#0b0b0b] px-3 lg:px-2.5 text-[11px] font-medium text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3 w-3" />
                <span>CSV exportieren</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeSubscriptionsList([]);
                  setTransferDone(false);
                  setFilterMode('all');
                  setEditingId(null);
                  setEditDraft(null);
                }}
                className="inline-flex min-h-[44px] lg:min-h-[34px] items-center gap-1 text-[11px] text-[#efe7dd]/50 hover:text-[#c96a61] transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Liste leeren</span>
              </button>
            </div>
          </div>

          {monthlyFixed > 0 && totals.totalMonthly > monthlyFixed && (
            <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] ${STATUS_HINT.box}`}>
              <span className="tabular-nums">
                Deine erfassten Verträge ({formatEuro(totals.totalMonthly)}/Mt.) liegen über den hinterlegten Fixkosten ({formatEuro(monthlyFixed)}/Mt.).
              </span>
              {onJumpToFundament && (
                <button
                  type="button"
                  onClick={onJumpToFundament}
                  className="inline-flex items-center gap-1 font-semibold text-[#e0937a] hover:text-[#f3c1ae] transition cursor-pointer whitespace-nowrap"
                >
                  <span>Fixkosten in Fundament prüfen</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {totals.categories.map((c) => (
              <div
                key={c.cat}
                title={`${c.cat}: ${formatEuro(c.amount)}/Mt. (${Math.round(c.share)} %)`}
                className="h-full transition-all duration-300"
                style={{ width: `${c.share}%`, backgroundColor: c.color }}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-x-3.5 gap-y-1.5 text-[10.5px] tabular-nums">
            {totals.categories.map((c) => (
              <span key={c.cat} className="inline-flex items-center gap-1.5 text-[#efe7dd]/75">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: c.color }}
                />
                <span>{c.cat}</span>
                <strong className="text-[#efe7dd]">{formatEuro(c.amount)}</strong>
                <span className="text-[#efe7dd]/45">({Math.round(c.share)} %)</span>
              </span>
            ))}
          </div>

          {totals.hasNonMonthly && (
            <p className={`rounded-lg border px-3 py-2 text-[11px] leading-snug tabular-nums ${STATUS_HINT.box}`}>
              Für nicht-monatliche Verträge solltest du rund{' '}
              <strong>{formatEuro(totals.nonMonthlyReserve)} / Mt.</strong> separat zurücklegen,
              damit im Januar oder Quartal keine Rechnung überrascht.
            </p>
          )}
        </div>
      )}

      {/* Filter-/Sortier-Zeile (ab >= 4 Einträgen) */}
      {subscriptionsList.length >= 4 && (
        <div className="wb-no-print flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all' as const, label: `Alle (${subscriptionsList.length})` },
              { id: 'review' as const, label: `Zum Prüfen (${totals.reviewCount})` },
              { id: 'highest' as const, label: 'Höchster Betrag' },
              { id: 'deadline' as const, label: 'Nächste Frist' },
            ]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`min-h-[36px] rounded-full border px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                filterMode === f.id
                  ? 'border-[#e0937a]/65 bg-[#e0937a]/15 text-[#e0937a]'
                  : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Liste oder ruhiger Leer-Zustand inkl. Beispiel-Set */}
      {subscriptionsList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#0c0c0d]/70 px-4 py-6 text-center space-y-3">
          <p className="text-xs text-[#efe7dd]/60">
            Noch keine eigenen Verträge eingetragen. Nutze das Formular oben, eine Vorlage oder teste das Cockpit mit einem Muster-Set.
          </p>
          <button
            type="button"
            onClick={() => {
              onChangeSubscriptionsList(buildExampleContracts());
              setTransferDone(false);
            }}
            className="wb-no-print inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/10 px-4 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Beispiel-Set laden</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {displayedItems.map((item) => {
            const mEq = monthlyEquivalent(item);
            const isReview = item.status === 'review';
            const deadline = calcContractDeadline(item);
            const isEditing = editingId === item.id && editDraft !== null;

            if (isEditing && editDraft) {
              return (
                <div
                  key={item.id}
                  className="wb-no-print rounded-xl border border-[#e0937a]/45 bg-[#171311] p-3.5 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
                    <input
                      type="text"
                      value={editDraft.name}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, name: e.target.value })
                      }
                      aria-label="Vertragsname bearbeiten"
                      className="min-h-[40px] lg:col-span-2 rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatIntegerDE(editDraft.amount)}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '');
                        const num = digits === '' ? 0 : Number(digits);
                        if (Number.isFinite(num)) {
                          setEditDraft({ ...editDraft, amount: clamp(num, 0, 100_000) });
                        }
                      }}
                      aria-label="Betrag bearbeiten"
                      className="min-h-[40px] rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                    />
                    <QuietSelect
                      ariaLabel="Rhythmus bearbeiten"
                      sheetTitle="Abrechnungsrhythmus"
                      value={editDraft.rhythm}
                      onChange={(val) =>
                        setEditDraft({
                          ...editDraft,
                          rhythm: val as SubscriptionRhythm,
                        })
                      }
                      options={[
                        { value: 'monthly', label: 'Monatlich' },
                        { value: 'quarterly', label: 'Quartalsweise' },
                        { value: 'yearly', label: 'Jährlich' },
                      ]}
                      compact
                      triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                    />
                    <QuietSelect
                      ariaLabel="Kategorie bearbeiten"
                      sheetTitle="Kategorie"
                      value={editDraft.category}
                      onChange={(val) =>
                        setEditDraft({
                          ...editDraft,
                          category: val as SubscriptionCategory,
                        })
                      }
                      options={SUB_CATEGORIES.map((cat) => ({
                        value: cat,
                        label: cat,
                      }))}
                      compact
                      className="lg:col-span-2"
                      triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        value={editDraft.cancelDate}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, cancelDate: e.target.value })
                        }
                        style={{ colorScheme: 'dark' }}
                        className="min-h-[40px] rounded-lg border border-white/15 bg-[#0b0b0b] px-2.5 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a] [color-scheme:dark]"
                      />
                      <QuietSelect
                        ariaLabel="Kündigungsfrist bearbeiten"
                        sheetTitle="Kündigungsfrist"
                        value={String(editDraft.noticePeriodMonths)}
                        onChange={(val) =>
                          setEditDraft({
                            ...editDraft,
                            noticePeriodMonths: Number(val) as NoticePeriodMonths,
                          })
                        }
                        options={[
                          { value: '1', label: 'Jederzeit / 1 Mt.' },
                          { value: '3', label: '3 Monate' },
                          { value: '6', label: '6 Monate' },
                        ]}
                        compact
                        className="w-[155px]"
                        triggerClassName="bg-[#0b0b0b] text-xs rounded-lg"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[#e0937a] px-3 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Speichern</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft(null);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs font-medium text-[#efe7dd]/70 hover:text-[#efe7dd] transition cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Abbrechen</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className={`wb-print-bg-soft flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 transition-colors ${
                  deadline?.urgency === 'urgent' || deadline?.urgency === 'past'
                    ? `${STATUS_CAUTION.border} bg-[#181212]`
                    : isReview
                      ? `${STATUS_HINT.border} bg-[#181412]`
                      : 'border-white/[0.07] bg-[#0e0e0f]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#efe7dd] wb-print-ink truncate">
                      {item.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#efe7dd]/65">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                      />
                      {item.category}
                    </span>
                    {item.isExample && (
                      <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9.5px] uppercase tracking-wider text-[#efe7dd]/50">
                        Muster
                      </span>
                    )}
                    {deadline && deadline.urgency === 'past' && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_CAUTION.pill}`}
                      >
                        Frist abgelaufen
                      </span>
                    )}
                    {deadline && deadline.urgency === 'urgent' && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_CAUTION.pill}`}
                      >
                        Dringend prüfen
                      </span>
                    )}
                    {deadline && deadline.urgency === 'soon' && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_HINT.pill}`}
                      >
                        Bald Frist
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#efe7dd]/60 tabular-nums">
                    {formatEuro(item.amount)} {rhythmLabel(item.rhythm)}
                    {item.rhythm !== 'monthly' && (
                      <span> (ca. {formatEuro(mEq)} / Mt. Rücklage)</span>
                    )}
                    {deadline && (
                      <span>
                        {' '}
                        · Letzte Kündigung:{' '}
                        <strong
                          className={
                            deadline.urgency === 'urgent' || deadline.urgency === 'past'
                              ? STATUS_CAUTION.text
                              : deadline.urgency === 'soon'
                                ? STATUS_HINT.text
                                : 'text-[#efe7dd]/80'
                          }
                        >
                          {formatDateShortDE(deadline.lastCancelIso)}
                        </strong>
                        {typeof item.noticePeriodMonths === 'number' &&
                          item.noticePeriodMonths > 0 && (
                            <span className="text-[#efe7dd]/45">
                              {' '}
                              ({item.noticePeriodMonths} Mt. vor{' '}
                              {formatDateShortDE(item.cancelDate ?? '')})
                            </span>
                          )}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-[#efe7dd] tabular-nums mr-1">
                    {formatEuro(mEq)}/Mt.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(item.id)}
                    className={`min-h-[44px] sm:min-h-[40px] rounded-lg border px-3 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                      isReview
                        ? STATUS_HINT.pill
                        : 'border-white/[0.12] bg-[#141415] text-[#efe7dd]/70 hover:border-white/25'
                    }`}
                  >
                    {isReview ? 'Prüfen' : 'Behalten'}
                  </button>
                  {deadline && (
                    <button
                      type="button"
                      onClick={() => handleExportIcs(item)}
                      className="wb-no-print inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 text-[11px] font-medium text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer whitespace-nowrap"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 shrink-0" />
                      <span>Erinnerung (.ics)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStartEdit(item)}
                    aria-label={`${item.name} bearbeiten`}
                    className="wb-no-print inline-flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0b0b0b] text-[#efe7dd]/55 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label={`${item.name} löschen`}
                    className="wb-no-print inline-flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-white/10 bg-[#0b0b0b] text-[#efe7dd]/50 hover:border-[#c96a61]/45 hover:text-[#c96a61] transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Feedback & Direkt-Übernahme in Challenge */}
      {(icsFeedback || csvFeedback || transferDone || totals.reviewCount > 0) && (
        <div className="wb-no-print flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="space-y-0.5">
            {icsFeedback && (
              <p className={`text-[11px] ${STATUS_POSITIVE.text}`}>{icsFeedback}</p>
            )}
            {csvFeedback && (
              <p className={`text-[11px] ${STATUS_POSITIVE.text}`}>{csvFeedback}</p>
            )}
            {transferDone && (
              <p className={`inline-flex items-center gap-1 text-[11px] font-medium ${STATUS_POSITIVE.text}`}>
                <Check className="h-3.5 w-3.5" />
                <span>Übernommen — prüfe die Challenge-Regler direkt darunter.</span>
              </p>
            )}
          </div>
          {totals.reviewCount > 0 && (
            <button
              type="button"
              onClick={handleImportClick}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${STATUS_POSITIVE.pill} hover:brightness-110`}
            >
              <span>
                {transferDone
                  ? 'Übernommen ✓'
                  : `Prüfen-Summe (${formatEuro(totals.reviewMonthly)}) in Challenge übernehmen`}
              </span>
              {!transferDone && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
