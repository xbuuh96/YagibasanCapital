import { getLocalTodayIso } from './dateUtils';
import type { WealthItem } from './WealthAllocationCard';
import {
  DEFAULT_WEALTH_ITEMS,
  aggregateWealth,
} from './WealthAllocationCard';
import {
  applyRealEstateSyncToWealthItems,
  isAnySyncedWealthItem,
  isDepotSyncedWealthItem,
  isImmoSyncedWealthItem,
} from './realEstateSync';
import type { OwnedRealEstateProperty } from './realEstateSync';
import {
  applyPortfolioSyncToWealthItems,
  createFreshPortfolioState,
} from './portfolio';
import type { PortfolioState } from './portfolio/types';

export type ResetSectionId =
  | 'fundament'
  | 'depot'
  | 'einstieg'
  | 'kosten'
  | 'lebensplan'
  | 'immobilie'
  | 'projektion'
  | 'stresstest'
  | 'stellschrauben'
  | 'entnahme'
  | 'steuern'
  | 'vermaechtnis'
  | 'regeln'
  | 'profile'
  | 'checklist16'
  | 'emergencyFolder';

export interface ResetSectionDescriptor {
  id: ResetSectionId;
  group: 'tabs' | 'extras';
  num?: string;
  label: string;
  summary: string;
  hasData: boolean;
  /** Optionaler Euro-Betrag, der separat mit `yc-privacy-masked` angezeigt wird. */
  maskedValueLabel?: string;
  /** Rein abgeleiteter Bereich ohne eigene Eingaben (Checkbox deaktiviert). */
  isDerivedOnly?: boolean;
  /** Optionale ruhige Hinweiszeile (z. B. Sync-Abhängigkeit). */
  dependencyHint?: string;
}

/**
 * Minimaler typsicherer Zugriff auf die für Reset-Vorschau & Teil-Reset relevanten
 * Felder von `DashboardState` (vermeidet zirkuläre Imports mit `FinanzDashboard.tsx`).
 */
export interface ResettableDashboardStateLike extends Record<string, unknown> {
  updatedAt?: string;
  name?: string;
  age?: number;
  targetAge?: number;
  monthlyNet?: number;
  monthlyFixed?: number;
  emergencyTargetMonths?: number;
  startCapital?: number;
  monthlySavings?: number;
  targetCapital?: number;
  projectionYears?: number;
  planAlloc?: Record<string, number>;
  customAlloc?: Record<string, number>;
  customAllocTouched?: boolean;
  lockedBlocks?: Record<string, boolean>;
  actualHoldings?: Record<string, unknown>;
  wealthItems?: WealthItem[];
  portfolioState?: PortfolioState;
  ownedProperties?: OwnedRealEstateProperty[];
  immoSyncEnabled?: boolean;
  snapshots?: Array<unknown>;
  moduleChecked?: Record<string, boolean>;
  emergencyFolder?: Array<{ done?: boolean }>;
  legacyFolderEntries?: Array<unknown>;
  auditChecklist?: Record<string, boolean>;
  auditHistory?: Array<unknown>;
  decisionLog?: Array<unknown>;
  auditNotes?: string;
  manifestSigned?: boolean;
  vpInputMode?: 'fundament' | 'manual' | 'depot';
  vpEtfOverrides?: Record<string, unknown>;
  vpAccountFsaByYear?: Record<string, number>;
  section23InputMode?: 'manual' | 'depot';
  section23TaxYear?: number;
  kapChecklist?: Record<string, boolean>;
  lifeEvents?: Array<unknown>;
  lifeGoals?: Array<unknown>;
  subscriptionsList?: Array<unknown>;
  entryCompletedTranches?: Record<string, boolean>;
  entryChecked?: Record<string, boolean>;
  lastBackupDate?: string | null;
}

const fmtIntDE = (v: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Number.isFinite(v) ? v : 0)
  );

const fmtEuroDE = (v: number): string => `${fmtIntDE(v)}\u00a0€`;

const countTrue = (rec?: Record<string, boolean> | null): number =>
  rec ? Object.values(rec).filter((v) => v === true).length : 0;

export const ALL_RESET_SECTION_IDS: readonly ResetSectionId[] = [
  'fundament',
  'depot',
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
  'profile',
  'checklist16',
  'emergencyFolder',
];

function cloneValue<T>(val: T): T {
  if (val === undefined || val === null) return val;
  if (typeof val !== 'object') return val;
  try {
    return JSON.parse(JSON.stringify(val)) as T;
  } catch {
    return val;
  }
}

export const RESET_SECTION_KEYS: Record<ResetSectionId, readonly string[]> = {
  fundament: [
    'monthlyFixed',
    'emergencyTargetMonths',
    'parkReservePct',
    'reserveInterestDefault',
    'fundamentFreeTaxChecked',
    'separateEmergencyChecked',
    'snapshots',
  ],
  depot: ['portfolioState'],
  einstieg: [
    'entryDuration',
    'entryOnlyInvestable',
    'entrySourceMode',
    'entryCustomAmount',
    'entryIncludeMonthlySavings',
    'entryCadence',
    'entryCompletedTranches',
    'entryTrancheNotes',
    'entryReserveRate',
    'entryShockScenario',
    'entryStartMonth',
    'entryExecutionRule',
    'entryOrderFee',
    'entryShowRealValue',
    'entryActiveGroups',
    'entryYAxisMode',
    'entryTrackerFilter',
    'entrySkippedTranches',
    'entryActualAmounts',
    'entryChecked',
    'entryNotes',
    'orderCompassChecked',
  ],
  kosten: [
    'kostenChallengeItems',
    'costPresets',
    'costReturnBasis',
    'costCompareMode',
    'costStartMode',
    'costShowReal',
    'costShowTdDetails',
    'costFeeUnit',
    'costSpreadPercent',
    'costOrderFeeEuro',
    'costTrackingDiff',
    'costTdAdjustment',
    'costDepotFeeAnnual',
    'costOrderFeePercent',
    'subscriptionsList',
    'challengeEnabled',
    'challengeSourceLabel',
    'challengeExtraSavings',
    'switchCurrentValue',
    'switchUnrealizedGain',
    'switchOldFee',
    'switchNewFee',
    'switchExpectedReturn',
    'switchFreeAllowance',
    'switchHorizon',
    'oppMode',
    'oppOnceAmount',
  ],
  lebensplan: [
    'lifeEvents',
    'lifeGoals',
    'goalFundingMode',
    'goalSortBy',
    'goalLinkedEventIds',
    'sabbaticalMonthlyNeed',
    'sabbaticalMonths',
    'sabbaticalExtraInsurance',
    'sabbaticalBufferPct',
    'sabLivingMonthly',
    'sabOneTimeTravel',
    'sabInsuranceMode',
    'sabInsuranceMonthly',
    'sabInsuranceAllMonths',
    'sabExistingSavings',
    'sabMonthlyIncomeOffset',
    'sabReturnRate',
    'sabStartInYears',
    'partTimeMonthlyNet',
    'partTimeReductionPct',
    'partTimeExtraSaveLoss',
    'ptTargetPct',
    'ptNetLossPct',
    'ptStartAge',
    'ptDurationYears',
    'ptFundingSplitMode',
    'ptCustomHoursWeek',
    'lifeShowRealValue',
    'lifeSavingsDynamicPct',
    'lifeChartZoom',
  ],
  immobilie: ['rentVsBuy', 'buyToLet', 'ownedProperties', 'immoSyncEnabled'],
  projektion: [
    'projectionYears',
    'baseReturn',
    'projectionUseCustom',
    'adjustInflation',
    'projInflationPct',
    'projCapEmergencyFund',
    'projGrowthModel',
    'projReturnOverride',
    'projSavingsDynamicPct',
    'projShowReal',
    'projSelectedYear',
    'savingsEscalationPct',
  ],
  stresstest: [
    'crashPercent',
    'emergencyRuleText',
    'stressDropPct',
    'stressCurveShape',
    'stressUseReserve',
    'stressReserveDeployPct',
    'stressAssetBetas',
    'stressHorizonMonths',
    'stressActiveReplayId',
    'stressNote',
    'stressJobLossEnabled',
    'stressJobLossMonths',
    'stressJobLossIncomePct',
    'stressJobLossLivingCost',
    'stressCommitments',
  ],
  stellschrauben: [
    'customAlloc',
    'customAllocTouched',
    'lockedBlocks',
    'leverExtraSave',
    'leverExtraYears',
    'leverReturnDeltaPct',
    'leverDynamicPct',
    'leverOneTimeBoost',
    'leverRankMetric',
    'leverRankHorizon',
    'leverCompareSave',
    'leverCompareReturn',
    'leverSnapshot',
    'allocSnapshotA',
    'allocMaxPainPct',
    'allocImplementMode',
    'allocApplyUndoSnapshot',
    'actualHoldings',
  ],
  entnahme: [
    'retirementConfig',
    'retireSpendingToday',
    'retireBaristaIncome',
    'retireSwrPct',
    'retireUseInflation',
    'retireInflationPct',
    'retireIncludeHealthInsurance',
    'retireHealthInsuranceMonthly',
    'retireExitAge',
    'retirePensionAge',
    'retirePensionNetToday',
    'retireOtherIncomeToday',
    'retirePlanMode',
    'retireEndAge',
    'retireCreditPensionInFire',
    'bucketCashYears',
    'bucketReserveYears',
    'bucketRefillRule',
    'wdCapitalSource',
    'wdReturnSource',
    'wdSwrPct',
    'wdDurationYears',
    'wdStrategy',
    'wdUseBuckets',
    'wdUseInflation',
    'wdSpendingSmile',
    'wdCrashYear',
    'wdCrashDropPct',
    'wdChartView',
    'wdShowReal',
  ],
  steuern: [
    'taxConfig',
    'taxFifoMode',
    'taxFifoSplitYears',
    'taxFifoRemainingYears',
    'taxFifoApplyAllowance',
    'taxFifoAllowanceUsed',
    'taxFifoUseFundament',
    'taxFifoIncludeStartCapital',
    'taxFifoKiStPct',
    'taxFifoStrategy',
    'fifoViewMode',
    'fifoLotAssetType',
    'fifoLots',
    'fifoCurrentPrice',
    'fifoSellQty',
    'fifoTransferOldestQty',
    'fifoCryptoTaxRatePct',
    'fifoMixMode',
    'fifoMixEtfPct',
    'fifoMixStockPct',
    'fifoMixCryptoPct',
    'fifoMixCryptoTaxFree',
    'fifoMixOrder',
    'fifoMixIncludeCryptoInSale',
    'vpInputMode',
    'vpUseFundamentEtf',
    'vpEtfValue',
    'vpTaxYearPreset',
    'vpBasiszinsPct',
    'vpAnnualGainPct',
    'vpDistributionsEuro',
    'vpFundType',
    'vpMonthlySavings',
    'vpAllowanceTotal',
    'vpAllowanceUsed',
    'vpEtfOverrides',
    'vpAccountFsaByYear',
    'fsaItems',
    'guenstIncome',
    'cryptoPurchaseDate',
    'cryptoGainEuro',
    'section23InputMode',
    'section23TaxYear',
    'kapChecklist',
  ],
  vermaechtnis: [
    'legacyConfig',
    'legacySyncFundament',
    'legacyDrawdownPct',
    'legacyModelErbSt',
    'legacyJuniorMonthly',
    'legacyJuniorReturnMode',
    'legacyOwnerName',
    'legacyEmergencyDate',
    'legacyFamilyLetterWhy',
    'legacyFamilyLetterWishes',
    'legacyFamilyLetterTrustedHelp',
    'legacyPrintIncludeLetter',
    'erbTransferMode',
    'erbRelation',
    'erbBothParents',
    'erbCustomAllowance',
    'erbTransferAmount',
    'erbCyclesCount',
    'erbRecipients',
    'erbFamilyStatus',
    'erbChildrenCount',
    'erbHasParents',
    'erbParentsCount',
    'erbHasSiblings',
    'erbAssetGainSharePct',
    'erbEstateSource',
    'erbCustomEstateEuro',
  ],
  regeln: [
    'auditChecklist',
    'auditHistory',
    'decisionLog',
    'auditNotes',
    'manifestSigned',
    'manifestSignedDate',
    'ipsMaxStockPct',
    'ipsMaxCryptoPct',
    'ipsRebalanceBandPct',
    'ipsRebalanceCadence',
    'ipsCoolDownHours',
    'ipsBrokerNote',
  ],
  profile: [
    'name',
    'age',
    'targetAge',
    'monthlyNet',
    'monthlySavings',
    'targetCapital',
    'previousMonthlySavings',
  ],
  checklist16: ['moduleChecked'],
  emergencyFolder: ['emergencyFolder', 'legacyFolderEntries'],
};

const IMPLICIT_KEY_DEFAULTS: Record<string, unknown> = {
  ownedProperties: [],
  immoSyncEnabled: false,
  section23InputMode: 'manual',
  vpInputMode: 'fundament',
  vpEtfOverrides: {},
  vpAccountFsaByYear: {},
  vpUseFundamentEtf: true,
  vpFundType: 'equity',
  vpAllowanceTotal: 1000,
  vpAllowanceUsed: 0,
  snapshots: [],
  auditHistory: [],
  decisionLog: [],
  auditChecklist: {},
  moduleChecked: {},
  kapChecklist: {},
  entryCompletedTranches: {},
  entryTrancheNotes: {},
  entrySkippedTranches: {},
  entryActualAmounts: {},
  entryChecked: {},
  entryNotes: {},
  orderCompassChecked: {},
  subscriptionsList: [],
  actualHoldings: {},
  goalLinkedEventIds: {},
  stressCommitments: {},
  legacyFolderEntries: [],
  customAllocTouched: false,
  manifestSigned: false,
  manifestSignedDate: '',
  auditNotes: '',
  emergencyRuleText: '',
  stressNote: '',
  ipsBrokerNote: '',
  legacyOwnerName: '',
  legacyFamilyLetterWhy: '',
  legacyFamilyLetterWishes: '',
  legacyFamilyLetterTrustedHelp: '',
  previousMonthlySavings: null,
  projReturnOverride: null,
  stressHorizonMonths: null,
  stressActiveReplayId: null,
  leverSnapshot: null,
  allocSnapshotA: null,
  allocApplyUndoSnapshot: null,
};

const IMPLICIT_NESTED_DEFAULTS: Record<string, unknown> = {
  startMonth: 0,
};

function isEmptyRecord(v: unknown): boolean {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  return Object.values(v as Record<string, unknown>).every((val) => val === undefined);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function semanticEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Number.isNaN(a) && Number.isNaN(b)) return true;
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    return Math.abs(a - b) < 1e-9;
  }
  if (a === null || a === undefined || b === null || b === undefined) {
    // Fehlender Key / undefined vs. leeres Array / leeres Objekt / leerer String
    const other = a === null || a === undefined ? b : a;
    if (other === null || other === undefined) return true;
    if (Array.isArray(other) && other.length === 0) return true;
    if (isEmptyRecord(other)) return true;
    if (other === '') return true;
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!semanticEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set<string>([...Object.keys(a), ...Object.keys(b)]);
    for (const k of Array.from(keys)) {
      const rawA = a[k];
      const rawB = b[k];
      if (rawA === undefined && rawB === undefined) continue;
      const hasNestedDefault = Object.prototype.hasOwnProperty.call(
        IMPLICIT_NESTED_DEFAULTS,
        k
      );
      const av =
        rawA === undefined && hasNestedDefault
          ? IMPLICIT_NESTED_DEFAULTS[k]
          : rawA;
      const bv =
        rawB === undefined && hasNestedDefault
          ? IMPLICIT_NESTED_DEFAULTS[k]
          : rawB;
      if (!semanticEqual(av, bv)) return false;
    }
    return true;
  }
  return false;
}

function isSemanticDiff(a: unknown, b: unknown): boolean {
  return !semanticEqual(a, b);
}

function resolveDefaultForKey(
  key: string,
  defaults: ResettableDashboardStateLike
): unknown {
  if (defaults[key] !== undefined) return defaults[key];
  if (Object.prototype.hasOwnProperty.call(IMPLICIT_KEY_DEFAULTS, key)) {
    return IMPLICIT_KEY_DEFAULTS[key];
  }
  return undefined;
}

function sectionHasKeysChanged(
  state: ResettableDashboardStateLike,
  defaults: ResettableDashboardStateLike,
  sectionId: ResetSectionId
): boolean {
  const keys = RESET_SECTION_KEYS[sectionId];
  for (const k of keys) {
    if (
      k === 'legacyEmergencyDate' ||
      k === 'cryptoPurchaseDate' ||
      k === 'entryStartMonth' ||
      k === 'section23TaxYear'
    ) {
      continue;
    }
    const sv = state[k];
    if (sv === undefined) continue;
    const dv = resolveDefaultForKey(k, defaults);
    if (isSemanticDiff(sv, dv)) {
      return true;
    }
  }
  return false;
}

export function buildResetSectionDescriptors(
  state: ResettableDashboardStateLike,
  defaults: ResettableDashboardStateLike
): ResetSectionDescriptor[] {
  const wealthItems = Array.isArray(state.wealthItems) ? state.wealthItems : DEFAULT_WEALTH_ITEMS;
  const manualWealth = wealthItems.filter((it) => !isAnySyncedWealthItem(it));
  // Gruppen, die aktuell aktiv aus 02 Depot oder 06 Immobilie synchronisiert werden,
  // ersetzen die entsprechenden Standardzeilen aus DEFAULT_WEALTH_ITEMS — kein falscher „Daten“-Badge!
  const syncedGroups = new Set<string>();
  for (const it of wealthItems) {
    if (isDepotSyncedWealthItem(it) || isImmoSyncedWealthItem(it)) {
      syncedGroups.add(it.group);
    }
  }
  const expectedManualDefaults = DEFAULT_WEALTH_ITEMS.filter(
    (it) => !syncedGroups.has(it.group)
  );
  const manualChanged = isSemanticDiff(manualWealth, expectedManualDefaults);
  const manualAgg = aggregateWealth(manualWealth);
  const snapCount = Array.isArray(state.snapshots) ? state.snapshots.length : 0;
  const hasDepotSyncRows = wealthItems.some((it) => isDepotSyncedWealthItem(it));
  const hasImmoSyncRows = wealthItems.some((it) => isImmoSyncedWealthItem(it));
  const hasOverrideOnSynced = wealthItems.some(
    (it) => isAnySyncedWealthItem(it) && Boolean(it.userExpectedReturnOverride)
  );
  const fundamentHasData =
    manualChanged ||
    snapCount > 0 ||
    hasOverrideOnSynced ||
    sectionHasKeysChanged(state, defaults, 'fundament');

  const port = state.portfolioState;
  const posCount = port?.positions?.length ?? 0;
  const txCount = port?.transactions?.length ?? 0;
  const accCount = port?.accounts?.length ?? 1;
  const portSnapCount = port?.portfolioSnapshots?.length ?? 0;
  const spCount = port?.savingsPlans?.length ?? 0;
  const depotHasData =
    posCount > 0 || txCount > 0 || accCount > 1 || portSnapCount > 0 || spCount > 0;

  const props = Array.isArray(state.ownedProperties) ? state.ownedProperties : [];
  const totalImmoVal = props.reduce((s, p) => s + Math.max(0, Math.round(p.marketValueEuro || 0)), 0);
  const totalImmoDebt = props.reduce((s, p) => s + Math.max(0, Math.round(p.remainingDebtEuro || 0)), 0);
  const immoHasData =
    props.length > 0 ||
    Boolean(state.immoSyncEnabled) ||
    sectionHasKeysChanged(state, defaults, 'immobilie');

  const vpOverrideCount =
    state.vpEtfOverrides && typeof state.vpEtfOverrides === 'object'
      ? Object.values(state.vpEtfOverrides).filter((v) => v !== undefined).length
      : 0;
  const vpFsaCount =
    state.vpAccountFsaByYear && typeof state.vpAccountFsaByYear === 'object'
      ? Object.values(state.vpAccountFsaByYear).filter((v) => v !== undefined).length
      : 0;
  const kapDone = countTrue(state.kapChecklist);
  const vpModeChanged =
    state.vpInputMode === 'depot' || state.vpInputMode === 'manual';
  const s23ModeChanged = state.section23InputMode === 'depot';
  const steuernHasData =
    vpOverrideCount > 0 ||
    vpFsaCount > 0 ||
    kapDone > 0 ||
    vpModeChanged ||
    s23ModeChanged ||
    sectionHasKeysChanged(state, defaults, 'steuern');

  const lifeEventsCount = Array.isArray(state.lifeEvents) ? state.lifeEvents.length : 0;
  const lifeGoalsCount = Array.isArray(state.lifeGoals) ? state.lifeGoals.length : 0;
  const subsCount = Array.isArray(state.subscriptionsList) ? state.subscriptionsList.length : 0;
  const entryDone = countTrue(state.entryCompletedTranches) + countTrue(state.entryChecked);
  const modDone = countTrue(state.moduleChecked);
  const folderDone = Array.isArray(state.emergencyFolder)
    ? state.emergencyFolder.filter((f) => f && f.done).length
    : 0;
  const auditDone = countTrue(state.auditChecklist);
  const auditHistCount = Array.isArray(state.auditHistory) ? state.auditHistory.length : 0;
  const decCount = Array.isArray(state.decisionLog) ? state.decisionLog.length : 0;

  const profileHasData = sectionHasKeysChanged(state, defaults, 'profile');
  const fundamentDepParts: string[] = [];
  if (hasDepotSyncRows) fundamentDepParts.push('02 Depot');
  if (hasImmoSyncRows) fundamentDepParts.push('06 Immobilie');

  return [
    {
      id: 'fundament',
      group: 'tabs',
      num: '01',
      label: 'Fundament',
      summary: `${manualWealth.length} manuelle Zeilen${snapCount > 0 ? `, ${snapCount} Snapshots` : ''}`,
      maskedValueLabel: fmtEuroDE(manualAgg.totalDebts > 0 ? manualAgg.netWorth : manualAgg.grossAssets),
      hasData: fundamentHasData,
      ...(fundamentDepParts.length > 0
        ? {
            dependencyHint: `Aktive Syncs aus ${fundamentDepParts.join(' & ')} bleiben erhalten (nur manuelle Werte werden zurückgesetzt).`,
          }
        : {}),
    },
    {
      id: 'depot',
      group: 'tabs',
      num: '02',
      label: 'Depot',
      summary:
        depotHasData
          ? `${posCount} Pos., ${txCount} Buchungen, ${accCount} ${accCount === 1 ? 'Depot' : 'Depots'}${portSnapCount > 0 ? `, ${portSnapCount} Snapshots` : ''}`
          : 'Leer (nur Hauptdepot)',
      hasData: depotHasData,
      ...(hasDepotSyncRows
        ? { dependencyHint: 'Entfernt nur die aus 02 gesyncten Zeilen in 01 Fundament & ETF-Overrides in 11.' }
        : {}),
    },
    {
      id: 'einstieg',
      group: 'tabs',
      num: '03',
      label: 'Einstieg',
      summary:
        entryDone > 0
          ? `${entryDone} erledigte Tranchen/Häkchen`
          : sectionHasKeysChanged(state, defaults, 'einstieg')
            ? 'Eigene Einstiegs-Einstellungen'
            : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'einstieg'),
    },
    {
      id: 'kosten',
      group: 'tabs',
      num: '04',
      label: 'Kosten-Röntgen',
      summary:
        subsCount > 0
          ? `${subsCount} Abos & Kosten-Parameter`
          : sectionHasKeysChanged(state, defaults, 'kosten')
            ? 'Angepasste Gebühren/Wechsel-Daten'
            : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'kosten'),
    },
    {
      id: 'lebensplan',
      group: 'tabs',
      num: '05',
      label: 'Lebensplan',
      summary: `${lifeEventsCount} Ereignisse, ${lifeGoalsCount} Sparziele`,
      hasData: sectionHasKeysChanged(state, defaults, 'lebensplan'),
    },
    {
      id: 'immobilie',
      group: 'tabs',
      num: '06',
      label: 'Immobilie',
      summary:
        props.length > 0
          ? `${props.length} ${props.length === 1 ? 'Immobilie' : 'Immobilien'}${state.immoSyncEnabled ? ' (Sync aktiv)' : ''}`
          : sectionHasKeysChanged(state, defaults, 'immobilie')
            ? 'Angepasste Rechner-Parameter'
            : 'Standardwerte',
      ...(props.length > 0
        ? { maskedValueLabel: `${fmtEuroDE(totalImmoVal)} / ${fmtEuroDE(totalImmoDebt)}` }
        : {}),
      hasData: immoHasData,
      ...(hasImmoSyncRows
        ? { dependencyHint: 'Entfernt nur die aus 06 gesyncten Immobilien-/Restschuld-Zeilen in 01 Fundament.' }
        : {}),
    },
    {
      id: 'projektion',
      group: 'tabs',
      num: '07',
      label: 'Projektion',
      summary: sectionHasKeysChanged(state, defaults, 'projektion')
        ? 'Eigene Rendite-/Inflations-Optionen'
        : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'projektion'),
    },
    {
      id: 'stresstest',
      group: 'tabs',
      num: '08',
      label: 'Stresstest',
      summary: sectionHasKeysChanged(state, defaults, 'stresstest')
        ? 'Eigene Crash-/Jobverlust-Annahmen'
        : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'stresstest'),
    },
    {
      id: 'stellschrauben',
      group: 'tabs',
      num: '09',
      label: 'Stellschrauben',
      summary: state.customAllocTouched
        ? 'Eigene Wunsch-Allokation & Hebel'
        : sectionHasKeysChanged(state, defaults, 'stellschrauben')
          ? 'Eigene Hebel-/Sperr-Werte'
          : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'stellschrauben'),
    },
    {
      id: 'entnahme',
      group: 'tabs',
      num: '10',
      label: 'Entnahme & Rente',
      summary: sectionHasKeysChanged(state, defaults, 'entnahme')
        ? 'Eigene Renten-/SWR-/Töpfe-Werte'
        : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'entnahme'),
    },
    {
      id: 'steuern',
      group: 'tabs',
      num: '11',
      label: 'Steuern & FIFO',
      summary:
        vpOverrideCount + vpFsaCount > 0 || kapDone > 0
          ? `${vpOverrideCount + vpFsaCount} Overrides/FSA${kapDone > 0 ? `, ${kapDone} KAP-Häkchen` : ''}`
          : steuernHasData
            ? vpModeChanged || s23ModeChanged
              ? `Modi angepasst (VP: ${state.vpInputMode ?? 'fundament'}, §23: ${state.section23InputMode ?? 'manual'})`
              : 'Angepasste Steuer-Parameter'
            : 'Standardwerte',
      hasData: steuernHasData,
    },
    {
      id: 'vermaechtnis',
      group: 'tabs',
      num: '12',
      label: 'Vermächtnis',
      summary: sectionHasKeysChanged(state, defaults, 'vermaechtnis')
        ? 'Eigene Nachlass-/Schenkungs-Daten'
        : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'vermaechtnis'),
    },
    {
      id: 'regeln',
      group: 'tabs',
      num: '13',
      label: 'Regeln & Audit',
      summary:
        auditDone > 0 || auditHistCount > 0 || decCount > 0 || Boolean(state.manifestSigned)
          ? `${auditDone} Audit-Häkchen, ${decCount} Einträge${state.manifestSigned ? ', Manifest ✓' : ''}`
          : sectionHasKeysChanged(state, defaults, 'regeln')
            ? 'Eigene IPS-Regeln / Notizen'
            : 'Standardwerte',
      hasData: sectionHasKeysChanged(state, defaults, 'regeln'),
    },
    {
      id: 'profile',
      group: 'extras',
      label: 'Persönliches Profil',
      summary: `${state.name || 'Max Mustermann'}, Alter ${state.age ?? 26} → ${state.targetAge ?? 52}`,
      maskedValueLabel: `${fmtEuroDE(Number(state.monthlyNet ?? 3000))} Netto`,
      hasData: profileHasData,
    },
    {
      id: 'checklist16',
      group: 'extras',
      label: '16-Modul-Checkliste',
      summary: `${modDone} / 16 erledigt`,
      hasData: modDone > 0,
    },
    {
      id: 'emergencyFolder',
      group: 'extras',
      label: 'Notfall-Ordner',
      summary: `${folderDone} Einträge abgehakt`,
      hasData:
        folderDone > 0 ||
        sectionHasKeysChanged(state, defaults, 'emergencyFolder'),
    },
  ];
}

/**
 * Wendet ein selektives Reset sauber, deterministisch und ohne Geister-Sync-Zeilen an.
 * Das `Sperren`-Passwort (`UNLOCK_STORAGE_KEY`) wird hier niemals berührt.
 */
export function applySelectiveReset<T extends ResettableDashboardStateLike>(
  current: T,
  defaults: T,
  selectedIds: readonly ResetSectionId[],
  opts?: { keepLastBackupDate?: string | null; todayIso?: string }
): { nextState: T; isFullReset: boolean } {
  const todayIso = opts?.todayIso ?? getLocalTodayIso();
  const sel = new Set<ResetSectionId>(selectedIds);

  if (sel.size === 0) {
    return { nextState: current, isFullReset: false };
  }

  const isFullReset = ALL_RESET_SECTION_IDS.every((id) => sel.has(id));

  if (isFullReset) {
    const fresh = cloneValue(defaults) as T;
    fresh.portfolioState = createFreshPortfolioState();
    fresh.wealthItems = DEFAULT_WEALTH_ITEMS.map((it) => ({ ...it }));
    fresh.ownedProperties = [];
    fresh.immoSyncEnabled = false;
    fresh.section23InputMode = 'manual';
    fresh.section23TaxYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
    fresh.vpInputMode = 'fundament';
    fresh.vpEtfOverrides = undefined;
    fresh.vpAccountFsaByYear = undefined;
    fresh.snapshots = [];
    fresh.moduleChecked = {};
    fresh.auditChecklist = {};
    fresh.auditHistory = [];
    fresh.decisionLog = [];
    fresh.kapChecklist = {};
    fresh.legacyFolderEntries = undefined;
    fresh.updatedAt = todayIso;
    if (opts?.keepLastBackupDate !== undefined) {
      fresh.lastBackupDate = opts.keepLastBackupDate;
    }
    return { nextState: fresh, isFullReset: true };
  }

  const next = { ...current } as T;

  for (const id of Array.from(sel)) {
    for (const key of RESET_SECTION_KEYS[id]) {
      if (key === 'portfolioState') {
        next.portfolioState = createFreshPortfolioState();
      } else {
        (next as Record<string, unknown>)[key] = cloneValue(
          (defaults as Record<string, unknown>)[key]
        );
      }
    }
  }

  // Sonderfall: 02 Depot allein -> nur depotbezogene Tab-11-Overrides & Modi bereinigen
  if (sel.has('depot') && !sel.has('steuern')) {
    next.vpEtfOverrides = undefined;
    next.vpAccountFsaByYear = undefined;
    if (next.vpInputMode === 'depot') {
      next.vpInputMode = 'fundament';
    }
    if (next.section23InputMode === 'depot') {
      next.section23InputMode = 'manual';
    }
  }

  // Sonderfall: 06 Immobilie allein -> Bestandsimmobilien & Sync-Flag leeren
  if (sel.has('immobilie')) {
    next.ownedProperties = [];
    next.immoSyncEnabled = false;
  }

  // Sonderfall: 11 Steuern & FIFO -> optionale Maps sauber leeren
  if (sel.has('steuern')) {
    next.vpEtfOverrides = undefined;
    next.vpAccountFsaByYear = undefined;
    next.section23InputMode = 'manual';
    next.section23TaxYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  }

  // Sonderfall: 07 Projektion -> Horizont an (ggf. zurückgesetztes) Alter koppeln
  if (sel.has('projektion')) {
    const a = Number(next.age ?? 26);
    const t = Number(next.targetAge ?? 52);
    next.projectionYears = Math.max(1, Math.min(60, Math.round(t - a)));
  }

  // Sonderfall: Notfall-Ordner -> Alt-Feld ebenfalls leeren
  if (sel.has('emergencyFolder')) {
    next.legacyFolderEntries = undefined;
  }

  // WealthItems sauber ohne Geister-Sync-Zeilen neu zusammensetzen!
  const currentWealth = Array.isArray(current.wealthItems)
    ? current.wealthItems
    : DEFAULT_WEALTH_ITEMS;

  let baseWealth: WealthItem[];
  if (sel.has('fundament')) {
    // Nur manuelle Zeilen auf Default + manuelle Rendite-Overrides auf aktiven Sync-Zeilen lösen
    const preservedSync = currentWealth
      .filter((it) => {
        if (sel.has('depot') && isDepotSyncedWealthItem(it)) return false;
        if (sel.has('immobilie') && isImmoSyncedWealthItem(it)) return false;
        return isAnySyncedWealthItem(it);
      })
      .map((it) => ({
        ...it,
        userExpectedReturnOverride: false,
      }));
    baseWealth = [
      ...DEFAULT_WEALTH_ITEMS.map((it) => ({ ...it })),
      ...preservedSync,
    ];
  } else {
    baseWealth = currentWealth
      .filter((it) => {
        if (sel.has('depot') && isDepotSyncedWealthItem(it)) return false;
        if (sel.has('immobilie') && isImmoSyncedWealthItem(it)) return false;
        return true;
      })
      .map((it) => ({ ...it }));
  }

  const afterDepot = applyPortfolioSyncToWealthItems(
    baseWealth,
    next.portfolioState
  );
  const afterImmo = applyRealEstateSyncToWealthItems(
    afterDepot,
    next.ownedProperties ?? [],
    Boolean(next.immoSyncEnabled)
  ).items;

  next.wealthItems = afterImmo;
  const agg = aggregateWealth(afterImmo);
  next.startCapital = Math.max(0, agg.grossAssets);
  next.planAlloc = agg.planAlloc;

  if (sel.has('stellschrauben')) {
    next.customAlloc = { ...agg.planAlloc };
    next.customAllocTouched = false;
  } else if (!next.customAllocTouched) {
    next.customAlloc = { ...agg.planAlloc };
  }

  if (opts?.keepLastBackupDate !== undefined) {
    next.lastBackupDate = opts.keepLastBackupDate;
  }
  next.updatedAt = todayIso;

  return { nextState: next, isFullReset: false };
}
