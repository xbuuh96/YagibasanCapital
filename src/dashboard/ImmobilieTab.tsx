import React, { useState } from 'react';
import { Home, Building2 } from 'lucide-react';
import { RentVsBuyCard } from './RentVsBuyCard';
import { BuyToLetCard, DEFAULT_BUY_TO_LET } from './BuyToLetCard';
import type { BuyToLetConfig } from './BuyToLetCard';
import type { RentVsBuyConfig, RvbTaxMix } from './LebensplanTab';
import { RealEstateOwnedSyncCard } from './RealEstateOwnedSyncCard';
import type {
  ImmoSyncConflictItem,
  OwnedRealEstateProperty,
} from './realEstateSync';
import {
  MobileZoneFooterNav,
  MobileZoneJumpBar,
  MobileZoneProvider,
} from './MobileTabHelpers';

const IMMO_RVB_ZONES = [
  { id: 'immo-rvb-inputs', num: '01', label: 'Eingaben' },
  { id: 'immo-rvb-result', num: '02', label: 'Ergebnis & Chart' },
  { id: 'immo-rvb-details', num: '03', label: 'Matrix & Tilgung' },
] as const;

const IMMO_BTL_ZONES = [
  { id: 'immo-btl-inputs', num: '01', label: 'Objekt & Steuer' },
  { id: 'immo-btl-result', num: '02', label: 'Rendite & Cashflow' },
  { id: 'immo-btl-chart', num: '03', label: 'Wasserfall & Kurve' },
] as const;

export interface ImmobilieTabProps {
  mode?: 'eigenheim' | 'kapitalanlage';
  onChangeMode?: (next: 'eigenheim' | 'kapitalanlage') => void;
  rentVsBuy: RentVsBuyConfig;
  onChangeRentVsBuy: (next: RentVsBuyConfig) => void;
  buyToLet?: BuyToLetConfig;
  onChangeBuyToLet?: (next: BuyToLetConfig) => void;
  grossAssets: number;
  investedAssets: number;
  emergencyTargetEuro: number;
  currentNotgroschenEuro?: number;
  monthlyNet?: number;
  monthlySavings?: number;
  investedReturn: number;
  totalReturn: number;
  fundamentTaxMix?: RvbTaxMix;
  onOpenSteuernTab?: () => void;
  onOpenLebensplanTab?: () => void;
  onOpenAudit?: () => void;
  ownerName?: string;
  onAddImmoEvent: (payload: {
    title: string;
    equityEuro: number;
    monthlyDiffEuro: number;
  }) => void;
  ownedProperties?: readonly OwnedRealEstateProperty[];
  onChangeOwnedProperties?: (next: OwnedRealEstateProperty[]) => void;
  immoSyncEnabled?: boolean;
  onToggleImmoSync?: () => void;
  immoSyncConflicts?: readonly ImmoSyncConflictItem[];
  immoSyncPausedByConflict?: boolean;
  onResolveImmoReplaceConflicts?: () => void;
  onResolveImmoPauseSync?: () => void;
  onOpenFundamentTab?: () => void;
}

export const ImmobilieTab: React.FC<ImmobilieTabProps> = ({
  mode: controlledMode,
  onChangeMode,
  rentVsBuy,
  onChangeRentVsBuy,
  buyToLet,
  onChangeBuyToLet,
  grossAssets,
  investedAssets,
  emergencyTargetEuro,
  currentNotgroschenEuro,
  monthlyNet,
  monthlySavings,
  investedReturn,
  totalReturn,
  fundamentTaxMix,
  onOpenSteuernTab,
  onOpenLebensplanTab,
  onOpenAudit,
  ownerName,
  onAddImmoEvent,
  ownedProperties = [],
  onChangeOwnedProperties,
  immoSyncEnabled = false,
  onToggleImmoSync,
  immoSyncConflicts = [],
  immoSyncPausedByConflict = false,
  onResolveImmoReplaceConflicts,
  onResolveImmoPauseSync,
  onOpenFundamentTab,
}) => {
  const [localMode, setLocalMode] = useState<'eigenheim' | 'kapitalanlage'>('eigenheim');
  const mode = controlledMode ?? localMode;
  const setMode = onChangeMode ?? setLocalMode;
  const [localBtl, setLocalBtl] = useState<BuyToLetConfig>(DEFAULT_BUY_TO_LET);
  const effBtl = buyToLet ?? localBtl;
  const setEffBtl = onChangeBuyToLet ?? setLocalBtl;

  const eigenheimDraft = {
    marketValueEuro: Math.max(0, Math.round(rentVsBuy.purchasePrice || 0)),
    remainingDebtEuro: Math.max(
      0,
      Math.round(
        rentVsBuy.purchasePrice * (1 + (rentVsBuy.closingCostsPct || 0) / 100) +
          (rentVsBuy.rvbRenovationBudget || 0) -
          (rentVsBuy.equity || 0)
      )
    ),
    appreciationPct: rentVsBuy.appreciationPct ?? 1.5,
    debtInterestPct: rentVsBuy.interestRatePct ?? 3.5,
  };
  const btlDraft = {
    marketValueEuro: Math.max(0, Math.round(effBtl.btlPurchasePrice || 0)),
    remainingDebtEuro: Math.max(
      0,
      Math.round(
        effBtl.btlPurchasePrice +
          effBtl.btlRenovationEuro -
          (effBtl.btlEquity || 0)
      )
    ),
    appreciationPct: effBtl.btlAppreciationPct ?? 1,
    debtInterestPct: effBtl.btlInterestRatePct ?? 4.0,
  };

  return (
    <div className="space-y-5">
      <div className="hidden wb-print-section-title border-b border-[#d4ccc3] pb-2 mb-4">
        <h2 className="font-serif-elegant text-2xl font-bold text-[#1a1a1a]">
          06 · Immobilie – Mieten vs. Kaufen &amp; Kapitalanlage
        </h2>
      </div>

      {/* Ruhiger 2-Tab-Modus-Umschalter */}
      <div
        role="tablist"
        aria-label="Immobilien-Modus"
        className="wb-no-print grid grid-cols-2 lg:inline-flex lg:flex-row w-full lg:w-auto gap-1 rounded-xl border border-white/[0.09] bg-[#0e0c0c] p-1 text-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'eigenheim'}
          onClick={() => setMode('eigenheim')}
          className={`inline-flex min-h-[44px] lg:min-h-[40px] w-full lg:w-auto items-center justify-center gap-1.5 lg:gap-2 rounded-lg px-2.5 lg:px-4 font-medium transition cursor-pointer whitespace-nowrap ${
            mode === 'eigenheim'
              ? 'border border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
              : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
          }`}
        >
          <Home className="h-3.5 w-3.5 shrink-0" />
          <span className="lg:hidden">Eigenheim</span>
          <span className="hidden lg:inline">Eigenheim (Mieten vs. Kaufen)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'kapitalanlage'}
          onClick={() => setMode('kapitalanlage')}
          className={`inline-flex min-h-[44px] lg:min-h-[40px] w-full lg:w-auto items-center justify-center gap-1.5 lg:gap-2 rounded-lg px-2.5 lg:px-4 font-medium transition cursor-pointer whitespace-nowrap ${
            mode === 'kapitalanlage'
              ? 'border border-[#e0937a]/55 bg-[#e0937a]/[0.18] text-[#f3c1ae]'
              : 'border border-transparent text-[#efe7dd]/65 hover:text-[#efe7dd]'
          }`}
        >
          <Building2 className="h-3.5 w-3.5 shrink-0" />
          <span className="lg:hidden">Kapitalanlage</span>
          <span className="hidden lg:inline">Kapitalanlage (Vermietung)</span>
        </button>
      </div>

      {onChangeOwnedProperties && onToggleImmoSync && (
        <RealEstateOwnedSyncCard
          properties={ownedProperties}
          onChangeProperties={onChangeOwnedProperties}
          syncEnabled={immoSyncEnabled}
          onToggleSync={onToggleImmoSync}
          conflicts={immoSyncConflicts}
          pausedByConflict={immoSyncPausedByConflict}
          onResolveReplaceConflicts={onResolveImmoReplaceConflicts ?? (() => {})}
          onResolvePauseSync={onResolveImmoPauseSync ?? (() => {})}
          onNavigateToFundament={onOpenFundamentTab}
          eigenheimDraft={eigenheimDraft}
          btlDraft={btlDraft}
        />
      )}

      {mode === 'eigenheim' ? (
        <MobileZoneProvider key="immo-rvb" tabKey="immobilie" zones={IMMO_RVB_ZONES}>
          <MobileZoneJumpBar
            ariaLabel="Abschnitte im Eigenheim-Rechner"
            zones={IMMO_RVB_ZONES}
          />
          <RentVsBuyCard
            hideInnerHeader
            rentVsBuy={rentVsBuy}
            onChangeRentVsBuy={onChangeRentVsBuy}
            grossAssets={grossAssets}
            investedAssets={investedAssets}
            emergencyTargetEuro={emergencyTargetEuro}
            currentNotgroschenEuro={currentNotgroschenEuro}
            monthlyNet={monthlyNet}
            monthlySavings={monthlySavings}
            investedReturn={investedReturn}
            totalReturn={totalReturn}
            fundamentTaxMix={fundamentTaxMix}
            onOpenSteuernTab={onOpenSteuernTab}
            onOpenLebensplanTab={onOpenLebensplanTab}
            onOpenAudit={onOpenAudit}
            ownerName={ownerName}
            onAddImmoEvent={onAddImmoEvent}
          />
          <MobileZoneFooterNav tabTitle="Immobilie" />
        </MobileZoneProvider>
      ) : (
        <MobileZoneProvider key="immo-btl" tabKey="immobilie" zones={IMMO_BTL_ZONES}>
          <MobileZoneJumpBar
            ariaLabel="Abschnitte im Kapitalanlage-Rechner"
            zones={IMMO_BTL_ZONES}
          />
          <BuyToLetCard
            config={effBtl}
            onChange={setEffBtl}
            investedReturn={investedReturn}
            fundamentTaxMix={fundamentTaxMix}
          />
          <MobileZoneFooterNav tabTitle="Immobilie" />
        </MobileZoneProvider>
      )}
    </div>
  );
};

export default ImmobilieTab;
