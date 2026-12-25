import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Printer,
  RotateCcw,
  Lock,
  Unlock,
  Check,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Layers,
  Activity,
  TrendingUp,
  Sliders,
  ClipboardCheck,
  Sparkles,
  BookOpen,
  Wallet,
  Percent,
  Shield,
  KeyRound,
  X,
  RefreshCw,
  Clock,
  Target,
  AlertTriangle,
  FileText,
  Scale,
  Calendar,
} from 'lucide-react';

// ============================================================================
// ZUGANGSCODE FÜR MENTORING-TEILNEHMER (clientseitig, ohne Backend)
// ----------------------------------------------------------------------------
// So änderst du den Code später:
//   1. Trage unten den neuen Code ein (Groß-/Kleinschreibung wird ignoriert).
//   2. Veröffentliche die Seite neu.
//   3. Bereits entsperrte Browser speichern nur einen Hash des Codes und fallen
//      nach einem Code-Wechsel automatisch wieder in den Vorschau-Modus zurück.
// ============================================================================
const MENTORING_ACCESS_CODE = 'YAGIBASAN2026';
const UNLOCK_STORAGE_KEY = 'yc_dashboard_unlocked_v1';

// localStorage-Key erhöht auf v2, damit neue Standard-Beispielwerte sofort geladen werden
const STORAGE_KEY = 'yc_mentoring_workbook_v2';
const LOGO_SRC = '/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png';
const INFLATION_RATE = 0.02;

/** Deterministischer einfacher Hash (FNV-1a) für lokalen Code-Abgleich. */
const hashAccessCode = (raw: string): string => {
  const normalized = raw.trim().toUpperCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `yc_h_${(h >>> 0).toString(16)}`;
};

const EXPECTED_UNLOCK_HASH = hashAccessCode(MENTORING_ACCESS_CODE);

export interface FinanzDashboardProps {
  /** Rückkehr zur Startseite */
  onBack: () => void;
  /** Öffnet das bestehende kostenlose Erstgespräch / Mentoring-Audit Modal */
  onOpenAudit: () => void;
}

type TabId =
  | 'fundament'
  | 'einstieg'
  | 'stresstest'
  | 'projektion'
  | 'stellschrauben'
  | 'regeln';

type BlockId = 'notgroschen' | 'reserve' | 'weltEtf' | 'cashflow' | 'satelliten';

type EntryDuration = 'sofort' | '6' | '12' | '24';

interface BlockMeta {
  id: BlockId;
  name: string;
  shortName: string;
  color: string;
  gradStart: string;
  gradEnd: string;
  expectedReturn: number;
  crashFactor: number;
  isGrowth: boolean;
  isLiquid: boolean;
  role: string;
  logic: string;
  alternatives: string;
}

interface PhaseChecklistItem {
  id: string;
  phase: string;
  title: string;
  desc: string;
}

interface DashboardState {
  updatedAt: string;
  name: string;
  age: number;
  targetAge: number;
  monthlyNet: number;
  monthlyFixed: number;
  emergencyTargetMonths: number;
  startCapital: number;
  monthlySavings: number;
  targetCapital: number;
  planAlloc: Record<BlockId, number>;
  entryDuration: EntryDuration;
  entryOnlyInvestable: boolean;
  parkReservePct: number;
  entryChecked: Record<string, boolean>;
  entryNotes: Record<string, string>;
  crashPercent: number;
  emergencyRuleText: string;
  projectionYears: number;
  baseReturn: number;
  projectionUseCustom: boolean;
  adjustInflation: boolean;
  customAlloc: Record<BlockId, number>;
  lockedBlocks: Record<BlockId, boolean>;
  moduleChecked: Record<string, boolean>;
  auditChecklist: Record<string, boolean>;
  auditNotes: string;
}

const BLOCKS: readonly BlockMeta[] = [
  {
    id: 'notgroschen',
    name: 'Notgroschen / Tagesgeld',
    shortName: 'Notgroschen',
    color: '#e5dcd0',
    gradStart: '#efe7dd',
    gradEnd: '#d5cbbd',
    expectedReturn: 2.0,
    crashFactor: 0.0,
    isGrowth: false,
    isLiquid: true,
    role: 'Liquiditätsanker für unerwartete Ausgaben – schützt davor, im schlechtesten Moment verkaufen zu müssen.',
    logic: '3 bis 6 Monatsausgaben auf einem separaten, täglich verfügbaren Konto halten. Keine Rendite-Optimierung auf Kosten der Sicherheit.',
    alternatives: 'Abgegrenzt von Girokonto-Rücklagen, Festgeld mit Bindefrist oder Geldmarkt-Strukturen für länger planbare Beträge.',
  },
  {
    id: 'reserve',
    name: 'Kurzfrist-Reserve',
    shortName: 'Reserve',
    color: '#a89b8d',
    gradStart: '#a89b8d',
    gradEnd: '#84786b',
    expectedReturn: 2.8,
    crashFactor: 0.05,
    isGrowth: false,
    isLiquid: true,
    role: 'Planbare Ausgaben der nächsten 1–3 Jahre (Umzug, Weiterbildung, Auto) oder ruhige Trockenpulver-Reserve.',
    logic: 'Alles Geld, das absehbar bald gebraucht wird, gehört nicht in schwankende Aktienmärkte. Kurze Bindung hält Schwankungen minimal.',
    alternatives: 'Abgegrenzt von langfristigen Anleihen mit Zinsänderungsrisiko oder volatilen Aktienbausteinen.',
  },
  {
    id: 'weltEtf',
    name: 'Welt-ETF Kern',
    shortName: 'Welt-ETF',
    color: '#e0937a',
    gradStart: '#e9a892',
    gradEnd: '#d47d63',
    expectedReturn: 7.0,
    crashFactor: 1.0,
    isGrowth: true,
    isLiquid: false,
    role: 'Langfristiger Wachstumsmotor – breit gestreut über Tausende Unternehmen weltweit als tragendes Fundament.',
    logic: 'Diszipliniertes, automatisiertes Investieren über Jahrzehnte reduziert Einzelrisiken und nutzt den globalen Produktivitätsfortschritt.',
    alternatives: 'Abgegrenzt von konzentrierten Sektorwetten, aktivem Trading oder kurzfristiger Marktspekulation.',
  },
  {
    id: 'cashflow',
    name: 'Cashflow-Baustein',
    shortName: 'Cashflow',
    color: '#c47a63',
    gradStart: '#c47a63',
    gradEnd: '#9c5944',
    expectedReturn: 6.2,
    crashFactor: 0.85,
    isGrowth: true,
    isLiquid: false,
    role: 'Planbare laufende Ausschüttungen für psychologische Ruhe und schrittweisen Aufbau eines passiven Einkommensstroms.',
    logic: 'Qualitätsorientierte Ausschütter können in Seitwärts- oder Stressphasen die Haltedisziplin stärken – Fokus auf Substanz, nicht nur Renditehöhe.',
    alternatives: 'Abgegrenzt von hochriskanten Hochzins-Konstrukten oder reinen Dividendenjäger-Modellen mit hoher Ausschüttungsquote.',
  },
  {
    id: 'satelliten',
    name: 'Wachstums-Satelliten',
    shortName: 'Satelliten',
    color: '#d4b37e',
    gradStart: '#dbc092',
    gradEnd: '#b69158',
    expectedReturn: 8.5,
    crashFactor: 1.25,
    isGrowth: true,
    isLiquid: false,
    role: 'Bewusst begrenzter Beimischungs-Bereich für höhere langfristige Überzeugungen und Lernpraxis.',
    logic: 'Strenge Deckelung schützt das Gesamtdepot davor, dass einzelne Schwankungen den Gesamtplan gefährden. Erst nach stehendem Kern.',
    alternatives: 'Abgegrenzt von Hebelprodukten, Daytrading oder unkontrollierten Trend-Käufen ohne Ausstiegsregel.',
  },
];

const ALLOC_PRESETS: Record<
  'konservativ' | 'weltEtf' | 'wachstum',
  { label: string; desc: string; alloc: Record<BlockId, number> }
> = {
  konservativ: {
    label: 'Konservativ',
    desc: 'Mehr Ruhe & Liquidität',
    alloc: { notgroschen: 20, reserve: 25, weltEtf: 35, cashflow: 15, satelliten: 5 },
  },
  weltEtf: {
    label: 'Welt-ETF-Kern',
    desc: 'Ausgewogene Basis',
    alloc: { notgroschen: 15, reserve: 10, weltEtf: 50, cashflow: 15, satelliten: 10 },
  },
  wachstum: {
    label: 'Wachstumsorientiert',
    desc: 'Langer Horizont',
    alloc: { notgroschen: 10, reserve: 5, weltEtf: 55, cashflow: 12, satelliten: 18 },
  },
};

const MODULES_16: readonly PhaseChecklistItem[] = [
  { id: 'm1', phase: '01 Fundament & Neustart', title: 'Geld- & Systemverständnis klären', desc: 'Inflation, Kaufkraft und das eigene Kontenmodell sauber aufsetzen.' },
  { id: 'm2', phase: '01 Fundament & Neustart', title: 'Einnahmen- & Fixkosten-Check', desc: 'Alle wiederkehrenden Abbuchungen erfassen und Einsparpotenziale markieren.' },
  { id: 'm3', phase: '01 Fundament & Neustart', title: '100-Euro-Challenge umsetzen', desc: 'Ungenutzte Verträge und Abos beenden, freie Sparrate erhöhen.' },
  { id: 'm4', phase: '01 Fundament & Neustart', title: 'Notgroschen-Ziel definieren', desc: '3–6 Monatsausgaben auf einem separaten Tagesgeldkonto verankern.' },
  { id: 'm5', phase: '02 Basics & ETF-Automatik', title: 'Mehrkonten-Struktur einrichten', desc: 'Gehalts-, Fixkosten-, Spaß- und Investmentkonto klar trennen.' },
  { id: 'm6', phase: '02 Basics & ETF-Automatik', title: 'Depot- & Broker-Ordnung prüfen', desc: 'Gebühren, Ausführungskosten und Freistellungsauftrag sauber hinterlegen.' },
  { id: 'm7', phase: '02 Basics & ETF-Automatik', title: 'Welt-ETF-Kern definieren', desc: 'Breite Streuung, Kostenquote (TER) und Ausschüttungsart verstehen.' },
  { id: 'm8', phase: '02 Basics & ETF-Automatik', title: 'Sparplan automatisieren', desc: 'Dauerauftrag direkt nach Gehaltseingang – kein manuelles Zögern.' },
  { id: 'm9', phase: '03 Einzelaktien-Filter', title: 'Geschäftsmodell-Filter anwenden', desc: 'Nur Strukturen prüfen, die in 3 klaren Sätzen verständlich sind.' },
  { id: 'm10', phase: '03 Einzelaktien-Filter', title: 'Cashflow & Bilanz einordnen', desc: 'Verschuldung, Gewinnstabilität und Ausschüttungsfähigkeit bewerten.' },
  { id: 'm11', phase: '03 Einzelaktien-Filter', title: 'Satelliten-Obergrenze festlegen', desc: 'Maximaler Depot-Anteil und Positionsgröße schriftlich deckeln.' },
  { id: 'm12', phase: '03 Einzelaktien-Filter', title: 'Ruhige Ausführungsregeln definieren', desc: 'Feste Handelszeiten und Limit-Disziplin statt Börsen-News-Hektik.' },
  { id: 'm13', phase: '04 Absicherung & Freiheit', title: 'Crash- & Stresstest-Protokoll', desc: 'Schriftliche Regel für −15 %, −30 % und −50 % Marktphasen.' },
  { id: 'm14', phase: '04 Absicherung & Freiheit', title: 'Rebalancing-Rhythmus planen', desc: 'Ein- bis zweimal jährlich ruhig zur Zielallokation zurückführen.' },
  { id: 'm15', phase: '04 Absicherung & Freiheit', title: 'Steuer- & FIFO-Ordnung prüfen', desc: 'Freibeträge, Teilfreistellung und Unterlagen sauber dokumentieren.' },
  { id: 'm16', phase: '04 Absicherung & Freiheit', title: 'Freiheits- & Zielalter-Plan aktualisieren', desc: 'Entnahmemodell, Zielkapital und jährlichen Kassensturz terminieren.' },
];

const AUDIT_PROTOCOL_ITEMS: readonly { id: string; cadence: string; label: string }[] = [
  { id: 'q-savings', cadence: 'Quartal', label: 'Sparrate prüfen & bei Gehaltserhöhung anpassen' },
  { id: 'q-emergency', cadence: 'Quartal', label: 'Notgroschen-Höhe gegen aktuelle Fixkosten checken' },
  { id: 'y-alloc', cadence: 'Halbjahr / Jahr', label: 'Gewichtung der Bausteine prüfen & sanft nachführen' },
  { id: 'y-tax', cadence: 'Jahr', label: 'Freistellungsauftrag & Jahresbilanz im Broker abgleichen' },
];

const MANIFEST_PRINCIPLES: readonly { num: string; title: string; text: string }[] = [
  { num: '01', title: 'Zeit als Hebel', text: 'Geduld schlägt Hektik – echter Aufbau entsteht über Jahrzehnte statt Quartale.' },
  { num: '02', title: 'Fokus vor blinder Breite', text: 'Ein solider Kern gibt Ruhe, Ergänzungen folgen nur bei echtem Verständnis.' },
  { num: '03', title: 'Schwankungen aushalten', text: 'Rote Kurse sind der normale Preis am Markt, kein Grund für Panik.' },
  { num: '04', title: 'Kühler Kopf statt Schlagzeilen', text: 'Zahlen, Logik und klare Regeln entscheiden – nicht Eilmeldungen oder Bauchgefühl.' },
  { num: '05', title: 'Werte für Generationen', text: 'Kein kurzfristiger Status, sondern Substanz und Wahlfreiheit für die Zeit nach uns.' },
  { num: '06', title: 'Eigenverantwortung leben', text: 'Du bist der Architekt deines Plans – ruhig bleiben, wenn es unruhig wird.' },
];

const HISTORICAL_CRASHES: readonly { title: string; period: string; marketDropPct: number; note: string }[] = [
  { title: 'Technologie-Blase', period: 'ca. 2000–2002', marketDropPct: 50, note: 'Breite Aktienmärkte verloren grob die Hälfte.' },
  { title: 'Globale Finanzkrise', period: 'ca. 2008', marketDropPct: 55, note: 'Heftigster Rückgang der letzten Jahrzehnte.' },
  { title: 'Pandemie-Einbruch', period: '2020', marketDropPct: 34, note: 'Sehr schneller Fall, ebenso rasche Erholung.' },
];

const DEFAULT_STATE: DashboardState = {
  updatedAt: new Date().toISOString().slice(0, 10),
  name: 'Alex',
  age: 26,
  targetAge: 52,
  monthlyNet: 3000,
  monthlyFixed: 1500,
  emergencyTargetMonths: 6,
  startCapital: 30000,
  monthlySavings: 500,
  targetCapital: 500000,
  planAlloc: { notgroschen: 15, reserve: 10, weltEtf: 50, cashflow: 15, satelliten: 10 },
  entryDuration: '12',
  entryOnlyInvestable: true,
  parkReservePct: 20,
  entryChecked: { 'p1-1': true, 'p1-2': true },
  entryNotes: {},
  crashPercent: 30,
  emergencyRuleText:
    'Ich halte meinen automatisierten Sparplan ohne Unterbrechung weiter aufrecht, öffne mein Depot höchstens einmal im Monat und schichte erst ab −20 % / −30 % gemäß vorher festgelegter Tranchen ruhig aus meiner Reserve um.',
  projectionYears: 26,
  baseReturn: 5.86,
  projectionUseCustom: false,
  adjustInflation: false,
  customAlloc: { notgroschen: 15, reserve: 10, weltEtf: 50, cashflow: 15, satelliten: 10 },
  lockedBlocks: { notgroschen: false, reserve: false, weltEtf: false, cashflow: false, satelliten: false },
  moduleChecked: { m1: true, m2: true, m4: true },
  auditChecklist: { 'q-savings': true },
  auditNotes: '',
};

const TABS: readonly {
  id: TabId;
  desktopLabel: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'fundament', desktopLabel: 'Fundament', mobileLabel: 'Fundament', icon: Layers },
  { id: 'einstieg', desktopLabel: 'Einstieg', mobileLabel: 'Einstieg', icon: BookOpen },
  { id: 'stresstest', desktopLabel: 'Stresstest', mobileLabel: 'Stresstest', icon: Activity },
  { id: 'projektion', desktopLabel: 'Projektion', mobileLabel: 'Projektion', icon: TrendingUp },
  { id: 'stellschrauben', desktopLabel: 'Stellschrauben', mobileLabel: 'Vergleich', icon: Sliders },
  { id: 'regeln', desktopLabel: 'Regeln & Audit', mobileLabel: 'Regeln', icon: ClipboardCheck },
];

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatAxisEuro = (value: number): string => {
  if (value === 0) return '0 €';
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: m % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(m)} Mio.`;
  }
  if (value >= 1000) {
    return `${new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value / 1000)}k €`;
  }
  return `${Math.round(value)} €`;
};

const formatPercent = (value: number, maxDec = 1, minDec = 0): string =>
  `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  }).format(value)} %`;

const formatDateDE = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

const formatMonthsDuration = (months: number | null): string => {
  if (months === null) return 'Über 40 Jahre';
  if (months <= 0) return '0 Monate';
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} ${m === 1 ? 'Monat' : 'Monate'}`;
  if (m === 0) return `${y} ${y === 1 ? 'Jahr' : 'Jahre'}`;
  return `${y} J. · ${m} Mt.`;
};

const getNiceYAxis = (rawMax: number): { max: number; ticks: number[] } => {
  if (rawMax <= 0) return { max: 1000, ticks: [0, 500, 1000] };
  const targetSteps = 4;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  let niceNorm = 1;
  if (norm <= 1) niceNorm = 1;
  else if (norm <= 2) niceNorm = 2;
  else if (norm <= 2.5) niceNorm = 2.5;
  else if (norm <= 5) niceNorm = 5;
  else niceNorm = 10;

  const step = niceNorm * mag;
  const count = Math.max(2, Math.ceil(rawMax / step));
  const niceMax = step * count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i += 1) ticks.push(step * i);
  return { max: niceMax, ticks };
};

const calcWeightedReturn = (alloc: Record<BlockId, number>): number => {
  let sumPct = 0;
  let weighted = 0;
  for (const b of BLOCKS) {
    const pct = alloc[b.id] ?? 0;
    sumPct += pct;
    weighted += pct * b.expectedReturn;
  }
  return sumPct > 0 ? weighted / sumPct : 0;
};

const calcCrashFactor = (alloc: Record<BlockId, number>): number => {
  let sumPct = 0;
  let weighted = 0;
  for (const b of BLOCKS) {
    const pct = alloc[b.id] ?? 0;
    sumPct += pct;
    weighted += pct * b.crashFactor;
  }
  return sumPct > 0 ? weighted / sumPct : 0;
};

/** Präzise effektive Monatsverzinsung: i_m = (1 + r)^(1/12) - 1 */
const calcFutureValue = (
  start: number,
  monthly: number,
  years: number,
  annualRatePct: number,
  adjustInflation: boolean
): { total: number; contributions: number; gain: number } => {
  const nominal = annualRatePct / 100;
  const effAnnual = adjustInflation
    ? (1 + nominal) / (1 + INFLATION_RATE) - 1
    : nominal;
  const monthlyRate = Math.pow(1 + effAnnual, 1 / 12) - 1;
  let bal = start;
  let contrib = start;
  for (let m = 0; m < years * 12; m += 1) {
    bal = bal * (1 + monthlyRate) + monthly;
    contrib += monthly;
  }
  return { total: bal, contributions: contrib, gain: bal - contrib };
};

const calcCrossoverYear = (
  start: number,
  monthly: number,
  annualRatePct: number
): number | null => {
  const monthlyRate = Math.pow(1 + annualRatePct / 100, 1 / 12) - 1;
  let bal = start;
  const annualContribution = monthly * 12;
  if (annualContribution <= 0) return start > 0 ? 1 : null;
  for (let y = 1; y <= 60; y += 1) {
    const startYearBal = bal;
    for (let m = 0; m < 12; m += 1) {
      bal = bal * (1 + monthlyRate) + monthly;
    }
    const yearlyInterest = bal - startYearBal - annualContribution;
    if (yearlyInterest >= annualContribution) {
      return y;
    }
  }
  return null;
};

const calcYearsToTargetExact = (
  start: number,
  monthly: number,
  target: number,
  annualRatePct: number,
  adjustInflation: boolean
): number | null => {
  if (start >= target) return 0;
  const nominal = annualRatePct / 100;
  const effAnnual = adjustInflation
    ? (1 + nominal) / (1 + INFLATION_RATE) - 1
    : nominal;
  const monthlyRate = Math.pow(1 + effAnnual, 1 / 12) - 1;
  let bal = start;
  for (let m = 1; m <= 60 * 12; m += 1) {
    bal = bal * (1 + monthlyRate) + monthly;
    if (bal >= target) return m / 12;
  }
  return null;
};

const rebalanceAlloc = (
  current: Record<BlockId, number>,
  changedId: BlockId,
  newValue: number,
  locked: Record<BlockId, boolean>
): Record<BlockId, number> => {
  const clampedNew = clamp(Math.round(newValue), 0, 100);
  const next: Record<BlockId, number> = { ...current, [changedId]: clampedNew };

  const lockedSum = BLOCKS.reduce((acc, b) => {
    if (b.id === changedId) return acc + clampedNew;
    return locked[b.id] ? acc + current[b.id] : acc;
  }, 0);

  const adjustable = BLOCKS.filter((b) => b.id !== changedId && !locked[b.id]);
  if (adjustable.length === 0) return next;

  const remainingTarget = 100 - lockedSum;
  if (remainingTarget <= 0) {
    for (const b of adjustable) next[b.id] = 0;
    return next;
  }

  const adjustableSum = adjustable.reduce((acc, b) => acc + current[b.id], 0);
  let distributed = 0;

  adjustable.forEach((b, idx) => {
    if (idx === adjustable.length - 1) {
      next[b.id] = Math.max(0, remainingTarget - distributed);
    } else {
      const share =
        adjustableSum > 0
          ? Math.round((current[b.id] / adjustableSum) * remainingTarget)
          : Math.round(remainingTarget / adjustable.length);
      next[b.id] = Math.max(0, share);
      distributed += next[b.id];
    }
  });

  return next;
};

const loadInitialState = (): DashboardState => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<DashboardState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      planAlloc: { ...DEFAULT_STATE.planAlloc, ...(parsed.planAlloc ?? {}) },
      customAlloc: { ...DEFAULT_STATE.customAlloc, ...(parsed.customAlloc ?? {}) },
      lockedBlocks: { ...DEFAULT_STATE.lockedBlocks, ...(parsed.lockedBlocks ?? {}) },
      entryChecked: { ...DEFAULT_STATE.entryChecked, ...(parsed.entryChecked ?? {}) },
      entryNotes: { ...DEFAULT_STATE.entryNotes, ...(parsed.entryNotes ?? {}) },
      moduleChecked: { ...DEFAULT_STATE.moduleChecked, ...(parsed.moduleChecked ?? {}) },
      auditChecklist: { ...DEFAULT_STATE.auditChecklist, ...(parsed.auditChecklist ?? {}) },
      entryOnlyInvestable:
        typeof parsed.entryOnlyInvestable === 'boolean'
          ? parsed.entryOnlyInvestable
          : DEFAULT_STATE.entryOnlyInvestable,
      projectionUseCustom:
        typeof parsed.projectionUseCustom === 'boolean'
          ? parsed.projectionUseCustom
          : false,
    };
  } catch {
    return DEFAULT_STATE;
  }
};

const loadInitialUnlocked = (): boolean => {
  try {
    return window.localStorage.getItem(UNLOCK_STORAGE_KEY) === EXPECTED_UNLOCK_HASH;
  } catch {
    return false;
  }
};

interface UnitNumberInputProps {
  label: string;
  unit: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  accent?: boolean;
  onChange: (val: number) => void;
}

const UnitNumberInput: React.FC<UnitNumberInputProps> = ({
  label,
  unit,
  value,
  min,
  max,
  step,
  accent = false,
  onChange,
}) => (
  <label className="block min-w-0">
    <span className="wb-print-muted block text-[11px] font-medium text-[#efe7dd]/75 truncate">
      {label}
    </span>
    <div className="relative mt-1.5">
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-10 text-sm font-medium tabular-nums outline-none transition-all hover:border-white/25 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25 ${
          accent ? 'text-[#e0937a] font-semibold' : 'text-[#efe7dd]'
        }`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/65 wb-print-muted"
      >
        {unit}
      </span>
    </div>
  </label>
);

interface LockedSectionOverlayProps {
  isUnlocked: boolean;
  title: string;
  description: string;
  onOpenAudit: () => void;
  onOpenCodeModal: () => void;
  children: React.ReactNode;
  className?: string;
}

const LockedSectionOverlay: React.FC<LockedSectionOverlayProps> = ({
  isUnlocked,
  title,
  description,
  onOpenAudit,
  onOpenCodeModal,
  children,
  className = '',
}) => {
  if (isUnlocked) {
    return <div className={className}>{children}</div>;
  }
  return (
    <div
      className={`relative rounded-2xl overflow-hidden max-h-[420px] md:max-h-[480px] ${className}`}
    >
      <div className="blur-[7px] opacity-35 pointer-events-none select-none">
        {children}
      </div>
      {/* Weicher dunkler Fade-Verlauf nach unten */}
      <div
        aria-hidden="true"
        className="wb-no-print pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#111111] via-[#111111]/85 to-transparent z-10"
      />
      <div className="wb-no-print absolute inset-0 flex items-start justify-center pt-12 sm:pt-16 md:items-center md:pt-0 z-20 p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#e0937a]/45 bg-[#12100f]/95 backdrop-blur-md px-5 py-5 sm:px-6 sm:py-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.85),0_0_32px_rgba(224,147,122,0.18)] space-y-3.5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 text-[#e0937a]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h4 className="font-serif-elegant text-lg sm:text-xl font-bold text-[#efe7dd]">
              {title}
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-[#efe7dd]/75">{description}</p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={onOpenAudit}
              className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-sm bg-[#e0937a] px-4 py-2 text-xs font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap"
            >
              <span>Kostenloses Erstgespräch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenCodeModal}
              className="inline-flex min-h-[38px] items-center justify-center gap-1 text-xs font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 transition cursor-pointer whitespace-nowrap bg-transparent border-0"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Code eingeben</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface StyledCheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: React.ReactNode;
  badge?: string;
}

const StyledCheckbox: React.FC<StyledCheckboxProps> = ({
  checked,
  onChange,
  label,
  badge,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={onChange}
    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs sm:text-sm transition cursor-pointer ${
      checked
        ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.08]'
        : 'border-white/10 bg-[#0b0b0b]/80 hover:border-[#e0937a]/35'
    }`}
  >
    <span className="flex items-center gap-3 min-w-0">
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
            ? 'text-neutral-400 line-through'
            : 'wb-print-ink text-[#efe7dd]'
        }
      >
        {label}
      </span>
    </span>
    {badge && (
      <span className="shrink-0 rounded-full border border-white/10 bg-[#161616] px-2 py-0.5 text-[10px] font-medium text-[#efe7dd]/65 whitespace-nowrap">
        {badge}
      </span>
    )}
  </button>
);

const DeltaBadge: React.FC<{ text: string; tone?: 'pos' | 'neg' | 'neutral' }> = ({
  text,
  tone = 'neutral',
}) => {
  const cls =
    tone === 'pos'
      ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
      : tone === 'neg'
        ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
        : 'border-white/15 bg-white/[0.06] text-[#efe7dd]/75';
  return (
    <span
      className={`ml-2 inline-block rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums whitespace-nowrap align-middle ${cls}`}
    >
      {text}
    </span>
  );
};

export const FinanzDashboard: React.FC<FinanzDashboardProps> = ({
  onBack,
  onOpenAudit,
}) => {
  const [state, setState] = useState<DashboardState>(loadInitialState);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(loadInitialUnlocked);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState<boolean>(false);
  const [isPdfLockModalOpen, setIsPdfLockModalOpen] = useState<boolean>(false);
  const [codeInput, setCodeInput] = useState<string>('');
  const [codeError, setCodeError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<TabId>('fundament');
  const [selectedBlockId, setSelectedBlockId] = useState<BlockId>('weltEtf');
  const [hoveredDonutId, setHoveredDonutId] = useState<BlockId | null>(null);
  const [openEntryPhase, setOpenEntryPhase] = useState<string>('p1');
  const [hoveredEntryMonth, setHoveredEntryMonth] = useState<number | null>(null);
  const [scrubYear, setScrubYear] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [logoError, setLogoError] = useState<boolean>(false);
  const [headerHeight, setHeaderHeight] = useState<number>(61);
  const headerRef = useRef<HTMLElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const measure = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) setHeaderHeight(h);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Speicher voll / blockiert
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const updateState = <K extends keyof DashboardState>(
    key: K,
    value: DashboardState[K]
  ) => {
    setState((prev) => ({
      ...prev,
      [key]: value,
      updatedAt: new Date().toISOString().slice(0, 10),
    }));
  };

  const handleFocusNameInput = () => {
    setActiveTab('fundament');
    window.requestAnimationFrame(() => {
      setTimeout(() => {
        nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        nameInputRef.current?.focus();
        nameInputRef.current?.select();
      }, 60);
    });
  };

  const handleOpenCodeModal = () => {
    setCodeInput('');
    setCodeError('');
    setIsPdfLockModalOpen(false);
    setIsCodeModalOpen(true);
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const enteredHash = hashAccessCode(codeInput);
    if (enteredHash === EXPECTED_UNLOCK_HASH) {
      setIsUnlocked(true);
      try {
        window.localStorage.setItem(UNLOCK_STORAGE_KEY, enteredHash);
      } catch {
        // optional
      }
      setIsCodeModalOpen(false);
      setCodeError('');
      setCodeInput('');
    } else {
      setCodeError('Dieser Zugangscode ist nicht korrekt. Bitte prüfe deine Eingabe.');
    }
  };

  const handleLockDashboard = () => {
    setIsUnlocked(false);
    try {
      window.localStorage.removeItem(UNLOCK_STORAGE_KEY);
    } catch {
      // optional
    }
  };

  const handlePdfClick = () => {
    if (!isUnlocked) {
      setIsPdfLockModalOpen(true);
      return;
    }
    window.print();
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    const fresh: DashboardState = {
      ...DEFAULT_STATE,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setState(fresh);
    setConfirmReset(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // optional
    }
  };

  // --- Abgeleitete Kennzahlen (Tab 01 · Fundament) ---
  const displayName = state.name.trim() || 'Alex';
  const isPersonalProfile = state.name.trim() !== '' && state.name.trim() !== 'Alex';
  const targetProgressPct =
    state.targetCapital > 0
      ? clamp((state.startCapital / state.targetCapital) * 100, 0, 100)
      : 100;
  const targetRemainingEuro = Math.max(0, state.targetCapital - state.startCapital);

  const planTotalPct = useMemo(
    () => BLOCKS.reduce((sum, b) => sum + (state.planAlloc[b.id] ?? 0), 0),
    [state.planAlloc]
  );
  const weightedPlanReturn = useMemo(
    () => calcWeightedReturn(state.planAlloc),
    [state.planAlloc]
  );
  const savingsRatePct =
    state.monthlyNet > 0
      ? clamp((state.monthlySavings / state.monthlyNet) * 100, 0, 100)
      : 0;
  const emergencyTargetEuro = state.monthlyFixed * state.emergencyTargetMonths;
  const currentNotgroschenEuro =
    (state.startCapital * (state.planAlloc.notgroschen ?? 0)) /
    Math.max(1, planTotalPct);
  const currentReserveEuro =
    (state.startCapital * (state.planAlloc.reserve ?? 0)) /
    Math.max(1, planTotalPct);
  const liquidityCapitalEuro = currentNotgroschenEuro + currentReserveEuro;
  const investedCapitalEuro = Math.max(0, state.startCapital - liquidityCapitalEuro);
  const emergencyProgressPct =
    emergencyTargetEuro > 0
      ? clamp((currentNotgroschenEuro / emergencyTargetEuro) * 100, 0, 100)
      : 100;
  const emergencyGapEuro = Math.max(0, emergencyTargetEuro - currentNotgroschenEuro);
  const crossoverYear = useMemo(
    () =>
      calcCrossoverYear(
        state.startCapital,
        state.monthlySavings,
        weightedPlanReturn
      ),
    [state.startCapital, state.monthlySavings, weightedPlanReturn]
  );

  // --- Donut SVG-Segmente ---
  const donutSegments = useMemo(() => {
    const r = 40;
    const circumference = 2 * Math.PI * r;
    let cumulative = 0;
    const denom = Math.max(1, planTotalPct);
    const activeCount = BLOCKS.filter((b) => (state.planAlloc[b.id] ?? 0) > 0).length;
    const gap = activeCount > 1 ? 2.2 : 0;
    return BLOCKS.map((block) => {
      const pct = state.planAlloc[block.id] ?? 0;
      const frac = pct / denom;
      const rawLen = frac * circumference;
      const dashLen = pct > 0 ? Math.max(0.5, rawLen - gap) : 0;
      const dashOffset = -(cumulative * circumference + (pct > 0 ? gap / 2 : 0));
      cumulative += frac;
      return {
        block,
        pct,
        amount: (state.startCapital * pct) / denom,
        dashLen,
        dashOffset,
        circumference,
      };
    });
  }, [state.planAlloc, state.startCapital, planTotalPct]);

  const activeDonutId = hoveredDonutId ?? selectedBlockId;
  const activeDonutSeg =
    donutSegments.find((s) => s.block.id === activeDonutId) ?? donutSegments[2];

  // --- Tab 02: Einstiegs-Tranchen & Ausführungs-Matrix ---
  const entryMonthsCount =
    state.entryDuration === 'sofort' ? 1 : Number(state.entryDuration);
  const entryBaseCapital = state.entryOnlyInvestable
    ? Math.max(0, state.startCapital - currentNotgroschenEuro)
    : state.startCapital;
  const deployableCapital =
    entryBaseCapital * (1 - clamp(state.parkReservePct, 0, 60) / 100);
  const parkedReserveCapital = entryBaseCapital - deployableCapital;
  const monthlyTrancheEuro = deployableCapital / entryMonthsCount;

  const entrySeries = useMemo(() => {
    const totalBars = Math.max(entryMonthsCount, 1);
    const items: {
      month: number;
      invested: number;
      waiting: number;
      tranche: number;
      investedPct: number;
    }[] = [];
    for (let m = 1; m <= totalBars; m += 1) {
      const invested = Math.min(deployableCapital, monthlyTrancheEuro * m);
      const waiting = Math.max(0, entryBaseCapital - invested);
      const investedPct = entryBaseCapital > 0 ? (invested / entryBaseCapital) * 100 : 100;
      items.push({ month: m, invested, waiting, tranche: monthlyTrancheEuro, investedPct });
    }
    return items;
  }, [entryMonthsCount, deployableCapital, monthlyTrancheEuro, entryBaseCapital]);

  const entryMatrixRows = useMemo(() => {
    if (entrySeries.length <= 5) return entrySeries;
    const picks = new Set<number>([
      1,
      2,
      Math.ceil(entrySeries.length * 0.5),
      Math.ceil(entrySeries.length * 0.75),
      entrySeries.length,
    ]);
    return entrySeries.filter((row) => picks.has(row.month));
  }, [entrySeries]);

  const trancheBreakdown = useMemo(() => {
    const targetBlocks = state.entryOnlyInvestable
      ? BLOCKS.filter((b) => b.isGrowth)
      : BLOCKS.filter((b) => b.id !== 'notgroschen');
    const sumPct = targetBlocks.reduce((acc, b) => acc + (state.planAlloc[b.id] ?? 0), 0);
    return targetBlocks.map((block) => {
      const rawPct = state.planAlloc[block.id] ?? 0;
      const sharePct = sumPct > 0 ? (rawPct / sumPct) * 100 : 0;
      return {
        block,
        sharePct,
        amountPerTranche: (monthlyTrancheEuro * sharePct) / 100,
      };
    });
  }, [state.entryOnlyInvestable, state.planAlloc, monthlyTrancheEuro]);

  const entryPhases = useMemo(
    () => [
      {
        id: 'p1',
        title: 'Phase 1 · Vorbereitung & Kontentrennung',
        window: 'Woche 1–2',
        steps: [
          { id: 'p1-1', label: 'Tagesgeld-/Notgroschenkonto sauber vom Girokonto trennen' },
          { id: 'p1-2', label: 'Freistellungsauftrag und Depot-Einstellungen prüfen' },
          { id: 'p1-3', label: 'Feste Ausführungszeit (z. B. 15:30–17:00 Uhr) festlegen' },
        ],
      },
      {
        id: 'p2',
        title: 'Phase 2 · Kern-Aufbau in Tranchen',
        window:
          state.entryDuration === 'sofort'
            ? 'Monat 1 (Einmal)'
            : `Monat 1–${Math.max(1, Math.ceil(entryMonthsCount / 2))}`,
        steps: [
          {
            id: 'p2-1',
            label: `Erste Tranche (${formatEuro(monthlyTrancheEuro)}) ruhig nach Plan umsetzen`,
          },
          { id: 'p2-2', label: 'Monatlichen Sparplan direkt nach Gehaltseingang aktivieren' },
          { id: 'p2-3', label: 'Kurse zwischen den Terminen bewusst ausblenden' },
        ],
      },
      {
        id: 'p3',
        title: 'Phase 3 · Abschluss & Routine',
        window:
          state.entryDuration === 'sofort'
            ? 'Ab Monat 2'
            : `Monat ${Math.min(entryMonthsCount, Math.ceil(entryMonthsCount / 2) + 1)}–${entryMonthsCount}`,
        steps: [
          { id: 'p3-1', label: 'Verbleibende Tranchen ohne Timing-Experimente abschließen' },
          {
            id: 'p3-2',
            label: `Parkposition / Reserve (${formatEuro(parkedReserveCapital)}) unberührt lassen`,
          },
          { id: 'p3-3', label: 'Halbjährlichen Review-Termin im Kalender eintragen' },
        ],
      },
    ],
    [entryMonthsCount, monthlyTrancheEuro, parkedReserveCapital, state.entryDuration]
  );

  const totalEntrySteps = entryPhases.reduce((acc, p) => acc + p.steps.length, 0);
  const doneEntrySteps = entryPhases.reduce(
    (acc, p) => acc + p.steps.filter((s) => state.entryChecked[s.id]).length,
    0
  );
  const entryProgressPct =
    totalEntrySteps > 0 ? Math.round((doneEntrySteps / totalEntrySteps) * 100) : 0;

  // --- Tab 03: Stresstest ---
  const portfolioCrashFactor = useMemo(
    () => calcCrashFactor(state.planAlloc),
    [state.planAlloc]
  );
  const blockStressEffects = useMemo(() => {
    const denom = Math.max(1, planTotalPct);
    return BLOCKS.map((block) => {
      const pct = state.planAlloc[block.id] ?? 0;
      const startVal = (state.startCapital * pct) / denom;
      const dropPct = clamp(state.crashPercent * block.crashFactor, 0, 95);
      const dropEuro = startVal * (dropPct / 100);
      return { block, startVal, dropPct, dropEuro };
    });
  }, [state.planAlloc, state.startCapital, state.crashPercent, planTotalPct]);

  const maxBlockDropEuro = Math.max(1, ...blockStressEffects.map((e) => e.dropEuro));
  const bookValueDropEuro = blockStressEffects.reduce((s, e) => s + e.dropEuro, 0);
  const effectiveDropPct =
    state.startCapital > 0
      ? clamp((bookValueDropEuro / state.startCapital) * 100, 0, 95)
      : 0;
  const troughCapital = Math.max(0, state.startCapital - bookValueDropEuro);
  const untouchedLiquidity = liquidityCapitalEuro;
  const dropInNetMonths =
    state.monthlyNet > 0 ? bookValueDropEuro / state.monthlyNet : 0;

  const recoveryMonthsWithSavings = useMemo(() => {
    if (bookValueDropEuro <= 0) return 0;
    const monthlyRate = Math.pow(1 + weightedPlanReturn / 100, 1 / 12) - 1;
    let bal = troughCapital;
    for (let m = 1; m <= 480; m += 1) {
      bal = bal * (1 + monthlyRate) + state.monthlySavings;
      if (bal >= state.startCapital) return m;
    }
    return null;
  }, [bookValueDropEuro, troughCapital, weightedPlanReturn, state.monthlySavings, state.startCapital]);

  const recoveryMonthsReturnOnly = useMemo(() => {
    if (bookValueDropEuro <= 0) return 0;
    if (weightedPlanReturn <= 0 || troughCapital <= 0) return null;
    const monthlyRate = Math.pow(1 + weightedPlanReturn / 100, 1 / 12) - 1;
    const months = Math.ceil(
      Math.log(state.startCapital / troughCapital) / Math.log(1 + monthlyRate)
    );
    return months <= 480 ? months : null;
  }, [bookValueDropEuro, troughCapital, weightedPlanReturn, state.startCapital]);

  // --- Tab 04: Projektion (synced mit Tab 1 als Default) ---
  const syncedYears = clamp(state.targetAge - state.age, 5, 40);
  const syncedReturn = clamp(Math.round(weightedPlanReturn * 100) / 100, 3, 10);
  const activeProjYears = state.projectionUseCustom
    ? clamp(state.projectionYears, 5, 40)
    : syncedYears;
  const activeBaseReturn = state.projectionUseCustom
    ? clamp(state.baseReturn, 3, 10)
    : syncedReturn;

  const projectionSeries = useMemo(() => {
    const lowRate = Math.max(0.5, activeBaseReturn - 2);
    const highRate = activeBaseReturn + 2;
    const effRate = (r: number) =>
      state.adjustInflation ? (1 + r / 100) / (1 + INFLATION_RATE) - 1 : r / 100;

    const mLow = Math.pow(1 + effRate(lowRate), 1 / 12) - 1;
    const mMid = Math.pow(1 + effRate(activeBaseReturn), 1 / 12) - 1;
    const mHigh = Math.pow(1 + effRate(highRate), 1 / 12) - 1;

    let bLow = state.startCapital;
    let bMid = state.startCapital;
    let bHigh = state.startCapital;
    let contrib = state.startCapital;

    const pts = [{ year: 0, low: bLow, mid: bMid, high: bHigh, contrib }];
    for (let y = 1; y <= activeProjYears; y += 1) {
      for (let m = 0; m < 12; m += 1) {
        bLow = bLow * (1 + mLow) + state.monthlySavings;
        bMid = bMid * (1 + mMid) + state.monthlySavings;
        bHigh = bHigh * (1 + mHigh) + state.monthlySavings;
        contrib += state.monthlySavings;
      }
      pts.push({ year: y, low: bLow, mid: bMid, high: bHigh, contrib });
    }
    return pts;
  }, [
    state.startCapital,
    state.monthlySavings,
    activeProjYears,
    activeBaseReturn,
    state.adjustInflation,
  ]);

  const projLast = projectionSeries[projectionSeries.length - 1];
  const rawProjMax = useMemo(() => {
    let maxV = Math.max(1000, state.targetCapital * 1.05);
    for (const p of projectionSeries) {
      if (p.high > maxV) maxV = p.high;
    }
    return maxV;
  }, [projectionSeries, state.targetCapital]);
  const niceProjAxis = useMemo(() => getNiceYAxis(rawProjMax), [rawProjMax]);

  const projTargetHitYear =
    projectionSeries.find((p) => p.mid >= state.targetCapital)?.year ?? null;
  const extendedTargetHitExact = useMemo(
    () =>
      calcYearsToTargetExact(
        state.startCapital,
        state.monthlySavings,
        state.targetCapital,
        activeBaseReturn,
        state.adjustInflation
      ),
    [
      state.startCapital,
      state.monthlySavings,
      state.targetCapital,
      activeBaseReturn,
      state.adjustInflation,
    ]
  );
  const extendedTargetHitYear =
    extendedTargetHitExact === null ? null : Math.ceil(extendedTargetHitExact);

  // Wealth Roadmap Meilensteine (Tab 4)
  const roadmapMilestones = useMemo(() => {
    const halfway = Math.round(state.targetCapital / 2);
    const baseDefs: { key: string; label: string; target?: number; yearOverride?: number | null; amountHint?: string }[] = [
      { key: 'm50k', label: '50.000 €', target: 50000 },
      { key: 'm100k', label: '100.000 €', target: 100000 },
      {
        key: 'half',
        label: 'Halbzeit',
        target: halfway > 100000 && halfway !== state.targetCapital ? halfway : undefined,
        amountHint: formatEuro(halfway),
      },
      {
        key: 'cross',
        label: 'Crossover',
        yearOverride: calcCrossoverYear(state.startCapital, state.monthlySavings, activeBaseReturn),
        amountHint: 'Ertrag > Sparrate',
      },
      {
        key: 'goal',
        label: 'Zielkapital',
        target: state.targetCapital,
        amountHint: formatEuro(state.targetCapital),
      },
    ];

    const resolved = baseDefs
      .filter((d) => d.target !== undefined || d.yearOverride !== undefined)
      .map((d) => {
        const yrsExact =
          d.yearOverride !== undefined
            ? d.yearOverride
            : calcYearsToTargetExact(
                state.startCapital,
                state.monthlySavings,
                d.target as number,
                activeBaseReturn,
                state.adjustInflation
              );
        const yrs = yrsExact === null ? null : Math.ceil(yrsExact);
        const reached = yrs === 0;
        return {
          key: d.key,
          label: d.label,
          sublabel: d.amountHint ?? (d.target ? formatEuro(d.target) : ''),
          years: yrs,
          age: yrs === null ? null : state.age + yrs,
          reached,
        };
      });

    return resolved.sort((a, b) => {
      if (a.years === null && b.years === null) return 0;
      if (a.years === null) return 1;
      if (b.years === null) return -1;
      return a.years - b.years;
    });
  }, [
    state.startCapital,
    state.monthlySavings,
    state.targetCapital,
    state.age,
    activeBaseReturn,
    state.adjustInflation,
  ]);

  const activeScrubPoint =
    scrubYear !== null
      ? projectionSeries.find((p) => p.year === scrubYear) ?? projLast
      : projLast;
  const projGain = Math.max(0, projLast.mid - projLast.contrib);
  const projContribShare =
    projLast.mid > 0 ? clamp((projLast.contrib / projLast.mid) * 100, 0, 100) : 100;
  const projGainShare = Math.max(0, 100 - projContribShare);
  const withdrawal35Monthly = (projLast.mid * 0.035) / 12;
  const withdrawal40Monthly = (projLast.mid * 0.04) / 12;

  // --- Tab 05: Stellschrauben Vergleich + Dual-Line Chart ---
  const customTotalPct = useMemo(
    () => BLOCKS.reduce((s, b) => s + (state.customAlloc[b.id] ?? 0), 0),
    [state.customAlloc]
  );
  const planReturn = calcWeightedReturn(state.planAlloc);
  const customReturn = calcWeightedReturn(state.customAlloc);
  const planInvestShare = BLOCKS.filter((b) => b.isGrowth).reduce(
    (s, b) => s + (state.planAlloc[b.id] ?? 0),
    0
  );
  const customInvestShare = BLOCKS.filter((b) => b.isGrowth).reduce(
    (s, b) => s + (state.customAlloc[b.id] ?? 0),
    0
  );
  const customNotgroschenEuro =
    (state.startCapital * (state.customAlloc.notgroschen ?? 0)) /
    Math.max(1, customTotalPct);
  const customSatelliteShare = state.customAlloc.satelliten ?? 0;
  const customReserveShare = BLOCKS.filter((b) => b.isLiquid).reduce(
    (s, b) => s + (state.customAlloc[b.id] ?? 0),
    0
  );
  const planStressDrop30Pct = 30 * calcCrashFactor(state.planAlloc);
  const customStressDrop30Pct = 30 * calcCrashFactor(state.customAlloc);
  const planStressDrop30Euro = (state.startCapital * planStressDrop30Pct) / 100;
  const customStressDrop30Euro = (state.startCapital * customStressDrop30Pct) / 100;

  const planEnd = calcFutureValue(
    state.startCapital,
    state.monthlySavings,
    activeProjYears,
    planReturn,
    state.adjustInflation
  );
  const customEnd = calcFutureValue(
    state.startCapital,
    state.monthlySavings,
    activeProjYears,
    customReturn,
    state.adjustInflation
  );
  const planDoublingYears =
    planReturn > 0 ? Math.log(2) / Math.log(1 + planReturn / 100) : 0;
  const customDoublingYears =
    customReturn > 0 ? Math.log(2) / Math.log(1 + customReturn / 100) : 0;
  const planGoalYearsExact = calcYearsToTargetExact(
    state.startCapital,
    state.monthlySavings,
    state.targetCapital,
    planReturn,
    state.adjustInflation
  );
  const customGoalYearsExact = calcYearsToTargetExact(
    state.startCapital,
    state.monthlySavings,
    state.targetCapital,
    customReturn,
    state.adjustInflation
  );

  // Dual-Line SVG Serie für Tab 5
  const compareSeries = useMemo(() => {
    const effRate = (r: number) =>
      state.adjustInflation ? (1 + r / 100) / (1 + INFLATION_RATE) - 1 : r / 100;
    const mPlan = Math.pow(1 + effRate(planReturn), 1 / 12) - 1;
    const mCustom = Math.pow(1 + effRate(customReturn), 1 / 12) - 1;
    let bPlan = state.startCapital;
    let bCustom = state.startCapital;
    const pts = [{ year: 0, plan: bPlan, custom: bCustom }];
    for (let y = 1; y <= activeProjYears; y += 1) {
      for (let m = 0; m < 12; m += 1) {
        bPlan = bPlan * (1 + mPlan) + state.monthlySavings;
        bCustom = bCustom * (1 + mCustom) + state.monthlySavings;
      }
      pts.push({ year: y, plan: bPlan, custom: bCustom });
    }
    return pts;
  }, [state.startCapital, state.monthlySavings, activeProjYears, planReturn, customReturn, state.adjustInflation]);

  const compareRawMax = Math.max(
    1000,
    ...compareSeries.map((p) => Math.max(p.plan, p.custom))
  );
  const niceCompareAxis = useMemo(() => getNiceYAxis(compareRawMax), [compareRawMax]);

  // --- Deltas Tab 5 ---
  const dReturn = customReturn - planReturn;
  const dStartYield = (state.startCapital * dReturn) / 100;
  const dInvest = customInvestShare - planInvestShare;
  const dStressPct = customStressDrop30Pct - planStressDrop30Pct;
  const dEnd = customEnd.total - planEnd.total;
  const dDouble = customDoublingYears - planDoublingYears;
  const dGoal =
    planGoalYearsExact !== null && customGoalYearsExact !== null
      ? customGoalYearsExact - planGoalYearsExact
      : null;

  // --- Tab 06: 16-Modul-Checkliste ---
  const modulesDoneCount = MODULES_16.filter((m) => state.moduleChecked[m.id]).length;
  const modulesProgressPct = Math.round((modulesDoneCount / MODULES_16.length) * 100);
  const modulePhases = Array.from(new Set(MODULES_16.map((m) => m.phase)));
  const auditDoneCount = AUDIT_PROTOCOL_ITEMS.filter((i) => state.auditChecklist[i.id]).length;

  // SVG-Geometrie Projektion
  const projW = 640;
  const projH = 264;
  const projPadL = 62;
  const projPadR = 16;
  const projPadT = 20;
  const projPadB = 28;
  const projPlotW = projW - projPadL - projPadR;
  const projPlotH = projH - projPadT - projPadB;
  const toProjX = (y: number) =>
    projPadL + (y / Math.max(1, activeProjYears)) * projPlotW;
  const toProjY = (v: number) =>
    projPadT + projPlotH - clamp(v / niceProjAxis.max, 0, 1) * projPlotH;
  const buildPath = (getter: (p: (typeof projectionSeries)[0]) => number) =>
    projectionSeries
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toProjX(p.year).toFixed(1)} ${toProjY(getter(p)).toFixed(1)}`
      )
      .join(' ');
  const corridorPath =
    projectionSeries.length === 0
      ? ''
      : `${projectionSeries
          .map(
            (p, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${toProjX(p.year).toFixed(1)} ${toProjY(p.high).toFixed(1)}`
          )
          .join(' ')} ${[...projectionSeries]
          .reverse()
          .map((p) => `L ${toProjX(p.year).toFixed(1)} ${toProjY(p.low).toFixed(1)}`)
          .join(' ')} Z`;
  const projTargetY = toProjY(state.targetCapital);

  // SVG-Geometrie Vergleichskurve Tab 5
  const cmpW = 640;
  const cmpH = 210;
  const cmpPadL = 62;
  const cmpPadR = 16;
  const cmpPadT = 16;
  const cmpPadB = 26;
  const cmpPlotW = cmpW - cmpPadL - cmpPadR;
  const cmpPlotH = cmpH - cmpPadT - cmpPadB;
  const toCmpX = (y: number) => cmpPadL + (y / Math.max(1, activeProjYears)) * cmpPlotW;
  const toCmpY = (v: number) =>
    cmpPadT + cmpPlotH - clamp(v / niceCompareAxis.max, 0, 1) * cmpPlotH;
  const buildCmpPath = (getter: (p: (typeof compareSeries)[0]) => number) =>
    compareSeries
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toCmpX(p.year).toFixed(1)} ${toCmpY(getter(p)).toFixed(1)}`
      )
      .join(' ');

  const isTabVisible = (tab: TabId) => activeTab === tab;

  // Live-Einordnungstext (Executive Briefing Tab 1)
  const savingsTone =
    savingsRatePct >= 25
      ? { label: 'stark', detail: 'Du baust überdurchschnittlich schnell Substanz auf.' }
      : savingsRatePct >= 15
        ? { label: 'solide', detail: 'Ein gesundes Tempo – halte den Dauerauftrag konstant.' }
        : { label: 'ausbaubar', detail: 'Prüfe Fixkosten und Verträge, um mehr Spielraum freizuschaufeln.' };

  return (
    <div className="wb-root min-h-screen bg-[#111111] text-[#efe7dd] font-['Montserrat',sans-serif] selection:bg-[#e0937a] selection:text-[#111111]">
      <style>{`
        .font-serif-elegant { font-family: 'Playfair Display', Georgia, serif; }
        .wb-unit-input::-webkit-outer-spin-button,
        .wb-unit-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .wb-unit-input[type='number'] { -moz-appearance: textfield; }
        .wb-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
          background: #0a0a0a;
        }
        .wb-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          box-shadow: 0 2px 10px rgba(224, 147, 122, 0.45);
          cursor: pointer;
          transition: transform 0.15s ease;
        }
        .wb-slider::-webkit-slider-thumb:hover { transform: scale(1.08); }
        .wb-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #c07a63 0%, #e0937a 100%);
          border: 2px solid #efe7dd;
          cursor: pointer;
        }

        @media screen {
          .wb-tab-hidden { display: none !important; }
        }

        @media print {
          @page { size: A4; margin: 14mm; }
          html, body, .wb-root {
            background: #ffffff !important;
            color: #1a1a1a !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .wb-no-print { display: none !important; }
          .wb-tab-hidden { display: block !important; }
          .wb-print-block { display: block !important; page-break-inside: avoid; break-inside: avoid; margin-bottom: 18px !important; }
          .wb-print-section-title { display: block !important; }
          .wb-card {
            background: #ffffff !important;
            border: 1px solid #d4ccc3 !important;
            box-shadow: none !important;
            color: #1a1a1a !important;
          }
          .wb-print-muted { color: #555555 !important; }
          .wb-print-accent { color: #9a5540 !important; }
          .wb-print-ink { color: #1a1a1a !important; }
          .wb-print-bg-soft { background: #f8f5f1 !important; border-color: #d4ccc3 !important; }
          input, textarea, select {
            background: #f8f5f1 !important;
            color: #1a1a1a !important;
            border: 1px solid #cfc7be !important;
          }
        }
      `}</style>

      {/* Ruhige Top Sticky Action-Bar */}
      <header
        ref={headerRef}
        className="wb-no-print sticky top-0 z-[100] border-b border-white/5 bg-[#111111]/95 backdrop-blur-xl shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)]"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-10">
          <div className="flex items-center gap-1.5 sm:gap-4 min-w-0 shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center shrink-0 cursor-pointer hover:scale-105 transition-transform"
              aria-label="Zurück zur Startseite"
            >
              {!logoError ? (
                <img
                  src={LOGO_SRC}
                  alt="Yagibasan Capital"
                  onError={() => setLogoError(true)}
                  className="h-8 w-8 sm:h-11 sm:w-11 object-contain drop-shadow-[0_0_10px_rgba(224,147,122,0.2)]"
                />
              ) : (
                <span className="font-serif-elegant text-sm font-bold text-[#e0937a]">YC</span>
              )}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 rounded-sm border border-[#e0937a]/35 bg-[#1a1a1a]/90 px-2 sm:px-4 py-1.5 text-[10.5px] min-[410px]:text-xs sm:text-sm font-medium text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] hover:bg-[#e0937a]/10 transition cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#e0937a]" />
              <span className="hidden sm:inline">Zurück zur Startseite</span>
              <span className="sm:hidden">Startseite</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex min-h-[38px] sm:min-h-[40px] shrink-0 items-center gap-1 sm:gap-2 rounded-sm bg-[#e0937a] px-2.5 min-[410px]:px-3.5 sm:px-5 py-1.5 text-[10.5px] min-[410px]:text-xs sm:text-sm font-bold tracking-[-0.01em] sm:tracking-normal text-[#1a1a1a] shadow-[0_6px_20px_rgba(224,147,122,0.3)] hover:bg-[#efe7dd] hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>Kostenloses Erstgespräch</span>
            <ArrowRight className="hidden min-[410px]:block h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </header>

      {/* Hero Kopfbereich mit asymmetrischem Finanz-Dossier-Panel */}
      <section className="relative overflow-hidden border-b border-[#e0937a]/15 bg-[#1a1a1a] px-4 py-8 sm:px-6 sm:py-11 lg:px-10">
        <div className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-[#e0937a]/10 blur-3xl wb-no-print" />
        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-end">
            {/* Linke Typografie */}
            <div className="lg:col-span-6">
              <div className="flex flex-wrap items-center gap-2">
                <p className="wb-print-accent text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[#e0937a]">
                  FINANZ-DASHBOARD · WERTE FÜR GENERATIONEN
                </p>
                {!isUnlocked ? (
                  <span className="wb-no-print inline-flex items-center gap-1 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#e0937a] whitespace-nowrap">
                    <Lock className="h-2.5 w-2.5" /> Vorschau-Modus
                  </span>
                ) : (
                  <span className="wb-no-print inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 whitespace-nowrap">
                    <Unlock className="h-2.5 w-2.5" /> Mentoring freigeschaltet
                  </span>
                )}
              </div>
              <h1 className="wb-print-ink mt-2.5 font-serif-elegant text-3xl sm:text-4xl lg:text-[46px] font-bold leading-[1.12] text-[#efe7dd]">
                Dein persönliches Finanz-Dashboard
              </h1>
              <p className="wb-print-muted mt-3 text-sm sm:text-base font-light leading-relaxed text-[#efe7dd]/80 max-w-xl">
                Klar strukturiert, nachvollziehbar gerechnet – dein Fundament für ruhige Entscheidungen.
              </p>
            </div>

            {/* Rechtes asymmetrisches Finanz-Dossier-Panel */}
            <div className="lg:col-span-6 space-y-3">
              <div className="wb-card wb-print-bg-soft relative overflow-hidden rounded-2xl border border-[#e0937a]/30 bg-gradient-to-br from-[#181412] via-[#121212] to-[#141414] p-4 sm:p-5 shadow-[0_16px_42px_rgba(0,0,0,0.48)]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/70 to-transparent wb-no-print"
                />

                {/* Obere Dossier-Zeile */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] whitespace-nowrap ${
                      isPersonalProfile
                        ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                        : 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                    }`}
                  >
                    {isPersonalProfile ? 'Persönliches Profil' : 'Muster-Profil'}
                  </span>
                  <span className="wb-print-muted text-[11px] font-medium text-[#efe7dd]/75 tabular-nums whitespace-nowrap">
                    Stand: {formatDateDE(state.updatedAt)}
                  </span>
                </div>

                {/* Persönliche Begrüßung + Link zum Name-Feld */}
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="wb-print-ink font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] leading-tight">
                    Hallo {displayName}
                  </p>
                  <button
                    type="button"
                    onClick={handleFocusNameInput}
                    className="wb-no-print text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 transition cursor-pointer bg-transparent border-0"
                  >
                    Namen ändern
                  </button>
                </div>

                {/* 2-Spalten-KPI-Zeile */}
                <div className="mt-4 grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                      Gesamtvermögen
                    </p>
                    <p className="wb-print-accent mt-0.5 font-serif-elegant text-xl sm:text-2xl font-bold text-[#e0937a] tabular-nums">
                      {formatEuro(state.startCapital)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                      Zielwert
                    </p>
                    <p className="wb-print-ink mt-0.5 font-serif-elegant text-xl sm:text-2xl font-bold text-[#efe7dd] tabular-nums">
                      {formatEuro(state.targetCapital)}
                    </p>
                  </div>
                </div>

                {/* Zielwert-Fortschrittsbalken */}
                <div className="mt-3.5 space-y-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f2b8a3] transition-all duration-300"
                      style={{
                        width: `${Math.max(targetProgressPct > 0 ? 2 : 0, targetProgressPct)}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-[#efe7dd]/75 wb-print-muted">
                    <span>
                      <strong className="text-[#e0937a] wb-print-accent">
                        {formatPercent(targetProgressPct, 1, 1)}
                      </strong>{' '}
                      erreicht
                    </span>
                    <span>
                      {targetRemainingEuro > 0
                        ? `noch ${formatEuro(targetRemainingEuro)}`
                        : 'Ziel erreicht'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3 gleich hohe Pill-Buttons */}
              <div className="wb-no-print grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handlePdfClick}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#111111]/90 px-3.5 py-2 text-xs font-medium text-[#efe7dd] hover:border-[#e0937a]/55 hover:text-[#e0937a] hover:bg-[#e0937a]/10 transition cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Als PDF speichern</span>
                  {!isUnlocked && <Lock className="h-3 w-3 shrink-0 text-[#e0937a]/85" />}
                </button>

                <button
                  type="button"
                  onClick={handleResetClick}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                    confirmReset
                      ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                      : 'border-white/15 bg-[#111111]/90 text-[#efe7dd]/90 hover:border-[#e0937a]/50 hover:text-[#efe7dd]'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>{confirmReset ? 'Nochmal klicken' : 'Zurücksetzen'}</span>
                </button>

                {!isUnlocked ? (
                  <button
                    type="button"
                    onClick={handleOpenCodeModal}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#e0937a]/45 bg-[#e0937a]/12 px-3.5 py-2 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#111111] transition cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                    <span>Mentoring-Zugang</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleLockDashboard}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer whitespace-nowrap"
                  >
                    <Unlock className="h-3.5 w-3.5 shrink-0" />
                    <span>Sperren</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Sub-Header: Mobile 3×2-Grid, Desktop einzeilige zentrierte Pill-Leiste */}
      <nav
        aria-label="Finanz-Dashboard Bereiche"
        style={{ top: `${headerHeight}px` }}
        className="wb-no-print sticky z-[90] border-b border-white/10 bg-[#111111]/95 backdrop-blur-xl"
      >
        <div className="mx-auto max-w-7xl px-3 py-2 sm:px-6 lg:px-10">
          <div className="grid grid-cols-3 gap-1.5 md:hidden" role="tablist">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-semibold leading-none transition-all cursor-pointer ${
                    isActive
                      ? 'border-[#e0937a]/70 bg-[#e0937a]/15 text-[#efe7dd] shadow-[0_0_16px_rgba(224,147,122,0.18)]'
                      : 'border-white/5 bg-[#161616]/80 text-[#efe7dd]/65 hover:text-[#efe7dd]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]/50'}`}
                  />
                  <span className="truncate max-w-full">{tab.mobileLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center justify-center">
            <div
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#161616]/80 p-1"
              role="tablist"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-1.5 text-xs lg:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#e0937a]/18 text-[#efe7dd] border border-[#e0937a]/65 shadow-[0_0_18px_rgba(224,147,122,0.2)]'
                        : 'border border-transparent text-[#efe7dd]/65 hover:bg-white/[0.04] hover:text-[#efe7dd]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]/50'}`}
                    />
                    <span>{tab.desktopLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      {/* Hauptinhalt */}
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-10 space-y-10">
        {/* ======================== TAB 01 · FUNDAMENT ======================== */}
        <section
          aria-hidden={!isTabVisible('fundament')}
          className={`wb-print-block space-y-6 ${isTabVisible('fundament') ? 'block' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              01 · Fundament – Status Quo &amp; Struktur
            </h2>
          </div>

          {/* 4 Haupt-KPI-Karten */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="wb-card relative overflow-hidden rounded-2xl border border-[#e0937a]/15 hover:border-[#e0937a]/40 bg-gradient-to-br from-[#161616] to-[#111111] p-4 sm:p-5 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70">
                  <span className="sm:hidden">Gesamt</span>
                  <span className="hidden sm:inline">Gesamtvermögen</span>
                </p>
                <span className="wb-no-print flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <Wallet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
              </div>
              <p className="wb-print-ink mt-2 font-serif-elegant text-xl sm:text-3xl font-bold text-[#efe7dd] tabular-nums">
                {formatEuro(state.startCapital)}
              </p>
              <p className="wb-print-muted mt-1 text-[10.5px] sm:text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums">
                {formatEuro(investedCapitalEuro)} investiert · {formatEuro(liquidityCapitalEuro)} Reserve
              </p>
            </div>

            <div className="wb-card relative overflow-hidden rounded-2xl border border-[#e0937a]/15 hover:border-[#e0937a]/40 bg-gradient-to-br from-[#181412] to-[#111111] p-4 sm:p-5 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70">
                  Sparquote
                </p>
                <span className="wb-no-print flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/12 text-[#e0937a]">
                  <Percent className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
              </div>
              <p className="wb-print-accent mt-2 font-serif-elegant text-xl sm:text-3xl font-bold text-[#e0937a] tabular-nums">
                {formatPercent(savingsRatePct, 1)}
              </p>
              <p className="wb-print-muted mt-1 text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums truncate">
                {formatEuro(state.monthlySavings)} / Mt. von {formatEuro(state.monthlyNet)}
              </p>
            </div>

            <div className="wb-card relative overflow-hidden rounded-2xl border border-[#e0937a]/15 hover:border-[#e0937a]/40 bg-gradient-to-br from-[#161616] to-[#111111] p-4 sm:p-5 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70">
                  Modell-Rendite p. a.
                </p>
                <span className="wb-no-print flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
              </div>
              <p className="wb-print-ink mt-2 font-serif-elegant text-xl sm:text-3xl font-bold text-[#efe7dd] tabular-nums">
                {formatPercent(weightedPlanReturn, 2, 2)}
              </p>
              <p className="wb-print-muted mt-1 text-[10.5px] sm:text-[11px] text-[#efe7dd]/65">
                gewichtet über 5 Bausteine
              </p>
            </div>

            <div className="wb-card relative overflow-hidden rounded-2xl border border-[#e0937a]/15 hover:border-[#e0937a]/40 bg-gradient-to-br from-[#161616] to-[#111111] p-4 sm:p-5 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70">
                  Notgroschen
                </p>
                <span className="wb-no-print flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="wb-print-ink font-serif-elegant text-lg sm:text-2xl font-bold text-[#efe7dd] tabular-nums">
                  {formatEuro(currentNotgroschenEuro)}
                </p>
                <span className="wb-print-accent text-xs font-bold text-[#e0937a] tabular-nums">
                  {formatPercent(emergencyProgressPct, 0)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f0b49f] transition-all duration-300"
                  style={{
                    width: `${Math.max(emergencyProgressPct > 0 ? 3 : 0, emergencyProgressPct)}%`,
                  }}
                />
              </div>
              <p className="wb-print-muted mt-1.5 text-[10.5px] sm:text-[11px] text-[#efe7dd]/65 tabular-nums">
                Ziel: {formatEuro(emergencyTargetEuro)} ({state.emergencyTargetMonths} Mon.)
              </p>
            </div>
          </div>

          {/* Dynamische Klartext-Einordnung (Executive Briefing Karte) */}
          <div className="wb-card wb-print-bg-soft relative overflow-hidden rounded-2xl border border-[#e0937a]/25 border-l-4 border-l-[#e0937a] bg-gradient-to-r from-[#1a1512] via-[#141414] to-[#121212] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e0937a]/40 bg-[#e0937a]/15 font-serif-elegant text-sm font-bold tracking-wider text-[#e0937a]">
                BY
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                    Hallo {displayName}, ein nüchterner Blick auf deinen aktuellen Stand:
                  </p>
                  <span className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                    Live-Einordnung
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="rounded-xl border border-white/10 bg-[#0d0d0d]/75 p-3.5 text-xs leading-relaxed wb-print-bg-soft">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#e0937a] wb-print-accent">
                      {emergencyProgressPct < 100 ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      1. Notgroschen-Status
                    </p>
                    <p className="mt-1.5 text-[#efe7dd]/85 wb-print-muted">
                      {emergencyProgressPct < 100 ? (
                        <>
                          Noch nicht voll ({formatPercent(emergencyProgressPct, 0)}). Dir fehlen{' '}
                          <strong className="tabular-nums text-[#efe7dd] wb-print-ink">
                            {formatEuro(emergencyGapEuro)}
                          </strong>{' '}
                          bis zum Sicherheitsnetz ({formatEuro(emergencyTargetEuro)}).
                        </>
                      ) : (
                        <>
                          Dein Sicherheitsnetz steht komplett ({formatEuro(currentNotgroschenEuro)} von{' '}
                          {formatEuro(emergencyTargetEuro)}). Das gibt Ruhe im Alltag.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#0d0d0d]/75 p-3.5 text-xs leading-relaxed wb-print-bg-soft">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#e0937a] wb-print-accent">
                      <Percent className="h-3.5 w-3.5" />
                      2. Sparquote ({savingsTone.label})
                    </p>
                    <p className="mt-1.5 text-[#efe7dd]/85 wb-print-muted">
                      Mit{' '}
                      <strong className="tabular-nums text-[#efe7dd] wb-print-ink">
                        {formatEuro(state.monthlySavings)} / Mt.
                      </strong>{' '}
                      ({formatPercent(savingsRatePct, 1)}): {savingsTone.detail}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#0d0d0d]/75 p-3.5 text-xs leading-relaxed wb-print-bg-soft">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#e0937a] wb-print-accent">
                      <Sparkles className="h-3.5 w-3.5" />
                      3. Zinseszins-Status
                    </p>
                    <p className="mt-1.5 text-[#efe7dd]/85 wb-print-muted">
                      {crossoverYear !== null ? (
                        <>
                          Ab{' '}
                          <strong className="tabular-nums text-[#e0937a] wb-print-accent">
                            Jahr {crossoverYear}
                          </strong>{' '}
                          (Alter <strong className="tabular-nums">{state.age + crossoverYear}</strong>)
                          übersteigen Erträge deine Einzahlungen ({formatEuro(state.monthlySavings * 12)} / Jahr).
                        </>
                      ) : (
                        'Der Crossover-Punkt liegt mit den aktuellen Parametern über 60 Jahre entfernt.'
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Eingabeblock + Donut & Bausteine */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="wb-card lg:col-span-5 rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
              <div className="border-b border-white/10 pb-3.5">
                <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                  Deine Basisdaten
                </h2>
                <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
                  Jede Änderung aktualisiert alle 6 Bereiche live.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <label className="block col-span-2 min-w-0">
                  <span className="wb-print-muted block text-[11px] font-medium text-[#efe7dd]/75">
                    Name
                  </span>
                  <input
                    ref={nameInputRef}
                    type="text"
                    value={state.name}
                    onChange={(e) => updateState('name', e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3.5 text-sm font-medium text-[#efe7dd] outline-none transition-all hover:border-white/25 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25"
                  />
                </label>

                <UnitNumberInput label="Alter" unit="J." min={16} max={80} value={state.age} onChange={(v) => updateState('age', clamp(v || 18, 16, 80))} />
                <UnitNumberInput label="Zielalter" unit="J." min={state.age + 1} max={90} value={state.targetAge} onChange={(v) => updateState('targetAge', clamp(v || state.age + 1, state.age + 1, 90))} />
                <UnitNumberInput label="Monatl. Netto" unit="€" step={50} min={0} value={state.monthlyNet} onChange={(v) => updateState('monthlyNet', Math.max(0, v || 0))} />
                <UnitNumberInput label="Fixkosten" unit="€" step={50} min={0} value={state.monthlyFixed} onChange={(v) => updateState('monthlyFixed', Math.max(0, v || 0))} />
                <UnitNumberInput label="Notgroschen-Ziel" unit="Mon." min={1} max={12} value={state.emergencyTargetMonths} onChange={(v) => updateState('emergencyTargetMonths', clamp(v || 3, 1, 12))} />
                <UnitNumberInput label="Monatl. Sparrate" unit="€" step={25} min={0} accent value={state.monthlySavings} onChange={(v) => updateState('monthlySavings', Math.max(0, v || 0))} />
                <UnitNumberInput label="Startkapital" unit="€" step={500} min={0} value={state.startCapital} onChange={(v) => updateState('startCapital', Math.max(0, v || 0))} />
                <UnitNumberInput label="Zielkapital" unit="€" step={10000} min={0} value={state.targetCapital} onChange={(v) => updateState('targetCapital', Math.max(0, v || 0))} />
              </div>
            </div>

            <div className="wb-card lg:col-span-7 rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                <div>
                  <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                    Deine Struktur-Bausteine
                  </h2>
                  <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
                    Tippe auf einen Baustein für Begründung &amp; direkte Anpassung.
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                    planTotalPct === 100
                      ? 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                      : 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                  }`}
                >
                  Summe: {planTotalPct} %
                </span>
              </div>

              <div className="flex flex-col xl:flex-row gap-6 items-center">
                <div className="shrink-0 flex justify-center">
                  <div className="relative aspect-square w-[240px] h-[240px] sm:w-[260px] sm:h-[260px] mx-auto">
                    {/* Ambient Radial-Glow */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(224,147,122,0.12)_0%,transparent_68%)]"
                    />
                    <svg
                      viewBox="0 0 110 110"
                      className="relative z-10 h-full w-full -rotate-90 overflow-visible"
                    >
                      <defs>
                        {BLOCKS.map((b) => (
                          <linearGradient
                            key={b.id}
                            id={`yc-donut-grad-${b.id}`}
                            x1="0%"
                            y1="0%"
                            x2="100%"
                            y2="100%"
                          >
                            <stop offset="0%" stopColor={b.gradStart} />
                            <stop offset="100%" stopColor={b.gradEnd} />
                          </linearGradient>
                        ))}
                        <filter id="yc-donut-glow" x="-30%" y="-30%" width="160%" height="160%">
                          <feDropShadow
                            dx="0"
                            dy="0"
                            stdDeviation="2.4"
                            floodColor="#e0937a"
                            floodOpacity="0.48"
                          />
                        </filter>
                      </defs>

                      {/* Dezenter Hintergrund-Track-Ring */}
                      <circle
                        cx={55}
                        cy={55}
                        r={40}
                        fill="none"
                        stroke="rgba(255,255,255,0.045)"
                        strokeWidth={9}
                      />

                      {/* Feiner Innenring im Zifferblatt-Stil */}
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
                        if (seg.pct <= 0) return null;
                        const isActive = activeDonutId === seg.block.id;
                        const isDimmed = hoveredDonutId !== null && hoveredDonutId !== seg.block.id;
                        return (
                          <circle
                            key={seg.block.id}
                            cx={55}
                            cy={55}
                            r={40}
                            fill="none"
                            stroke={`url(#yc-donut-grad-${seg.block.id})`}
                            strokeWidth={isActive ? 11.5 : 8.5}
                            strokeDasharray={`${seg.dashLen} ${seg.circumference}`}
                            strokeDashoffset={seg.dashOffset}
                            strokeLinecap="butt"
                            filter={isActive ? 'url(#yc-donut-glow)' : undefined}
                            className={`transition-all duration-300 ease-out cursor-pointer ${
                              isDimmed ? 'opacity-40' : 'opacity-100'
                            }`}
                            onMouseEnter={() => setHoveredDonutId(seg.block.id)}
                            onMouseLeave={() => setHoveredDonutId(null)}
                            onClick={() => setSelectedBlockId(seg.block.id)}
                          />
                        );
                      })}
                    </svg>
                    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-9 text-center">
                      <span className="wb-print-muted text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cfc6ba]">
                        {activeDonutSeg.block.shortName}
                      </span>
                      <span className="wb-print-ink mt-1.5 font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] tabular-nums leading-tight">
                        {formatEuro(activeDonutSeg.amount)}
                      </span>
                      <span className="wb-print-accent mt-1.5 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#e0937a] tabular-nums">
                        {activeDonutSeg.pct} %
                      </span>
                    </div>
                  </div>
                </div>

                <div className="w-full flex-1 min-w-0 space-y-2">
                  {donutSegments.map((seg) => {
                    const isSelected = selectedBlockId === seg.block.id;
                    return (
                      <button
                        key={seg.block.id}
                        type="button"
                        onClick={() => setSelectedBlockId(seg.block.id)}
                        onMouseEnter={() => setHoveredDonutId(seg.block.id)}
                        onMouseLeave={() => setHoveredDonutId(null)}
                        className={`wb-print-bg-soft group flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#e0937a]/70 bg-gradient-to-r from-[#e0937a]/15 to-[#e0937a]/[0.04]'
                            : 'border-white/10 bg-[#0c0c0c]/80 hover:border-[#e0937a]/40 hover:bg-[#141414]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/10"
                            style={{ backgroundColor: seg.block.color }}
                          />
                          <span className="wb-print-ink text-xs sm:text-sm font-medium text-[#efe7dd] whitespace-nowrap">
                            {seg.block.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 tabular-nums">
                          <span className="wb-print-muted text-[11px] sm:text-xs text-[#efe7dd]/70">
                            {formatEuro(seg.amount)}
                          </span>
                          <span className="wb-print-accent w-9 text-right text-xs font-bold text-[#e0937a]">
                            {seg.pct} %
                          </span>
                          <ChevronRight
                            className={`wb-no-print h-3.5 w-3.5 shrink-0 transition-transform ${
                              isSelected
                                ? 'text-[#e0937a] translate-x-0.5'
                                : 'text-[#efe7dd]/45 group-hover:text-[#e0937a] group-hover:translate-x-0.5'
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {(() => {
                const detailBlock = BLOCKS.find((b) => b.id === selectedBlockId) ?? BLOCKS[2];
                const detailPct = state.planAlloc[detailBlock.id] ?? 0;
                const detailEuro =
                  (state.startCapital * detailPct) / Math.max(1, planTotalPct);
                return (
                  <div className="wb-print-bg-soft rounded-2xl border border-[#e0937a]/25 bg-[#101010] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/15"
                          style={{ backgroundColor: detailBlock.color }}
                        />
                        <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                          {detailBlock.name}
                        </h3>
                      </div>
                      <span className="wb-print-accent rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#e0937a] tabular-nums whitespace-nowrap">
                        Modellrendite {formatPercent(detailBlock.expectedReturn, 1, 1)} p. a.
                      </span>
                    </div>

                    <div className="divide-y divide-white/5 text-xs leading-relaxed">
                      <div className="pb-3">
                        <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                          Rolle im Aufbau
                        </p>
                        <p className="wb-print-muted mt-1 text-[#efe7dd]/80">{detailBlock.role}</p>
                      </div>
                      <div className="py-3">
                        <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                          Logik &amp; Begründung
                        </p>
                        <p className="wb-print-muted mt-1 text-[#efe7dd]/80">{detailBlock.logic}</p>
                      </div>
                      <div className="pt-3">
                        <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                          Abgegrenzte Alternativen
                        </p>
                        <p className="wb-print-muted mt-1 text-[#efe7dd]/80">
                          {detailBlock.alternatives}
                        </p>
                      </div>
                    </div>

                    <div className="wb-no-print grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/10 pt-4 items-end">
                      <label className="block">
                        <span className="flex justify-between text-[11px] text-[#efe7dd]/75">
                          <span>Anteil anpassen</span>
                          <span className="font-bold text-[#e0937a] tabular-nums">
                            {detailPct} %
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={detailPct}
                          onChange={(e) => {
                            const rebalanced = rebalanceAlloc(
                              state.planAlloc,
                              detailBlock.id,
                              Number(e.target.value),
                              DEFAULT_STATE.lockedBlocks
                            );
                            updateState('planAlloc', rebalanced);
                          }}
                          className="wb-slider mt-3 mb-2"
                          style={{
                            background: `linear-gradient(to right, #e0937a 0%, #e0937a ${detailPct}%, #222222 ${detailPct}%, #222222 100%)`,
                          }}
                        />
                      </label>

                      <UnitNumberInput
                        label="Betrag im Modell"
                        unit="€"
                        step={500}
                        min={0}
                        value={Math.round(detailEuro)}
                        onChange={(v) => {
                          const targetAmt = Math.max(0, v || 0);
                          if (state.startCapital <= 0) return;
                          const nextPct = clamp((targetAmt / state.startCapital) * 100, 0, 100);
                          const rebalanced = rebalanceAlloc(
                            state.planAlloc,
                            detailBlock.id,
                            nextPct,
                            DEFAULT_STATE.lockedBlocks
                          );
                          updateState('planAlloc', rebalanced);
                        }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Kompakter Ordnungs-Check (3 bildungsorientierte Mini-Kacheln) */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {[
                {
                  icon: FileText,
                  title: 'Freistellungsauftrag im Blick?',
                  text: 'Einmal eingerichtet vermeidet er unnötige Abzüge auf erste Zinsen und Ausschüttungen.',
                },
                {
                  icon: Shield,
                  title: 'Notgroschen getrennt vom Girokonto?',
                  text: 'Ein separates Tagesgeldkonto verhindert, dass Rücklagen im Alltag unbemerkt verschwinden.',
                },
                {
                  icon: Scale,
                  title: 'Teilfreistellung & FIFO verstanden?',
                  text: 'Die Reihenfolge von Käufen (First-In, First-Out) prägt langfristig die Steuerplanung beim Verkauf.',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="wb-card rounded-2xl border border-white/10 bg-[#151515] p-4 flex items-start gap-3"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">
                        {card.title}
                      </h3>
                      <p className="wb-print-muted mt-1 text-[11.5px] leading-relaxed text-[#efe7dd]/70">
                        {card.text}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="wb-print-muted text-[11px] text-[#efe7dd]/60 text-right">
              Hinweis: Allgemeine Finanzbildung – aktuelle Freibeträge und Konditionen bitte direkt im eigenen Broker prüfen.
            </p>
          </div>
        </section>

        {/* ======================== TAB 02 · EINSTIEG (bis auf Überschrift gesperrt) ======================== */}
        <section
          aria-hidden={!isTabVisible('einstieg')}
          className={`wb-print-block space-y-6 ${isTabVisible('einstieg') ? 'block' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              02 · Einstieg – Tranchen &amp; Umsetzung
            </h2>
          </div>

          {/* Sichtbarer Kopfbereich (Eyebrow + Haupttitel + Einzeiler) */}
          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              02 · Einstieg &amp; Umsetzung
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Dein Einstiegsplan in Tranchen
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Überführe dein Kapital ruhig und nach klaren Regeln in den Markt – ohne Bauchgefühl-Timing.
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Einstiegsplan & Umsetzung freischalten"
            description="Einstiegs-Taktung, Balkendiagramm, Order-Kompass, Tranchen-Aufteilung, Monats-Matrix und Checkliste sind Teil des 1:1 Mentorings."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            {/* Order- & Ausführungs-Kompass */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              {
                icon: Clock,
                title: 'Kernhandelszeiten statt Abend-Spread',
                text: 'Wähle Zeiten, in denen die großen Börsen offen sind (z. B. nachmittags) – so bleiben Kursspannen schmal.',
              },
              {
                icon: Target,
                title: 'Limit-Order statt blinder Market-Order',
                text: 'Mit einem klaren Preislimit schützt du dich bei Einmalkäufen vor unerwarteten Ausreißern im Orderbuch.',
              },
              {
                icon: Calendar,
                title: 'Feste Taktung statt Bauchgefühl-Timing',
                text: 'Lege Termine vorher fest und setze sie ruhig um – unabhängig von den Schlagzeilen des Tages.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="wb-card rounded-2xl border border-[#e0937a]/20 bg-gradient-to-br from-[#171513] to-[#121212] p-4 flex items-start gap-3"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/10 text-[#e0937a]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">
                      {item.title}
                    </h3>
                    <p className="wb-print-muted mt-1 text-[11.5px] leading-relaxed text-[#efe7dd]/70">
                      {item.text}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="wb-card lg:col-span-5 rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                  Einstiegs-Taktung
                </h2>
                <p className="wb-print-muted mt-1 text-xs text-[#efe7dd]/70 leading-relaxed">
                  {state.entryOnlyInvestable
                    ? `Basis: investierbarer Anteil (${formatEuro(entryBaseCapital)}) – Notgroschen (${formatEuro(currentNotgroschenEuro)}) bleibt unberührt.`
                    : `Basis: Gesamtbetrag (${formatEuro(entryBaseCapital)}) inkl. Notgroschen.`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0b0b0b] p-1">
                <button
                  type="button"
                  onClick={() => updateState('entryOnlyInvestable', true)}
                  className={`min-h-[40px] rounded-lg px-2 text-[11px] font-semibold transition cursor-pointer ${
                    state.entryOnlyInvestable
                      ? 'bg-[#e0937a]/18 text-[#efe7dd] border border-[#e0937a]/55'
                      : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  Nur investierbar
                </button>
                <button
                  type="button"
                  onClick={() => updateState('entryOnlyInvestable', false)}
                  className={`min-h-[40px] rounded-lg px-2 text-[11px] font-semibold transition cursor-pointer ${
                    !state.entryOnlyInvestable
                      ? 'bg-[#e0937a]/18 text-[#efe7dd] border border-[#e0937a]/55'
                      : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                  }`}
                >
                  Gesamtbetrag
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['sofort', '6', '12', '24'] as EntryDuration[]).map((dur) => {
                  const active = state.entryDuration === dur;
                  return (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => updateState('entryDuration', dur)}
                      className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/15 text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      {dur === 'sofort' ? 'Sofort' : `${dur} Mon.`}
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="wb-print-muted text-[#efe7dd]/80">
                    Anteil Parkposition / Reserve
                  </span>
                  <span className="wb-print-accent font-bold text-[#e0937a] tabular-nums">
                    {state.parkReservePct} % ({formatEuro(parkedReserveCapital)})
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={state.parkReservePct}
                  onChange={(e) => updateState('parkReservePct', Number(e.target.value))}
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${state.parkReservePct * 2}%, #222222 ${state.parkReservePct * 2}%, #222222 100%)`,
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
                <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b] p-3">
                  <p className="wb-print-muted text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                    Je Tranche
                  </p>
                  <p className="wb-print-accent mt-1 text-lg font-bold text-[#e0937a] tabular-nums">
                    {formatEuro(monthlyTrancheEuro)}
                  </p>
                </div>
                <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b] p-3">
                  <p className="wb-print-muted text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                    Einstiegsvolumen
                  </p>
                  <p className="wb-print-ink mt-1 text-lg font-bold text-[#efe7dd] tabular-nums">
                    {formatEuro(deployableCapital)}
                  </p>
                </div>
              </div>
            </div>

            <div className="wb-card lg:col-span-7 rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="wb-print-ink text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] text-[#efe7dd]">
                  Kapital-Überführung (Investiert vs. Wartend)
                </h3>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#e0937a]">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#e0937a]" /> Investiert
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#efe7dd]/35" /> Wartend / Reserve
                  </span>
                </div>
              </div>

              <div className="flex h-52 sm:h-60 items-stretch gap-2">
                <div className="flex w-12 sm:w-14 shrink-0 flex-col justify-between text-right text-[11px] text-[#efe7dd]/70 tabular-nums">
                  <span>{formatAxisEuro(entryBaseCapital)}</span>
                  <span>{formatAxisEuro(entryBaseCapital * 0.5)}</span>
                  <span>0 €</span>
                </div>
                <div
                  className="relative flex-1 min-w-0"
                  onMouseLeave={() => setHoveredEntryMonth(null)}
                >
                  <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="h-full w-full">
                    {entrySeries.map((item, idx) => {
                      const slot = 400 / Math.max(1, entrySeries.length);
                      const bw = Math.max(4, Math.min(34, slot * 0.72));
                      const bx = idx * slot + (slot - bw) / 2;
                      const total = Math.max(1, entryBaseCapital);
                      const invH = (item.invested / total) * 200;
                      const waitH = (item.waiting / total) * 200;
                      return (
                        <g key={item.month}>
                          <rect
                            x={bx}
                            y={200 - invH}
                            width={bw}
                            height={invH}
                            fill={hoveredEntryMonth === item.month ? '#f0a68d' : '#e0937a'}
                          />
                          <rect
                            x={bx}
                            y={200 - invH - waitH}
                            width={bw}
                            height={waitH}
                            fill="rgba(239,231,221,0.28)"
                          />
                          <rect
                            x={idx * slot}
                            y={0}
                            width={slot}
                            height={200}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredEntryMonth(item.month)}
                            onClick={() =>
                              setHoveredEntryMonth((p) => (p === item.month ? null : item.month))
                            }
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              <div className="flex justify-between pl-14 text-[11px] text-[#efe7dd]/70 tabular-nums">
                <span>Monat 1</span>
                {entrySeries.length >= 6 && (
                  <span>Monat {Math.ceil(entrySeries.length / 2)}</span>
                )}
                <span>Monat {entrySeries.length}</span>
              </div>

              {/* Ausführungs-Matrix (alle Stützmonate) */}
              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#101010]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#e0937a] wb-print-accent">
                    Ausführungs-Matrix (Stützmonate)
                  </h4>
                  <span className="text-[10.5px] text-[#efe7dd]/65">
                    {entryMatrixRows.length} Termine
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11.5px] sm:text-xs tabular-nums">
                    <thead>
                      <tr className="border-b border-white/5 bg-[#151515] text-left text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                        <th className="px-3 py-2 font-semibold">Monat</th>
                        <th className="px-3 py-2 text-right font-semibold">Tranche</th>
                        <th className="px-3 py-2 text-right font-semibold">Investiert</th>
                        <th className="px-3 py-2 text-right font-semibold">Reserve</th>
                        <th className="px-3 py-2 text-right font-semibold">Grad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {entryMatrixRows.map((row) => (
                        <tr key={row.month}>
                          <td className="px-3 py-2 font-medium text-[#efe7dd] wb-print-ink">
                            Monat {row.month}
                          </td>
                          <td className="px-3 py-2 text-right text-[#efe7dd]/80 wb-print-muted">
                            {formatEuro(row.tranche)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-[#e0937a] wb-print-accent">
                            {formatEuro(row.invested)}
                          </td>
                          <td className="px-3 py-2 text-right text-[#efe7dd]/75 wb-print-muted">
                            {formatEuro(row.waiting)}
                          </td>
                          <td className="px-3 py-2 text-right text-[#efe7dd] wb-print-ink">
                            {formatPercent(row.investedPct, 0)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tranchen-Aufteilung je Baustein */}
              <div className="rounded-xl border border-[#e0937a]/20 bg-[#101010] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a] wb-print-accent">
                    Tranchen-Aufteilung je Monat ({formatEuro(monthlyTrancheEuro)})
                  </h4>
                  <span className="text-[11px] text-[#efe7dd]/65">
                    {state.entryOnlyInvestable ? 'Wachstums-Bausteine' : 'Alle außer Notgroschen'}
                  </span>
                </div>
                <div className="space-y-2">
                  {trancheBreakdown.map((item) => (
                    <div key={item.block.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="flex items-center gap-2 text-[#efe7dd]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.block.color }}
                          />
                          {item.block.name}
                        </span>
                        <span className="font-semibold text-[#e0937a] wb-print-accent">
                          {formatEuro(item.amountPerTranche)}{' '}
                          <span className="text-[#efe7dd]/60 font-normal">
                            ({formatPercent(item.sharePct, 0)})
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(item.sharePct > 0 ? 3 : 0, item.sharePct)}%`,
                            backgroundColor: item.block.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Umsetzungs-Checkliste */}
          <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                  Umsetzungs-Checkliste
                </h3>
                <span className="wb-print-accent text-xs font-semibold text-[#e0937a] tabular-nums">
                  {doneEntrySteps} / {totalEntrySteps} Schritte ({entryProgressPct} %)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                  style={{ width: `${entryProgressPct}%` }}
                />
              </div>

              <div className="space-y-3 pt-1">
                {entryPhases.map((phase) => {
                  const isOpen = openEntryPhase === phase.id;
                  const phaseDone = phase.steps.filter((s) => state.entryChecked[s.id]).length;
                  return (
                    <div
                      key={phase.id}
                      className="wb-print-bg-soft overflow-hidden rounded-xl border border-white/10 bg-[#111111]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenEntryPhase(isOpen ? '' : phase.id)}
                        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="wb-print-ink text-sm font-semibold text-[#efe7dd]">
                            {phase.title}
                          </p>
                          <p className="wb-print-muted text-[11px] text-[#efe7dd]/65">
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
                        {phase.steps.map((step) => (
                          <StyledCheckbox
                            key={step.id}
                            checked={Boolean(state.entryChecked[step.id])}
                            onChange={() =>
                              updateState('entryChecked', {
                                ...state.entryChecked,
                                [step.id]: !state.entryChecked[step.id],
                              })
                            }
                            label={step.label}
                          />
                        ))}
                        <label className="block pt-1">
                          <span className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                            Notiz zu dieser Phase
                          </span>
                          <textarea
                            rows={2}
                            placeholder="Persönliche Termine, Broker-Hinweise oder Fragen …"
                            value={state.entryNotes[phase.id] ?? ''}
                            onChange={(e) =>
                              updateState('entryNotes', {
                                ...state.entryNotes,
                                [phase.id]: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-white/15 bg-[#0a0a0a] px-3 py-2 text-xs text-[#efe7dd] outline-none focus:border-[#e0937a]"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 03 · STRESSTEST (bis auf Überschrift gesperrt) ======================== */}
        <section
          aria-hidden={!isTabVisible('stresstest')}
          className={`wb-print-block space-y-6 ${isTabVisible('stresstest') ? 'block' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              03 · Stresstest – Crash-Plan &amp; Verhalten
            </h2>
          </div>

          {/* Sichtbarer Kopfbereich (Eyebrow + Haupttitel) */}
          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              03 · Stresstest &amp; Verhalten
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Wie hält dein Plan einem Sturm stand?
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Simuliere starke Marktphasen und lege deine persönlichen Spielregeln schon an ruhigen Tagen fest.
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Stresstest & Krisenplan freischalten"
            description="Crash-Szenarien, Erholungszeiten, Psychologie-Einordnung, historische Rückblicke und deine Notfall-Regel sind im 1:1 Mentoring freigeschaltet."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                    Rückgang simulieren
                  </h3>
                  <p className="wb-print-muted mt-1 text-xs sm:text-sm text-[#efe7dd]/70">
                    Berücksichtigt deine aktuelle Gewichtung (Schwankungsfaktor{' '}
                    {portfolioCrashFactor.toFixed(2).replace('.', ',')}x).
                  </p>
              </div>
              <div className="flex items-center gap-2">
                {[15, 30, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => updateState('crashPercent', pct)}
                    className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-bold tabular-nums transition cursor-pointer ${
                      state.crashPercent === pct
                        ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/50'
                    }`}
                  >
                    −{pct} %
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs text-[#efe7dd]/75">
                <span>Simulierter Aktienmarkt-Rückgang</span>
                <span className="wb-print-accent font-bold text-[#e0937a] tabular-nums">
                  −{state.crashPercent} % (Depot gesamt: −{formatPercent(effectiveDropPct, 1)})
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={state.crashPercent}
                onChange={(e) => updateState('crashPercent', Number(e.target.value))}
                className="wb-slider"
                style={{
                  background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((state.crashPercent - 5) / 55) * 100}%, #222222 ${((state.crashPercent - 5) / 55) * 100}%, #222222 100%)`,
                }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="wb-print-bg-soft md:col-span-3 rounded-xl border border-white/10 bg-[#0b0b0b] p-4">
                <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Buchwert-Rückgang
                </p>
                <p className="wb-print-ink mt-1 font-serif-elegant text-2xl font-bold text-[#efe7dd] tabular-nums">
                  −{formatEuro(bookValueDropEuro)}
                </p>
                <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65 tabular-nums">
                  Tiefpunkt: {formatEuro(troughCapital)}
                </p>
              </div>
              <div className="wb-print-bg-soft md:col-span-3 rounded-xl border border-white/10 bg-[#0b0b0b] p-4">
                <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                  Verbleibende Liquidität
                </p>
                <p className="wb-print-accent mt-1 font-serif-elegant text-2xl font-bold text-[#e0937a] tabular-nums">
                  {formatEuro(untouchedLiquidity)}
                </p>
                <p className="wb-print-muted mt-1 text-[11px] text-[#efe7dd]/65">
                  Notgroschen + Reserve
                </p>
              </div>
              <div className="wb-print-bg-soft md:col-span-6 rounded-xl border border-[#e0937a]/30 bg-[#0b0b0b] p-4">
                <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65 mb-2">
                  Rechnerische Erholungszeit (bei {formatPercent(weightedPlanReturn, 2, 2)} p. a.)
                </p>
                <div className="grid grid-cols-2 gap-3 divide-x divide-white/10">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#e0937a]">
                      Mit Sparrate
                    </span>
                    <span className="wb-print-ink mt-0.5 block font-serif-elegant text-xl sm:text-2xl font-bold text-[#efe7dd] tabular-nums">
                      ~{formatMonthsDuration(recoveryMonthsWithSavings)}
                    </span>
                    <span className="wb-print-muted text-[10.5px] text-[#efe7dd]/65 tabular-nums">
                      inkl. {formatEuro(state.monthlySavings)} / Mt.
                    </span>
                  </div>
                  <div className="pl-3">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                      Ohne Sparrate
                    </span>
                    <span className="wb-print-accent mt-0.5 block font-serif-elegant text-xl sm:text-2xl font-bold text-[#e0937a] tabular-nums">
                      ~{formatMonthsDuration(recoveryMonthsReturnOnly)}
                    </span>
                    <span className="wb-print-muted text-[10.5px] text-[#efe7dd]/65">
                      rein über Rendite
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Psychologie-Einordnung (Monats-Nettogehälter) */}
            <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/25 border-l-4 border-l-[#e0937a] bg-[#141110] px-4 py-3 text-xs sm:text-sm text-[#efe7dd]/85 leading-relaxed">
              <strong className="text-[#e0937a] wb-print-accent">Psychologie-Einordnung:</strong>{' '}
              Dieser Buchwert-Rückgang entspricht rechnerisch{' '}
              <strong className="tabular-nums text-[#efe7dd] wb-print-ink">
                −{formatEuro(bookValueDropEuro)} ≈ {dropInNetMonths.toFixed(1).replace('.', ',')} Monats-Nettogehältern
              </strong>{' '}
              bei {formatEuro(state.monthlyNet)} Netto im Monat. Genau für dieses Gefühl steht dein Notgroschen getrennt bereit.
            </div>

            {/* Buchwert-Effekt je Baustein */}
            <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#101010] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e0937a] wb-print-accent">
                  Buchwert-Effekt je Baustein
                </h3>
                <span className="text-[11px] text-[#efe7dd]/65 tabular-nums">
                  Start: {formatEuro(state.startCapital)} → Tief: {formatEuro(troughCapital)}
                </span>
              </div>
              <div className="space-y-2.5">
                {blockStressEffects.map((item) => {
                  const barWidth =
                    item.dropEuro > 0 ? Math.max(4, (item.dropEuro / maxBlockDropEuro) * 100) : 0;
                  return (
                    <div key={item.block.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="flex items-center gap-2 text-[#efe7dd]">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.block.color }}
                          />
                          <span>{item.block.name}</span>
                        </span>
                        <span
                          className={`font-semibold whitespace-nowrap ${
                            item.dropEuro === 0
                              ? 'text-emerald-300'
                              : 'text-[#e0937a] wb-print-accent'
                          }`}
                        >
                          {item.dropEuro === 0
                            ? '0 € (stabil)'
                            : `−${formatEuro(item.dropEuro)} (−${formatPercent(item.dropPct, 0)})`}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        {barWidth > 0 ? (
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${barWidth}%`,
                              backgroundColor: item.block.color,
                            }}
                          />
                        ) : (
                          <div className="h-full w-full bg-emerald-400/20" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Historische Markt-Orientierung (3 offene Karten) */}
          <div className="wb-card rounded-2xl border border-white/10 bg-[#151515] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                Historische Markt-Orientierung
              </h3>
              <span className="wb-print-muted text-[10.5px] text-[#efe7dd]/60">
                Vereinfachte Modell-Orientierung, keine Prognose
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {HISTORICAL_CRASHES.map((ev) => {
                const effPct = clamp(ev.marketDropPct * portfolioCrashFactor, 0, 95);
                const effEuro = (state.startCapital * effPct) / 100;
                return (
                  <div
                    key={ev.title}
                    className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0d0d] p-4 space-y-1.5"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#e0937a] wb-print-accent">
                      {ev.period} · grob −{ev.marketDropPct} %
                    </p>
                    <h4 className="wb-print-ink font-serif-elegant text-base font-semibold text-[#efe7dd]">
                      {ev.title}
                    </h4>
                    <p className="wb-print-muted text-[11px] leading-relaxed text-[#efe7dd]/70">
                      {ev.note}
                    </p>
                    <p className="pt-1.5 border-t border-white/10 text-xs tabular-nums text-[#efe7dd]/85 wb-print-ink">
                      Mit deinem Setup grob:{' '}
                      <strong className="text-[#e0937a] wb-print-accent">
                        −{formatEuro(effEuro)} (−{formatPercent(effPct, 0)})
                      </strong>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Nachkauf-Tranchen-Karten & persönliche Notfall-Regel */}
          <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a] p-5">
                  <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                    01 · Vorab-Regel
                  </p>
                  <h3 className="wb-print-ink mt-1.5 font-serif-elegant text-lg font-semibold text-[#efe7dd]">
                    Vor dem Sturm festlegen
                  </h3>
                  <p className="wb-print-muted mt-2 text-xs leading-relaxed text-[#efe7dd]/75">
                    Gute Entscheidungen entstehen an ruhigen Tagen. Wer seine Untergrenze und Notgroschen-Höhe vorher aufschreibt, entscheidet im Crash nicht aus Angst.
                  </p>
                </div>
                <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a] p-5">
                  <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                    02 · Nachkauf-Tranchen
                  </p>
                  <h3 className="wb-print-ink mt-1.5 font-serif-elegant text-lg font-semibold text-[#efe7dd]">
                    Aus der Reserve handeln
                  </h3>
                  <p className="wb-print-muted mt-2 text-xs leading-relaxed text-[#efe7dd]/75">
                    Der Notgroschen bleibt unantastbar. Nur definierte Kurzfrist-Reserve kann in ruhigen Stufen (z. B. −20 %, −30 %) umgeschichtet werden.
                  </p>
                </div>
                <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a] p-5">
                  <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                    03 · Sparplan-Disziplin
                  </p>
                  <h3 className="wb-print-ink mt-1.5 font-serif-elegant text-lg font-semibold text-[#efe7dd]">
                    Autopilot laufen lassen
                  </h3>
                  <p className="wb-print-muted mt-2 text-xs leading-relaxed text-[#efe7dd]/75">
                    Dein monatlicher Sparplan von {formatEuro(state.monthlySavings)} kauft in Rückgängen automatisch mehr Anteile zum selben Preis – ohne Vorhersagen zu brauchen.
                  </p>
                </div>
              </div>

              <div className="wb-card rounded-2xl border border-[#e0937a]/30 bg-[#1a1a1a] p-5 sm:p-6 space-y-2.5">
                <label
                  htmlFor="wb-emergency-rule"
                  className="wb-print-ink block font-serif-elegant text-lg font-semibold text-[#efe7dd]"
                >
                  Meine persönliche Notfall-Regel („Was ich mache, wenn das Depot 30 % fällt“)
                </label>
                <textarea
                  id="wb-emergency-rule"
                  rows={4}
                  value={state.emergencyRuleText}
                  onChange={(e) => updateState('emergencyRuleText', e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#0b0b0b] p-3.5 text-sm leading-relaxed text-[#efe7dd] outline-none focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/20"
                />
              </div>
            </div>
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 04 · PROJEKTION ======================== */}
        <section
          aria-hidden={!isTabVisible('projektion')}
          className={`wb-print-block space-y-6 ${isTabVisible('projektion') ? 'block' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              04 · Projektion – Entwicklung &amp; Kaufkraft
            </h2>
          </div>

          <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#efe7dd]/70">
                {state.projectionUseCustom
                  ? 'Eigene Projektions-Annahmen aktiv.'
                  : `Synchronisiert mit Fundament (${syncedYears} Jahre · ${formatPercent(syncedReturn, 2, 2)} Modell-Rendite p. a.).`}
              </p>
              {state.projectionUseCustom && (
                <button
                  type="button"
                  onClick={() => updateState('projectionUseCustom', false)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 py-1 text-[11px] font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Aus Fundament übernehmen</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="wb-print-muted text-[#efe7dd]/80">Anlagehorizont</span>
                  <span className="wb-print-accent font-bold text-[#e0937a] tabular-nums">
                    {activeProjYears} Jahre
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  value={activeProjYears}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      projectionYears: Number(e.target.value),
                      baseReturn: prev.projectionUseCustom ? prev.baseReturn : syncedReturn,
                      projectionUseCustom: true,
                      updatedAt: new Date().toISOString().slice(0, 10),
                    }))
                  }
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((activeProjYears - 5) / 35) * 100}%, #222222 ${((activeProjYears - 5) / 35) * 100}%, #222222 100%)`,
                  }}
                />
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="wb-print-muted text-[#efe7dd]/80">Basis-Rendite p. a.</span>
                  <span className="wb-print-accent font-bold text-[#e0937a] tabular-nums">
                    {formatPercent(activeBaseReturn, 2, 2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={10}
                  step={0.1}
                  value={activeBaseReturn}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      baseReturn: Number(e.target.value),
                      projectionYears: prev.projectionUseCustom
                        ? prev.projectionYears
                        : syncedYears,
                      projectionUseCustom: true,
                      updatedAt: new Date().toISOString().slice(0, 10),
                    }))
                  }
                  className="wb-slider"
                  style={{
                    background: `linear-gradient(to right, #e0937a 0%, #e0937a ${((activeBaseReturn - 3) / 7) * 100}%, #222222 ${((activeBaseReturn - 3) / 7) * 100}%, #222222 100%)`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5">
                <div className="pr-2">
                  <p className="wb-print-ink text-xs font-medium text-[#efe7dd]">
                    Inflationsbereinigt
                  </p>
                  <p className="wb-print-muted text-[10px] text-[#efe7dd]/65">
                    2,0 % Kaufkraftverlust p. a.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={state.adjustInflation}
                  onClick={() => updateState('adjustInflation', !state.adjustInflation)}
                  className="flex min-h-[44px] min-w-[48px] items-center justify-center cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
                      state.adjustInflation
                        ? 'border-[#e0937a] bg-[#e0937a]/25'
                        : 'border-white/20 bg-[#141414]'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full transition-transform ${
                        state.adjustInflation
                          ? 'translate-x-5 bg-[#e0937a]'
                          : 'translate-x-1 bg-neutral-400'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/70">
                    <span className="h-0.5 w-4 bg-[#efe7dd]/45" /> Vorsichtig (
                    {formatPercent(Math.max(0.5, activeBaseReturn - 2), 2, 2)})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#e0937a] font-semibold">
                    <span className="h-0.5 w-4 bg-[#e0937a]" /> Plan (
                    {formatPercent(activeBaseReturn, 2, 2)})
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#c5a059]">
                    <span className="h-0.5 w-4 bg-[#c5a059]" /> Optimistisch (
                    {formatPercent(activeBaseReturn + 2, 2, 2)})
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/80">
                  <span className="w-4 border-t border-dashed border-[#efe7dd]" /> Ziel (
                  {formatAxisEuro(state.targetCapital)})
                </span>
              </div>

              <svg
                viewBox={`0 0 ${projW} ${projH}`}
                className="block h-auto w-full select-none"
                role="img"
                aria-label="Projektion über 3 Renditeszenarien"
                onMouseLeave={() => setScrubYear(null)}
              >
                {niceProjAxis.ticks.map((v) => {
                  const y = toProjY(v);
                  return (
                    <g key={v}>
                      <line x1={projPadL} x2={projW - projPadR} y1={y} y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
                      <text x={projPadL - 8} y={y + 4} textAnchor="end" fill="#b8afa6" fontSize={10.5} className="tabular-nums">
                        {formatAxisEuro(v)}
                      </text>
                    </g>
                  );
                })}
                {corridorPath && <path d={corridorPath} fill="rgba(224,147,122,0.09)" stroke="none" />}
                <line x1={projPadL} x2={projW - projPadR} y1={projTargetY} y2={projTargetY} stroke="#efe7dd" strokeWidth={1.3} strokeDasharray="5 4" opacity={0.75} />
                <path d={buildPath((p) => p.low)} fill="none" stroke="rgba(239,231,221,0.45)" strokeWidth={2} />
                <path d={buildPath((p) => p.high)} fill="none" stroke="#c5a059" strokeWidth={2} />
                <path d={buildPath((p) => p.mid)} fill="none" stroke="#e0937a" strokeWidth={2.8} />

                {projTargetHitYear !== null && (() => {
                  const pt = projectionSeries.find((p) => p.year === projTargetHitYear);
                  if (!pt) return null;
                  return (
                    <g>
                      <circle cx={toProjX(pt.year)} cy={toProjY(pt.mid)} r={5} fill="#efe7dd" stroke="#e0937a" strokeWidth={2} />
                      <text x={Math.min(projW - 50, toProjX(pt.year))} y={Math.max(14, toProjY(pt.mid) - 10)} textAnchor="middle" fill="#e0937a" fontSize={10.5} fontWeight={600}>
                        Ziel Jahr {pt.year}
                      </text>
                    </g>
                  );
                })()}

                {scrubYear !== null && (
                  <line x1={toProjX(scrubYear)} x2={toProjX(scrubYear)} y1={projPadT} y2={projH - projPadB} stroke="rgba(224,147,122,0.5)" strokeDasharray="3 3" />
                )}

                {projectionSeries.map((pt) => {
                  const slot = projPlotW / Math.max(1, projectionSeries.length);
                  return (
                    <rect
                      key={pt.year}
                      x={toProjX(pt.year) - slot / 2}
                      y={projPadT}
                      width={slot}
                      height={projPlotH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setScrubYear(pt.year)}
                      onClick={() => setScrubYear(pt.year)}
                    />
                  );
                })}

                {[0, Math.round(activeProjYears / 2), activeProjYears].map((yr) => (
                  <text key={yr} x={toProjX(yr)} y={projH - 6} textAnchor={yr === 0 ? 'start' : yr === activeProjYears ? 'end' : 'middle'} fill="#b8afa6" fontSize={10.5} className="tabular-nums">
                    {yr === 0 ? 'Heute' : `Jahr ${yr}`}
                  </text>
                ))}
              </svg>

              <div className="wb-print-bg-soft mt-3 rounded-xl border border-[#e0937a]/25 bg-[#151210] px-4 py-2.5 text-xs text-[#efe7dd]/85 leading-relaxed">
                {extendedTargetHitYear === 0 ? (
                  <>Dein Zielkapital von <strong className="tabular-nums">{formatEuro(state.targetCapital)}</strong> ist bereits erreicht.</>
                ) : extendedTargetHitYear !== null ? (
                  <>
                    Laut Plan-Szenario ({formatPercent(activeBaseReturn, 2, 2)} p. a.{state.adjustInflation ? ', real' : ''}) erreichst du dein Zielkapital von{' '}
                    <strong className="tabular-nums text-[#efe7dd]">{formatEuro(state.targetCapital)}</strong> in{' '}
                    <strong className="tabular-nums text-[#e0937a]">Jahr {extendedTargetHitYear}</strong> (mit Alter{' '}
                    <strong className="tabular-nums">{state.age + extendedTargetHitYear}</strong>)
                    {extendedTargetHitYear > activeProjYears
                      ? ` – außerhalb des aktuell gewählten Horizonts von ${activeProjYears} Jahren.`
                      : '.'}
                  </>
                ) : (
                  'Mit diesen Annahmen liegt das Zielkapital über 60 Jahre entfernt.'
                )}
              </div>

              <div className="wb-print-bg-soft mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-white/10 bg-[#0b0b0b] p-3 text-xs tabular-nums">
                <div>
                  <span className="wb-print-muted block text-[10px] text-[#efe7dd]/65">Zeitpunkt (Alter {state.age + activeScrubPoint.year})</span>
                  <strong className="wb-print-ink text-[#efe7dd]">{activeScrubPoint.year === 0 ? 'Heute' : `Jahr ${activeScrubPoint.year}`}</strong>
                </div>
                <div>
                  <span className="wb-print-muted block text-[10px] text-[#efe7dd]/65">Vorsichtig</span>
                  <strong className="wb-print-ink text-[#efe7dd]/90">{formatEuro(activeScrubPoint.low)}</strong>
                </div>
                <div>
                  <span className="wb-print-accent block text-[10px] text-[#e0937a]">Plan</span>
                  <strong className="wb-print-accent text-[#e0937a]">{formatEuro(activeScrubPoint.mid)}</strong>
                </div>
                <div>
                  <span className="wb-print-muted block text-[10px] text-[#efe7dd]/65">Optimistisch</span>
                  <strong className="wb-print-ink text-[#c5a059]">{formatEuro(activeScrubPoint.high)}</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-white/10 pt-5">
              <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b] p-4">
                <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">Eigene Einzahlungen</p>
                <p className="wb-print-ink mt-1 text-lg font-bold text-[#efe7dd] tabular-nums">{formatEuro(projLast.contrib)}</p>
                <p className="wb-print-muted text-[11px] text-[#efe7dd]/65 tabular-nums">{formatPercent(projContribShare, 0)} vom Plan-Endwert</p>
              </div>
              <div className="wb-print-bg-soft rounded-xl border border-[#e0937a]/30 bg-[#0b0b0b] p-4">
                <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">Wertzuwachs (Zinseszins)</p>
                <p className="wb-print-accent mt-1 text-lg font-bold text-[#e0937a] tabular-nums">+{formatEuro(projGain)}</p>
                <p className="wb-print-muted text-[11px] text-[#efe7dd]/65 tabular-nums">{formatPercent(projGainShare, 0)} vom Plan-Endwert</p>
              </div>
              <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b] p-4">
                <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/65">Geschätzte Monats-Entnahme</p>
                <p className="wb-print-ink mt-1 text-sm font-bold text-[#efe7dd] tabular-nums">3,5 %: {formatEuro(withdrawal35Monthly)} / Mt.</p>
                <p className="wb-print-accent mt-0.5 text-sm font-bold text-[#e0937a] tabular-nums">4,0 %: {formatEuro(withdrawal40Monthly)} / Mt.</p>
                <p className="wb-print-muted mt-1 text-[10px] text-[#efe7dd]/60">vor Steuern · Modellannahme</p>
              </div>
            </div>

            {/* Meilenstein-Zeitachse (Wealth Roadmap) */}
            <div className="border-t border-white/10 pt-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="wb-print-ink font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
                  Meilenstein-Zeitachse (Wealth Roadmap)
                </h3>
                <span className="wb-print-muted text-[11px] text-[#efe7dd]/65">
                  nach Plan-Kurve ({formatPercent(activeBaseReturn, 2, 2)} p. a.{state.adjustInflation ? ', real' : ''})
                </span>
              </div>

              {/* Horizontal ab md:, Vertikal auf Mobile */}
              <div className="relative flex flex-col md:flex-row md:items-start gap-4 md:gap-2">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[11px] top-3 bottom-3 w-[2px] bg-[#e0937a]/25 md:left-4 md:right-4 md:top-[11px] md:bottom-auto md:h-[2px] md:w-auto"
                />
                {roadmapMilestones.map((ms) => (
                  <div
                    key={ms.key}
                    className="relative flex md:flex-col md:flex-1 items-start md:items-center gap-3.5 md:gap-2 md:text-center min-w-0"
                  >
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        ms.reached
                          ? 'border-[#e0937a] bg-[#e0937a] text-[#111111]'
                          : 'border-[#e0937a]/65 bg-[#121212] text-[#e0937a]'
                      }`}
                    >
                      {ms.reached ? (
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-[#e0937a]" />
                      )}
                    </span>
                    <div className="min-w-0 pb-1 md:pb-0">
                      <p className="wb-print-ink text-xs font-bold text-[#efe7dd]">
                        {ms.label}
                      </p>
                      <p className="wb-print-muted text-[10.5px] text-[#efe7dd]/65 tabular-nums">
                        {ms.sublabel}
                      </p>
                      <p className="wb-print-accent mt-0.5 text-[11px] font-semibold text-[#e0937a] tabular-nums">
                        {ms.reached
                          ? 'Bereits erreicht'
                          : ms.years !== null
                            ? `Jahr ${ms.years} · Alter ${ms.age}`
                            : '> 60 Jahre'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="wb-print-muted text-[11px] leading-relaxed text-[#efe7dd]/65">
              Hinweis: Modellannahme <strong>vor Steuern</strong> (ohne Abzug von Abgeltungssteuer, Soli oder Produktkosten; im echten Depot greifen u. a. Sparer-Pauschbetrag und ETF-Teilfreistellung).
            </p>
          </div>
        </section>

        {/* ======================== TAB 05 · STELLSCHRAUBEN ======================== */}
        <section
          aria-hidden={!isTabVisible('stellschrauben')}
          className={`wb-print-block space-y-6 ${isTabVisible('stellschrauben') ? 'block' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              05 · Stellschrauben – Vergleich &amp; eigene Aufteilung
            </h2>
          </div>

          <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                Eigene Aufteilung testen
              </h2>
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-semibold tabular-nums ${
                  customTotalPct === 100
                    ? 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                    : 'border-[#e0937a] bg-[#e0937a]/25 text-[#efe7dd]'
                }`}
              >
                {customTotalPct === 100 ? 'Summe: 100 %' : `Achtung: Summe ${customTotalPct} %`}
              </span>
            </div>

            <div className="wb-no-print grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(Object.keys(ALLOC_PRESETS) as Array<keyof typeof ALLOC_PRESETS>).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    updateState('customAlloc', { ...ALLOC_PRESETS[key].alloc });
                    updateState('lockedBlocks', { ...DEFAULT_STATE.lockedBlocks });
                  }}
                  className="min-h-[44px] rounded-xl border border-white/10 bg-[#0b0b0b] px-3.5 py-2.5 text-left transition hover:border-[#e0937a]/60 cursor-pointer"
                >
                  <span className="block text-xs font-semibold text-[#efe7dd]">{ALLOC_PRESETS[key].label}</span>
                  <span className="block text-[10px] text-[#efe7dd]/65">{ALLOC_PRESETS[key].desc}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  updateState('customAlloc', { ...state.planAlloc });
                  updateState('lockedBlocks', { ...DEFAULT_STATE.lockedBlocks });
                }}
                className="min-h-[44px] rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-3.5 py-2.5 text-left transition hover:bg-[#e0937a]/20 cursor-pointer"
              >
                <span className="block text-xs font-semibold text-[#e0937a]">Auf Plan zurücksetzen</span>
                <span className="block text-[10px] text-[#efe7dd]/80">Übernimmt Tab 01</span>
              </button>
            </div>

            <div className="space-y-3">
              {BLOCKS.map((b) => {
                const val = state.customAlloc[b.id] ?? 0;
                const locked = state.lockedBlocks[b.id] ?? false;
                return (
                  <div key={b.id} className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b]/80 p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: b.color }} />
                        <span className="wb-print-ink text-xs sm:text-sm font-medium text-[#efe7dd] truncate">{b.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="wb-print-accent text-xs font-bold text-[#e0937a] tabular-nums w-10 text-right">{val} %</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateState('lockedBlocks', {
                              ...state.lockedBlocks,
                              [b.id]: !locked,
                            })
                          }
                          aria-label={`${b.name} ${locked ? 'entsperren' : 'fixieren'}`}
                          className={`wb-no-print flex h-9 w-9 items-center justify-center rounded-lg border transition cursor-pointer ${
                            locked
                              ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#e0937a]'
                              : 'border-white/10 bg-[#141414] text-[#efe7dd]/65 hover:text-[#efe7dd]'
                          }`}
                        >
                          {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      disabled={locked}
                      value={val}
                      onChange={(e) => {
                        const rebalanced = rebalanceAlloc(
                          state.customAlloc,
                          b.id,
                          Number(e.target.value),
                          state.lockedBlocks
                        );
                        updateState('customAlloc', rebalanced);
                      }}
                      className={`wb-slider ${locked ? 'opacity-45 cursor-not-allowed' : ''}`}
                      style={{
                        background: `linear-gradient(to right, #e0937a 0%, #e0937a ${val}%, #222222 ${val}%, #222222 100%)`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Vergleichstabelle: obere 3 Zeilen offen, tiefere Auswertung + Dual-Line Chart + Ampel gesperrt */}
          <div className="wb-card overflow-hidden rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a]">
            <div className="border-b border-white/10 px-5 py-4">
              <h3 className="wb-print-ink font-serif-elegant text-lg font-semibold text-[#efe7dd]">
                Aktueller Plan vs. Deine Anpassung
              </h3>
            </div>

            {/* OFFENER OBERER TEIL */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 bg-[#111111] text-left text-[11px] uppercase tracking-wider text-[#efe7dd]/65">
                    <th className="px-4 py-3 font-semibold">Kennzahl</th>
                    <th className="px-4 py-3 text-right font-semibold">Aktueller Plan</th>
                    <th className="px-4 py-3 text-right font-semibold text-[#e0937a] wb-print-accent">
                      Deine Anpassung
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <tr>
                    <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">Erwartete Rendite p. a.</td>
                    <td className="wb-print-ink px-4 py-3 text-right">{formatPercent(planReturn, 2, 2)}</td>
                    <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                      {formatPercent(customReturn, 2, 2)}
                      {Math.abs(dReturn) >= 0.01 && (
                        <DeltaBadge
                          text={`${dReturn > 0 ? '+' : ''}${dReturn.toFixed(2).replace('.', ',')} %`}
                          tone={dReturn > 0 ? 'pos' : 'neg'}
                        />
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">Jährl. Durchschnittsertrag (Start)</td>
                    <td className="wb-print-ink px-4 py-3 text-right">
                      {formatEuro((state.startCapital * planReturn) / 100)}
                    </td>
                    <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                      {formatEuro((state.startCapital * customReturn) / 100)}
                      {Math.abs(dStartYield) >= 1 && (
                        <DeltaBadge
                          text={`${dStartYield > 0 ? '+' : '−'}${formatEuro(Math.abs(dStartYield))}`}
                          tone={dStartYield > 0 ? 'pos' : 'neg'}
                        />
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">Investitionsquote</td>
                    <td className="wb-print-ink px-4 py-3 text-right">{planInvestShare} %</td>
                    <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                      {customInvestShare} %
                      {dInvest !== 0 && (
                        <DeltaBadge text={`${dInvest > 0 ? '+' : ''}${dInvest} %`} />
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* GESPERRTER UNTERER TEIL */}
            <LockedSectionOverlay
              isUnlocked={isUnlocked}
              title="Tiefen-Vergleich & Verlaufskurve"
              description="Stresstest-Vergleich, Endwert, Zielkapital-Alter, Verdopplungszeit, Dual-Line-Chart und Ampel-Einordnung sind im 1:1 Mentoring freigeschaltet."
              onOpenAudit={onOpenAudit}
              onOpenCodeModal={handleOpenCodeModal}
              className="rounded-t-none border-t border-white/10"
            >
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
                  <tbody className="divide-y divide-white/5">
                    <tr>
                      <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">Rückgang im Stresstest (−30 %)</td>
                      <td className="wb-print-ink px-4 py-3 text-right">
                        −{formatPercent(planStressDrop30Pct, 1)} / −{formatEuro(planStressDrop30Euro)}
                      </td>
                      <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                        −{formatPercent(customStressDrop30Pct, 1)} / −{formatEuro(customStressDrop30Euro)}
                        {Math.abs(dStressPct) >= 0.1 && (
                          <DeltaBadge
                            text={`${dStressPct > 0 ? '+' : ''}${dStressPct.toFixed(1).replace('.', ',')} %`}
                            tone={dStressPct < 0 ? 'pos' : 'neg'}
                          />
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">
                        Endwert nach {activeProjYears} Jahren
                      </td>
                      <td className="wb-print-ink px-4 py-3 text-right">{formatEuro(planEnd.total)}</td>
                      <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                        {formatEuro(customEnd.total)}
                        {Math.abs(dEnd) >= 100 && (
                          <DeltaBadge
                            text={`${dEnd > 0 ? '+' : '−'}${formatEuro(Math.abs(dEnd))}`}
                            tone={dEnd > 0 ? 'pos' : 'neg'}
                          />
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">
                        Zielkapital ({formatEuro(state.targetCapital)}) erreicht in
                      </td>
                      <td className="wb-print-ink px-4 py-3 text-right">
                        {planGoalYearsExact !== null
                          ? `ca. ${Math.ceil(planGoalYearsExact)} J. (Alter ${state.age + Math.ceil(planGoalYearsExact)})`
                          : '> 60 J.'}
                      </td>
                      <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                        {customGoalYearsExact !== null
                          ? `ca. ${Math.ceil(customGoalYearsExact)} J. (Alter ${state.age + Math.ceil(customGoalYearsExact)})`
                          : '> 60 J.'}
                        {dGoal !== null && Math.abs(dGoal) >= 0.1 && (
                          <DeltaBadge
                            text={`${dGoal > 0 ? '+' : '−'}${Math.abs(dGoal).toFixed(1).replace('.', ',')} J.`}
                            tone={dGoal < 0 ? 'pos' : 'neg'}
                          />
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="wb-print-muted px-4 py-3 text-[#efe7dd]/80">Verdopplungszeit (ohne Sparrate)</td>
                      <td className="wb-print-ink px-4 py-3 text-right">
                        {planDoublingYears.toFixed(1).replace('.', ',')} Jahre
                      </td>
                      <td className="wb-print-accent px-4 py-3 text-right font-semibold text-[#e0937a]">
                        {customDoublingYears.toFixed(1).replace('.', ',')} Jahre
                        {Math.abs(dDouble) >= 0.1 && (
                          <DeltaBadge
                            text={`${dDouble > 0 ? '+' : '−'}${Math.abs(dDouble).toFixed(1).replace('.', ',')} J.`}
                            tone={dDouble < 0 ? 'pos' : 'neg'}
                          />
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Dual-Line SVG-Vergleichskurve */}
              <div className="border-t border-white/10 bg-[#121212] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <h4 className="font-bold uppercase tracking-[0.16em] text-[#efe7dd]/80">
                    Verlaufsvergleich ({activeProjYears} Jahre)
                  </h4>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 text-[#efe7dd]/75">
                      <span className="w-4 border-t-2 border-dashed border-[#efe7dd]/65" /> Aktueller Plan
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#e0937a]">
                      <span className="h-0.5 w-4 bg-[#e0937a]" /> Deine Anpassung
                    </span>
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${cmpW} ${cmpH}`}
                  className="block h-auto w-full select-none"
                  role="img"
                  aria-label="Vergleich Aktueller Plan gegen Deine Anpassung"
                >
                  {niceCompareAxis.ticks.map((v) => {
                    const y = toCmpY(v);
                    return (
                      <g key={v}>
                        <line x1={cmpPadL} x2={cmpW - cmpPadR} y1={y} y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
                        <text x={cmpPadL - 8} y={y + 4} textAnchor="end" fill="#b8afa6" fontSize={10.5} className="tabular-nums">
                          {formatAxisEuro(v)}
                        </text>
                      </g>
                    );
                  })}
                  <path
                    d={buildCmpPath((p) => p.plan)}
                    fill="none"
                    stroke="rgba(239,231,221,0.6)"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                  <path
                    d={buildCmpPath((p) => p.custom)}
                    fill="none"
                    stroke="#e0937a"
                    strokeWidth={2.8}
                    style={{ filter: 'drop-shadow(0 0 6px rgba(224,147,122,0.45))' }}
                  />
                  {[0, Math.round(activeProjYears / 2), activeProjYears].map((yr) => (
                    <text key={yr} x={toCmpX(yr)} y={cmpH - 6} textAnchor={yr === 0 ? 'start' : yr === activeProjYears ? 'end' : 'middle'} fill="#b8afa6" fontSize={10.5} className="tabular-nums">
                      {yr === 0 ? 'Heute' : `Jahr ${yr}`}
                    </text>
                  ))}
                </svg>
              </div>

              {/* Authentische Yagibasan-Ampel */}
              <div className="wb-print-bg-soft border-t border-white/10 bg-[#111111] px-5 py-4 space-y-2 text-xs leading-relaxed">
                {customNotgroschenEuro < emergencyTargetEuro && (
                  <p className="flex items-start gap-2 text-amber-200 wb-print-ink">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <span>
                      <strong>Achtung:</strong> Dein Notgroschen ({formatEuro(customNotgroschenEuro)}) liegt unter deinem Ziel von{' '}
                      <strong className="tabular-nums">{formatEuro(emergencyTargetEuro)}</strong> – im Aufbau hat Sicherheit Vorrang vor Risiko.
                    </span>
                  </p>
                )}
                {customSatelliteShare > 20 && (
                  <p className="flex items-start gap-2 text-amber-200 wb-print-ink">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <span>
                      <strong>Hinweis Satelliten:</strong> Mit {customSatelliteShare} % Wachstums-Satelliten liegt dein Beimischungs-Anteil sehr hoch. Prüfe, ob du diese Schwankungen ruhig aushältst.
                    </span>
                  </p>
                )}
                {customNotgroschenEuro >= emergencyTargetEuro && customSatelliteShare <= 20 && (
                  <p className="flex items-start gap-2 text-[#efe7dd]/85 wb-print-muted">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <span>
                      {customReserveShare < 15
                        ? `Dein Notgroschen ist gedeckt, aber mit ${customReserveShare} % Gesamt-Liquidität ist die Anpassung offensiv aufgestellt.`
                        : `Stimmiges Verhältnis: Dein Notgroschen erreicht dein Ziel, die Satelliten bleiben begrenzt und ${customInvestShare} % arbeiten langfristig für dich.`}
                    </span>
                  </p>
                )}
              </div>
            </LockedSectionOverlay>
          </div>
        </section>

        {/* ======================== TAB 06 · REGELN & AUDIT (komplett gesperrt im Vorschau-Modus) ======================== */}
        <section
          aria-hidden={!isTabVisible('regeln')}
          className={`wb-print-block space-y-6 ${isTabVisible('regeln') ? 'block' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              06 · Regeln &amp; Audit – Investment-Manifest &amp; 16-Modul-Checkliste
            </h2>
          </div>

          {/* Das Investment-Manifest (Kartenkopf als Teaser, 3×2-Grid + PDF-Hinweis gesperrt) */}
          <div className="wb-card wb-print-bg-soft relative overflow-hidden rounded-2xl border border-[#e0937a]/30 bg-gradient-to-br from-[#191512] via-[#141414] to-[#111111] p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#e0937a]/20 pb-4">
              <div>
                <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
                  Leitgedanken · Im Mentoring freigeschaltet
                </p>
                <h2 className="wb-print-ink mt-1 font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
                  Das Investment-Manifest
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="wb-print-muted text-[11px] text-[#efe7dd]/70">
                  6 Grundsätze für ruhige Entscheidungen
                </span>
                {!isUnlocked && (
                  <span className="wb-no-print inline-flex items-center gap-1 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#e0937a] whitespace-nowrap">
                    <Lock className="h-2.5 w-2.5" /> Mit Zugangscode
                  </span>
                )}
              </div>
            </div>

            <LockedSectionOverlay
              isUnlocked={isUnlocked}
              title="Das Investment-Manifest freischalten"
              description="Die 6 Grundsätze für ruhige Entscheidungen sind Teil des 1:1 Mentorings – schalte sie mit deinem Zugangscode frei."
              onOpenAudit={onOpenAudit}
              onOpenCodeModal={handleOpenCodeModal}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {MANIFEST_PRINCIPLES.map((p) => (
                  <div
                    key={p.num}
                    className="rounded-xl border border-white/10 bg-[#0d0d0d]/75 p-4 space-y-1.5 wb-print-bg-soft"
                  >
                    <span className="font-serif-elegant text-2xl font-bold text-[#e0937a]/85 wb-print-accent leading-none">
                      {p.num}
                    </span>
                    <h3 className="wb-print-ink font-serif-elegant text-base sm:text-lg font-semibold text-[#efe7dd]">
                      {p.title}
                    </h3>
                    <p className="wb-print-muted text-xs leading-relaxed text-[#efe7dd]/75">
                      {p.text}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#e0937a]/30 bg-[#e0937a]/[0.07] px-4 py-3 text-xs leading-relaxed text-[#efe7dd]/85 wb-print-bg-soft">
                Kurzübersicht der Leitgedanken – das vollständige, detaillierte Investment-Manifest erhältst du persönlich als PDF nach dem Mentoring, und wir gehen jeden Punkt gemeinsam durch.
              </div>
            </LockedSectionOverlay>
          </div>

          {/* 16-Modul-Checkliste */}
          <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-gradient-to-br from-[#171717] to-[#121212] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
                  16-Modul-Checkliste
                </h2>
                <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/70">
                  {isUnlocked
                    ? 'Hake ab, was du bereits sauber umgesetzt hast – dein Fortschritt bleibt lokal gespeichert.'
                    : '4 Mentoring-Phasen mit je 4 praktischen Modulen.'}
                </p>
              </div>
              <span className="wb-print-accent rounded-full border border-[#e0937a]/40 bg-[#e0937a]/10 px-3 py-1 text-xs font-bold text-[#e0937a] tabular-nums">
                {isUnlocked ? `${modulesDoneCount} / ${MODULES_16.length} (${modulesProgressPct} %)` : '4 Phasen · 16 Module'}
              </span>
            </div>

            {isUnlocked && (
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                  style={{ width: `${modulesProgressPct}%` }}
                />
              </div>
            )}

            <LockedSectionOverlay
              isUnlocked={isUnlocked}
              title="16-Modul-Checkliste freischalten"
              description="Arbeite alle 4 Mentoring-Phasen Schritt für Schritt mit persönlichem Zugangscode ab."
              onOpenAudit={onOpenAudit}
              onOpenCodeModal={handleOpenCodeModal}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {modulePhases.map((phaseName) => {
                  const items = MODULES_16.filter((m) => m.phase === phaseName);
                  const doneInPhase = items.filter((m) => state.moduleChecked[m.id]).length;
                  return (
                    <div key={phaseName} className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#111111] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                        <h3 className="wb-print-ink text-xs sm:text-sm font-semibold text-[#efe7dd]">{phaseName}</h3>
                        <span className="wb-print-accent text-[11px] font-semibold text-[#e0937a] tabular-nums">
                          {isUnlocked ? `${doneInPhase}/${items.length}` : `${items.length} Module`}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {items.map((mod) => {
                          const checked = Boolean(state.moduleChecked[mod.id]);
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              onClick={() =>
                                updateState('moduleChecked', {
                                  ...state.moduleChecked,
                                  [mod.id]: !checked,
                                })
                              }
                              className={`flex min-h-[44px] w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition cursor-pointer ${
                                checked
                                  ? 'border-[#e0937a]/40 bg-[#e0937a]/[0.08]'
                                  : 'border-white/10 bg-[#0a0a0a]/60 hover:border-[#e0937a]/40'
                              }`}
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
                              <span className="min-w-0">
                                <span
                                  className={`block text-xs font-semibold ${
                                    checked ? 'text-neutral-400 line-through' : 'wb-print-ink text-[#efe7dd]'
                                  }`}
                                >
                                  {mod.title}
                                </span>
                                <span className="wb-print-muted mt-0.5 block text-[11px] text-[#efe7dd]/65">
                                  {mod.desc}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </LockedSectionOverlay>
          </div>

          {/* Grundregeln, Quartals-/Jahres-Audit-Protokoll & Call-Notizen */}
          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Grundregeln, Audit-Protokoll & Call-Notizen"
            description="Unsere FIFO-/Steuer- & Rebalancing-Leitplanken, das Quartals-Audit sowie dein privater Call-Bereich stehen Mentoring-Teilnehmern offen."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  title: 'Rebalancing-Rhythmus',
                  text: '1–2× pro Jahr ruhig prüfen und Abweichungen über Sparraten oder gezielte Umschichtungen zurückführen.',
                },
                {
                  title: 'Kein Hebel / kein FOMO',
                  text: 'Keine Kredite für den Markt, keine schnellen Trend-Käufe aus Angst etwas zu verpassen.',
                },
                {
                  title: 'FIFO- & Steuer-Ordnung',
                  text: 'Freistellungsauftrag jährlich prüfen, Kaufbelege & Einstandskurse geordnet ablegen.',
                },
                {
                  title: 'Jährlicher Kassensturz',
                  text: 'Einmal im Jahr Einnahmen, Fixkosten, Sparrate, Notgroschen und Zielalter nüchtern aktualisieren.',
                },
              ].map((rule) => (
                <div key={rule.title} className="wb-card rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a] p-4">
                  <div className="flex items-center gap-2 text-[#e0937a] wb-print-accent">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider">{rule.title}</h3>
                  </div>
                  <p className="wb-print-muted mt-2 text-xs leading-relaxed text-[#efe7dd]/75">{rule.text}</p>
                </div>
              ))}
            </div>

            <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a] p-5 sm:p-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                    Quartals- &amp; Jahres-Audit-Protokoll
                  </h3>
                  <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
                    4 ruhige Kontrollpunkte für deine laufende Pflege.
                  </p>
                </div>
                <span className="wb-print-accent text-xs font-semibold text-[#e0937a] tabular-nums">
                  {auditDoneCount} / {AUDIT_PROTOCOL_ITEMS.length} erledigt
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {AUDIT_PROTOCOL_ITEMS.map((item) => (
                  <StyledCheckbox
                    key={item.id}
                    checked={Boolean(state.auditChecklist[item.id])}
                    onChange={() =>
                      updateState('auditChecklist', {
                        ...state.auditChecklist,
                        [item.id]: !state.auditChecklist[item.id],
                      })
                    }
                    label={item.label}
                    badge={item.cadence}
                  />
                ))}
              </div>
            </div>

            <div className="wb-card rounded-2xl border border-[#e0937a]/15 bg-[#1a1a1a] p-5 sm:p-6 space-y-3">
              <label
                htmlFor="wb-audit-notes"
                className="wb-print-ink block font-serif-elegant text-xl font-semibold text-[#efe7dd]"
              >
                Persönliche Notizen, Call-Mitschnitte &amp; offene Fragen
              </label>
              <textarea
                id="wb-audit-notes"
                rows={7}
                placeholder="Schreibe hier Erkenntnisse aus den Gesprächen, offene Fragen für das nächste Audit oder konkrete Entscheidungen auf …"
                value={state.auditNotes}
                onChange={(e) => updateState('auditNotes', e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0b0b0b] p-4 text-sm leading-relaxed text-[#efe7dd] outline-none focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/20"
              />
            </div>
          </LockedSectionOverlay>
        </section>

        {/* Einmalige dezente Hinweis-Box direkt über dem gemeinsamen <SiteFooter /> */}
        <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0d0d0d] px-4 py-3.5 text-center text-xs leading-relaxed text-[#efe7dd]/70">
          Modellrechnung zur allgemeinen Finanzbildung – ausdrücklich keine Anlageberatung, Anlagevermittlung oder Finanzportfolioverwaltung im Sinne des KWG, WpIG oder § 34f/h GewO. Alle Eingaben bleiben lokal auf deinem Gerät (localStorage).
        </div>
      </main>

      {/* Modal: Mentoring-Zugangscode eingeben */}
      {isCodeModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCodeModalOpen(false);
          }}
          className="wb-no-print fixed inset-0 z-[210] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-[#e0937a]/40 bg-[#121212] p-6 sm:p-7 shadow-[0_25px_60px_rgba(0,0,0,0.85),0_0_35px_rgba(224,147,122,0.18)]">
            <button
              type="button"
              onClick={() => setIsCodeModalOpen(false)}
              aria-label="Zugangscode-Dialog schließen"
              className="absolute top-4 right-4 text-[#efe7dd]/60 hover:text-[#e0937a] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/15 text-[#e0937a] mb-4">
              <KeyRound className="h-5 w-5" />
            </div>
            <h3 className="font-serif-elegant text-2xl font-bold text-[#efe7dd]">
              Mentoring-Zugang
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#efe7dd]/75">
              Zugangscode aus deinem Mentoring-Willkommens-Brief – damit schaltest du Checklisten, Audit-Protokoll, Notizen und den PDF-Export frei.
            </p>

            <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-3.5">
              <label className="block">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                  Zugangscode
                </span>
                <input
                  type="password"
                  autoFocus
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    if (codeError) setCodeError('');
                  }}
                  placeholder="Code eingeben …"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0a0a0a] px-3.5 text-sm text-[#efe7dd] outline-none focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25"
                />
              </label>

              {codeError && <p className="text-xs font-medium text-[#e0937a]">{codeError}</p>}

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm bg-[#e0937a] px-5 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
              >
                <Unlock className="h-4 w-4" />
                <span>Freischalten</span>
              </button>
            </form>

            <div className="mt-4 border-t border-white/10 pt-3.5 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsCodeModalOpen(false);
                  onOpenAudit();
                }}
                className="text-xs font-medium text-[#efe7dd]/70 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0"
              >
                Noch kein Zugang?{' '}
                <span className="underline underline-offset-4 text-[#e0937a]">
                  Kostenloses Erstgespräch
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: PDF-Export im Vorschau-Modus */}
      {isPdfLockModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPdfLockModalOpen(false);
          }}
          className="wb-no-print fixed inset-0 z-[210] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-[#e0937a]/40 bg-[#121212] p-6 sm:p-7 text-center shadow-[0_25px_60px_rgba(0,0,0,0.85),0_0_35px_rgba(224,147,122,0.18)]">
            <button
              type="button"
              onClick={() => setIsPdfLockModalOpen(false)}
              aria-label="Hinweis schließen"
              className="absolute top-4 right-4 text-[#efe7dd]/60 hover:text-[#e0937a] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#e0937a]/35 bg-[#e0937a]/15 text-[#e0937a] mb-4">
              <Printer className="h-5 w-5" />
            </div>
            <h3 className="font-serif-elegant text-2xl font-bold text-[#efe7dd]">
              PDF-Export im Mentoring
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#efe7dd]/75">
              Der saubere Handout-Export mit Manifest, Dossier, allen 6 Bereichen, Checklisten und Notizen ist für Teilnehmer des 1:1 Mentorings reserviert.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsPdfLockModalOpen(false);
                  onOpenAudit();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm bg-[#e0937a] px-5 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
              >
                <span>Kostenloses Erstgespräch</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleOpenCodeModal}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-sm border border-[#e0937a]/40 bg-transparent px-4 py-2 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/10 transition cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Zugangscode eingeben</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FinanzDashboard;
