import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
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
  HelpCircle,
  Smartphone,
  Database,
  Eye,
  EyeOff,
  Search,
  Loader2,
} from 'lucide-react';
import { ExportReadyModal } from './components/ExportReadyModal';
import { openInstallAppGuide } from './components/InstallAppPrompt';
import { usePrivacy } from './components/PrivacyProvider';
import { useToast } from './components/ToastProvider';
import { DataBackupModal } from './components/DataBackupModal';
import { SelectiveResetModal } from './components/SelectiveResetModal';
import {
  applySelectiveReset,
  buildResetSectionDescriptors,
} from './dashboard/resetEngine';
import type {
  ResetSectionId,
  ResettableDashboardStateLike,
} from './dashboard/resetEngine';
import { CommandPalette } from './components/CommandPalette';
import { DashboardDesktopHeader } from './components/DashboardDesktopHeader';
import {
  downloadBackupJson,
  parseAndPreviewBackup,
  readAndClearBackupUndoState,
  saveBackupUndoState,
} from './dashboard/backupEngine';
import type { BackupPreviewInfo } from './dashboard/backupEngine';
import type { CatalogAsset } from './dashboard/portfolio/types';
import {
  ENABLED_GROUPS,
  ENABLED_MODULES,
  PREVIEW_FEATURES,
  getDefaultPreviewZoneForTab,
  isModuleOpenInPreview,
} from './dashboard/dashboardConfig';
import type { DashboardTabId } from './dashboard/dashboardConfig';
import { KostenRoentgenTab } from './dashboard/KostenRoentgenTab';
import type {
  KostenChallengeItem,
  CostReturnBasis,
  CostCompareMode,
  CostStartMode,
  CostFeeUnit,
  SubscriptionItem,
} from './dashboard/KostenRoentgenTab';
import { LebensplanTab } from './dashboard/LebensplanTab';
import type { LifeEvent, RentVsBuyConfig } from './dashboard/LebensplanTab';
import { ImmobilieTab } from './dashboard/ImmobilieTab';
import { DEFAULT_BUY_TO_LET } from './dashboard/BuyToLetCard';
import type { BuyToLetConfig } from './dashboard/BuyToLetCard';
import {
  applyRealEstateSyncToWealthItems,
  isAnySyncedWealthItem,
  isImmoSyncedWealthItem,
  removeConflictingManualImmoItems,
  sanitizeOwnedProperties,
} from './dashboard/realEstateSync';
import type { OwnedRealEstateProperty } from './dashboard/realEstateSync';
import { GERMAN_STATES_2026, getGermanState } from './dashboard/germanRealEstateData';
import type { GermanStateCode } from './dashboard/germanRealEstateData';
import { DEFAULT_LIFE_GOALS } from './dashboard/LifeGoalsCard';
import type { LifeGoal, GoalFundingMode, GoalSortBy } from './dashboard/LifeGoalsCard';
import type { SabInsuranceMode, PtFundingSplitMode } from './dashboard/SabbaticalCard';
import { EntnahmeRenteTab } from './dashboard/EntnahmeRenteTab';
import type {
  RetirementConfig,
  RetirePlanMode,
  RetireStateFields,
} from './dashboard/EntnahmeRenteTab';
import type { BucketRefillRule } from './dashboard/BucketStrategyCard';
import type {
  WdCapitalSource,
  WdReturnSource,
  WdDurationYears,
  WdStrategy,
  WdChartView,
} from './dashboard/WithdrawalLabCard';
import {
  SteuernFifoTab,
  DEFAULT_STOCK_LOTS,
  sanitizeFifoLots,
} from './dashboard/SteuernFifoTab';
import type {
  TaxConfig,
  TaxFifoMode,
  TaxFifoSplitYears,
  TaxFifoStrategy,
  TaxKiStPct,
  TaxFifoExtraState,
  FifoViewMode,
  FifoLotAssetType,
  FifoLotItem,
  FifoMixMode,
  FifoMixOrder,
} from './dashboard/SteuernFifoTab';
import type {
  VorabpauschaleState,
  VpInputMode,
  VpTaxYearPreset,
  VpFundType,
  VpAllowanceTotal,
  VpEtfOverridesMap,
  VpAccountFsaMap,
} from './dashboard/VorabpauschaleCard';
import {
  computeDepotVorabpauschale,
  sanitizeVpEtfOverrides,
  sanitizeVpAccountFsaMap,
} from './dashboard/vorabpauschaleDepotEngine';
import {
  DEFAULT_FSA_ITEMS,
  getDefaultCryptoPurchaseDate,
} from './dashboard/TaxRulesAndPotsCard';
import type {
  FsaAllocationItem,
  TaxRulesExtraState,
} from './dashboard/TaxRulesAndPotsCard';
import {
  VermaechtnisTab,
  DEFAULT_EMERGENCY_FOLDER,
  DEFAULT_ERB_RECIPIENTS,
  migrateEmergencyFolder,
  sanitizeErbRecipients,
} from './dashboard/VermaechtnisTab';
import type {
  EmergencyFolderEntry,
  ErbChildrenCount,
  ErbCyclesCount,
  ErbEstateSource,
  ErbFamilyStatus,
  ErbParentsCount,
  ErbRecipientItem,
  ErbRelationId,
  ErbTransferMode,
  LegacyConfig,
  LegacyExtraState,
  LegacyJuniorReturnMode,
} from './dashboard/VermaechtnisTab';
import { InfoTooltip } from './dashboard/InfoTooltip';
import { ZoneHeader } from './dashboard/ZoneHeading';
import {
  WealthAllocationCard,
  DEFAULT_WEALTH_ITEMS,
  aggregateWealth,
  buildWealthItemsFromLegacy,
  migrateWealthItem,
} from './dashboard/WealthAllocationCard';
import type { WealthGroup, WealthItem } from './dashboard/WealthAllocationCard';
import { FundamentGuideBanner, TAB_GUIDES } from './dashboard/FundamentGuideBanner';
import { FundamentCheckCard } from './dashboard/FundamentCheckCard';
import { ProjektionTab } from './dashboard/ProjektionTab';
import type { ProjGrowthModel } from './dashboard/ProjektionTab';
import {
  StresstestTab,
  DEFAULT_STRESS_ASSET_BETAS,
} from './dashboard/StresstestTab';
import type {
  StressCurveShape,
  StressAssetBetas,
} from './dashboard/StresstestTab';
import { LeversLabCard } from './dashboard/LeversLabCard';
import type {
  LeverCompareReturn,
  LeverCompareSave,
  LeverRankHorizon,
  LeverRankMetric,
  LeverSnapshot,
} from './dashboard/LeversLabCard';
import { StellschraubenTab } from './dashboard/StellschraubenTab';
import type { AllocImplementMode } from './dashboard/AllocationLabParts';
import {
  RegelnAuditTab,
  computeFinancialMaturityPct,
  computeIpsPillarSummary,
} from './dashboard/RegelnAuditTab';
import { getLocalTodayIso } from './dashboard/dateUtils';
import {
  MobileBottomNav,
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZonePanel,
  MobileZoneProvider,
  activateMobileZone,
  resetMobileZone,
} from './dashboard/MobileTabHelpers';
import type { MobileZoneStateDetail } from './dashboard/MobileTabHelpers';
import { QuietSelect } from './dashboard/QuietSelect';

const FUNDAMENT_MOBILE_ZONES = [
  { id: 'fundament-zone-1', num: '01', label: 'Basisdaten' },
  { id: 'fundament-zone-2', num: '02', label: 'Kapitalverteilung' },
  { id: 'fundament-zone-3', num: '03', label: 'Prüfung & Verlauf' },
] as const;

const STELLSCHRAUBEN_MOBILE_ZONES = [
  { id: 'stellschrauben-zone-01', num: '01', label: 'Hebel-Ranking' },
  { id: 'stellschrauben-zone-02', num: '02', label: 'Depot-Aufteilung' },
  { id: 'stellschrauben-zone-03', num: '03', label: 'Umsetzung' },
] as const;
import {
  AUDIT_PROTOCOL_ITEMS_8,
  sanitizeAuditHistory,
  sanitizeDecisionLog,
} from './dashboard/AuditChecklistsAndLog';
import type {
  AuditHistoryEntry,
  DecisionLogEntry,
} from './dashboard/AuditChecklistsAndLog';
import type {
  IpsCoolDownHours,
  IpsRebalanceCadence,
} from './dashboard/IpsSummaryCard';
import { WealthSnapshotCard } from './dashboard/WealthSnapshotCard';
import type { WealthSnapshot } from './dashboard/WealthSnapshotCard';
import { MobileMiniBrandFooter } from './dashboard/MobileMiniBrandFooter';
import {
  SURFACE_CONTROL,
  SURFACE_STAGE,
  SURFACE_DATA,
  STATUS_HINT,
  STATUS_CAUTION,
  STATUS_POSITIVE,
} from './dashboard/dashboardTheme';
import { EinstiegTab, getDefaultStartMonth } from './dashboard/EinstiegTab';
import type {
  EntryDuration,
  EntrySourceMode,
  EntryCadence,
  EntryShockScenario,
  EntryExecutionRule,
  EntryYAxisMode,
  EntryTrackerFilter,
} from './dashboard/EinstiegTab';
import {
  DEFAULT_PORTFOLIO_STATE,
  PortfolioSyncAccordion,
  PortfolioTrackerCard,
  aggregatePortfolio,
  applyPortfolioSyncToWealthItems,
  calcPositionMetrics,
  computePortfolioXRay,
  computePositionLedgerSummary,
  createFreshPortfolioState,
  getCatalogAssetById,
  reconcileAutoSyncPortfolio,
  restoreUnsyncedDepotGroupsOnly,
  sanitizePortfolioState,
} from './dashboard/portfolio';
import {
  calcLedgerXirrPct,
  computeLedgerTtwrorSeries,
} from './dashboard/portfolio/portfolioLedger';
import type {
  PortfolioState,
  PortfolioSubTabId,
  PortfolioSyncGroup,
} from './dashboard/portfolio';
import './dashboard/exports/printStyles.css';
import {
  PrintDossierView,
  buildExportFileBaseName,
  exportPortalToPdf,
  formatPdfExportErrorToast,
} from './dashboard/exports';
import type { PdfProgress } from './dashboard/exports';
import { YagibasanLogoSvg } from './dashboard/exports/brandAssets';
import type { PrintDossierData } from './dashboard/exports';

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
const GUIDE_DISMISSED_KEY = 'yc_fundament_guide_dismissed_v1';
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
  /** Rückkehr zur Startseite (Dashboard-Sektion) */
  onBack: () => void;
  /** Optionaler Rücksprung zum Seitenanfang/Hero (Marken-Logo) */
  onLogoClick?: () => void;
  /** Öffnet das bestehende kostenlose Erstgespräch / Mentoring-Audit Modal */
  onOpenAudit: () => void;
}

type TabId = DashboardTabId;

type BlockId = 'notgroschen' | 'reserve' | 'etfs' | 'einzelaktien' | 'krypto';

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
  entrySourceMode?: EntrySourceMode;
  entryCustomAmount?: number;
  entryIncludeMonthlySavings?: boolean;
  entryCadence?: EntryCadence;
  entryCompletedTranches?: Record<string, boolean>;
  entryTrancheNotes?: Record<string, string>;
  entryReserveRate?: number;
  entryShockScenario?: EntryShockScenario;
  entryStartMonth?: string;
  entryExecutionRule?: EntryExecutionRule;
  entryOrderFee?: number;
  entryShowRealValue?: boolean;
  entryActiveGroups?: string[];
  entryYAxisMode?: EntryYAxisMode;
  entryTrackerFilter?: EntryTrackerFilter;
  entrySkippedTranches?: Record<string, boolean>;
  entryActualAmounts?: Record<string, number>;
  parkReservePct: number;
  entryChecked: Record<string, boolean>;
  entryNotes: Record<string, string>;
  crashPercent: number;
  emergencyRuleText: string;
  stressDropPct?: number;
  stressCurveShape?: StressCurveShape;
  stressUseReserve?: boolean;
  stressReserveDeployPct?: 50 | 100;
  stressAssetBetas?: StressAssetBetas;
  stressHorizonMonths?: number | null;
  stressActiveReplayId?: string | null;
  stressNote?: string;
  stressJobLossEnabled?: boolean;
  stressJobLossMonths?: number;
  stressJobLossIncomePct?: number;
  stressJobLossLivingCost?: number;
  stressCommitments?: Record<string, boolean>;
  projectionYears: number;
  baseReturn: number;
  projectionUseCustom: boolean;
  adjustInflation: boolean;
  projInflationPct?: number;
  projCapEmergencyFund?: boolean;
  projGrowthModel?: ProjGrowthModel;
  projReturnOverride?: number | null;
  projSavingsDynamicPct?: number;
  projShowReal?: boolean;
  projSelectedYear?: number | null;
  customAlloc: Record<BlockId, number>;
  customAllocTouched?: boolean;
  lockedBlocks: Record<BlockId, boolean>;
  leverExtraSave?: number;
  leverExtraYears?: number;
  leverReturnDeltaPct?: number;
  leverDynamicPct?: number;
  leverOneTimeBoost?: number;
  leverRankMetric?: LeverRankMetric;
  leverRankHorizon?: LeverRankHorizon;
  leverCompareSave?: LeverCompareSave;
  leverCompareReturn?: LeverCompareReturn;
  leverSnapshot?: LeverSnapshot | null;
  allocSnapshotA?: Record<BlockId, number> | null;
  allocMaxPainPct?: number;
  allocImplementMode?: AllocImplementMode;
  allocApplyUndoSnapshot?: {
    wealthItems: WealthItem[];
    planAlloc: Record<BlockId, number>;
    startCapital: number;
  } | null;
  moduleChecked: Record<string, boolean>;
  auditChecklist: Record<string, boolean>;
  auditHistory?: AuditHistoryEntry[];
  decisionLog?: DecisionLogEntry[];
  auditNotes: string;
  challengeExtraSavings?: number;
  savingsEscalationPct?: number;
  actualHoldings?: Partial<Record<BlockId, number>>;
  manifestSigned?: boolean;
  manifestSignedDate?: string;
  ipsMaxStockPct?: number;
  ipsMaxCryptoPct?: number;
  ipsRebalanceBandPct?: number;
  ipsRebalanceCadence?: IpsRebalanceCadence;
  ipsCoolDownHours?: IpsCoolDownHours;
  ipsBrokerNote?: string;
  kostenChallengeItems?: KostenChallengeItem[];
  costPresets?: string;
  costReturnBasis?: CostReturnBasis;
  costCompareMode?: CostCompareMode;
  costStartMode?: CostStartMode;
  costShowReal?: boolean;
  costShowTdDetails?: boolean;
  costFeeUnit?: CostFeeUnit;
  costSpreadPercent?: number;
  costOrderFeeEuro?: number;
  costTrackingDiff?: number;
  costTdAdjustment?: number;
  costDepotFeeAnnual?: number;
  costOrderFeePercent?: number;
  subscriptionsList?: SubscriptionItem[];
  challengeEnabled?: boolean;
  challengeSourceLabel?: 'beispiel' | 'inventar' | 'manuell';
  switchCurrentValue?: number;
  switchUnrealizedGain?: number;
  switchOldFee?: number;
  switchNewFee?: number;
  switchExpectedReturn?: number;
  switchFreeAllowance?: number;
  switchHorizon?: number;
  oppMode?: 'monthly' | 'once';
  oppOnceAmount?: number;
  orderCompassChecked?: Record<string, boolean>;
  previousMonthlySavings?: number | null;
  lifeEvents?: LifeEvent[];
  lifeGoals?: LifeGoal[];
  goalFundingMode?: GoalFundingMode;
  goalSortBy?: GoalSortBy;
  goalLinkedEventIds?: Record<string, string>;
  sabbaticalMonthlyNeed?: number;
  sabbaticalMonths?: number;
  sabbaticalExtraInsurance?: number;
  sabbaticalBufferPct?: number;
  sabLivingMonthly?: number;
  sabOneTimeTravel?: number;
  sabInsuranceMode?: SabInsuranceMode;
  sabInsuranceMonthly?: number;
  sabInsuranceAllMonths?: boolean;
  sabExistingSavings?: number;
  sabMonthlyIncomeOffset?: number;
  sabReturnRate?: number;
  sabStartInYears?: number;
  partTimeMonthlyNet?: number;
  partTimeReductionPct?: number;
  partTimeExtraSaveLoss?: number;
  ptTargetPct?: number;
  ptNetLossPct?: number;
  ptStartAge?: number;
  ptDurationYears?: number;
  ptFundingSplitMode?: PtFundingSplitMode;
  ptCustomHoursWeek?: number;
  lifeShowRealValue?: boolean;
  lifeSavingsDynamicPct?: number;
  lifeChartZoom?: '10y' | 'full';
  rentVsBuy?: RentVsBuyConfig;
  buyToLet?: BuyToLetConfig;
  ownedProperties?: OwnedRealEstateProperty[];
  immoSyncEnabled?: boolean;
  retirementConfig?: RetirementConfig;
  retireSpendingToday?: number;
  retireBaristaIncome?: number;
  retireSwrPct?: number;
  retireUseInflation?: boolean;
  retireInflationPct?: number;
  retireIncludeHealthInsurance?: boolean;
  retireHealthInsuranceMonthly?: number;
  retireExitAge?: number;
  retirePensionAge?: number;
  retirePensionNetToday?: number;
  retireOtherIncomeToday?: number;
  retirePlanMode?: RetirePlanMode;
  retireEndAge?: number;
  retireCreditPensionInFire?: boolean;
  bucketCashYears?: number;
  bucketReserveYears?: number;
  bucketRefillRule?: BucketRefillRule;
  wdCapitalSource?: WdCapitalSource;
  wdReturnSource?: WdReturnSource;
  wdSwrPct?: number;
  wdDurationYears?: WdDurationYears;
  wdStrategy?: WdStrategy;
  wdUseBuckets?: boolean;
  wdUseInflation?: boolean;
  wdSpendingSmile?: boolean;
  wdCrashYear?: number;
  wdCrashDropPct?: number;
  wdChartView?: WdChartView;
  wdShowReal?: boolean;
  taxConfig?: TaxConfig;
  taxFifoMode?: TaxFifoMode;
  taxFifoSplitYears?: TaxFifoSplitYears;
  taxFifoRemainingYears?: number;
  taxFifoApplyAllowance?: boolean;
  taxFifoAllowanceUsed?: number;
  taxFifoUseFundament?: boolean;
  taxFifoIncludeStartCapital?: boolean;
  taxFifoKiStPct?: TaxKiStPct;
  taxFifoStrategy?: TaxFifoStrategy;
  fifoViewMode?: FifoViewMode;
  fifoLotAssetType?: FifoLotAssetType;
  fifoLots?: FifoLotItem[];
  fifoCurrentPrice?: number;
  fifoSellQty?: number;
  fifoTransferOldestQty?: number;
  fifoCryptoTaxRatePct?: number;
  fifoMixMode?: FifoMixMode;
  fifoMixEtfPct?: number;
  fifoMixStockPct?: number;
  fifoMixCryptoPct?: number;
  fifoMixCryptoTaxFree?: boolean;
  fifoMixOrder?: FifoMixOrder;
  fifoMixIncludeCryptoInSale?: boolean;
  taxBasiszins2026Migrated?: boolean;
  vpInputMode?: VpInputMode;
  vpUseFundamentEtf?: boolean;
  vpEtfValue?: number;
  vpTaxYearPreset?: VpTaxYearPreset;
  vpBasiszinsPct?: number;
  vpAnnualGainPct?: number;
  vpDistributionsEuro?: number;
  vpFundType?: VpFundType;
  vpMonthlySavings?: number;
  vpAllowanceTotal?: VpAllowanceTotal;
  vpAllowanceUsed?: number;
  vpEtfOverrides?: VpEtfOverridesMap;
  vpAccountFsaByYear?: VpAccountFsaMap;
  fsaItems?: FsaAllocationItem[];
  guenstIncome?: number;
  cryptoPurchaseDate?: string;
  cryptoGainEuro?: number;
  section23InputMode?: 'manual' | 'depot';
  section23TaxYear?: number;
  kapChecklist?: Record<string, boolean>;
  emergencyFolder?: EmergencyFolderEntry[];
  legacyFolderEntries?: EmergencyFolderEntry[];
  legacyConfig?: LegacyConfig;
  legacySyncFundament?: boolean;
  legacyDrawdownPct?: number;
  legacyModelErbSt?: boolean;
  legacyJuniorMonthly?: number;
  legacyJuniorReturnMode?: LegacyJuniorReturnMode;
  legacyOwnerName?: string;
  legacyEmergencyDate?: string;
  legacyFamilyLetterWhy?: string;
  legacyFamilyLetterWishes?: string;
  legacyFamilyLetterTrustedHelp?: string;
  legacyPrintIncludeLetter?: boolean;
  erbTransferMode?: ErbTransferMode;
  erbRelation?: ErbRelationId;
  erbBothParents?: boolean;
  erbCustomAllowance?: number;
  erbTransferAmount?: number;
  erbCyclesCount?: ErbCyclesCount;
  erbRecipients?: ErbRecipientItem[];
  erbFamilyStatus?: ErbFamilyStatus;
  erbChildrenCount?: ErbChildrenCount;
  erbHasParents?: boolean;
  erbParentsCount?: ErbParentsCount;
  erbHasSiblings?: boolean;
  erbAssetGainSharePct?: number;
  erbEstateSource?: ErbEstateSource;
  erbCustomEstateEuro?: number;
  wealthItems?: WealthItem[];
  portfolioState?: PortfolioState;
  fundamentFreeTaxChecked?: boolean;
  separateEmergencyChecked?: boolean;
  reserveInterestDefault?: number;
  snapshots?: WealthSnapshot[];
  lastBackupDate?: string | null;
}

const DEFAULT_TAX_CONFIG: TaxConfig = {
  fifoMonthly: 500,
  fifoYears: 25,
  fifoReturnPct: 7.0,
  fifoWithdrawal: 50000,
  splitYears: 10,
  abgeltungPct: 26.375,
  teilfreistellungPct: 30,
  vorabDepotValue: 15000,
  pauschbetrag: 1000,
  usedPauschbetrag: 0,
  basiszinsPct: 3.2,
  kirchensteuerPct: 0,
};

const DEFAULT_LEGACY_CONFIG: LegacyConfig = {
  startCapital: 30000,
  monthlySavings: 500,
  stage1Years: 30,
  returnPct: 5.58,
  adjustInflation: false,
  relation: 'child',
  customAllowance: 400000,
  transferAmount: 500000,
  cycles10y: 2,
};

const DEFAULT_LIFE_EVENTS: LifeEvent[] = [
  {
    id: 'ev-salary',
    title: 'Gehaltssprung',
    type: 'savingsDelta',
    startAge: 30,
    durationMonths: 0,
    amount: 250,
    enabled: true,
  },
  {
    id: 'ev-sabbatical',
    title: 'Sabbatical / Elternzeit',
    type: 'pause',
    startAge: 32,
    durationMonths: 12,
    amount: 0,
    enabled: true,
  },
  {
    id: 'ev-purchase',
    title: 'Größere Anschaffung',
    type: 'lumpSum',
    startAge: 31,
    durationMonths: 1,
    amount: -25000,
    enabled: true,
  },
];

const DEFAULT_RENT_VS_BUY: RentVsBuyConfig = {
  horizonYears: 25,
  purchasePrice: 350000,
  closingCostsPct: 11.57,
  equity: 21000,
  interestRatePct: 4.0,
  repaymentRatePct: 2.0,
  maintenanceMonthly: 109,
  appreciationPct: 2.0,
  monthlyRent: 1100,
  rentIncreasePct: 2.0,
  etfReturnPct: 7.0,
  rvbState: 'NW',
  rvbIncludeBroker: true,
  rvbFixedYears: 10,
  rvbFollowupRate: 4.5,
  rvbExtraRepaymentPct: 0,
  rvbIncludeTaxes: false,
  rvbSellingCostPct: 3.57,
  rvbAreaSqm: 90,
  rvbMonthlyMaintenanceMode: 'sqm',
  rvbReturnBasis: 'invested',
  rvbShowRealValue: false,
  rvbIncludeLandlordCosts: false,
  rvbFromDepot: false,
  rvbDepotGainSharePct: 35,
  rvbFreeTaxAllowance: 0,
  rvbTaxMix: {
    etfPct: 67,
    mixedFundPct: 0,
    stockPct: 20,
    cryptoTaxFreePct: 13,
    metalTaxFreePct: 0,
    churchTaxPct: 0,
  },
  rvbEnableGrannyFlat: false,
  rvbElwAreaSqm: 55,
  rvbElwTotalAreaSqm: 180,
  rvbElwRentMonthly: 650,
  rvbElwVacancyPct: 3,
  rvbElwBuildingSharePct: 75,
  rvbElwAfaPct: 2.0,
  rvbElwPersonalTaxPct: 35,
  rvbMatrixStepPct: 1,
  rvbRenovationBudget: 0,
  rvbPropertyTaxMonthly: 0,
  rvbWegAdminMonthly: 0,
  rvbEnableKfw: false,
  rvbKfwProgram: '124',
  rvbKfwAmount: 100000,
  rvbKfwRate: 1.5,
  rvbKfwFixedYears: 10,
  rvbLoanType: 'fullPayoff',
};

const DEFAULT_RETIREMENT_CONFIG: RetirementConfig = {
  desiredMonthlyExpenses: 2500,
  baristaIncome: 1000,
  swrPct: 3.5,
  statutoryPensionToday: 1400,
  retirementAge: 67,
  inflationPct: 2.0,
  bucket1Years: 2,
  bucket2Years: 4,
};

const DEFAULT_KOSTEN_CHALLENGE: KostenChallengeItem[] = [
  { id: 'abos', enabled: true, amount: 25 },
  { id: 'telecom', enabled: true, amount: 35 },
  { id: 'versicherungen', enabled: true, amount: 40 },
  { id: 'alltag', enabled: false, amount: 0 },
];

const BLOCKS: readonly BlockMeta[] = [
  {
    id: 'notgroschen',
    name: 'Notgroschen / Tagesgeld',
    shortName: 'Notgroschen',
    color: '#e5dcd0',
    gradStart: '#efe7dd',
    gradEnd: '#d5cbbd',
    expectedReturn: 0.0,
    crashFactor: 0.0,
    isGrowth: false,
    isLiquid: true,
    role: 'Liquiditätsanker für unerwartete Ausgaben – schützt davor, im schlechtesten Moment verkaufen zu müssen.',
    logic: '3 bis 6 Monatsausgaben auf einem separaten, täglich verfügbaren Konto halten. Konservativ mit 0,0 % geplant – Zinsen sind ein Bonus gegen Inflation.',
    alternatives: 'Abgegrenzt von Girokonto-Rücklagen, Festgeld mit Bindefrist oder Geldmarkt-Strukturen für länger planbare Beträge.',
  },
  {
    id: 'reserve',
    name: 'Investitions-Reserve',
    shortName: 'Inv.-Reserve',
    color: '#a89b8d',
    gradStart: '#a89b8d',
    gradEnd: '#84786b',
    expectedReturn: 1.5,
    crashFactor: 0.0,
    isGrowth: false,
    isLiquid: true,
    role: 'Bewusst geparktes Kapital für geplante Anschaffungen oder Nachkäufe – getrennt vom unantastbaren Notgroschen.',
    logic: 'Darf auf einem Tagesgeld- oder Geldmarktkonto Zinsen bringen. Standard: konservative 1,5 % (frei editierbar).',
    alternatives: 'Abgegrenzt vom unantastbaren Notgroschen und von langfristig investierten Aktien-ETFs.',
  },
  {
    id: 'etfs',
    name: 'ETFs',
    shortName: 'ETFs',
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
    id: 'einzelaktien',
    name: 'Einzelaktien',
    shortName: 'Einzelaktien',
    color: '#c47a63',
    gradStart: '#c47a63',
    gradEnd: '#9c5944',
    expectedReturn: 7.5,
    crashFactor: 1.15,
    isGrowth: true,
    isLiquid: false,
    role: 'Gezielte Beteiligungen an einzelnen Unternehmen als bewusste Ergänzung zum breiten ETF-Kern.',
    logic: 'Deutlich höhere Schwankungen als bei breiten ETFs – nur mit klarem Verständnis von Geschäftsmodell und Bilanz einsetzen.',
    alternatives: 'Abgegrenzt von breiten Index-ETFs oder kurzfristiger Spekulation ohne Fundamentalanalyse.',
  },
  {
    id: 'krypto',
    name: 'Krypto (z. B. Bitcoin)',
    shortName: 'Krypto',
    color: '#d4b37e',
    gradStart: '#dbc092',
    gradEnd: '#b69158',
    expectedReturn: 8.0,
    crashFactor: 1.6,
    isGrowth: true,
    isLiquid: false,
    role: 'Bewusst begrenzter Bereich für digitale Assets mit sehr hoher Volatilität.',
    logic: 'Sehr starke Kursschwankungen – nur als kleiner, verkraftbarer Anteil nach stehendem Sicherheits- und ETF-Fundament.',
    alternatives: 'Abgegrenzt von Hebelprodukten, Daytrading oder unkontrollierten Trend-Käufen ohne Ausstiegsregel.',
  },
];

const ALLOC_PRESETS: Record<
  'konservativ' | 'etfs' | 'wachstum',
  { label: string; desc: string; alloc: Record<BlockId, number> }
> = {
  konservativ: {
    label: 'Konservativ',
    desc: 'Mehr Ruhe & Liquidität',
    alloc: { notgroschen: 20, reserve: 25, etfs: 35, einzelaktien: 15, krypto: 5 },
  },
  etfs: {
    label: 'ETF-Kern',
    desc: 'Ausgewogene Basis',
    alloc: { notgroschen: 15, reserve: 10, etfs: 50, einzelaktien: 15, krypto: 10 },
  },
  wachstum: {
    label: 'Wachstumsorientiert',
    desc: 'Langer Horizont',
    alloc: { notgroschen: 10, reserve: 5, etfs: 55, einzelaktien: 15, krypto: 15 },
  },
};

const MODULES_16: readonly PhaseChecklistItem[] = [
  { id: 'm1', phase: '01 Fundament & Neustart', title: 'Geld- & Systemverständnis klären', desc: 'Inflation, Kaufkraft und das eigene Kontenmodell sauber aufsetzen.' },
  { id: 'm2', phase: '01 Fundament & Neustart', title: 'Einnahmen- & Fixkosten-Check', desc: 'Alle wiederkehrenden Abbuchungen erfassen und Einsparpotenziale markieren.' },
  { id: 'm3', phase: '01 Fundament & Neustart', title: '100-Euro-Challenge umsetzen', desc: 'Ungenutzte Verträge und Abos beenden, freie Sparrate erhöhen.' },
  { id: 'm4', phase: '01 Fundament & Neustart', title: 'Notgroschen-Ziel definieren', desc: '3–6 Monatsausgaben auf einem separaten Tagesgeldkonto verankern.' },
  { id: 'm5', phase: '02 Basics & ETF-Automatik', title: 'Mehrkonten-Struktur einrichten', desc: 'Gehalts-, Fixkosten-, Spaß- und Investmentkonto klar trennen.' },
  { id: 'm6', phase: '02 Basics & ETF-Automatik', title: 'Depot- & Broker-Ordnung prüfen', desc: 'Gebühren, Ausführungskosten und Freistellungsauftrag sauber hinterlegen.' },
  { id: 'm7', phase: '02 Basics & ETF-Automatik', title: 'ETF-Kern definieren', desc: 'Breite Streuung, Kostenquote (TER) und Ausschüttungsart verstehen.' },
  { id: 'm8', phase: '02 Basics & ETF-Automatik', title: 'Sparplan automatisieren', desc: 'Dauerauftrag direkt nach Gehaltseingang – kein manuelles Zögern.' },
  { id: 'm9', phase: '03 Einzelaktien-Filter', title: 'Geschäftsmodell-Filter anwenden', desc: 'Nur Strukturen prüfen, die in 3 klaren Sätzen verständlich sind.' },
  { id: 'm10', phase: '03 Einzelaktien-Filter', title: 'Gewinn & Bilanz einordnen', desc: 'Verschuldung, Gewinnstabilität und Ausschüttungsfähigkeit bewerten.' },
  { id: 'm11', phase: '03 Einzelaktien-Filter', title: 'Einzelaktien- & Krypto-Limit festlegen', desc: 'Maximaler Depot-Anteil und Positionsgröße schriftlich deckeln.' },
  { id: 'm12', phase: '03 Einzelaktien-Filter', title: 'Ruhige Ausführungsregeln definieren', desc: 'Feste Handelszeiten und Limit-Disziplin statt Börsen-News-Hektik.' },
  { id: 'm13', phase: '04 Absicherung & Freiheit', title: 'Crash- & Stresstest-Protokoll', desc: 'Schriftliche Regel für −15 %, −30 % und −50 % Marktphasen.' },
  { id: 'm14', phase: '04 Absicherung & Freiheit', title: 'Rebalancing-Rhythmus planen', desc: 'Ein- bis zweimal jährlich ruhig zur Zielallokation zurückführen.' },
  { id: 'm15', phase: '04 Absicherung & Freiheit', title: 'Steuer- & FIFO-Ordnung prüfen', desc: 'Freibeträge, Teilfreistellung und Unterlagen sauber dokumentieren.' },
  { id: 'm16', phase: '04 Absicherung & Freiheit', title: 'Freiheits- & Zielalter-Plan aktualisieren', desc: 'Entnahmemodell, Zielkapital und jährlichen Kassensturz terminieren.' },
];

const AUDIT_PROTOCOL_ITEMS = AUDIT_PROTOCOL_ITEMS_8;

const MANIFEST_PRINCIPLES: readonly { num: string; title: string; text: string }[] = [
  { num: '01', title: 'Zeit als Hebel', text: 'Geduld schlägt Hektik – echter Aufbau entsteht über Jahrzehnte statt Quartale.' },
  { num: '02', title: 'Fokus vor blinder Breite', text: 'Ein solider Kern gibt Ruhe, Ergänzungen folgen nur bei echtem Verständnis.' },
  { num: '03', title: 'Schwankungen aushalten', text: 'Rote Kurse sind der normale Preis am Markt, kein Grund für Panik.' },
  { num: '04', title: 'Kühler Kopf statt Schlagzeilen', text: 'Zahlen, Logik und klare Regeln entscheiden – nicht Eilmeldungen oder Bauchgefühl.' },
  { num: '05', title: 'Werte für Generationen', text: 'Kein kurzfristiger Status, sondern Substanz und Wahlfreiheit für die nächste Generation.' },
  { num: '06', title: 'Eigenverantwortung leben', text: 'Dein Plan gehört dir — du prüfst ihn mit Ruhe, trägst jede Entscheidung selbst und handelst nach deinen Regeln.' },
];

const DEFAULT_STATE: DashboardState = {
  updatedAt: getLocalTodayIso(),
  name: 'Max Mustermann',
  age: 26,
  targetAge: 52,
  monthlyNet: 3000,
  monthlyFixed: 1500,
  emergencyTargetMonths: 6,
  startCapital: 30000,
  monthlySavings: 500,
  targetCapital: 500000,
  planAlloc: { notgroschen: 15, reserve: 10, etfs: 50, einzelaktien: 15, krypto: 10 },
  entryDuration: '12',
  entryOnlyInvestable: true,
  entrySourceMode: 'reserve',
  entryCustomAmount: 15000,
  entryIncludeMonthlySavings: false,
  entryCadence: 'monthly',
  entryCompletedTranches: {},
  entryTrancheNotes: {},
  entryReserveRate: 1.5,
  entryShockScenario: 'calm',
  entryStartMonth: getDefaultStartMonth('secondTradingDay'),
  entryExecutionRule: 'secondTradingDay',
  entryOrderFee: 0,
  entryShowRealValue: false,
  entryActiveGroups: ['etfs', 'einzelaktien', 'krypto'],
  entryYAxisMode: 'detail',
  entryTrackerFilter: 'next6',
  entrySkippedTranches: {},
  entryActualAmounts: {},
  parkReservePct: 20,
  entryChecked: {},
  entryNotes: {},
  crashPercent: 30,
  emergencyRuleText: '',
  stressDropPct: 30,
  stressCurveShape: 'u',
  stressUseReserve: false,
  stressReserveDeployPct: 50,
  stressAssetBetas: { ...DEFAULT_STRESS_ASSET_BETAS },
  stressHorizonMonths: null,
  stressActiveReplayId: null,
  stressNote: '',
  stressJobLossEnabled: true,
  stressJobLossMonths: 6,
  stressJobLossIncomePct: 60,
  stressJobLossLivingCost: 400,
  stressCommitments: {
    keepSavings: false,
    monthlyCheck: false,
    protectEmergency: false,
    wait72h: false,
  },
  projectionYears: 26,
  baseReturn: 5.575,
  projectionUseCustom: false,
  adjustInflation: false,
  projInflationPct: 2.0,
  projCapEmergencyFund: false,
  projGrowthModel: 'rebalanced',
  projReturnOverride: null,
  projSavingsDynamicPct: 0,
  projShowReal: false,
  projSelectedYear: null,
  customAlloc: { notgroschen: 15, reserve: 10, etfs: 50, einzelaktien: 15, krypto: 10 },
  customAllocTouched: false,
  lockedBlocks: { notgroschen: false, reserve: false, etfs: false, einzelaktien: false, krypto: false },
  leverExtraSave: 0,
  leverExtraYears: 0,
  leverReturnDeltaPct: 0,
  leverDynamicPct: 0,
  leverOneTimeBoost: 0,
  leverRankMetric: 'value',
  leverRankHorizon: 'plan',
  leverCompareSave: 100,
  leverCompareReturn: 1,
  leverSnapshot: null,
  allocSnapshotA: null,
  allocMaxPainPct: 25,
  allocImplementMode: 'dca',
  allocApplyUndoSnapshot: null,
  moduleChecked: {},
  auditChecklist: {},
  auditHistory: [],
  decisionLog: [],
  auditNotes: '',
  challengeExtraSavings: 0,
  savingsEscalationPct: 0,
  actualHoldings: {},
  manifestSigned: false,
  manifestSignedDate: '',
  ipsMaxStockPct: 25,
  ipsMaxCryptoPct: 5,
  ipsRebalanceBandPct: 5,
  ipsRebalanceCadence: 'yearly',
  ipsCoolDownHours: 72,
  ipsBrokerNote: '',
  kostenChallengeItems: DEFAULT_KOSTEN_CHALLENGE,
  costPresets: 'auswaerts',
  costReturnBasis: 'invested',
  costCompareMode: 'bank-fonds',
  costStartMode: 'invested',
  costShowReal: false,
  costShowTdDetails: false,
  costFeeUnit: 'percent',
  costSpreadPercent: 0.05,
  costOrderFeeEuro: 1.5,
  costTrackingDiff: 0,
  costTdAdjustment: 0,
  costDepotFeeAnnual: 0,
  costOrderFeePercent: 0,
  subscriptionsList: [],
  challengeEnabled: true,
  challengeSourceLabel: 'beispiel',
  switchCurrentValue: 15000,
  switchUnrealizedGain: 4000,
  switchOldFee: 1.7,
  switchNewFee: 0.2,
  switchExpectedReturn: 7.0,
  switchFreeAllowance: 0,
  switchHorizon: 20,
  oppMode: 'monthly',
  oppOnceAmount: 20000,
  orderCompassChecked: {},
  previousMonthlySavings: null,
  lifeEvents: DEFAULT_LIFE_EVENTS,
  lifeGoals: DEFAULT_LIFE_GOALS,
  goalFundingMode: 'budget',
  goalSortBy: 'priority',
  goalLinkedEventIds: {},
  sabbaticalMonthlyNeed: undefined,
  sabbaticalMonths: 6,
  sabbaticalExtraInsurance: 250,
  sabbaticalBufferPct: 10,
  sabLivingMonthly: 500,
  sabOneTimeTravel: 2500,
  sabInsuranceMode: 'voluntary',
  sabInsuranceMonthly: 260,
  sabInsuranceAllMonths: false,
  sabExistingSavings: 0,
  sabMonthlyIncomeOffset: 0,
  sabReturnRate: 1.5,
  sabStartInYears: 4,
  partTimeReductionPct: 80,
  partTimeExtraSaveLoss: 15,
  ptTargetPct: 80,
  ptNetLossPct: 15,
  ptStartAge: undefined,
  ptDurationYears: 0,
  ptFundingSplitMode: 'savings',
  ptCustomHoursWeek: 40,
  lifeShowRealValue: false,
  lifeSavingsDynamicPct: 0,
  lifeChartZoom: 'full',
  rentVsBuy: DEFAULT_RENT_VS_BUY,
  buyToLet: DEFAULT_BUY_TO_LET,
  retirementConfig: DEFAULT_RETIREMENT_CONFIG,
  retireSpendingToday: 2500,
  retireBaristaIncome: 1000,
  retireSwrPct: 3.5,
  retireUseInflation: true,
  retireInflationPct: 2.0,
  retireIncludeHealthInsurance: false,
  retireHealthInsuranceMonthly: 250,
  retireExitAge: 67,
  retirePensionAge: 67,
  retirePensionNetToday: 1400,
  retireOtherIncomeToday: 0,
  retirePlanMode: 'preserve',
  retireEndAge: 95,
  retireCreditPensionInFire: false,
  bucketCashYears: 2,
  bucketReserveYears: 4,
  bucketRefillRule: 'upYear',
  wdCapitalSource: 'target',
  wdReturnSource: 'fundament',
  wdSwrPct: 3.5,
  wdDurationYears: 30,
  wdStrategy: 'fixed',
  wdUseBuckets: false,
  wdUseInflation: true,
  wdSpendingSmile: false,
  wdCrashYear: 1,
  wdCrashDropPct: 30,
  wdChartView: 'timing',
  wdShowReal: false,
  taxConfig: DEFAULT_TAX_CONFIG,
  taxFifoMode: 'gross',
  taxFifoSplitYears: 10,
  taxFifoRemainingYears: 15,
  taxFifoApplyAllowance: false,
  taxFifoAllowanceUsed: 0,
  taxFifoUseFundament: false,
  taxFifoIncludeStartCapital: false,
  taxFifoKiStPct: 0,
  taxFifoStrategy: 'multiEtf',
  fifoViewMode: 'sparplan',
  fifoLotAssetType: 'stock',
  fifoLots: DEFAULT_STOCK_LOTS.map((it) => ({ ...it })),
  fifoCurrentPrice: 260,
  fifoSellQty: 22,
  fifoTransferOldestQty: 0,
  fifoCryptoTaxRatePct: 35,
  fifoMixMode: 'single',
  fifoMixEtfPct: 60,
  fifoMixStockPct: 30,
  fifoMixCryptoPct: 10,
  fifoMixCryptoTaxFree: true,
  fifoMixOrder: 'proportional',
  fifoMixIncludeCryptoInSale: true,
  taxBasiszins2026Migrated: true,
  vpInputMode: 'fundament',
  vpUseFundamentEtf: true,
  vpEtfValue: 15000,
  vpTaxYearPreset: '2026',
  vpBasiszinsPct: 3.2,
  vpAnnualGainPct: 7.0,
  vpDistributionsEuro: 0,
  vpFundType: 'equity',
  vpMonthlySavings: 0,
  vpAllowanceTotal: 1000,
  vpAllowanceUsed: 0,
  fsaItems: DEFAULT_FSA_ITEMS.map((it) => ({ ...it })),
  guenstIncome: 18000,
  cryptoPurchaseDate: getDefaultCryptoPurchaseDate(),
  cryptoGainEuro: 850,
  kapChecklist: {},
  emergencyFolder: DEFAULT_EMERGENCY_FOLDER.map((it) => ({ ...it })),
  legacyConfig: DEFAULT_LEGACY_CONFIG,
  legacySyncFundament: true,
  legacyDrawdownPct: 0,
  legacyModelErbSt: false,
  legacyJuniorMonthly: 100,
  legacyJuniorReturnMode: 'world7',
  legacyOwnerName: '',
  legacyEmergencyDate: getLocalTodayIso(),
  legacyFamilyLetterWhy: '',
  legacyFamilyLetterWishes: '',
  legacyFamilyLetterTrustedHelp: '',
  legacyPrintIncludeLetter: true,
  erbTransferMode: 'gift',
  erbRelation: 'child',
  erbBothParents: false,
  erbCustomAllowance: 400000,
  erbTransferAmount: 500000,
  erbCyclesCount: 2,
  erbRecipients: DEFAULT_ERB_RECIPIENTS.map((it) => ({ ...it })),
  erbFamilyStatus: 'single',
  erbChildrenCount: 0,
  erbHasParents: true,
  erbParentsCount: 2,
  erbHasSiblings: true,
  erbAssetGainSharePct: 40,
  erbEstateSource: 'fundament',
  erbCustomEstateEuro: 400000,
  wealthItems: DEFAULT_WEALTH_ITEMS,
  portfolioState: DEFAULT_PORTFOLIO_STATE,
  fundamentFreeTaxChecked: false,
  separateEmergencyChecked: false,
  reserveInterestDefault: 1.5,
  snapshots: [],
  lastBackupDate: null,
};

type StartProfileId = 'einsteiger' | 'aufbau' | 'familie' | 'leer';

const START_PROFILES: readonly {
  id: StartProfileId;
  label: string;
  apply: () => Partial<DashboardState>;
}[] = [
  {
    id: 'einsteiger',
    label: 'Berufseinsteiger',
    apply: () => ({
      age: 23,
      targetAge: 55,
      monthlyNet: 2400,
      monthlyFixed: 1250,
      emergencyTargetMonths: 4,
      monthlySavings: 350,
      targetCapital: 400000,
      startCapital: 8500,
      wealthItems: [
        { id: 'wi-notgroschen', name: 'Tagesgeld (Notgroschen)', group: 'notgroschen', amount: 4000, expectedReturn: 0.0, color: '#efe7dd', note: '' },
        { id: 'wi-reserve', name: 'Investitions-Reserve', group: 'reserve', amount: 1000, expectedReturn: 1.5, color: '#a89b8d', note: '' },
        { id: 'wi-etfs', name: 'ETFs', group: 'etfs', amount: 3500, expectedReturn: 7.0, color: '#e0937a', note: '' },
      ],
    }),
  },
  {
    id: 'aufbau',
    label: 'Aufbauphase',
    apply: () => ({
      age: 26,
      targetAge: 52,
      monthlyNet: 3000,
      monthlyFixed: 1500,
      emergencyTargetMonths: 6,
      monthlySavings: 500,
      targetCapital: 500000,
      startCapital: 30000,
      wealthItems: DEFAULT_WEALTH_ITEMS.map((it) => ({ ...it })),
    }),
  },
  {
    id: 'familie',
    label: 'Familie',
    apply: () => ({
      age: 35,
      targetAge: 60,
      monthlyNet: 5200,
      monthlyFixed: 3000,
      emergencyTargetMonths: 6,
      monthlySavings: 900,
      targetCapital: 800000,
      startCapital: 95000,
      wealthItems: [
        { id: 'wi-notgroschen', name: 'Tagesgeld (Notgroschen)', group: 'notgroschen', amount: 18000, expectedReturn: 0.0, color: '#efe7dd', note: '' },
        { id: 'wi-reserve', name: 'Investitions-Reserve', group: 'reserve', amount: 12000, expectedReturn: 1.5, color: '#a89b8d', note: '' },
        { id: 'wi-etfs', name: 'ETFs', group: 'etfs', amount: 50000, expectedReturn: 7.0, color: '#e0937a', note: '' },
        { id: 'wi-einzelaktien', name: 'Einzelaktien', group: 'einzelaktien', amount: 10000, expectedReturn: 7.5, color: '#c47a63', note: '' },
        { id: 'wi-krypto', name: 'Krypto (z. B. Bitcoin)', group: 'krypto', amount: 5000, expectedReturn: 8.0, color: '#d4b37e', note: '' },
      ],
    }),
  },
  {
    id: 'leer',
    label: 'Leer starten',
    apply: () => ({
      name: '',
      age: 30,
      targetAge: 60,
      monthlyNet: 0,
      monthlyFixed: 0,
      emergencyTargetMonths: 3,
      monthlySavings: 0,
      targetCapital: 250000,
      startCapital: 0,
      wealthItems: [
        { id: 'wi-notgroschen', name: 'Tagesgeld (Notgroschen)', group: 'notgroschen', amount: 0, expectedReturn: 0.0, color: '#efe7dd', note: '' },
        { id: 'wi-etfs', name: 'ETFs', group: 'etfs', amount: 0, expectedReturn: 7.0, color: '#e0937a', note: '' },
      ],
    }),
  },
];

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

const SHORT_MONTHS_DE = [
  'Jan',
  'Feb',
  'Mär',
  'Apr',
  'Mai',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Okt',
  'Nov',
  'Dez',
] as const;

/** Kalender-Monat ab dem nächsten Monat (offset 0 = nächster Kalendermonat). */
const getCalendarMonthLabel = (offsetFromNext: number): string => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + 1 + offsetFromNext, 1);
  return `${SHORT_MONTHS_DE[d.getMonth()]} ${d.getFullYear()}`;
};

const formatDateDE = (iso: string): string => {
  const safeIso = typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso)
    ? iso.slice(0, 10)
    : getLocalTodayIso();
  const parts = safeIso.split('-');
  if (parts.length !== 3) return safeIso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

const syncLifeEventsForNewAge = (
  events: readonly LifeEvent[],
  prevAge: number,
  nextAge: number,
  nextTargetAge: number
): LifeEvent[] => {
  const defaultOffsets: Record<string, number> = {
    'ev-salary': 4,
    'ev-purchase': 5,
    'ev-sabbatical': 6,
  };
  const safeMaxAge = Math.max(nextAge, nextTargetAge);
  return events.map((ev) => {
    const defOff = defaultOffsets[ev.id];
    if (
      defOff !== undefined &&
      (ev.startAge === 26 + defOff || ev.startAge === prevAge + defOff || ev.startAge < nextAge)
    ) {
      return {
        ...ev,
        startAge: clamp(nextAge + defOff, nextAge, safeMaxAge),
      };
    }
    if (ev.startAge < nextAge) {
      return {
        ...ev,
        startAge: clamp(nextAge, nextAge, safeMaxAge),
      };
    }
    return ev;
  });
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

/** Präzise effektive Monatsverzinsung mit optionaler jährlicher Sparraten-Dynamik */
const calcFutureValue = (
  start: number,
  monthly: number,
  years: number,
  annualRatePct: number,
  adjustInflation: boolean,
  escalationPct = 0
): { total: number; contributions: number; gain: number } => {
  const nominal = annualRatePct / 100;
  const effAnnual = adjustInflation
    ? (1 + nominal) / (1 + INFLATION_RATE) - 1
    : nominal;
  const monthlyRate = Math.pow(1 + effAnnual, 1 / 12) - 1;
  const esc = Math.max(0, escalationPct) / 100;
  let bal = start;
  let contrib = start;
  for (let y = 0; y < years; y += 1) {
    const curMonthly = monthly * Math.pow(1 + esc, y);
    for (let m = 0; m < 12; m += 1) {
      bal = bal * (1 + monthlyRate) + curMonthly;
      contrib += curMonthly;
    }
  }
  return { total: bal, contributions: contrib, gain: bal - contrib };
};

/** Numerische Bisektion: erforderliche nominale Jahresrendite zum Erreichen von target. */
const calcRequiredAnnualReturn = (
  start: number,
  monthly: number,
  target: number,
  years: number,
  adjustInflation: boolean,
  escalationPct = 0
): { ratePct: number | null; alreadyFunded: boolean } => {
  if (start >= target) return { ratePct: 0, alreadyFunded: true };
  if (years <= 0) return { ratePct: null, alreadyFunded: false };
  const zeroVal = calcFutureValue(start, monthly, years, 0, adjustInflation, escalationPct).total;
  if (zeroVal >= target) return { ratePct: 0, alreadyFunded: true };
  const maxRate = 30;
  const highVal = calcFutureValue(
    start,
    monthly,
    years,
    maxRate,
    adjustInflation,
    escalationPct
  ).total;
  if (highVal < target) return { ratePct: null, alreadyFunded: false };
  let lo = 0;
  let hi = maxRate;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const val = calcFutureValue(start, monthly, years, mid, adjustInflation, escalationPct).total;
    if (val >= target) hi = mid;
    else lo = mid;
  }
  return { ratePct: hi, alreadyFunded: false };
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
  adjustInflation: boolean,
  escalationPct = 0
): number | null => {
  if (start >= target) return 0;
  const nominal = annualRatePct / 100;
  const effAnnual = adjustInflation
    ? (1 + nominal) / (1 + INFLATION_RATE) - 1
    : nominal;
  const monthlyRate = Math.pow(1 + effAnnual, 1 / 12) - 1;
  const esc = Math.max(0, escalationPct) / 100;
  let bal = start;
  for (let m = 1; m <= 60 * 12; m += 1) {
    const yearIdx = Math.floor((m - 1) / 12);
    const curMonthly = monthly * Math.pow(1 + esc, yearIdx);
    bal = bal * (1 + monthlyRate) + curMonthly;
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

const migrateAllocNumbers = (
  raw: Record<string, unknown> | undefined,
  fallback: Record<BlockId, number>
): Record<BlockId, number> => {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const hasNew = 'etfs' in raw || 'einzelaktien' in raw || 'krypto' in raw;
  if (hasNew) {
    return {
      notgroschen: Number(raw.notgroschen ?? fallback.notgroschen) || 0,
      reserve: Number(raw.reserve ?? fallback.reserve) || 0,
      etfs: Number(raw.etfs ?? fallback.etfs) || 0,
      einzelaktien: Number(raw.einzelaktien ?? fallback.einzelaktien) || 0,
      krypto: Number(raw.krypto ?? fallback.krypto) || 0,
    };
  }
  return {
    notgroschen: Number(raw.notgroschen ?? fallback.notgroschen) || 0,
    reserve: Number(raw.reserve ?? fallback.reserve) || 0,
    etfs: Number(raw.weltEtf ?? fallback.etfs) || 0,
    einzelaktien: Number(raw.cashflow ?? fallback.einzelaktien) || 0,
    krypto: Number(raw.satelliten ?? fallback.krypto) || 0,
  };
};

const migrateLockedRecord = (
  raw: Record<string, unknown> | undefined,
  fallback: Record<BlockId, boolean>
): Record<BlockId, boolean> => {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    notgroschen: Boolean(raw.notgroschen ?? fallback.notgroschen),
    reserve: Boolean(raw.reserve ?? fallback.reserve),
    etfs: Boolean(raw.etfs ?? raw.weltEtf ?? fallback.etfs),
    einzelaktien: Boolean(raw.einzelaktien ?? raw.cashflow ?? fallback.einzelaktien),
    krypto: Boolean(raw.krypto ?? raw.satelliten ?? fallback.krypto),
  };
};

const sanitizeLoadedState = (input: unknown): DashboardState => {
  if (!input || typeof input !== 'object') return DEFAULT_STATE;
  const parsed = input as Partial<DashboardState> & {
    planAlloc?: Record<string, unknown>;
    customAlloc?: Record<string, unknown>;
    lockedBlocks?: Record<string, unknown>;
    actualHoldings?: Record<string, unknown>;
  };
  const migratedPlanAlloc = migrateAllocNumbers(parsed.planAlloc, DEFAULT_STATE.planAlloc);
  const migratedCustomAlloc = migrateAllocNumbers(parsed.customAlloc, DEFAULT_STATE.customAlloc);
  const migratedLocked = migrateLockedRecord(parsed.lockedBlocks, DEFAULT_STATE.lockedBlocks);
  const rawHoldings = parsed.actualHoldings;
  const migratedHoldings: Partial<Record<BlockId, number>> = {};
  if (rawHoldings && typeof rawHoldings === 'object') {
    if (rawHoldings.notgroschen !== undefined) migratedHoldings.notgroschen = Number(rawHoldings.notgroschen) || 0;
    if (rawHoldings.reserve !== undefined) migratedHoldings.reserve = Number(rawHoldings.reserve) || 0;
    const e = rawHoldings.etfs ?? rawHoldings.weltEtf;
    if (e !== undefined) migratedHoldings.etfs = Number(e) || 0;
    const s = rawHoldings.einzelaktien ?? rawHoldings.cashflow;
    if (s !== undefined) migratedHoldings.einzelaktien = Number(s) || 0;
    const k = rawHoldings.krypto ?? rawHoldings.satelliten;
    if (k !== undefined) migratedHoldings.krypto = Number(k) || 0;
  }

  const sanitizedPortfolio = sanitizePortfolioState(parsed.portfolioState);
  const rawLoadedWealthItems: WealthItem[] =
    Array.isArray(parsed.wealthItems) && parsed.wealthItems.length > 0
      ? parsed.wealthItems
          .filter(
            (it): it is WealthItem =>
              Boolean(it) &&
              typeof it.id === 'string' &&
              typeof it.name === 'string' &&
              typeof it.amount === 'number' &&
              Number.isFinite(it.amount)
          )
          .map((it) => migrateWealthItem(it))
      : buildWealthItemsFromLegacy(
          typeof parsed.startCapital === 'number' && Number.isFinite(parsed.startCapital)
            ? parsed.startCapital
            : DEFAULT_STATE.startCapital,
          migratedPlanAlloc
        );
  const hasPortfolioSyncOnLoad =
    sanitizedPortfolio.syncGroups.etfs ||
    sanitizedPortfolio.syncGroups.einzelaktien ||
    sanitizedPortfolio.syncGroups.krypto ||
    sanitizedPortfolio.syncGroups.edelmetalle;
  const afterDepotLoadedWealthItems = hasPortfolioSyncOnLoad
    ? applyPortfolioSyncToWealthItems(rawLoadedWealthItems, sanitizedPortfolio)
    : rawLoadedWealthItems;
  const loadedOwnedProperties = sanitizeOwnedProperties(parsed.ownedProperties);
  const loadedImmoSyncEnabled = parsed.immoSyncEnabled === true;
  const loadedImmoSyncRes = applyRealEstateSyncToWealthItems(
    afterDepotLoadedWealthItems,
    loadedOwnedProperties,
    loadedImmoSyncEnabled
  );
  const effectiveLoadedWealthItems = loadedImmoSyncRes.items;
  const syncedLoadedAgg =
    hasPortfolioSyncOnLoad || loadedImmoSyncRes.syncedAssetTotalEuro > 0 || loadedImmoSyncRes.syncedDebtTotalEuro > 0
      ? aggregateWealth(effectiveLoadedWealthItems)
      : null;

  const effectiveLoadedPlanAlloc = syncedLoadedAgg ? syncedLoadedAgg.planAlloc : migratedPlanAlloc;
  const matchesLegacyCustomDefault =
    migratedCustomAlloc.notgroschen === 15 &&
    migratedCustomAlloc.reserve === 10 &&
    migratedCustomAlloc.etfs === 50 &&
    migratedCustomAlloc.einzelaktien === 15 &&
    migratedCustomAlloc.krypto === 10;
  const resolvedCustomAllocTouched =
    typeof parsed.customAllocTouched === 'boolean'
      ? parsed.customAllocTouched
      : Boolean(parsed.customAlloc) && !matchesLegacyCustomDefault;
  const resolvedCustomAlloc = resolvedCustomAllocTouched
    ? migratedCustomAlloc
    : { ...effectiveLoadedPlanAlloc };

  const resolvedAge =
    typeof parsed.age === 'number' && Number.isFinite(parsed.age)
      ? clamp(Math.round(parsed.age), 16, 80)
      : DEFAULT_STATE.age;
  const resolvedTargetAge = Math.max(
    resolvedAge + 1,
    typeof parsed.targetAge === 'number' && Number.isFinite(parsed.targetAge)
      ? clamp(Math.round(parsed.targetAge), 17, 95)
      : DEFAULT_STATE.targetAge
  );

  return {
    ...DEFAULT_STATE,
    ...parsed,
    age: resolvedAge,
    targetAge: resolvedTargetAge,
    startCapital: syncedLoadedAgg
      ? Math.max(0, syncedLoadedAgg.grossAssets)
      : typeof parsed.startCapital === 'number' && Number.isFinite(parsed.startCapital)
        ? Math.max(0, parsed.startCapital)
        : DEFAULT_STATE.startCapital,
    planAlloc: effectiveLoadedPlanAlloc,
    customAlloc: resolvedCustomAlloc,
    customAllocTouched: resolvedCustomAllocTouched,
    lockedBlocks: migratedLocked,
    actualHoldings: migratedHoldings,
    entryChecked: { ...DEFAULT_STATE.entryChecked, ...(parsed.entryChecked ?? {}) },
    entryNotes: { ...DEFAULT_STATE.entryNotes, ...(parsed.entryNotes ?? {}) },
    moduleChecked: { ...DEFAULT_STATE.moduleChecked, ...(parsed.moduleChecked ?? {}) },
    auditChecklist: { ...DEFAULT_STATE.auditChecklist, ...(parsed.auditChecklist ?? {}) },
    entryOnlyInvestable:
      typeof parsed.entryOnlyInvestable === 'boolean'
        ? parsed.entryOnlyInvestable
        : DEFAULT_STATE.entryOnlyInvestable,
    entryDuration:
      parsed.entryDuration === 'sofort' ||
      parsed.entryDuration === '3' ||
      parsed.entryDuration === '6' ||
      parsed.entryDuration === '12' ||
      parsed.entryDuration === '24'
        ? parsed.entryDuration
        : DEFAULT_STATE.entryDuration,
    entrySourceMode:
      parsed.entrySourceMode === 'reserve' ||
      parsed.entrySourceMode === 'custom' ||
      parsed.entrySourceMode === 'withoutEmergency'
        ? parsed.entrySourceMode
        : Array.isArray(parsed.wealthItems) &&
            parsed.wealthItems.some((it) => it && it.group === 'reserve' && (it.amount || 0) > 0)
          ? 'reserve'
          : 'custom',
    entryCustomAmount:
      typeof parsed.entryCustomAmount === 'number' && Number.isFinite(parsed.entryCustomAmount)
        ? Math.max(0, parsed.entryCustomAmount)
        : 15000,
    entryIncludeMonthlySavings:
      typeof parsed.entryIncludeMonthlySavings === 'boolean'
        ? parsed.entryIncludeMonthlySavings
        : false,
    entryCadence:
      parsed.entryCadence === 'monthly' ||
      parsed.entryCadence === 'biweekly' ||
      parsed.entryCadence === 'quarterly'
        ? parsed.entryCadence
        : 'monthly',
    entryCompletedTranches:
      parsed.entryCompletedTranches && typeof parsed.entryCompletedTranches === 'object'
        ? { ...parsed.entryCompletedTranches }
        : {},
    entryTrancheNotes:
      parsed.entryTrancheNotes && typeof parsed.entryTrancheNotes === 'object'
        ? { ...parsed.entryTrancheNotes }
        : {},
    entryReserveRate:
      typeof parsed.entryReserveRate === 'number' && Number.isFinite(parsed.entryReserveRate)
        ? clamp(parsed.entryReserveRate, 0, 15)
        : (() => {
            const list = Array.isArray(parsed.wealthItems) ? parsed.wealthItems : DEFAULT_WEALTH_ITEMS;
            const res = list.filter((it) => it && it.group === 'reserve' && (it.amount || 0) > 0);
            const sum = res.reduce((s, it) => s + (it.amount || 0), 0);
            if (sum <= 0) return 1.5;
            const weighted = res.reduce(
              (s, it) => s + (it.amount || 0) * (Number.isFinite(it.expectedReturn) ? it.expectedReturn : 1.5),
              0
            );
            return Math.round((weighted / sum) * 10) / 10;
          })(),
    entryShockScenario:
      parsed.entryShockScenario === 'calm' ||
      parsed.entryShockScenario === 'crash20' ||
      parsed.entryShockScenario === 'crash35' ||
      parsed.entryShockScenario === 'drawdown'
        ? parsed.entryShockScenario
        : 'calm',
    entryExecutionRule:
      parsed.entryExecutionRule === 'secondTradingDay' ||
      parsed.entryExecutionRule === 'day15' ||
      parsed.entryExecutionRule === 'lastTradingDay'
        ? parsed.entryExecutionRule
        : 'secondTradingDay',
    entryStartMonth:
      typeof parsed.entryStartMonth === 'string' && /^\d{4}-\d{2}$/.test(parsed.entryStartMonth)
        ? parsed.entryStartMonth
        : getDefaultStartMonth('secondTradingDay'),
    entryOrderFee:
      typeof parsed.entryOrderFee === 'number' && Number.isFinite(parsed.entryOrderFee)
        ? clamp(parsed.entryOrderFee, 0, 50)
        : 0,
    entryShowRealValue:
      typeof parsed.entryShowRealValue === 'boolean' ? parsed.entryShowRealValue : false,
    entryActiveGroups:
      Array.isArray(parsed.entryActiveGroups) && parsed.entryActiveGroups.length > 0
        ? parsed.entryActiveGroups.filter((g): g is string => typeof g === 'string')
        : ['etfs', 'einzelaktien', 'krypto'],
    entryYAxisMode:
      parsed.entryYAxisMode === 'detail' || parsed.entryYAxisMode === 'zero'
        ? parsed.entryYAxisMode
        : 'detail',
    entryTrackerFilter:
      parsed.entryTrackerFilter === 'next6' ||
      parsed.entryTrackerFilter === 'open' ||
      parsed.entryTrackerFilter === 'all'
        ? parsed.entryTrackerFilter
        : 'next6',
    entrySkippedTranches:
      parsed.entrySkippedTranches && typeof parsed.entrySkippedTranches === 'object'
        ? { ...parsed.entrySkippedTranches }
        : {},
    entryActualAmounts:
      parsed.entryActualAmounts && typeof parsed.entryActualAmounts === 'object'
        ? { ...parsed.entryActualAmounts }
        : {},
    stressDropPct:
      typeof parsed.stressDropPct === 'number' && Number.isFinite(parsed.stressDropPct)
        ? clamp(Math.round(parsed.stressDropPct * 10) / 10, 5, 65)
        : typeof parsed.crashPercent === 'number' && Number.isFinite(parsed.crashPercent)
          ? clamp(Math.round(parsed.crashPercent * 10) / 10, 5, 65)
          : DEFAULT_STATE.stressDropPct ?? 30,
    stressCurveShape:
      parsed.stressCurveShape === 'v' ||
      parsed.stressCurveShape === 'u' ||
      parsed.stressCurveShape === 'l'
        ? parsed.stressCurveShape
        : 'u',
    stressUseReserve:
      typeof parsed.stressUseReserve === 'boolean' ? parsed.stressUseReserve : false,
    stressReserveDeployPct:
      parsed.stressReserveDeployPct === 100 ? 100 : 50,
    stressAssetBetas:
      parsed.stressAssetBetas && typeof parsed.stressAssetBetas === 'object'
        ? {
            reserve:
              typeof parsed.stressAssetBetas.reserve === 'number' &&
              Number.isFinite(parsed.stressAssetBetas.reserve)
                ? clamp(parsed.stressAssetBetas.reserve, 0.0, 0.5)
                : DEFAULT_STRESS_ASSET_BETAS.reserve,
            etfs: 1.0,
            einzelaktien:
              typeof parsed.stressAssetBetas.einzelaktien === 'number' &&
              Number.isFinite(parsed.stressAssetBetas.einzelaktien)
                ? clamp(parsed.stressAssetBetas.einzelaktien, 0.8, 1.8)
                : DEFAULT_STRESS_ASSET_BETAS.einzelaktien,
            krypto:
              typeof parsed.stressAssetBetas.krypto === 'number' &&
              Number.isFinite(parsed.stressAssetBetas.krypto)
                ? clamp(parsed.stressAssetBetas.krypto, 1.0, 2.5)
                : DEFAULT_STRESS_ASSET_BETAS.krypto,
          }
        : { ...DEFAULT_STRESS_ASSET_BETAS },
    stressHorizonMonths:
      parsed.stressHorizonMonths === null
        ? null
        : typeof parsed.stressHorizonMonths === 'number' &&
            Number.isFinite(parsed.stressHorizonMonths)
          ? clamp(Math.round(parsed.stressHorizonMonths), 24, 120)
          : null,
    stressActiveReplayId:
      typeof parsed.stressActiveReplayId === 'string' &&
      parsed.stressActiveReplayId.length > 0
        ? parsed.stressActiveReplayId
        : null,
    stressNote:
      typeof parsed.stressNote === 'string'
        ? parsed.stressNote
        : typeof parsed.emergencyRuleText === 'string'
          ? parsed.emergencyRuleText
          : '',
    stressJobLossEnabled:
      typeof parsed.stressJobLossEnabled === 'boolean'
        ? parsed.stressJobLossEnabled
        : true,
    stressJobLossMonths:
      typeof parsed.stressJobLossMonths === 'number' &&
      Number.isFinite(parsed.stressJobLossMonths)
        ? clamp(Math.round(parsed.stressJobLossMonths), 1, 18)
        : 6,
    stressJobLossIncomePct:
      typeof parsed.stressJobLossIncomePct === 'number' &&
      Number.isFinite(parsed.stressJobLossIncomePct)
        ? clamp(Math.round(parsed.stressJobLossIncomePct), 0, 100)
        : 60,
    stressJobLossLivingCost:
      typeof parsed.stressJobLossLivingCost === 'number' &&
      Number.isFinite(parsed.stressJobLossLivingCost)
        ? clamp(Math.round(parsed.stressJobLossLivingCost), 0, 10000)
        : 400,
    stressCommitments:
      parsed.stressCommitments && typeof parsed.stressCommitments === 'object'
        ? {
            keepSavings:
              typeof parsed.stressCommitments.keepSavings === 'boolean'
                ? parsed.stressCommitments.keepSavings
                : false,
            monthlyCheck:
              typeof parsed.stressCommitments.monthlyCheck === 'boolean'
                ? parsed.stressCommitments.monthlyCheck
                : false,
            protectEmergency:
              typeof parsed.stressCommitments.protectEmergency === 'boolean'
                ? parsed.stressCommitments.protectEmergency
                : false,
            wait72h:
              typeof parsed.stressCommitments.wait72h === 'boolean'
                ? parsed.stressCommitments.wait72h
                : false,
          }
        : {
            keepSavings: false,
            monthlyCheck: false,
            protectEmergency: false,
            wait72h: false,
          },
    projectionUseCustom:
      typeof parsed.projectionUseCustom === 'boolean'
        ? parsed.projectionUseCustom
        : false,
    projInflationPct:
      typeof parsed.projInflationPct === 'number' &&
      Number.isFinite(parsed.projInflationPct)
        ? clamp(parsed.projInflationPct, 0, 6)
        : 2.0,
    projCapEmergencyFund:
      typeof parsed.projCapEmergencyFund === 'boolean'
        ? parsed.projCapEmergencyFund
        : false,
    projGrowthModel:
      parsed.projGrowthModel === 'drifting' || parsed.projGrowthModel === 'rebalanced'
        ? parsed.projGrowthModel
        : 'rebalanced',
    projReturnOverride:
      parsed.projReturnOverride === null
        ? null
        : typeof parsed.projReturnOverride === 'number' &&
            Number.isFinite(parsed.projReturnOverride)
          ? clamp(parsed.projReturnOverride, 0, 999)
          : null,
    projSavingsDynamicPct:
      typeof parsed.projSavingsDynamicPct === 'number' &&
      Number.isFinite(parsed.projSavingsDynamicPct)
        ? clamp(parsed.projSavingsDynamicPct, 0, 5)
        : typeof parsed.savingsEscalationPct === 'number' &&
            Number.isFinite(parsed.savingsEscalationPct)
          ? clamp(parsed.savingsEscalationPct, 0, 5)
          : 0,
    projShowReal:
      typeof parsed.projShowReal === 'boolean'
        ? parsed.projShowReal
        : typeof parsed.adjustInflation === 'boolean'
          ? parsed.adjustInflation
          : false,
    projSelectedYear:
      parsed.projSelectedYear === null
        ? null
        : typeof parsed.projSelectedYear === 'number' &&
            Number.isFinite(parsed.projSelectedYear)
          ? Math.max(0, Math.round(parsed.projSelectedYear))
          : null,
    leverExtraSave:
      typeof parsed.leverExtraSave === 'number' && Number.isFinite(parsed.leverExtraSave)
        ? clamp(parsed.leverExtraSave, 0, 1000)
        : 0,
    leverExtraYears:
      typeof parsed.leverExtraYears === 'number' && Number.isFinite(parsed.leverExtraYears)
        ? clamp(Math.round(parsed.leverExtraYears), -5, 15)
        : 0,
    leverReturnDeltaPct:
      typeof parsed.leverReturnDeltaPct === 'number' &&
      Number.isFinite(parsed.leverReturnDeltaPct)
        ? clamp(parsed.leverReturnDeltaPct, -99, 999)
        : 0,
    leverDynamicPct:
      typeof parsed.leverDynamicPct === 'number' && Number.isFinite(parsed.leverDynamicPct)
        ? clamp(parsed.leverDynamicPct, 0, 4)
        : 0,
    leverOneTimeBoost:
      typeof parsed.leverOneTimeBoost === 'number' &&
      Number.isFinite(parsed.leverOneTimeBoost)
        ? clamp(parsed.leverOneTimeBoost, 0, 50000)
        : 0,
    leverRankMetric:
      parsed.leverRankMetric === 'time' || parsed.leverRankMetric === 'value'
        ? parsed.leverRankMetric
        : 'value',
    leverRankHorizon:
      parsed.leverRankHorizon === 10 ||
      parsed.leverRankHorizon === 'plan' ||
      parsed.leverRankHorizon === 35
        ? parsed.leverRankHorizon
        : 'plan',
    leverCompareSave:
      parsed.leverCompareSave === 50 ||
      parsed.leverCompareSave === 100 ||
      parsed.leverCompareSave === 200 ||
      parsed.leverCompareSave === 300
        ? parsed.leverCompareSave
        : 100,
    leverCompareReturn:
      parsed.leverCompareReturn === 0.5 ||
      parsed.leverCompareReturn === 1 ||
      parsed.leverCompareReturn === 2
        ? parsed.leverCompareReturn
        : 1,
    leverSnapshot:
      parsed.leverSnapshot &&
      typeof parsed.leverSnapshot === 'object' &&
      typeof parsed.leverSnapshot.monthlySavings === 'number' &&
      Number.isFinite(parsed.leverSnapshot.monthlySavings) &&
      typeof parsed.leverSnapshot.targetAge === 'number' &&
      Number.isFinite(parsed.leverSnapshot.targetAge) &&
      typeof parsed.leverSnapshot.projectionYears === 'number' &&
      Number.isFinite(parsed.leverSnapshot.projectionYears) &&
      typeof parsed.leverSnapshot.projectionUseCustom === 'boolean'
        ? {
            monthlySavings: Math.max(0, parsed.leverSnapshot.monthlySavings),
            targetAge: clamp(Math.round(parsed.leverSnapshot.targetAge), 18, 100),
            projectionYears: clamp(Math.round(parsed.leverSnapshot.projectionYears), 5, 45),
            projectionUseCustom: parsed.leverSnapshot.projectionUseCustom,
          }
        : null,
    allocSnapshotA:
      parsed.allocSnapshotA && typeof parsed.allocSnapshotA === 'object'
        ? migrateAllocNumbers(
            parsed.allocSnapshotA as Record<string, unknown>,
            DEFAULT_STATE.planAlloc
          )
        : null,
    allocMaxPainPct:
      typeof parsed.allocMaxPainPct === 'number' && Number.isFinite(parsed.allocMaxPainPct)
        ? clamp(Math.round(parsed.allocMaxPainPct), 10, 45)
        : 25,
    allocImplementMode:
      parsed.allocImplementMode === 'lump' || parsed.allocImplementMode === 'dca'
        ? parsed.allocImplementMode
        : 'dca',
    allocApplyUndoSnapshot:
      parsed.allocApplyUndoSnapshot &&
      typeof parsed.allocApplyUndoSnapshot === 'object' &&
      Array.isArray(parsed.allocApplyUndoSnapshot.wealthItems) &&
      parsed.allocApplyUndoSnapshot.planAlloc &&
      typeof parsed.allocApplyUndoSnapshot.startCapital === 'number' &&
      Number.isFinite(parsed.allocApplyUndoSnapshot.startCapital)
        ? {
            wealthItems: parsed.allocApplyUndoSnapshot.wealthItems.map((it: WealthItem) =>
              migrateWealthItem(it)
            ),
            planAlloc: migrateAllocNumbers(
              parsed.allocApplyUndoSnapshot.planAlloc as Record<string, unknown>,
              DEFAULT_STATE.planAlloc
            ),
            startCapital: Math.max(0, parsed.allocApplyUndoSnapshot.startCapital),
          }
        : null,
    challengeExtraSavings:
      typeof parsed.challengeExtraSavings === 'number' &&
      Number.isFinite(parsed.challengeExtraSavings)
        ? clamp(parsed.challengeExtraSavings, 0, 300)
        : 0,
    savingsEscalationPct:
      typeof parsed.savingsEscalationPct === 'number' &&
      Number.isFinite(parsed.savingsEscalationPct)
        ? clamp(parsed.savingsEscalationPct, 0, 5)
        : 0,
    manifestSigned:
      typeof parsed.manifestSigned === 'boolean' ? parsed.manifestSigned : false,
    manifestSignedDate:
      typeof parsed.manifestSignedDate === 'string' ? parsed.manifestSignedDate : '',
    ipsMaxStockPct:
      typeof parsed.ipsMaxStockPct === 'number' && Number.isFinite(parsed.ipsMaxStockPct)
        ? clamp(Math.round(parsed.ipsMaxStockPct), 10, 50)
        : 25,
    ipsMaxCryptoPct:
      typeof parsed.ipsMaxCryptoPct === 'number' && Number.isFinite(parsed.ipsMaxCryptoPct)
        ? clamp(Math.round(parsed.ipsMaxCryptoPct), 0, 30)
        : 5,
    ipsRebalanceBandPct:
      typeof parsed.ipsRebalanceBandPct === 'number' &&
      Number.isFinite(parsed.ipsRebalanceBandPct)
        ? clamp(Math.round(parsed.ipsRebalanceBandPct), 1, 25)
        : 5,
    ipsRebalanceCadence:
      parsed.ipsRebalanceCadence === 'halfyear' || parsed.ipsRebalanceCadence === 'yearly'
        ? parsed.ipsRebalanceCadence
        : 'yearly',
    ipsCoolDownHours:
      parsed.ipsCoolDownHours === 24 || parsed.ipsCoolDownHours === 72
        ? parsed.ipsCoolDownHours
        : 72,
    ipsBrokerNote:
      typeof parsed.ipsBrokerNote === 'string' ? parsed.ipsBrokerNote : '',
    auditHistory: sanitizeAuditHistory(parsed.auditHistory),
    decisionLog: sanitizeDecisionLog(parsed.decisionLog),
    kostenChallengeItems: Array.isArray(parsed.kostenChallengeItems)
      ? DEFAULT_KOSTEN_CHALLENGE.map((def) => {
          const found = parsed.kostenChallengeItems?.find((it) => it && it.id === def.id);
          if (!found) return def;
          return {
            id: def.id,
            enabled: typeof found.enabled === 'boolean' ? found.enabled : def.enabled,
            amount:
              typeof found.amount === 'number' && Number.isFinite(found.amount)
                ? clamp(found.amount, 0, 250)
                : def.amount,
          };
        })
      : DEFAULT_KOSTEN_CHALLENGE,
    costPresets:
      typeof parsed.costPresets === 'string' ? parsed.costPresets : 'auswaerts',
    costReturnBasis:
      parsed.costReturnBasis === 'invested' ||
      parsed.costReturnBasis === 'world7' ||
      parsed.costReturnBasis === 'total' ||
      parsed.costReturnBasis === 'manual'
        ? parsed.costReturnBasis
        : 'invested',
    costCompareMode:
      parsed.costCompareMode === 'bank-fonds' ||
      parsed.costCompareMode === 'rentenpolice' ||
      parsed.costCompareMode === 'vermoegensverwaltung' ||
      parsed.costCompareMode === 'direktbank'
        ? parsed.costCompareMode
        : 'bank-fonds',
    costStartMode:
      parsed.costStartMode === 'invested' ||
      parsed.costStartMode === 'total' ||
      parsed.costStartMode === 'custom'
        ? parsed.costStartMode
        : 'invested',
    costShowReal:
      typeof parsed.costShowReal === 'boolean' ? parsed.costShowReal : false,
    costShowTdDetails:
      typeof parsed.costShowTdDetails === 'boolean' ? parsed.costShowTdDetails : false,
    costFeeUnit:
      parsed.costFeeUnit === 'euro' || parsed.costFeeUnit === 'percent'
        ? parsed.costFeeUnit
        : 'percent',
    costSpreadPercent:
      typeof parsed.costSpreadPercent === 'number' &&
      Number.isFinite(parsed.costSpreadPercent)
        ? clamp(parsed.costSpreadPercent, 0, 2)
        : 0.05,
    costOrderFeeEuro:
      typeof parsed.costOrderFeeEuro === 'number' &&
      Number.isFinite(parsed.costOrderFeeEuro)
        ? clamp(parsed.costOrderFeeEuro, 0, 250)
        : 1.5,
    costTrackingDiff:
      typeof parsed.costTrackingDiff === 'number' &&
      Number.isFinite(parsed.costTrackingDiff)
        ? clamp(parsed.costTrackingDiff, -0.5, 0.8)
        : typeof parsed.costTdAdjustment === 'number' &&
            Number.isFinite(parsed.costTdAdjustment)
          ? clamp(parsed.costTdAdjustment, -0.5, 0.8)
          : 0,
    costTdAdjustment:
      typeof parsed.costTdAdjustment === 'number' &&
      Number.isFinite(parsed.costTdAdjustment)
        ? clamp(parsed.costTdAdjustment, -0.5, 0.8)
        : 0,
    costDepotFeeAnnual:
      typeof parsed.costDepotFeeAnnual === 'number' &&
      Number.isFinite(parsed.costDepotFeeAnnual)
        ? clamp(parsed.costDepotFeeAnnual, 0, 5000)
        : 0,
    costOrderFeePercent:
      typeof parsed.costOrderFeePercent === 'number' &&
      Number.isFinite(parsed.costOrderFeePercent)
        ? clamp(parsed.costOrderFeePercent, 0, 5)
        : 0,
    subscriptionsList: Array.isArray(parsed.subscriptionsList)
      ? parsed.subscriptionsList
          .filter(
            (sub): sub is SubscriptionItem =>
              Boolean(sub) &&
              typeof sub.id === 'string' &&
              typeof sub.name === 'string' &&
              typeof sub.amount === 'number' &&
              Number.isFinite(sub.amount) &&
              (sub.rhythm === 'monthly' ||
                sub.rhythm === 'quarterly' ||
                sub.rhythm === 'yearly') &&
              (sub.category === 'Abos' ||
                sub.category === 'Handy/Internet' ||
                sub.category === 'Wohnen/Strom' ||
                sub.category === 'Versicherung' ||
                sub.category === 'Mobilität' ||
                sub.category === 'Konto/Bank' ||
                sub.category === 'Sonstiges') &&
              (sub.status === 'keep' || sub.status === 'review')
          )
          .map((sub) => ({
            ...sub,
            billingCycle: sub.billingCycle ?? sub.rhythm,
            noticePeriodMonths:
              typeof sub.noticePeriodMonths === 'number' &&
              Number.isFinite(sub.noticePeriodMonths)
                ? sub.noticePeriodMonths
                : 0,
            annualReserveHint:
              typeof sub.annualReserveHint === 'boolean'
                ? sub.annualReserveHint
                : sub.rhythm !== 'monthly',
          }))
      : [],
    challengeEnabled:
      typeof parsed.challengeEnabled === 'boolean' ? parsed.challengeEnabled : true,
    challengeSourceLabel:
      parsed.challengeSourceLabel === 'beispiel' ||
      parsed.challengeSourceLabel === 'inventar' ||
      parsed.challengeSourceLabel === 'manuell'
        ? parsed.challengeSourceLabel
        : 'beispiel',
    switchCurrentValue:
      typeof parsed.switchCurrentValue === 'number' &&
      Number.isFinite(parsed.switchCurrentValue)
        ? clamp(parsed.switchCurrentValue, 0, 10_000_000)
        : 15000,
    switchUnrealizedGain:
      typeof parsed.switchUnrealizedGain === 'number' &&
      Number.isFinite(parsed.switchUnrealizedGain)
        ? clamp(parsed.switchUnrealizedGain, 0, 10_000_000)
        : 4000,
    switchOldFee:
      typeof parsed.switchOldFee === 'number' && Number.isFinite(parsed.switchOldFee)
        ? clamp(parsed.switchOldFee, 0, 5)
        : 1.7,
    switchNewFee:
      typeof parsed.switchNewFee === 'number' && Number.isFinite(parsed.switchNewFee)
        ? clamp(parsed.switchNewFee, 0, 3)
        : 0.2,
    switchExpectedReturn:
      typeof parsed.switchExpectedReturn === 'number' &&
      Number.isFinite(parsed.switchExpectedReturn)
        ? clamp(parsed.switchExpectedReturn, 1, 12)
        : 7.0,
    switchFreeAllowance:
      typeof parsed.switchFreeAllowance === 'number' &&
      Number.isFinite(parsed.switchFreeAllowance)
        ? clamp(parsed.switchFreeAllowance, 0, 2000)
        : 0,
    switchHorizon:
      typeof parsed.switchHorizon === 'number' && Number.isFinite(parsed.switchHorizon)
        ? clamp(parsed.switchHorizon, 5, 30)
        : 20,
    oppMode:
      parsed.oppMode === 'monthly' || parsed.oppMode === 'once'
        ? parsed.oppMode
        : 'monthly',
    oppOnceAmount:
      typeof parsed.oppOnceAmount === 'number' && Number.isFinite(parsed.oppOnceAmount)
        ? clamp(parsed.oppOnceAmount, 500, 50_000)
        : 20000,
    orderCompassChecked:
      parsed.orderCompassChecked && typeof parsed.orderCompassChecked === 'object'
        ? { ...parsed.orderCompassChecked }
        : {},
    previousMonthlySavings:
      typeof parsed.previousMonthlySavings === 'number' &&
      Number.isFinite(parsed.previousMonthlySavings)
        ? parsed.previousMonthlySavings
        : null,
    lifeEvents: Array.isArray(parsed.lifeEvents)
      ? parsed.lifeEvents
          .filter(
            (ev): ev is LifeEvent =>
              Boolean(ev) &&
              typeof ev.id === 'string' &&
              typeof ev.title === 'string' &&
              (ev.type === 'savingsDelta' || ev.type === 'pause' || ev.type === 'lumpSum') &&
              typeof ev.startAge === 'number' &&
              Number.isFinite(ev.startAge) &&
              typeof ev.amount === 'number' &&
              Number.isFinite(ev.amount) &&
              (ev.durationMonths === undefined ||
                ev.durationMonths === null ||
                (typeof ev.durationMonths === 'number' &&
                  Number.isFinite(ev.durationMonths))) &&
              typeof ev.enabled === 'boolean'
          )
          .map((ev) => {
            const rawDur =
              typeof ev.durationMonths === 'number' && Number.isFinite(ev.durationMonths)
                ? ev.durationMonths
                : 0;
            const isLegacySalary =
              ev.type === 'savingsDelta' &&
              (ev.id === 'ev-salary' || ev.title.toLowerCase().includes('gehaltssprung')) &&
              rawDur <= 1;
            return {
              ...ev,
              startMonth:
                typeof ev.startMonth === 'number' && Number.isFinite(ev.startMonth)
                  ? clamp(Math.round(ev.startMonth), 0, 11)
                  : 0,
              durationMonths:
                isLegacySalary || (ev.type === 'savingsDelta' && rawDur <= 1)
                  ? 0
                  : Math.max(0, Math.round(rawDur)),
              note: typeof ev.note === 'string' ? ev.note : undefined,
              category: typeof ev.category === 'string' ? ev.category : undefined,
            };
          })
      : DEFAULT_LIFE_EVENTS,
    lifeShowRealValue:
      typeof parsed.lifeShowRealValue === 'boolean' ? parsed.lifeShowRealValue : false,
    lifeSavingsDynamicPct:
      typeof parsed.lifeSavingsDynamicPct === 'number' &&
      Number.isFinite(parsed.lifeSavingsDynamicPct)
        ? clamp(parsed.lifeSavingsDynamicPct, 0, 5)
        : 0,
    lifeChartZoom: parsed.lifeChartZoom === '10y' ? '10y' : 'full',
    lifeGoals: Array.isArray(parsed.lifeGoals)
      ? parsed.lifeGoals.filter(
          (g): g is LifeGoal =>
            Boolean(g) &&
            typeof g.id === 'string' &&
            typeof g.name === 'string' &&
            typeof g.targetEuro === 'number' &&
            Number.isFinite(g.targetEuro) &&
            typeof g.targetYear === 'number' &&
            Number.isFinite(g.targetYear)
        )
      : DEFAULT_LIFE_GOALS,
    goalFundingMode:
      parsed.goalFundingMode === 'savings' || parsed.goalFundingMode === 'split'
        ? parsed.goalFundingMode
        : 'budget',
    goalSortBy: parsed.goalSortBy === 'year' ? 'year' : 'priority',
    goalLinkedEventIds:
      parsed.goalLinkedEventIds &&
      typeof parsed.goalLinkedEventIds === 'object' &&
      !Array.isArray(parsed.goalLinkedEventIds)
        ? (parsed.goalLinkedEventIds as Record<string, string>)
        : {},
    sabbaticalMonthlyNeed:
      typeof parsed.sabbaticalMonthlyNeed === 'number' &&
      Number.isFinite(parsed.sabbaticalMonthlyNeed)
        ? Math.max(0, parsed.sabbaticalMonthlyNeed)
        : undefined,
    sabbaticalMonths:
      typeof parsed.sabbaticalMonths === 'number' && Number.isFinite(parsed.sabbaticalMonths)
        ? clamp(Math.round(parsed.sabbaticalMonths), 1, 24)
        : 6,
    sabbaticalExtraInsurance:
      typeof parsed.sabbaticalExtraInsurance === 'number' &&
      Number.isFinite(parsed.sabbaticalExtraInsurance)
        ? Math.max(0, parsed.sabbaticalExtraInsurance)
        : 250,
    sabbaticalBufferPct:
      typeof parsed.sabbaticalBufferPct === 'number' &&
      Number.isFinite(parsed.sabbaticalBufferPct)
        ? clamp(parsed.sabbaticalBufferPct, 0, 30)
        : 10,
    sabLivingMonthly:
      typeof parsed.sabLivingMonthly === 'number' && Number.isFinite(parsed.sabLivingMonthly)
        ? Math.max(0, parsed.sabLivingMonthly)
        : 500,
    sabOneTimeTravel:
      typeof parsed.sabOneTimeTravel === 'number' && Number.isFinite(parsed.sabOneTimeTravel)
        ? Math.max(0, parsed.sabOneTimeTravel)
        : 2500,
    sabInsuranceMode:
      parsed.sabInsuranceMode === 'zeitwert' || parsed.sabInsuranceMode === 'oneMonth'
        ? parsed.sabInsuranceMode
        : 'voluntary',
    sabInsuranceMonthly:
      typeof parsed.sabInsuranceMonthly === 'number' &&
      Number.isFinite(parsed.sabInsuranceMonthly)
        ? Math.max(0, parsed.sabInsuranceMonthly)
        : 260,
    sabInsuranceAllMonths: parsed.sabInsuranceAllMonths === true,
    sabExistingSavings:
      typeof parsed.sabExistingSavings === 'number' && Number.isFinite(parsed.sabExistingSavings)
        ? Math.max(0, parsed.sabExistingSavings)
        : 0,
    sabMonthlyIncomeOffset:
      typeof parsed.sabMonthlyIncomeOffset === 'number' &&
      Number.isFinite(parsed.sabMonthlyIncomeOffset)
        ? Math.max(0, parsed.sabMonthlyIncomeOffset)
        : 0,
    sabReturnRate:
      typeof parsed.sabReturnRate === 'number' && Number.isFinite(parsed.sabReturnRate)
        ? clamp(parsed.sabReturnRate, 0, 8)
        : 1.5,
    sabStartInYears:
      typeof parsed.sabStartInYears === 'number' && Number.isFinite(parsed.sabStartInYears)
        ? clamp(Math.round(parsed.sabStartInYears), 0, 15)
        : 4,
    partTimeMonthlyNet:
      typeof parsed.partTimeMonthlyNet === 'number' &&
      Number.isFinite(parsed.partTimeMonthlyNet)
        ? Math.max(0, parsed.partTimeMonthlyNet)
        : undefined,
    partTimeReductionPct:
      typeof parsed.partTimeReductionPct === 'number' &&
      Number.isFinite(parsed.partTimeReductionPct)
        ? clamp(parsed.partTimeReductionPct, 50, 95)
        : 80,
    partTimeExtraSaveLoss:
      typeof parsed.partTimeExtraSaveLoss === 'number' &&
      Number.isFinite(parsed.partTimeExtraSaveLoss)
        ? clamp(parsed.partTimeExtraSaveLoss, 0, 50)
        : 15,
    ptTargetPct:
      typeof parsed.ptTargetPct === 'number' && Number.isFinite(parsed.ptTargetPct)
        ? clamp(Math.round(parsed.ptTargetPct), 40, 99)
        : 80,
    ptNetLossPct:
      typeof parsed.ptNetLossPct === 'number' && Number.isFinite(parsed.ptNetLossPct)
        ? clamp(Math.round(parsed.ptNetLossPct), 5, 40)
        : 15,
    ptStartAge:
      typeof parsed.ptStartAge === 'number' && Number.isFinite(parsed.ptStartAge)
        ? Math.round(parsed.ptStartAge)
        : undefined,
    ptDurationYears:
      typeof parsed.ptDurationYears === 'number' && Number.isFinite(parsed.ptDurationYears)
        ? clamp(Math.round(parsed.ptDurationYears), 0, 30)
        : 0,
    ptFundingSplitMode:
      parsed.ptFundingSplitMode === 'split' || parsed.ptFundingSplitMode === 'everyday'
        ? parsed.ptFundingSplitMode
        : 'savings',
    ptCustomHoursWeek:
      typeof parsed.ptCustomHoursWeek === 'number' && Number.isFinite(parsed.ptCustomHoursWeek)
        ? clamp(parsed.ptCustomHoursWeek, 35, 42)
        : 40,
    rentVsBuy:
      parsed.rentVsBuy && typeof parsed.rentVsBuy === 'object'
        ? {
            ...DEFAULT_RENT_VS_BUY,
            ...parsed.rentVsBuy,
            interestRatePct:
              typeof parsed.rentVsBuy.interestRatePct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.interestRatePct) &&
              Math.abs(parsed.rentVsBuy.interestRatePct - 3.5) > 0.001
                ? parsed.rentVsBuy.interestRatePct
                : DEFAULT_RENT_VS_BUY.interestRatePct,
            etfReturnPct:
              typeof parsed.rentVsBuy.etfReturnPct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.etfReturnPct) &&
              Math.abs(parsed.rentVsBuy.etfReturnPct - 5.86) > 0.001
                ? parsed.rentVsBuy.etfReturnPct
                : DEFAULT_RENT_VS_BUY.etfReturnPct,
            rvbState:
              typeof parsed.rentVsBuy.rvbState === 'string'
                ? parsed.rentVsBuy.rvbState
                : DEFAULT_RENT_VS_BUY.rvbState,
            rvbIncludeBroker:
              typeof parsed.rentVsBuy.rvbIncludeBroker === 'boolean'
                ? parsed.rentVsBuy.rvbIncludeBroker
                : DEFAULT_RENT_VS_BUY.rvbIncludeBroker,
            rvbFixedYears:
              typeof parsed.rentVsBuy.rvbFixedYears === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbFixedYears)
                ? parsed.rentVsBuy.rvbFixedYears
                : DEFAULT_RENT_VS_BUY.rvbFixedYears,
            rvbFollowupRate:
              typeof parsed.rentVsBuy.rvbFollowupRate === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbFollowupRate)
                ? parsed.rentVsBuy.rvbFollowupRate
                : DEFAULT_RENT_VS_BUY.rvbFollowupRate,
            rvbExtraRepaymentPct:
              typeof parsed.rentVsBuy.rvbExtraRepaymentPct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbExtraRepaymentPct)
                ? clamp(parsed.rentVsBuy.rvbExtraRepaymentPct, 0, 5)
                : DEFAULT_RENT_VS_BUY.rvbExtraRepaymentPct,
            rvbIncludeTaxes:
              typeof parsed.rentVsBuy.rvbIncludeTaxes === 'boolean'
                ? parsed.rentVsBuy.rvbIncludeTaxes
                : DEFAULT_RENT_VS_BUY.rvbIncludeTaxes,
            rvbSellingCostPct:
              typeof parsed.rentVsBuy.rvbSellingCostPct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbSellingCostPct)
                ? parsed.rentVsBuy.rvbSellingCostPct
                : DEFAULT_RENT_VS_BUY.rvbSellingCostPct,
            rvbAreaSqm:
              typeof parsed.rentVsBuy.rvbAreaSqm === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbAreaSqm)
                ? clamp(Math.round(parsed.rentVsBuy.rvbAreaSqm), 20, 500)
                : DEFAULT_RENT_VS_BUY.rvbAreaSqm,
            rvbMonthlyMaintenanceMode:
              parsed.rentVsBuy.rvbMonthlyMaintenanceMode === 'manual' ||
              parsed.rentVsBuy.rvbMonthlyMaintenanceMode === 'sqm' ||
              parsed.rentVsBuy.rvbMonthlyMaintenanceMode === 'pct'
                ? parsed.rentVsBuy.rvbMonthlyMaintenanceMode
                : DEFAULT_RENT_VS_BUY.rvbMonthlyMaintenanceMode,
            rvbReturnBasis:
              parsed.rentVsBuy.rvbReturnBasis === 'invested' ||
              parsed.rentVsBuy.rvbReturnBasis === 'world7' ||
              parsed.rentVsBuy.rvbReturnBasis === 'total' ||
              parsed.rentVsBuy.rvbReturnBasis === 'custom'
                ? parsed.rentVsBuy.rvbReturnBasis
                : DEFAULT_RENT_VS_BUY.rvbReturnBasis,
            rvbShowRealValue:
              typeof parsed.rentVsBuy.rvbShowRealValue === 'boolean'
                ? parsed.rentVsBuy.rvbShowRealValue
                : DEFAULT_RENT_VS_BUY.rvbShowRealValue,
            rvbIncludeLandlordCosts:
              typeof parsed.rentVsBuy.rvbIncludeLandlordCosts === 'boolean'
                ? parsed.rentVsBuy.rvbIncludeLandlordCosts
                : DEFAULT_RENT_VS_BUY.rvbIncludeLandlordCosts,
            rvbFromDepot:
              typeof parsed.rentVsBuy.rvbFromDepot === 'boolean'
                ? parsed.rentVsBuy.rvbFromDepot
                : false,
            rvbDepotGainSharePct:
              typeof parsed.rentVsBuy.rvbDepotGainSharePct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbDepotGainSharePct)
                ? clamp(parsed.rentVsBuy.rvbDepotGainSharePct, 0, 100)
                : 35,
            rvbFreeTaxAllowance:
              typeof parsed.rentVsBuy.rvbFreeTaxAllowance === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbFreeTaxAllowance)
                ? clamp(parsed.rentVsBuy.rvbFreeTaxAllowance, 0, 2000)
                : 0,
            rvbTaxMix:
              parsed.rentVsBuy.rvbTaxMix && typeof parsed.rentVsBuy.rvbTaxMix === 'object'
                ? {
                    etfPct:
                      typeof parsed.rentVsBuy.rvbTaxMix.etfPct === 'number' &&
                      Number.isFinite(parsed.rentVsBuy.rvbTaxMix.etfPct)
                        ? Math.max(0, parsed.rentVsBuy.rvbTaxMix.etfPct)
                        : 67,
                    mixedFundPct:
                      typeof parsed.rentVsBuy.rvbTaxMix.mixedFundPct === 'number' &&
                      Number.isFinite(parsed.rentVsBuy.rvbTaxMix.mixedFundPct)
                        ? Math.max(0, parsed.rentVsBuy.rvbTaxMix.mixedFundPct)
                        : 0,
                    stockPct:
                      typeof parsed.rentVsBuy.rvbTaxMix.stockPct === 'number' &&
                      Number.isFinite(parsed.rentVsBuy.rvbTaxMix.stockPct)
                        ? Math.max(0, parsed.rentVsBuy.rvbTaxMix.stockPct)
                        : 20,
                    cryptoTaxFreePct:
                      typeof parsed.rentVsBuy.rvbTaxMix.cryptoTaxFreePct === 'number' &&
                      Number.isFinite(parsed.rentVsBuy.rvbTaxMix.cryptoTaxFreePct)
                        ? Math.max(0, parsed.rentVsBuy.rvbTaxMix.cryptoTaxFreePct)
                        : 13,
                    metalTaxFreePct:
                      typeof parsed.rentVsBuy.rvbTaxMix.metalTaxFreePct === 'number' &&
                      Number.isFinite(parsed.rentVsBuy.rvbTaxMix.metalTaxFreePct)
                        ? Math.max(0, parsed.rentVsBuy.rvbTaxMix.metalTaxFreePct)
                        : 0,
                    churchTaxPct:
                      parsed.rentVsBuy.rvbTaxMix.churchTaxPct === 8 ||
                      parsed.rentVsBuy.rvbTaxMix.churchTaxPct === 9
                        ? parsed.rentVsBuy.rvbTaxMix.churchTaxPct
                        : 0,
                  }
                : DEFAULT_RENT_VS_BUY.rvbTaxMix,
            rvbEnableGrannyFlat:
              typeof parsed.rentVsBuy.rvbEnableGrannyFlat === 'boolean'
                ? parsed.rentVsBuy.rvbEnableGrannyFlat
                : false,
            rvbElwAreaSqm:
              typeof parsed.rentVsBuy.rvbElwAreaSqm === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwAreaSqm)
                ? clamp(Math.round(parsed.rentVsBuy.rvbElwAreaSqm), 15, 400)
                : 55,
            rvbElwTotalAreaSqm:
              typeof parsed.rentVsBuy.rvbElwTotalAreaSqm === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwTotalAreaSqm)
                ? clamp(Math.round(parsed.rentVsBuy.rvbElwTotalAreaSqm), 50, 600)
                : 180,
            rvbElwRentMonthly:
              typeof parsed.rentVsBuy.rvbElwRentMonthly === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwRentMonthly)
                ? Math.max(0, parsed.rentVsBuy.rvbElwRentMonthly)
                : 650,
            rvbElwVacancyPct:
              typeof parsed.rentVsBuy.rvbElwVacancyPct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwVacancyPct)
                ? clamp(parsed.rentVsBuy.rvbElwVacancyPct, 0, 30)
                : 3,
            rvbElwBuildingSharePct:
              typeof parsed.rentVsBuy.rvbElwBuildingSharePct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwBuildingSharePct)
                ? clamp(parsed.rentVsBuy.rvbElwBuildingSharePct, 20, 95)
                : 75,
            rvbElwAfaPct:
              typeof parsed.rentVsBuy.rvbElwAfaPct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwAfaPct)
                ? clamp(parsed.rentVsBuy.rvbElwAfaPct, 0, 10)
                : 2.0,
            rvbElwPersonalTaxPct:
              typeof parsed.rentVsBuy.rvbElwPersonalTaxPct === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbElwPersonalTaxPct)
                ? clamp(parsed.rentVsBuy.rvbElwPersonalTaxPct, 14, 45)
                : 35,
            rvbMatrixStepPct:
              parsed.rentVsBuy.rvbMatrixStepPct === 2 ? 2 : 1,
            rvbRenovationBudget:
              typeof parsed.rentVsBuy.rvbRenovationBudget === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbRenovationBudget)
                ? Math.max(0, parsed.rentVsBuy.rvbRenovationBudget)
                : 0,
            rvbPropertyTaxMonthly:
              typeof parsed.rentVsBuy.rvbPropertyTaxMonthly === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbPropertyTaxMonthly)
                ? Math.max(0, parsed.rentVsBuy.rvbPropertyTaxMonthly)
                : 0,
            rvbWegAdminMonthly:
              typeof parsed.rentVsBuy.rvbWegAdminMonthly === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbWegAdminMonthly)
                ? Math.max(0, parsed.rentVsBuy.rvbWegAdminMonthly)
                : 0,
            rvbEnableKfw: parsed.rentVsBuy.rvbEnableKfw === true,
            rvbKfwProgram:
              parsed.rentVsBuy.rvbKfwProgram === '297' ||
              parsed.rentVsBuy.rvbKfwProgram === '300' ||
              parsed.rentVsBuy.rvbKfwProgram === '308'
                ? parsed.rentVsBuy.rvbKfwProgram
                : '124',
            rvbKfwAmount:
              typeof parsed.rentVsBuy.rvbKfwAmount === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbKfwAmount)
                ? Math.max(0, parsed.rentVsBuy.rvbKfwAmount)
                : 100000,
            rvbKfwRate:
              typeof parsed.rentVsBuy.rvbKfwRate === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbKfwRate)
                ? clamp(parsed.rentVsBuy.rvbKfwRate, 0, 8)
                : 1.5,
            rvbKfwFixedYears:
              typeof parsed.rentVsBuy.rvbKfwFixedYears === 'number' &&
              Number.isFinite(parsed.rentVsBuy.rvbKfwFixedYears)
                ? clamp(Math.round(parsed.rentVsBuy.rvbKfwFixedYears), 5, 20)
                : 10,
            rvbLoanType:
              parsed.rentVsBuy.rvbLoanType === 'constant' ? 'constant' : 'fullPayoff',
          }
        : DEFAULT_RENT_VS_BUY,
    buyToLet:
      parsed.buyToLet && typeof parsed.buyToLet === 'object'
        ? {
            ...DEFAULT_BUY_TO_LET,
            ...parsed.buyToLet,
            btlPurchasePrice:
              typeof parsed.buyToLet.btlPurchasePrice === 'number' &&
              Number.isFinite(parsed.buyToLet.btlPurchasePrice)
                ? Math.max(0, parsed.buyToLet.btlPurchasePrice)
                : DEFAULT_BUY_TO_LET.btlPurchasePrice,
            btlAreaSqm:
              typeof parsed.buyToLet.btlAreaSqm === 'number' &&
              Number.isFinite(parsed.buyToLet.btlAreaSqm)
                ? clamp(Math.round(parsed.buyToLet.btlAreaSqm), 15, 500)
                : DEFAULT_BUY_TO_LET.btlAreaSqm,
            btlEquity:
              typeof parsed.buyToLet.btlEquity === 'number' &&
              Number.isFinite(parsed.buyToLet.btlEquity)
                ? Math.max(0, parsed.buyToLet.btlEquity)
                : DEFAULT_BUY_TO_LET.btlEquity,
            btlAfaPct:
              parsed.buyToLet.btlAfaPct === 2.5 ||
              parsed.buyToLet.btlAfaPct === 3.0 ||
              parsed.buyToLet.btlAfaPct === 5.0
                ? parsed.buyToLet.btlAfaPct
                : 2.0,
            btlAppreciationPct:
              parsed.buyToLet.btlAppreciationPct === 0 || parsed.buyToLet.btlAppreciationPct === 2
                ? parsed.buyToLet.btlAppreciationPct
                : 1,
            btlHorizonYears:
              parsed.buyToLet.btlHorizonYears === 15 || parsed.buyToLet.btlHorizonYears === 20
                ? parsed.buyToLet.btlHorizonYears
                : 10,
            btlIncludeNkInAfa:
              typeof parsed.buyToLet.btlIncludeNkInAfa === 'boolean'
                ? parsed.buyToLet.btlIncludeNkInAfa
                : true,
            btlIncludeExitTaxes:
              typeof parsed.buyToLet.btlIncludeExitTaxes === 'boolean'
                ? parsed.buyToLet.btlIncludeExitTaxes
                : true,
            btlSellingBrokerPct:
              typeof parsed.buyToLet.btlSellingBrokerPct === 'number' &&
              Number.isFinite(parsed.buyToLet.btlSellingBrokerPct)
                ? clamp(parsed.buyToLet.btlSellingBrokerPct, 0, 7.14)
                : 3.57,
            btlIncludeBankCheck:
              typeof parsed.buyToLet.btlIncludeBankCheck === 'boolean'
                ? parsed.buyToLet.btlIncludeBankCheck
                : true,
          }
        : DEFAULT_BUY_TO_LET,
    retirementConfig:
      parsed.retirementConfig && typeof parsed.retirementConfig === 'object'
        ? { ...DEFAULT_RETIREMENT_CONFIG, ...parsed.retirementConfig }
        : DEFAULT_RETIREMENT_CONFIG,
    retireSpendingToday:
      typeof parsed.retireSpendingToday === 'number' &&
      Number.isFinite(parsed.retireSpendingToday)
        ? clamp(Math.round(parsed.retireSpendingToday), 500, 25000)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.desiredMonthlyExpenses === 'number' &&
            Number.isFinite(parsed.retirementConfig.desiredMonthlyExpenses) &&
            parsed.retirementConfig.desiredMonthlyExpenses !== 2500
          ? clamp(Math.round(parsed.retirementConfig.desiredMonthlyExpenses), 500, 25000)
          : (() => {
              const net =
                typeof parsed.monthlyNet === 'number' && Number.isFinite(parsed.monthlyNet)
                  ? parsed.monthlyNet
                  : DEFAULT_STATE.monthlyNet;
              const sav =
                typeof parsed.monthlySavings === 'number' && Number.isFinite(parsed.monthlySavings)
                  ? parsed.monthlySavings
                  : DEFAULT_STATE.monthlySavings;
              const derived = Math.round(net - sav);
              return derived >= 500 ? clamp(derived, 500, 25000) : 2500;
            })(),
    retireBaristaIncome:
      typeof parsed.retireBaristaIncome === 'number' &&
      Number.isFinite(parsed.retireBaristaIncome)
        ? clamp(Math.round(parsed.retireBaristaIncome), 0, 10000)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.baristaIncome === 'number' &&
            Number.isFinite(parsed.retirementConfig.baristaIncome)
          ? clamp(Math.round(parsed.retirementConfig.baristaIncome), 0, 10000)
          : 1000,
    retireSwrPct:
      typeof parsed.retireSwrPct === 'number' && Number.isFinite(parsed.retireSwrPct)
        ? clamp(Math.round(parsed.retireSwrPct * 10) / 10, 2.5, 5.0)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.swrPct === 'number' &&
            Number.isFinite(parsed.retirementConfig.swrPct)
          ? clamp(Math.round(parsed.retirementConfig.swrPct * 10) / 10, 2.5, 5.0)
          : 3.5,
    retireUseInflation:
      typeof parsed.retireUseInflation === 'boolean' ? parsed.retireUseInflation : true,
    retireInflationPct:
      typeof parsed.retireInflationPct === 'number' &&
      Number.isFinite(parsed.retireInflationPct)
        ? clamp(Math.round(parsed.retireInflationPct * 10) / 10, 0, 6)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.inflationPct === 'number' &&
            Number.isFinite(parsed.retirementConfig.inflationPct)
          ? clamp(Math.round(parsed.retirementConfig.inflationPct * 10) / 10, 0, 6)
          : 2.0,
    retireIncludeHealthInsurance:
      typeof parsed.retireIncludeHealthInsurance === 'boolean'
        ? parsed.retireIncludeHealthInsurance
        : false,
    retireHealthInsuranceMonthly:
      typeof parsed.retireHealthInsuranceMonthly === 'number' &&
      Number.isFinite(parsed.retireHealthInsuranceMonthly)
        ? clamp(Math.round(parsed.retireHealthInsuranceMonthly), 0, 2500)
        : 250,
    retirePensionAge:
      typeof parsed.retirePensionAge === 'number' &&
      Number.isFinite(parsed.retirePensionAge)
        ? clamp(Math.round(parsed.retirePensionAge), 63, 69)
        : 67,
    retireExitAge:
      typeof parsed.retireExitAge === 'number' && Number.isFinite(parsed.retireExitAge)
        ? clamp(Math.round(parsed.retireExitAge), 25, 69)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.retirementAge === 'number' &&
            Number.isFinite(parsed.retirementConfig.retirementAge)
          ? clamp(Math.round(parsed.retirementConfig.retirementAge), 25, 69)
          : 67,
    retirePensionNetToday:
      typeof parsed.retirePensionNetToday === 'number' &&
      Number.isFinite(parsed.retirePensionNetToday)
        ? clamp(Math.round(parsed.retirePensionNetToday), 0, 15000)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.statutoryPensionToday === 'number' &&
            Number.isFinite(parsed.retirementConfig.statutoryPensionToday)
          ? clamp(Math.round(parsed.retirementConfig.statutoryPensionToday), 0, 15000)
          : 1400,
    retireOtherIncomeToday:
      typeof parsed.retireOtherIncomeToday === 'number' &&
      Number.isFinite(parsed.retireOtherIncomeToday)
        ? clamp(Math.round(parsed.retireOtherIncomeToday), 0, 15000)
        : 0,
    retirePlanMode:
      parsed.retirePlanMode === 'deplete' || parsed.retirePlanMode === 'preserve'
        ? parsed.retirePlanMode
        : 'preserve',
    retireEndAge:
      typeof parsed.retireEndAge === 'number' && Number.isFinite(parsed.retireEndAge)
        ? clamp(Math.round(parsed.retireEndAge), 85, 100)
        : 95,
    retireCreditPensionInFire:
      typeof parsed.retireCreditPensionInFire === 'boolean'
        ? parsed.retireCreditPensionInFire
        : false,
    bucketCashYears:
      typeof parsed.bucketCashYears === 'number' &&
      Number.isFinite(parsed.bucketCashYears)
        ? clamp(Math.round(parsed.bucketCashYears), 0, 4)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.bucket1Years === 'number' &&
            Number.isFinite(parsed.retirementConfig.bucket1Years)
          ? clamp(Math.round(parsed.retirementConfig.bucket1Years), 0, 4)
          : 2,
    bucketReserveYears:
      typeof parsed.bucketReserveYears === 'number' &&
      Number.isFinite(parsed.bucketReserveYears)
        ? clamp(Math.round(parsed.bucketReserveYears), 0, 6)
        : parsed.retirementConfig &&
            typeof parsed.retirementConfig.bucket2Years === 'number' &&
            Number.isFinite(parsed.retirementConfig.bucket2Years)
          ? clamp(Math.round(parsed.retirementConfig.bucket2Years), 0, 6)
          : 4,
    bucketRefillRule:
      parsed.bucketRefillRule === 'upYear' ||
      parsed.bucketRefillRule === 'annual' ||
      parsed.bucketRefillRule === 'depleted'
        ? parsed.bucketRefillRule
        : 'upYear',
    wdCapitalSource:
      parsed.wdCapitalSource === 'target' ||
      parsed.wdCapitalSource === 'fullFire' ||
      parsed.wdCapitalSource === 'gapCapital'
        ? parsed.wdCapitalSource
        : 'target',
    wdReturnSource:
      parsed.wdReturnSource === 'fundament' ||
      parsed.wdReturnSource === 'world7' ||
      parsed.wdReturnSource === 'cautious5'
        ? parsed.wdReturnSource
        : 'fundament',
    wdSwrPct:
      typeof parsed.wdSwrPct === 'number' && Number.isFinite(parsed.wdSwrPct)
        ? clamp(Math.round(parsed.wdSwrPct * 10) / 10, 2.5, 6.0)
        : typeof parsed.retireSwrPct === 'number' &&
            Number.isFinite(parsed.retireSwrPct)
          ? clamp(Math.round(parsed.retireSwrPct * 10) / 10, 2.5, 6.0)
          : 3.5,
    wdDurationYears:
      parsed.wdDurationYears === 20 ||
      parsed.wdDurationYears === 30 ||
      parsed.wdDurationYears === 40 ||
      parsed.wdDurationYears === 50
        ? parsed.wdDurationYears
        : 30,
    wdStrategy:
      parsed.wdStrategy === 'fixed' ||
      parsed.wdStrategy === 'guardrails' ||
      parsed.wdStrategy === 'vpw'
        ? parsed.wdStrategy
        : 'fixed',
    wdUseBuckets:
      typeof parsed.wdUseBuckets === 'boolean' ? parsed.wdUseBuckets : false,
    wdUseInflation:
      typeof parsed.wdUseInflation === 'boolean' ? parsed.wdUseInflation : true,
    wdSpendingSmile:
      typeof parsed.wdSpendingSmile === 'boolean'
        ? parsed.wdSpendingSmile
        : false,
    wdCrashYear:
      typeof parsed.wdCrashYear === 'number' &&
      Number.isFinite(parsed.wdCrashYear)
        ? clamp(Math.round(parsed.wdCrashYear), 1, 48)
        : 1,
    wdCrashDropPct:
      parsed.wdCrashDropPct === 20 ||
      parsed.wdCrashDropPct === 30 ||
      parsed.wdCrashDropPct === 40
        ? parsed.wdCrashDropPct
        : 30,
    wdChartView:
      parsed.wdChartView === 'timing' ||
      parsed.wdChartView === 'strategies' ||
      parsed.wdChartView === 'payouts'
        ? parsed.wdChartView
        : 'timing',
    wdShowReal:
      typeof parsed.wdShowReal === 'boolean' ? parsed.wdShowReal : false,
    taxConfig: (() => {
      const rawTax =
        parsed.taxConfig && typeof parsed.taxConfig === 'object'
          ? parsed.taxConfig
          : undefined;
      const splitVal: TaxFifoSplitYears =
        rawTax?.splitYears === 0 ||
        rawTax?.splitYears === 3 ||
        rawTax?.splitYears === 5 ||
        rawTax?.splitYears === 7 ||
        rawTax?.splitYears === 10
          ? rawTax.splitYears
          : parsed.taxFifoSplitYears === 0 ||
              parsed.taxFifoSplitYears === 3 ||
              parsed.taxFifoSplitYears === 5 ||
              parsed.taxFifoSplitYears === 7 ||
              parsed.taxFifoSplitYears === 10
            ? parsed.taxFifoSplitYears
            : DEFAULT_TAX_CONFIG.splitYears;
      const kistVal: TaxKiStPct =
        rawTax?.kirchensteuerPct === 0 ||
        rawTax?.kirchensteuerPct === 8 ||
        rawTax?.kirchensteuerPct === 9
          ? rawTax.kirchensteuerPct
          : parsed.taxFifoKiStPct === 0 ||
              parsed.taxFifoKiStPct === 8 ||
              parsed.taxFifoKiStPct === 9
            ? parsed.taxFifoKiStPct
            : 0;
      const rawBasiszins =
        typeof rawTax?.basiszinsPct === 'number' && Number.isFinite(rawTax.basiszinsPct)
          ? rawTax.basiszinsPct
          : DEFAULT_TAX_CONFIG.basiszinsPct;
      const migratedBasiszins =
        !parsed.taxBasiszins2026Migrated && Math.abs(rawBasiszins - 2.5) < 0.001
          ? 3.2
          : clamp(rawBasiszins, 0.5, 4.5);
      return {
        fifoMonthly:
          typeof rawTax?.fifoMonthly === 'number' && Number.isFinite(rawTax.fifoMonthly)
            ? clamp(Math.round(rawTax.fifoMonthly), 0, 50_000)
            : DEFAULT_TAX_CONFIG.fifoMonthly,
        fifoYears:
          typeof rawTax?.fifoYears === 'number' && Number.isFinite(rawTax.fifoYears)
            ? clamp(Math.round(rawTax.fifoYears), 10, 40)
            : DEFAULT_TAX_CONFIG.fifoYears,
        fifoReturnPct:
          typeof rawTax?.fifoReturnPct === 'number' && Number.isFinite(rawTax.fifoReturnPct)
            ? clamp(Math.round(rawTax.fifoReturnPct * 10) / 10, 2.0, 10.0)
            : DEFAULT_TAX_CONFIG.fifoReturnPct,
        fifoWithdrawal:
          typeof rawTax?.fifoWithdrawal === 'number' && Number.isFinite(rawTax.fifoWithdrawal)
            ? clamp(Math.round(rawTax.fifoWithdrawal), 0, 10_000_000)
            : DEFAULT_TAX_CONFIG.fifoWithdrawal,
        splitYears: splitVal,
        abgeltungPct:
          typeof rawTax?.abgeltungPct === 'number' && Number.isFinite(rawTax.abgeltungPct)
            ? clamp(rawTax.abgeltungPct, 0, 45)
            : DEFAULT_TAX_CONFIG.abgeltungPct,
        teilfreistellungPct:
          rawTax?.teilfreistellungPct === 0 ||
          rawTax?.teilfreistellungPct === 15 ||
          rawTax?.teilfreistellungPct === 30
            ? rawTax.teilfreistellungPct
            : DEFAULT_TAX_CONFIG.teilfreistellungPct,
        vorabDepotValue:
          typeof rawTax?.vorabDepotValue === 'number' && Number.isFinite(rawTax.vorabDepotValue)
            ? clamp(Math.round(rawTax.vorabDepotValue), 0, 10_000_000)
            : DEFAULT_TAX_CONFIG.vorabDepotValue,
        pauschbetrag:
          rawTax?.pauschbetrag === 2000 ? 2000 : 1000,
        usedPauschbetrag:
          typeof rawTax?.usedPauschbetrag === 'number' && Number.isFinite(rawTax.usedPauschbetrag)
            ? clamp(Math.round(rawTax.usedPauschbetrag), 0, 10_000)
            : 0,
        basiszinsPct: migratedBasiszins,
        kirchensteuerPct: kistVal,
      };
    })(),
    taxFifoMode: parsed.taxFifoMode === 'net' ? 'net' : 'gross',
    taxFifoSplitYears:
      parsed.taxFifoSplitYears === 0 ||
      parsed.taxFifoSplitYears === 3 ||
      parsed.taxFifoSplitYears === 5 ||
      parsed.taxFifoSplitYears === 7 ||
      parsed.taxFifoSplitYears === 10
        ? parsed.taxFifoSplitYears
        : parsed.taxConfig?.splitYears === 0 ||
            parsed.taxConfig?.splitYears === 3 ||
            parsed.taxConfig?.splitYears === 5 ||
            parsed.taxConfig?.splitYears === 7 ||
            parsed.taxConfig?.splitYears === 10
          ? parsed.taxConfig.splitYears
          : 10,
    taxFifoRemainingYears:
      typeof parsed.taxFifoRemainingYears === 'number' &&
      Number.isFinite(parsed.taxFifoRemainingYears)
        ? clamp(Math.round(parsed.taxFifoRemainingYears), 5, 30)
        : 15,
    taxFifoApplyAllowance:
      typeof parsed.taxFifoApplyAllowance === 'boolean'
        ? parsed.taxFifoApplyAllowance
        : false,
    taxFifoAllowanceUsed:
      typeof parsed.taxFifoAllowanceUsed === 'number' &&
      Number.isFinite(parsed.taxFifoAllowanceUsed)
        ? clamp(Math.round(parsed.taxFifoAllowanceUsed), 0, 10_000)
        : typeof parsed.taxConfig?.usedPauschbetrag === 'number' &&
            Number.isFinite(parsed.taxConfig.usedPauschbetrag)
          ? clamp(Math.round(parsed.taxConfig.usedPauschbetrag), 0, 10_000)
          : 0,
    taxFifoUseFundament:
      typeof parsed.taxFifoUseFundament === 'boolean'
        ? parsed.taxFifoUseFundament
        : false,
    taxFifoIncludeStartCapital:
      typeof parsed.taxFifoIncludeStartCapital === 'boolean'
        ? parsed.taxFifoIncludeStartCapital
        : false,
    taxFifoKiStPct:
      parsed.taxFifoKiStPct === 0 ||
      parsed.taxFifoKiStPct === 8 ||
      parsed.taxFifoKiStPct === 9
        ? parsed.taxFifoKiStPct
        : parsed.taxConfig?.kirchensteuerPct === 8 ||
            parsed.taxConfig?.kirchensteuerPct === 9
          ? parsed.taxConfig.kirchensteuerPct
          : 0,
    taxFifoStrategy:
      parsed.taxFifoStrategy === 'transfer' ? 'transfer' : 'multiEtf',
    fifoViewMode: parsed.fifoViewMode === 'lots' ? 'lots' : 'sparplan',
    fifoLotAssetType:
      parsed.fifoLotAssetType === 'etf' || parsed.fifoLotAssetType === 'crypto'
        ? parsed.fifoLotAssetType
        : 'stock',
    fifoLots: sanitizeFifoLots(parsed.fifoLots),
    fifoCurrentPrice:
      typeof parsed.fifoCurrentPrice === 'number' &&
      Number.isFinite(parsed.fifoCurrentPrice)
        ? clamp(Math.round(parsed.fifoCurrentPrice * 100) / 100, 0, 10_000_000)
        : 260,
    fifoSellQty:
      typeof parsed.fifoSellQty === 'number' && Number.isFinite(parsed.fifoSellQty)
        ? clamp(Math.round(parsed.fifoSellQty * 10_000) / 10_000, 0, 10_000_000)
        : 22,
    fifoTransferOldestQty:
      typeof parsed.fifoTransferOldestQty === 'number' &&
      Number.isFinite(parsed.fifoTransferOldestQty)
        ? clamp(
            Math.round(parsed.fifoTransferOldestQty * 10_000) / 10_000,
            0,
            10_000_000
          )
        : 0,
    fifoCryptoTaxRatePct:
      typeof parsed.fifoCryptoTaxRatePct === 'number' &&
      Number.isFinite(parsed.fifoCryptoTaxRatePct)
        ? clamp(Math.round(parsed.fifoCryptoTaxRatePct), 0, 50)
        : 35,
    fifoMixMode: parsed.fifoMixMode === 'mix' ? 'mix' : 'single',
    fifoMixEtfPct:
      typeof parsed.fifoMixEtfPct === 'number' &&
      Number.isFinite(parsed.fifoMixEtfPct)
        ? clamp(Math.round(parsed.fifoMixEtfPct), 0, 100)
        : 60,
    fifoMixStockPct:
      typeof parsed.fifoMixStockPct === 'number' &&
      Number.isFinite(parsed.fifoMixStockPct)
        ? clamp(Math.round(parsed.fifoMixStockPct), 0, 100)
        : 30,
    fifoMixCryptoPct:
      typeof parsed.fifoMixCryptoPct === 'number' &&
      Number.isFinite(parsed.fifoMixCryptoPct)
        ? clamp(Math.round(parsed.fifoMixCryptoPct), 0, 100)
        : 10,
    fifoMixCryptoTaxFree:
      typeof parsed.fifoMixCryptoTaxFree === 'boolean'
        ? parsed.fifoMixCryptoTaxFree
        : true,
    fifoMixOrder:
      parsed.fifoMixOrder === 'taxOptimal' ? 'taxOptimal' : 'proportional',
    fifoMixIncludeCryptoInSale:
      typeof parsed.fifoMixIncludeCryptoInSale === 'boolean'
        ? parsed.fifoMixIncludeCryptoInSale
        : true,
    taxBasiszins2026Migrated: true,
    vpInputMode:
      parsed.vpInputMode === 'manual' || parsed.vpInputMode === 'depot'
        ? parsed.vpInputMode
        : 'fundament',
    vpUseFundamentEtf:
      typeof parsed.vpUseFundamentEtf === 'boolean'
        ? parsed.vpUseFundamentEtf
        : true,
    vpEtfValue:
      typeof parsed.vpEtfValue === 'number' && Number.isFinite(parsed.vpEtfValue)
        ? clamp(Math.round(parsed.vpEtfValue), 0, 10_000_000)
        : 15000,
    vpTaxYearPreset:
      parsed.vpTaxYearPreset === '2027custom' ? '2027custom' : '2026',
    vpBasiszinsPct:
      typeof parsed.vpBasiszinsPct === 'number' &&
      Number.isFinite(parsed.vpBasiszinsPct)
        ? clamp(Math.round(parsed.vpBasiszinsPct * 100) / 100, 0, 5.5)
        : 3.2,
    vpAnnualGainPct:
      typeof parsed.vpAnnualGainPct === 'number' &&
      Number.isFinite(parsed.vpAnnualGainPct)
        ? clamp(Math.round(parsed.vpAnnualGainPct * 10) / 10, -99, 999)
        : 7.0,
    vpDistributionsEuro:
      typeof parsed.vpDistributionsEuro === 'number' &&
      Number.isFinite(parsed.vpDistributionsEuro)
        ? clamp(Math.round(parsed.vpDistributionsEuro), 0, 1_000_000)
        : 0,
    vpFundType:
      parsed.vpFundType === 'mixed' || parsed.vpFundType === 'bond'
        ? parsed.vpFundType
        : 'equity',
    vpMonthlySavings:
      typeof parsed.vpMonthlySavings === 'number' &&
      Number.isFinite(parsed.vpMonthlySavings)
        ? clamp(Math.round(parsed.vpMonthlySavings), 0, 100_000)
        : 0,
    vpAllowanceTotal:
      parsed.vpAllowanceTotal === 1000 || parsed.vpAllowanceTotal === 2000
        ? parsed.vpAllowanceTotal
        : parsed.taxConfig?.pauschbetrag === 2000
          ? 2000
          : 1000,
    vpAllowanceUsed:
      typeof parsed.vpAllowanceUsed === 'number' &&
      Number.isFinite(parsed.vpAllowanceUsed)
        ? clamp(Math.round(parsed.vpAllowanceUsed), 0, 10_000)
        : typeof parsed.taxConfig?.usedPauschbetrag === 'number' &&
            Number.isFinite(parsed.taxConfig.usedPauschbetrag)
          ? clamp(Math.round(parsed.taxConfig.usedPauschbetrag), 0, 10_000)
          : 0,
    vpEtfOverrides: sanitizeVpEtfOverrides(parsed.vpEtfOverrides),
    vpAccountFsaByYear: sanitizeVpAccountFsaMap(parsed.vpAccountFsaByYear),
    fsaItems: Array.isArray(parsed.fsaItems)
      ? DEFAULT_FSA_ITEMS.map((def) => {
          const found = parsed.fsaItems?.find((it) => it && it.id === def.id);
          if (
            !found ||
            typeof found.amount !== 'number' ||
            !Number.isFinite(found.amount)
          ) {
            return { ...def };
          }
          return {
            id: def.id,
            amount: clamp(Math.round(found.amount), 0, 10_000),
          };
        })
      : DEFAULT_FSA_ITEMS.map((it) => ({ ...it })),
    guenstIncome:
      typeof parsed.guenstIncome === 'number' &&
      Number.isFinite(parsed.guenstIncome)
        ? clamp(Math.round(parsed.guenstIncome), 0, 500_000)
        : 18000,
    cryptoPurchaseDate:
      typeof parsed.cryptoPurchaseDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.cryptoPurchaseDate)
        ? parsed.cryptoPurchaseDate
        : getDefaultCryptoPurchaseDate(),
    cryptoGainEuro:
      typeof parsed.cryptoGainEuro === 'number' &&
      Number.isFinite(parsed.cryptoGainEuro)
        ? clamp(Math.round(parsed.cryptoGainEuro), 0, 10_000_000)
        : 850,
    ownedProperties: loadedOwnedProperties,
    immoSyncEnabled: loadedImmoSyncEnabled,
    section23InputMode:
      parsed.section23InputMode === 'depot' ? 'depot' : 'manual',
    section23TaxYear:
      typeof parsed.section23TaxYear === 'number' &&
      Number.isInteger(parsed.section23TaxYear) &&
      parsed.section23TaxYear >= 2010 &&
      parsed.section23TaxYear <= 2100
        ? parsed.section23TaxYear
        : Number(getLocalTodayIso().slice(0, 4)) || new Date().getFullYear(),
    kapChecklist:
      parsed.kapChecklist &&
      typeof parsed.kapChecklist === 'object' &&
      !Array.isArray(parsed.kapChecklist)
        ? Object.fromEntries(
            Object.entries(parsed.kapChecklist).map(([k, v]) => [k, Boolean(v)])
          )
        : {},
    emergencyFolder: migrateEmergencyFolder(
      parsed.emergencyFolder,
      parsed.legacyFolderEntries
    ),
    legacyConfig: (() => {
      const rawLeg =
        parsed.legacyConfig && typeof parsed.legacyConfig === 'object'
          ? parsed.legacyConfig
          : undefined;
      const rawRet =
        typeof rawLeg?.returnPct === 'number' && Number.isFinite(rawLeg.returnPct)
          ? rawLeg.returnPct
          : DEFAULT_LEGACY_CONFIG.returnPct;
      const migratedRet =
        parsed.legacySyncFundament !== false && Math.abs(rawRet - 5.86) < 0.01
          ? DEFAULT_LEGACY_CONFIG.returnPct
          : clamp(rawRet, 0.5, 12);
      return {
        startCapital:
          typeof rawLeg?.startCapital === 'number' &&
          Number.isFinite(rawLeg.startCapital)
            ? Math.max(0, Math.round(rawLeg.startCapital))
            : DEFAULT_LEGACY_CONFIG.startCapital,
        monthlySavings:
          typeof rawLeg?.monthlySavings === 'number' &&
          Number.isFinite(rawLeg.monthlySavings)
            ? Math.max(0, Math.round(rawLeg.monthlySavings))
            : DEFAULT_LEGACY_CONFIG.monthlySavings,
        stage1Years:
          typeof rawLeg?.stage1Years === 'number' &&
          Number.isFinite(rawLeg.stage1Years)
            ? clamp(Math.round(rawLeg.stage1Years), 20, 40)
            : DEFAULT_LEGACY_CONFIG.stage1Years,
        returnPct: migratedRet,
        adjustInflation:
          typeof rawLeg?.adjustInflation === 'boolean'
            ? rawLeg.adjustInflation
            : DEFAULT_LEGACY_CONFIG.adjustInflation,
        relation:
          rawLeg?.relation === 'spouse' ||
          rawLeg?.relation === 'child' ||
          rawLeg?.relation === 'grandchild' ||
          rawLeg?.relation === 'other'
            ? rawLeg.relation
            : DEFAULT_LEGACY_CONFIG.relation,
        customAllowance:
          typeof rawLeg?.customAllowance === 'number' &&
          Number.isFinite(rawLeg.customAllowance)
            ? Math.max(0, Math.round(rawLeg.customAllowance))
            : DEFAULT_LEGACY_CONFIG.customAllowance,
        transferAmount:
          typeof rawLeg?.transferAmount === 'number' &&
          Number.isFinite(rawLeg.transferAmount)
            ? clamp(Math.round(rawLeg.transferAmount), 0, 50_000_000)
            : DEFAULT_LEGACY_CONFIG.transferAmount,
        cycles10y:
          rawLeg?.cycles10y === 1 ||
          rawLeg?.cycles10y === 2 ||
          rawLeg?.cycles10y === 3
            ? rawLeg.cycles10y
            : DEFAULT_LEGACY_CONFIG.cycles10y,
      };
    })(),
    legacySyncFundament:
      typeof parsed.legacySyncFundament === 'boolean'
        ? parsed.legacySyncFundament
        : true,
    legacyDrawdownPct:
      typeof parsed.legacyDrawdownPct === 'number' &&
      Number.isFinite(parsed.legacyDrawdownPct)
        ? clamp(Math.round(parsed.legacyDrawdownPct * 10) / 10, 0, 3.5)
        : 0,
    legacyModelErbSt:
      typeof parsed.legacyModelErbSt === 'boolean' ? parsed.legacyModelErbSt : false,
    legacyJuniorMonthly:
      typeof parsed.legacyJuniorMonthly === 'number' &&
      Number.isFinite(parsed.legacyJuniorMonthly)
        ? clamp(Math.round(parsed.legacyJuniorMonthly), 0, 10_000)
        : 100,
    legacyJuniorReturnMode:
      parsed.legacyJuniorReturnMode === 'fundament' ? 'fundament' : 'world7',
    legacyOwnerName:
      typeof parsed.legacyOwnerName === 'string' ? parsed.legacyOwnerName : '',
    legacyEmergencyDate:
      typeof parsed.legacyEmergencyDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.legacyEmergencyDate)
        ? parsed.legacyEmergencyDate
        : getLocalTodayIso(),
    legacyFamilyLetterWhy:
      typeof parsed.legacyFamilyLetterWhy === 'string'
        ? parsed.legacyFamilyLetterWhy
        : '',
    legacyFamilyLetterWishes:
      typeof parsed.legacyFamilyLetterWishes === 'string'
        ? parsed.legacyFamilyLetterWishes
        : '',
    legacyFamilyLetterTrustedHelp:
      typeof parsed.legacyFamilyLetterTrustedHelp === 'string'
        ? parsed.legacyFamilyLetterTrustedHelp
        : '',
    legacyPrintIncludeLetter:
      typeof parsed.legacyPrintIncludeLetter === 'boolean'
        ? parsed.legacyPrintIncludeLetter
        : true,
    erbTransferMode:
      parsed.erbTransferMode === 'inherit' ? 'inherit' : 'gift',
    erbRelation:
      parsed.erbRelation === 'spouse' ||
      parsed.erbRelation === 'child' ||
      parsed.erbRelation === 'grandchild' ||
      parsed.erbRelation === 'grandchildOrphan' ||
      parsed.erbRelation === 'parents' ||
      parsed.erbRelation === 'sibling' ||
      parsed.erbRelation === 'unmarried'
        ? parsed.erbRelation
        : parsed.legacyConfig?.relation === 'spouse'
          ? 'spouse'
          : parsed.legacyConfig?.relation === 'grandchild'
            ? 'grandchild'
            : parsed.legacyConfig?.relation === 'other'
              ? 'sibling'
              : 'child',
    erbBothParents:
      typeof parsed.erbBothParents === 'boolean' ? parsed.erbBothParents : false,
    erbCustomAllowance:
      typeof parsed.erbCustomAllowance === 'number' &&
      Number.isFinite(parsed.erbCustomAllowance)
        ? Math.max(0, Math.min(50_000_000, Math.round(parsed.erbCustomAllowance)))
        : typeof parsed.legacyConfig?.customAllowance === 'number' &&
            Number.isFinite(parsed.legacyConfig.customAllowance)
          ? Math.max(0, Math.round(parsed.legacyConfig.customAllowance))
          : 400000,
    erbTransferAmount:
      typeof parsed.erbTransferAmount === 'number' &&
      Number.isFinite(parsed.erbTransferAmount)
        ? clamp(Math.round(parsed.erbTransferAmount), 0, 50_000_000)
        : typeof parsed.legacyConfig?.transferAmount === 'number' &&
            Number.isFinite(parsed.legacyConfig.transferAmount)
          ? clamp(Math.round(parsed.legacyConfig.transferAmount), 0, 50_000_000)
          : 500000,
    erbCyclesCount:
      parsed.erbCyclesCount === 1 ||
      parsed.erbCyclesCount === 2 ||
      parsed.erbCyclesCount === 3 ||
      parsed.erbCyclesCount === 4
        ? parsed.erbCyclesCount
        : parsed.legacyConfig?.cycles10y === 1 ||
            parsed.legacyConfig?.cycles10y === 2 ||
            parsed.legacyConfig?.cycles10y === 3
          ? parsed.legacyConfig.cycles10y
          : 2,
    erbRecipients: sanitizeErbRecipients(parsed.erbRecipients),
    erbFamilyStatus:
      parsed.erbFamilyStatus === 'marriedGuetertrennung' ||
      parsed.erbFamilyStatus === 'marriedZugewinn' ||
      parsed.erbFamilyStatus === 'single'
        ? parsed.erbFamilyStatus
        : parsed.vpAllowanceTotal === 2000 ||
            parsed.taxConfig?.pauschbetrag === 2000
          ? 'marriedZugewinn'
          : 'single',
    erbChildrenCount:
      parsed.erbChildrenCount === 0 ||
      parsed.erbChildrenCount === 1 ||
      parsed.erbChildrenCount === 2 ||
      parsed.erbChildrenCount === 3 ||
      parsed.erbChildrenCount === 4
        ? parsed.erbChildrenCount
        : 0,
    erbHasParents:
      typeof parsed.erbHasParents === 'boolean' ? parsed.erbHasParents : true,
    erbParentsCount: parsed.erbParentsCount === 1 ? 1 : 2,
    erbHasSiblings:
      typeof parsed.erbHasSiblings === 'boolean' ? parsed.erbHasSiblings : true,
    erbAssetGainSharePct:
      typeof parsed.erbAssetGainSharePct === 'number' &&
      Number.isFinite(parsed.erbAssetGainSharePct)
        ? clamp(Math.round(parsed.erbAssetGainSharePct), 0, 90)
        : 40,
    erbEstateSource:
      parsed.erbEstateSource === 'stage1' || parsed.erbEstateSource === 'custom'
        ? parsed.erbEstateSource
        : 'fundament',
    erbCustomEstateEuro:
      typeof parsed.erbCustomEstateEuro === 'number' &&
      Number.isFinite(parsed.erbCustomEstateEuro)
        ? clamp(Math.round(parsed.erbCustomEstateEuro), 0, 50_000_000)
        : 400000,
    wealthItems: effectiveLoadedWealthItems,
    fundamentFreeTaxChecked:
      typeof parsed.fundamentFreeTaxChecked === 'boolean'
        ? parsed.fundamentFreeTaxChecked
        : false,
    separateEmergencyChecked:
      typeof parsed.separateEmergencyChecked === 'boolean'
        ? parsed.separateEmergencyChecked
        : false,
    reserveInterestDefault:
      typeof parsed.reserveInterestDefault === 'number' &&
      Number.isFinite(parsed.reserveInterestDefault)
        ? parsed.reserveInterestDefault
        : 1.5,
    lastBackupDate:
      typeof parsed.lastBackupDate === 'string' && parsed.lastBackupDate.length >= 10
        ? parsed.lastBackupDate
        : null,
    snapshots: Array.isArray(parsed.snapshots)
      ? parsed.snapshots
          .filter(
            (s): s is WealthSnapshot =>
              Boolean(s) &&
              typeof s.date === 'string' &&
              typeof s.netWorth === 'number' &&
              Number.isFinite(s.netWorth) &&
              typeof s.grossAssets === 'number' &&
              Number.isFinite(s.grossAssets) &&
              typeof s.debts === 'number' &&
              Number.isFinite(s.debts) &&
              typeof s.monthlySavings === 'number' &&
              Number.isFinite(s.monthlySavings)
          )
          .map((s) => ({
            date: s.date,
            netWorth: s.netWorth,
            grossAssets: s.grossAssets,
            debts: s.debts,
            monthlySavings: s.monthlySavings,
            ...(typeof s.portfolioValueEuro === 'number' &&
            Number.isFinite(s.portfolioValueEuro) &&
            s.portfolioValueEuro >= 0
              ? { portfolioValueEuro: s.portfolioValueEuro }
              : {}),
            ...(typeof s.portfolioCostBasisEuro === 'number' &&
            Number.isFinite(s.portfolioCostBasisEuro) &&
            s.portfolioCostBasisEuro >= 0
              ? { portfolioCostBasisEuro: s.portfolioCostBasisEuro }
              : {}),
          }))
      : [],
    portfolioState: sanitizedPortfolio,
  };
};

const loadInitialState = (): DashboardState => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    return sanitizeLoadedState(JSON.parse(raw));
  } catch {
    return DEFAULT_STATE;
  }
};

const loadGuideDismissed = (): boolean => {
  try {
    return window.localStorage.getItem(GUIDE_DISMISSED_KEY) === '1';
  } catch {
    return false;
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
  thousands?: boolean;
  tooltip?: { title: string; text: string };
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
  thousands = false,
  tooltip,
  onChange,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const formattedDisplay = Number.isFinite(value)
    ? new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(value))
    : '0';

  return (
    <label className="block min-w-0">
      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
        <span className="truncate">{label}</span>
        {tooltip && <InfoTooltip title={tooltip.title} text={tooltip.text} />}
      </span>
      <div className="relative mt-1.5">
        {thousands ? (
          <input
            type="text"
            inputMode="numeric"
            value={formattedDisplay}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^\d]/g, '');
              const num = digits === '' ? 0 : Number(digits);
              if (Number.isFinite(num)) {
                onChange(max !== undefined ? Math.min(max, num) : num);
              }
            }}
            onBlur={() => {
              if (min !== undefined && value < min) onChange(min);
            }}
            className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-10 text-sm font-medium tabular-nums outline-none transition-all hover:border-white/25 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25 ${
              accent ? 'text-[#e0937a] font-semibold' : 'text-[#efe7dd]'
            }`}
          />
        ) : (
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={isFocused ? draft : String(value)}
            onFocus={() => {
              setIsFocused(true);
              setDraft(String(value));
            }}
            onChange={(e) => {
              const rawStr = e.target.value;
              setDraft(rawStr);
              if (rawStr.trim() === '') return;
              const num = Number(rawStr);
              if (!Number.isFinite(num)) return;
              if (min !== undefined && num < min) return;
              if (max !== undefined && num > max) return;
              onChange(num);
            }}
            onBlur={() => {
              setIsFocused(false);
              const trimmed = draft.trim();
              if (trimmed === '') return;
              const num = Number(trimmed);
              if (!Number.isFinite(num)) return;
              let clamped = num;
              if (min !== undefined) clamped = Math.max(min, clamped);
              if (max !== undefined) clamped = Math.min(max, clamped);
              if (clamped !== value) onChange(clamped);
            }}
            className={`wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-10 text-sm font-medium tabular-nums outline-none transition-all hover:border-white/25 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25 ${
              accent ? 'text-[#e0937a] font-semibold' : 'text-[#efe7dd]'
            }`}
          />
        )}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/65 wb-print-muted"
        >
          {unit}
        </span>
      </div>
    </label>
  );
};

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
      <div
        aria-hidden="true"
        ref={(el) => {
          if (el) {
            el.setAttribute('inert', '');
          }
        }}
        className="blur-[7px] opacity-35 pointer-events-none select-none"
      >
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

const DeltaBadge: React.FC<{ text: string; tone?: 'pos' | 'neg' | 'neutral' }> = ({
  text,
  tone = 'neutral',
}) => {
  const cls =
    tone === 'pos'
      ? STATUS_POSITIVE.pill
      : tone === 'neg'
        ? STATUS_CAUTION.pill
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
  onLogoClick,
  onOpenAudit,
}) => {
  const [state, setState] = useState<DashboardState>(loadInitialState);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(loadInitialUnlocked);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState<boolean>(false);
  const [isPdfLockModalOpen, setIsPdfLockModalOpen] = useState<boolean>(false);
  const [codeInput, setCodeInput] = useState<string>('');
  const [codeError, setCodeError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<TabId>('fundament');
  const [immoMode, setImmoMode] = useState<'eigenheim' | 'kapitalanlage'>('eigenheim');
  const [selectedBlockId, setSelectedBlockId] = useState<BlockId>('etfs');
  const [selectedWealthItemId, setSelectedWealthItemId] = useState<string>('');
  const [wealthViewMode, setWealthViewMode] = useState<'euro' | 'percent'>('euro');
  const [isGuideDismissed, setIsGuideDismissed] = useState<boolean>(loadGuideDismissed);
  const [pendingProfileId, setPendingProfileId] = useState<StartProfileId | null>(null);
  const [applyPlanMessage, setApplyPlanMessage] = useState<string | null>(null);
  const [profileUndoState, setProfileUndoState] = useState<DashboardState | null>(null);
  const [profileToast, setProfileToast] = useState<string>('');
  const [isNameHighlighted, setIsNameHighlighted] = useState<boolean>(false);
  const [isWealthHighlighted, setIsWealthHighlighted] = useState<boolean>(false);
  const [hoveredDonutId, setHoveredDonutId] = useState<BlockId | null>(null);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const [isStartProfileOpenMobile, setIsStartProfileOpenMobile] = useState<boolean>(false);
  const [isPlanBasisOpenMobile, setIsPlanBasisOpenMobile] = useState<boolean>(false);
  const [isChallengeOpenMobile, setIsChallengeOpenMobile] = useState<boolean>(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<PdfProgress | null>(null);
  const [backupModalMode, setBackupModalMode] = useState<'overview' | 'import'>('overview');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [paletteAddAsset, setPaletteAddAsset] = useState<CatalogAsset | null>(null);
  const [paletteAddNonce, setPaletteAddNonce] = useState<number>(0);
  const [paletteRefreshNonce, setPaletteRefreshNonce] = useState<number>(0);
  const [paletteOpenPosId, setPaletteOpenPosId] = useState<string | null>(null);
  const [paletteOpenPosNonce, setPaletteOpenPosNonce] = useState<number>(0);
  const [depotSyncError, setDepotSyncError] = useState<string | null>(null);
  const [depotOpenFxNonce, setDepotOpenFxNonce] = useState<number>(0);
  const { isPrivate, togglePrivacy } = usePrivacy();
  const { showToast } = useToast();
  const [mobileZoneMetaByTab, setMobileZoneMetaByTab] = useState<
    Record<string, { activeIndex: number; totalZones: number; showAll: boolean }>
  >({});

  useEffect(() => {
    const handleZoneState = (ev: Event) => {
      const detail = (ev as CustomEvent<MobileZoneStateDetail>).detail;
      if (!detail || !detail.tabKey) return;
      setMobileZoneMetaByTab((prev) => {
        const cur = prev[detail.tabKey];
        if (
          cur &&
          cur.activeIndex === detail.activeIndex &&
          cur.totalZones === detail.totalZones &&
          cur.showAll === detail.showAll
        ) {
          return prev;
        }
        return {
          ...prev,
          [detail.tabKey]: {
            activeIndex: detail.activeIndex,
            totalZones: detail.totalZones,
            showAll: detail.showAll,
          },
        };
      });
    };
    window.addEventListener('yc:mobile-zone-state', handleZoneState);
    return () => window.removeEventListener('yc:mobile-zone-state', handleZoneState);
  }, []);
  const [isResetModalOpen, setIsResetModalOpen] = useState<boolean>(false);
  const [requestedTrackerSubTab, setRequestedTrackerSubTab] = useState<{
    tab: PortfolioSubTabId;
    nonce: number;
  }>({ tab: 'positions', nonce: 0 });
  const [logoError, setLogoError] = useState<boolean>(false);
  const progressBarTrackRef = useRef<HTMLDivElement | null>(null);
  const progressBarFillRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const wealthCardRef = useRef<HTMLDivElement | null>(null);
  const nameHighlightTimerRef = useRef<number | null>(null);
  const wealthHighlightTimerRef = useRef<number | null>(null);

  // Separater Scroll-Fortschrittsbalken: 0 React-Re-Renders, rAF-gebündelt, maxScroll per ResizeObserver gecacht
  useEffect(() => {
    let maxScroll = 0;
    let rafId: number | null = null;

    const paint = () => {
      rafId = null;
      const prog = maxScroll <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (progressBarTrackRef.current) {
        progressBarTrackRef.current.style.opacity = prog > 0.005 ? '1' : '0';
      }
      if (progressBarFillRef.current) {
        progressBarFillRef.current.style.transform = `translate3d(0,0,0) scaleX(${prog.toFixed(4)})`;
      }
    };

    const schedulePaint = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(paint);
    };

    const measure = () => {
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      schedulePaint();
    };

    measure();
    window.addEventListener('scroll', schedulePaint, { passive: true });
    window.addEventListener('resize', measure, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(measure);
      resizeObserver.observe(document.documentElement);
      if (document.body) resizeObserver.observe(document.body);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedulePaint);
      window.removeEventListener('resize', measure);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [activeTab]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Speicher voll / blockiert
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (nameHighlightTimerRef.current !== null) {
        window.clearTimeout(nameHighlightTimerRef.current);
      }
      if (wealthHighlightTimerRef.current !== null) {
        window.clearTimeout(wealthHighlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isMobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileNavOpen]);

  const updateState = <K extends keyof DashboardState>(
    key: K,
    value: DashboardState[K]
  ) => {
    setState((prev) => ({
      ...prev,
      [key]: value,
      updatedAt: getLocalTodayIso(),
    }));
  };

  const scrollToTabStart = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    window.requestAnimationFrame(() => {
      const el = document.getElementById('dashboard-tab-start');
      if (!el) return;
      const isMobileBarVisible = window.innerWidth < 1024;
      const offset = isMobileBarVisible ? 72 : 72 + 18;
      const targetY = Math.max(
        0,
        Math.round(el.getBoundingClientRect().top + window.scrollY - offset)
      );
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    });
  };

  const handleSelectTab = (nextTab: TabId, opts?: { zoneId?: string; skipScroll?: boolean }) => {
    setActiveTab(nextTab);
    const resolvedZoneId =
      opts?.zoneId ?? (!isUnlocked ? getDefaultPreviewZoneForTab(nextTab) : undefined);
    if (resolvedZoneId) {
      activateMobileZone(resolvedZoneId, { tabKey: nextTab });
    } else {
      resetMobileZone(nextTab);
    }
    if (!opts?.skipScroll) {
      scrollToTabStart();
    }
  };

  const handleFocusNameInput = () => {
    setActiveTab('fundament');
    activateMobileZone('fundament-zone-1', { tabKey: 'fundament' });
    setIsNameHighlighted(true);
    if (nameHighlightTimerRef.current !== null) {
      window.clearTimeout(nameHighlightTimerRef.current);
    }
    nameHighlightTimerRef.current = window.setTimeout(() => {
      setIsNameHighlighted(false);
    }, 1500);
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

  const handlePdfClick = async () => {
    if (!isUnlocked && !PREVIEW_FEATURES.pdfExportOpen) {
      setIsPdfLockModalOpen(true);
      return;
    }
    if (pdfProgress !== null) return;
    setPdfProgress({ current: 1, total: 1 });
    try {
      const res = await exportPortalToPdf({
        mode: 'dossier',
        baseName: buildExportFileBaseName('Finanz-Dossier', state.name, state.updatedAt),
        titleLabel: isUnlocked ? 'Strategischer Vermögensplan' : 'Finanz-Dossier (Vorschau)',
        onProgress: (p) => setPdfProgress(p),
      });
      if (res.deliveryMode === 'desktop-download') {
        showToast({
          message: `PDF gespeichert (${res.pageCount} Seiten)`,
          tone: 'positive',
        });
      }
    } catch (err) {
      console.error('[PDF-Export] Finanz-Dossier fehlgeschlagen:', err);
      showToast({
        message: formatPdfExportErrorToast(err),
        tone: 'error',
      });
    } finally {
      setPdfProgress(null);
    }
  };

  const resetSections = useMemo(
    () =>
      buildResetSectionDescriptors(
        state as unknown as ResettableDashboardStateLike,
        DEFAULT_STATE as unknown as ResettableDashboardStateLike
      ),
    [state]
  );

  const handleConfirmSelectiveReset = (
    selectedIds: ResetSectionId[],
    opts: { downloadBackupFirst: boolean }
  ): { ok: boolean; errorMessage?: string } => {
    const todayIso = getLocalTodayIso();
    let keepLastBackupDate: string | null | undefined = state.lastBackupDate;
    let backupSavedLabel = '';

    if (opts.downloadBackupFirst) {
      try {
        const result = downloadBackupJson(state, todayIso);
        keepLastBackupDate = result.todayIso;
        backupSavedLabel = ` · Backup gespeichert (${result.filename})`;
      } catch (err) {
        const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
        const msg = `Backup-Export fehlgeschlagen${detail}. Aus Sicherheitsgründen wurden keine Daten gelöscht.`;
        showToast({ message: msg, tone: 'error', durationMs: 5200 });
        return { ok: false, errorMessage: msg };
      }
    }

    const { nextState, isFullReset } = applySelectiveReset(
      state as unknown as ResettableDashboardStateLike,
      DEFAULT_STATE as unknown as ResettableDashboardStateLike,
      selectedIds,
      { keepLastBackupDate, todayIso }
    );

    setState(nextState as unknown as DashboardState);
    setSelectedWealthItemId('');
    setPendingProfileId(null);
    setProfileUndoState(null);
    setProfileToast('');

    // Sperren-Passwort (UNLOCK_STORAGE_KEY) bleibt beim Reset immer unangetastet!
    if (isFullReset && !opts.downloadBackupFirst) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // optional
      }
    }

    const names = selectedIds
      .map((id) => resetSections.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((s) => (s.num ? `${s.num} ${s.label}` : s.label));

    showToast({
      message: isFullReset
        ? `Vollständiger Reset durchgeführt${backupSavedLabel}. Passwort bleibt erhalten.`
        : `Zurückgesetzt (${names.length}): ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}${backupSavedLabel}.`,
      tone: 'positive',
      durationMs: 5200,
    });

    return { ok: true };
  };

  const handleDismissGuide = () => {
    setIsGuideDismissed(true);
    try {
      window.localStorage.setItem(GUIDE_DISMISSED_KEY, '1');
    } catch {
      // optional
    }
  };

  const handleShowGuide = () => {
    setIsGuideDismissed(false);
    if (
      !ENABLED_MODULES.some((m) => m.id === activeTab) ||
      !TAB_GUIDES[activeTab]
    ) {
      setActiveTab('fundament');
    }
    try {
      window.localStorage.removeItem(GUIDE_DISMISSED_KEY);
    } catch {
      // optional
    }
  };

  const applyStartProfileNow = (profileId: StartProfileId) => {
    const profile = START_PROFILES.find((p) => p.id === profileId);
    if (!profile) return;
    setProfileUndoState(state);
    const patch = profile.apply();
    const nextItems = (patch.wealthItems ?? DEFAULT_WEALTH_ITEMS).map((it) => ({ ...it }));
    const nextAgg = aggregateWealth(nextItems);
    setState((prev) => {
      const nextAge = patch.age ?? prev.age;
      const nextTargetAge = Math.max(nextAge + 1, patch.targetAge ?? prev.targetAge);
      const nextEvents = syncLifeEventsForNewAge(
        prev.lifeEvents ?? DEFAULT_LIFE_EVENTS,
        prev.age,
        nextAge,
        nextTargetAge
      );
      return {
        ...prev,
        ...patch,
        age: nextAge,
        targetAge: nextTargetAge,
        projectionUseCustom: false,
        projectionYears: clamp(nextTargetAge - nextAge, 1, 60),
        lifeEvents: nextEvents,
        wealthItems: nextItems,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: getLocalTodayIso(),
      };
    });
    setSelectedWealthItemId('');
    setPendingProfileId(null);
    setProfileToast(`Profil „${profile.label}“ geladen.`);
  };

  const handleStartProfileClick = (profileId: StartProfileId) => {
    const isModifiedFromDefault =
      state.monthlyNet !== DEFAULT_STATE.monthlyNet ||
      state.monthlyFixed !== DEFAULT_STATE.monthlyFixed ||
      state.monthlySavings !== DEFAULT_STATE.monthlySavings ||
      state.age !== DEFAULT_STATE.age ||
      Math.round(wealthAgg.grossAssets) !== DEFAULT_STATE.startCapital ||
      wealthAgg.totalDebts > 0;
    if (isModifiedFromDefault) {
      setPendingProfileId(profileId);
      setProfileToast('');
    } else {
      applyStartProfileNow(profileId);
    }
  };

  const handleUndoProfile = () => {
    if (!profileUndoState) return;
    setState(profileUndoState);
    setProfileUndoState(null);
    setProfileToast('');
  };

  const handleSaveSnapshot = (snap: WealthSnapshot) => {
    setState((prev) => {
      const port = prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE;
      const portAgg = aggregatePortfolio(port);
      const enrichedSnap: WealthSnapshot = {
        ...snap,
        ...(port.positions.length > 0 && snap.portfolioValueEuro === undefined
          ? {
              portfolioValueEuro: Math.round(portAgg.totalValueEuro * 100) / 100,
              portfolioCostBasisEuro:
                Math.round(portAgg.totalCostBasisEuro * 100) / 100,
            }
          : {}),
      };
      const existing = Array.isArray(prev.snapshots) ? prev.snapshots : [];
      const filtered = existing.filter((s) => s.date !== enrichedSnap.date);
      const next = [...filtered, enrichedSnap].sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      return {
        ...prev,
        snapshots: next,
        updatedAt: getLocalTodayIso(),
      };
    });
  };

  const handleDeleteSnapshot = (date: string) => {
    setState((prev) => ({
      ...prev,
      snapshots: (prev.snapshots ?? []).filter((s) => s.date !== date),
    }));
  };

  const handleExportBackup = () => {
    const result = downloadBackupJson(state, getLocalTodayIso());
    setState((prev) => ({ ...prev, lastBackupDate: result.todayIso }));
    showToast({
      message: `Backup gespeichert (${result.filename}).`,
      tone: 'positive',
      durationMs: 3600,
    });
  };

  const handleOpenBackupModal = (mode: 'overview' | 'import' = 'overview') => {
    setBackupModalMode(mode);
    setIsBackupModalOpen(true);
  };

  const handlePreviewBackupImport = (rawJson: string) =>
    parseAndPreviewBackup<DashboardState>(rawJson, sanitizeLoadedState, 16);

  const handleApplyBackupImport = (preview: BackupPreviewInfo<DashboardState>) => {
    saveBackupUndoState(state);
    setState(preview.sanitizedState);
    setSelectedWealthItemId('');
    showToast({
      message: 'Backup übernommen',
      tone: 'positive',
      actionLabel: 'Rückgängig',
      durationMs: 9000,
      onAction: () => {
        const previous = readAndClearBackupUndoState<DashboardState>(sanitizeLoadedState);
        if (previous) {
          setState(previous);
          setSelectedWealthItemId('');
          showToast({
            message: 'Vorheriger Stand wiederhergestellt.',
            tone: 'default',
            durationMs: 3200,
          });
        }
      },
    });
  };

  const handleImportBackup = (rawJson: string): { ok: boolean; message: string } => {
    const result = handlePreviewBackupImport(rawJson);
    if (!result.ok) {
      return { ok: false, message: result.message };
    }
    handleApplyBackupImport(result.preview);
    return { ok: true, message: 'Backup erfolgreich geladen und geprüft.' };
  };

  // Globaler Shortcut Strg+K / Cmd+K für Schnellsuche & Event aus iOS-Install-Sheet
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    const onOpenBackupEvent = (ev: Event) => {
      const mode =
        (ev as CustomEvent<{ mode?: 'overview' | 'import' }>).detail?.mode ??
        'overview';
      setBackupModalMode(mode);
      setIsBackupModalOpen(true);
    };
    window.addEventListener('keydown', onGlobalKey);
    window.addEventListener('yc:open-backup-modal', onOpenBackupEvent);
    return () => {
      window.removeEventListener('keydown', onGlobalKey);
      window.removeEventListener('yc:open-backup-modal', onOpenBackupEvent);
    };
  }, []);

  const handleFocusWealthGroup = (group?: WealthGroup) => {
    activateMobileZone('fundament-zone-2', { tabKey: 'fundament' });
    if (group) {
      const match = wealthItemsList.find((it) => it.group === group);
      if (match) setSelectedWealthItemId(match.id);
    }
    setIsWealthHighlighted(true);
    if (wealthHighlightTimerRef.current !== null) {
      window.clearTimeout(wealthHighlightTimerRef.current);
    }
    wealthHighlightTimerRef.current = window.setTimeout(() => {
      setIsWealthHighlighted(false);
    }, 1500);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        wealthCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
    });
  };

  // --- Live-Brücke aus wealthItems (Single Source of Truth für alle 13 Tabs) ---
  const rawWealthItemsList = state.wealthItems ?? DEFAULT_WEALTH_ITEMS;
  const activePortfolioState = state.portfolioState ?? DEFAULT_PORTFOLIO_STATE;
  const portfolioAgg = useMemo(
    () => aggregatePortfolio(activePortfolioState),
    [activePortfolioState]
  );
  const portfolioXRay = useMemo(
    () => computePortfolioXRay(activePortfolioState),
    [activePortfolioState]
  );
  const hasExplicitTrackerEtfTd = useMemo(
    () =>
      activePortfolioState.positions.some((p) => {
        const cat = getCatalogAssetById(p.catalogId);
        return (
          typeof p.overrideTdPct === 'number' || typeof cat?.tdPct === 'number'
        );
      }),
    [activePortfolioState.positions]
  );
  const hasTrackerKnownCostBasis = portfolioAgg.totalCostBasisEuro > 0;
  const portfolioSyncedWealthItems = useMemo(
    () => applyPortfolioSyncToWealthItems(rawWealthItemsList, activePortfolioState),
    [rawWealthItemsList, activePortfolioState]
  );
  const ownedPropertiesList = useMemo(
    () => state.ownedProperties ?? [],
    [state.ownedProperties]
  );
  const immoSyncEnabled = Boolean(state.immoSyncEnabled);
  const immoSyncResult = useMemo(
    () =>
      applyRealEstateSyncToWealthItems(
        portfolioSyncedWealthItems,
        ownedPropertiesList,
        immoSyncEnabled
      ),
    [portfolioSyncedWealthItems, ownedPropertiesList, immoSyncEnabled]
  );
  const wealthItemsList = immoSyncResult.items;
  const syncTickerById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const pos of activePortfolioState.positions) {
      const asset = getCatalogAssetById(pos.catalogId);
      const ticker = asset?.ticker ?? pos.customTicker;
      if (!ticker) continue;
      const mergeKey = asset ? `cat-${asset.id}` : `pos-${pos.id}`;
      map[`wi-sync-item-${pos.wealthGroup}-${mergeKey}`] = ticker;
    }
    return map;
  }, [activePortfolioState.positions]);
  const wealthAgg = useMemo(
    () => aggregateWealth(wealthItemsList),
    [wealthItemsList]
  );
  const fundamentCashInterestEstEuro = useMemo(() => {
    return wealthItemsList
      .filter((it) => it.group === 'notgroschen' || it.group === 'reserve')
      .reduce((sum, it) => {
        const amt = Math.max(0, it.amount || 0);
        const ratePct = Number.isFinite(it.expectedReturn)
          ? Math.max(0, it.expectedReturn)
          : 0;
        return sum + amt * (ratePct / 100);
      }, 0);
  }, [wealthItemsList]);

  const fundamentTaxMix = useMemo(() => {
    const activeChurchTax: 0 | 8 | 9 =
      state.taxFifoKiStPct === 8 || state.taxFifoKiStPct === 9
        ? state.taxFifoKiStPct
        : state.taxConfig?.kirchensteuerPct === 8 ||
            state.taxConfig?.kirchensteuerPct === 9
          ? state.taxConfig.kirchensteuerPct
          : 0;
    const invSum =
      (wealthAgg.etfsPct || 0) +
      (wealthAgg.einzelaktienPct || 0) +
      (wealthAgg.kryptoPct || 0) +
      (wealthAgg.edelmetallePct || 0);
    if (invSum <= 0) {
      return {
        etfPct: 67,
        mixedFundPct: 0,
        stockPct: 20,
        cryptoTaxFreePct: 13,
        metalTaxFreePct: 0,
        churchTaxPct: activeChurchTax,
      };
    }
    const etfPct = Math.round(((wealthAgg.etfsPct || 0) / invSum) * 100);
    const stockPct = Math.round(((wealthAgg.einzelaktienPct || 0) / invSum) * 100);
    const metalTaxFreePct = Math.round(
      ((wealthAgg.edelmetallePct || 0) / invSum) * 100
    );
    const cryptoTaxFreePct = Math.max(
      0,
      100 - etfPct - stockPct - metalTaxFreePct
    );
    return {
      etfPct,
      mixedFundPct: 0,
      stockPct,
      cryptoTaxFreePct,
      metalTaxFreePct,
      churchTaxPct: activeChurchTax,
    };
  }, [
    wealthAgg.etfsPct,
    wealthAgg.einzelaktienPct,
    wealthAgg.kryptoPct,
    wealthAgg.edelmetallePct,
    state.taxFifoKiStPct,
    state.taxConfig?.kirchensteuerPct,
  ]);

  const handleWealthItemsChange = (nextItems: WealthItem[]) => {
    setState((prev) => {
      const afterDepot = applyPortfolioSyncToWealthItems(
        nextItems,
        prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE
      );
      const syncedNext = applyRealEstateSyncToWealthItems(
        afterDepot,
        prev.ownedProperties ?? [],
        Boolean(prev.immoSyncEnabled)
      ).items;
      const nextAgg = aggregateWealth(syncedNext);
      return {
        ...prev,
        wealthItems: syncedNext,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: getLocalTodayIso(),
      };
    });
  };

  const handleChangeOwnedProperties = (nextProps: OwnedRealEstateProperty[]) => {
    setState((prev) => {
      const afterDepot = applyPortfolioSyncToWealthItems(
        prev.wealthItems ?? DEFAULT_WEALTH_ITEMS,
        prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE
      );
      const syncedNext = applyRealEstateSyncToWealthItems(
        afterDepot,
        nextProps,
        Boolean(prev.immoSyncEnabled)
      ).items;
      const nextAgg = aggregateWealth(syncedNext);
      return {
        ...prev,
        ownedProperties: nextProps,
        wealthItems: syncedNext,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: getLocalTodayIso(),
      };
    });
  };

  const handleToggleImmoSync = () => {
    setState((prev) => {
      const nextEnabled = !prev.immoSyncEnabled;
      const afterDepot = applyPortfolioSyncToWealthItems(
        prev.wealthItems ?? DEFAULT_WEALTH_ITEMS,
        prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE
      );
      const syncedNext = applyRealEstateSyncToWealthItems(
        afterDepot,
        prev.ownedProperties ?? [],
        nextEnabled
      ).items;
      const nextAgg = aggregateWealth(syncedNext);
      return {
        ...prev,
        immoSyncEnabled: nextEnabled,
        wealthItems: syncedNext,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: getLocalTodayIso(),
      };
    });
  };

  const handleResolveImmoConflictReplace = () => {
    setState((prev) => {
      const afterDepot = applyPortfolioSyncToWealthItems(
        prev.wealthItems ?? DEFAULT_WEALTH_ITEMS,
        prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE
      );
      const curCheck = applyRealEstateSyncToWealthItems(
        afterDepot,
        prev.ownedProperties ?? [],
        true
      );
      const cleaned = removeConflictingManualImmoItems(
        afterDepot,
        curCheck.conflicts.map((c) => c.id)
      );
      const syncedNext = applyRealEstateSyncToWealthItems(
        cleaned,
        prev.ownedProperties ?? [],
        true
      ).items;
      const nextAgg = aggregateWealth(syncedNext);
      return {
        ...prev,
        immoSyncEnabled: true,
        wealthItems: syncedNext,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: getLocalTodayIso(),
      };
    });
  };

  const handleResolveImmoConflictPause = () => {
    setState((prev) => {
      const afterDepot = applyPortfolioSyncToWealthItems(
        prev.wealthItems ?? DEFAULT_WEALTH_ITEMS,
        prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE
      );
      const syncedNext = applyRealEstateSyncToWealthItems(
        afterDepot,
        prev.ownedProperties ?? [],
        false
      ).items;
      const nextAgg = aggregateWealth(syncedNext);
      return {
        ...prev,
        immoSyncEnabled: false,
        wealthItems: syncedNext,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: getLocalTodayIso(),
      };
    });
  };

  const handlePortfolioChange = (
    nextPortfolio: PortfolioState,
    opts?: { recordSnapshot?: boolean; enableSyncGroup?: PortfolioSyncGroup }
  ) => {
    const todayIso = getLocalTodayIso();
    setState((prev) => {
      const prevPort = prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE;
      const currentWealth = prev.wealthItems ?? DEFAULT_WEALTH_ITEMS;

      const reconciled = reconcileAutoSyncPortfolio(
        prevPort,
        nextPortfolio,
        currentWealth,
        opts?.enableSyncGroup
          ? { forceEnableGroup: opts.enableSyncGroup }
          : undefined
      );
      const effectivePortfolio = reconciled.portfolioState;
      const nextWealthItems = applyRealEstateSyncToWealthItems(
        reconciled.wealthItems,
        prev.ownedProperties ?? [],
        Boolean(prev.immoSyncEnabled)
      ).items;
      const nextAgg = aggregateWealth(nextWealthItems);
      const nextPortAgg = aggregatePortfolio(effectivePortfolio);

      let nextSnapshots = prev.snapshots ?? [];
      if (opts?.recordSnapshot) {
        const snap: WealthSnapshot = {
          date: todayIso,
          netWorth: nextAgg.netWorth,
          grossAssets: nextAgg.grossAssets,
          debts: nextAgg.totalDebts,
          monthlySavings: prev.monthlySavings,
          ...(effectivePortfolio.positions.length > 0
            ? {
                portfolioValueEuro:
                  Math.round(nextPortAgg.totalValueEuro * 100) / 100,
                portfolioCostBasisEuro:
                  Math.round(nextPortAgg.totalCostBasisEuro * 100) / 100,
              }
            : {}),
        };
        const existing = Array.isArray(prev.snapshots) ? prev.snapshots : [];
        nextSnapshots = [
          ...existing.filter((s) => s.date !== snap.date),
          snap,
        ].sort((a, b) => a.date.localeCompare(b.date));
      }

      const shouldSyncTotals =
        reconciled.hasActiveSync || prevPort.preSyncBackupWealthItems !== null;

      return {
        ...prev,
        portfolioState: effectivePortfolio,
        wealthItems: nextWealthItems,
        startCapital: shouldSyncTotals
          ? Math.max(0, nextAgg.grossAssets)
          : prev.startCapital,
        planAlloc: shouldSyncTotals ? nextAgg.planAlloc : prev.planAlloc,
        snapshots: nextSnapshots,
        updatedAt: todayIso,
      };
    });
  };

  const handleTogglePortfolioSyncGroup = (group: PortfolioSyncGroup) => {
    const todayIso = getLocalTodayIso();
    setState((prev) => {
      const prevPort = prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE;
      const currentWealth = prev.wealthItems ?? DEFAULT_WEALTH_ITEMS;
      const turningOn = !prevPort.syncGroups[group];
      const nextSyncGroups = {
        ...prevPort.syncGroups,
        [group]: turningOn,
      };
      const nextPaused: Partial<Record<PortfolioSyncGroup, boolean>> = {
        ...(prevPort.syncPausedGroups ?? {}),
      };
      if (turningOn) {
        delete nextPaused[group];
      } else {
        nextPaused[group] = true;
      }

      const anyStillOn =
        nextSyncGroups.etfs ||
        nextSyncGroups.einzelaktien ||
        nextSyncGroups.krypto ||
        nextSyncGroups.edelmetalle;

      const backupWealthItems =
        turningOn && prevPort.preSyncBackupWealthItems === null
          ? currentWealth
              .filter((it) => !isAnySyncedWealthItem(it))
              .map((it) => ({ ...it }))
          : anyStillOn
            ? prevPort.preSyncBackupWealthItems
            : null;

      // KRITISCHER BUGFIX: Niemals blind `preSyncBackupWealthItems` über ganz Tab 01 zurückspielen!
      // Nur die pausierte Gruppe bereinigen/wiederherstellen; spätere Änderungen an Notgroschen,
      // Reserve, Immobilie, Altersvorsorge und Schulden bleiben vollständig erhalten.
      const baseWealth = !turningOn
        ? restoreUnsyncedDepotGroupsOnly(
            currentWealth,
            prevPort.preSyncBackupWealthItems,
            [group]
          )
        : currentWealth;

      const nextPort: PortfolioState = {
        ...prevPort,
        syncGroups: nextSyncGroups,
        syncPausedGroups:
          Object.keys(nextPaused).length > 0 ? nextPaused : undefined,
        preSyncBackupWealthItems: backupWealthItems,
      };

      const nextWealthItems = anyStillOn
        ? applyPortfolioSyncToWealthItems(baseWealth, nextPort)
        : baseWealth;
      const nextAgg = aggregateWealth(nextWealthItems);

      return {
        ...prev,
        portfolioState: nextPort,
        wealthItems: nextWealthItems,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: todayIso,
      };
    });
  };

  const handleUndoPortfolioSync = () => {
    const todayIso = getLocalTodayIso();
    setState((prev) => {
      const prevPort = prev.portfolioState ?? DEFAULT_PORTFOLIO_STATE;
      const prevAgg = aggregatePortfolio(prevPort);
      // KRITISCHER BUGFIX: Nur synchronisierte Depot-Gruppen zurückstellen —
      // spätere Änderungen an Notgroschen, Immobilie, Altersvorsorge, Schulden bleiben erhalten!
      const restoredWealth = restoreUnsyncedDepotGroupsOnly(
        prev.wealthItems ?? DEFAULT_WEALTH_ITEMS,
        prevPort.preSyncBackupWealthItems,
        ['etfs', 'einzelaktien', 'krypto', 'edelmetalle', 'reserve']
      );
      const safeWealth =
        restoredWealth.length > 0
          ? restoredWealth
          : DEFAULT_WEALTH_ITEMS.map((it) => ({ ...it }));
      const nextAgg = aggregateWealth(safeWealth);
      const pausedNonEmpty: Partial<Record<PortfolioSyncGroup, boolean>> = {};
      if (prevAgg.byGroup.etfs > 0) pausedNonEmpty.etfs = true;
      if (prevAgg.byGroup.einzelaktien > 0) pausedNonEmpty.einzelaktien = true;
      if (prevAgg.byGroup.krypto > 0) pausedNonEmpty.krypto = true;
      if (prevAgg.byGroup.edelmetalle > 0) pausedNonEmpty.edelmetalle = true;

      const nextPort: PortfolioState = {
        ...prevPort,
        syncGroups: {
          etfs: false,
          einzelaktien: false,
          krypto: false,
          edelmetalle: false,
        },
        syncPausedGroups:
          Object.keys(pausedNonEmpty).length > 0 ? pausedNonEmpty : undefined,
        preSyncBackupWealthItems: null,
      };
      return {
        ...prev,
        portfolioState: nextPort,
        wealthItems: safeWealth,
        startCapital: Math.max(0, nextAgg.grossAssets),
        planAlloc: nextAgg.planAlloc,
        updatedAt: todayIso,
      };
    });
  };

  const handleScrollToPortfolioTracker = () => {
    handleSelectTab('depot');
  };

  const handleJumpToTrackerXRay = () => {
    setRequestedTrackerSubTab((prev) => ({
      tab: 'xray',
      nonce: prev.nonce + 1,
    }));
    handleSelectTab('depot');
    window.setTimeout(() => {
      const el =
        document.getElementById('depot-portfolio-tracker') ??
        document.getElementById('fundament-portfolio-tracker');
      if (el) {
        const offset = window.innerWidth < 1024 ? 76 : 96;
        const top = el.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }, 80);
  };

  const handleScaledStartCapitalChange = (nextTotal: number) => {
    const safeTarget = Math.max(0, Math.round(nextTotal || 0));
    const currentGross = wealthAgg.grossAssets;
    const positive = wealthItemsList.filter((i) => i.group !== 'schuld');
    let nextItems: WealthItem[];
    if (currentGross > 0) {
      const ratio = safeTarget / currentGross;
      nextItems = wealthItemsList.map((it) =>
        it.group === 'schuld'
          ? it
          : { ...it, amount: Math.round(Math.max(0, it.amount) * ratio) }
      );
    } else if (positive.length > 0) {
      const perItem = Math.round(safeTarget / positive.length);
      nextItems = wealthItemsList.map((it) =>
        it.group === 'schuld' ? it : { ...it, amount: perItem }
      );
    } else {
      nextItems = wealthItemsList;
    }
    handleWealthItemsChange(nextItems);
  };

  // --- Abgeleitete Kennzahlen (Tab 01 · Fundament) ---
  const cleanName = state.name.trim();
  const displayName = cleanName;
  const showEnterNameCta = cleanName === '' || (!isUnlocked && cleanName === 'Max Mustermann');
  const hasUserModifiedProfile =
    (cleanName !== '' && cleanName !== 'Max Mustermann') ||
    state.age !== DEFAULT_STATE.age ||
    state.targetAge !== DEFAULT_STATE.targetAge ||
    state.monthlyNet !== DEFAULT_STATE.monthlyNet ||
    state.monthlyFixed !== DEFAULT_STATE.monthlyFixed ||
    state.monthlySavings !== DEFAULT_STATE.monthlySavings ||
    state.targetCapital !== DEFAULT_STATE.targetCapital ||
    activePortfolioState.positions.length > 0 ||
    ownedPropertiesList.length > 0 ||
    Math.round(wealthAgg.grossAssets) !== DEFAULT_STATE.startCapital ||
    wealthAgg.totalDebts > 0;
  const nonMortgageDebtsEuro = useMemo(
    () =>
      wealthItemsList
        .filter((it) => it.group === 'schuld' && !isImmoSyncedWealthItem(it))
        .reduce((s, it) => s + Math.max(0, it.amount || 0), 0),
    [wealthItemsList]
  );
  const financialProjStartEuro = Math.max(
    0,
    wealthAgg.financialAssetsEuro - nonMortgageDebtsEuro
  );
  const targetBasisEuro =
    wealthAgg.totalDebts > 0
      ? Math.max(0, wealthAgg.netWorth)
      : wealthAgg.grossAssets;
  const targetProgressPct =
    state.targetCapital > 0
      ? clamp((targetBasisEuro / state.targetCapital) * 100, 0, 100)
      : 100;
  const targetRemainingEuro = Math.max(0, state.targetCapital - targetBasisEuro);

  const planTotalPct = useMemo(
    () => BLOCKS.reduce((sum, b) => sum + (state.planAlloc[b.id] ?? 0), 0),
    [state.planAlloc]
  );
  const weightedPlanReturn = wealthAgg.weightedPlanReturn;
  const savingsRatePct =
    state.monthlyNet > 0
      ? clamp((state.monthlySavings / state.monthlyNet) * 100, 0, 100)
      : 0;
  const emergencyTargetEuro = state.monthlyFixed * state.emergencyTargetMonths;
  const currentNotgroschenEuro = wealthAgg.currentNotgroschenEuro;
  const currentReserveEuro = wealthAgg.currentReserveEuro;
  const liquidityCapitalEuro = wealthAgg.liquidityCapitalEuro;
  const investedCapitalEuro = wealthAgg.investedCapitalEuro;
  const emergencyProgressPct =
    emergencyTargetEuro > 0
      ? clamp((currentNotgroschenEuro / emergencyTargetEuro) * 100, 0, 100)
      : 100;
  const emergencyGapEuro = Math.max(0, emergencyTargetEuro - currentNotgroschenEuro);
  const emergencyFillMonths =
    emergencyGapEuro <= 0
      ? 0
      : state.monthlySavings > 0
        ? Math.ceil(emergencyGapEuro / state.monthlySavings)
        : null;
  const crossoverYear = useMemo(
    () =>
      calcCrossoverYear(
        state.startCapital,
        state.monthlySavings,
        weightedPlanReturn
      ),
    [state.startCapital, state.monthlySavings, weightedPlanReturn]
  );

  // Split-Bar 3 Töpfe: Notgroschen vs. Investitions-Reserve vs. Investiert (Tab 01)
  const splitDenom =
    wealthAgg.grossAssets > 0 ? wealthAgg.grossAssets : Math.max(1, planTotalPct);
  const notgroschenSplitPct =
    wealthAgg.grossAssets > 0
      ? clamp((currentNotgroschenEuro / splitDenom) * 100, 0, 100)
      : clamp(((state.planAlloc.notgroschen ?? 0) / splitDenom) * 100, 0, 100);
  const reserveSplitPct =
    wealthAgg.grossAssets > 0
      ? clamp((currentReserveEuro / splitDenom) * 100, 0, 100 - notgroschenSplitPct)
      : clamp(((state.planAlloc.reserve ?? 0) / splitDenom) * 100, 0, 100 - notgroschenSplitPct);
  const growthSplitPct = Math.max(0, 100 - notgroschenSplitPct - reserveSplitPct);
  // Real-Rendite per Fisher-Formel (2 % Inflation)
  const realPlanReturnPct =
    ((1 + weightedPlanReturn / 100) / (1 + INFLATION_RATE) - 1) * 100;

  // 100-Euro-Challenge Hebel (Tab 01)
  const challengeExtra = clamp(state.challengeExtraSavings ?? 0, 0, 300);
  const challengeCalc = useMemo(() => {
    const baseRate = Math.max(0.1, weightedPlanReturn);
    const calc = (extra: number) => {
      const mTotal = state.monthlySavings + extra;
      const goalYrs = calcYearsToTargetExact(
        state.startCapital,
        mTotal,
        state.targetCapital,
        baseRate,
        state.adjustInflation
      );
      const emMonths =
        emergencyGapEuro <= 0
          ? 0
          : mTotal > 0
            ? Math.ceil(emergencyGapEuro / mTotal)
            : null;
      return { goalYrs, emMonths };
    };
    const base = calc(0);
    const boosted = calc(challengeExtra);
    const ref100 = calc(100);
    const monthsSavedGoal =
      base.goalYrs !== null && boosted.goalYrs !== null
        ? Math.max(0, Math.round((base.goalYrs - boosted.goalYrs) * 12))
        : null;
    const monthsSavedGoal100 =
      base.goalYrs !== null && ref100.goalYrs !== null
        ? Math.max(0, Math.round((base.goalYrs - ref100.goalYrs) * 12))
        : null;
    const monthsSavedEm =
      base.emMonths !== null && boosted.emMonths !== null
        ? Math.max(0, base.emMonths - boosted.emMonths)
        : null;
    return { base, boosted, monthsSavedGoal, monthsSavedGoal100, monthsSavedEm };
  }, [
    state.startCapital,
    state.monthlySavings,
    state.targetCapital,
    state.adjustInflation,
    weightedPlanReturn,
    emergencyGapEuro,
    challengeExtra,
  ]);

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

  // --- Tab 06: Projektion (exakt synchronisiert mit Fundament als Default) ---
  const syncedYears = clamp(Math.max(1, state.targetAge - state.age), 1, 60);
  const syncedReturn = weightedPlanReturn;
  const activeProjYears = state.projectionUseCustom
    ? clamp(state.projectionYears, 1, 60)
    : syncedYears;
  const activeBaseReturn =
    typeof state.projReturnOverride === 'number' && Number.isFinite(state.projReturnOverride)
      ? clamp(state.projReturnOverride, 0, 999)
      : state.projectionUseCustom
        ? clamp(state.baseReturn, 0, 999)
        : syncedReturn;
  const activeSavingsEscalation = clamp(
    state.projSavingsDynamicPct ?? state.savingsEscalationPct ?? 0,
    0,
    5
  );

  const extendedTargetHitExact = useMemo(
    () =>
      calcYearsToTargetExact(
        state.startCapital,
        state.monthlySavings,
        state.targetCapital,
        activeBaseReturn,
        state.adjustInflation,
        activeSavingsEscalation
      ),
    [
      state.startCapital,
      state.monthlySavings,
      state.targetCapital,
      activeBaseReturn,
      state.adjustInflation,
      activeSavingsEscalation,
    ]
  );
  const extendedTargetHitYear =
    extendedTargetHitExact === null ? null : Math.ceil(extendedTargetHitExact);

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
  const customSatelliteShare = state.customAlloc.krypto ?? 0;
  const customReserveShare = BLOCKS.filter((b) => b.isLiquid).reduce(
    (s, b) => s + (state.customAlloc[b.id] ?? 0),
    0
  );
  const planReserveShare = BLOCKS.filter((b) => b.isLiquid).reduce(
    (s, b) => s + (state.planAlloc[b.id] ?? 0),
    0
  );
  const planEinzelaktienShare = state.planAlloc.einzelaktien ?? 0;
  const customEinzelaktienShare = state.customAlloc.einzelaktien ?? 0;
  const planStressDrop30Pct = 30 * calcCrashFactor(state.planAlloc);
  const customStressDrop30Pct = 30 * calcCrashFactor(state.customAlloc);
  const planStressDrop30Euro = (state.startCapital * planStressDrop30Pct) / 100;
  const customStressDrop30Euro = (state.startCapital * customStressDrop30Pct) / 100;

  const planEnd = calcFutureValue(
    state.startCapital,
    state.monthlySavings,
    activeProjYears,
    planReturn,
    state.adjustInflation,
    activeSavingsEscalation
  );
  const customEnd = calcFutureValue(
    state.startCapital,
    state.monthlySavings,
    activeProjYears,
    customReturn,
    state.adjustInflation,
    activeSavingsEscalation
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
    state.adjustInflation,
    activeSavingsEscalation
  );
  const customGoalYearsExact = calcYearsToTargetExact(
    state.startCapital,
    state.monthlySavings,
    state.targetCapital,
    customReturn,
    state.adjustInflation,
    activeSavingsEscalation
  );

  // Dual-Line SVG Serie für Tab 5
  const compareSeries = useMemo(() => {
    const effRate = (r: number) =>
      state.adjustInflation ? (1 + r / 100) / (1 + INFLATION_RATE) - 1 : r / 100;
    const mPlan = Math.pow(1 + effRate(planReturn), 1 / 12) - 1;
    const mCustom = Math.pow(1 + effRate(customReturn), 1 / 12) - 1;
    const esc = activeSavingsEscalation / 100;
    let bPlan = state.startCapital;
    let bCustom = state.startCapital;
    const pts = [{ year: 0, plan: bPlan, custom: bCustom }];
    for (let y = 1; y <= activeProjYears; y += 1) {
      const curMonthly = state.monthlySavings * Math.pow(1 + esc, y - 1);
      for (let m = 0; m < 12; m += 1) {
        bPlan = bPlan * (1 + mPlan) + curMonthly;
        bCustom = bCustom * (1 + mCustom) + curMonthly;
      }
      pts.push({ year: y, plan: bPlan, custom: bCustom });
    }
    return pts;
  }, [
    state.startCapital,
    state.monthlySavings,
    activeProjYears,
    planReturn,
    customReturn,
    state.adjustInflation,
    activeSavingsEscalation,
  ]);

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

  // --- Tab 06: 16-Modul-Checkliste & Rebalancing-Rechner ---
  const modulesDoneCount = MODULES_16.filter((m) => state.moduleChecked[m.id]).length;
  const modulesProgressPct = Math.round((modulesDoneCount / MODULES_16.length) * 100);
  const emergencyFolderList = state.emergencyFolder ?? DEFAULT_EMERGENCY_FOLDER;
  const emergencyFolderDoneCount = emergencyFolderList.filter((i) => i.done).length;
  const emergencyFolderPct =
    emergencyFolderList.length > 0
      ? Math.round((emergencyFolderDoneCount / emergencyFolderList.length) * 100)
      : 0;
  const activeModuleIdx = Math.max(
    0,
    ENABLED_MODULES.findIndex((m) => m.id === activeTab)
  );
  const prevModule = activeModuleIdx > 0 ? ENABLED_MODULES[activeModuleIdx - 1] : null;
  const nextModule =
    activeModuleIdx < ENABLED_MODULES.length - 1
      ? ENABLED_MODULES[activeModuleIdx + 1]
      : null;
  const prevModuleLabel = prevModule
    ? `${String(activeModuleIdx).padStart(2, '0')} · ${prevModule.desktopLabel}`
    : undefined;
  const nextModuleLabel = nextModule
    ? `${String(activeModuleIdx + 2).padStart(2, '0')} · ${nextModule.desktopLabel}`
    : undefined;

  const effectiveManifestDate =
    state.manifestSigned && state.manifestSignedDate
      ? formatDateDE(state.manifestSignedDate)
      : formatDateDE(getLocalTodayIso());

  const heroIsMarried =
    (state.vpAllowanceTotal ??
      (state.taxConfig?.pauschbetrag === 2000 ? 2000 : 1000)) === 2000;
  const heroStateMeta = getGermanState(state.rentVsBuy?.rvbState ?? 'NW');
  const heroHorizonYears = Math.max(1, state.targetAge - state.age);
  const heroFsaTotalEuro = (state.fsaItems ?? DEFAULT_FSA_ITEMS).reduce(
    (sum, it) => sum + Math.max(0, it.amount || 0),
    0
  );
  const heroFsaLimitEuro: VpAllowanceTotal = heroIsMarried ? 2000 : 1000;
  const heroAuditDoneCount = AUDIT_PROTOCOL_ITEMS.filter((i) =>
    Boolean(state.auditChecklist?.[i.id])
  ).length;
  const heroMaturityParams = {
    signals: {
      ownerName: displayName,
      age: state.age,
      targetAge: state.targetAge,
      netWorthEuro: Math.round(wealthAgg.netWorth),
      startCapitalEuro: Math.round(state.startCapital),
      targetCapitalEuro: Math.round(state.targetCapital),
      monthlySavingsEuro: Math.round(state.monthlySavings),
      savingsRatePct,
      emergencyTargetEuro: Math.round(emergencyTargetEuro),
      emergencyTargetMonths: state.emergencyTargetMonths,
      emergencyCoveragePct: emergencyProgressPct,
      currentNotgroschenEuro: Math.round(currentNotgroschenEuro),
      separateEmergencyChecked: Boolean(state.separateEmergencyChecked),
      planAlloc: state.planAlloc,
      costOrderFeeEuro: state.costOrderFeeEuro ?? 1.5,
      costDepotFeeAnnual: state.costDepotFeeAnnual ?? 0,
      subscriptionsCount: (state.subscriptionsList ?? []).length,
      stressDropPct: state.stressDropPct ?? state.crashPercent ?? 30,
      stressNote: state.stressNote ?? state.emergencyRuleText ?? '',
      stressCommitments: state.stressCommitments ?? {
        keepSavings: false,
        monthlyCheck: false,
        protectEmergency: false,
        wait72h: false,
      },
      retireSwrPct: state.retireSwrPct ?? state.retirementConfig?.swrPct ?? 3.5,
      retireExitAge:
        state.retireExitAge ?? state.retirementConfig?.retirementAge ?? 67,
      retirePensionAge:
        state.retirePensionAge ?? state.retirementConfig?.retirementAge ?? 67,
      retireIncludeHealthInsurance: Boolean(state.retireIncludeHealthInsurance),
      retirePensionNetToday:
        state.retirePensionNetToday ??
        state.retirementConfig?.statutoryPensionToday ??
        1400,
      taxFifoStrategy: state.taxFifoStrategy ?? 'multiEtf',
      fsaTotalEuro: heroFsaTotalEuro,
      fsaLimitEuro: heroFsaLimitEuro,
      fundamentFreeTaxChecked: Boolean(state.fundamentFreeTaxChecked),
      kapChecklist: state.kapChecklist ?? {},
      efDoneCount: emergencyFolderDoneCount,
      efTotalCount: emergencyFolderList.length,
      lastBackupDate: state.lastBackupDate ?? null,
    },
    guardrails: {
      ipsMaxStockPct: state.ipsMaxStockPct ?? 25,
      ipsMaxCryptoPct: state.ipsMaxCryptoPct ?? 5,
    },
    moduleChecked: state.moduleChecked ?? {},
    auditDoneCount: heroAuditDoneCount,
    auditTotalCount: AUDIT_PROTOCOL_ITEMS.length,
    manifestSigned: Boolean(state.manifestSigned),
  };
  const heroPillars = computeIpsPillarSummary(heroMaturityParams);
  const heroMaturityPct = computeFinancialMaturityPct(heroMaturityParams);

  const dossierPrintData: PrintDossierData = useMemo(() => {
    const groupLabelMap: Record<WealthGroup, string> = {
      notgroschen: 'Notgroschen',
      reserve: 'Inv.-Reserve',
      etfs: 'ETFs',
      einzelaktien: 'Einzelaktien',
      krypto: 'Krypto',
      edelmetalle: 'Edelmetalle',
      immobilie: 'Immobilie / Sachwert',
      schuld: 'Verbindlichkeit',
    };
    const wealthRows = wealthItemsList.map((it) => ({
      id: it.id,
      name: it.name,
      groupLabel: groupLabelMap[it.group] ?? 'Position',
      amountEuro: it.group === 'schuld' ? -Math.abs(it.amount || 0) : Math.max(0, it.amount || 0),
      sharePct:
        it.group === 'schuld' || wealthAgg.grossAssets <= 0
          ? 0
          : (Math.max(0, it.amount || 0) / wealthAgg.grossAssets) * 100,
      expectedReturnPct: Number.isFinite(it.expectedReturn) ? it.expectedReturn : 0,
      isSynced: isAnySyncedWealthItem(it),
    }));

    // Fundament-Check 6 Ampeln (1:1 wie FundamentCheckCard)
    const fcEmergencyOk =
      emergencyTargetEuro > 0 &&
      currentNotgroschenEuro >= emergencyTargetEuro &&
      Boolean(state.separateEmergencyChecked);
    const fcReserveOk = wealthAgg.grossAssets > 0 && wealthAgg.reservePct <= 15;
    const fcFreeMonthly = state.monthlyNet - state.monthlyFixed - state.monthlySavings;
    const fcFixedShare = state.monthlyNet > 0 ? (state.monthlyFixed / state.monthlyNet) * 100 : 0;
    const fcBudgetOk =
      state.monthlyNet > 0 && fcFixedShare <= 60 && savingsRatePct >= 15 && fcFreeMonthly >= 0;
    const fcDebtOk = wealthAgg.totalDebts <= 0;
    const fcRiskOk =
      wealthAgg.grossAssets > 0 &&
      wealthAgg.kryptoPct <= 15 &&
      wealthAgg.einzelaktienPct <= 35 &&
      wealthAgg.etfsPct >= 40;
    const fcHygieneOk =
      Boolean(state.fundamentFreeTaxChecked) &&
      Boolean(state.separateEmergencyChecked) &&
      emergencyFolderList.length > 0 &&
      emergencyFolderDoneCount >= emergencyFolderList.length;
    const fundamentStrongCount = [
      fcEmergencyOk,
      fcReserveOk,
      fcBudgetOk,
      fcDebtOk,
      fcRiskOk,
      fcHygieneOk,
    ].filter(Boolean).length;

    // 01B Depot-Tracker
    const accountNameById = new Map(
      activePortfolioState.accounts.map((a) => [a.id, a.name])
    );
    const trackerPositions = activePortfolioState.positions
      .filter((pos) => !pos.isClosed)
      .map((pos) => {
        const cat = getCatalogAssetById(pos.catalogId);
        const m = calcPositionMetrics(
          pos,
          cat,
          activePortfolioState.fxUsdToEur,
          activePortfolioState.transactions
        );
        const distLabel =
          m.effectiveDistPolicy === 'acc'
            ? 'Acc'
            : m.effectiveDistPolicy === 'dist'
              ? 'Dist'
              : '–';
        return {
          id: pos.id,
          name: cat?.shortName ?? pos.customName ?? cat?.name ?? 'Position',
          ticker: cat?.ticker ?? pos.customTicker ?? '–',
          accountName: accountNameById.get(pos.accountId) ?? 'Hauptdepot',
          distLabel,
          costEuro: m.costBasisEuro,
          valueEuro: m.marketValueEuro,
          gainEuro: m.unrealizedGainEuro,
          gainPct: m.unrealizedGainPct,
        };
      });
    const xirrLedgerRes = calcLedgerXirrPct({
      positions: activePortfolioState.positions,
      transactions: activePortfolioState.transactions ?? [],
      fxUsdToEur: activePortfolioState.fxUsdToEur,
    });
    const xirrRes = xirrLedgerRes.izfPct;
    const ttwrorLedgerRes = computeLedgerTtwrorSeries({
      snapshots: activePortfolioState.portfolioSnapshots ?? [],
      transactions: activePortfolioState.transactions ?? [],
      positions: activePortfolioState.positions,
      todayIso: getLocalTodayIso(),
      liveValueEuro: portfolioAgg.totalValueEuro,
      liveCostBasisEuro: portfolioAgg.totalCostBasisEuro,
    });
    const ttwrorRes = ttwrorLedgerRes.ttwrorPct;
    const trackerTopHoldings = portfolioXRay.top10Holdings.slice(0, 6).map((h) => ({
      ticker: h.ticker,
      name: h.name,
      weightPct: h.totalPct,
      euro: h.totalEuro,
    }));

    // 02 Einstieg
    const entryBaseAmount =
      state.entrySourceMode === 'custom'
        ? Math.max(0, state.entryCustomAmount ?? 15000)
        : Math.max(0, currentReserveEuro > 0 ? currentReserveEuro : 15000);
    const entryDurMonths = clamp(Number(state.entryDuration ?? 6) || 6, 1, 24);
    const entryInvRet = Math.max(0.5, wealthAgg.investedReturn || 7.0) / 100;
    const entryCashRet = clamp(state.entryReserveRate ?? 1.5, 0, 10) / 100;
    const entryHorizonYrs = Math.max(1, Math.min(10, Math.ceil(entryDurMonths / 12) + 2));
    const entryLumpSumEndEuro = entryBaseAmount * Math.pow(1 + entryInvRet, entryHorizonYrs);
    const entryAvgInvestedFrac = Math.max(
      0.15,
      1 - entryDurMonths / (24 * entryHorizonYrs)
    );
    const entryDcaRate =
      entryInvRet * entryAvgInvestedFrac + entryCashRet * (1 - entryAvgInvestedFrac);
    const entryDcaEndEuro = entryBaseAmount * Math.pow(1 + entryDcaRate, entryHorizonYrs);
    const entryWaitCashEndEuro = entryBaseAmount * Math.pow(1 + entryCashRet, entryHorizonYrs);

    const sumWealthGroup = (grp: WealthGroup) =>
      wealthItemsList
        .filter((it) => it.group === grp)
        .reduce((s, it) => s + Math.max(0, it.amount || 0), 0);
    const currentEtfsEuro = sumWealthGroup('etfs');
    const currentEinzelaktienEuro = sumWealthGroup('einzelaktien');
    const currentKryptoEuro = sumWealthGroup('krypto');

    // 03 Kosten-Röntgen (nur Wertpapiere/Sachwerte — keine Fonds-TER auf Immobilien!)
    const costHorizon = clamp(activeProjYears, 5, 45);
    const costStart = Math.max(0, wealthAgg.securitiesCapitalEuro);
    const costGrossRet = Math.max(0.5, wealthAgg.investedReturn || 7.0);
    const costEtfFeePct = clamp(
      portfolioAgg.weightedEtfTerPct > 0
        ? portfolioAgg.weightedEtfTerPct
        : (state.switchNewFee ?? 0.2),
      0,
      5
    );
    const costBankFeePct = clamp(state.switchOldFee ?? 1.7, 0.2, 8);
    const costEtfEnd = calcFutureValue(
      costStart,
      state.monthlySavings,
      costHorizon,
      Math.max(0, costGrossRet - costEtfFeePct),
      false,
      activeSavingsEscalation
    ).total;
    const costBankEnd = calcFutureValue(
      costStart,
      state.monthlySavings,
      costHorizon,
      Math.max(0, costGrossRet - costBankFeePct),
      false,
      activeSavingsEscalation
    ).total;
    const costFeeDragEuro = Math.max(0, costEtfEnd - costBankEnd);
    const costLostWorkMonths =
      state.monthlyNet > 0 ? Math.round(costFeeDragEuro / state.monthlyNet) : 0;
    const subsList = state.subscriptionsList ?? [];
    const subscriptionsMonthlyEuro = subsList.reduce((s, it) => {
      const amt = Math.max(0, it.amount || 0);
      const mAmt =
        it.rhythm === 'quarterly' ? amt / 3 : it.rhythm === 'yearly' ? amt / 12 : amt;
      return s + mAmt;
    }, 0);
    const challenge100Base = calcFutureValue(
      state.startCapital,
      state.monthlySavings,
      costHorizon,
      weightedPlanReturn,
      false,
      activeSavingsEscalation
    ).total;
    const challenge100Plus = calcFutureValue(
      state.startCapital,
      state.monthlySavings + 100,
      costHorizon,
      weightedPlanReturn,
      false,
      activeSavingsEscalation
    ).total;

    // 04 Lebensplan & 05 Immobilie
    const enabledEvents = (state.lifeEvents ?? DEFAULT_LIFE_EVENTS).filter((e) => e.enabled);
    const activeLifeEvents = enabledEvents.slice(0, 6).map((ev) => ({
      id: ev.id,
      title: ev.title,
      ageLabel:
        ev.type === 'lumpSum' || (ev.durationMonths ?? 1) <= 1
          ? `Alter ${ev.startAge}`
          : `Alter ${ev.startAge} (${ev.durationMonths} Mt.)`,
      impactLabel:
        ev.type === 'lumpSum'
          ? `${ev.amount >= 0 ? '+' : '\u2212'}${formatEuro(Math.abs(ev.amount))} einmalig`
          : `${ev.amount >= 0 ? '+' : '\u2212'}${formatEuro(Math.abs(ev.amount))}/Mt.`,
    }));
    const baseLifePlanEnd = calcFutureValue(
      state.startCapital,
      state.monthlySavings,
      heroHorizonYears,
      weightedPlanReturn,
      false,
      activeSavingsEscalation
    ).total;
    let lifeEventCompoundedDelta = 0;
    for (const ev of enabledEvents) {
      const remYrs = Math.max(0, state.targetAge - ev.startAge);
      const totalEvCash =
        ev.type === 'lumpSum' ? ev.amount : ev.amount * Math.max(1, ev.durationMonths || 12);
      lifeEventCompoundedDelta +=
        totalEvCash * Math.pow(1 + weightedPlanReturn / 100, remYrs);
    }
    const lifePlanEndWithEventsEuro = Math.max(0, baseLifePlanEnd + lifeEventCompoundedDelta);
    const goalsList = (state.lifeGoals ?? DEFAULT_LIFE_GOALS).filter((g) => g.enabled);
    const activeGoalsTargetSumEuro = goalsList.reduce(
      (s, g) => s + Math.max(0, g.targetEuro || 0),
      0
    );
    const activeGoalsSavedSumEuro = goalsList.reduce(
      (s, g) => s + Math.max(0, g.savedEuro || 0),
      0
    );

    const rvb = state.rentVsBuy ?? DEFAULT_RENT_VS_BUY;
    const rvbStateMeta = getGermanState(rvb.rvbState ?? 'NW');
    const rvbIncludeBroker = rvb.rvbIncludeBroker ?? true;
    const rvbClosingPct =
      rvbStateMeta.grEStPct + 1.5 + (rvbIncludeBroker ? rvbStateMeta.brokerBuyerPct : 0);
    const immoClosingCostsEuro = Math.round(rvb.purchasePrice * (rvbClosingPct / 100));
    const immoLoanEuro = Math.max(
      0,
      Math.round(rvb.purchasePrice + immoClosingCostsEuro - rvb.equity)
    );
    const immoRateY1 = Math.round(
      (immoLoanEuro * ((rvb.interestRatePct + rvb.repaymentRatePct) / 100)) / 12
    );
    const immoFixedYears = rvb.rvbFixedYears ?? 10;
    const immoYears = clamp(rvb.horizonYears || 25, 10, 40);
    const followupRatePct = rvb.rvbFollowupRate ?? rvb.interestRatePct + 1.0;
    const paidOffApproxFrac = Math.min(
      0.95,
      (rvb.repaymentRatePct / 100) * Math.min(immoYears, immoFixedYears || immoYears) * 1.22
    );
    const debtAtFixed = Math.max(0, immoLoanEuro * (1 - paidOffApproxFrac));
    const remImmoYrs = Math.max(1, immoYears - immoFixedYears);
    const followupM = followupRatePct / 100 / 12;
    const immoFollowupRateEuro =
      immoFixedYears > 0 && immoFixedYears < immoYears && debtAtFixed > 0
        ? followupM > 0
          ? Math.round(
              (debtAtFixed * followupM) /
                Math.max(0.01, 1 - Math.pow(1 + followupM, -remImmoYrs * 12))
            )
          : Math.round(debtAtFixed / (remImmoYrs * 12))
        : immoRateY1;
    const immoEndPropVal =
      rvb.purchasePrice * Math.pow(1 + (rvb.appreciationPct || 1.5) / 100, immoYears);
    const immoEndDebt =
      immoFixedYears > 0 && immoFixedYears < immoYears && rvb.rvbLoanType === 'constant'
        ? Math.max(0, debtAtFixed * 0.45)
        : 0;
    const immoBuyEndNetEuro = Math.max(0, Math.round(immoEndPropVal - immoEndDebt));
    const renterMonthlyInvest = Math.max(
      0,
      immoRateY1 + (rvb.maintenanceMonthly || 300) - (rvb.monthlyRent || 1200)
    );
    const immoRentEndNetEuro = Math.round(
      calcFutureValue(
        Math.max(0, rvb.equity),
        renterMonthlyInvest,
        immoYears,
        Math.max(1, wealthAgg.investedReturn || 7.0),
        false,
        0
      ).total
    );
    const immoBreakEvenRentEuro = Math.max(
      300,
      Math.round(
        (immoLoanEuro * (rvb.interestRatePct / 100)) / 12 +
          (rvb.maintenanceMonthly || 300) -
          (rvb.purchasePrice * ((rvb.appreciationPct || 1.5) / 100)) / 12 * 0.45
      )
    );
    const immoDiff = immoBuyEndNetEuro - immoRentEndNetEuro;
    const immoWinnerSummary =
      Math.abs(immoDiff) <= 25000
        ? `Rechnerischer Gleichstand (Differenz unter 25.000 € nach ${immoYears} J.)`
        : immoDiff > 0
          ? `Eigenheim liegt nach ${immoYears} J. um ca. ${formatEuro(immoDiff)} vorn`
          : `Mieten + ETF-Depot liegt nach ${immoYears} J. um ca. ${formatEuro(Math.abs(immoDiff))} vorn`;

    // 06 Projektion (einheitliche Rendite activeBaseReturn — Finanz-Startkapital ohne unbereinigte Immobilie/Konsumschulden!)
    const projShowReal = Boolean(state.projShowReal ?? state.adjustInflation);
    const projInfl = clamp(state.projInflationPct ?? 2.0, 0, 6);
    const calcProjEnd = (rateNom: number) => {
      const eff = projShowReal
        ? ((1 + rateNom / 100) / (1 + projInfl / 100) - 1) * 100
        : rateNom;
      return calcFutureValue(
        financialProjStartEuro,
        state.monthlySavings,
        activeProjYears,
        eff,
        false,
        activeSavingsEscalation
      );
    };
    const safePlanBaseReturn = Math.max(0, activeBaseReturn);
    const projLowRes = calcProjEnd(
      Math.min(safePlanBaseReturn, Math.max(0, safePlanBaseReturn - 2))
    );
    const projPlanRes = calcProjEnd(safePlanBaseReturn);
    const projHighRes = calcProjEnd(safePlanBaseReturn + 2);
    const projRequiredAlreadyFunded = calcProjEnd(0).total >= state.targetCapital;
    let projRequiredReturnPct: number | null = null;
    if (projRequiredAlreadyFunded) {
      projRequiredReturnPct = 0;
    } else if (calcProjEnd(24).total >= state.targetCapital) {
      let lo = 0;
      let hi = 24;
      for (let i = 0; i < 36; i += 1) {
        const mid = (lo + hi) / 2;
        if (calcProjEnd(mid).total >= state.targetCapital) hi = mid;
        else lo = mid;
      }
      projRequiredReturnPct = Math.round(((lo + hi) / 2) * 10) / 10;
    }
    const coastYears67 = Math.max(1, 67 - state.age);
    const projCoastFireTodayEuro = Math.round(
      state.targetCapital / Math.pow(1 + Math.max(0.5, activeBaseReturn) / 100, coastYears67)
    );
    // Analytische Log-Normal-Quantile passend zur Portfolio-Volatilität (P10 / P50 / P90)
    const portVol =
      (wealthAgg.etfsPct / 100) * 0.147 +
      (wealthAgg.einzelaktienPct / 100) * 0.2 +
      (wealthAgg.kryptoPct / 100) * 0.45 +
      (wealthAgg.edelmetallePct / 100) * 0.14;
    const sigmaT = Math.max(0.04, portVol) * Math.sqrt(Math.max(1, activeProjYears) * 0.55);
    const driftAdj = Math.exp(-0.5 * sigmaT * sigmaT);
    const mcP50Euro = Math.round(projPlanRes.total * driftAdj);
    const mcP10Euro = Math.round(mcP50Euro * Math.exp(-1.2816 * sigmaT));
    const mcP90Euro = Math.round(mcP50Euro * Math.exp(1.2816 * sigmaT));
    const zGoal =
      state.targetCapital > 0 && mcP50Euro > 0
        ? Math.log(mcP50Euro / state.targetCapital) / Math.max(0.05, sigmaT)
        : 0;
    const mcSuccessProbPct = clamp(
      Math.round((1 / (1 + Math.exp(-1.702 * zGoal))) * 100),
      1,
      99
    );

    // 07 Stresstest (nur Finanzvermögen — Immobilien haben 0 % Aktien-Crash-Beta!)
    const stressMarketDropPct = clamp(state.stressDropPct ?? 30, 5, 65);
    const betas = state.stressAssetBetas ?? DEFAULT_STRESS_ASSET_BETAS;
    const stressFinancialBaseEuro = Math.max(0, wealthAgg.financialAssetsEuro);
    const weightedBeta =
      stressFinancialBaseEuro > 0
        ? (wealthAgg.currentReserveEuro * (betas.reserve ?? 0) +
            currentEtfsEuro * (betas.etfs ?? 1.0) +
            currentEinzelaktienEuro * (betas.einzelaktien ?? 1.15) +
            wealthAgg.currentEdelmetalleEuro * 0.35 +
            currentKryptoEuro * (betas.krypto ?? 1.6)) /
          stressFinancialBaseEuro
        : 0.0;
    const stressDepotDropPct = clamp(stressMarketDropPct * weightedBeta, 0, 90);
    const stressLossTodayEuro = Math.round(
      stressFinancialBaseEuro * (stressDepotDropPct / 100)
    );
    const stressLossAtTargetEuro = Math.round(
      state.targetCapital * (stressDepotDropPct / 100)
    );
    const stressTroughEuro = Math.max(
      0,
      Math.round(stressFinancialBaseEuro - stressLossTodayEuro)
    );
    const mRecRate = Math.pow(1 + Math.max(1, weightedPlanReturn) / 100, 1 / 12) - 1;
    let recWithM = 0;
    let recNoM = 0;
    if (stressLossTodayEuro > 0) {
      let bW = stressTroughEuro;
      let bN = stressTroughEuro;
      for (let m = 1; m <= 360; m += 1) {
        bW = bW * (1 + mRecRate) + state.monthlySavings;
        bN = bN * (1 + mRecRate);
        if (recWithM === 0 && bW >= stressFinancialBaseEuro) recWithM = m;
        if (recNoM === 0 && bN >= stressFinancialBaseEuro) recNoM = m;
        if (recWithM > 0 && recNoM > 0) break;
      }
    }
    const fmtMonths = (m: number) =>
      stressLossTodayEuro <= 0
        ? 'Sofort (0 Mt.)'
        : m <= 0
          ? '> 30 J.'
          : m < 24
            ? `ca. ${m} Monate`
            : `ca. ${(m / 12).toFixed(1).replace('.', ',')} Jahre`;
    const jobMonths = clamp(state.stressJobLossMonths ?? 6, 1, 18);
    const jobIncomePct = clamp(state.stressJobLossIncomePct ?? 60, 0, 100);
    const jobLiving = Math.max(0, state.stressJobLossLivingCost ?? 600);
    const jobGapTotal =
      Math.max(0, state.monthlyFixed + jobLiving - state.monthlyNet * (jobIncomePct / 100)) *
      jobMonths;

    // 08 Stellschrauben & 09 Entnahme & Rente
    const baseStell = calcFutureValue(
      financialProjStartEuro,
      state.monthlySavings,
      activeProjYears,
      activeBaseReturn,
      projShowReal,
      activeSavingsEscalation
    ).total;
    const leverPlus150SaveDeltaEuro = Math.round(
      calcFutureValue(
        wealthAgg.grossAssets,
        state.monthlySavings + 150,
        activeProjYears,
        activeBaseReturn,
        projShowReal,
        activeSavingsEscalation
      ).total - baseStell
    );
    const leverPlus3YearsDeltaEuro = Math.round(
      calcFutureValue(
        wealthAgg.grossAssets,
        state.monthlySavings,
        activeProjYears + 3,
        activeBaseReturn,
        projShowReal,
        activeSavingsEscalation
      ).total - baseStell
    );
    const leverPlus1PctReturnDeltaEuro = Math.round(
      calcFutureValue(
        wealthAgg.grossAssets,
        state.monthlySavings,
        activeProjYears,
        activeBaseReturn + 1,
        projShowReal,
        activeSavingsEscalation
      ).total - baseStell
    );
    const customAllocSummary = `Liquidität ${(state.customAlloc.notgroschen ?? 0) + (state.customAlloc.reserve ?? 0)} % · ETFs ${state.customAlloc.etfs ?? 0} % · Aktien ${state.customAlloc.einzelaktien ?? 0} % · Krypto ${state.customAlloc.krypto ?? 0} %`;

    const fireSwrPct = clamp(state.retireSwrPct ?? 3.5, 2.0, 6.0);
    const fireSpendingTodayEuro = Math.max(500, state.retireSpendingToday ?? 2500);
    const firePensionAge = clamp(Math.round(state.retirePensionAge ?? 67), 63, 69);
    const fireExitAge = clamp(
      Math.round(state.retireExitAge ?? firePensionAge),
      Math.min(state.age + 1, firePensionAge),
      firePensionAge
    );
    const fullFireTargetEuro = Math.round((fireSpendingTodayEuro * 12) / (fireSwrPct / 100));
    const baristaGap = Math.max(0, fireSpendingTodayEuro - (state.retireBaristaIncome ?? 1000));
    const baristaFireTargetEuro = Math.round((baristaGap * 12) / (fireSwrPct / 100));
    const yearsToExit = Math.max(0, fireExitAge - state.age);
    const realRetDec =
      (1 + Math.max(0.5, weightedPlanReturn) / 100) /
        (1 + clamp(state.retireInflationPct ?? 2.0, 0, 6) / 100) -
      1;
    const coastFireTargetEuro = Math.round(
      fullFireTargetEuro / Math.pow(1 + Math.max(0.005, realRetDec), yearsToExit)
    );
    const pensionNetToday = Math.max(0, state.retirePensionNetToday ?? 1400);
    const otherIncToday = Math.max(0, state.retireOtherIncomeToday ?? 0);
    const pensionGapTodayEuro = Math.max(
      0,
      Math.round(fireSpendingTodayEuro - pensionNetToday - otherIncToday)
    );
    const yearsToPension = Math.max(0, firePensionAge - state.age);
    const pensionInflFactor = Math.pow(
      1 + clamp(state.retireInflationPct ?? 2.0, 0, 6) / 100,
      yearsToPension
    );
    const pensionGapAtStartNominalEuro = Math.round(pensionGapTodayEuro * pensionInflFactor);
    const pensionRequiredPreserveEuro = Math.round(
      (pensionGapTodayEuro * 12) / (fireSwrPct / 100)
    );
    const retireYears = Math.max(10, (state.retireEndAge ?? 95) - firePensionAge);
    const swrDec = fireSwrPct / 100;
    const annuityFactor =
      swrDec > 0 ? (1 - Math.pow(1 + swrDec, -retireYears)) / swrDec : retireYears;
    const pensionRequiredDepleteEuro = Math.round(pensionGapTodayEuro * 12 * annuityFactor);
    const bCashYrs = clamp(state.bucketCashYears ?? 2, 1, 5);
    const bResYrs = clamp(state.bucketReserveYears ?? 4, 1, 10);
    const annualGapNeed = Math.max(12000, pensionGapTodayEuro * 12);
    const bucketPool = Math.max(state.targetCapital, pensionRequiredPreserveEuro);
    const bucketCashEuro = Math.min(bucketPool, Math.round(annualGapNeed * bCashYrs));
    const bucketReserveEuro = Math.min(
      Math.max(0, bucketPool - bucketCashEuro),
      Math.round(annualGapNeed * bResYrs)
    );
    const bucketEquityEuro = Math.max(0, Math.round(bucketPool - bucketCashEuro - bucketReserveEuro));

    // 10 Steuern & FIFO & 11 Vermächtnis
    const taxKiStPct = state.taxFifoKiStPct ?? state.taxConfig?.kirchensteuerPct ?? 0;
    const kDec = taxKiStPct / 100;
    const baseCapTaxRate =
      kDec > 0 ? (0.25 / (1 + 0.25 * kDec)) * (1 + 0.055 + kDec) : 0.26375;
    const effEtfTaxRate = baseCapTaxRate * 0.7; // 30 % Teilfreistellung Aktien-ETF
    const fifoWithdrawalEuro = Math.max(
      10000,
      Math.round(state.taxConfig?.fifoWithdrawal ?? 50000)
    );
    const fifoSplitYears = state.taxFifoSplitYears ?? state.taxConfig?.splitYears ?? 10;
    // Älteste Tranchen tragen typischerweise ~62 % Gewinnanteil, jüngere nach Splitting ~34 %
    const fifoTaxSingleDepotEuro = Math.round(fifoWithdrawalEuro * 0.62 * effEtfTaxRate);
    const fifoTaxSplitDepotEuro =
      fifoSplitYears > 0
        ? Math.round(fifoWithdrawalEuro * 0.34 * effEtfTaxRate)
        : fifoTaxSingleDepotEuro;
    const fifoTaxDeferredEuro = Math.max(0, fifoTaxSingleDepotEuro - fifoTaxSplitDepotEuro);

    const vpBasiszins =
      state.vpTaxYearPreset === '2027custom'
        ? clamp(state.vpBasiszinsPct ?? 3.2, 0, 6)
        : 3.2;
    let vorabAfterTfsEuro = 0;
    let vorabEstimatedTaxEuro = 0;
    if (state.vpInputMode === 'depot') {
      const vpDepotRes = computeDepotVorabpauschale({
        portfolioState: activePortfolioState,
        taxYear: state.vpTaxYearPreset === '2027custom' ? 2027 : 2026,
        activeBasiszinsPct: vpBasiszins,
        combinedTaxRate: baseCapTaxRate,
        fallbackAnnualGainPct: state.vpAnnualGainPct ?? 7.0,
        allowanceTotal: heroFsaLimitEuro,
        allowanceUsed: state.vpAllowanceUsed ?? 0,
        etfOverrides: state.vpEtfOverrides,
        accountFsaMap: state.vpAccountFsaByYear,
      });
      vorabAfterTfsEuro = Math.round(vpDepotRes.afterTfsEuro);
      vorabEstimatedTaxEuro = Math.round(vpDepotRes.estimatedCashTaxEuro);
    } else {
      const etfCapForVp =
        state.vpUseFundamentEtf !== false
          ? Math.max(0, currentEtfsEuro || 15000)
          : Math.max(0, state.vpEtfValue ?? 15000);
      const vpGainPct = state.vpAnnualGainPct ?? 7.0;
      const vpDistEuro = state.vpDistributionsEuro ?? 0;
      const basisertrag = etfCapForVp * (vpBasiszins / 100) * 0.7;
      const realGain = etfCapForVp * (vpGainPct / 100);
      const rawVorab = Math.max(0, Math.min(basisertrag, realGain) - vpDistEuro);
      const tfsFactor =
        state.vpFundType === 'mixed' ? 0.85 : state.vpFundType === 'bond' ? 1.0 : 0.7;
      vorabAfterTfsEuro = Math.round(rawVorab * tfsFactor);
      const freeFsaLeft = Math.max(
        0,
        heroFsaLimitEuro - (state.vpAllowanceUsed ?? 0)
      );
      vorabEstimatedTaxEuro = Math.round(
        Math.max(0, vorabAfterTfsEuro - freeFsaLeft) * baseCapTaxRate
      );
    }

    const genRate = Math.max(0.01, weightedPlanReturn / 100);
    const gen1EndEuro = Math.round(projPlanRes.total);
    const gen2EndEuro = Math.round(gen1EndEuro * Math.pow(1 + genRate, 30));
    const gen3EndEuro = Math.round(gen2EndEuro * Math.pow(1 + genRate, 30));
    const erbAllowances: Record<string, number> = {
      spouse: 500000,
      child: 400000,
      grandchild: 200000,
      grandchildOrphan: 400000,
      parents: state.erbTransferMode === 'inherit' ? 100000 : 20000,
      sibling: 20000,
      unmarried: 20000,
    };
    const relAllowance =
      erbAllowances[state.erbRelation ?? 'child'] ?? (state.erbCustomAllowance ?? 400000);
    const erbPrimaryAllowanceEuro =
      state.erbRelation === 'child' && state.erbBothParents
        ? relAllowance * 2
        : relAllowance;
    const famStatus = state.erbFamilyStatus ?? 'single';
    const kidsCount = state.erbChildrenCount ?? 0;
    const erbLegalOrderSummary =
      famStatus === 'single'
        ? kidsCount > 0
          ? `100 % zu gleichen Teilen an deine ${kidsCount} Kinder (1. Ordnung, § 1924 BGB).`
          : '100 % an Eltern bzw. Geschwister (2. Ordnung, § 1925 BGB) – unverheiratete Partner gehen ohne Testament leer aus.'
        : kidsCount > 0
          ? famStatus === 'marriedGuetertrennung'
            ? `Ehepartner & ${kidsCount} Kind(er) zu gleichen Teilen (Gütertrennung, § 1931 Abs. 4 BGB).`
            : `50 % Ehepartner (inkl. Zugewinnausgleich) · 50 % verteilt auf ${kidsCount} Kind(er) (§§ 1931, 1371 BGB).`
          : '75 % Ehepartner · 25 % an Eltern/Geschwister des Erblassers (2. Ordnung, § 1931 BGB – ohne Testament erbt der Ehepartner nicht automatisch allein!).';

    // 12 Regeln & Audit
    const ipsRebalanceLabel =
      (state.ipsRebalanceCadence ?? 'yearly') === 'halfyear'
        ? `ab ±${state.ipsRebalanceBandPct ?? 5}\u00a0% Abweichung · halbjährlich`
        : `ab ±${state.ipsRebalanceBandPct ?? 5}\u00a0% Abweichung · jährlich`;
    const recentDecisionsSummary = (state.decisionLog ?? []).slice(0, 3).map((d) => ({
      date: formatDateDE(d.date),
      title: d.title,
    }));

    return {
      ownerName: displayName,
      updatedAtIso: state.updatedAt,
      age: state.age,
      targetAge: state.targetAge,
      horizonYears: heroHorizonYears,
      maritalLabel: heroIsMarried ? 'Verheiratet / Eingetr. Lebensp.' : 'Ledig',
      gueterstandLabel: !heroIsMarried
        ? '– (Ledig)'
        : state.erbFamilyStatus === 'marriedGuetertrennung'
          ? 'Gütertrennung'
          : 'Zugewinngemeinschaft',
      childrenCount: kidsCount,
      churchTaxPct: taxKiStPct,
      bundeslandLabel: `${heroStateMeta.name} (${formatPercent(heroStateMeta.grEStPct, 1, 1)} GrESt)`,
      savingsDynamicPct: activeSavingsEscalation,
      inflationPct: projInfl,
      pensionAge: firePensionAge,
      pensionNetTodayEuro: pensionNetToday,

      grossAssetsEuro: Math.round(wealthAgg.grossAssets),
      debtsEuro: Math.round(wealthAgg.totalDebts),
      netWorthEuro: Math.round(wealthAgg.netWorth),
      financialStartEuro: Math.round(financialProjStartEuro),
      securitiesCapitalEuro: Math.round(wealthAgg.securitiesCapitalEuro),
      targetCapitalEuro: Math.round(state.targetCapital),
      monthlyNetEuro: Math.round(state.monthlyNet),
      monthlyFixedEuro: Math.round(state.monthlyFixed),
      monthlyFreeEuro: Math.round(fcFreeMonthly),
      monthlySavingsEuro: Math.round(state.monthlySavings),
      savingsRatePct,
      weightedReturnPct: weightedPlanReturn,
      realReturnPct: realPlanReturnPct,
      emergencyCurrentEuro: Math.round(currentNotgroschenEuro),
      emergencyTargetEuro: Math.round(emergencyTargetEuro),
      emergencyMonths: state.emergencyTargetMonths,
      reserveCurrentEuro: Math.round(currentReserveEuro),
      investedCapitalEuro: Math.round(investedCapitalEuro),
      wealthRows,
      fundamentStrongCount,
      fundamentTotalChecks: 6,

      trackerPositions,
      trackerTotalValueEuro: portfolioAgg.totalValueEuro,
      trackerCostBasisEuro: hasTrackerKnownCostBasis ? portfolioAgg.totalCostBasisEuro : null,
      trackerGainEuro: hasTrackerKnownCostBasis ? portfolioAgg.totalGainEuro : null,
      trackerGainPct: hasTrackerKnownCostBasis ? portfolioAgg.totalGainPct : null,
      trackerWeightedTerPct: portfolioAgg.weightedEtfTerPct,
      trackerAnnualDividendEuro: portfolioAgg.expectedAnnualDividendEuro,
      trackerDividendYieldPct:
        portfolioAgg.totalValueEuro > 0
          ? (portfolioAgg.expectedAnnualDividendEuro / portfolioAgg.totalValueEuro) * 100
          : 0,
      trackerYocPct:
        hasTrackerKnownCostBasis && portfolioAgg.totalCostBasisEuro > 0
          ? (portfolioAgg.expectedAnnualDividendEuro / portfolioAgg.totalCostBasisEuro) * 100
          : null,
      trackerXirrPct: xirrRes,
      trackerTtwrorPct: ttwrorRes,
      trackerTopHoldings,
      trackerUsSharePct: portfolioXRay.usPct,

      entryInvestAmountEuro: Math.round(entryBaseAmount),
      entryDurationLabel: `${entryDurMonths} Monate`,
      entryCadenceLabel:
        state.entryCadence === 'biweekly'
          ? '14-tägig'
          : state.entryCadence === 'quarterly'
            ? 'Quartalsweise'
            : 'Monatlich',
      entryLumpSumEndEuro: Math.round(entryLumpSumEndEuro),
      entryDcaEndEuro: Math.round(entryDcaEndEuro),
      entryWaitCashEndEuro: Math.round(entryWaitCashEndEuro),

      costHorizonYears: costHorizon,
      costEtfFeePct,
      costBankFeePct,
      costEtfEndEuro: Math.round(costEtfEnd),
      costBankEndEuro: Math.round(costBankEnd),
      costFeeDragEuro: Math.round(costFeeDragEuro),
      costLostWorkMonths,
      subscriptionsMonthlyEuro: Math.round(subscriptionsMonthlyEuro),
      subscriptionsCount: subsList.length,
      challenge100GainEuro: Math.max(0, Math.round(challenge100Plus - challenge100Base)),

      activeLifeEvents,
      lifePlanEndWithEventsEuro: Math.round(lifePlanEndWithEventsEuro),
      lifePlanDeltaEuro: Math.round(lifePlanEndWithEventsEuro - baseLifePlanEnd),
      activeGoalsCount: goalsList.length,
      activeGoalsTargetSumEuro: Math.round(activeGoalsTargetSumEuro),
      activeGoalsSavedSumEuro: Math.round(activeGoalsSavedSumEuro),

      immoHorizonYears: immoYears,
      immoPurchasePriceEuro: Math.round(rvb.purchasePrice),
      immoEquityEuro: Math.round(rvb.equity),
      immoClosingCostsEuro,
      immoLoanEuro,
      immoInterestRatePct: rvb.interestRatePct,
      immoRepaymentPct: rvb.repaymentRatePct,
      immoFixedYears,
      immoMonthlyRateY1Euro: immoRateY1,
      immoFollowupRateEuro,
      immoMonthlyRentEuro: Math.round(rvb.monthlyRent),
      immoBreakEvenRentEuro,
      immoBuyEndNetEuro,
      immoRentEndNetEuro,
      immoWinnerSummary,

      projHorizonYears: activeProjYears,
      projBaseReturnPct: activeBaseReturn,
      projContribTotalEuro: Math.round(projPlanRes.contributions),
      projLowEndEuro: Math.round(projLowRes.total),
      projPlanEndEuro: Math.round(projPlanRes.total),
      projHighEndEuro: Math.round(projHighRes.total),
      projTargetHitYear: extendedTargetHitYear,
      projRequiredReturnPct,
      projRequiredAlreadyFunded,
      projCoastFireTodayEuro,
      mcP10Euro,
      mcP50Euro,
      mcP90Euro,
      mcSuccessProbPct,

      stressMarketDropPct,
      stressDepotDropPct,
      stressLossTodayEuro,
      stressLossAtTargetEuro,
      stressTroughEuro,
      stressRecoveryWithSavingsLabel: fmtMonths(recWithM),
      stressRecoveryNoSavingsLabel: fmtMonths(recNoM),
      stressJobLossMonths: jobMonths,
      stressJobLossCovered: jobGapTotal <= currentNotgroschenEuro,

      leverPlus150SaveDeltaEuro,
      leverPlus3YearsDeltaEuro,
      leverPlus1PctReturnDeltaEuro,
      customAllocSummary,
      customPlanEndEuro: Math.round(customEnd.total),

      fireSwrPct,
      fireSpendingTodayEuro,
      fireExitAge,
      coastFireTargetEuro,
      baristaFireTargetEuro,
      fullFireTargetEuro,
      pensionGapTodayEuro,
      pensionGapAtStartNominalEuro,
      pensionRequiredPreserveEuro,
      pensionRequiredDepleteEuro,
      bucketCashYears: bCashYrs,
      bucketReserveYears: bResYrs,
      bucketCashEuro,
      bucketReserveEuro,
      bucketEquityEuro,

      taxKiStPct,
      taxAbgeltungEffEtfPct: effEtfTaxRate * 100,
      fifoSplitYears,
      fifoWithdrawalEuro,
      fifoTaxSingleDepotEuro,
      fifoTaxSplitDepotEuro,
      fifoTaxDeferredEuro,
      vorabBasiszinsPct: vpBasiszins,
      vorabAfterTfsEuro,
      vorabEstimatedTaxEuro,
      fsaAllowanceTotalEuro: heroFsaLimitEuro,
      fsaDistributedEuro: heroFsaTotalEuro,
      fsaCashInterestHintEuro: Math.round(fundamentCashInterestEstEuro),
      gen1EndEuro,
      gen2EndEuro,
      gen3EndEuro,
      erbTransferModeLabel:
        state.erbTransferMode === 'inherit' ? 'Erbfall' : 'Schenkung zu Lebzeiten',
      erbPrimaryAllowanceEuro,
      erbLegalOrderSummary,

      maturityScorePct: heroMaturityPct,
      pillars: heroPillars,
      ipsMaxStockPct: state.ipsMaxStockPct ?? 25,
      ipsMaxCryptoPct: state.ipsMaxCryptoPct ?? 5,
      ipsRebalanceLabel,
      ipsCoolDownHours: state.ipsCoolDownHours ?? 72,
      modulesDoneCount,
      modulesTotalCount: MODULES_16.length,
      emergencyDoneCount: emergencyFolderDoneCount,
      emergencyTotalCount: emergencyFolderList.length,
      auditDoneCount: heroAuditDoneCount,
      auditTotalCount: AUDIT_PROTOCOL_ITEMS.length,
      manifestSigned: Boolean(state.manifestSigned),
      recentDecisionsSummary,
      isPreviewMode: !isUnlocked,
    };
  }, [
    isUnlocked,
    state,
    displayName,
    heroHorizonYears,
    heroIsMarried,
    heroStateMeta,
    activeSavingsEscalation,
    wealthItemsList,
    wealthAgg,
    nonMortgageDebtsEuro,
    financialProjStartEuro,
    emergencyTargetEuro,
    currentNotgroschenEuro,
    currentReserveEuro,
    investedCapitalEuro,
    savingsRatePct,
    weightedPlanReturn,
    realPlanReturnPct,
    emergencyFolderList.length,
    emergencyFolderDoneCount,
    activePortfolioState,
    portfolioAgg,
    portfolioXRay,
    hasTrackerKnownCostBasis,
    activeProjYears,
    activeBaseReturn,
    extendedTargetHitYear,
    customEnd.total,
    heroFsaLimitEuro,
    heroFsaTotalEuro,
    fundamentCashInterestEstEuro,
    heroMaturityPct,
    heroPillars,
    modulesDoneCount,
    heroAuditDoneCount,
  ]);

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

        :root {
          --yc-mobile-nav-h: 64px;
        }

        @media screen {
          .wb-tab-hidden { display: none !important; }
          .wb-root select:not([multiple]):not(.bg-transparent) {
            height: 44px;
            padding-top: 0;
            padding-bottom: 0;
            line-height: 44px;
          }
        }

        @media screen and (max-width: 1023px) {
          .wb-mobile-flat-sub {
            border: 0 !important;
            border-top: 1px solid rgba(255, 255, 255, 0.07) !important;
            border-radius: 0 !important;
            background: transparent !important;
            padding: 1rem 0 0 0 !important;
            box-shadow: none !important;
          }
          .wb-mobile-flat-sub-no-top {
            border: 0 !important;
            border-radius: 0 !important;
            background: transparent !important;
            padding: 0.25rem 0 0 0 !important;
            box-shadow: none !important;
          }
        }
        @media screen and (min-width: 1024px) {
          .wb-quiet-info [data-info-tooltip='true'] {
            opacity: 0.6;
            border-color: rgba(224, 147, 122, 0.25);
            color: rgba(224, 147, 122, 0.72);
            background-color: rgba(224, 147, 122, 0.04);
          }
          .wb-quiet-info [data-info-tooltip='true']:hover,
          .wb-quiet-info [data-info-tooltip='true']:focus-visible {
            opacity: 1;
            border-color: rgba(224, 147, 122, 0.9);
            color: #e0937a;
            background-color: rgba(224, 147, 122, 0.15);
          }
        }
      `}</style>

      {/* Eigenständige Kupfer-Scroll-Fortschrittslinie (rein über DOM-Ref / GPU ohne React-Re-Renders) */}
      <div
        ref={progressBarTrackRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="wb-no-print fixed top-0 left-0 right-0 h-[2px] z-[110] bg-[#0a0a0a]/80 pointer-events-none overflow-hidden transition-opacity duration-150 motion-reduce:transition-none"
      >
        <div
          ref={progressBarFillRef}
          className="h-full w-full origin-left bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#efe7dd] will-change-transform"
          style={{ transform: 'translate3d(0,0,0) scaleX(0)' }}
        />
      </div>

      {/* Statischer Layout-Spacer für Desktop fixed-Navbar (1:1 h-28 = 112px wie src/App.tsx) */}
      <div aria-hidden="true" className="wb-no-print hidden lg:block h-[112px] shrink-0" />

      {/* Isolierte Desktop-Navbar (1:1 Muster & Werte aus src/App.tsx, eigener State -> 0 Re-Renders von FinanzDashboard) */}
      <DashboardDesktopHeader
        isPrivate={isPrivate}
        onTogglePrivacy={togglePrivacy}
        onOpenSearch={() => setIsCommandPaletteOpen(true)}
        onBack={onBack}
        onLogoClick={onLogoClick}
        onOpenAudit={onOpenAudit}
      />

      {/* Hero Kopfbereich mit asymmetrischem Finanz-Dossier-Panel (PDF über eigenes Quiet-Luxury-PrintDossierView) */}
      <section className="wb-no-print relative overflow-hidden border-b border-[#e0937a]/15 bg-[#1a1a1a] px-4 py-8 sm:px-6 sm:py-11 lg:px-10">
        <div className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-[#e0937a]/10 blur-3xl wb-no-print" />
        <div className="relative z-10 mx-auto max-w-[1440px]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-end">
            {/* Linke Typografie (Mobil zentriert, Desktop lg: unverändert linksbündig) */}
            <div className="lg:col-span-6 flex flex-col items-center text-center lg:items-start lg:text-left">
              {!logoError && (
                <img
                  src={LOGO_SRC}
                  alt="Yagibasan Capital Logo"
                  onError={() => setLogoError(true)}
                  className="wb-no-print w-24 sm:w-28 h-auto mb-3 object-contain drop-shadow-[0_0_15px_rgba(224,147,122,0.25)]"
                />
              )}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-2">
                <p className="wb-print-accent text-[11px] sm:text-xs font-bold uppercase tracking-[0.22em] text-[#e0937a] whitespace-nowrap">
                  WERTE FÜR GENERATIONEN
                </p>
                {!isUnlocked ? (
                  <span className="wb-no-print inline-flex items-center gap-1 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#e0937a] whitespace-nowrap">
                    <Lock className="h-2.5 w-2.5" /> Vorschau-Modus
                  </span>
                ) : (
                  <span className={`wb-no-print inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${STATUS_POSITIVE.pill}`}>
                    <Unlock className="h-2.5 w-2.5" /> Mentoring freigeschaltet
                  </span>
                )}
              </div>
              <h1 className="wb-print-ink mt-2.5 flex flex-col items-center lg:items-start font-serif-elegant text-3xl sm:text-4xl lg:text-[46px] font-normal tracking-[-0.02em] text-[#efe7dd]">
                <span className="block font-serif-elegant font-normal not-italic text-[#efe7dd] leading-[1.15]">
                  Dein persönliches
                </span>
                <span className="block w-fit font-serif-elegant font-normal italic bg-gradient-to-r from-[#f3c1ae] via-[#e0937a] to-[#c97a63] bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(224,147,122,0.22)] leading-[1.18] pb-2.5 -mb-2.5 pr-2 whitespace-nowrap">
                  Finanz-Dashboard
                </span>
              </h1>
              <p className="wb-print-muted mt-3 text-sm sm:text-base font-light leading-relaxed text-[#efe7dd]/80 max-w-[56ch] text-balance">
                Deine komplette Finanzwelt an einem Ort. Vom groben Überblick bis ins letzte Detail. Gebaut, damit du deine eigenen Entscheidungen sicher triffst.
              </p>
            </div>

            {/* Rechtes asymmetrisches Finanz-Dossier-Panel */}
            <div className="lg:col-span-6 space-y-3">
              <div className={`wb-card wb-print-bg-soft relative overflow-hidden ${SURFACE_STAGE} p-4 sm:p-5`}>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e0937a]/70 to-transparent wb-no-print"
                />

                {/* Obere Dossier-Zeile */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] whitespace-nowrap ${
                      isUnlocked
                        ? STATUS_POSITIVE.pill
                        : 'border-[#e0937a]/40 bg-[#e0937a]/10 text-[#e0937a]'
                    }`}
                  >
                    {isUnlocked
                      ? 'Persönliches Profil'
                      : hasUserModifiedProfile
                        ? 'Dein Profil'
                        : 'Beispiel-Profil'}
                  </span>
                  <span className="wb-print-muted text-[11px] font-medium text-[#efe7dd]/75 tabular-nums whitespace-nowrap">
                    Stand: {formatDateDE(state.updatedAt)}
                  </span>
                </div>

                {/* Persönliche Begrüßung + Link zum Name-Feld + ruhige Kontext-Unterzeile */}
                <div className="mt-3 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="wb-print-ink font-serif-elegant text-2xl sm:text-[26px] font-bold text-[#efe7dd] leading-tight">
                      {cleanName ? `Hallo ${cleanName}` : 'Hallo'}
                    </p>
                    <button
                      type="button"
                      onClick={handleFocusNameInput}
                      className="wb-no-print min-h-[32px] text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] underline underline-offset-4 transition cursor-pointer bg-transparent border-0"
                    >
                      {showEnterNameCta ? 'Eigenen Namen eintragen →' : 'Name ändern'}
                    </button>
                  </div>
                  <p className="wb-print-muted text-[11.5px] text-[#efe7dd]/[0.68] tabular-nums leading-snug">
                    Alter {state.age} → Zielalter {state.targetAge} ({heroHorizonYears}&nbsp;J.) ·{' '}
                    {heroIsMarried ? 'Verheiratet' : 'Ledig'} · {heroStateMeta.name}
                  </p>
                </div>

                {/* 2-Spalten-KPI-Zeile */}
                <div className="mt-4 grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                      {wealthAgg.totalDebts > 0 ? 'Nettovermögen' : 'Gesamtvermögen'}
                    </p>
                    <p className="yc-privacy-masked wb-print-accent mt-0.5 pr-0.5 font-serif-elegant text-xl sm:text-2xl font-bold leading-snug text-[#e0937a] antialiased">
                      <span className="tabular-nums">
                        {formatEuro(
                          wealthAgg.totalDebts > 0
                            ? wealthAgg.netWorth
                            : wealthAgg.grossAssets
                        )
                          .replace(/\s*€$/, '')}
                      </span>
                      <span className="font-['Montserrat',sans-serif] text-[0.84em] font-semibold pl-[0.14em]">
                        €
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="wb-print-muted text-[10px] font-semibold uppercase tracking-wider text-[#efe7dd]/70">
                      Zielwert
                    </p>
                    <p className="yc-privacy-masked wb-print-ink mt-0.5 font-serif-elegant text-xl sm:text-2xl font-bold text-[#efe7dd] tabular-nums">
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
                      {targetRemainingEuro > 0 ? (
                        <>
                          noch{' '}
                          <span className="yc-privacy-masked">
                            {formatEuro(targetRemainingEuro)}
                          </span>
                        </>
                      ) : (
                        'Ziel erreicht'
                      )}
                    </span>
                  </div>
                </div>

                {/* Kompakte 4er-Mini-Kennzahlenleiste (live aus Fundament & Regeln) */}
                <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-white/10 tabular-nums">
                  <div className="rounded-xl border border-white/[0.08] bg-[#141312] px-2.5 py-2">
                    <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 truncate">
                      Sparquote
                    </p>
                    <p className="mt-0.5 text-xs sm:text-[13px] font-bold text-[#efe7dd]">
                      {formatPercent(savingsRatePct, 1, 1)}
                    </p>
                    <p className="yc-privacy-masked text-[10px] text-[#efe7dd]/55 truncate">
                      {formatEuro(state.monthlySavings)}/Mt.
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#141312] px-2.5 py-2">
                    <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 truncate">
                      Notgroschen
                    </p>
                    <p
                      className={`mt-0.5 text-xs sm:text-[13px] font-bold ${
                        emergencyProgressPct >= 100
                          ? STATUS_POSITIVE.text
                          : 'text-[#efe7dd]'
                      }`}
                    >
                      {Math.round(emergencyProgressPct)}&nbsp;%
                    </p>
                    <p className="yc-privacy-masked text-[10px] text-[#efe7dd]/55 truncate">
                      {formatEuro(currentNotgroschenEuro)} / {formatEuro(emergencyTargetEuro)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#141312] px-2.5 py-2">
                    <p className="text-[9.5px] font-semibold uppercase tracking-wider text-[#efe7dd]/55 truncate">
                      Modell-Rendite
                    </p>
                    <p className="mt-0.5 text-xs sm:text-[13px] font-bold text-[#e0937a]">
                      {formatPercent(weightedPlanReturn, 2, 2)}
                    </p>
                    <p className="text-[10px] text-[#efe7dd]/55 truncate">p. a. (Mix)</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectTab('regeln')}
                    title="Zum 6-Säulen-Yagibasan-Score in Tab 13 (Regeln & Audit) springen"
                    className="group min-h-[44px] rounded-xl border border-[#e0937a]/45 bg-[#161312] px-2 py-2 text-left hover:border-[#e0937a]/70 hover:bg-[#e0937a]/[0.12] transition cursor-pointer"
                  >
                    <p className="flex items-center justify-between gap-0.5 text-[8.5px] xl:text-[9px] font-semibold uppercase tracking-[0.01em] text-[#e0937a]/85">
                      <span className="whitespace-nowrap">Yagibasan-Score</span>
                      <ArrowRight className="h-2.5 w-2.5 xl:h-3 xl:w-3 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </p>
                    <p className="mt-0.5 text-xs sm:text-[13px] font-bold text-[#efe7dd]">
                      {heroMaturityPct}&nbsp;%
                    </p>
                    <p className="text-[10px] text-[#e0937a]/85 truncate">→ Tab 13</p>
                  </button>
                </div>
              </div>

              {/* 3–4 ruhige Alltags-Pill-Buttons (Zurücksetzen liegt sicher in Sidebar / Alle 13 / Backup) */}
              <div
                data-profile-action-row="true"
                className="wb-no-print grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:flex-nowrap lg:gap-1.5 2xl:gap-2"
              >
                <button
                  type="button"
                  onClick={handlePdfClick}
                  disabled={pdfProgress !== null}
                  title="Kompaktes A4-Finanz-Dossier als echte PDF-Datei speichern (Desktop, iOS & Android)"
                  className="inline-flex min-h-[44px] sm:flex-none lg:flex-1 items-center justify-center gap-1 xl:gap-1.5 rounded-full border border-white/15 bg-[#111111]/90 px-3 lg:px-2.5 xl:px-3 py-2 text-xs lg:text-[11px] xl:text-[11.5px] 2xl:text-xs font-medium text-[#efe7dd] hover:border-[#e0937a]/55 hover:text-[#e0937a] hover:bg-[#e0937a]/10 transition cursor-pointer whitespace-nowrap disabled:opacity-65 disabled:cursor-wait"
                >
                  {pdfProgress !== null ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#e0937a]" />
                      <span>
                        {pdfProgress.total > 1
                          ? `PDF (${pdfProgress.current}/${pdfProgress.total}) …`
                          : 'PDF wird erstellt …'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Printer className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                      <span>Als PDF speichern</span>
                    </>
                  )}
                  {!isUnlocked && !PREVIEW_FEATURES.pdfExportOpen && pdfProgress === null && (
                    <Lock className="h-3 w-3 shrink-0 text-[#e0937a]/85" />
                  )}
                </button>

                {TAB_GUIDES[activeTab] && (
                  <button
                    type="button"
                    onClick={handleShowGuide}
                    className={`inline-flex min-h-[44px] sm:flex-none lg:flex-1 items-center justify-center gap-1 xl:gap-1.5 rounded-full border px-3 lg:px-2.5 xl:px-3 py-2 text-xs lg:text-[11px] xl:text-[11.5px] 2xl:text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      !isGuideDismissed
                        ? 'border-[#e0937a]/55 bg-[#e0937a]/[0.12] text-[#efe7dd]'
                        : 'border-white/15 bg-[#111111]/90 text-[#efe7dd]/90 hover:border-[#e0937a]/50 hover:text-[#efe7dd]'
                    }`}
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>Anleitung</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenBackupModal('overview')}
                  data-profile-backup-btn="true"
                  className="inline-flex min-h-[44px] sm:flex-none lg:flex-1 items-center justify-center gap-1 xl:gap-1.5 rounded-full border border-white/15 bg-[#111111]/90 px-3 lg:px-2.5 xl:px-3 py-2 text-xs lg:text-[11px] xl:text-[11.5px] 2xl:text-xs font-medium text-[#efe7dd]/90 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                >
                  <Database className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                  <span>Backup</span>
                </button>

                {!isUnlocked ? (
                  <button
                    type="button"
                    onClick={handleOpenCodeModal}
                    className={`inline-flex min-h-[44px] sm:flex-none lg:flex-1 items-center justify-center gap-1 xl:gap-1.5 rounded-full border border-[#e0937a]/45 bg-[#e0937a]/[0.12] px-3 lg:px-2.5 xl:px-3 py-2 text-xs lg:text-[11px] xl:text-[11.5px] 2xl:text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a] hover:text-[#111111] transition cursor-pointer whitespace-nowrap ${
                      !TAB_GUIDES[activeTab] ? 'col-span-2 w-full sm:col-span-1 sm:w-auto' : ''
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                    <span>Mentoring-Zugang</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleLockDashboard}
                    className={`inline-flex min-h-[44px] sm:flex-none lg:flex-1 items-center justify-center gap-1 xl:gap-1.5 rounded-full border border-white/15 bg-[#1a1a1a] px-3 lg:px-2.5 xl:px-3 py-2 text-xs lg:text-[11px] xl:text-[11.5px] 2xl:text-xs font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap ${
                      !TAB_GUIDES[activeTab] ? 'col-span-2 w-full sm:col-span-1 sm:w-auto' : ''
                    }`}
                  >
                    <Unlock className="h-3.5 w-3.5 shrink-0 text-[#efe7dd]/65" />
                    <span>Sperren</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile & Tablet (< lg): Einzige schmale Sticky-Bereichs-Leiste (z-20) — Drawer als eigenes Fixed-Portal außerhalb (z-50 / z-[55]) */}
      {(() => {
        const activeMod =
          ENABLED_MODULES.find((m) => m.id === activeTab) ?? ENABLED_MODULES[0];
        const activeGroup =
          ENABLED_GROUPS.find((g) => g.id === activeMod.groupId) ?? ENABLED_GROUPS[0];
        const ActiveIcon = activeMod.icon;
        return (
          <>
          <nav
            aria-label="Finanz-Dashboard Bereiche (Mobil)"
            className="wb-no-print sticky top-0 z-20 border-b border-[#e0937a]/[0.14] bg-[#0d0b09]/[0.94] pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden"
          >
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-1 sm:gap-2.5 px-2.5 sm:px-6 py-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Zurück zur Startseite"
                  title="Zurück zur Startseite"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e0937a]/30 bg-[#161210] p-1 shadow-[inset_0_1px_0_rgba(244,237,227,0.06)] transition hover:border-[#e0937a]/55 active:scale-95 cursor-pointer"
                >
                  <YagibasanLogoSvg
                    size={26}
                    variant="onDark"
                    className="h-[26px] w-[26px]"
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[9.5px] font-semibold uppercase tracking-[0.08em] sm:tracking-[0.18em] text-[#e0937a]/85 leading-tight">
                    <span className="sm:hidden">
                      {activeGroup.id === 'freiheit' ? 'III · FREIHEIT & STEUER' : activeGroup.label}
                    </span>
                    <span className="hidden sm:inline">{activeGroup.label}</span>
                  </p>
                  <p className="text-xs font-semibold text-[#efe7dd] truncate leading-tight mt-0.5 flex items-center gap-1">
                    <ActiveIcon className="h-3.5 w-3.5 shrink-0 text-[#e0937a]/85" />
                    <span className="truncate">{activeMod.desktopLabel}</span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsCommandPaletteOpen(true)}
                  data-mobile-search-trigger="true"
                  aria-label="Schnellsuche öffnen"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-[#161210] text-[#b8aea5] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                >
                  <Search className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePrivacy}
                  data-mobile-privacy-toggle="true"
                  aria-pressed={isPrivate}
                  aria-label={isPrivate ? 'Beträge wieder anzeigen' : 'Privatsphäre-Modus aktivieren'}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
                    isPrivate
                      ? 'border-[#e0937a]/45 bg-[#e0937a]/[0.14] text-[#e0937a]'
                      : 'border-white/[0.10] bg-[#161210] text-[#b8aea5] hover:border-[#e0937a]/45 hover:text-[#f4ede3]'
                  }`}
                >
                  {isPrivate ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  aria-expanded={isMobileNavOpen}
                  aria-controls="wb-mobile-drawer"
                  onClick={() => setIsMobileNavOpen((prev) => !prev)}
                  className="inline-flex min-h-[36px] sm:min-h-[40px] shrink-0 items-center gap-0.5 sm:gap-1 rounded-lg border border-[#e0937a]/35 bg-[#161210] px-1.5 sm:px-3 py-1 text-[10.5px] sm:text-xs font-semibold text-[#efe7dd] shadow-[inset_0_1px_0_rgba(244,237,227,0.05)] hover:border-[#e0937a] hover:bg-[#e0937a]/[0.12] transition cursor-pointer whitespace-nowrap"
                >
                  <span>Bereiche ({ENABLED_MODULES.length})</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#e0937a] transition-transform ${
                      isMobileNavOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          </nav>

          {isMobileNavOpen && (
            <>
              <div
                aria-hidden="true"
                onClick={() => setIsMobileNavOpen(false)}
                className="wb-no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] lg:hidden"
              />
              <div
                id="wb-mobile-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Dashboard-Bereiche auswählen"
                className="wb-no-print fixed inset-x-0 top-0 z-[55] max-h-[88vh] flex flex-col border-b border-[#e0937a]/30 bg-[#14110f] pt-[env(safe-area-inset-top)] shadow-[0_24px_48px_rgba(0,0,0,0.85)] lg:hidden"
              >
                {/* Fixierter Drawer-Kopf mit ← Startseite & × */}
                <div className="shrink-0 flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 sm:px-6 bg-[#14110f]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileNavOpen(false);
                      onBack();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1a1613] px-3 text-[12px] font-medium text-[#f4ede3]/90 hover:border-[#e0937a]/45 hover:text-[#e0937a] transition cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>Startseite</span>
                  </button>
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#e0937a] truncate">
                    Bereiche ({ENABLED_MODULES.length})
                  </span>
                  <button
                    type="button"
                    aria-label="Menü schließen"
                    onClick={() => setIsMobileNavOpen(false)}
                    className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#1a1613] text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#e0937a] transition cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Scrollbarer Mittelteil (kompakt, alle 13 Bereiche schnell erfassbar) */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-2.5 sm:px-6 space-y-2.5">
                  {/* Kompakter Status- & Fortschritts-Block */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#1a1613]/80 px-3 py-2 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#efe7dd]/65">
                        <span>Fortschritt</span>
                        <InfoTooltip
                          title="Dein Fortschritt"
                          text="Zeigt dir deinen Umsetzungsstand über die 16 Mentoring-Module (in Regeln & Audit) und deinen Notfall-Ordner (in Vermächtnis)."
                        />
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                          isUnlocked
                            ? `border ${STATUS_POSITIVE.pill}`
                            : 'border border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]'
                        }`}
                      >
                        {isUnlocked ? 'Freigeschaltet' : 'Vorschau-Modus'}
                      </span>
                    </div>
                    {isUnlocked && (
                      <div className="grid grid-cols-2 gap-2 text-[10px] tabular-nums">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectTab('regeln');
                            setIsMobileNavOpen(false);
                          }}
                          className="min-h-[40px] rounded-lg border border-white/10 bg-[#14110f] px-2.5 py-1.5 text-left hover:border-[#e0937a]/45 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[#efe7dd]/75 mb-1">
                            <span className="truncate">16 Module</span>
                            <span className="inline-flex items-center gap-0.5 font-bold text-[#e0937a] shrink-0">
                              {modulesDoneCount}/16
                              <ChevronRight className="h-3 w-3" />
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#e0937a]"
                              style={{ width: `${modulesProgressPct}%` }}
                            />
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectTab('vermaechtnis');
                            setIsMobileNavOpen(false);
                          }}
                          className="min-h-[40px] rounded-lg border border-white/10 bg-[#14110f] px-2.5 py-1.5 text-left hover:border-[#e0937a]/45 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[#efe7dd]/75 mb-1">
                            <span className="truncate">Notfall-Ordner</span>
                            <span className="inline-flex items-center gap-0.5 font-bold text-[#f3c1ae] shrink-0">
                              {emergencyFolderDoneCount}/{emergencyFolderList.length}
                              <ChevronRight className="h-3 w-3" />
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#f3c1ae]"
                              style={{ width: `${emergencyFolderPct}%` }}
                            />
                          </div>
                        </button>
                      </div>
                    )}
                  </div>

                  {ENABLED_GROUPS.map((group) => (
                    <div key={group.id} className="space-y-0.5">
                      <p className="px-2 pt-0.5 pb-0.5 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#efe7dd]/45">
                        {group.label}
                      </p>
                      <div className="grid grid-cols-2 gap-1 sm:grid-cols-2">
                        {group.modules.map((mod) => {
                          const Icon = mod.icon;
                          const isActive = activeTab === mod.id;
                          const showLock = !isUnlocked && mod.previewAccess === 'locked';
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              title={!isUnlocked && mod.previewHint ? mod.previewHint : undefined}
                              onClick={() => {
                                handleSelectTab(mod.id);
                                setIsMobileNavOpen(false);
                              }}
                              className={`relative flex min-h-[42px] w-full items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 text-left text-[12px] font-medium transition cursor-pointer ${
                                mod.id === 'lebensplan' ? 'col-span-2' : ''
                              } ${
                                isActive
                                  ? 'bg-[#e0937a]/[0.14] text-[#f4ede3] border border-[#e0937a]/35'
                                  : 'border border-transparent text-[#efe7dd]/[0.78] hover:bg-white/[0.04] hover:text-[#f4ede3]'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <Icon
                                  className={`h-3.5 w-3.5 shrink-0 ${
                                    isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]/50'
                                  }`}
                                />
                                <span className="truncate">{mod.desktopLabel}</span>
                              </span>
                              {showLock && (
                                <Lock className="h-3 w-3 shrink-0 text-[#e0937a]/65" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Fixierte dezente Fußzeile unten im Drawer */}
                <div className="shrink-0 space-y-2 border-t border-white/10 bg-[#14110f] px-4 py-2.5 sm:px-6 pb-[calc(0.625rem_+_env(safe-area-inset-bottom))]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileNavOpen(false);
                      onOpenAudit();
                    }}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-3.5 text-xs font-semibold text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer"
                  >
                    <span>Kostenloses Erstgespräch</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileNavOpen(false);
                        openInstallAppGuide();
                      }}
                      className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#181311] px-2 text-[11.5px] font-medium text-[#b8aea5] hover:border-[#e0937a]/40 hover:text-[#e0937a] transition cursor-pointer"
                    >
                      <Smartphone className="h-3.5 w-3.5 shrink-0" />
                      <span>Als App nutzen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileNavOpen(false);
                        handleOpenBackupModal('overview');
                      }}
                      className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#181311] px-2 text-[11.5px] font-medium text-[#b8aea5] hover:border-[#e0937a]/40 hover:text-[#e0937a] transition cursor-pointer"
                    >
                      <Database className="h-3.5 w-3.5 shrink-0" />
                      <span>Daten sichern</span>
                    </button>
                  </div>
                  <div className="border-t border-white/[0.07] pt-1.5">
                    <button
                      type="button"
                      data-mobile-drawer-reset="true"
                      onClick={() => {
                        setIsMobileNavOpen(false);
                        setIsResetModalOpen(true);
                      }}
                      className="inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-[#8a817c] hover:text-[#e0937a] transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
                    >
                      <RotateCcw className="h-3 w-3 shrink-0" />
                      <span>Bereiche zurücksetzen</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
          </>
        );
      })()}

      {/* Desktop-Layout: Ruhige linke Sticky-Sidebar + Hauptinhalt rechts */}
      <div className="wb-print-shell mx-auto max-w-[1440px] px-4 py-7 sm:px-6 sm:py-10 lg:px-10 lg:flex lg:items-start lg:gap-8">
        <aside
          aria-label="Finanz-Dashboard Navigation"
          style={{
            top: '88px',
            maxHeight: 'calc(100vh - 108px)',
          }}
          className="wb-no-print hidden lg:block w-[252px] xl:w-[260px] shrink-0 sticky lg:overflow-y-auto rounded-2xl border border-[#e0937a]/[0.16] bg-[linear-gradient(180deg,#15110e_0%,#0f0c0a_100%)] p-3.5 lg:py-2.5 lg:pb-3 shadow-[inset_0_1px_0_rgba(244,237,227,0.06),0_14px_38px_rgba(0,0,0,0.48)]"
        >
          {ENABLED_GROUPS.map((group, groupIdx) => {
            const dotIdx = group.label.indexOf('·');
            const romanPart = dotIdx > 0 ? group.label.slice(0, dotIdx).trim() : '';
            const titlePart = dotIdx > 0 ? group.label.slice(dotIdx + 1).trim() : group.label;
            return (
              <div
                key={group.id}
                className={`space-y-1 ${
                  groupIdx > 0 ? 'border-t border-[#e0937a]/[0.10] pt-2.5 mt-2' : ''
                }`}
              >
                <p className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#efe7dd]/45 whitespace-nowrap">
                  {romanPart && (
                    <>
                      <span className="text-[#e0937a]/70">{romanPart}</span>
                      <span className="mx-1 text-[#efe7dd]/30">·</span>
                    </>
                  )}
                  <span>{titlePart}</span>
                </p>
                <div className="space-y-0.5" role="tablist" aria-orientation="vertical">
                  {group.modules.map((mod) => {
                    const Icon = mod.icon;
                    const isActive = activeTab === mod.id;
                    const showLock = !isUnlocked && mod.previewAccess === 'locked';
                    const globalIdx = ENABLED_MODULES.findIndex((m) => m.id === mod.id);
                    const numStr = String(globalIdx >= 0 ? globalIdx + 1 : 0).padStart(2, '0');
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        title={!isUnlocked && mod.previewHint ? mod.previewHint : undefined}
                        onClick={() => handleSelectTab(mod.id)}
                        className={`relative flex min-h-[44px] lg:min-h-[34px] w-full items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 lg:py-1 text-left text-[12.5px] transition-colors cursor-pointer ${
                          isActive
                            ? 'border border-[#e0937a]/25 bg-gradient-to-r from-[#e0937a]/[0.14] to-[#e0937a]/[0.03] font-medium text-[#f4ede3] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-4 before:w-[2px] before:rounded-full before:bg-[#e0937a]'
                            : 'border border-transparent font-medium text-[#efe7dd]/70 hover:bg-[#e0937a]/[0.06] hover:text-[#f4ede3]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-[18px] shrink-0 text-[10.5px] font-medium tabular-nums ${
                              isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]/35'
                            }`}
                          >
                            {numStr}
                          </span>
                          <Icon
                            className={`h-[15px] w-[15px] shrink-0 stroke-[1.6] ${
                              isActive ? 'text-[#e0937a]' : 'text-[#efe7dd]/45'
                            }`}
                          />
                          <span className="truncate whitespace-nowrap">{mod.desktopLabel}</span>
                        </span>
                        {showLock && (
                          <Lock className="h-3 w-3 shrink-0 text-[#e0937a]/60" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Ruhiger Status- & Fortschritts-Footer in der Desktop-Sidebar */}
          <div className="border-t border-[#e0937a]/[0.12] pt-2.5 mt-2.5 px-1 space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-[10px] px-1">
              <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em] text-[#efe7dd]/55 font-semibold whitespace-nowrap">
                <span>Dein Fortschritt</span>
                <InfoTooltip
                  title="Dein Fortschritt"
                  text="Zeigt dir deinen Umsetzungsstand über die 16 Mentoring-Module (in Regeln & Audit) und deinen Notfall-Ordner (in Vermächtnis)."
                />
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap ${
                  isUnlocked
                    ? 'border border-[#7ab093]/30 bg-[#7ab093]/10 text-[#7ab093]'
                    : 'border border-[#e0937a]/35 bg-[#e0937a]/10 text-[#e0937a]'
                }`}
              >
                {isUnlocked ? 'Aktiv' : 'Vorschau'}
              </span>
            </div>
            <div className="space-y-1.5 text-[10.5px] tabular-nums">
              <button
                type="button"
                onClick={() => handleSelectTab('regeln')}
                className="group w-full rounded-lg border border-[#e0937a]/[0.12] bg-[#0b0908]/70 px-2.5 py-1.5 text-left hover:border-[#e0937a]/30 hover:bg-[#15110e] transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-[#efe7dd]/75 mb-1">
                  <span className="truncate">16-Modul-Checkliste</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#e0937a] shrink-0">
                    {modulesDoneCount}/{MODULES_16.length}
                    <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-[#efe7dd]/10">
                  <div
                    className="h-full rounded-full bg-[#e0937a] transition-all duration-300"
                    style={{ width: `${modulesProgressPct}%` }}
                  />
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('vermaechtnis')}
                className="group w-full rounded-lg border border-[#e0937a]/[0.12] bg-[#0b0908]/70 px-2.5 py-1.5 text-left hover:border-[#e0937a]/30 hover:bg-[#15110e] transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-[#efe7dd]/75 mb-1">
                  <span className="truncate">Notfall-Ordner</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#f3c1ae] shrink-0">
                    {emergencyFolderDoneCount}/{emergencyFolderList.length}
                    <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-[#efe7dd]/10">
                  <div
                    className="h-full rounded-full bg-[#f3c1ae] transition-all duration-300"
                    style={{ width: `${emergencyFolderPct}%` }}
                  />
                </div>
              </button>
            </div>
            <button
              type="button"
              onClick={openInstallAppGuide}
              data-sidebar-install-app="true"
              className="mt-1 inline-flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-medium text-[#8a817c] hover:bg-white/[0.04] hover:text-[#f4ede3] transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#e0937a]/80" />
              <span>Als App nutzen</span>
            </button>
            <div className="border-t border-white/[0.06] pt-1">
              <button
                type="button"
                data-sidebar-reset="true"
                onClick={() => setIsResetModalOpen(true)}
                className="inline-flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-medium text-[#8a817c] hover:bg-white/[0.03] hover:text-[#e0937a] transition cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                <RotateCcw className="h-3 w-3 shrink-0" />
                <span>Bereiche zurücksetzen</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Hauptinhalt */}
        <main className="min-w-0 flex-1 space-y-10 pb-[calc(var(--yc-mobile-nav-h)+20px+env(safe-area-inset-bottom))] lg:pb-0">
          {/* Einheitlicher Scroll-Anker direkt unter dem Hero-Block für jeden Tab-Wechsel */}
          <div id="dashboard-tab-start" className="scroll-mt-24 lg:scroll-mt-28 !mt-0" />

        {/* ======================== TAB 01 · FUNDAMENT ======================== */}
        <section
          aria-hidden={!isTabVisible('fundament')}
          className={`wb-print-block space-y-6 !mt-0 ${isTabVisible('fundament') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              01 · Fundament – Status Quo &amp; Struktur
            </h2>
          </div>

          {/* Einklappbare 60-Sekunden-Anleitung (tab-individuell vorbereitet) */}
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="fundament" onDismiss={handleDismissGuide} />
          )}

          {/* 4 Haupt-KPI-Karten */}
          <div className="wb-quiet-info grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className={`wb-card relative overflow-hidden ${SURFACE_DATA} hover:border-[#e0937a]/35 p-3 sm:p-5 transition-colors`}>
              <div className="flex items-start justify-between gap-1.5">
                <p className="wb-print-muted flex items-center gap-1 text-[9.5px] sm:text-[10.5px] 2xl:text-xs font-semibold uppercase tracking-[0.02em] xl:tracking-wide text-[#efe7dd]/70 min-w-0">
                  <span className="whitespace-nowrap">
                    {wealthAgg.totalDebts > 0 ? 'Nettovermögen' : 'Gesamtvermögen'}
                  </span>
                  <InfoTooltip
                    title={wealthAgg.totalDebts > 0 ? 'Nettovermögen' : 'Gesamtvermögen'}
                    text="Alles, was du aktuell als Rücklage (Tagesgeld/Reserve) und langfristig investiert (ETF, Aktien etc.) hast – eingetragene Schulden werden automatisch abgezogen."
                  />
                </p>
                <span className="wb-no-print hidden xl:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <p className="yc-privacy-masked wb-print-ink mt-2 font-serif-elegant text-xl sm:text-3xl font-bold text-[#efe7dd] tabular-nums">
                {formatEuro(wealthAgg.totalDebts > 0 ? wealthAgg.netWorth : wealthAgg.grossAssets)}
              </p>
              <p className="wb-print-muted mt-1 text-[10.5px] sm:text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums">
                {wealthAgg.totalDebts > 0 ? (
                  <>
                    <span className="whitespace-nowrap">
                      Vermögen <span className="yc-privacy-masked">{formatEuro(wealthAgg.grossAssets)}</span>
                    </span>
                    <span className="hidden sm:inline"> · </span>
                    <span className="yc-privacy-masked block sm:inline whitespace-nowrap">−{formatEuro(wealthAgg.totalDebts)}</span>
                  </>
                ) : (
                  <>
                    <span className="whitespace-nowrap">
                      <span className="yc-privacy-masked">{formatEuro(investedCapitalEuro)}</span> investiert
                    </span>
                    <span className="hidden sm:inline"> · </span>
                    <span className="block sm:inline whitespace-nowrap">
                      <span className="yc-privacy-masked">{formatEuro(liquidityCapitalEuro)}</span> liquide
                    </span>
                  </>
                )}
              </p>
            </div>

            <div className={`wb-card relative overflow-hidden ${SURFACE_DATA} hover:border-[#e0937a]/35 p-3 sm:p-5 transition-colors`}>
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted flex items-center gap-1.5 text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70">
                  <span className="whitespace-nowrap">Sparquote</span>
                  <InfoTooltip
                    title="Sparquote"
                    text="Der Anteil deines monatlichen Nettoeinkommens, der regelmäßig in deinen Vermögensaufbau fließt. Häufig gelten 15–20 % als solide Basis."
                  />
                </p>
                <span className="wb-no-print hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/[0.12] text-[#e0937a]">
                  <Percent className="h-4 w-4" />
                </span>
              </div>
              <p className="wb-print-accent mt-2 font-serif-elegant text-xl sm:text-3xl font-bold text-[#e0937a] tabular-nums">
                {formatPercent(savingsRatePct, 1)}
              </p>
              <p className="wb-print-muted mt-1 text-[10.5px] sm:text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums">
                <span className="yc-privacy-masked">{formatEuro(state.monthlySavings)}</span> / Mt. von{' '}
                <span className="yc-privacy-masked">{formatEuro(state.monthlyNet)}</span>
              </p>
            </div>

            <div className={`wb-card relative overflow-hidden ${SURFACE_DATA} hover:border-[#e0937a]/35 p-3 sm:p-5 transition-colors`}>
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted flex items-center gap-1.5 text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70 min-w-0">
                  <span className="whitespace-nowrap">Rendite pro Jahr</span>
                  <InfoTooltip
                    title="Gesamt- vs. Depot-Rendite"
                    text="Zeigt den Unterschied zwischen deiner Gesamt-Rendite inkl. Bargeld-Reserve und der reinen Depot-Rendite. Die reale Orientierung zieht 2 % Inflation ab (Fisher-Formel)."
                  />
                </p>
                <span className="wb-no-print hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <p className="wb-print-ink mt-2 font-serif-elegant text-xl sm:text-3xl font-bold text-[#efe7dd] tabular-nums">
                {formatPercent(weightedPlanReturn, 2, 2)}
              </p>
              <p className="wb-print-muted mt-1 text-[10.5px] sm:text-[11px] leading-snug text-[#efe7dd]/65 tabular-nums">
                Investiert: {formatPercent(wealthAgg.investedReturn, 2, 2)} · real ca. {formatPercent(realPlanReturnPct, 1, 1)}
              </p>
            </div>

            <div className={`wb-card relative overflow-hidden ${SURFACE_DATA} hover:border-[#e0937a]/35 p-3 sm:p-5 transition-colors`}>
              <div className="flex items-start justify-between gap-2">
                <p className="wb-print-muted flex items-center gap-1.5 text-[9.5px] sm:text-xs font-semibold uppercase tracking-wide sm:tracking-wider text-[#efe7dd]/70">
                  <span className="whitespace-nowrap">Notgroschen</span>
                  <InfoTooltip
                    title="Notgroschen"
                    text="Dein separates Sicherheitsnetz für unerwartete Ausgaben (z. B. Auto, Reparatur), damit du niemals im schlechtesten Moment an der Börse verkaufen musst."
                  />
                </p>
                <span className="wb-no-print hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/25 bg-[#e0937a]/10 text-[#e0937a]">
                  <Shield className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="yc-privacy-masked wb-print-ink font-serif-elegant text-lg sm:text-2xl font-bold text-[#efe7dd] tabular-nums">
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
                {emergencyGapEuro <= 0 ? (
                  <>
                    Ziel erreicht (
                    <span className="yc-privacy-masked">{formatEuro(emergencyTargetEuro)}</span>
                    )
                  </>
                ) : (
                  <>
                    Ziel:{' '}
                    <span className="yc-privacy-masked">{formatEuro(emergencyTargetEuro)}</span>
                    {emergencyFillMonths !== null
                      ? ` · voll in ca.\u00a0${emergencyFillMonths}\u00a0Mt.`
                      : ''}
                  </>
                )}
              </p>
            </div>
          </div>

          {/* 3-Segment-Split-Bar: Notgroschen vs. Investitions-Reserve vs. Investiert */}
          <div className={`wb-card wb-print-bg-soft wb-quiet-info ${SURFACE_DATA} px-3.5 py-2.5 sm:px-5 sm:py-4 space-y-2 sm:space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11px] sm:text-xs tabular-nums">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#efe7dd]" />
                <span className="wb-print-ink font-semibold text-[#efe7dd]">
                  Notgroschen
                </span>
                <InfoTooltip
                  title="Notgroschen (sofort verfügbar)"
                  text="Dein unantastbarer Schutz auf einem separaten Tagesgeldkonto – sofort verfügbar, konservativ mit 0,0 % geplant."
                />
                <span className="wb-print-muted text-[#efe7dd]/70 whitespace-nowrap">
                  {formatPercent(notgroschenSplitPct, 1)} ·{' '}
                  <span className="yc-privacy-masked">{formatEuro(currentNotgroschenEuro)}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#a89b8d]" />
                <span className="wb-print-ink font-semibold text-[#d5cbbd]">
                  Investitions-Reserve
                </span>
                <InfoTooltip
                  title="Investitions-Reserve (geparkt)"
                  text="Bewusst geparktes Kapital für geplante Anschaffungen oder Nachkäufe – klar getrennt vom Notgroschen."
                />
                <span className="wb-print-muted text-[#efe7dd]/70 whitespace-nowrap">
                  {formatPercent(reserveSplitPct, 1)} ·{' '}
                  <span className="yc-privacy-masked">{formatEuro(currentReserveEuro)}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gradient-to-r from-[#c07a63] to-[#f3c1ae]" />
                <span className="wb-print-accent font-semibold text-[#e0937a]">
                  Investiert
                </span>
                <InfoTooltip
                  title="Investiert (ETFs, Aktien, Krypto)"
                  text="Langfristig angelegtes Kapital, das über Jahre für dich arbeiten soll und zwischenzeitlich deutlich schwanken kann."
                />
                <span className="wb-print-muted text-[#efe7dd]/75 whitespace-nowrap">
                  {formatPercent(growthSplitPct, 1)} ·{' '}
                  <span className="yc-privacy-masked">{formatEuro(investedCapitalEuro)}</span>
                </span>
              </div>
            </div>
            <div className="flex h-2 sm:h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06] gap-px">
              <div
                className="h-full bg-[#efe7dd] transition-all duration-300"
                style={{ width: `${notgroschenSplitPct}%` }}
              />
              <div
                className="h-full bg-[#a89b8d] transition-all duration-300"
                style={{ width: `${reserveSplitPct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#f3c1ae] transition-all duration-300"
                style={{ width: `${growthSplitPct}%` }}
              />
            </div>
          </div>

          {/* Dein Ausblick (3 ausschließlich NEUE Kennzahlen – Mobil als 3 kompakte Einzeilen-Reihen, Desktop 3 Karten unverändert!) */}
          <div className={`wb-card wb-print-bg-soft wb-quiet-info ${SURFACE_STAGE} p-3.5 sm:p-6 space-y-2.5 sm:space-y-3.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="wb-print-ink font-serif-elegant text-base sm:text-xl font-semibold text-[#efe7dd]">
                Dein Ausblick
              </p>
              <span className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
                Bei aktuellem Tempo
              </span>
            </div>

            <div className="flex flex-col divide-y divide-white/[0.07] md:divide-y-0 md:grid md:grid-cols-3 md:gap-3 items-stretch">
              {/* 1. Zinseszins-Crossover */}
              <div className="flex items-center justify-between gap-3 py-2.5 md:flex-col md:items-stretch md:justify-between md:rounded-xl md:border md:border-white/10 md:bg-[#0d0d0d]/75 md:p-3.5 text-xs leading-relaxed wb-print-bg-soft">
                <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#e0937a] wb-print-accent shrink-0">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="md:hidden">Crossover</span>
                  <span className="hidden md:inline">Zinseszins-Crossover</span>
                  <InfoTooltip
                    title="Zinseszins-Crossover"
                    text="Das Jahr, ab dem dein Depot pro Jahr rechnerisch mehr Ertrag abwirft, als du selbst in einem Jahr neu einzahlst."
                  />
                </p>
                <p className="font-serif-elegant text-sm md:mt-1.5 md:text-lg font-bold text-[#efe7dd] wb-print-ink tabular-nums text-right md:text-left whitespace-nowrap">
                  {crossoverYear !== null
                    ? (
                      <>
                        <span className="md:hidden">Jahr&nbsp;{crossoverYear} (Alter&nbsp;{state.age + crossoverYear})</span>
                        <span className="hidden md:inline">Ab Jahr {crossoverYear} (Alter {state.age + crossoverYear})</span>
                      </>
                    )
                    : '> 60 Jahre'}
                </p>
                <p className="hidden md:block mt-0.5 text-[11px] text-[#efe7dd]/65 wb-print-muted">
                  Erträge übersteigen erstmals Einzahlungen.
                </p>
              </div>

              {/* 2. Zielkapital erreichbar */}
              <button
                type="button"
                onClick={() => handleSelectTab('projektion')}
                className="group flex min-h-[44px] items-center justify-between gap-3 py-2.5 md:flex-col md:items-stretch md:justify-between md:rounded-xl md:border md:border-white/10 md:hover:border-[#e0937a]/45 md:bg-[#0d0d0d]/75 md:p-3.5 text-left text-xs leading-relaxed transition cursor-pointer wb-print-bg-soft"
              >
                <p className="flex items-center justify-between gap-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#e0937a] wb-print-accent shrink-0">
                  <span className="inline-flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 shrink-0" />
                    <span className="md:hidden">Zielkapital</span>
                    <span className="hidden md:inline">Zielkapital erreichbar</span>
                  </span>
                  <ArrowRight className="wb-no-print hidden md:block h-3.5 w-3.5 shrink-0 opacity-50 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                </p>
                <span className="flex items-center gap-1.5 md:block md:mt-1.5 text-right md:text-left">
                  <span className="font-serif-elegant text-sm md:text-lg font-bold text-[#efe7dd] wb-print-ink tabular-nums whitespace-nowrap">
                    {extendedTargetHitExact === 0
                      ? 'Bereits erreicht'
                      : extendedTargetHitYear !== null
                        ? (
                          <>
                            <span className="md:hidden">ca.&nbsp;{extendedTargetHitYear}&nbsp;J. (Alter&nbsp;{state.age + extendedTargetHitYear})</span>
                            <span className="hidden md:inline">in ca. {extendedTargetHitYear} J. (Alter {state.age + extendedTargetHitYear})</span>
                          </>
                        )
                        : '> 60 Jahre'}
                  </span>
                  <ArrowRight className="wb-no-print md:hidden h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                </span>
                <p className="hidden md:block mt-0.5 text-[11px] text-[#efe7dd]/65 wb-print-muted">
                  bei aktueller Sparrate &amp; Modell-Rendite.
                </p>
              </button>

              {/* 3. Mögliche Entnahme im Ziel */}
              {(() => {
                const yearsToGoal = Math.max(0, extendedTargetHitYear ?? syncedYears);
                const deflator = Math.pow(1 + INFLATION_RATE, yearsToGoal);
                const nomLow = (state.targetCapital * 0.035) / 12;
                const nomHigh = (state.targetCapital * 0.04) / 12;
                const realLow = nomLow / deflator;
                const realHigh = nomHigh / deflator;
                const numFmt = (v: number) =>
                  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round(v));
                return (
                  <button
                    type="button"
                    onClick={() => handleSelectTab('entnahme')}
                    className="group flex min-h-[44px] items-center justify-between gap-3 py-2.5 md:flex-col md:items-stretch md:justify-between md:rounded-xl md:border md:border-white/10 md:hover:border-[#e0937a]/45 md:bg-[#0d0d0d]/75 md:p-3.5 text-left text-xs leading-relaxed transition cursor-pointer wb-print-bg-soft"
                  >
                    <p className="flex items-center justify-between gap-1.5 font-semibold uppercase tracking-wider text-[10px] text-[#e0937a] wb-print-accent shrink-0">
                      <span className="inline-flex items-center gap-1.5">
                        <Wallet className="h-3.5 w-3.5 shrink-0" />
                        <span className="md:hidden">Entnahme</span>
                        <span className="hidden md:inline">Mögliche Entnahme im Ziel</span>
                      </span>
                      <ArrowRight className="wb-no-print hidden md:block h-3.5 w-3.5 shrink-0 opacity-50 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </p>
                    <span className="flex items-center gap-1.5 md:block md:mt-1.5 text-right md:text-left">
                      <span className="yc-privacy-masked font-serif-elegant text-sm md:text-lg font-bold text-[#e0937a] wb-print-accent tabular-nums whitespace-nowrap">
                        ca.&nbsp;{numFmt(nomLow)}–{numFmt(nomHigh)}&nbsp;€/Mt.
                      </span>
                      <ArrowRight className="wb-no-print md:hidden h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    </span>
                    <p className="hidden md:block mt-0.5 text-[11px] text-[#efe7dd]/65 wb-print-muted tabular-nums">
                      3,5–4,0 % p. a. · ca.{' '}
                      <span className="yc-privacy-masked">
                        {numFmt(realLow)}–{numFmt(realHigh)} €
                      </span>{' '}
                      Kaufkraft heute
                    </p>
                  </button>
                );
              })()}
            </div>
          </div>

          <div id="fundament-zones-start" className="scroll-mt-20 !mt-4" />
          <MobileZoneProvider
            tabKey="fundament"
            zones={FUNDAMENT_MOBILE_ZONES}
          >
            <MobileZoneJumpBar
              ariaLabel="Abschnitte im Bereich Fundament"
              zones={FUNDAMENT_MOBILE_ZONES}
              scrollTargetId="fundament-zones-start"
            />

          <MobileZonePanel zoneId="fundament-zone-1" className="space-y-6">
          {/* ===== ZONE 01 · DEINE BASISDATEN (HORIZONTALE VOLLBREITEN-KARTE) ===== */}
          <ZoneHeader id="fundament-zone-1" num="01" title="Deine Basisdaten" className="scroll-mt-28 pt-1" />

          <div className={`wb-card w-full ${SURFACE_CONTROL} p-5 sm:p-6 space-y-5`}>
            {/* Kopfzeile: Titel links + 4 Startprofil-Buttons in einer Reihe rechts */}
            <div className="border-b border-white/10 pb-4 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="wb-print-ink font-serif-elegant text-xl font-semibold text-[#efe7dd]">
                    Deine Basisdaten
                  </h2>
                  <p className="wb-print-muted mt-0.5 text-xs text-[#efe7dd]/65">
                    Jede Änderung aktualisiert alle {ENABLED_MODULES.length} Bereiche live.
                  </p>
                </div>

                {/* Mobile: kompakter Aufklapp-Chip für Startprofile */}
                <div className="wb-no-print lg:hidden space-y-2">
                  <button
                    type="button"
                    aria-expanded={isStartProfileOpenMobile}
                    onClick={() => setIsStartProfileOpenMobile((prev) => !prev)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#e0937a]/40 bg-[#141211] px-3.5 text-xs font-semibold text-[#efe7dd] hover:border-[#e0937a] transition cursor-pointer whitespace-nowrap"
                  >
                    <span>Startprofil wählen</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#e0937a] transition-transform ${
                        isStartProfileOpenMobile ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isStartProfileOpenMobile && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {START_PROFILES.map((profile) => (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => handleStartProfileClick(profile.id)}
                          className={`min-h-[40px] rounded-xl border px-3 text-[11px] font-medium transition cursor-pointer whitespace-nowrap text-center ${
                            pendingProfileId === profile.id
                              ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                              : 'border-white/[0.12] bg-[#0d0d0d] text-[#efe7dd]/80 hover:border-[#e0937a]/45'
                          }`}
                        >
                          {profile.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Desktop: 4 Startprofil-Buttons unverändert in einer Reihe */}
                <div className="wb-no-print hidden lg:flex flex-wrap items-center gap-2 shrink-0">
                  {START_PROFILES.map((profile) => (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => handleStartProfileClick(profile.id)}
                      className={`min-h-[38px] rounded-full border px-3.5 text-[11px] font-medium transition cursor-pointer whitespace-nowrap text-center ${
                        pendingProfileId === profile.id
                          ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                          : 'border-white/[0.12] bg-[#0d0d0d] text-[#efe7dd]/75 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                      }`}
                    >
                      {profile.label}
                    </button>
                  ))}
                </div>
              </div>

              {pendingProfileId && (
                <div className="wb-no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e0937a]/35 bg-[#e0937a]/10 px-3.5 py-2 text-[11px] text-[#efe7dd]">
                  <span>
                    Aktuelle Zahlen mit{' '}
                    <strong>
                      {START_PROFILES.find((p) => p.id === pendingProfileId)?.label}
                    </strong>{' '}
                    ersetzen?
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyStartProfileNow(pendingProfileId)}
                      className="min-h-[36px] rounded-lg bg-[#e0937a] px-3 font-bold text-[#141414] hover:bg-[#efe7dd] transition cursor-pointer"
                    >
                      Übernehmen
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingProfileId(null)}
                      className="min-h-[36px] rounded-lg border border-white/15 bg-[#111111] px-3 text-[#efe7dd]/80 hover:text-[#efe7dd] transition cursor-pointer"
                    >
                      Abbrechen
                    </button>
                  </div>
                </div>
              )}

              {!pendingProfileId && profileToast && profileUndoState && (
                <div
                  className={`wb-no-print flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[11px] ${STATUS_POSITIVE.box}`}
                >
                  <span>{profileToast}</span>
                  <button
                    type="button"
                    onClick={handleUndoProfile}
                    className="min-h-[32px] shrink-0 font-semibold text-[#efe7dd] underline underline-offset-2 hover:text-[#e0937a] cursor-pointer bg-transparent border-0"
                  >
                    Rückgängig
                  </button>
                </div>
              )}
            </div>

            {/* Horizontales Eingabe-Raster (2 / 3 / 5 Spalten) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
              <label className="block col-span-2 lg:col-span-1 min-w-0">
                <span className="wb-print-muted block text-[11px] font-medium text-[#efe7dd]/75">
                  Name
                </span>
                <input
                  id="basisdaten-name"
                  ref={nameInputRef}
                  type="text"
                  placeholder="z. B. deinen Vornamen"
                  value={state.name}
                  onChange={(e) => updateState('name', e.target.value)}
                  className={`mt-1.5 min-h-[44px] w-full rounded-xl border bg-[#0b0b0b] px-3.5 text-sm font-medium text-[#efe7dd] outline-none transition-all duration-300 ${
                    isNameHighlighted
                      ? 'border-[#e0937a] ring-2 ring-[#e0937a]/65 shadow-[0_0_24px_rgba(224,147,122,0.22)]'
                      : 'border-white/15 hover:border-white/25 focus:border-[#e0937a] focus:ring-2 focus:ring-[#e0937a]/25'
                  }`}
                />
              </label>

              <UnitNumberInput
                label="Alter"
                unit="J."
                min={16}
                max={80}
                value={state.age}
                onChange={(v) => {
                  const nextAge = clamp(v || 18, 16, 80);
                  setState((prev) => {
                    const nextTargetAge =
                      prev.targetAge <= nextAge
                        ? Math.min(95, Math.max(prev.targetAge, nextAge + 1))
                        : prev.targetAge;
                    const nextEvents = syncLifeEventsForNewAge(
                      prev.lifeEvents ?? DEFAULT_LIFE_EVENTS,
                      prev.age,
                      nextAge,
                      nextTargetAge
                    );
                    return {
                      ...prev,
                      age: nextAge,
                      targetAge: nextTargetAge,
                      projectionUseCustom: false,
                      projectionYears: clamp(nextTargetAge - nextAge, 1, 60),
                      lifeEvents: nextEvents,
                      updatedAt: getLocalTodayIso(),
                    };
                  });
                }}
              />
              <UnitNumberInput
                label="Zielalter"
                unit="J."
                min={state.age + 1}
                max={95}
                value={state.targetAge}
                tooltip={{
                  title: 'Zielalter',
                  text: 'Das Alter, bis zu dem du deinen Aufbau planen möchtest. Daraus berechnet sich automatisch der Zeithorizont in allen Projektionen.',
                }}
                onChange={(v) => {
                  const nextTargetAge = clamp(v || state.age + 1, state.age + 1, 95);
                  setState((prev) => ({
                    ...prev,
                    targetAge: nextTargetAge,
                    projectionUseCustom: false,
                    projectionYears: clamp(nextTargetAge - prev.age, 1, 60),
                    updatedAt: getLocalTodayIso(),
                  }));
                }}
              />
              <UnitNumberInput
                label="Monatl. Netto"
                unit="€"
                thousands
                min={0}
                value={state.monthlyNet}
                onChange={(v) => updateState('monthlyNet', Math.max(0, v || 0))}
              />
              <UnitNumberInput
                label="Fixkosten"
                unit="€"
                thousands
                min={0}
                value={state.monthlyFixed}
                onChange={(v) => updateState('monthlyFixed', Math.max(0, v || 0))}
              />
              <UnitNumberInput
                label="Notgroschen-Ziel"
                unit="Mon."
                min={1}
                max={12}
                value={state.emergencyTargetMonths}
                tooltip={{
                  title: 'Notgroschen-Ziel (Mon.)',
                  text: 'Wie viele Monats-Fixkosten als Reserve bereitliegen sollen. Üblich sind 3 bis 6 Monate (bei schwankendem Einkommen oft etwas mehr).',
                }}
                onChange={(v) => updateState('emergencyTargetMonths', clamp(v || 3, 1, 12))}
              />
              <UnitNumberInput
                label="Monatl. Sparrate"
                unit="€"
                thousands
                min={0}
                accent
                value={state.monthlySavings}
                onChange={(v) => updateState('monthlySavings', Math.max(0, v || 0))}
              />
              {wealthViewMode === 'euro' ? (
                <div className="block min-w-0 lg:col-span-2">
                  <span className="wb-print-muted flex items-center justify-between gap-2 text-[11px] font-medium text-[#efe7dd]/75">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <span className="whitespace-nowrap">Startkapital</span>
                      <InfoTooltip
                        title="Startkapital"
                        text="Dein heutiger Gesamtstand als Startwert für alle Prognosen — wird automatisch aus Depot-Tracker und Kapitalverteilung berechnet. Zum Anpassen einfach auf „Ändern“ klicken."
                      />
                    </span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span className="hidden lg:inline-flex items-center rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-[#e0937a]/90">
                        Auto
                      </span>
                      <button
                        type="button"
                        onClick={() => handleFocusWealthGroup()}
                        className="wb-no-print text-[10px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0 shrink-0"
                      >
                        Ändern →
                      </button>
                    </span>
                  </span>
                  <button
                    type="button"
                    title="Automatische Summe deiner Positionen – klicken, um in ‚Kapitalverteilung‘ zu bearbeiten"
                    onClick={() => handleFocusWealthGroup()}
                    className="group relative mt-1.5 flex min-h-[44px] w-full items-center justify-between rounded-xl border border-dashed border-white/15 hover:border-[#e0937a]/50 bg-white/[0.02] px-3 text-sm font-medium text-[#efe7dd]/90 tabular-nums transition cursor-pointer text-left"
                  >
                    <span>
                      {new Intl.NumberFormat('de-DE').format(Math.round(wealthAgg.grossAssets))}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#e0937a]/85">
                      <span className="lg:hidden">Auto · €</span>
                      <span className="hidden lg:inline">€</span>
                    </span>
                  </button>
                </div>
              ) : (
                <UnitNumberInput
                  label="Startkapital"
                  unit="€"
                  thousands
                  min={0}
                  value={state.startCapital}
                  onChange={handleScaledStartCapitalChange}
                />
              )}
              <UnitNumberInput
                label="Zielkapital"
                unit="€"
                thousands
                min={0}
                value={state.targetCapital}
                tooltip={{
                  title: 'Zielkapital',
                  text: 'Die Summe, die du langfristig erreichen willst – etwa als Grundlage für deine finanzielle Unabhängigkeit im Bereich Entnahme & Rente.',
                }}
                onChange={(v) => updateState('targetCapital', Math.max(0, v || 0))}
              />
            </div>

            {/* Familien-, Steuer-, Planungs- & Renten-Basis (0 Doppel-State — live synchron über Tabs 04–12) */}
            {(() => {
              const isMarried =
                (state.vpAllowanceTotal ??
                  (state.taxConfig?.pauschbetrag === 2000 ? 2000 : 1000)) === 2000;
              const activeGueterstand: 'marriedZugewinn' | 'marriedGuetertrennung' =
                state.erbFamilyStatus === 'marriedGuetertrennung'
                  ? 'marriedGuetertrennung'
                  : 'marriedZugewinn';
              const activeChildrenCount: ErbChildrenCount =
                state.erbChildrenCount ?? 0;
              const activeKiStPct: TaxKiStPct =
                state.taxFifoKiStPct === 8 || state.taxFifoKiStPct === 9
                  ? state.taxFifoKiStPct
                  : state.taxConfig?.kirchensteuerPct === 8 ||
                      state.taxConfig?.kirchensteuerPct === 9
                    ? state.taxConfig.kirchensteuerPct
                    : 0;
              const activeStateCode: GermanStateCode = getGermanState(
                state.rentVsBuy?.rvbState ?? 'NW'
              ).code;

              const activeInflationPct =
                typeof state.projInflationPct === 'number' &&
                Number.isFinite(state.projInflationPct)
                  ? clamp(Math.round(state.projInflationPct * 10) / 10, 0, 6)
                  : 2.0;
              const activePensionAge = clamp(
                Math.round(
                  state.retirePensionAge ??
                    state.retirementConfig?.retirementAge ??
                    67
                ),
                63,
                69
              );
              const activePensionNetToday = clamp(
                Math.round(
                  state.retirePensionNetToday ??
                    state.retirementConfig?.statutoryPensionToday ??
                    1400
                ),
                0,
                15000
              );
              const formattedPensionNetToday = new Intl.NumberFormat('de-DE', {
                maximumFractionDigits: 0,
              }).format(activePensionNetToday);

              const handleSetMaritalStatus = (married: boolean) => {
                const todayIso = getLocalTodayIso();
                setState((prev) => {
                  const nextFsa: VpAllowanceTotal = married ? 2000 : 1000;
                  const nextErbStatus: ErbFamilyStatus = married
                    ? prev.erbFamilyStatus === 'marriedGuetertrennung'
                      ? 'marriedGuetertrennung'
                      : 'marriedZugewinn'
                    : 'single';
                  return {
                    ...prev,
                    vpAllowanceTotal: nextFsa,
                    taxConfig: {
                      ...(prev.taxConfig ?? DEFAULT_TAX_CONFIG),
                      pauschbetrag: nextFsa,
                    },
                    erbFamilyStatus: nextErbStatus,
                    updatedAt: todayIso,
                  };
                });
              };

              const handleSetGueterstand = (
                mode: 'marriedZugewinn' | 'marriedGuetertrennung'
              ) => {
                if (!isMarried) return;
                updateState('erbFamilyStatus', mode);
              };

              const handleSetKiSt = (pct: TaxKiStPct) => {
                const todayIso = getLocalTodayIso();
                setState((prev) => {
                  const prevRvb = prev.rentVsBuy ?? DEFAULT_RENT_VS_BUY;
                  const prevMix =
                    prevRvb.rvbTaxMix ?? DEFAULT_RENT_VS_BUY.rvbTaxMix!;
                  return {
                    ...prev,
                    taxFifoKiStPct: pct,
                    taxConfig: {
                      ...(prev.taxConfig ?? DEFAULT_TAX_CONFIG),
                      kirchensteuerPct: pct,
                    },
                    rentVsBuy: {
                      ...prevRvb,
                      rvbTaxMix: {
                        ...prevMix,
                        churchTaxPct: pct,
                      },
                    },
                    updatedAt: todayIso,
                  };
                });
              };

              const handleSetBundesland = (nextCode: GermanStateCode) => {
                const todayIso = getLocalTodayIso();
                const stMeta = getGermanState(nextCode);
                setState((prev) => {
                  const prevRvb = prev.rentVsBuy ?? DEFAULT_RENT_VS_BUY;
                  const includeBroker = prevRvb.rvbIncludeBroker ?? true;
                  const nextClosingPct =
                    Math.round(
                      (stMeta.grEStPct +
                        1.5 +
                        (includeBroker ? stMeta.brokerBuyerPct : 0)) *
                        100
                    ) / 100;
                  return {
                    ...prev,
                    rentVsBuy: {
                      ...prevRvb,
                      rvbState: nextCode,
                      closingCostsPct: nextClosingPct,
                    },
                    buyToLet: {
                      ...(prev.buyToLet ?? DEFAULT_BUY_TO_LET),
                      btlState: nextCode,
                    },
                    updatedAt: todayIso,
                  };
                });
              };

              const handleSetSavingsDynamic = (rawVal: number) => {
                const next = clamp(Math.round((rawVal || 0) * 10) / 10, 0, 5);
                const todayIso = getLocalTodayIso();
                setState((prev) => ({
                  ...prev,
                  projSavingsDynamicPct: next,
                  savingsEscalationPct: next,
                  lifeSavingsDynamicPct: next,
                  updatedAt: todayIso,
                }));
              };

              const handleSetInflationBasis = (rawVal: number) => {
                const next = clamp(Math.round((rawVal || 0) * 10) / 10, 0, 6);
                const todayIso = getLocalTodayIso();
                setState((prev) => ({
                  ...prev,
                  projInflationPct: next,
                  retireInflationPct: next,
                  retirementConfig: {
                    ...(prev.retirementConfig ?? DEFAULT_RETIREMENT_CONFIG),
                    inflationPct: next,
                  },
                  updatedAt: todayIso,
                }));
              };

              const handleSetPensionAgeBasis = (rawVal: number) => {
                const next = clamp(Math.round(rawVal || 67), 63, 69);
                const todayIso = getLocalTodayIso();
                setState((prev) => ({
                  ...prev,
                  retirePensionAge: next,
                  retirementConfig: {
                    ...(prev.retirementConfig ?? DEFAULT_RETIREMENT_CONFIG),
                    retirementAge: next,
                  },
                  updatedAt: todayIso,
                }));
              };

              const handleSetPensionNetTodayBasis = (rawDigits: string) => {
                const digits = rawDigits.replace(/[^\d]/g, '');
                const next = clamp(digits === '' ? 0 : Number(digits), 0, 15000);
                const todayIso = getLocalTodayIso();
                setState((prev) => ({
                  ...prev,
                  retirePensionNetToday: next,
                  retirementConfig: {
                    ...(prev.retirementConfig ?? DEFAULT_RETIREMENT_CONFIG),
                    statutoryPensionToday: next,
                  },
                  updatedAt: todayIso,
                }));
              };

              return (
                <div className="wb-print-bg-soft wb-mobile-flat-sub rounded-xl border border-white/[0.08] bg-[#121110]/85 p-3.5 sm:p-4 space-y-3.5">
                  <p className="lg:hidden text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/90">
                    Familien- &amp; Steuer-Basis
                  </p>
                  {/* Zeile 1: Familien- & Steuer-Basis */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1.12fr_1.38fr_0.92fr_0.92fr_1.46fr] gap-3 items-start">
                    {/* 1. Familienstand */}
                    <div className="min-w-0">
                      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                        <span className="truncate">Familienstand</span>
                        <InfoTooltip
                          title="Familienstand (Steuer & Erbrecht)"
                          text="Setzt automatisch den Sparer-Pauschbetrag in Tab 11 (1.000 € ledig bzw. 2.000 € bei Zusammenveranlagung) sowie die Ehegatten-Erbquote in Tab 12. Eingetragene Lebenspartnerschaften sind steuerlich gleichgestellt."
                        />
                      </span>
                      <div className="mt-1.5 grid grid-cols-[0.82fr_1.18fr] gap-1 rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-0.5">
                        <button
                          type="button"
                          onClick={() => handleSetMaritalStatus(false)}
                          className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-1.5 text-xs font-medium transition cursor-pointer ${
                            !isMarried
                              ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                              : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Ledig
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetMaritalStatus(true)}
                          title="Verheiratet / Eingetragene Lebenspartnerschaft"
                          className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-1.5 text-xs font-medium transition cursor-pointer truncate ${
                            isMarried
                              ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                              : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Verheiratet
                        </button>
                      </div>
                    </div>

                    {/* 2. Güterstand (nur aktiv bei Verheiratet, sonst gedimmt; auf Mobil bei Ledig ausgeblendet) */}
                    <div
                      className={`min-w-0 transition-opacity ${
                        !isMarried ? 'hidden lg:block opacity-45' : ''
                      }`}
                    >
                      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                        <span className="truncate">Güterstand</span>
                        {!isMarried && (
                          <span className="text-[9.5px] font-normal text-[#d8a47f] whitespace-nowrap">
                            Aktiv bei „Verheiratet“
                          </span>
                        )}
                        <InfoTooltip
                          title="Güterstand (Zugewinn vs. Gütertrennung)"
                          text="Nur relevant bei Ehe oder eingetragener Lebenspartnerschaft (bei ‚Ledig‘ inaktiv). Ohne Ehevertrag gilt in Deutschland automatisch die Zugewinngemeinschaft (§ 5 ErbStG)."
                        />
                      </span>
                      <div className="mt-1.5 grid grid-cols-[0.86fr_1.14fr] gap-1 rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-0.5">
                        <button
                          type="button"
                          disabled={!isMarried}
                          title={
                            !isMarried
                              ? 'Inaktiv bei Familienstand „Ledig“ – wähle links „Verheiratet“, um den Güterstand festzulegen'
                              : 'Zugewinngemeinschaft wählen'
                          }
                          onClick={() => handleSetGueterstand('marriedZugewinn')}
                          className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-1.5 text-xs font-medium transition ${
                            !isMarried
                              ? 'cursor-not-allowed border border-transparent text-[#efe7dd]/50'
                              : activeGueterstand === 'marriedZugewinn'
                                ? 'cursor-pointer border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                                : 'cursor-pointer border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Zugewinn
                        </button>
                        <button
                          type="button"
                          disabled={!isMarried}
                          title={
                            !isMarried
                              ? 'Inaktiv bei Familienstand „Ledig“ – wähle links „Verheiratet“, um den Güterstand festzulegen'
                              : 'Gütertrennung wählen'
                          }
                          onClick={() =>
                            handleSetGueterstand('marriedGuetertrennung')
                          }
                          className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-1.5 text-xs font-medium transition truncate ${
                            !isMarried
                              ? 'cursor-not-allowed border border-transparent text-[#efe7dd]/50'
                              : activeGueterstand === 'marriedGuetertrennung'
                                ? 'cursor-pointer border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                                : 'cursor-pointer border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                          }`}
                        >
                          Gütertrennung
                        </button>
                      </div>
                    </div>

                    {/* 3. Eigene Kinder */}
                    <div className="min-w-0">
                      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                        <span className="truncate">Eigene Kinder</span>
                        <InfoTooltip
                          title="Eigene Kinder"
                          text="Steuert in Tab 12 (Vermächtnis) die gesetzliche Erbfolge, Pflichtteilsquoten sowie die Schenkungs-Freibeträge (400.000 € je Kind und Elternteil alle 10 Jahre, Stand 2026)."
                        />
                      </span>
                      <div className="mt-1.5 grid grid-cols-5 gap-1 rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-0.5 tabular-nums">
                        {([0, 1, 2, 3, 4] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => updateState('erbChildrenCount', cnt)}
                            aria-label={`${cnt} ${cnt === 1 ? 'Kind' : 'Kinder'}`}
                            className={`min-h-[44px] sm:min-h-[40px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                              activeChildrenCount === cnt
                                ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd]'
                                : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 4. Kirchensteuer */}
                    <div className="min-w-0">
                      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75">
                        <span className="truncate">Kirchensteuer</span>
                        <InfoTooltip
                          title="Kirchensteuer auf Kapitalerträge"
                          text="Ohne Kirchensteuer beträgt die Abgeltungsteuer inkl. Soli 26,375 %. Mit Kirchensteuer erhöht sich die Gesamtbelastung auf ca. 27,82 % (8 % in Bayern & Baden-Württemberg) bzw. ca. 27,99 % (9 % in den übrigen Bundesländern)."
                        />
                      </span>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-0.5 tabular-nums">
                        {(
                          [
                            { val: 0 as TaxKiStPct, label: 'Keine' },
                            { val: 8 as TaxKiStPct, label: '8\u00a0%' },
                            { val: 9 as TaxKiStPct, label: '9\u00a0%' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => handleSetKiSt(opt.val)}
                            className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                              activeKiStPct === opt.val
                                ? 'border border-[#e0937a]/45 bg-[#e0937a]/[0.18] text-[#efe7dd] font-semibold'
                                : 'border border-transparent text-[#efe7dd]/60 hover:text-[#efe7dd]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 5. Bundesland (breit genug für Nordrhein-Westfalen & Mecklenburg-Vorpommern!) */}
                    <div className="block sm:col-span-2 xl:col-span-1 min-w-0">
                      <span className="wb-print-muted flex items-center gap-1.5 text-[11px] font-medium text-[#efe7dd]/75 mb-1.5">
                        <span className="truncate">Bundesland</span>
                        <InfoTooltip
                          title="Bundesland (Grunderwerbsteuer)"
                          text="Bestimmt in Tab 06 (Immobilie) automatisch die Grunderwerbsteuer (3,5 % in Bayern bis 6,5 % z. B. in NRW, Brandenburg oder Schleswig-Holstein; Stand 2026) und die ortsübliche Käufer-Maklercourtage."
                        />
                      </span>
                      <QuietSelect
                        ariaLabel="Bundesland"
                        sheetTitle="Bundesland (GrESt 2026)"
                        value={activeStateCode}
                        onChange={(val) =>
                          handleSetBundesland(val as GermanStateCode)
                        }
                        options={GERMAN_STATES_2026.map((st) => ({
                          value: st.code,
                          label: st.name,
                        }))}
                        triggerClassName="sm:h-[46px] bg-[#0b0b0b] text-xs font-medium"
                      />
                    </div>
                  </div>

                  {/* Zeile 2: Planungs- & Renten-Basis (direkt gekoppelt mit Tabs 04, 06, 08, 09, 12) */}
                  <div className="border-t border-white/[0.07] pt-3 lg:pt-3.5 space-y-2.5">
                    <button
                      type="button"
                      aria-expanded={isPlanBasisOpenMobile}
                      onClick={() => setIsPlanBasisOpenMobile((prev) => !prev)}
                      className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#0d0c0c] px-3 py-2 text-left transition hover:border-[#e0937a]/40 cursor-pointer"
                    >
                      <span className="min-w-0 truncate text-[11.5px] font-medium text-[#efe7dd] tabular-nums">
                        <strong className="font-semibold text-[#e0937a]">Planungs- &amp; Renten-Basis</strong>
                        <span className="text-[#efe7dd]/65">
                          {' '}· {formatPercent(activeSavingsEscalation, 1, 0)} Dyn. · {formatPercent(activeInflationPct, 1, 0)} Infl. · Rente {activePensionAge}
                        </span>
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
                          isPlanBasisOpenMobile ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <div className="hidden lg:flex print:flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]/90">
                        Planungs- &amp; Renten-Basis
                      </span>
                      <span className="text-[10.5px] text-[#efe7dd]/50">
                        Langfrist-Annahmen für Projektion &amp; Ruhestand
                      </span>
                    </div>

                    <div className={`${isPlanBasisOpenMobile ? 'grid' : 'hidden lg:grid print:grid'} grid-cols-2 lg:grid-cols-4 gap-3`}>
                      {/* 1. Spar-Dynamik (% p. a.) */}
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="wb-print-muted flex items-center gap-1 min-w-0 text-[11px] font-medium text-[#efe7dd]/75">
                            <span className="truncate">Spar-Dynamik</span>
                            <InfoTooltip
                              title="Jährliche Spar-Dynamik (% p. a.)"
                              text="Um wie viel Prozent du deine monatliche Sparrate jedes Jahr erhöhst (z. B. 2,0 % mit steigendem Gehalt). Wirkt live in Tab 05 (Lebensplan), Tab 07 (Projektion) und Tab 09 (Stellschrauben)."
                            />
                          </span>
                          <span className="wb-no-print hidden sm:inline text-[9.5px] font-semibold text-[#e0937a]/75 whitespace-nowrap">
                            → Tab 05/07
                          </span>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            type="number"
                            aria-label="Spar-Dynamik (% p. a.)"
                            min={0}
                            max={5}
                            step={0.5}
                            value={activeSavingsEscalation}
                            onChange={(e) =>
                              handleSetSavingsDynamic(Number(e.target.value))
                            }
                            className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-12 text-sm font-medium text-[#efe7dd] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[10.5px] font-semibold text-[#efe7dd]/60">
                            % p. a.
                          </span>
                        </div>
                      </div>

                      {/* 2. Inflation (% p. a.) */}
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="wb-print-muted flex items-center gap-1 min-w-0 text-[11px] font-medium text-[#efe7dd]/75">
                            <span className="truncate">Inflation</span>
                            <InfoTooltip
                              title="Inflations-Annahme (% p. a.)"
                              text="Angenommene jährliche Geldentwertung für Kaufkraft-Rechnungen (EZB-Zielwert: 2,0 % p. a.). Synchronisiert direkt mit Tab 07 (Projektion) und Tab 10 (Entnahme & Rente)."
                            />
                          </span>
                          <span className="wb-no-print hidden sm:inline text-[9.5px] font-semibold text-[#e0937a]/75 whitespace-nowrap">
                            → Tab 07/10
                          </span>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            type="number"
                            aria-label="Inflation (% p. a.)"
                            min={0}
                            max={6}
                            step={0.1}
                            value={activeInflationPct}
                            onChange={(e) =>
                              handleSetInflationBasis(Number(e.target.value))
                            }
                            className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-12 text-sm font-medium text-[#efe7dd] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[10.5px] font-semibold text-[#efe7dd]/60">
                            % p. a.
                          </span>
                        </div>
                      </div>

                      {/* 3. Rentenalter */}
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="wb-print-muted flex items-center gap-1 min-w-0 text-[11px] font-medium text-[#efe7dd]/75">
                            <span className="truncate">Rentenalter</span>
                            <InfoTooltip
                              title="Gesetzliches Rentenalter (63–69 J.)"
                              text="Das Alter, ab dem deine gesetzliche Rente einsetzt (Regelaltersgrenze: 67 Jahre, Stand 2026). Synchronisiert direkt mit Tab 10 (Entnahme & Rente) und Tab 13 (Regeln & Audit)."
                            />
                          </span>
                          <span className="wb-no-print hidden sm:inline text-[9.5px] font-semibold text-[#e0937a]/75 whitespace-nowrap">
                            → Tab 10/13
                          </span>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            type="number"
                            aria-label="Rentenalter"
                            min={63}
                            max={69}
                            step={1}
                            value={activePensionAge}
                            onChange={(e) =>
                              handleSetPensionAgeBasis(Number(e.target.value))
                            }
                            className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-sm font-medium text-[#efe7dd] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60">
                            J.
                          </span>
                        </div>
                      </div>

                      {/* 4. Erw. Netto-Rente (€/Mt. heute) */}
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="wb-print-muted flex items-center gap-1 min-w-0 text-[11px] font-medium text-[#efe7dd]/75">
                            <span className="truncate">Erw. Netto-Rente</span>
                            <InfoTooltip
                              title="Erwartete Netto-Rente (€/Mt. heute)"
                              text="Deine voraussichtliche monatliche gesetzliche Rente nach Steuern und Krankenkasse in heutiger Kaufkraft (laut Renteninformation, abzgl. ca. 15–20 % Abzügen). Wirkt live in Tab 10 & Tab 13."
                            />
                          </span>
                          <span className="wb-no-print hidden sm:inline text-[9.5px] font-semibold text-[#e0937a]/75 whitespace-nowrap">
                            → Tab 10/13
                          </span>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Erw. Netto-Rente (€/Mt. heute)"
                            value={formattedPensionNetToday}
                            onChange={(e) =>
                              handleSetPensionNetTodayBasis(e.target.value)
                            }
                            className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-12 text-sm font-medium text-[#efe7dd] tabular-nums outline-none transition hover:border-white/25 focus:border-[#e0937a]"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[10.5px] font-semibold text-[#efe7dd]/60">
                            €/Mt.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="wb-print-muted text-[11px] text-[#efe7dd]/55 leading-relaxed">
                    Synchron mit Tab 05 (Lebensplan), Tab 06 (Immobilie), Tab 07 (Projektion), Tab 09 (Stellschrauben), Tab 10 (Entnahme &amp; Rente), Tab 11 (Steuern &amp; FIFO) und Tab 12 (Vermächtnis).
                  </p>
                </div>
              );
            })()}

            {/* Untere Hälfte nebeneinander: Monats-Bilanz links + 100-Euro-Challenge Hebel rechts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              {/* Links: Monats-Bilanz (Cashflow-Übersicht ohne Leerraum) */}
              {(() => {
                const netBase = Math.max(1, state.monthlyNet);
                const restBudget =
                  state.monthlyNet - state.monthlyFixed - state.monthlySavings;
                const freePositive = Math.max(0, restBudget);
                const fixedPct =
                  state.monthlyNet > 0 ? (state.monthlyFixed / netBase) * 100 : 0;
                const freePct =
                  state.monthlyNet > 0 ? (freePositive / netBase) * 100 : 0;
                const investPct =
                  state.monthlyNet > 0 ? (state.monthlySavings / netBase) * 100 : 0;
                const barDenom = Math.max(
                  1,
                  state.monthlyFixed + freePositive + state.monthlySavings
                );
                const afterFixedDisposable = state.monthlyNet - state.monthlyFixed;
                const saveShareAfterFixedPct =
                  afterFixedDisposable > 0
                    ? clamp(
                        (state.monthlySavings / Math.max(1, afterFixedDisposable)) *
                          100,
                        0,
                        999
                      )
                    : 0;

                const cashflowRows = [
                  {
                    id: 'fixed',
                    label: 'Fixkosten',
                    monthly: state.monthlyFixed,
                    pct: fixedPct,
                    dotClass: 'bg-[#e5dcd0]',
                    barClass: 'bg-[#e5dcd0]',
                    labelClass: 'text-[#efe7dd]/80',
                    valueClass: 'text-[#efe7dd]',
                  },
                  {
                    id: 'free',
                    label: 'Freizeit & Puffer',
                    monthly: freePositive,
                    pct: freePct,
                    dotClass: 'bg-[#b89f6d]',
                    barClass: 'bg-[#b89f6d]',
                    labelClass: 'text-[#efe7dd]/80',
                    valueClass: 'text-[#efe7dd]',
                  },
                  {
                    id: 'invest',
                    label: 'Vermögensaufbau',
                    monthly: state.monthlySavings,
                    pct: investPct,
                    dotClass: 'bg-[#e0937a]',
                    barClass: 'bg-gradient-to-r from-[#c07a63] to-[#e0937a]',
                    labelClass: 'text-[#e0937a] font-semibold',
                    valueClass: 'text-[#e0937a]',
                  },
                ] as const;

                return (
                  <div className="wb-print-bg-soft wb-mobile-flat-sub flex flex-col rounded-xl border border-white/10 bg-[#0d0d0d] p-4 space-y-3">
                    {/* Kopf: MONATS-BILANZ + InfoTooltip | Status-Pill */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#efe7dd]/80">
                        <span>Monats-Bilanz</span>
                        <InfoTooltip
                          title="Monats-Bilanz (Cashflow & Jahresblick)"
                          text="Teilt dein monatliches und jährliches Nettoeinkommen in feste Lebenshaltungskosten, freien Lebensstil-Puffer und deinen langfristigen Vermögensaufbau auf."
                        />
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                          restBudget < 0 ? STATUS_CAUTION.pill : STATUS_POSITIVE.pill
                        }`}
                      >
                        {restBudget < 0
                          ? `Überplant: \u2212${formatEuro(Math.abs(restBudget))}/Mt.`
                          : `Frei: ${formatEuro(restBudget)}/Mt.`}
                      </span>
                    </div>

                    {/* Kompakte 3-Segment-Übersichtsleiste */}
                    <div className="flex h-2 sm:h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06] gap-px">
                      <div
                        className="h-full bg-[#e5dcd0] transition-all duration-300"
                        style={{ width: `${(state.monthlyFixed / barDenom) * 100}%` }}
                      />
                      <div
                        className="h-full bg-[#b89f6d] transition-all duration-300"
                        style={{ width: `${(freePositive / barDenom) * 100}%` }}
                      />
                      <div
                        className="h-full bg-gradient-to-r from-[#c07a63] to-[#e0937a] transition-all duration-300"
                        style={{ width: `${(state.monthlySavings / barDenom) * 100}%` }}
                      />
                    </div>

                    {/* 3 einzelne, einheitliche Balkenzeilen (Zeile 1: Label + %, Zeile 2: €/Mt. · €/J.) */}
                    <div className="space-y-2.5 pt-0.5 tabular-nums">
                      {cashflowRows.map((row) => (
                        <div key={row.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className={`inline-flex items-center gap-1.5 ${row.labelClass}`}>
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${row.dotClass}`}
                              />
                              <span>{row.label}</span>
                            </span>
                            <span className="font-semibold text-[#efe7dd]/90 whitespace-nowrap">
                              {formatPercent(row.pct, 1, 1)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                              style={{
                                width: `${clamp(row.pct, 0, 100)}%`,
                              }}
                            />
                          </div>
                          <p className="text-[11px] text-[#efe7dd]/70 whitespace-nowrap">
                            <strong className={row.valueClass}>
                              {formatEuro(row.monthly)}/Mt.
                            </strong>
                            <span className="text-[#efe7dd]/45"> · </span>
                            <span>{formatEuro(row.monthly * 12)}/J.</span>
                          </p>
                        </div>
                      ))}
                    </div>

                    {restBudget < 0 && (
                      <p
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium tabular-nums ${STATUS_CAUTION.box}`}
                      >
                        Über Netto verplant: −{formatEuro(Math.abs(restBudget))}/Mt. (
                        −{formatEuro(Math.abs(restBudget) * 12)}/J.)
                      </p>
                    )}

                    {/* Schlanke Fußzeile */}
                    <div className="mt-auto border-t border-white/[0.08] pt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10.5px] text-[#efe7dd]/60 tabular-nums">
                      <span>
                        Jahres-Netto:{' '}
                        <strong className="text-[#efe7dd]/85">
                          {formatEuro(state.monthlyNet * 12)}/J.
                        </strong>
                      </span>
                      <span>
                        Spar-Anteil nach Fixkosten:{' '}
                        <strong className="text-[#e0937a]">
                          {formatPercent(saveShareAfterFixedPct, 1, 1)}
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Rechts: 100-Euro-Challenge Hebel */}
              <div className="wb-print-bg-soft wb-mobile-flat-sub flex flex-col justify-between rounded-xl border border-white/10 bg-[#0d0d0d] p-3 lg:p-4 space-y-3 lg:space-y-3.5">
                <button
                  type="button"
                  aria-expanded={isChallengeOpenMobile}
                  onClick={() => setIsChallengeOpenMobile((prev) => !prev)}
                  className="wb-no-print lg:hidden print:hidden flex min-h-[44px] w-full items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span className="min-w-0 truncate text-[12px] font-semibold text-[#efe7dd]">
                    <span className="text-[#e0937a]">100-€-Challenge</span>
                    <span className="text-[#efe7dd]/70 font-normal"> · Effekt testen</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2 py-0.5 text-[10.5px] font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                      +{formatEuro(challengeExtra)}/Mt.
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 text-[#e0937a] transition-transform ${
                        isChallengeOpenMobile ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                <div className={`${isChallengeOpenMobile ? 'flex flex-col space-y-3.5' : 'hidden lg:flex lg:flex-col lg:justify-between lg:space-y-3.5 print:flex print:flex-col print:space-y-3.5'} flex-1`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="wb-print-accent flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                      <span className="min-w-0">100-Euro-Challenge Hebel</span>
                      <InfoTooltip
                        title="100-Euro-Challenge Hebel"
                        text="Zeigt live, wie viele Monate früher dein Notgroschen voll ist und dein Zielkapital näher rückt, wenn du kleine laufende Einsparungen zusätzlich investierst."
                      />
                    </p>
                    <p className="wb-print-muted mt-0.5 text-[11px] text-[#efe7dd]/65">
                      Was bringt eine kleine zusätzliche Sparrate?
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#e0937a]/40 bg-[#e0937a]/[0.12] px-2.5 py-0.5 text-xs font-bold text-[#e0937a] tabular-nums whitespace-nowrap">
                    +{formatEuro(challengeExtra)} / Mt.
                  </span>
                </div>

                <div>
                  <input
                    type="range"
                    min={0}
                    max={300}
                    step={10}
                    aria-label="Zusätzliche monatliche Sparrate durch die 100-Euro-Challenge"
                    value={challengeExtra}
                    onChange={(e) =>
                      updateState('challengeExtraSavings', Number(e.target.value))
                    }
                    className="wb-slider"
                    style={{
                      background: `linear-gradient(to right, #e0937a 0%, #e0937a ${(challengeExtra / 300) * 100}%, #222222 ${(challengeExtra / 300) * 100}%, #222222 100%)`,
                    }}
                  />
                  <div className="mt-1.5 flex justify-between text-[10px] text-[#efe7dd]/55 tabular-nums">
                    <span>0 €</span>
                    <span>+100 €</span>
                    <span>+200 €</span>
                    <span>+300 €</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b] p-3">
                    <p className="wb-print-muted text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                      Zielkapital früher
                    </p>
                    <p className="wb-print-accent mt-1 text-sm sm:text-base font-bold text-[#e0937a] tabular-nums leading-snug">
                      {challengeExtra === 0
                        ? '+0 Mt.'
                        : challengeCalc.boosted.goalYrs === 0
                          ? 'Erreicht'
                          : challengeCalc.monthsSavedGoal && challengeCalc.monthsSavedGoal > 0
                            ? `${formatMonthsDuration(challengeCalc.monthsSavedGoal)} früher`
                            : 'Unter 1 Mt.'}
                    </p>
                    <p className="wb-print-muted mt-0.5 text-[10px] text-[#efe7dd]/60 tabular-nums">
                      {challengeExtra === 0
                        ? 'Regler nach rechts bewegen'
                        : challengeCalc.boosted.goalYrs !== null
                          ? `Neu: ca. Alter ${state.age + Math.ceil(challengeCalc.boosted.goalYrs)}`
                          : 'über 60 J.'}
                    </p>
                  </div>
                  <div className="wb-print-bg-soft rounded-xl border border-white/10 bg-[#0b0b0b] p-3">
                    <p className="wb-print-muted text-[10px] uppercase tracking-wider text-[#efe7dd]/65">
                      Zusatzkapital bis Zielalter
                    </p>
                    <p className="wb-print-ink mt-1 text-sm sm:text-base font-bold text-[#efe7dd] tabular-nums leading-snug">
                      +{formatEuro(
                        calcFutureValue(
                          0,
                          challengeExtra,
                          syncedYears,
                          weightedPlanReturn,
                          state.adjustInflation
                        ).total
                      )}
                    </p>
                    <p className="wb-print-muted mt-0.5 text-[10px] text-[#efe7dd]/60 tabular-nums">
                      über {syncedYears} Jahre ({formatPercent(weightedPlanReturn, 1, 1)}&nbsp;p.&nbsp;a.)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {challengeExtra === 0 &&
                  challengeCalc.monthsSavedGoal100 !== null &&
                  challengeCalc.monthsSavedGoal100 > 0 ? (
                    <p className="text-[11px] text-[#efe7dd]/55 tabular-nums">
                      Beispiel +100 €/Mt.: ca. {formatMonthsDuration(challengeCalc.monthsSavedGoal100)} früher am Ziel
                    </p>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={() => handleSelectTab('kosten')}
                    className="wb-no-print inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 text-[11px] font-semibold text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
                  >
                    <span>Im Kosten-Röntgen detailliert berechnen</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                </div>
              </div>
            </div>
          </div>
          </MobileZonePanel>

          <MobileZonePanel zoneId="fundament-zone-2" className="space-y-6">
          {/* ===== ZONE 02 · KAPITALVERTEILUNG (VOLLE BREITE) ===== */}
          <ZoneHeader id="fundament-zone-2" num="02" title="Kapitalverteilung" className="scroll-mt-28 pt-1" />

          <div className="min-w-0 space-y-2.5">
            <WealthAllocationCard
              items={wealthItemsList}
              onChangeItems={handleWealthItemsChange}
              selectedId={selectedWealthItemId}
              onSelectId={setSelectedWealthItemId}
              viewMode={wealthViewMode}
              onChangeViewMode={setWealthViewMode}
              containerRef={wealthCardRef}
              isHighlighted={isWealthHighlighted}
              onJumpToTracker={handleScrollToPortfolioTracker}
              onJumpToImmobilie={() => handleSelectTab('immobilie')}
              immoSyncConflicts={immoSyncResult.conflicts}
              immoSyncPausedByConflict={immoSyncResult.pausedByConflict}
              onResolveImmoReplaceConflicts={handleResolveImmoConflictReplace}
              onResolveImmoPauseSync={handleResolveImmoConflictPause}
              syncTickerById={syncTickerById}
            />
          </div>
          </MobileZonePanel>

          <MobileZonePanel zoneId="fundament-zone-3" className="space-y-6">
          {/* ===== ZONE 03 · PRÜFUNG & VERLAUF ===== */}
          <ZoneHeader id="fundament-zone-3" num="03" title="Prüfung & Verlauf" className="scroll-mt-28 pt-1" />

          {/* Neuer interaktiver 6-Punkte Fundament-Check */}
          <FundamentCheckCard
            wealthAgg={wealthAgg}
            emergencyTargetEuro={emergencyTargetEuro}
            emergencyTargetMonths={state.emergencyTargetMonths}
            monthlyNet={state.monthlyNet}
            monthlyFixed={state.monthlyFixed}
            monthlySavings={state.monthlySavings}
            savingsRatePct={savingsRatePct}
            separateEmergencyChecked={Boolean(state.separateEmergencyChecked)}
            onToggleSeparateEmergency={() =>
              updateState('separateEmergencyChecked', !state.separateEmergencyChecked)
            }
            freeTaxChecked={Boolean(state.fundamentFreeTaxChecked)}
            onToggleFreeTax={() =>
              updateState('fundamentFreeTaxChecked', !state.fundamentFreeTaxChecked)
            }
            emergencyFolderDoneCount={emergencyFolderDoneCount}
            emergencyFolderTotal={emergencyFolderList.length}
            onFocusBasisdaten={handleFocusNameInput}
            onFocusWealthGroup={handleFocusWealthGroup}
            onNavigateTab={handleSelectTab}
          />

          {/* Lokales Vermögensverlauf & JSON-Backup */}
          <div id="fundament-backup-zone" className="scroll-mt-24">
            <WealthSnapshotCard
              snapshots={state.snapshots ?? []}
              currentSnapshot={{
                date: getLocalTodayIso(),
                netWorth: wealthAgg.netWorth,
                grossAssets: wealthAgg.grossAssets,
                debts: wealthAgg.totalDebts,
                monthlySavings: state.monthlySavings,
                ...(activePortfolioState.positions.length > 0
                  ? {
                      portfolioValueEuro:
                        Math.round(portfolioAgg.totalValueEuro * 100) / 100,
                      portfolioCostBasisEuro:
                        Math.round(portfolioAgg.totalCostBasisEuro * 100) / 100,
                    }
                  : {}),
              }}
              lastBackupDate={state.lastBackupDate ?? null}
              onSaveSnapshot={handleSaveSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onOpenBackupModal={handleOpenBackupModal}
            />
          </div>
          </MobileZonePanel>
          <MobileZoneFooterNav
            tabTitle="Fundament"
            scrollTargetId="fundament-zones-start"
            desktopNextLabel={nextModuleLabel}
            onDesktopNext={nextModule ? () => handleSelectTab(nextModule.id) : undefined}
          />
          </MobileZoneProvider>
        </section>

        {/* ======================== TAB 02 · DEPOT (VOLLE BREITE, OHNE ZONEN-LEISTE) ======================== */}
        <section
          aria-hidden={!isTabVisible('depot')}
          className={`wb-print-block space-y-5 !mt-0 ${isTabVisible('depot') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              02 · Depot – Tracker, X-Ray &amp; Dividenden
            </h2>
          </div>

          <div className="wb-quiet-info">
          <PortfolioTrackerCard
            containerId="depot-portfolio-tracker"
            portfolioState={activePortfolioState}
            snapshots={state.snapshots ?? []}
            onChangePortfolio={handlePortfolioChange}
            onToggleSyncGroup={handleTogglePortfolioSyncGroup}
            onUndoSync={handleUndoPortfolioSync}
            pauschbetragEuro={
              state.vpAllowanceTotal ??
              (state.taxConfig?.pauschbetrag === 2000 ? 2000 : 1000)
            }
            estimatedCashInterestEuro={Math.round(fundamentCashInterestEstEuro)}
            monthlyFixedEuro={state.monthlyFixed}
            grossWealthEuro={wealthAgg.grossAssets}
            currentSingleStocksEuro={wealthItemsList
              .filter((it) => it.group === 'einzelaktien')
              .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)}
            currentCryptoEuro={wealthItemsList
              .filter((it) => it.group === 'krypto')
              .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)}
            ipsMaxStockPct={state.ipsMaxStockPct ?? 25}
            ipsMaxCryptoPct={state.ipsMaxCryptoPct ?? 5}
            requestedSubTab={requestedTrackerSubTab.tab}
            requestedSubTabNonce={requestedTrackerSubTab.nonce}
            onNavigateTab={(tab) => handleSelectTab(tab)}
            onNavigateToSteuernVorab={() =>
              handleSelectTab('steuern', { zoneId: 'steuern-zone-02' })
            }
            onExportBackup={handleExportBackup}
            onOpenBackupImport={() => handleOpenBackupModal('import')}
            externalAddAsset={paletteAddAsset}
            externalAddNonce={paletteAddNonce}
            externalRefreshNonce={paletteRefreshNonce}
            externalOpenPositionId={paletteOpenPosId}
            externalOpenPositionNonce={paletteOpenPosNonce}
            externalOpenFxNonce={depotOpenFxNonce}
            onSyncErrorChange={setDepotSyncError}
          />
          </div>

          {/* Kompakte, standardmäßig eingeklappte Sync-Leiste unter dem Depot-Cockpit */}
          <PortfolioSyncAccordion
            portfolioState={activePortfolioState}
            onChangePortfolio={handlePortfolioChange}
            onToggleSyncGroup={handleTogglePortfolioSyncGroup}
            onUndoSync={handleUndoPortfolioSync}
            lastSyncError={depotSyncError}
            onOpenFxEditor={() => setDepotOpenFxNonce((n) => n + 1)}
          />
        </section>

        {/* ======================== TAB 03 · EINSTIEG (bis auf Überschrift gesperrt) ======================== */}
        <section
          aria-hidden={!isTabVisible('einstieg')}
          className={`wb-print-block space-y-6 ${isTabVisible('einstieg') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              03 · Einstieg &amp; Umsetzung
            </h2>
          </div>

          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="einstieg" onDismiss={handleDismissGuide} />
          )}

          {/* Sichtbarer Kopfbereich (Eyebrow + Haupttitel + Einzeiler) */}
          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              03 · Einstieg &amp; Umsetzung
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Dein Einstiegsplan in Tranchen
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Überführe dein Kapital ruhig und nach klaren Regeln in den Markt – ohne Bauchgefühl-Timing.
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked || isModuleOpenInPreview('einstieg')}
            title="Ruhig in Tranchen investieren"
            description="Einmalanlage oder schrittweiser Einstieg entscheiden oft über deine Nerven in den ersten Monaten. Hier vergleichst du beide Wege, planst deine Order-Regeln und legst deinen Zeitplan ab."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            <EinstiegTab
              wealthItems={wealthItemsList}
              wealthAgg={wealthAgg}
              monthlySavings={state.monthlySavings}
              entrySourceMode={state.entrySourceMode ?? (wealthAgg.currentReserveEuro > 0 ? 'reserve' : 'custom')}
              onChangeSourceMode={(mode) => updateState('entrySourceMode', mode)}
              entryCustomAmount={state.entryCustomAmount ?? 15000}
              onChangeCustomAmount={(val) => updateState('entryCustomAmount', val)}
              entryIncludeMonthlySavings={Boolean(state.entryIncludeMonthlySavings)}
              onChangeIncludeMonthlySavings={(val) => updateState('entryIncludeMonthlySavings', val)}
              entryDuration={state.entryDuration}
              onChangeDuration={(dur) => updateState('entryDuration', dur)}
              entryCadence={state.entryCadence ?? 'monthly'}
              onChangeCadence={(cad) => updateState('entryCadence', cad)}
              parkReservePct={state.parkReservePct}
              onChangeParkReservePct={(pct) => updateState('parkReservePct', pct)}
              entryReserveRate={state.entryReserveRate ?? 1.5}
              onChangeReserveRate={(rate) => updateState('entryReserveRate', rate)}
              entryShockScenario={state.entryShockScenario ?? 'calm'}
              onChangeShockScenario={(scen) => updateState('entryShockScenario', scen)}
              entryStartMonth={state.entryStartMonth ?? getDefaultStartMonth(state.entryExecutionRule ?? 'secondTradingDay')}
              onChangeStartMonth={(ym) => updateState('entryStartMonth', ym)}
              entryExecutionRule={state.entryExecutionRule ?? 'secondTradingDay'}
              onChangeExecutionRule={(rule) => updateState('entryExecutionRule', rule)}
              entryOrderFee={state.entryOrderFee ?? 0}
              onChangeOrderFee={(fee) => updateState('entryOrderFee', fee)}
              entryShowRealValue={Boolean(state.entryShowRealValue)}
              onChangeShowRealValue={(val) => updateState('entryShowRealValue', val)}
              entryActiveGroups={state.entryActiveGroups ?? ['etfs', 'einzelaktien', 'krypto']}
              onChangeActiveGroups={(groups) => updateState('entryActiveGroups', groups)}
              entryYAxisMode={state.entryYAxisMode ?? 'detail'}
              onChangeYAxisMode={(mode) => updateState('entryYAxisMode', mode)}
              entryTrackerFilter={state.entryTrackerFilter ?? 'next6'}
              onChangeTrackerFilter={(filter) => updateState('entryTrackerFilter', filter)}
              entryCompletedTranches={state.entryCompletedTranches ?? {}}
              onToggleTrancheCompleted={(key) => {
                const cur = state.entryCompletedTranches ?? {};
                updateState('entryCompletedTranches', { ...cur, [key]: !cur[key] });
              }}
              entrySkippedTranches={state.entrySkippedTranches ?? {}}
              onToggleTrancheSkipped={(key) => {
                const cur = state.entrySkippedTranches ?? {};
                updateState('entrySkippedTranches', { ...cur, [key]: !cur[key] });
              }}
              entryActualAmounts={state.entryActualAmounts ?? {}}
              onChangeActualAmount={(key, amount) => {
                const cur = { ...(state.entryActualAmounts ?? {}) };
                if (amount === null) {
                  delete cur[key];
                } else {
                  cur[key] = amount;
                }
                updateState('entryActualAmounts', cur);
              }}
              entryTrancheNotes={state.entryTrancheNotes ?? {}}
              onChangeTrancheNote={(key, note) => {
                const cur = state.entryTrancheNotes ?? {};
                updateState('entryTrancheNotes', { ...cur, [key]: note });
              }}
              orderCompassChecked={state.orderCompassChecked ?? {}}
              onToggleOrderCompass={(id) => {
                const cur = state.orderCompassChecked ?? {};
                updateState('orderCompassChecked', { ...cur, [id]: !cur[id] });
              }}
              entryChecked={state.entryChecked}
              onToggleEntryCheck={(id) =>
                updateState('entryChecked', {
                  ...state.entryChecked,
                  [id]: !state.entryChecked[id],
                })
              }
              entryNotes={state.entryNotes}
              onChangeEntryNote={(phaseId, note) =>
                updateState('entryNotes', { ...state.entryNotes, [phaseId]: note })
              }
              separateEmergencyChecked={Boolean(state.separateEmergencyChecked)}
              onToggleSeparateEmergency={() =>
                updateState('separateEmergencyChecked', !state.separateEmergencyChecked)
              }
              freeTaxChecked={Boolean(state.fundamentFreeTaxChecked)}
              onToggleFreeTax={() =>
                updateState('fundamentFreeTaxChecked', !state.fundamentFreeTaxChecked)
              }
              syncTickerById={syncTickerById}
            />
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 03 (MODUL) · KOSTEN-RÖNTGEN (OFFEN IM VORSCHAU-MODUS) ======================== */}
        <section
          aria-hidden={!isTabVisible('kosten')}
          className={`wb-print-block space-y-6 ${isTabVisible('kosten') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="kosten" onDismiss={handleDismissGuide} />
          )}
          <KostenRoentgenTab
            startCapital={financialProjStartEuro}
            grossAssets={wealthAgg.financialAssetsEuro}
            investedAssets={wealthAgg.securitiesCapitalEuro}
            wealthItems={wealthItemsList}
            currentAge={state.age}
            monthlyFixed={state.monthlyFixed}
            monthlySavings={state.monthlySavings}
            monthlyNet={state.monthlyNet}
            targetCapital={state.targetCapital}
            weightedPlanReturn={weightedPlanReturn}
            investedReturn={wealthAgg.investedReturn}
            defaultHorizonYears={activeProjYears}
            adjustInflation={state.adjustInflation}
            costPresets={state.costPresets ?? 'auswaerts'}
            onChangeCostPresets={(next) => updateState('costPresets', next)}
            costReturnBasis={state.costReturnBasis ?? 'invested'}
            onChangeCostReturnBasis={(next) => updateState('costReturnBasis', next)}
            costCompareMode={state.costCompareMode ?? 'bank-fonds'}
            onChangeCostCompareMode={(next) => updateState('costCompareMode', next)}
            costStartMode={state.costStartMode ?? 'invested'}
            onChangeCostStartMode={(next) => updateState('costStartMode', next)}
            costShowReal={state.costShowReal ?? false}
            onChangeCostShowReal={(next) => updateState('costShowReal', next)}
            costShowTdDetails={state.costShowTdDetails ?? false}
            onChangeCostShowTdDetails={(next) => updateState('costShowTdDetails', next)}
            costFeeUnit={state.costFeeUnit ?? 'percent'}
            onChangeCostFeeUnit={(next) => updateState('costFeeUnit', next)}
            costSpreadPercent={state.costSpreadPercent ?? 0.05}
            onChangeCostSpreadPercent={(next) => updateState('costSpreadPercent', next)}
            costOrderFeeEuro={state.costOrderFeeEuro ?? 1.5}
            onChangeCostOrderFeeEuro={(next) => updateState('costOrderFeeEuro', next)}
            costTrackingDiff={state.costTrackingDiff ?? state.costTdAdjustment ?? 0}
            onChangeCostTrackingDiff={(next) => {
              setState((prev) => ({
                ...prev,
                costTrackingDiff: next,
                costTdAdjustment: next,
                updatedAt: getLocalTodayIso(),
              }));
            }}
            costDepotFeeAnnual={state.costDepotFeeAnnual ?? 0}
            onChangeCostDepotFeeAnnual={(next) => updateState('costDepotFeeAnnual', next)}
            costOrderFeePercent={state.costOrderFeePercent ?? 0}
            onChangeCostOrderFeePercent={(next) => updateState('costOrderFeePercent', next)}
            subscriptionsList={state.subscriptionsList ?? []}
            onChangeSubscriptionsList={(next) => updateState('subscriptionsList', next)}
            challengeEnabled={state.challengeEnabled ?? true}
            onChangeChallengeEnabled={(next) => updateState('challengeEnabled', next)}
            challengeItems={state.kostenChallengeItems ?? DEFAULT_KOSTEN_CHALLENGE}
            onChangeChallengeItems={(next) => updateState('kostenChallengeItems', next)}
            challengeSourceLabel={state.challengeSourceLabel ?? 'beispiel'}
            onChangeChallengeSourceLabel={(next) => updateState('challengeSourceLabel', next)}
            isUnlocked={isUnlocked}
            switchCurrentValue={state.switchCurrentValue ?? 15000}
            onChangeSwitchCurrentValue={(next) => updateState('switchCurrentValue', next)}
            switchUnrealizedGain={state.switchUnrealizedGain ?? 4000}
            onChangeSwitchUnrealizedGain={(next) => updateState('switchUnrealizedGain', next)}
            switchOldFee={state.switchOldFee ?? 1.7}
            onChangeSwitchOldFee={(next) => updateState('switchOldFee', next)}
            switchNewFee={state.switchNewFee ?? 0.2}
            onChangeSwitchNewFee={(next) => updateState('switchNewFee', next)}
            switchExpectedReturn={
              state.switchExpectedReturn ??
              (wealthAgg.investedReturn > 0
                ? Math.round(wealthAgg.investedReturn * 100) / 100
                : 7.0)
            }
            onChangeSwitchExpectedReturn={(next) => updateState('switchExpectedReturn', next)}
            switchFreeAllowance={state.switchFreeAllowance ?? 0}
            onChangeSwitchFreeAllowance={(next) => updateState('switchFreeAllowance', next)}
            switchHorizon={state.switchHorizon ?? 20}
            onChangeSwitchHorizon={(next) => updateState('switchHorizon', next)}
            oppMode={state.oppMode ?? 'monthly'}
            onChangeOppMode={(next) => updateState('oppMode', next)}
            oppOnceAmount={state.oppOnceAmount ?? 20000}
            onChangeOppOnceAmount={(next) => updateState('oppOnceAmount', next)}
            previousMonthlySavings={state.previousMonthlySavings ?? null}
            onApplyExtraSavings={(extraMonthly) => {
              setState((prev) => ({
                ...prev,
                previousMonthlySavings:
                  prev.previousMonthlySavings ?? prev.monthlySavings,
                monthlySavings: Math.max(
                  0,
                  (prev.previousMonthlySavings ?? prev.monthlySavings) + extraMonthly
                ),
                updatedAt: getLocalTodayIso(),
              }));
            }}
            onUndoExtraSavings={() => {
              setState((prev) => ({
                ...prev,
                monthlySavings: prev.previousMonthlySavings ?? prev.monthlySavings,
                previousMonthlySavings: null,
                updatedAt: getLocalTodayIso(),
              }));
            }}
            onDismissUndoBanner={() => updateState('previousMonthlySavings', null)}
            onNavigateTab={handleSelectTab}
            onOpenAudit={onOpenAudit}
            trackerEtfBridge={
              portfolioAgg.byGroup.etfs > 0
                ? {
                    weightedEtfTerPct: portfolioAgg.weightedEtfTerPct,
                    weightedEtfTdPct: hasExplicitTrackerEtfTd
                      ? portfolioAgg.weightedEtfTdPct
                      : null,
                  }
                : null
            }
          />
        </section>

        {/* ======================== TAB 08 · STRESSTEST (bis auf Überschrift gesperrt) ======================== */}
        <section
          aria-hidden={!isTabVisible('stresstest')}
          className={`wb-print-block space-y-6 ${isTabVisible('stresstest') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              08 · Stresstest – Crash-Plan &amp; Verhalten
            </h2>
          </div>

          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="stresstest" onDismiss={handleDismissGuide} />
          )}

          {/* Sichtbarer Kopfbereich (Eyebrow + Haupttitel) */}
          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              08 · STRESSTEST
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Wie hält dein Plan einem Sturm stand?
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Teste starke Rückgänge, Job-Pausen und echte Krisen gegen dein Depot – und entscheide deine Regeln bei klarem Kopf.
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Belastungsprobe vor dem nächsten Abschwung"
            description="Wie gut hältst du −30 % oder eine längere Job-Pause wirklich aus? Hier spielst du echte Börsenkrisen und Erholungszeiten durch und legst deinen ruhigen Notfallzettel vorab fest."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            <StresstestTab
              wealthItems={wealthItemsList}
              wealthAgg={wealthAgg}
              planAlloc={state.planAlloc}
              monthlyNet={state.monthlyNet}
              monthlyFixed={state.monthlyFixed}
              monthlySavings={state.monthlySavings}
              emergencyTargetMonths={state.emergencyTargetMonths}
              emergencyTargetEuro={emergencyTargetEuro}
              targetCapital={state.targetCapital}
              stressDropPct={state.stressDropPct ?? state.crashPercent ?? 30}
              onChangeStressDropPct={(next) =>
                setState((prev) => ({
                  ...prev,
                  stressDropPct: clamp(Math.round(next * 10) / 10, 5, 65),
                  crashPercent: clamp(Math.round(next), 5, 65),
                  updatedAt: getLocalTodayIso(),
                }))
              }
              stressCurveShape={state.stressCurveShape ?? 'u'}
              onChangeStressCurveShape={(next) => updateState('stressCurveShape', next)}
              stressUseReserve={Boolean(state.stressUseReserve)}
              onChangeStressUseReserve={(next) => updateState('stressUseReserve', next)}
              stressReserveDeployPct={state.stressReserveDeployPct === 100 ? 100 : 50}
              onChangeStressReserveDeployPct={(next) =>
                updateState('stressReserveDeployPct', next)
              }
              stressAssetBetas={state.stressAssetBetas ?? DEFAULT_STRESS_ASSET_BETAS}
              onChangeStressAssetBetas={(next) => updateState('stressAssetBetas', next)}
              stressHorizonMonths={
                typeof state.stressHorizonMonths === 'number'
                  ? state.stressHorizonMonths
                  : null
              }
              onChangeStressHorizonMonths={(next) =>
                updateState('stressHorizonMonths', next)
              }
              stressActiveReplayId={state.stressActiveReplayId ?? null}
              onChangeStressActiveReplayId={(next) =>
                updateState('stressActiveReplayId', next)
              }
              stressNote={state.stressNote ?? state.emergencyRuleText ?? ''}
              onChangeStressNote={(next) =>
                setState((prev) => ({
                  ...prev,
                  stressNote: next,
                  emergencyRuleText: next,
                  updatedAt: getLocalTodayIso(),
                }))
              }
              stressJobLossEnabled={state.stressJobLossEnabled ?? true}
              onChangeStressJobLossEnabled={(next) =>
                updateState('stressJobLossEnabled', next)
              }
              stressJobLossMonths={state.stressJobLossMonths ?? 6}
              onChangeStressJobLossMonths={(next) =>
                updateState('stressJobLossMonths', clamp(Math.round(next), 1, 18))
              }
              stressJobLossIncomePct={state.stressJobLossIncomePct ?? 60}
              onChangeStressJobLossIncomePct={(next) =>
                updateState('stressJobLossIncomePct', clamp(Math.round(next), 0, 100))
              }
              stressJobLossLivingCost={state.stressJobLossLivingCost ?? 400}
              onChangeStressJobLossLivingCost={(next) =>
                updateState('stressJobLossLivingCost', clamp(Math.round(next), 0, 10000))
              }
              stressCommitments={
                state.stressCommitments ?? {
                  keepSavings: false,
                  monthlyCheck: false,
                  protectEmergency: false,
                  wait72h: false,
                }
              }
              onChangeStressCommitments={(next) =>
                updateState('stressCommitments', next)
              }
              userDisplayName={displayName}
              coolDownHours={state.ipsCoolDownHours ?? 72}
              onNavigateTab={(tab) => handleSelectTab(tab)}
            />
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 04 (MODUL) · LEBENSPLAN (gesperrt im Vorschau-Modus) ======================== */}
        <section
          aria-hidden={!isTabVisible('lebensplan')}
          className={`wb-print-block space-y-6 ${isTabVisible('lebensplan') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="lebensplan" onDismiss={handleDismissGuide} />
          )}

          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              05 · Lebensplan
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Dein Leben auf der Zeitachse
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Plane Lebensereignisse wie Gehaltssprung, Sabbatical oder Immobilienkauf nüchtern gegen deinen Vermögensplan.
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Große Lebenspläne realistisch durchrechnen"
            description="Gehaltssprung, Auszeit oder größerer Wunsch verändern deinen Vermögensweg spürbar. Hier trägst du geplante Ereignisse und separate Spartöpfe ein und siehst sofort die Wirkung auf dein Zielalter."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            <LebensplanTab
              age={state.age}
              targetAge={state.targetAge}
              startCapital={state.startCapital}
              grossAssets={wealthAgg.grossAssets}
              emergencyTargetEuro={emergencyTargetEuro}
              currentNotgroschenEuro={wealthAgg.currentNotgroschenEuro}
              monthlyNet={state.monthlyNet}
              monthlyFixed={state.monthlyFixed}
              monthlySavings={state.monthlySavings}
              targetCapital={state.targetCapital}
              weightedPlanReturn={weightedPlanReturn}
              investedReturn={wealthAgg.investedReturn}
              adjustInflation={state.adjustInflation}
              onOpenImmobilieTab={() => handleSelectTab('immobilie')}
              lifeShowRealValue={state.lifeShowRealValue ?? false}
              onChangeLifeShowRealValue={(next) => updateState('lifeShowRealValue', next)}
              lifeSavingsDynamicPct={
                state.lifeSavingsDynamicPct ?? state.projSavingsDynamicPct ?? 0
              }
              onChangeLifeSavingsDynamicPct={(next) => {
                const clamped = clamp(next, 0, 5);
                setState((prev) => ({
                  ...prev,
                  lifeSavingsDynamicPct: clamped,
                  projSavingsDynamicPct: clamped,
                  savingsEscalationPct: clamped,
                  updatedAt: getLocalTodayIso(),
                }));
              }}
              lifeChartZoom={state.lifeChartZoom ?? 'full'}
              onChangeLifeChartZoom={(next) => updateState('lifeChartZoom', next)}
              lifeEvents={state.lifeEvents ?? DEFAULT_LIFE_EVENTS}
              onChangeLifeEvents={(next) => updateState('lifeEvents', next)}
              lifeGoals={state.lifeGoals ?? DEFAULT_LIFE_GOALS}
              onChangeLifeGoals={(next) => updateState('lifeGoals', next)}
              goalFundingMode={state.goalFundingMode ?? 'budget'}
              onChangeGoalFundingMode={(next) => updateState('goalFundingMode', next)}
              goalSortBy={state.goalSortBy ?? 'priority'}
              onChangeGoalSortBy={(next) => updateState('goalSortBy', next)}
              goalLinkedEventIds={state.goalLinkedEventIds ?? {}}
              onChangeGoalLinkedEventIds={(next) => updateState('goalLinkedEventIds', next)}
              sabbaticalMonthlyNeed={state.sabbaticalMonthlyNeed}
              sabbaticalMonths={state.sabbaticalMonths ?? 6}
              sabbaticalExtraInsurance={state.sabbaticalExtraInsurance ?? 250}
              sabbaticalBufferPct={state.sabbaticalBufferPct ?? 10}
              sabLivingMonthly={state.sabLivingMonthly ?? 500}
              sabOneTimeTravel={state.sabOneTimeTravel ?? 2500}
              sabInsuranceMode={state.sabInsuranceMode ?? 'voluntary'}
              sabInsuranceMonthly={state.sabInsuranceMonthly ?? 260}
              sabInsuranceAllMonths={state.sabInsuranceAllMonths ?? false}
              sabExistingSavings={state.sabExistingSavings ?? 0}
              sabMonthlyIncomeOffset={state.sabMonthlyIncomeOffset ?? 0}
              sabReturnRate={state.sabReturnRate ?? 1.5}
              sabStartInYears={state.sabStartInYears ?? 4}
              partTimeMonthlyNet={state.partTimeMonthlyNet}
              partTimeReductionPct={state.partTimeReductionPct ?? 80}
              partTimeExtraSaveLoss={state.partTimeExtraSaveLoss ?? 15}
              ptTargetPct={state.ptTargetPct ?? 80}
              ptNetLossPct={state.ptNetLossPct ?? 15}
              ptStartAge={state.ptStartAge}
              ptDurationYears={state.ptDurationYears ?? 0}
              ptFundingSplitMode={state.ptFundingSplitMode ?? 'savings'}
              ptCustomHoursWeek={state.ptCustomHoursWeek ?? 40}
              onChangeAuszeit={(patch) =>
                setState((prev) => ({
                  ...prev,
                  ...patch,
                  updatedAt: getLocalTodayIso(),
                }))
              }
              rentVsBuy={state.rentVsBuy ?? DEFAULT_RENT_VS_BUY}
              onChangeRentVsBuy={(next) => updateState('rentVsBuy', next)}
            />
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 05 · IMMOBILIE (MIETEN VS. KAUFEN) ======================== */}
        <section
          aria-hidden={!isTabVisible('immobilie')}
          className={`wb-print-block space-y-6 ${isTabVisible('immobilie') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="immobilie" onDismiss={handleDismissGuide} />
          )}

          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              06 · Immobilie
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              {immoMode === 'eigenheim'
                ? 'Mieten vs. Kaufen – die ehrliche Rechnung'
                : 'Kapitalanlage – rechnet sich die Vermietung?'}
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              {immoMode === 'eigenheim'
                ? 'Vergleiche Kauf und Mieten + Investieren mit Bundesland-Nebenkosten, Depot-Steuermix, Einliegerwohnung und 9-Szenarien-Matrix.'
                : '6-Schritte-Kalkulation (§ 21 EStG) mit AfA-Abschreibung, echtem Cashflow-Wasserfall, DSCR-Check und Vergleich gegen dein Depot.'}
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked || isModuleOpenInPreview('immobilie')}
            title="Eigenheim oder Kapitalanlage nüchtern vergleichen"
            description="Kaufnebenkosten, Zinsbindung und alternative Depot-Rendite verschieben das Ergebnis schnell um zehntausende Euro. Hier prüfst du Mieten gegen Kaufen und Vermietung anhand ehrlicher Annahmen."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            <ImmobilieTab
              mode={immoMode}
              onChangeMode={setImmoMode}
              rentVsBuy={state.rentVsBuy ?? DEFAULT_RENT_VS_BUY}
              onChangeRentVsBuy={(next) => updateState('rentVsBuy', next)}
              buyToLet={state.buyToLet ?? DEFAULT_BUY_TO_LET}
              onChangeBuyToLet={(next) => updateState('buyToLet', next)}
              grossAssets={wealthAgg.grossAssets}
              investedAssets={wealthAgg.securitiesCapitalEuro}
              emergencyTargetEuro={emergencyTargetEuro}
              currentNotgroschenEuro={wealthAgg.currentNotgroschenEuro}
              monthlyNet={state.monthlyNet}
              monthlySavings={state.monthlySavings}
              investedReturn={wealthAgg.investedReturn}
              totalReturn={weightedPlanReturn}
              fundamentTaxMix={fundamentTaxMix}
              onOpenSteuernTab={() => handleSelectTab('steuern')}
              onOpenLebensplanTab={() => handleSelectTab('lebensplan')}
              onOpenAudit={onOpenAudit}
              ownerName={state.name}
              ownedProperties={ownedPropertiesList}
              onChangeOwnedProperties={handleChangeOwnedProperties}
              immoSyncEnabled={immoSyncEnabled}
              onToggleImmoSync={handleToggleImmoSync}
              immoSyncConflicts={immoSyncResult.conflicts}
              immoSyncPausedByConflict={immoSyncResult.pausedByConflict}
              onResolveImmoReplaceConflicts={handleResolveImmoConflictReplace}
              onResolveImmoPauseSync={handleResolveImmoConflictPause}
              onOpenFundamentTab={() => handleSelectTab('fundament')}
              onAddImmoEvent={(payload) => {
                const horizon = clamp(Math.max(1, state.targetAge - state.age), 1, 60);
                const newEvent: LifeEvent = {
                  id: `ev-immo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  title: payload.title,
                  type: 'lumpSum',
                  startAge: clamp(state.age + 4, state.age, state.age + horizon),
                  startMonth: 0,
                  durationMonths: 1,
                  amount: -Math.abs(Math.round(payload.equityEuro)),
                  enabled: true,
                  category: 'Immobilie',
                  note:
                    payload.monthlyDiffEuro !== 0
                      ? `Monatsdifferenz Jahr 1: ${payload.monthlyDiffEuro >= 0 ? '+' : ''}${formatEuro(payload.monthlyDiffEuro)} / Mt. (im Immobilien-Duell anpassbar)`
                      : 'Übernommen aus Mieten vs. Kaufen',
                };
                setState((prev) => ({
                  ...prev,
                  lifeEvents: [...(prev.lifeEvents ?? DEFAULT_LIFE_EVENTS), newEvent],
                  updatedAt: getLocalTodayIso(),
                }));
              }}
            />
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 06 · PROJEKTION ======================== */}
        <section
          aria-hidden={!isTabVisible('projektion')}
          className={`wb-print-block space-y-6 ${isTabVisible('projektion') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="projektion" onDismiss={handleDismissGuide} />
          )}

          <ProjektionTab
            age={state.age}
            targetAge={state.targetAge}
            monthlySavings={state.monthlySavings}
            targetCapital={state.targetCapital}
            emergencyTargetEuro={emergencyTargetEuro}
            wealthItems={wealthItemsList}
            planAlloc={state.planAlloc}
            grossAssets={wealthAgg.financialAssetsEuro}
            exactFundamentReturn={weightedPlanReturn}
            totalDebtsEuro={wealthAgg.totalDebts}
            nonMortgageDebtsEuro={nonMortgageDebtsEuro}
            immobilieEuro={wealthAgg.currentImmobilieEuro}
            netWorthEuro={wealthAgg.netWorth}
            horizonYears={activeProjYears}
            onChangeHorizonYears={(next) =>
              setState((prev) => ({
                ...prev,
                projectionYears: clamp(next, 1, 60),
                projectionUseCustom: true,
                updatedAt: getLocalTodayIso(),
              }))
            }
            returnOverride={
              typeof state.projReturnOverride === 'number' &&
              Number.isFinite(state.projReturnOverride)
                ? state.projReturnOverride
                : null
            }
            onChangeReturnOverride={(next) =>
              setState((prev) => ({
                ...prev,
                projReturnOverride: next === null ? null : clamp(next, 0, 999),
                baseReturn: next === null ? syncedReturn : clamp(next, 0, 999),
                updatedAt: getLocalTodayIso(),
              }))
            }
            savingsDynamicPct={activeSavingsEscalation}
            onChangeSavingsDynamicPct={(next) => {
              const clamped = clamp(next, 0, 5);
              setState((prev) => ({
                ...prev,
                projSavingsDynamicPct: clamped,
                savingsEscalationPct: clamped,
                lifeSavingsDynamicPct: clamped,
                updatedAt: getLocalTodayIso(),
              }));
            }}
            growthModel={state.projGrowthModel === 'drifting' ? 'drifting' : 'rebalanced'}
            onChangeGrowthModel={(next) => updateState('projGrowthModel', next)}
            capEmergencyFund={Boolean(state.projCapEmergencyFund)}
            onChangeCapEmergencyFund={(next) => updateState('projCapEmergencyFund', next)}
            showReal={Boolean(state.projShowReal ?? state.adjustInflation)}
            onChangeShowReal={(next) =>
              setState((prev) => ({
                ...prev,
                projShowReal: next,
                adjustInflation: next,
                updatedAt: getLocalTodayIso(),
              }))
            }
            inflationPct={
              typeof state.projInflationPct === 'number' &&
              Number.isFinite(state.projInflationPct)
                ? clamp(state.projInflationPct, 0, 6)
                : 2.0
            }
            onChangeInflationPct={(next) => {
              const clamped = clamp(next, 0, 6);
              setState((prev) => ({
                ...prev,
                projInflationPct: clamped,
                retireInflationPct: clamped,
                retirementConfig: {
                  ...(prev.retirementConfig ?? DEFAULT_RETIREMENT_CONFIG),
                  inflationPct: clamped,
                },
                updatedAt: getLocalTodayIso(),
              }));
            }}
            selectedYear={
              typeof state.projSelectedYear === 'number' &&
              Number.isFinite(state.projSelectedYear)
                ? state.projSelectedYear
                : null
            }
            onChangeSelectedYear={(next) => updateState('projSelectedYear', next)}
            onApplyMonthlySavings={(nextMonthly) => updateState('monthlySavings', Math.max(0, Math.round(nextMonthly)))}
            onNavigateTab={(tab) => handleSelectTab(tab)}
            ownerName={state.name}
            renderLockedSection={(children) => (
              <LockedSectionOverlay
                isUnlocked={isUnlocked}
                title="Schwankungsbreite & Langfrist-Fahrplan"
                description="Märkte laufen selten schnurgerade wie in einer einfachen Zinskurve. Hier prüfst du hunderte realistische Verlaufspfade, wann dein Depot auch ohne weitere Sparraten bis zum Ziel reicht, und deine wichtigsten Meilensteine Jahr für Jahr."
                onOpenAudit={onOpenAudit}
                onOpenCodeModal={handleOpenCodeModal}
                className="space-y-5"
              >
                {children}
              </LockedSectionOverlay>
            )}
          />
        </section>

        {/* ======================== TAB 09 · STELLSCHRAUBEN ======================== */}
        <section
          aria-hidden={!isTabVisible('stellschrauben')}
          className={`wb-print-block space-y-6 ${isTabVisible('stellschrauben') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              09 · Stellschrauben – Hebel-Ranking &amp; eigene Aufteilung
            </h2>
          </div>

          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="stellschrauben" onDismiss={handleDismissGuide} />
          )}

          {/* Sichtbarer Kopfbereich (Eyebrow + Haupttitel) */}
          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              09 · STELLSCHRAUBEN
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Wo ein kleiner Dreh am meisten bewegt
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Vergleiche alle großen Vermögens-Hebel auf einer Skala und finde die Depot-Aufteilung, die zu deinem Risiko-Budget passt.
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked || isModuleOpenInPreview('stellschrauben')}
            title="Die stärksten Hebel für deinen Plan"
            description="Nicht jede Änderung bewegt gleich viel — mal zählt die Sparrate, mal die Zeit oder deine Aufteilung. Hier vergleichst du alle Stellschrauben direkt gegeneinander und testest deine eigene Gewichtung."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
          <MobileZoneProvider tabKey="stellschrauben" zones={STELLSCHRAUBEN_MOBILE_ZONES}>
          <MobileZoneJumpBar
            ariaLabel="Abschnitte im Bereich Stellschrauben"
            zones={STELLSCHRAUBEN_MOBILE_ZONES}
          />

          <MobileZonePanel zoneId="stellschrauben-zone-01" className="space-y-6 pb-6 lg:pb-0 print:pb-0">
          {/* Zone 01 · Hebel-Ranking & Kombi-Labor (inkl. Stellschrauben-Check) */}
          <LeversLabCard
            age={state.age}
            monthlyNet={state.monthlyNet}
            monthlySavings={state.monthlySavings}
            targetCapital={state.targetCapital}
            emergencyActualEuro={currentNotgroschenEuro}
            emergencyTargetEuro={emergencyTargetEuro}
            wealthItems={wealthItemsList}
            planAlloc={state.planAlloc}
            grossAssets={financialProjStartEuro}
            exactFundamentReturn={weightedPlanReturn}
            horizonYears={activeProjYears}
            baseReturnOverride={
              typeof state.projReturnOverride === 'number' &&
              Number.isFinite(state.projReturnOverride)
                ? state.projReturnOverride
                : null
            }
            baseSavingsDynamicPct={activeSavingsEscalation}
            growthModel={state.projGrowthModel === 'drifting' ? 'drifting' : 'rebalanced'}
            capEmergencyFund={Boolean(state.projCapEmergencyFund)}
            showReal={Boolean(state.projShowReal ?? state.adjustInflation)}
            inflationPct={
              typeof state.projInflationPct === 'number' &&
              Number.isFinite(state.projInflationPct)
                ? clamp(state.projInflationPct, 0, 6)
                : 2.0
            }
            leverExtraSave={state.leverExtraSave ?? 0}
            onChangeLeverExtraSave={(next) =>
              updateState('leverExtraSave', clamp(Math.round(next), 0, 1000))
            }
            leverExtraYears={state.leverExtraYears ?? 0}
            onChangeLeverExtraYears={(next) =>
              updateState('leverExtraYears', clamp(Math.round(next), -5, 15))
            }
            leverReturnDeltaPct={state.leverReturnDeltaPct ?? 0}
            onChangeLeverReturnDeltaPct={(next) =>
              updateState('leverReturnDeltaPct', clamp(Math.round(next * 100) / 100, -99, 999))
            }
            leverDynamicPct={state.leverDynamicPct ?? 0}
            onChangeLeverDynamicPct={(next) =>
              updateState('leverDynamicPct', clamp(Math.round(next * 10) / 10, 0, 4))
            }
            leverOneTimeBoost={state.leverOneTimeBoost ?? 0}
            onChangeLeverOneTimeBoost={(next) =>
              updateState('leverOneTimeBoost', clamp(Math.round(next), 0, 50000))
            }
            leverRankHorizon={
              state.leverRankHorizon === 10 || state.leverRankHorizon === 35
                ? state.leverRankHorizon
                : 'plan'
            }
            onChangeLeverRankHorizon={(next) => updateState('leverRankHorizon', next)}
            leverCompareSave={
              state.leverCompareSave === 50 ||
              state.leverCompareSave === 200 ||
              state.leverCompareSave === 300
                ? state.leverCompareSave
                : 100
            }
            onChangeLeverCompareSave={(next) => updateState('leverCompareSave', next)}
            leverCompareReturn={
              state.leverCompareReturn === 0.5 || state.leverCompareReturn === 2
                ? state.leverCompareReturn
                : 1
            }
            onChangeLeverCompareReturn={(next) => updateState('leverCompareReturn', next)}
            leverSnapshot={state.leverSnapshot ?? null}
            onApplyPreset={(preset) =>
              setState((prev) => ({
                ...prev,
                leverExtraSave: preset.extraSave,
                leverExtraYears: preset.extraYears,
                leverReturnDeltaPct: preset.returnDeltaPct,
                leverDynamicPct: preset.dynamicPct,
                leverOneTimeBoost: preset.oneTimeBoost,
                updatedAt: getLocalTodayIso(),
              }))
            }
            onApplyToFundament={() =>
              setState((prev) => {
                const extraSave = prev.leverExtraSave ?? 0;
                const extraYears = prev.leverExtraYears ?? 0;
                if (extraSave === 0 && extraYears === 0) return prev;
                const baseYears = prev.projectionUseCustom
                  ? clamp(prev.projectionYears, 5, 45)
                  : clamp(prev.targetAge - prev.age, 5, 45);
                const nextYears = clamp(baseYears + Math.round(extraYears), 5, 45);
                return {
                  ...prev,
                  leverSnapshot: {
                    monthlySavings: prev.monthlySavings,
                    targetAge: prev.targetAge,
                    projectionYears: prev.projectionYears,
                    projectionUseCustom: prev.projectionUseCustom,
                  },
                  monthlySavings: Math.max(0, Math.round(prev.monthlySavings + extraSave)),
                  targetAge:
                    extraYears !== 0
                      ? clamp(prev.age + nextYears, prev.age + 1, 100)
                      : prev.targetAge,
                  projectionYears: extraYears !== 0 ? nextYears : prev.projectionYears,
                  projectionUseCustom: extraYears !== 0 ? true : prev.projectionUseCustom,
                  leverExtraSave: 0,
                  leverExtraYears: 0,
                  updatedAt: getLocalTodayIso(),
                };
              })
            }
            onUndoApply={() =>
              setState((prev) => {
                if (!prev.leverSnapshot) return prev;
                const snap = prev.leverSnapshot;
                return {
                  ...prev,
                  monthlySavings: snap.monthlySavings,
                  targetAge: snap.targetAge,
                  projectionYears: snap.projectionYears,
                  projectionUseCustom: snap.projectionUseCustom,
                  leverSnapshot: null,
                  updatedAt: getLocalTodayIso(),
                };
              })
            }
            onResetLevers={() =>
              setState((prev) => ({
                ...prev,
                leverExtraSave: 0,
                leverExtraYears: 0,
                leverReturnDeltaPct: 0,
                leverDynamicPct: 0,
                leverOneTimeBoost: 0,
                updatedAt: getLocalTodayIso(),
              }))
            }
            onNavigateTab={(tab) => handleSelectTab(tab)}
            onScrollToZone02={() => {
              activateMobileZone('stellschrauben-zone-02', { tabKey: 'stellschrauben' });
              window.requestAnimationFrame(() => {
                window.setTimeout(() => {
                  const el = document.getElementById('stellschrauben-zone-02');
                  if (el) {
                    const offset = window.innerWidth < 1024 ? 132 : 96;
                    const y = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - offset));
                    window.scrollTo({ top: y, behavior: 'smooth' });
                  }
                }, 40);
              });
            }}
          />
          </MobileZonePanel>

          <MobileZonePanel zoneId="stellschrauben-zone-02">
          {/* ===== TRENN-LABEL ZONE 02 ===== */}
          <ZoneHeader id="stellschrauben-zone-02" num="02" title="Depot-Aufteilung & Risiko-Optimierer" className="scroll-mt-24 pt-2" />
          </MobileZonePanel>

          <StellschraubenTab
            age={state.age}
            monthlyNet={state.monthlyNet}
            startCapital={financialProjStartEuro}
            monthlySavings={state.monthlySavings}
            targetCapital={state.targetCapital}
            emergencyTargetEuro={emergencyTargetEuro}
            horizonYears={activeProjYears}
            adjustInflation={Boolean(state.projShowReal ?? state.adjustInflation)}
            onChangeAdjustInflation={(next) =>
              setState((prev) => ({
                ...prev,
                projShowReal: next,
                adjustInflation: next,
                updatedAt: getLocalTodayIso(),
              }))
            }
            inflationRate={
              typeof state.projInflationPct === 'number' &&
              Number.isFinite(state.projInflationPct)
                ? clamp(state.projInflationPct, 0, 6) / 100
                : INFLATION_RATE
            }
            savingsEscalationPct={activeSavingsEscalation}
            exactFundamentReturn={weightedPlanReturn}
            baseReturnOverride={
              typeof state.projReturnOverride === 'number' &&
              Number.isFinite(state.projReturnOverride)
                ? state.projReturnOverride
                : null
            }
            wealthItems={wealthItemsList}
            blocks={BLOCKS.map((b) => ({
              id: b.id,
              name: b.name,
              shortName: b.shortName,
              color: b.color,
              expectedReturn: b.expectedReturn,
              crashBeta: b.crashFactor,
              crashMaxCapPct:
                b.id === 'notgroschen'
                  ? 0
                  : b.id === 'reserve'
                    ? 50
                    : b.id === 'krypto'
                      ? 90
                      : 95,
              isGrowth: b.isGrowth,
              isLiquid: b.isLiquid,
            }))}
            presets={ALLOC_PRESETS}
            planAlloc={state.planAlloc}
            customAlloc={state.customAllocTouched ? state.customAlloc : state.planAlloc}
            lockedBlocks={state.lockedBlocks}
            allocSnapshotA={state.allocSnapshotA ?? null}
            allocMaxPainPct={state.allocMaxPainPct ?? 25}
            allocImplementMode={state.allocImplementMode === 'lump' ? 'lump' : 'dca'}
            canUndoApplyPlan={Boolean(state.allocApplyUndoSnapshot)}
            applyPlanMessage={applyPlanMessage}
            onChangeCustomAlloc={(next) => {
              setApplyPlanMessage(null);
              setState((prev) => {
                const matchesPlan = BLOCKS.every(
                  (b) => Math.round(next[b.id] ?? 0) === Math.round(prev.planAlloc[b.id] ?? 0)
                );
                return {
                  ...prev,
                  customAlloc: next,
                  customAllocTouched: !matchesPlan,
                  updatedAt: getLocalTodayIso(),
                };
              });
            }}
            onChangeLockedBlocks={(next) => updateState('lockedBlocks', next)}
            onSaveSnapshotA={(alloc) => updateState('allocSnapshotA', { ...alloc })}
            onClearSnapshotA={() => updateState('allocSnapshotA', null)}
            onChangeMaxPainPct={(next) =>
              updateState('allocMaxPainPct', clamp(Math.round(next), 10, 45))
            }
            onChangeImplementMode={(next) => updateState('allocImplementMode', next)}
            onApplyPlanToFundament={() => {
              setState((prev) => {
                const currentItems = (prev.wealthItems ?? DEFAULT_WEALTH_ITEMS).map((it) => ({
                  ...it,
                }));
                const currentAgg = aggregateWealth(currentItems);
                const gross = Math.max(0, Math.round(currentAgg.grossAssets));
                const targetTotalPct = BLOCKS.reduce(
                  (s, b) => s + Math.max(0, prev.customAlloc[b.id] ?? 0),
                  0
                );
                if (gross <= 0 || targetTotalPct !== 100) return prev;

                const positiveTargets = BLOCKS.map((b) => ({
                  block: b,
                  pct: Math.max(0, prev.customAlloc[b.id] ?? 0),
                }));
                const targetByGroup = {} as Record<BlockId, number>;
                let assignedSum = 0;
                const nonZeroBlocks = positiveTargets.filter((t) => t.pct > 0);
                nonZeroBlocks.forEach((t, idx) => {
                  if (idx === nonZeroBlocks.length - 1) {
                    targetByGroup[t.block.id] = Math.max(0, gross - assignedSum);
                  } else {
                    const val = Math.round((gross * t.pct) / 100);
                    targetByGroup[t.block.id] = val;
                    assignedSum += val;
                  }
                });
                for (const t of positiveTargets) {
                  if (t.pct === 0) targetByGroup[t.block.id] = 0;
                }

                const nextItems: WealthItem[] = [];
                const seenGroup: Record<BlockId, boolean> = {
                  notgroschen: false,
                  reserve: false,
                  etfs: false,
                  einzelaktien: false,
                  krypto: false,
                };
                const groupSumNow: Record<BlockId, number> = {
                  notgroschen: 0,
                  reserve: 0,
                  etfs: 0,
                  einzelaktien: 0,
                  krypto: 0,
                };
                const groupItems: Record<BlockId, WealthItem[]> = {
                  notgroschen: [],
                  reserve: [],
                  etfs: [],
                  einzelaktien: [],
                  krypto: [],
                };

                for (const it of currentItems) {
                  if (it.group === 'schuld') {
                    nextItems.push(it);
                  } else {
                    const grp = (
                      it.group === 'edelmetalle' ? 'etfs' : it.group
                    ) as BlockId;
                    groupItems[grp].push(it);
                    groupSumNow[grp] += Math.max(0, it.amount || 0);
                  }
                }

                for (const b of BLOCKS) {
                  const gTarget = targetByGroup[b.id];
                  const items = groupItems[b.id];
                  const gNow = groupSumNow[b.id];
                  if (items.length === 0) {
                    if (gTarget > 0) {
                      nextItems.push({
                        id: `wi-${b.id}-auto`,
                        name: b.name,
                        group: b.id,
                        amount: gTarget,
                        expectedReturn: b.expectedReturn,
                        color: b.color,
                      });
                    }
                  } else if (gNow > 0) {
                    let gAssigned = 0;
                    items.forEach((it, idx) => {
                      if (idx === items.length - 1) {
                        nextItems.push({
                          ...it,
                          amount: Math.max(0, gTarget - gAssigned),
                        });
                      } else {
                        const scaled = Math.round((Math.max(0, it.amount || 0) / gNow) * gTarget);
                        nextItems.push({ ...it, amount: Math.max(0, scaled) });
                        gAssigned += Math.max(0, scaled);
                      }
                    });
                  } else {
                    items.forEach((it, idx) => {
                      nextItems.push({ ...it, amount: idx === 0 ? gTarget : 0 });
                    });
                  }
                  seenGroup[b.id] = true;
                }

                void seenGroup;
                const nextAgg = aggregateWealth(nextItems);
                return {
                  ...prev,
                  allocApplyUndoSnapshot: {
                    wealthItems: currentItems,
                    planAlloc: { ...prev.planAlloc },
                    startCapital: prev.startCapital,
                  },
                  wealthItems: nextItems,
                  startCapital: Math.max(0, nextAgg.grossAssets),
                  planAlloc: { ...prev.customAlloc },
                  customAlloc: { ...prev.customAlloc },
                  customAllocTouched: false,
                  updatedAt: getLocalTodayIso(),
                };
              });
              setApplyPlanMessage('Ziel-Aufteilung in Fundament übernommen.');
            }}
            onUndoApplyPlan={() => {
              setState((prev) => {
                if (!prev.allocApplyUndoSnapshot) return prev;
                const snap = prev.allocApplyUndoSnapshot;
                return {
                  ...prev,
                  wealthItems: snap.wealthItems,
                  planAlloc: snap.planAlloc,
                  startCapital: snap.startCapital,
                  allocApplyUndoSnapshot: null,
                  updatedAt: getLocalTodayIso(),
                };
              });
              setApplyPlanMessage('Vorherige Aufteilung in Fundament wiederhergestellt.');
            }}
            onNavigateTab={(tab) => handleSelectTab(tab)}
            renderLockedSection={(children) => <div>{children}</div>}
          />
          <MobileZoneFooterNav tabTitle="Stellschrauben" />
          </MobileZoneProvider>
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 09 (MODUL) · ENTNAHME & RENTE (gesperrt im Vorschau-Modus) ======================== */}
        <section
          aria-hidden={!isTabVisible('entnahme')}
          className={`wb-print-block space-y-6 ${isTabVisible('entnahme') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="entnahme" onDismiss={handleDismissGuide} />
          )}

          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              10 · ENTNAHME &amp; RENTE
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Wie dein Kapital dein Leben trägt
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Plane realistisch vom Früh-Ausstieg bis ins hohe Alter – mit Kaufkraft, Rentenlücke, Sicherheitspuffer und dem echten Risiko-Timing (vor Kapitalertragsteuer).
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Vom aufgebauten Kapital sicher leben"
            description="Wann reicht dein Vermögen für weniger Arbeitszeit oder den Ruhestand — und wie groß bleibt die Rentenlücke? Hier planst du deinen Sicherheitspuffer in drei Töpfen und prüfst, wie ein früher Rücksetzer auf deine Entnahme wirkt."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            <EntnahmeRenteTab
              age={state.age}
              monthlyNet={state.monthlyNet}
              monthlyFixed={state.monthlyFixed}
              startCapital={financialProjStartEuro}
              totalDebtsEuro={wealthAgg.totalDebts}
              nonMortgageDebtsEuro={nonMortgageDebtsEuro}
              immobilieEuro={wealthAgg.currentImmobilieEuro}
              netWorthEuro={wealthAgg.netWorth}
              monthlySavings={state.monthlySavings}
              targetCapital={state.targetCapital}
              weightedPlanReturn={weightedPlanReturn}
              retireSpendingToday={state.retireSpendingToday ?? 2500}
              retireBaristaIncome={state.retireBaristaIncome ?? 1000}
              retireSwrPct={state.retireSwrPct ?? 3.5}
              retireUseInflation={state.retireUseInflation ?? true}
              retireInflationPct={state.retireInflationPct ?? 2.0}
              retireIncludeHealthInsurance={state.retireIncludeHealthInsurance ?? false}
              retireHealthInsuranceMonthly={state.retireHealthInsuranceMonthly ?? 250}
              retireExitAge={state.retireExitAge ?? 67}
              retirePensionAge={state.retirePensionAge ?? 67}
              retirePensionNetToday={state.retirePensionNetToday ?? 1400}
              retireOtherIncomeToday={state.retireOtherIncomeToday ?? 0}
              retirePlanMode={state.retirePlanMode ?? 'preserve'}
              retireEndAge={state.retireEndAge ?? 95}
              retireCreditPensionInFire={state.retireCreditPensionInFire ?? false}
              bucketCashYears={state.bucketCashYears ?? 2}
              bucketReserveYears={state.bucketReserveYears ?? 4}
              bucketRefillRule={state.bucketRefillRule ?? 'upYear'}
              wdCapitalSource={state.wdCapitalSource ?? 'target'}
              wdReturnSource={state.wdReturnSource ?? 'fundament'}
              wdSwrPct={state.wdSwrPct ?? state.retireSwrPct ?? 3.5}
              wdDurationYears={state.wdDurationYears ?? 30}
              wdStrategy={state.wdStrategy ?? 'fixed'}
              wdUseBuckets={state.wdUseBuckets ?? false}
              wdUseInflation={state.wdUseInflation ?? true}
              wdSpendingSmile={state.wdSpendingSmile ?? false}
              wdCrashYear={state.wdCrashYear ?? 1}
              wdCrashDropPct={state.wdCrashDropPct ?? 30}
              wdChartView={state.wdChartView ?? 'timing'}
              wdShowReal={state.wdShowReal ?? false}
              onPatchRetireState={(patch: Partial<RetireStateFields>) =>
                setState((prev) => ({
                  ...prev,
                  ...patch,
                  ...(typeof patch.retireInflationPct === 'number'
                    ? { projInflationPct: clamp(patch.retireInflationPct, 0, 6) }
                    : {}),
                  updatedAt: getLocalTodayIso(),
                }))
              }
              config={state.retirementConfig ?? DEFAULT_RETIREMENT_CONFIG}
              onChangeConfig={(next) => updateState('retirementConfig', next)}
              onNavigateTab={(tab) => handleSelectTab(tab)}
              ownerName={state.name}
              trackerDividendBridge={
                portfolioAgg.positionCount > 0
                  ? {
                      annualDividendEuro: portfolioAgg.expectedAnnualDividendEuro,
                      monthlyDividendEuro:
                        portfolioAgg.expectedAnnualDividendEuro / 12,
                    }
                  : null
              }
            />
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 10 (MODUL) · STEUERN & FIFO (gesperrt im Vorschau-Modus) ======================== */}
        <section
          aria-hidden={!isTabVisible('steuern')}
          className={`wb-print-block space-y-6 ${isTabVisible('steuern') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner
              tabId="steuern"
              defaultCollapsedMobile={!isUnlocked}
              onDismiss={handleDismissGuide}
            />
          )}

          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              11 · STEUERN &amp; FIFO
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Wie du Steuern legal &amp; ruhig strukturierst
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Plane Verkaufs-Reihenfolge (FIFO), Vorabpauschale, Freibeträge und deutsche Sonderregeln – transparent vorab im Browser (Stand 12/2026).
            </p>
          </div>

            {(() => {
              const etfItems = wealthItemsList.filter((it) => it.group === 'etfs');
              const etfStartCap = etfItems.reduce(
                (s, it) => s + Math.max(0, it.amount || 0),
                0
              );
              const etfWeightedReturn =
                etfStartCap > 0
                  ? etfItems.reduce(
                      (s, it) =>
                        s +
                        Math.max(0, it.amount || 0) *
                          (Number.isFinite(it.expectedReturn) ? it.expectedReturn : 7.0),
                      0
                    ) / etfStartCap
                  : etfItems[0]?.expectedReturn ?? 7.0;
              const fundamentYears = state.projectionUseCustom
                ? clamp(state.projectionYears, 1, 60)
                : clamp(Math.max(1, state.targetAge - state.age), 1, 60);
              const cashInterestEst = fundamentCashInterestEstEuro;
              const stocksEuro = wealthItemsList
                .filter((it) => it.group === 'einzelaktien')
                .reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0);
              const cryptoEuro = wealthItemsList
                .filter((it) => it.group === 'krypto')
                .reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0);

              return (
                <SteuernFifoTab
                  isUnlocked={isUnlocked}
                  LockedOverlay={LockedSectionOverlay}
                  onOpenAudit={onOpenAudit}
                  onOpenCodeModal={handleOpenCodeModal}
                  config={state.taxConfig ?? DEFAULT_TAX_CONFIG}
                  onChangeConfig={(next) =>
                    setState((prev) => {
                      const prevRvb = prev.rentVsBuy ?? DEFAULT_RENT_VS_BUY;
                      const prevMix =
                        prevRvb.rvbTaxMix ?? DEFAULT_RENT_VS_BUY.rvbTaxMix!;
                      const isNextMarried = next.pauschbetrag === 2000;
                      return {
                        ...prev,
                        taxConfig: next,
                        taxFifoSplitYears: next.splitYears,
                        taxFifoKiStPct: next.kirchensteuerPct,
                        taxFifoAllowanceUsed: next.usedPauschbetrag,
                        vpAllowanceTotal: isNextMarried ? 2000 : 1000,
                        vpAllowanceUsed: next.usedPauschbetrag,
                        erbFamilyStatus: isNextMarried
                          ? prev.erbFamilyStatus === 'marriedGuetertrennung'
                            ? 'marriedGuetertrennung'
                            : 'marriedZugewinn'
                          : 'single',
                        rentVsBuy: {
                          ...prevRvb,
                          rvbTaxMix: {
                            ...prevMix,
                            churchTaxPct: next.kirchensteuerPct,
                          },
                        },
                        updatedAt: getLocalTodayIso(),
                      };
                    })
                  }
                  fifoState={{
                    taxFifoMode: state.taxFifoMode ?? 'gross',
                    taxFifoSplitYears:
                      state.taxFifoSplitYears ??
                      state.taxConfig?.splitYears ??
                      10,
                    taxFifoRemainingYears: state.taxFifoRemainingYears ?? 15,
                    taxFifoApplyAllowance: state.taxFifoApplyAllowance ?? false,
                    taxFifoAllowanceUsed:
                      state.taxFifoAllowanceUsed ??
                      state.vpAllowanceUsed ??
                      state.taxConfig?.usedPauschbetrag ??
                      0,
                    taxFifoUseFundament: state.taxFifoUseFundament ?? false,
                    taxFifoIncludeStartCapital:
                      state.taxFifoIncludeStartCapital ?? false,
                    taxFifoKiStPct:
                      state.taxFifoKiStPct ??
                      state.taxConfig?.kirchensteuerPct ??
                      0,
                    taxFifoStrategy: state.taxFifoStrategy ?? 'multiEtf',
                    fifoViewMode: state.fifoViewMode ?? 'sparplan',
                    fifoLotAssetType: state.fifoLotAssetType ?? 'stock',
                    fifoLots:
                      state.fifoLots ?? DEFAULT_STOCK_LOTS.map((it) => ({ ...it })),
                    fifoCurrentPrice: state.fifoCurrentPrice ?? 260,
                    fifoSellQty: state.fifoSellQty ?? 22,
                    fifoTransferOldestQty: state.fifoTransferOldestQty ?? 0,
                    fifoCryptoTaxRatePct: state.fifoCryptoTaxRatePct ?? 35,
                    fifoMixMode: state.fifoMixMode ?? 'single',
                    fifoMixEtfPct: state.fifoMixEtfPct ?? 60,
                    fifoMixStockPct: state.fifoMixStockPct ?? 30,
                    fifoMixCryptoPct: state.fifoMixCryptoPct ?? 10,
                    fifoMixCryptoTaxFree: state.fifoMixCryptoTaxFree ?? true,
                    fifoMixOrder: state.fifoMixOrder ?? 'proportional',
                    fifoMixIncludeCryptoInSale:
                      state.fifoMixIncludeCryptoInSale ?? true,
                  }}
                  onPatchFifoState={(patch: Partial<TaxFifoExtraState>) =>
                    setState((prev) => {
                      const nextKiSt = patch.taxFifoKiStPct;
                      const prevRvb = prev.rentVsBuy ?? DEFAULT_RENT_VS_BUY;
                      const prevMix =
                        prevRvb.rvbTaxMix ?? DEFAULT_RENT_VS_BUY.rvbTaxMix!;
                      return {
                        ...prev,
                        ...patch,
                        ...(nextKiSt !== undefined
                          ? {
                              taxConfig: {
                                ...(prev.taxConfig ?? DEFAULT_TAX_CONFIG),
                                kirchensteuerPct: nextKiSt,
                              },
                              rentVsBuy: {
                                ...prevRvb,
                                rvbTaxMix: {
                                  ...prevMix,
                                  churchTaxPct: nextKiSt,
                                },
                              },
                            }
                          : {}),
                        updatedAt: getLocalTodayIso(),
                      };
                    })
                  }
                  vpState={{
                    vpInputMode: state.vpInputMode ?? 'fundament',
                    vpUseFundamentEtf: state.vpUseFundamentEtf ?? true,
                    vpEtfValue: state.vpEtfValue ?? Math.round(etfStartCap || 15000),
                    vpTaxYearPreset: state.vpTaxYearPreset ?? '2026',
                    vpBasiszinsPct: state.vpBasiszinsPct ?? 3.2,
                    vpAnnualGainPct: state.vpAnnualGainPct ?? 7.0,
                    vpDistributionsEuro: state.vpDistributionsEuro ?? 0,
                    vpFundType: state.vpFundType ?? 'equity',
                    vpMonthlySavings: state.vpMonthlySavings ?? 0,
                    vpAllowanceTotal:
                      state.vpAllowanceTotal ??
                      (state.taxConfig?.pauschbetrag === 2000 ? 2000 : 1000),
                    vpAllowanceUsed:
                      state.vpAllowanceUsed ??
                      state.taxConfig?.usedPauschbetrag ??
                      0,
                    vpEtfOverrides: state.vpEtfOverrides,
                    vpAccountFsaByYear: state.vpAccountFsaByYear,
                  }}
                  onPatchVpState={(patch: Partial<VorabpauschaleState>) =>
                    setState((prev) => {
                      const nextFsa = patch.vpAllowanceTotal;
                      return {
                        ...prev,
                        ...patch,
                        ...(nextFsa === 1000 || nextFsa === 2000
                          ? {
                              taxConfig: {
                                ...(prev.taxConfig ?? DEFAULT_TAX_CONFIG),
                                pauschbetrag: nextFsa,
                              },
                              erbFamilyStatus:
                                nextFsa === 2000
                                  ? prev.erbFamilyStatus === 'marriedGuetertrennung'
                                    ? 'marriedGuetertrennung'
                                    : 'marriedZugewinn'
                                  : 'single',
                            }
                          : {}),
                        updatedAt: getLocalTodayIso(),
                      };
                    })
                  }
                  rulesState={{
                    fsaItems:
                      state.fsaItems ?? DEFAULT_FSA_ITEMS.map((it) => ({ ...it })),
                    guenstIncome: state.guenstIncome ?? 18000,
                    cryptoPurchaseDate:
                      state.cryptoPurchaseDate ?? getDefaultCryptoPurchaseDate(),
                    cryptoGainEuro: state.cryptoGainEuro ?? 850,
                    kapChecklist: state.kapChecklist ?? {},
                  }}
                  onPatchRulesState={(patch: Partial<TaxRulesExtraState>) =>
                    setState((prev) => ({
                      ...prev,
                      ...patch,
                      updatedAt: getLocalTodayIso(),
                    }))
                  }
                  section23InputMode={state.section23InputMode ?? 'manual'}
                  onChangeSection23InputMode={(next) =>
                    updateState('section23InputMode', next)
                  }
                  section23TaxYear={
                    state.section23TaxYear ??
                    (Number(getLocalTodayIso().slice(0, 4)) ||
                      new Date().getFullYear())
                  }
                  onChangeSection23TaxYear={(next) =>
                    updateState('section23TaxYear', next)
                  }
                  fundamentMonthlySavings={state.monthlySavings}
                  fundamentEtfAllocPct={clamp(Math.round(state.planAlloc?.etfs ?? 50), 0, 100)}
                  fundamentHorizonYears={fundamentYears}
                  fundamentEtfReturnPct={Math.round(etfWeightedReturn * 10) / 10}
                  fundamentEtfStartCapital={Math.round(etfStartCap)}
                  fundamentCashInterestEuro={Math.round(cashInterestEst)}
                  fundamentStocksEuro={Math.round(stocksEuro)}
                  fundamentCryptoEuro={Math.round(cryptoEuro)}
                  fundamentFreeTaxChecked={Boolean(state.fundamentFreeTaxChecked)}
                  onNavigateTab={(tab) => handleSelectTab(tab)}
                  onJumpToRegeln={() => handleSelectTab('regeln')}
                  trackerTaxBridge={
                    portfolioAgg.accEtfValueEuro > 0 ||
                    portfolioAgg.distEtfValueEuro > 0 ||
                    portfolioAgg.expectedDistEtfAnnualEuro > 0
                      ? {
                          accEtfValueEuro: portfolioAgg.accEtfValueEuro,
                          distEtfValueEuro: portfolioAgg.distEtfValueEuro,
                          expectedDistAnnualEuro:
                            portfolioAgg.expectedDistEtfAnnualEuro,
                        }
                      : null
                  }
                  portfolioState={activePortfolioState}
                  trackerFifoPositions={activePortfolioState.positions
                    .filter((p) => !p.isClosed && p.inputMode === 'units')
                    .map((p) => {
                      const asset = getCatalogAssetById(p.catalogId);
                      const sum = computePositionLedgerSummary(
                        p,
                        activePortfolioState.transactions ?? [],
                        activePortfolioState.fxUsdToEur,
                        asset
                      );
                      if (
                        !sum.hasKnownCostBasis ||
                        sum.openLots.length === 0 ||
                        sum.openUnits <= 0
                      ) {
                        return null;
                      }
                      const assetType: FifoLotAssetType =
                        p.wealthGroup === 'krypto' || asset?.kind === 'crypto'
                          ? 'crypto'
                          : p.wealthGroup === 'etfs' ||
                              asset?.kind === 'etf_ucits' ||
                              asset?.kind === 'etf_us'
                            ? 'etf'
                            : 'stock';
                      const label =
                        asset?.ticker ??
                        p.customTicker ??
                        asset?.shortName ??
                        p.customName ??
                        'Position';
                      return {
                        positionId: p.id,
                        label,
                        assetType,
                        currentPriceEur:
                          sum.openUnits > 0
                            ? sum.marketValueEur / sum.openUnits
                            : 0,
                        lots: sum.openLots.map((l, idx) => ({
                          id: `dep-${p.id}-${idx}`,
                          purchaseDate: l.purchaseDate,
                          label: `Tranche ${idx + 1} (${l.purchaseDate.slice(0, 4)})`,
                          quantity: Math.round(l.remainingQty * 10000) / 10000,
                          buyPrice: Math.round(l.unitCostEur * 100) / 100,
                        })),
                      };
                    })
                    .filter((x): x is NonNullable<typeof x> => x !== null)}
                />
              );
            })()}
        </section>

        {/* ======================== TAB 11 (MODUL) · VERMÄCHTNIS & WERTE (gesperrt im Vorschau-Modus) ======================== */}
        <section
          aria-hidden={!isTabVisible('vermaechtnis')}
          className={`wb-print-block space-y-6 ${isTabVisible('vermaechtnis') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          {!isGuideDismissed && (
            <FundamentGuideBanner tabId="vermaechtnis" onDismiss={handleDismissGuide} />
          )}

          <div className="space-y-1">
            <p className="wb-print-accent text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
              12 · VERMÄCHTNIS &amp; WERTE
            </p>
            <h2 className="wb-print-ink font-serif-elegant text-2xl sm:text-3xl font-bold text-[#efe7dd]">
              Werte für Generationen – über dich hinaus
            </h2>
            <p className="wb-print-muted text-xs sm:text-sm text-[#efe7dd]/70">
              Der 3-Generationen-Hebel, dein druckbarer Notfall-Ordner für den Ernstfall und eine ehrliche Erbschafts- &amp; Schenkungs-Orientierung (Stand 12/2026).
            </p>
          </div>

          <LockedSectionOverlay
            isUnlocked={isUnlocked}
            title="Vorsorge & Weitergabe über Generationen"
            description="Im Ernstfall sollen Angehörige nicht erst nach Konten, Zugängen und Verträgen suchen müssen. Hier entstehen dein geordneter Notfall-Ordner, eine klare Orientierung zu Freibeträgen und der langfristige Blick über mehrere Generationen."
            onOpenAudit={onOpenAudit}
            onOpenCodeModal={handleOpenCodeModal}
            className="space-y-6"
          >
            {(() => {
              const securitiesEuro = wealthItemsList
                .filter(
                  (it) =>
                    it.group === 'etfs' ||
                    it.group === 'einzelaktien' ||
                    it.group === 'edelmetalle'
                )
                .reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0);
              const cryptoEuro = wealthItemsList
                .filter((it) => it.group === 'krypto')
                .reduce((sum, it) => sum + Math.max(0, it.amount || 0), 0);

              return (
                <VermaechtnisTab
                  legacyConfig={state.legacyConfig ?? DEFAULT_LEGACY_CONFIG}
                  onChangeLegacyConfig={(next) => updateState('legacyConfig', next)}
                  emergencyFolder={state.emergencyFolder ?? DEFAULT_EMERGENCY_FOLDER}
                  onChangeEmergencyFolder={(next) => updateState('emergencyFolder', next)}
                  extraState={{
                    legacySyncFundament: state.legacySyncFundament ?? true,
                    legacyDrawdownPct: state.legacyDrawdownPct ?? 0,
                    legacyModelErbSt: state.legacyModelErbSt ?? false,
                    legacyJuniorMonthly: state.legacyJuniorMonthly ?? 100,
                    legacyJuniorReturnMode:
                      state.legacyJuniorReturnMode ?? 'world7',
                    legacyOwnerName: state.legacyOwnerName ?? '',
                    legacyEmergencyDate:
                      state.legacyEmergencyDate ?? getLocalTodayIso(),
                    legacyFamilyLetterWhy: state.legacyFamilyLetterWhy ?? '',
                    legacyFamilyLetterWishes:
                      state.legacyFamilyLetterWishes ?? '',
                    legacyFamilyLetterTrustedHelp:
                      state.legacyFamilyLetterTrustedHelp ?? '',
                    legacyPrintIncludeLetter:
                      state.legacyPrintIncludeLetter ?? true,
                    erbTransferMode: state.erbTransferMode ?? 'gift',
                    erbRelation: state.erbRelation ?? 'child',
                    erbBothParents: state.erbBothParents ?? false,
                    erbCustomAllowance: state.erbCustomAllowance ?? 400000,
                    erbTransferAmount: state.erbTransferAmount ?? 500000,
                    erbCyclesCount: state.erbCyclesCount ?? 2,
                    erbRecipients:
                      state.erbRecipients ??
                      DEFAULT_ERB_RECIPIENTS.map((it) => ({ ...it })),
                    erbFamilyStatus: state.erbFamilyStatus ?? 'single',
                    erbChildrenCount: state.erbChildrenCount ?? 0,
                    erbHasParents: state.erbHasParents ?? true,
                    erbParentsCount: state.erbParentsCount ?? 2,
                    erbHasSiblings: state.erbHasSiblings ?? true,
                    erbAssetGainSharePct: state.erbAssetGainSharePct ?? 40,
                    erbEstateSource: state.erbEstateSource ?? 'fundament',
                    erbCustomEstateEuro: state.erbCustomEstateEuro ?? 400000,
                  }}
                  onPatchExtraState={(patch: Partial<LegacyExtraState>) =>
                    setState((prev) => {
                      const nextErbFam = patch.erbFamilyStatus;
                      const nextFsa: VpAllowanceTotal | undefined =
                        nextErbFam === 'single'
                          ? 1000
                          : nextErbFam === 'marriedZugewinn' ||
                              nextErbFam === 'marriedGuetertrennung'
                            ? 2000
                            : undefined;
                      return {
                        ...prev,
                        ...patch,
                        ...(nextFsa !== undefined
                          ? {
                              vpAllowanceTotal: nextFsa,
                              taxConfig: {
                                ...(prev.taxConfig ?? DEFAULT_TAX_CONFIG),
                                pauschbetrag: nextFsa,
                              },
                            }
                          : {}),
                        updatedAt: getLocalTodayIso(),
                      };
                    })
                  }
                  fundamentName={state.name}
                  fundamentAge={state.age}
                  fundamentTargetAge={state.targetAge}
                  fundamentStartCapital={Math.round(financialProjStartEuro)}
                  fundamentTotalDebtsEuro={Math.round(wealthAgg.totalDebts)}
                  fundamentNonMortgageDebtsEuro={Math.round(nonMortgageDebtsEuro)}
                  fundamentImmobilieEuro={Math.round(wealthAgg.currentImmobilieEuro)}
                  fundamentMonthlySavings={state.monthlySavings}
                  fundamentReturnPct={weightedPlanReturn}
                  fundamentLiquidEuro={Math.round(liquidityCapitalEuro)}
                  fundamentSecuritiesEuro={Math.round(securitiesEuro)}
                  fundamentCryptoEuro={Math.round(cryptoEuro)}
                  fundamentDebtsEuro={Math.round(wealthAgg.totalDebts)}
                  trackerRealGainSharePct={
                    hasTrackerKnownCostBasis
                      ? Math.round(
                          portfolioAgg.latentTaxSummary.etfGainSharePct ??
                            portfolioAgg.unrealizedGainSharePct
                        )
                      : null
                  }
                  trackerLatentTaxSummary={
                    portfolioAgg.latentTaxSummary.buckets.length > 0
                      ? portfolioAgg.latentTaxSummary
                      : null
                  }
                  onNavigateTab={(tab) => handleSelectTab(tab)}
                  onJumpToRegeln={() => handleSelectTab('regeln')}
                />
              );
            })()}
          </LockedSectionOverlay>
        </section>

        {/* ======================== TAB 12 · REGELN & AUDIT (komplett gesperrt im Vorschau-Modus) ======================== */}
        <section
          aria-hidden={!isTabVisible('regeln')}
          className={`wb-print-block space-y-6 ${isTabVisible('regeln') ? 'block yc-tab-enter' : 'wb-tab-hidden'}`}
        >
          <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
            <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
              13 · Regeln &amp; Audit – Anlagestrategie (IPS), Investment-Manifest &amp; 16-Modul-Checkliste
            </h2>
          </div>

          {isUnlocked && !isGuideDismissed && (
            <FundamentGuideBanner tabId="regeln" onDismiss={handleDismissGuide} />
          )}

          {(() => {
            const fsaList = state.fsaItems ?? DEFAULT_FSA_ITEMS;
            const fsaTotalEuro = fsaList.reduce(
              (sum, it) => sum + Math.max(0, it.amount || 0),
              0
            );
            const fsaLimitEuro =
              state.vpAllowanceTotal ??
              (state.taxConfig?.pauschbetrag === 2000 ? 2000 : 1000);
            const fundamentHoldingsByBlock: Record<BlockId, number> = {
              notgroschen: Math.round(
                wealthItemsList
                  .filter((it) => it.group === 'notgroschen')
                  .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)
              ),
              reserve: Math.round(
                wealthItemsList
                  .filter((it) => it.group === 'reserve')
                  .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)
              ),
              etfs: Math.round(
                wealthItemsList
                  .filter(
                    (it) => it.group === 'etfs' || it.group === 'edelmetalle'
                  )
                  .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)
              ),
              einzelaktien: Math.round(
                wealthItemsList
                  .filter((it) => it.group === 'einzelaktien')
                  .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)
              ),
              krypto: Math.round(
                wealthItemsList
                  .filter((it) => it.group === 'krypto')
                  .reduce((s, it) => s + Math.max(0, it.amount || 0), 0)
              ),
            };

            return (
              <RegelnAuditTab
                isUnlocked={isUnlocked}
                LockedOverlay={LockedSectionOverlay}
                onOpenAudit={onOpenAudit}
                onOpenCodeModal={handleOpenCodeModal}
                signals={{
                  ownerName: displayName,
                  age: state.age,
                  targetAge: state.targetAge,
                  netWorthEuro: Math.round(wealthAgg.netWorth),
                  grossAssetsEuro: Math.round(wealthAgg.grossAssets),
                  debtsEuro: Math.round(wealthAgg.totalDebts),
                  startCapitalEuro: Math.round(state.startCapital),
                  targetCapitalEuro: Math.round(state.targetCapital),
                  monthlySavingsEuro: Math.round(state.monthlySavings),
                  savingsRatePct,
                  emergencyTargetEuro: Math.round(emergencyTargetEuro),
                  emergencyTargetMonths: state.emergencyTargetMonths,
                  emergencyCoveragePct: emergencyProgressPct,
                  currentNotgroschenEuro: Math.round(currentNotgroschenEuro),
                  separateEmergencyChecked: Boolean(state.separateEmergencyChecked),
                  planAlloc: state.planAlloc,
                  costOrderFeeEuro: state.costOrderFeeEuro ?? 1.5,
                  costDepotFeeAnnual: state.costDepotFeeAnnual ?? 0,
                  subscriptionsCount: (state.subscriptionsList ?? []).length,
                  stressDropPct: state.stressDropPct ?? state.crashPercent ?? 30,
                  stressNote: state.stressNote ?? state.emergencyRuleText ?? '',
                  stressCommitments: state.stressCommitments ?? {
                    keepSavings: false,
                    monthlyCheck: false,
                    protectEmergency: false,
                    wait72h: false,
                  },
                  retireSwrPct:
                    state.retireSwrPct ?? state.retirementConfig?.swrPct ?? 3.5,
                  retireExitAge:
                    state.retireExitAge ??
                    state.retirementConfig?.retirementAge ??
                    67,
                  retirePensionAge:
                    state.retirePensionAge ??
                    state.retirementConfig?.retirementAge ??
                    67,
                  retireIncludeHealthInsurance: Boolean(
                    state.retireIncludeHealthInsurance
                  ),
                  retirePensionNetToday:
                    state.retirePensionNetToday ??
                    state.retirementConfig?.statutoryPensionToday ??
                    1400,
                  taxFifoStrategy: state.taxFifoStrategy ?? 'multiEtf',
                  fsaTotalEuro,
                  fsaLimitEuro,
                  fundamentFreeTaxChecked: Boolean(state.fundamentFreeTaxChecked),
                  kapChecklist: state.kapChecklist ?? {},
                  efDoneCount: emergencyFolderDoneCount,
                  efTotalCount: emergencyFolderList.length,
                  lastBackupDate: state.lastBackupDate ?? null,
                }}
                guardrails={{
                  ipsMaxStockPct: state.ipsMaxStockPct ?? 25,
                  ipsMaxCryptoPct: state.ipsMaxCryptoPct ?? 5,
                  ipsRebalanceBandPct: state.ipsRebalanceBandPct ?? 5,
                  ipsRebalanceCadence: state.ipsRebalanceCadence ?? 'yearly',
                  ipsCoolDownHours: state.ipsCoolDownHours ?? 72,
                  ipsBrokerNote: state.ipsBrokerNote ?? '',
                }}
                onPatchGuardrails={(patch) =>
                  setState((prev) => ({
                    ...prev,
                    ...patch,
                    updatedAt: getLocalTodayIso(),
                  }))
                }
                blocks={BLOCKS}
                modules16={MODULES_16}
                auditProtocolItems={AUDIT_PROTOCOL_ITEMS}
                manifestPrinciples={MANIFEST_PRINCIPLES}
                moduleChecked={state.moduleChecked}
                onToggleModule={(modId) =>
                  updateState('moduleChecked', {
                    ...state.moduleChecked,
                    [modId]: !state.moduleChecked[modId],
                  })
                }
                fundamentHoldingsByBlock={fundamentHoldingsByBlock}
                actualHoldings={state.actualHoldings ?? {}}
                onChangeActualHoldings={(next) =>
                  updateState('actualHoldings', next)
                }
                auditChecklist={state.auditChecklist}
                onToggleAuditItem={(itemId) =>
                  updateState('auditChecklist', {
                    ...state.auditChecklist,
                    [itemId]: !state.auditChecklist[itemId],
                  })
                }
                onResetAuditChecklist={() => updateState('auditChecklist', {})}
                auditHistory={state.auditHistory ?? []}
                onChangeAuditHistory={(next) =>
                  updateState('auditHistory', next)
                }
                decisionLog={state.decisionLog ?? []}
                onChangeDecisionLog={(next) =>
                  updateState('decisionLog', next)
                }
                auditNotes={state.auditNotes}
                onChangeAuditNotes={(notes) => updateState('auditNotes', notes)}
                manifestSigned={Boolean(state.manifestSigned)}
                effectiveManifestDate={effectiveManifestDate}
                onToggleManifestSigned={() => {
                  const nextSigned = !state.manifestSigned;
                  setState((prev) => ({
                    ...prev,
                    manifestSigned: nextSigned,
                    manifestSignedDate: nextSigned ? getLocalTodayIso() : '',
                    updatedAt: getLocalTodayIso(),
                  }));
                }}
                onExportBackup={handleExportBackup}
                onNavigateTab={(tab) => handleSelectTab(tab)}
                onNavigateToBackup={() => {
                  setActiveTab('fundament');
                  activateMobileZone('fundament-zone-3', { tabKey: 'fundament' });
                  window.setTimeout(() => {
                    const el = document.getElementById('fundament-backup-zone');
                    if (el) {
                      const offset = window.innerWidth < 1024 ? 132 : 96;
                      const top =
                        el.getBoundingClientRect().top + window.scrollY - offset;
                      window.scrollTo({
                        top: Math.max(0, top),
                        behavior: 'smooth',
                      });
                    }
                  }, 80);
                }}
                trackerXRayBridge={
                  portfolioXRay.positionCount > 0 ||
                  wealthAgg.currentEdelmetalleEuro > 0
                    ? {
                        positionCount: portfolioXRay.positionCount,
                        topHoldingName:
                          portfolioXRay.maxSingleStockHolding?.name ?? null,
                        topHoldingTicker:
                          portfolioXRay.maxSingleStockHolding?.ticker ?? null,
                        topHoldingPct:
                          portfolioXRay.maxSingleStockHolding?.totalPct ?? 0,
                        maxSingleStockLimitPct:
                          activePortfolioState.ipsMaxSingleStockPct || 10,
                        breachedSingleStockCount:
                          portfolioXRay.breachedSingleStocks.length,
                        usPct: portfolioXRay.usPct,
                        maxUsLimitPct: activePortfolioState.ipsMaxUsPct || 75,
                        exceedsUsLimit: portfolioXRay.exceedsUsLimit,
                        edelmetalleEuro: Math.round(
                          wealthAgg.currentEdelmetalleEuro
                        ),
                        onJumpToXRay: handleJumpToTrackerXRay,
                      }
                    : null
                }
              />
            );
          })()}
        </section>

        {/* Dezente „Weiter im Plan“ Vor-/Zurück-Navigation (wb-no-print) */}
        <nav
          aria-label="Bereich wechseln"
          className={`wb-no-print grid grid-cols-2 lg:flex lg:items-center lg:justify-between gap-2.5 sm:gap-3 border-t border-white/10 pt-5 ${
            activeTab === 'fundament' &&
            Boolean(
              mobileZoneMetaByTab.fundament &&
                !mobileZoneMetaByTab.fundament.showAll &&
                mobileZoneMetaByTab.fundament.totalZones >= 2 &&
                mobileZoneMetaByTab.fundament.activeIndex >=
                  mobileZoneMetaByTab.fundament.totalZones - 1
            )
              ? 'lg:hidden'
              : ''
          }`}
        >
          {prevModule ? (
            <button
              type="button"
              onClick={() => handleSelectTab(prevModule.id)}
              className="inline-flex min-h-[50px] lg:min-h-[44px] items-center justify-start gap-2 rounded-xl border border-white/10 bg-[#141414] px-3 sm:px-4 py-2 text-left text-xs font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#efe7dd] transition cursor-pointer min-w-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-[#efe7dd]/55 lg:text-[#e0937a]" />
              <span className="min-w-0">
                <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/45 whitespace-nowrap">
                  <span className="lg:hidden">Zurück</span>
                  <span className="hidden lg:inline">Vorheriger Bereich</span>
                </span>
                <span className="block truncate font-semibold text-[#efe7dd]">
                  {prevModuleLabel}
                </span>
              </span>
            </button>
          ) : (
            <div />
          )}

          {nextModule ? (() => {
            const activeZoneMeta = mobileZoneMetaByTab[activeTab];
            const isLastMobileZone = Boolean(
              !activeZoneMeta ||
                activeZoneMeta.showAll ||
                activeZoneMeta.totalZones < 2 ||
                activeZoneMeta.activeIndex >= activeZoneMeta.totalZones - 1
            );
            return (
              <button
                type="button"
                onClick={() => handleSelectTab(nextModule.id)}
                className={`inline-flex min-h-[50px] lg:min-h-[44px] items-center justify-end gap-2 rounded-xl px-3 sm:px-4 py-2 text-right text-xs font-medium transition cursor-pointer min-w-0 lg:ml-auto ${
                  isLastMobileZone
                    ? 'border border-[#e0937a] bg-[#e0937a] text-[#090808] hover:bg-[#efe7dd] lg:border-[#e0937a]/40 lg:bg-[#181412] lg:text-[#efe7dd] lg:hover:border-[#e0937a] lg:hover:bg-[#e0937a]/15'
                    : 'border border-[#e0937a]/55 bg-[#e0937a]/10 text-[#efe7dd] hover:border-[#e0937a] hover:bg-[#e0937a]/20 lg:border-[#e0937a]/40 lg:bg-[#181412] lg:hover:bg-[#e0937a]/15'
                }`}
              >
                <span className="min-w-0">
                  <span
                    className={`block text-[9.5px] uppercase tracking-wider whitespace-nowrap ${
                      isLastMobileZone
                        ? 'text-[#090808]/85 font-bold lg:font-normal lg:text-[#e0937a]/80'
                        : 'text-[#e0937a] lg:text-[#e0937a]/80'
                    }`}
                  >
                    <span className="lg:hidden">Weiter</span>
                    <span className="hidden lg:inline">Nächster Bereich</span>
                  </span>
                  <span
                    className={`block truncate ${
                      isLastMobileZone
                        ? 'text-[13.5px] tracking-normal font-bold text-[#090808] lg:text-xs lg:font-semibold lg:text-[#efe7dd]'
                        : 'font-semibold text-[#efe7dd]'
                    }`}
                  >
                    {nextModuleLabel}
                  </span>
                </span>
                <ArrowRight
                  className={`h-4 w-4 shrink-0 ${
                    isLastMobileZone ? 'text-[#090808] lg:text-[#e0937a]' : 'text-[#e0937a]'
                  }`}
                />
              </button>
            );
          })() : (
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex min-h-[50px] lg:min-h-[44px] items-center justify-end gap-2 rounded-xl border border-white/10 bg-[#141414] px-3 sm:px-4 py-2 text-right text-xs font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/50 hover:text-[#efe7dd] transition cursor-pointer min-w-0 lg:ml-auto"
            >
              <span className="min-w-0">
                <span className="block text-[9.5px] uppercase tracking-wider text-[#efe7dd]/45 whitespace-nowrap">
                  Seitenanfang
                </span>
                <span className="block truncate font-semibold text-[#efe7dd] whitespace-nowrap">
                  Nach oben
                </span>
              </span>
              <ArrowUp className="h-4 w-4 shrink-0 text-[#e0937a]" />
            </button>
          )}
        </nav>

        {/* Ruhige Mobile-Links (ersetzen die auf Mobil ausgeblendete Topbar) */}
        <div className="wb-no-print flex lg:hidden flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-[#efe7dd]/65 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 hover:text-[#e0937a] transition cursor-pointer bg-transparent border-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Startseite</span>
          </button>
          <span aria-hidden="true" className="text-white/20">·</span>
          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#e0937a] hover:text-[#efe7dd] transition cursor-pointer bg-transparent border-0"
          >
            <span>Kostenloses Erstgespräch</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Mobile (< lg): kompakter Mini-Brand-Footer mit Modal „Rechtlicher Hinweis“ */}
        <MobileMiniBrandFooter />
        </main>
      </div>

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
              Gib deinen Zugangscode aus dem Mentoring-Willkommensbrief ein. Damit öffnen sich die vertieften Planungs-, Risiko-, Steuer- und Regelbereiche (05, 07&nbsp;Zone&nbsp;03, 08–10, 11&nbsp;FIFO&nbsp;&amp;&nbsp;§&nbsp;23, 12, 13) inklusive 16-Modul-Checkliste und Notfall-Ordner.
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
              Der vollständige Handout-Export mit Manifest, Dossier, allen 13 Bereichen, Checklisten und Notizen ist für Teilnehmer des Mentorings reserviert.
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

      {/* Fixe einhändige Bottom-Navigation ausschließlich auf Mobil & Tablet (< lg) */}
      <MobileBottomNav
        activeId={
          isMobileNavOpen
            ? 'alle'
            : activeTab === 'fundament'
              ? 'fundament'
              : activeTab === 'depot'
                ? 'depot'
                : activeTab === 'projektion'
                  ? 'projektion'
                  : activeTab === 'stellschrauben'
                    ? 'stellschrauben'
                    : 'alle'
        }
        totalCount={ENABLED_MODULES.length}
        onSelectFundament={() => {
          setIsMobileNavOpen(false);
          const alreadyOnFundament = activeTab === 'fundament';
          handleSelectTab('fundament', { zoneId: 'fundament-zone-1', skipScroll: alreadyOnFundament });
          if (alreadyOnFundament) {
            window.setTimeout(() => {
              const el = document.getElementById('fundament-zones-start');
              if (el) {
                const y = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - 72));
                window.scrollTo({ top: y, behavior: 'smooth' });
              }
            }, 60);
          }
        }}
        onSelectDepot={() => {
          setIsMobileNavOpen(false);
          handleSelectTab('depot');
        }}
        onSelectProjektion={() => {
          setIsMobileNavOpen(false);
          handleSelectTab('projektion', { zoneId: 'projektion-zone-1' });
        }}
        onSelectStellschrauben={() => {
          setIsMobileNavOpen(false);
          handleSelectTab('stellschrauben', { zoneId: 'stellschrauben-zone-01' });
        }}
        onToggleDrawer={() => setIsMobileNavOpen((prev) => !prev)}
      />

      {/* Vereintes lokales Backup-Modal (.json Export / Vorschau / Undo) */}
      <DataBackupModal
        isOpen={isBackupModalOpen}
        initialMode={backupModalMode}
        lastBackupDate={state.lastBackupDate ?? null}
        hasUserData={
          activePortfolioState.positions.length > 0 ||
          (state.snapshots?.length ?? 0) > 0 ||
          state.monthlyNet !== DEFAULT_STATE.monthlyNet
        }
        onClose={() => setIsBackupModalOpen(false)}
        onExportBackup={handleExportBackup}
        onPreviewImport={handlePreviewBackupImport}
        onApplyImport={handleApplyBackupImport}
        onOpenSelectiveReset={() => setIsResetModalOpen(true)}
      />

      {/* Selektives „Bereiche zurücksetzen“-Sicherheits-Modal (Portal, z-[120] über BackupModal) */}
      <SelectiveResetModal
        isOpen={isResetModalOpen}
        sections={resetSections}
        onClose={() => setIsResetModalOpen(false)}
        onConfirmReset={handleConfirmSelectiveReset}
      />

      {/* Globale Schnellsuche (Strg+K / Cmd+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        isPrivate={isPrivate}
        positions={activePortfolioState.positions}
        accounts={activePortfolioState.accounts}
        onSelectTab={(tabId) => handleSelectTab(tabId)}
        onAddPosition={(catalogAsset) => {
          handleSelectTab('depot');
          setPaletteAddAsset(catalogAsset ?? null);
          setPaletteAddNonce((n) => n + 1);
        }}
        onRefreshQuotes={() => {
          handleSelectTab('depot');
          setPaletteRefreshNonce((n) => n + 1);
        }}
        onTogglePrivacy={togglePrivacy}
        onExportBackup={handleExportBackup}
        onOpenBackupImport={() => handleOpenBackupModal('import')}
        onOpenInstallApp={() => openInstallAppGuide()}
        onOpenPosition={(positionId) => {
          handleSelectTab('depot');
          setPaletteOpenPosId(positionId);
          setPaletteOpenPosNonce((n) => n + 1);
        }}
      />

      {/* Dediziertes Quiet-Luxury Executive-Finanz-Dossier (8–12 A4-Seiten freigeschaltet / Vorschau-Ausgabe nur offene Bereiche) */}
      {(isUnlocked || PREVIEW_FEATURES.pdfExportOpen) && (
        <PrintDossierView data={dossierPrintData} />
      )}

      {/* Zentrales Cross-Platform „Datei ist bereit“-Modal (iOS, Android, PWA, In-App-Browser) */}
      <ExportReadyModal />
    </div>
  );
};

export default FinanzDashboard;
