// Historische Krisen-Replays (Stand: 12/2026) für Tab 07 · Stresstest
// Referenzwerte: S&P 500 Kurs-Basis / MSCI World EUR · keine Zukunftsprognose.

export type StressCurveShape = 'v' | 'u' | 'l';

export interface HistoricalCrashReplay {
  id: string;
  period: string;
  title: string;
  shortTitle: string;
  marketDropPct: number;
  curveShape: StressCurveShape;
  troughMonth: number;
  flatMonths: number;
  horizonMonths: number;
  downDurationLabel: string;
  recoveryLabel: string;
  referenceNote: string;
  /** False für Krisen vor der Bitcoin-Entstehung (kein fiktiver Krypto-Crash!) */
  hasCrypto: boolean;
  /** Optionaler historischer Krypto-Rückgang in % (falls bekannt & sinnvoll) */
  cryptoDropOverridePct?: number;
  cryptoNote: string;
  badgeLabel: string;
}

export const HISTORICAL_CRASHES_META_NOTE =
  'Historische Referenzwerte (Stand: 26.12.2026) — 100 % lokal ohne externe Internet-Abfrage, damit deine Daten auf deinem Gerät bleiben.';

export const HISTORICAL_CRASH_REPLAYS: readonly HistoricalCrashReplay[] = [
  {
    id: 'dotcom-2000',
    period: '2000–2002',
    title: 'Dotcom-Blase',
    shortTitle: 'Dotcom-Blase 2000–2002',
    marketDropPct: 49.1,
    curveShape: 'l',
    troughMonth: 31,
    flatMonths: 18,
    horizonMonths: 108,
    downDurationLabel: '31 Mt. abwärts',
    recoveryLabel: 'Erholung ca. 7,2 J.',
    referenceNote:
      'S&P 500 −49,1 % (31 Mt. abwärts, Erholung ca. 7,2 J.). MSCI World EUR 2000–2014 inkl. Finanzkrise: Tief −55,7\u00a0%, 13 J. 6 Mt. bis neues Hoch.',
    hasCrypto: false,
    cryptoDropOverridePct: 0,
    cryptoNote:
      'Krypto = 0,00× (neutral · Bitcoin existierte noch nicht) — reiner Aktien-Vergleich.',
    badgeLabel: 'L-Verlauf',
  },
  {
    id: 'gfc-2008',
    period: '2007–2009',
    title: 'Globale Finanzkrise',
    shortTitle: 'Finanzkrise 2007–2009',
    marketDropPct: 56.8,
    curveShape: 'u',
    troughMonth: 17,
    flatMonths: 6,
    horizonMonths: 84,
    downDurationLabel: '17 Mt. abwärts',
    recoveryLabel: 'Erholung ca. 5,5 J.',
    referenceNote:
      'S&P 500 −56,8 % (17 Mt. abwärts, Erholung ca. 5,5 J.). MSCI World bis ca. −57,5 %.',
    hasCrypto: false,
    cryptoDropOverridePct: 0,
    cryptoNote:
      'Krypto = 0,00× (neutral · Bitcoin existierte noch nicht) — reiner Aktien-Vergleich.',
    badgeLabel: 'U-Verlauf',
  },
  {
    id: 'corona-2020',
    period: '2020',
    title: 'Corona-Crash',
    shortTitle: 'Corona-Crash 2020',
    marketDropPct: 33.9,
    curveShape: 'v',
    troughMonth: 2,
    flatMonths: 0,
    horizonMonths: 36,
    downDurationLabel: 'ca. 1 Mt. abwärts',
    recoveryLabel: 'Erholung ca. 6 Mt.',
    referenceNote:
      'S&P 500 −33,9 % (ca. 1 Mt. abwärts, Erholung ca. 6 Mt.) im scharfen V-Verlauf.',
    hasCrypto: true,
    cryptoDropOverridePct: 50,
    cryptoNote: 'Bitcoin verlor im März-Schock 2020 kurzfristig ca. −50 %.',
    badgeLabel: 'V-Verlauf',
  },
  {
    id: 'rates-2022',
    period: '2022',
    title: 'Zinswende & Inflation',
    shortTitle: 'Zinswende 2022',
    marketDropPct: 25.4,
    curveShape: 'u',
    troughMonth: 9,
    flatMonths: 3,
    horizonMonths: 48,
    downDurationLabel: '9 Mt. abwärts',
    recoveryLabel: 'Erholung ca. 2,0 J.',
    referenceNote:
      'S&P 500 −25,4 % (9 Mt. abwärts, Erholung ca. 2,0 J.). MSCI World EUR Gesamtjahr 2022: −12,78 % — Anleihen fielen damals gleichzeitig!',
    hasCrypto: true,
    cryptoDropOverridePct: 77.5,
    cryptoNote: 'Bitcoin 2021–22: −77 bis −78 % (Erholung ca. 2,3 J.).',
    badgeLabel: 'U-Verlauf',
  },
  {
    id: 'tariffs-2025',
    period: '2025',
    title: 'Zoll- & Handelskrieg',
    shortTitle: 'Zollkrieg 2025',
    marketDropPct: 18.9,
    curveShape: 'v',
    troughMonth: 2,
    flatMonths: 0,
    horizonMonths: 36,
    downDurationLabel: '48 Tage abwärts',
    recoveryLabel: '128 Tage Erholung',
    referenceNote:
      'S&P 500 −18,9 % (48 Tage abwärts, 128 Tage Erholung) – scharfe Korrektur als Alltags-Realität.',
    hasCrypto: true,
    cryptoNote: 'Typische Korrektur mit erhöhter Krypto-Schwankung.',
    badgeLabel: 'V-Verlauf',
  },
  {
    id: 'market-2026',
    period: '2026',
    title: 'Markt-Check (Stand 24.12.2026)',
    shortTitle: 'Markt-Check 2026',
    marketDropPct: 11.8,
    curveShape: 'v',
    troughMonth: 3,
    flatMonths: 0,
    horizonMonths: 36,
    downDurationLabel: 'März −9,1 % / ab Okt. −11,8 %',
    recoveryLabel: '−5,0 % unter ATH (24.12.26)',
    referenceNote:
      'S&P 500: März −9,1 % (Öl/Geopolitik/KI, Fear & Greed Tief 14), ab Okt. −11,8 % (−5,0 % unter ATH am 24.12.2026).',
    hasCrypto: true,
    cryptoDropOverridePct: 52,
    cryptoNote:
      'Bitcoin-Zyklus 2025/26: über −50 % unter dem Rekordhoch vom Okt. 2025.',
    badgeLabel: 'Stand 12/26',
  },
];

export interface ReplayBucketInput {
  id: 'notgroschen' | 'reserve' | 'etfs' | 'einzelaktien' | 'krypto';
  startVal: number;
  beta: number;
  maxCapPct: number;
}

/**
 * Berechnet den effektiven Depot-Rückgang für ein konkretes historisches Replay
 * (respektiert `hasCrypto: false` für 2000/2008 sowie optionale Krypto-Overrides).
 */
export function computeReplayBucketDropPct(
  replay: HistoricalCrashReplay,
  bucket: ReplayBucketInput
): number {
  if (bucket.id === 'notgroschen') return 0;
  if (bucket.id === 'krypto') {
    if (!replay.hasCrypto) return 0;
    if (typeof replay.cryptoDropOverridePct === 'number') {
      return Math.min(bucket.maxCapPct, Math.max(0, replay.cryptoDropOverridePct));
    }
  }
  return Math.min(
    bucket.maxCapPct,
    Math.max(0, replay.marketDropPct * bucket.beta)
  );
}

export function computeReplayEffectiveDrop(
  replay: HistoricalCrashReplay,
  buckets: readonly ReplayBucketInput[],
  startCapital: number
): { dropEuro: number; dropPct: number } {
  const dropEuro = buckets.reduce((sum, b) => {
    const pct = computeReplayBucketDropPct(replay, b);
    return sum + Math.round(Math.abs(b.startVal * (pct / 100)));
  }, 0);
  const dropPct =
    startCapital > 0
      ? Math.min(95, Math.max(0, (dropEuro / startCapital) * 100))
      : 0;
  return { dropEuro, dropPct };
}
