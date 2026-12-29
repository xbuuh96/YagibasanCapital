// Transparente Deutschland-Referenzdaten (Stand: 12/2026)

export type GermanStateCode =
  | 'BW'
  | 'BY'
  | 'BE'
  | 'BB'
  | 'HB'
  | 'HH'
  | 'HE'
  | 'MV'
  | 'NI'
  | 'NW'
  | 'RP'
  | 'SL'
  | 'SN'
  | 'ST'
  | 'SH'
  | 'TH';

export interface GermanStateRealEstate {
  code: GermanStateCode;
  name: string;
  grEStPct: number;
  brokerBuyerPct: number; // Käuferanteil §§ 656c/656d BGB
  note?: string;
}

export const GERMAN_STATES_2026: readonly GermanStateRealEstate[] = [
  { code: 'BW', name: 'Baden-Württemberg', grEStPct: 5.0, brokerBuyerPct: 3.57 },
  { code: 'BY', name: 'Bayern', grEStPct: 3.5, brokerBuyerPct: 3.57 },
  { code: 'BE', name: 'Berlin', grEStPct: 6.0, brokerBuyerPct: 3.57 },
  { code: 'BB', name: 'Brandenburg', grEStPct: 6.5, brokerBuyerPct: 3.57 },
  {
    code: 'HB',
    name: 'Bremen',
    grEStPct: 5.5,
    brokerBuyerPct: 3.57,
    note: 'erhöht seit 01.07.2025',
  },
  { code: 'HH', name: 'Hamburg', grEStPct: 5.5, brokerBuyerPct: 3.125 },
  { code: 'HE', name: 'Hessen', grEStPct: 6.0, brokerBuyerPct: 3.57 },
  { code: 'MV', name: 'Mecklenburg-Vorpommern', grEStPct: 6.0, brokerBuyerPct: 3.57 },
  { code: 'NI', name: 'Niedersachsen', grEStPct: 5.0, brokerBuyerPct: 3.57 },
  { code: 'NW', name: 'Nordrhein-Westfalen', grEStPct: 6.5, brokerBuyerPct: 3.57 },
  { code: 'RP', name: 'Rheinland-Pfalz', grEStPct: 5.0, brokerBuyerPct: 3.57 },
  { code: 'SL', name: 'Saarland', grEStPct: 6.5, brokerBuyerPct: 3.57 },
  { code: 'SN', name: 'Sachsen', grEStPct: 5.5, brokerBuyerPct: 3.57 },
  { code: 'ST', name: 'Sachsen-Anhalt', grEStPct: 5.0, brokerBuyerPct: 3.57 },
  { code: 'SH', name: 'Schleswig-Holstein', grEStPct: 6.5, brokerBuyerPct: 3.57 },
  { code: 'TH', name: 'Thüringen', grEStPct: 5.0, brokerBuyerPct: 3.57 },
];

export const getGermanState = (code?: string): GermanStateRealEstate =>
  GERMAN_STATES_2026.find((s) => s.code === code) ??
  GERMAN_STATES_2026.find((s) => s.code === 'NW')!;

// Unverbindliche Bauzins-Referenz (Stand: 26.12.2026)
// Dr. Klein Topzins 10 J.: 3,98 % Sollzins / 4,05 % eff. · Interhyp 10 J.: 4,08 %
export const MORTGAGE_RATE_PRESETS_2026 = [
  { years: 5, label: '5 J. (4,1 %)', ratePct: 4.1 },
  { years: 10, label: '10 J. (4,0 %)', ratePct: 4.0 },
  { years: 15, label: '15 J. (4,3 %)', ratePct: 4.3 },
] as const;

// II. BV 2026 Richtwerte (Instandhaltung je m² Wohnfläche / Jahr, Stand 01.01.2026)
export type MaintenanceTierId = 'neubau' | 'bestand' | 'aelter' | 'pct1';

export const MAINTENANCE_II_BV_2026 = {
  lowPerSqmYear: 11.5,
  midPerSqmYear: 14.58,
  highPerSqmYear: 18.62,
  elevatorSurchargePerSqmYear: 1.63,
} as const;

export const MAINTENANCE_TIERS_2026: readonly {
  id: MaintenanceTierId;
  label: string;
  perSqmYear?: number;
}[] = [
  { id: 'neubau', label: 'Neubau < 22 J. · 11,50 €', perSqmYear: 11.5 },
  { id: 'bestand', label: 'Bestand 22–31 J. · 14,58 €', perSqmYear: 14.58 },
  { id: 'aelter', label: 'Älter ≥ 32 J. · 18,62 €', perSqmYear: 18.62 },
  { id: 'pct1', label: 'Faustregel 1 % Kaufpreis / J.' },
];

// Unverbindliche KfW-Förderprogramme (Orientierungswerte, Stand: 12/2026)
export type KfwProgramId = '124' | '297' | '300' | '308';

export interface KfwProgramMeta {
  id: KfwProgramId;
  shortLabel: string;
  title: string;
  maxEuro: number;
  defaultRatePct: number;
  hint: string;
}

export const KFW_PROGRAMS_2026: readonly KfwProgramMeta[] = [
  {
    id: '124',
    shortLabel: 'KfW 124',
    title: 'Wohneigentumsprogramm',
    maxEuro: 100000,
    defaultRatePct: 3.2,
    hint: 'Kauf oder Bau selbstgenutzter Immobilien (max. 100.000 €).',
  },
  {
    id: '297',
    shortLabel: 'KfW 297/298',
    title: 'Klimafreundlicher Neubau',
    maxEuro: 150000,
    defaultRatePct: 1.8,
    hint: 'Neubau mit Effizienzhaus-40-Standard (max. 150.000 €).',
  },
  {
    id: '300',
    shortLabel: 'KfW 300',
    title: 'Neubau Familien',
    maxEuro: 270000,
    defaultRatePct: 1.2,
    hint: 'Für Familien mit Kindern im klimafreundlichen Neubau (max. 270.000 €).',
  },
  {
    id: '308',
    shortLabel: 'KfW 308',
    title: '„Jung kauft Alt“',
    maxEuro: 180000,
    defaultRatePct: 1.5,
    hint: 'Bestandskauf für Familien (140.000–180.000 €, Einkommensgrenze 90.000 € zvE + 10.000 €/Kind, Sanierung binnen 54 Mt.).',
  },
];
